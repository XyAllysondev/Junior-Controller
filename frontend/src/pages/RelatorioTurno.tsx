import { useState } from 'react';
import { Copy, Eraser, Plus, Send, Trash2 } from 'lucide-react';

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
import type { Tecnico, Turno } from '../lib/api';
import { somenteAtivos, useLookups } from '../lib/dados';
import { agoraInput } from '../lib/formato';
import {
  lerRelatorio,
  LINHAS,
  relatorioVazio,
  salvarRelatorio,
  textoRelatorio,
  turnoAtual,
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
  const [onde, setOnde] = useState(() => {
    const { turno, data } = turnoAtual(turnos, agoraInput().slice(11));
    return { data, turnoId: turno!.id };
  });
  const [relatorio, setRelatorio] = useState(() => lerRelatorio(onde.data, onde.turnoId));
  const [falhaAoSalvar, setFalhaAoSalvar] = useState(false);
  const [confirmandoLimpeza, setConfirmandoLimpeza] = useState(false);

  const turno = turnos.find((t) => t.id === onde.turnoId);
  const texto = textoRelatorio(onde.data, turno?.nome ?? '', relatorio);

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
    if (nomes.length > 0) return true;
    avisar('Informe os técnicos do turno antes de enviar.', 'erro');
    return false;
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
    if (!conferir()) return;
    window.open(`https://wa.me/?text=${encodeURIComponent(texto)}`, '_blank', 'noopener');
  }

  return (
    <div className="grid items-start gap-6 xl:grid-cols-5">
      <div className="space-y-6 xl:col-span-3">
        {falhaAoSalvar && (
          <Alerta titulo="O rascunho não está sendo salvo">
            O navegador bloqueou o armazenamento. Envie o relatório antes de fechar a página.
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

        <Cartao titulo="Chamados por linha" subtitulo="Linha sem nada preenchido sai como “Sem chamado”." semPadding>
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {LINHAS.map((linha) => {
              const itens = relatorio.chamados[linha] ?? [];
              return (
                <li key={linha} className="px-5 py-4">
                  <div className="flex items-center gap-3">
                    <h3 className="font-bold text-slate-900 dark:text-slate-50">{linha}</h3>
                    {!itens.some((t) => t.trim()) && <Etiqueta>Sem chamado</Etiqueta>}
                    <Botao
                      className="ml-auto"
                      variante="secundario"
                      tamanho="pequeno"
                      icone={<Plus className="size-4" aria-hidden />}
                      aria-label={`Adicionar chamado em ${linha}`}
                      onClick={() => mudarLinha(linha, [...itens, ''])}
                    >
                      Chamado
                    </Botao>
                  </div>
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
        subtitulo="Salva neste aparelho enquanto você digita."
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
          Apagar tudo o que foi preenchido para esta data e este turno?
        </p>
      </Modal>
    </div>
  );
}
