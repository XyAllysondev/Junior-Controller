import { useState } from 'react';
import { ClipboardCheck, Save, Send, Trash2, Wrench } from 'lucide-react';

import { BuscaPeca } from '../components/BuscaPeca';
import { TituloPagina } from '../components/Layout';
import {
  Alerta,
  Botao,
  Campo,
  Carregando,
  Cartao,
  cx,
  Entrada,
  Etiqueta,
  EstadoVazio,
  Modal,
  Selecao,
  useAviso,
} from '../components/ui';
import { useAdmin } from '../lib/admin';
import { ErroApi, type Tecnico } from '../lib/api';
import { somenteAtivos, useLookups } from '../lib/dados';
import { dataHora, diaISO } from '../lib/formato';
import { useApi } from '../lib/hooks';
import { armazemPecas, type Peca } from '../lib/pecas';
import { nomeLinha, umEspaco } from '../lib/relatorio';
import {
  atualizarReparo,
  enviarParaReparo,
  ETAPAS,
  etapaDe,
  excluirReparo,
  listarReparos,
  MAXIMO_TESTADAS,
  textoReparos,
  type Etapa,
  type Reparo,
  type Resultado,
} from '../lib/reparos';
import { lerQuantidade, quantidadeTexto } from '../lib/requisicoes';
import { enviarWhatsApp } from '../lib/whatsapp';

const mensagem = (e: unknown, padrao: string) => (e instanceof ErroApi ? e.message : padrao);

export function Reparos() {
  const { lookups, erro: erroLookups } = useLookups();
  const { ehAdmin } = useAdmin();
  const avisar = useAviso();
  const tecnicos = somenteAtivos(lookups.tecnicos);

  const reparos = useApi<Reparo[]>(listarReparos, 'reparos');
  const [etapa, setEtapa] = useState<Etapa>('enviadas');
  const [atualizando, setAtualizando] = useState<Reparo | null>(null);
  const [paraExcluir, setParaExcluir] = useState<Reparo | null>(null);

  const todos = reparos.dados ?? [];
  const visiveis = todos.filter((r) => etapaDe(r) === etapa);
  const atual = ETAPAS.find((e) => e.chave === etapa)!;

  async function excluir() {
    if (!paraExcluir) return;
    try {
      await excluirReparo(paraExcluir.id);
      avisar('Registro excluído.');
      setParaExcluir(null);
      reparos.recarregar();
    } catch (e) {
      avisar(mensagem(e, 'Não foi possível excluir.'), 'erro');
    }
  }

  return (
    <>
      <TituloPagina
        titulo="Peças em Reparo"
        descricao="Registre o envio e depois marque quando a peça voltou e o resultado do teste."
      />

      {erroLookups && (
        <div className="mb-6">
          <Alerta titulo="Erro ao carregar os cadastros">{erroLookups}</Alerta>
        </div>
      )}

      <FormularioEnvio
        tecnicos={tecnicos}
        aoEnviar={() => {
          setEtapa('enviadas');
          reparos.recarregar();
        }}
      />

      <Cartao
        titulo="Acompanhamento"
        subtitulo={etapa === 'testadas' ? `As ${MAXIMO_TESTADAS} mais recentes.` : undefined}
        acao={
          visiveis.length > 0 && (
            <Botao
              variante="secundario"
              tamanho="pequeno"
              icone={<Send className="size-4" aria-hidden />}
              onClick={() => enviarWhatsApp(textoReparos(atual.rotulo, visiveis))}
            >
              Enviar lista no WhatsApp
            </Botao>
          )
        }
        semPadding
      >
        <div className="flex flex-wrap gap-2 border-b border-slate-200 p-4 dark:border-slate-800">
          {ETAPAS.map((e) => (
            <button
              key={e.chave}
              type="button"
              aria-pressed={e.chave === etapa}
              onClick={() => setEtapa(e.chave)}
              className={cx(
                'min-h-10 cursor-pointer rounded-lg px-3 text-sm font-semibold transition-colors',
                e.chave === etapa
                  ? 'bg-marca-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700',
              )}
            >
              {e.rotulo} ({todos.filter((r) => etapaDe(r) === e.chave).length})
            </button>
          ))}
        </div>

        {reparos.erro ? (
          <div className="p-5">
            <Alerta titulo="Não foi possível carregar as peças em reparo">
              <p>{reparos.erro}</p>
              <Botao variante="secundario" tamanho="pequeno" className="mt-3" onClick={reparos.recarregar}>
                Tentar de novo
              </Botao>
            </Alerta>
          </div>
        ) : !reparos.dados ? (
          <Carregando />
        ) : visiveis.length === 0 ? (
          <EstadoVazio icone={<Wrench className="size-6" aria-hidden />} titulo={atual.vazio} />
        ) : (
          <ul className="divide-y divide-slate-200 dark:divide-slate-800">
            {visiveis.map((r) => (
              <li key={r.id} className="flex flex-wrap items-start gap-3 px-5 py-4">
                <div className="min-w-0 flex-1 basis-72 text-sm text-slate-600 dark:text-slate-300">
                  <p className="flex flex-wrap items-center gap-2">
                    <span className="font-bold break-words text-slate-900 dark:text-slate-50">
                      {quantidadeTexto(r.quantidade)} × {r.descricao}
                    </span>
                    {r.retornado_em && (
                      <Etiqueta
                        tom={r.resultado === 'Aprovado' ? 'sucesso' : r.resultado ? 'perigo' : 'alerta'}
                      >
                        {r.resultado ?? 'Não testado'}
                      </Etiqueta>
                    )}
                  </p>
                  <p>
                    {[r.codigo, r.linha, r.maquina].filter(Boolean).join(' · ')}
                  </p>
                  <p className="text-slate-500 dark:text-slate-400">
                    Enviada em {dataHora(r.enviado_em)} por {r.enviado_por}
                    {r.retornado_em && ` · Voltou em ${dataHora(r.retornado_em)}`}
                    {r.testado_por && ` · Testado por ${r.testado_por}`}
                  </p>
                  {r.observacao && <p className="break-words">Obs.: {r.observacao}</p>}
                </div>
                <div className="flex gap-1">
                  <Botao
                    variante="secundario"
                    tamanho="pequeno"
                    icone={<ClipboardCheck className="size-4" aria-hidden />}
                    onClick={() => setAtualizando(r)}
                  >
                    {etapa === 'enviadas' ? 'Voltou do reparo' : etapa === 'voltaram' ? 'Registrar teste' : 'Corrigir'}
                  </Botao>
                  {ehAdmin && (
                    <Botao
                      variante="fantasma"
                      tamanho="pequeno"
                      aria-label={`Excluir ${r.descricao}`}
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

      {atualizando && (
        <FormularioAndamento
          key={atualizando.id}
          reparo={atualizando}
          tecnicos={tecnicos}
          aoFechar={() => setAtualizando(null)}
          aoSalvar={(nova) => {
            setAtualizando(null);
            setEtapa(nova);
            reparos.recarregar();
          }}
        />
      )}

      <Modal
        aberto={paraExcluir !== null}
        aoFechar={() => setParaExcluir(null)}
        titulo="Excluir registro de reparo"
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
          O histórico de <strong>{paraExcluir?.descricao}</strong> some da lista para todos. Excluir mesmo
          assim?
        </p>
      </Modal>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Envio                                                               */
/* ------------------------------------------------------------------ */

function FormularioEnvio({ tecnicos, aoEnviar }: { tecnicos: Tecnico[]; aoEnviar: () => void }) {
  const { lookups } = useLookups();
  const avisar = useAviso();
  const catalogo = useApi<Peca[]>(async () => (await armazemPecas('pecas')).listar(), 'pecas');

  const [linhaId, setLinhaId] = useState('');
  const [maquinaId, setMaquinaId] = useState('');
  const [enviadoPor, setEnviadoPor] = useState('');
  const [enviadoEm, setEnviadoEm] = useState(() => diaISO());
  const [busca, setBusca] = useState('');
  const [peca, setPeca] = useState<Peca | null>(null);
  // Fora do estoque: equipamento ou peça que não está no cadastro, digitado à mão.
  const [doEstoque, setDoEstoque] = useState(true);
  const [nomeLivre, setNomeLivre] = useState('');
  const [codigoLivre, setCodigoLivre] = useState('');
  const [quantidade, setQuantidade] = useState('1');
  const [observacao, setObservacao] = useState('');
  const [tentou, setTentou] = useState(false);
  const [salvando, setSalvando] = useState(false);

  const linha = lookups.setores.find((s) => String(s.id) === linhaId);
  const maquinas = somenteAtivos(lookups.maquinas).filter((m) => String(m.setor_id) === linhaId);
  const maquina = maquinas.find((m) => String(m.id) === maquinaId);
  const qtd = lerQuantidade(quantidade);
  const descricao = doEstoque ? (peca?.descricao ?? '') : umEspaco(nomeLivre);
  const codigo = doEstoque ? (peca?.codigo ?? null) : umEspaco(codigoLivre) || null;

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setTentou(true);
    if (!linha || !maquina || !enviadoPor || !enviadoEm || descricao.length < 3 || !(qtd > 0)) {
      avisar('Confira os campos destacados.', 'erro');
      return;
    }
    setSalvando(true);
    try {
      await enviarParaReparo({
        codigo,
        descricao,
        quantidade: qtd,
        linha: nomeLinha(linha.nome),
        maquina: umEspaco(`${maquina.codigo} ${maquina.nome}`),
        observacao: observacao.trim() || null,
        enviado_por: enviadoPor,
        enviado_em: enviadoEm,
      });
      avisar('Envio registrado.');
      // Linha, máquina e responsável ficam, para registrar a próxima peça.
      setBusca('');
      setPeca(null);
      setNomeLivre('');
      setCodigoLivre('');
      setQuantidade('1');
      setObservacao('');
      setTentou(false);
      aoEnviar();
    } catch (erro) {
      avisar(mensagem(erro, 'Não foi possível registrar o envio.'), 'erro');
    } finally {
      setSalvando(false);
    }
  }

  const falta = (ok: boolean, texto = 'Escolha uma opção.') => (tentou && !ok ? texto : undefined);

  return (
    <Cartao titulo="Enviar peça para reparo" className="mb-6">
      <form onSubmit={enviar} noValidate>
        <div className="grid gap-4 md:grid-cols-3">
          <Campo rotulo="Linha" obrigatorio erro={falta(Boolean(linha))}>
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
                {somenteAtivos(lookups.setores).map((l) => (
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
            erro={falta(Boolean(maquina))}
            dica={linhaId && maquinas.length === 0 ? 'Esta linha não tem máquina. Inclua em Cadastros.' : undefined}
          >
            {(id) => (
              <Selecao id={id} value={maquinaId} disabled={!linhaId} onChange={(e) => setMaquinaId(e.target.value)}>
                <option value="">{linhaId ? 'Selecione...' : 'Escolha a linha primeiro'}</option>
                {maquinas.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.codigo} · {m.nome}
                  </option>
                ))}
              </Selecao>
            )}
          </Campo>
          <Campo rotulo="Enviado por" obrigatorio erro={falta(Boolean(enviadoPor))}>
            {(id) => <SelecaoTecnico id={id} tecnicos={tecnicos} valor={enviadoPor} aoMudar={setEnviadoPor} />}
          </Campo>

          <div className="md:col-span-3">
            <Opcoes
              rotulo="Origem da peça"
              opcoes={['Do estoque', 'Fora do estoque']}
              valor={doEstoque ? 'Do estoque' : 'Fora do estoque'}
              aoMudar={(v) => setDoEstoque(v === 'Do estoque')}
            />
          </div>

          {doEstoque ? (
            <Campo
              rotulo="Peça do estoque"
              obrigatorio
              erro={falta(Boolean(peca), busca.trim() ? 'Escolha a peça na lista, ou marque Fora do estoque.' : 'Informe a peça.')}
              dica={
                peca
                  ? `${peca.descricao} · Local: ${peca.posicao ?? 'sem posição'}`
                  : catalogo.erro
                    ? 'O cadastro de peças não carregou. Use Fora do estoque.'
                    : 'Busque por código ou descrição e escolha na lista.'
              }
            >
              {(id) => (
                <BuscaPeca
                  id={id}
                  rotulo="Peça do estoque"
                  pecas={(catalogo.dados ?? []).filter((p) => p.ativo === 1)}
                  texto={busca}
                  invalido={tentou && !peca}
                  aoDigitar={(t) => {
                    setBusca(t);
                    setPeca(null);
                  }}
                  aoEscolher={(p) => {
                    setBusca(p.codigo);
                    setPeca(p);
                  }}
                />
              )}
            </Campo>
          ) : (
            <Campo
              rotulo="Peça ou equipamento"
              obrigatorio
              erro={falta(descricao.length >= 3, 'Escreva o nome da peça ou do equipamento.')}
              dica="O que está indo para o reparo, do jeito que vocês chamam."
            >
              {(id) => (
                <Entrada
                  id={id}
                  value={nomeLivre}
                  placeholder="Inversor da esteira de saída"
                  onChange={(e) => setNomeLivre(e.target.value)}
                />
              )}
            </Campo>
          )}
          <Campo rotulo="Quantidade" obrigatorio erro={falta(qtd > 0, 'Informe um número, como 1 ou 1,5.')}>
            {(id) => (
              <Entrada
                id={id}
                inputMode="decimal"
                value={quantidade}
                onChange={(e) => setQuantidade(e.target.value)}
              />
            )}
          </Campo>
          <Campo rotulo="Data do envio" obrigatorio erro={falta(Boolean(enviadoEm), 'Informe a data.')}>
            {(id) => (
              <Entrada
                id={id}
                type="date"
                max={diaISO()}
                value={enviadoEm}
                onChange={(e) => setEnviadoEm(e.target.value)}
              />
            )}
          </Campo>
        </div>
        {!doEstoque && (
          <Campo rotulo="Código ou nº de série" className="mt-4" dica="Opcional.">
            {(id) => <Entrada id={id} value={codigoLivre} onChange={(e) => setCodigoLivre(e.target.value)} />}
          </Campo>
        )}
        <Campo rotulo="Observação" className="mt-4" dica="Opcional. Defeito ou oficina, por exemplo.">
          {(id) => <Entrada id={id} value={observacao} onChange={(e) => setObservacao(e.target.value)} />}
        </Campo>
        <div className="mt-5 flex justify-end">
          <Botao
            type="submit"
            className="w-full sm:w-auto"
            carregando={salvando}
            icone={<Save className="size-4" aria-hidden />}
          >
            Registrar envio
          </Botao>
        </div>
      </form>
    </Cartao>
  );
}

/* ------------------------------------------------------------------ */
/* Retorno e teste                                                     */
/* ------------------------------------------------------------------ */

function FormularioAndamento({
  reparo,
  tecnicos,
  aoFechar,
  aoSalvar,
}: {
  reparo: Reparo;
  tecnicos: Tecnico[];
  aoFechar: () => void;
  aoSalvar: (etapa: Etapa) => void;
}) {
  const avisar = useAviso();
  const [retornadoEm, setRetornadoEm] = useState(reparo.retornado_em ?? diaISO());
  const [testado, setTestado] = useState(reparo.resultado !== null);
  const [resultado, setResultado] = useState<Resultado | null>(reparo.resultado);
  const [testadoPor, setTestadoPor] = useState(reparo.testado_por ?? '');
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (retornadoEm && retornadoEm < reparo.enviado_em) {
      return setErro(`A peça não pode ter voltado antes do envio (${dataHora(reparo.enviado_em)}).`);
    }
    if (testado && !retornadoEm) return setErro('Informe quando a peça voltou para registrar o teste.');
    if (testado && !resultado) return setErro('Escolha Aprovado ou Reprovado.');
    if (testado && !testadoPor) return setErro('Informe quem testou.');

    const andamento = {
      retornado_em: retornadoEm || null,
      resultado: testado ? resultado : null,
      testado_por: testado ? testadoPor : null,
    };
    setErro(null);
    setSalvando(true);
    try {
      await atualizarReparo(reparo.id, andamento);
      avisar('Registro atualizado.');
      aoSalvar(etapaDe({ ...reparo, ...andamento }));
    } catch (falha) {
      setErro(mensagem(falha, 'Não foi possível salvar.'));
      setSalvando(false);
    }
  }

  return (
    <Modal
      aberto
      aoFechar={aoFechar}
      titulo="Retorno e teste"
      descricao={`${quantidadeTexto(reparo.quantidade)} × ${reparo.descricao}`}
      largura="max-w-lg"
      rodape={
        <>
          <Botao variante="secundario" onClick={aoFechar}>
            Cancelar
          </Botao>
          <Botao type="submit" form="form-andamento" carregando={salvando} icone={<Save className="size-4" aria-hidden />}>
            Salvar
          </Botao>
        </>
      }
    >
      <form id="form-andamento" onSubmit={salvar} className="space-y-5" noValidate>
        {erro && <Alerta>{erro}</Alerta>}
        <Campo rotulo="Voltou do reparo em" dica="Apague a data se a peça ainda não voltou.">
          {(id) => (
            <Entrada
              id={id}
              type="date"
              min={reparo.enviado_em}
              max={diaISO()}
              value={retornadoEm}
              onChange={(e) => setRetornadoEm(e.target.value)}
            />
          )}
        </Campo>

        <Opcoes
          rotulo="Teste"
          opcoes={['Não testado', 'Testado']}
          valor={testado ? 'Testado' : 'Não testado'}
          aoMudar={(v) => setTestado(v === 'Testado')}
        />

        {testado && (
          <>
            <Opcoes
              rotulo="Resultado"
              opcoes={['Aprovado', 'Reprovado']}
              valor={resultado}
              aoMudar={setResultado}
            />
            <Campo rotulo="Testado por" obrigatorio>
              {(id) => <SelecaoTecnico id={id} tecnicos={tecnicos} valor={testadoPor} aoMudar={setTestadoPor} />}
            </Campo>
          </>
        )}
      </form>
    </Modal>
  );
}

function Opcoes<T extends string>({
  rotulo,
  opcoes,
  valor,
  aoMudar,
}: {
  rotulo: string;
  opcoes: readonly T[];
  valor: T | null;
  aoMudar: (v: T) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-semibold text-slate-700 dark:text-slate-300">{rotulo}</legend>
      <div className="grid grid-cols-2 gap-2">
        {opcoes.map((o) => (
          <label
            key={o}
            className="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-slate-300 px-3 text-sm font-semibold text-slate-700 has-checked:border-marca-600 has-checked:bg-marca-50 dark:border-slate-700 dark:text-slate-200 dark:has-checked:border-marca-500 dark:has-checked:bg-marca-500/15"
          >
            <input
              type="radio"
              name={rotulo}
              checked={o === valor}
              onChange={() => aoMudar(o)}
              className="size-4 accent-marca-600"
            />
            {o}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Guarda o nome, não o id: o histórico não muda se o cadastro mudar. */
function SelecaoTecnico({
  id,
  tecnicos,
  valor,
  aoMudar,
}: {
  id: string;
  tecnicos: Tecnico[];
  valor: string;
  aoMudar: (nome: string) => void;
}) {
  const nomes = tecnicos.map((t) => umEspaco(t.nome));
  // Quem já estava no registro continua aparecendo, mesmo inativado depois.
  if (valor && !nomes.includes(valor)) nomes.unshift(valor);
  return (
    <Selecao id={id} value={valor} onChange={(e) => aoMudar(e.target.value)}>
      <option value="">Selecione...</option>
      {nomes.map((n) => (
        <option key={n} value={n}>
          {n}
        </option>
      ))}
    </Selecao>
  );
}
