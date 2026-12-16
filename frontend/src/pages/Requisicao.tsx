import { useState } from 'react';
import { Copy, PackageSearch, Plus, RefreshCw, Save, Send, Trash2 } from 'lucide-react';

import { BuscaPeca } from '../components/BuscaPeca';
import { TituloPagina } from '../components/Layout';
import {
  Alerta,
  Botao,
  Campo,
  Carregando,
  Cartao,
  Entrada,
  EstadoVazio,
  Modal,
  Selecao,
  useAviso,
} from '../components/ui';
import { useAdmin } from '../lib/admin';
import { ErroApi } from '../lib/api';
import { somenteAtivos, useLookups } from '../lib/dados';
import { dataHora, reais } from '../lib/formato';
import { useApi } from '../lib/hooks';
import { armazemPecas, type Peca } from '../lib/pecas';
import { nomeLinha, umEspaco } from '../lib/relatorio';
import {
  excluirRequisicao,
  lerQuantidade,
  listarRequisicoes,
  quantidadeTexto,
  registrarRequisicao,
  textoRequisicao,
  totalItens,
  valorItem,
  type Requisicao as Registro,
} from '../lib/requisicoes';
import { enviarWhatsApp } from '../lib/whatsapp';

type Item = { chave: number; busca: string; peca: Peca | null; quantidade: string };

let proximaChave = 0;
const itemVazio = (): Item => ({ chave: proximaChave++, busca: '', peca: null, quantidade: '' });
const seisItens = () => Array.from({ length: 6 }, itemVazio);

const emUso = (i: Item) => i.busca.trim() !== '' || i.quantidade.trim() !== '';

const mensagem = (e: unknown, padrao: string) => (e instanceof ErroApi ? e.message : padrao);

const COLUNAS =
  'md:grid md:grid-cols-[1.5rem_minmax(0,13rem)_minmax(0,1fr)_6.5rem_6rem_7.5rem_2.25rem] md:items-center md:gap-3';

export function Requisicao() {
  const { lookups, erro: erroLookups } = useLookups();
  const { ehAdmin } = useAdmin();
  const avisar = useAviso();

  const catalogo = useApi<Peca[]>(async () => (await armazemPecas('pecas')).listar(), 'pecas');
  const historico = useApi<Registro[]>(listarRequisicoes, 'requisicoes');
  const pecas = (catalogo.dados ?? []).filter((p) => p.ativo === 1);

  const [linhaId, setLinhaId] = useState('');
  const [maquinaId, setMaquinaId] = useState('');
  const [requisitanteId, setRequisitanteId] = useState('');
  const [itens, setItens] = useState<Item[]>(seisItens);
  const [tentou, setTentou] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [atualizando, setAtualizando] = useState(false);
  const [paraExcluir, setParaExcluir] = useState<Registro | null>(null);

  const linhas = somenteAtivos(lookups.setores);
  const tecnicos = somenteAtivos(lookups.tecnicos);
  const maquinas = somenteAtivos(lookups.maquinas).filter((m) => String(m.setor_id) === linhaId);

  const usados = itens.filter(emUso);
  const completos = usados.flatMap((i) => {
    const quantidade = lerQuantidade(i.quantidade);
    return i.peca && quantidade > 0 ? [{ peca: i.peca, quantidade }] : [];
  });
  const total = totalItens(completos.map((i) => ({ preco: i.peca.preco ?? null, quantidade: i.quantidade })));
  const semPreco = completos.filter((i) => i.peca.preco == null).length;

  const mudarItem = (chave: number, mudancas: Partial<Item>) =>
    setItens((atual) => atual.map((i) => (i.chave === chave ? { ...i, ...mudancas } : i)));

  /** Busca os preços de novo no cadastro, para quem está com a tela aberta há tempo. */
  async function atualizarValores() {
    setAtualizando(true);
    try {
      const novas = await (await armazemPecas('pecas')).listar();
      const porId = new Map(novas.map((p) => [p.id, p]));
      setItens((atual) => atual.map((i) => (i.peca ? { ...i, peca: porId.get(i.peca.id) ?? i.peca } : i)));
      catalogo.recarregar();
      avisar('Valores atualizados com o cadastro de peças.');
    } catch (e) {
      avisar(mensagem(e, 'Não foi possível atualizar os valores.'), 'erro');
    } finally {
      setAtualizando(false);
    }
  }

  async function registrar() {
    setTentou(true);
    const linha = linhas.find((l) => String(l.id) === linhaId);
    const maquina = maquinas.find((m) => String(m.id) === maquinaId);
    const requisitante = tecnicos.find((t) => String(t.id) === requisitanteId);
    if (!linha || !maquina || !requisitante) {
      avisar('Escolha a linha, a máquina e o requisitante.', 'erro');
      return;
    }
    if (usados.length === 0 || completos.length < usados.length) {
      avisar(
        usados.length === 0
          ? 'Adicione pelo menos uma peça.'
          : 'Confira os itens em vermelho: escolha a peça na lista e informe a quantidade.',
        'erro',
      );
      return;
    }

    setSalvando(true);
    try {
      const salva = await registrarRequisicao({
        linha: nomeLinha(linha.nome),
        maquina: umEspaco(`${maquina.codigo} ${maquina.nome}`),
        requisitante: umEspaco(requisitante.nome),
        itens: completos.map(({ peca, quantidade }) => ({
          codigo: peca.codigo,
          descricao: peca.descricao,
          posicao: peca.posicao,
          preco: peca.preco ?? null,
          quantidade,
        })),
      });
      avisar(`Requisição nº ${salva.id} registrada. Use a lista abaixo para enviar ao grupo.`);
      setItens(seisItens());
      setMaquinaId('');
      setTentou(false);
      historico.recarregar();
    } catch (e) {
      avisar(mensagem(e, 'Não foi possível registrar a requisição.'), 'erro');
    } finally {
      setSalvando(false);
    }
  }

  async function copiar(r: Registro) {
    try {
      await navigator.clipboard.writeText(textoRequisicao(r));
      avisar('Requisição copiada.');
    } catch {
      avisar('O navegador não deixou copiar. Use o botão do WhatsApp.', 'erro');
    }
  }

  async function excluir() {
    if (!paraExcluir) return;
    try {
      await excluirRequisicao(paraExcluir.id);
      avisar('Requisição excluída.');
      setParaExcluir(null);
      historico.recarregar();
    } catch (e) {
      avisar(mensagem(e, 'Não foi possível excluir.'), 'erro');
    }
  }

  const falta = (valor: string) => (tentou && !valor ? 'Escolha uma opção.' : undefined);

  return (
    <>
      <TituloPagina
        titulo="Requisição de Peças"
        descricao="Busque as peças pelo código ou pelo nome. O preço vem do cadastro e o total é calculado na hora."
      />

      {(erroLookups || catalogo.erro) && (
        <div className="mb-6">
          <Alerta titulo="Não foi possível carregar os dados">
            <p>{erroLookups ?? catalogo.erro}</p>
            {catalogo.erro && (
              <Botao variante="secundario" tamanho="pequeno" className="mt-3" onClick={catalogo.recarregar}>
                Tentar de novo
              </Botao>
            )}
          </Alerta>
        </div>
      )}

      <Cartao titulo="Nova requisição" className="mb-6">
        <div className="grid gap-4 md:grid-cols-3">
          <Campo rotulo="Linha" obrigatorio erro={falta(linhaId)}>
            {(id) => (
              <Selecao
                id={id}
                value={linhaId}
                onChange={(e) => {
                  setLinhaId(e.target.value);
                  setMaquinaId('');
                }}
              >
                <option value="">Selecione...</option>
                {linhas.map((l) => (
                  <option key={l.id} value={l.id}>
                    {nomeLinha(l.nome)}
                  </option>
                ))}
              </Selecao>
            )}
          </Campo>
          <Campo
            rotulo="Máquina"
            obrigatorio
            erro={falta(maquinaId)}
            dica={linhaId && maquinas.length === 0 ? 'Esta linha não tem máquina. Inclua em Cadastros.' : undefined}
          >
            {(id) => (
              <Selecao
                id={id}
                value={maquinaId}
                disabled={!linhaId}
                onChange={(e) => setMaquinaId(e.target.value)}
              >
                <option value="">{linhaId ? 'Selecione...' : 'Escolha a linha primeiro'}</option>
                {maquinas.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.codigo} · {m.nome}
                  </option>
                ))}
              </Selecao>
            )}
          </Campo>
          <Campo rotulo="Requisitante" obrigatorio erro={falta(requisitanteId)}>
            {(id) => (
              <Selecao id={id} value={requisitanteId} onChange={(e) => setRequisitanteId(e.target.value)}>
                <option value="">Selecione...</option>
                {tecnicos.map((t) => (
                  <option key={t.id} value={t.id}>
                    {umEspaco(t.nome)}
                  </option>
                ))}
              </Selecao>
            )}
          </Campo>
        </div>

        <div
          aria-hidden
          className={`mt-6 hidden border-b border-slate-200 pb-2 text-xs font-bold text-slate-500 dark:border-slate-800 dark:text-slate-400 ${COLUNAS}`}
        >
          <span>#</span>
          <span>Material</span>
          <span>Descrição do material</span>
          <span className="text-right">Preço UND</span>
          <span>Quantidade</span>
          <span className="text-right">Valor</span>
        </div>

        <ol className="mt-4 divide-y divide-slate-200 md:mt-0 dark:divide-slate-800">
          {itens.map((item, n) => {
            const quantidade = lerQuantidade(item.quantidade);
            const cobrar = tentou && emUso(item);
            return (
              <li key={item.chave} className={`space-y-2 py-3 md:space-y-0 ${COLUNAS}`}>
                <span className="text-sm font-bold text-slate-500 dark:text-slate-400">{n + 1}</span>
                <BuscaPeca
                  pecas={pecas}
                  texto={item.busca}
                  rotulo={`Material do item ${n + 1}`}
                  invalido={cobrar && !item.peca}
                  aoDigitar={(busca) => mudarItem(item.chave, { busca, peca: null })}
                  aoEscolher={(peca) =>
                    mudarItem(item.chave, { busca: peca.codigo, peca, quantidade: item.quantidade || '1' })
                  }
                />
                <div className="min-w-0 text-sm">
                  {item.peca && (
                    <>
                      <p className="font-semibold break-words text-slate-800 dark:text-slate-100">
                        {item.peca.descricao}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Local: {item.peca.posicao ?? 'sem posição'}
                      </p>
                    </>
                  )}
                </div>
                <p className="text-sm tabular-nums text-slate-600 md:text-right dark:text-slate-300">
                  {item.peca && (
                    <>
                      <span className="md:hidden">Preço UND: </span>
                      {item.peca.preco == null ? 'Sem preço' : reais(item.peca.preco)}
                    </>
                  )}
                </p>
                <Entrada
                  inputMode="decimal"
                  aria-label={`Quantidade do item ${n + 1}`}
                  aria-invalid={cobrar && !(quantidade > 0)}
                  placeholder="Qtd."
                  value={item.quantidade}
                  className={cobrar && !(quantidade > 0) ? 'border-rose-500 dark:border-rose-500' : undefined}
                  onChange={(e) => mudarItem(item.chave, { quantidade: e.target.value })}
                />
                <p className="text-sm font-bold tabular-nums text-slate-900 md:text-right dark:text-slate-50">
                  {item.peca && (
                    <>
                      <span className="md:hidden">Valor: </span>
                      {reais(valorItem(item.peca.preco, quantidade))}
                    </>
                  )}
                </p>
                {emUso(item) && (
                  <Botao
                    variante="fantasma"
                    tamanho="pequeno"
                    className="md:px-0"
                    aria-label={`Limpar item ${n + 1}`}
                    title="Limpar"
                    onClick={() => setItens((atual) => atual.map((i) => (i.chave === item.chave ? itemVazio() : i)))}
                  >
                    <Trash2 className="size-4" aria-hidden />
                  </Botao>
                )}
              </li>
            );
          })}
        </ol>

        <div className="mt-2 flex flex-wrap items-center gap-2">
          <Botao
            variante="secundario"
            tamanho="pequeno"
            icone={<Plus className="size-4" aria-hidden />}
            onClick={() => setItens((atual) => [...atual, itemVazio()])}
          >
            Adicionar item
          </Botao>
          <Botao
            variante="secundario"
            tamanho="pequeno"
            carregando={atualizando}
            icone={<RefreshCw className="size-4" aria-hidden />}
            onClick={() => void atualizarValores()}
          >
            Atualizar valores
          </Botao>
          <div className="ml-auto text-right" aria-live="polite">
            <p className="text-lg font-extrabold tabular-nums text-slate-900 dark:text-slate-50">
              Total: {reais(total)}
            </p>
            {semPreco > 0 && (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {semPreco} {semPreco === 1 ? 'item sem preço, fora' : 'itens sem preço, fora'} do total
              </p>
            )}
          </div>
        </div>

        <div className="mt-5 flex justify-end">
          <Botao
            className="w-full sm:w-auto"
            carregando={salvando}
            disabled={!catalogo.dados}
            icone={<Save className="size-4" aria-hidden />}
            onClick={() => void registrar()}
          >
            Registrar requisição
          </Botao>
        </div>
      </Cartao>

      <Cartao titulo="Requisições registradas" subtitulo="As 50 mais recentes." semPadding>
        {historico.erro ? (
          <div className="p-5">
            <Alerta titulo="Não foi possível carregar as requisições">{historico.erro}</Alerta>
          </div>
        ) : !historico.dados ? (
          <Carregando />
        ) : historico.dados.length === 0 ? (
          <EstadoVazio
            icone={<PackageSearch className="size-6" aria-hidden />}
            titulo="Nenhuma requisição registrada"
            descricao="Depois de registrar, você envia a requisição para o grupo por aqui."
          />
        ) : (
          <ul className="divide-y divide-slate-200 dark:divide-slate-800">
            {historico.dados.map((r) => (
              <li key={r.id} className="flex flex-wrap items-start gap-3 px-5 py-4">
                <div className="min-w-0 flex-1 basis-72">
                  <p className="font-bold text-slate-900 dark:text-slate-50">
                    Nº {r.id} · {reais(r.total)}
                  </p>
                  <p className="text-sm text-slate-600 dark:text-slate-300">
                    {r.linha} · {r.maquina} · {r.requisitante}
                  </p>
                  <details className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                    <summary className="cursor-pointer text-slate-500 dark:text-slate-400">
                      {dataHora(r.criado_em)} · {r.itens.length} {r.itens.length === 1 ? 'item' : 'itens'}
                    </summary>
                    <ul className="mt-2 space-y-1">
                      {r.itens.map((i, n) => (
                        <li key={n}>
                          {quantidadeTexto(i.quantidade)} × {i.descricao} ({i.codigo}) —{' '}
                          {i.preco == null ? 'sem preço' : reais(valorItem(i.preco, i.quantidade))}
                        </li>
                      ))}
                    </ul>
                  </details>
                </div>
                <div className="flex gap-1">
                  <Botao
                    variante="secundario"
                    tamanho="pequeno"
                    icone={<Send className="size-4" aria-hidden />}
                    onClick={() => enviarWhatsApp(textoRequisicao(r))}
                  >
                    WhatsApp
                  </Botao>
                  <Botao
                    variante="fantasma"
                    tamanho="pequeno"
                    aria-label={`Copiar requisição ${r.id}`}
                    title="Copiar"
                    onClick={() => void copiar(r)}
                  >
                    <Copy className="size-4" aria-hidden />
                  </Botao>
                  {ehAdmin && (
                    <Botao
                      variante="fantasma"
                      tamanho="pequeno"
                      aria-label={`Excluir requisição ${r.id}`}
                      title="Excluir"
                      onClick={() => setParaExcluir(r)}
                    >
                      <Trash2 className="size-4" aria-hidden />
                    </Botao>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Cartao>

      <Modal
        aberto={paraExcluir !== null}
        aoFechar={() => setParaExcluir(null)}
        titulo={`Excluir requisição nº ${paraExcluir?.id ?? ''}`}
        largura="max-w-lg"
        rodape={
          <>
            <Botao variante="secundario" onClick={() => setParaExcluir(null)}>
              Cancelar
            </Botao>
            <Botao variante="perigo" onClick={() => void excluir()}>
              Excluir
            </Botao>
          </>
        }
      >
        <p className="text-sm text-slate-600 dark:text-slate-300">
          A requisição some da lista para todos. Excluir mesmo assim?
        </p>
      </Modal>
    </>
  );
}
