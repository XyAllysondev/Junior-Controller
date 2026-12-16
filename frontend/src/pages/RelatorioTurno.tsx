import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Copy, Eraser, OctagonAlert, Plus, Send, SquarePen, Trash2 } from 'lucide-react';

import { FormularioParada } from '../components/FormularioParada';
import { TituloPagina } from '../components/Layout';
import {
  Alerta,
  AreaTexto,
  Botao,
  Campo,
  Carregando,
  Cartao,
  cx,
  Entrada,
  Etiqueta,
  Modal,
  Selecao,
  useAviso,
} from '../components/ui';
import {
  api,
  ErroApi,
  type ListaOcorrencias,
  type Ocorrencia,
  type Tecnico,
  type Turno,
} from '../lib/api';
import { useAdmin } from '../lib/admin';
import { somenteAtivos, useLookups } from '../lib/dados';
import { agoraInput, paraInput } from '../lib/formato';
import { useApi } from '../lib/hooks';
import { enviarWhatsApp } from '../lib/whatsapp';
import {
  janela,
  lerRelatorio,
  linhasDoRelatorio,
  paradasDaLinha,
  relatorioVazio,
  salvarRelatorio,
  textoParada,
  textoRelatorio,
  turnoDe,
  umEspaco,
  type Relatorio,
} from '../lib/relatorio';

export function RelatorioTurno() {
  const { lookups, carregando, erro } = useLookups();
  const turnos = somenteAtivos(lookups.turnos);

  return (
    <>
      <TituloPagina
        titulo="Relatório de turno"
        descricao="Preencha o que foi feito em cada linha e envie para o grupo da manutenção no WhatsApp."
      />
      {erro ? (
        <Alerta titulo="Erro ao carregar os cadastros">{erro}</Alerta>
      ) : carregando && turnos.length === 0 ? (
        <Carregando />
      ) : turnos.length === 0 ? (
        <Alerta titulo="Nenhum turno ativo">Cadastre os turnos em Cadastros para usar o relatório.</Alerta>
      ) : (
        <Formulario turnos={turnos} tecnicos={somenteAtivos(lookups.tecnicos)} />
      )}
    </>
  );
}

function Formulario({ turnos, tecnicos }: { turnos: Turno[]; tecnicos: Tecnico[] }) {
  const avisar = useAviso();
  const { ehAdmin } = useAdmin();
  // O Painel manda o horário de uma parada em aberto para cair no turno dela.
  const [params] = useSearchParams();
  const [onde, setOnde] = useState(() => {
    const em = params.get('em') ?? '';
    const momento = /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(em) ? em : agoraInput();
    const { turno, data } = turnoDe(turnos, momento);
    return { data, turnoId: turno!.id };
  });
  const [relatorio, setRelatorio] = useState(() => lerRelatorio(onde.data, onde.turnoId));
  const [falhaAoSalvar, setFalhaAoSalvar] = useState(false);
  const [confirmandoLimpeza, setConfirmandoLimpeza] = useState(false);

  const turno = turnos.find((t) => t.id === onde.turnoId) ?? turnos[0];
  const { de, ate } = janela(turno, onde.data);

  const [formParada, setFormParada] = useState<{ linha?: string; registro?: Ocorrencia } | null>(null);
  const [paraExcluir, setParaExcluir] = useState<Ocorrencia | null>(null);
  const noTurno = (o: Ocorrencia) => {
    const inicio = paraInput(o.aberto_em);
    return inicio >= de && inicio < ate;
  };
  const consulta = useApi(
    async () => ({
      chave: de,
      itens: (
        await api.get<ListaOcorrencias>('/ocorrencias', {
          de: de.slice(0, 10),
          ate: ate.slice(0, 10),
          porPagina: 500,
        })
      ).itens
        .filter((o) => o.parou_producao === 1 && noTurno(o))
        .sort((a, b) => a.aberto_em.localeCompare(b.aberto_em)),
    }),
    de,
  );
  // Ao trocar de turno, não mostra as paradas do turno anterior enquanto carrega.
  const paradas = consulta.dados?.chave === de ? consulta.dados.itens : [];
  const paradasProntas = !consulta.erro && consulta.dados?.chave === de;

  const texto = textoRelatorio(onde.data, turno.nome, relatorio, paradas);
  const agora = agoraInput();

  function abrir(novo: typeof onde) {
    setOnde(novo);
    setRelatorio(lerRelatorio(novo.data, novo.turnoId));
  }

  function mudar(mudancas: Partial<Relatorio>) {
    const novo = { ...relatorio, ...mudancas };
    setRelatorio(novo);
    setFalhaAoSalvar(!salvarRelatorio(onde.data, onde.turnoId, novo));
  }

  const mudarLinha = (linha: string, itens: string[]) =>
    mudar({ chamados: { ...relatorio.chamados, [linha]: itens } });

  /* Os técnicos são texto livre ("Junior/Carlos"); os botões só
     acrescentam ou tiram o nome da lista. */
  const nomes = relatorio.tecnicos.split('/').map(umEspaco).filter(Boolean);
  const alternarTecnico = (nome: string) =>
    mudar({
      tecnicos: (nomes.includes(nome) ? nomes.filter((n) => n !== nome) : [...nomes, nome]).join('/'),
    });

  function conferir(): boolean {
    if (nomes.length === 0) {
      avisar('Informe os técnicos do turno antes de enviar.', 'erro');
      return false;
    }
    if (!paradasProntas) {
      avisar('As paradas de linha ainda não carregaram. Tente de novo em instantes.', 'erro');
      return false;
    }
    return true;
  }

  async function excluirParada() {
    if (!paraExcluir) return;
    try {
      await api.del(`/ocorrencias/${paraExcluir.id}`);
      avisar('Parada excluída.');
      setParaExcluir(null);
      consulta.recarregar();
    } catch (e) {
      avisar(e instanceof ErroApi ? e.message : 'Não foi possível excluir.', 'erro');
    }
  }

  async function copiar() {
    if (!conferir()) return;
    try {
      await navigator.clipboard.writeText(texto);
      avisar('Relatório copiado. É só colar no grupo.');
    } catch {
      avisar('O navegador não deixou copiar. Selecione o texto da prévia e copie.', 'erro');
    }
  }

  function enviar() {
    if (conferir()) enviarWhatsApp(texto);
  }

  return (
    <div className="grid items-start gap-6 xl:grid-cols-5">
      <div className="space-y-6 xl:col-span-3">
        {falhaAoSalvar && (
          <Alerta titulo="O rascunho não está sendo salvo">
            O navegador bloqueou o armazenamento. Envie o relatório antes de fechar a página.
          </Alerta>
        )}

        {consulta.erro && (
          <Alerta titulo="Não foi possível carregar as paradas de linha">
            <p>{consulta.erro}</p>
            <Botao variante="secundario" tamanho="pequeno" className="mt-3" onClick={consulta.recarregar}>
              Tentar de novo
            </Botao>
          </Alerta>
        )}

        <Cartao titulo="Turno">
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo rotulo="Data" dica="No turno da noite, use o dia em que o turno começou.">
              {(id) => (
                <Entrada
                  id={id}
                  type="date"
                  value={onde.data}
                  onChange={(e) => e.target.value && abrir({ ...onde, data: e.target.value })}
                />
              )}
            </Campo>
            <Campo rotulo="Turno">
              {(id) => (
                <Selecao
                  id={id}
                  value={onde.turnoId}
                  onChange={(e) => abrir({ ...onde, turnoId: Number(e.target.value) })}
                >
                  {turnos.map((t) => (
                    <option key={t.id} value={t.id}>
                      {umEspaco(t.nome)} ({t.hora_inicio} às {t.hora_fim})
                    </option>
                  ))}
                </Selecao>
              )}
            </Campo>
          </div>

          <Campo
            className="mt-4"
            rotulo="Técnicos"
            obrigatorio
            dica="Separe os nomes com barra ou toque nos nomes cadastrados."
          >
            {(id) => (
              <Entrada
                id={id}
                value={relatorio.tecnicos}
                placeholder="Junior/Carlos/Luis"
                onChange={(e) => mudar({ tecnicos: e.target.value })}
              />
            )}
          </Campo>
          {tecnicos.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {tecnicos.map((t) => {
                const nome = umEspaco(t.nome);
                const marcado = nomes.includes(nome);
                return (
                  <button
                    key={t.id}
                    type="button"
                    aria-pressed={marcado}
                    onClick={() => alternarTecnico(nome)}
                    className={cx(
                      'min-h-10 cursor-pointer rounded-lg px-3 text-sm font-semibold transition-colors',
                      marcado
                        ? 'bg-marca-600 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700',
                    )}
                  >
                    {nome}
                  </button>
                );
              })}
            </div>
          )}
        </Cartao>

        <Cartao titulo="Chamados por linha" subtitulo="Linha sem nada preenchido sai como “Sem chamado”. Se a linha parou, use Parada: ela entra aqui e no Painel." semPadding>
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {linhasDoRelatorio(paradas).map((linha) => {
              const daLinha = paradasDaLinha(paradas, linha);
              const itens = relatorio.chamados[linha] ?? [];
              return (
                <li key={linha} className="px-5 py-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-bold text-slate-900 dark:text-slate-50">{linha}</h3>
                    {daLinha.length === 0 && !itens.some((t) => t.trim()) && <Etiqueta>Sem chamado</Etiqueta>}
                    <Botao
                      className="ml-auto"
                      variante="secundario"
                      tamanho="pequeno"
                      icone={<OctagonAlert className="size-4" aria-hidden />}
                      aria-label={`Registrar parada de linha em ${linha}`}
                      onClick={() => setFormParada({ linha })}
                    >
                      Parada
                    </Botao>
                    <Botao
                      variante="secundario"
                      tamanho="pequeno"
                      icone={<Plus className="size-4" aria-hidden />}
                      aria-label={`Adicionar chamado em ${linha}`}
                      onClick={() => mudarLinha(linha, [...itens, ''])}
                    >
                      Chamado
                    </Botao>
                  </div>
                  {daLinha.map((p) => (
                    <div
                      key={p.id}
                      className="mt-3 flex items-start gap-2 rounded-xl bg-rose-50 py-2 pr-2 pl-4 dark:bg-rose-500/10"
                    >
                      <p className="min-w-0 flex-1 py-1 text-sm leading-relaxed break-words whitespace-pre-line text-slate-800 dark:text-slate-100">
                        {textoParada(p)}
                      </p>
                      <Botao
                        variante="fantasma"
                        tamanho="pequeno"
                        aria-label={`Editar parada de ${linha}`}
                        title="Editar"
                        onClick={() => setFormParada({ registro: p })}
                      >
                        <SquarePen className="size-4" aria-hidden />
                      </Botao>
                      {ehAdmin && (
                        <Botao
                          variante="fantasma"
                          tamanho="pequeno"
                          aria-label={`Excluir parada de ${linha}`}
                          title="Excluir"
                          onClick={() => setParaExcluir(p)}
                        >
                          <Trash2 className="size-4" aria-hidden />
                        </Botao>
                      )}
                    </div>
                  ))}
                  {itens.map((item, i) => (
                    <div key={i} className="mt-3 flex items-start gap-2">
                      <AreaTexto
                        value={item}
                        rows={2}
                        autoFocus={item === ''}
                        aria-label={`${linha}, chamado ${i + 1}`}
                        placeholder="O que aconteceu e o que foi feito"
                        onChange={(e) =>
                          mudarLinha(linha, itens.map((t, j) => (j === i ? e.target.value : t)))
                        }
                      />
                      <Botao
                        variante="fantasma"
                        tamanho="pequeno"
                        aria-label={`Remover chamado ${i + 1} de ${linha}`}
                        title="Remover"
                        onClick={() => mudarLinha(linha, itens.filter((_, j) => j !== i))}
                      >
                        <Trash2 className="size-4" aria-hidden />
                      </Botao>
                    </div>
                  ))}
                </li>
              );
            })}
          </ul>
        </Cartao>

        <Cartao titulo="Fechamento">
          <Campo rotulo="Texto final" dica="Apague se não se aplicar a este turno.">
            {(id) => (
              <AreaTexto
                id={id}
                rows={2}
                value={relatorio.observacao}
                onChange={(e) => mudar({ observacao: e.target.value })}
              />
            )}
          </Campo>
        </Cartao>
      </div>

      <Cartao
        className="xl:sticky xl:top-6 xl:col-span-2"
        titulo="Prévia da mensagem"
        subtitulo="Os chamados ficam salvos neste aparelho enquanto você digita."
      >
        <pre className="max-h-[60vh] overflow-y-auto rounded-xl bg-slate-50 p-4 font-sans text-sm leading-relaxed break-words whitespace-pre-wrap text-slate-800 dark:bg-slate-950 dark:text-slate-100">
          {texto}
        </pre>
        <div className="mt-4 flex flex-wrap gap-2">
          <Botao icone={<Send className="size-4" aria-hidden />} onClick={enviar}>
            Enviar no WhatsApp
          </Botao>
          <Botao
            variante="secundario"
            icone={<Copy className="size-4" aria-hidden />}
            onClick={() => void copiar()}
          >
            Copiar
          </Botao>
          <Botao
            variante="fantasma"
            icone={<Eraser className="size-4" aria-hidden />}
            onClick={() => setConfirmandoLimpeza(true)}
          >
            Limpar
          </Botao>
        </div>
      </Cartao>

      <FormularioParada
        aberto={formParada !== null}
        aoFechar={() => setFormParada(null)}
        linha={formParada?.linha}
        registro={formParada?.registro}
        abertura={agora >= de && agora < ate ? agora : de}
        aoSalvar={(salva) => {
          if (!noTurno(salva)) avisar('O horário desta parada é de outro turno: ela sai no relatório dele.', 'info');
          consulta.recarregar();
        }}
      />

      <Modal
        aberto={paraExcluir !== null}
        aoFechar={() => setParaExcluir(null)}
        titulo="Excluir parada de linha"
        largura="max-w-lg"
        rodape={
          <>
            <Botao variante="secundario" onClick={() => setParaExcluir(null)}>
              Cancelar
            </Botao>
            <Botao variante="perigo" onClick={() => void excluirParada()}>
              Excluir
            </Botao>
          </>
        }
      >
        <p className="text-sm text-slate-600 dark:text-slate-300">
          A parada some do relatório e dos indicadores do Painel, para todos. Excluir mesmo assim?
        </p>
      </Modal>

      <Modal
        aberto={confirmandoLimpeza}
        aoFechar={() => setConfirmandoLimpeza(false)}
        titulo="Limpar relatório"
        largura="max-w-lg"
        rodape={
          <>
            <Botao variante="secundario" onClick={() => setConfirmandoLimpeza(false)}>
              Cancelar
            </Botao>
            <Botao
              variante="perigo"
              onClick={() => {
                mudar(relatorioVazio());
                setConfirmandoLimpeza(false);
              }}
            >
              Limpar
            </Botao>
          </>
        }
      >
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Apagar os técnicos e os chamados preenchidos para esta data e este turno? As paradas de linha
          registradas continuam.
        </p>
      </Modal>
    </div>
  );
}
