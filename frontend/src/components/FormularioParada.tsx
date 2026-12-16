import { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import {
  Alerta,
  AreaTexto,
  Botao,
  Campo,
  Entrada,
  Modal,
  Selecao,
  useAviso,
} from './ui';
import { api, ErroApi, type Ocorrencia } from '../lib/api';
import { somenteAtivos, useLookups } from '../lib/dados';
import { paraInput } from '../lib/formato';
import { nomeLinha } from '../lib/relatorio';

type Formulario = {
  maquina_id: string;
  motivo_id: string;
  descricao: string;
  causa: string;
  solucao: string;
  aberto_em: string;
  atendido_em: string;
  fim_em: string;
};

const vazio = (abertura: string): Formulario => ({
  maquina_id: '',
  motivo_id: '',
  descricao: '',
  causa: '',
  solucao: '',
  aberto_em: abertura,
  atendido_em: '',
  fim_em: '',
});

const doRegistro = (o: Ocorrencia): Formulario => ({
  maquina_id: String(o.maquina_id),
  motivo_id: o.motivo_id ? String(o.motivo_id) : '',
  descricao: o.descricao,
  causa: o.causa ?? '',
  solucao: o.solucao ?? '',
  aberto_em: paraInput(o.aberto_em),
  atendido_em: paraInput(o.atendido_em),
  fim_em: paraInput(o.fim_em),
});

/**
 * Parada de linha com FCA. Grava em ocorrencias, de onde saem os
 * indicadores do Painel e do TA por turno.
 */
export function FormularioParada({
  aberto,
  aoFechar,
  aoSalvar,
  registro,
  linha,
  abertura,
}: {
  aberto: boolean;
  aoFechar: () => void;
  aoSalvar: (salva: Ocorrencia) => void;
  /** Quando vem preenchido, o formulario edita em vez de criar. */
  registro?: Ocorrencia | null;
  /** Mostra só as máquinas desta linha, quando ela tem máquinas. */
  linha?: string;
  /** Horário sugerido para uma parada nova. */
  abertura: string;
}) {
  const { lookups } = useLookups();
  const avisar = useAviso();

  const [form, setForm] = useState<Formulario>(() => vazio(abertura));
  const [erros, setErros] = useState<Record<string, string>>({});
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (!aberto) return;
    setForm(registro ? doRegistro(registro) : vazio(abertura));
    setErros({});
    // A abertura sugerida só vale no momento em que o formulário abre.
  }, [aberto, registro]);

  const definir = <K extends keyof Formulario>(campo: K, valor: Formulario[K]) =>
    setForm((f) => ({ ...f, [campo]: valor }));

  const setorDaMaquina = (id: number | null) =>
    lookups.setores.find((s) => s.id === id)?.nome ?? 'Sem setor';
  const ativas = lookups.maquinas.filter((m) => m.ativo === 1 || m.id === registro?.maquina_id);
  const daLinha = ativas.filter((m) => linha && nomeLinha(setorDaMaquina(m.setor_id)) === linha);
  const maquinas = daLinha.length > 0 ? daLinha : ativas;

  // Agrupa as maquinas por setor no <select>, fica muito mais facil de achar
  const porSetor = maquinas.reduce<Record<string, typeof maquinas>>((acc, m) => {
    const chave = setorDaMaquina(m.setor_id);
    (acc[chave] ||= []).push(m);
    return acc;
  }, {});

  function validar(): boolean {
    const novos: Record<string, string> = {};
    if (!form.maquina_id) novos.maquina_id = 'Escolha a máquina que parou.';
    if (form.descricao.trim().length < 3)
      novos.descricao = 'Descreva a falha: o que aconteceu com a linha.';
    // FCA: na parada de linha, causa e ação são obrigatórias para encerrar.
    if (form.fim_em) {
      if (!form.causa.trim()) novos.causa = 'Informe a causa para encerrar uma parada de linha.';
      if (!form.solucao.trim()) novos.solucao = 'Informe a ação tomada para encerrar uma parada de linha.';
    }
    if (!form.aberto_em) novos.aberto_em = 'Informe quando a linha parou.';
    if (form.atendido_em && form.aberto_em && form.atendido_em < form.aberto_em)
      novos.atendido_em = 'O atendimento não pode começar antes da abertura.';
    if (form.fim_em && form.atendido_em && form.fim_em < form.atendido_em)
      novos.fim_em = 'O fim não pode ser anterior ao início do atendimento.';
    if (form.fim_em && !form.atendido_em)
      novos.atendido_em = 'Informe quando o atendimento começou para poder encerrar a parada.';
    setErros(novos);
    return Object.keys(novos).length === 0;
  }

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (!validar()) return;

    setSalvando(true);
    const corpo = {
      maquina_id: Number(form.maquina_id),
      motivo_id: form.motivo_id ? Number(form.motivo_id) : null,
      // Fora da tela, mas preservados em registros antigos.
      tecnico_id: registro?.tecnico_id ?? null,
      tipo: registro?.tipo ?? 'Corretiva',
      prioridade: registro?.prioridade ?? 'Media',
      descricao: form.descricao.trim(),
      causa: form.causa.trim() || null,
      solucao: form.solucao.trim() || null,
      parou_producao: 1,
      aberto_em: form.aberto_em,
      atendido_em: form.atendido_em || null,
      fim_em: form.fim_em || null,
    };

    try {
      const salva = registro
        ? await api.put<Ocorrencia>(`/ocorrencias/${registro.id}`, corpo)
        : await api.post<Ocorrencia>('/ocorrencias', corpo);
      avisar(registro ? 'Parada atualizada.' : 'Parada registrada.');
      aoSalvar(salva);
      aoFechar();
    } catch (e) {
      avisar(e instanceof ErroApi ? e.message : 'Não foi possível salvar.', 'erro');
    } finally {
      setSalvando(false);
    }
  }

  return (
    <Modal
      aberto={aberto}
      aoFechar={aoFechar}
      titulo={registro ? 'Editar parada de linha' : `Parada de linha${linha ? ` · ${linha}` : ''}`}
      descricao="Os campos marcados com * são obrigatórios. Os horários podem ser preenchidos depois."
      largura="max-w-3xl"
      rodape={
        <>
          <Botao variante="secundario" onClick={aoFechar} type="button">
            Cancelar
          </Botao>
          <Botao
            type="submit"
            form="form-parada"
            carregando={salvando}
            icone={<Save className="size-4" aria-hidden />}
          >
            {registro ? 'Salvar alterações' : 'Registrar parada'}
          </Botao>
        </>
      }
    >
      <form id="form-parada" onSubmit={enviar} className="space-y-6" noValidate>
        {maquinas.length === 0 && (
          <Alerta tom="alerta" titulo="Nenhuma máquina cadastrada">
            Não dá para registrar uma parada sem saber de qual máquina ela é. Vá em{' '}
            <strong>Cadastros → Setores</strong>, crie os setores da fábrica, depois em{' '}
            <strong>Cadastros → Máquinas</strong> cadastre os equipamentos. Aí volte aqui.
          </Alerta>
        )}

        {/* ---------------- O que aconteceu ---------------- */}
        <div className="space-y-4">
          <h3 className="text-xs font-bold tracking-wide text-slate-500 uppercase dark:text-slate-400">
            O que aconteceu
          </h3>

          <div className="grid gap-4 sm:grid-cols-2">
            <Campo rotulo="Máquina" obrigatorio erro={erros.maquina_id}>
              {(id) => (
                <Selecao
                  id={id}
                  value={form.maquina_id}
                  onChange={(e) => definir('maquina_id', e.target.value)}
                  aria-invalid={Boolean(erros.maquina_id)}
                >
                  <option value="">Selecione...</option>
                  {Object.entries(porSetor).map(([setor, lista]) => (
                    <optgroup key={setor} label={setor}>
                      {lista.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.codigo} — {m.nome}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </Selecao>
              )}
            </Campo>

            <Campo rotulo="Motivo da parada" dica="Opcional, mas ajuda muito nos relatórios.">
              {(id) => (
                <Selecao
                  id={id}
                  value={form.motivo_id}
                  onChange={(e) => definir('motivo_id', e.target.value)}
                >
                  <option value="">Não informado</option>
                  {somenteAtivos(lookups.motivos).map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.nome} ({m.categoria})
                    </option>
                  ))}
                </Selecao>
              )}
            </Campo>
          </div>

            <fieldset className="space-y-4 rounded-xl border border-marca-200 bg-marca-50/40 p-4 dark:border-marca-500/30 dark:bg-marca-500/5">
              <legend className="px-1 text-xs font-bold tracking-wide text-marca-700 uppercase dark:text-marca-300">
                FCA da parada de linha
              </legend>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                A <strong>falha</strong> é obrigatória já na abertura. <strong>Causa</strong> e{' '}
                <strong>ação</strong> podem ser preenchidas depois, mas são obrigatórias para
                encerrar a parada.
              </p>

              <Campo rotulo="F · Falha" obrigatorio erro={erros.descricao} dica="O que aconteceu.">
                {(id) => (
                  <AreaTexto
                    id={id}
                    value={form.descricao}
                    onChange={(e) => definir('descricao', e.target.value)}
                    placeholder="Ex.: esteira parou no meio do ciclo, com ruído no motor principal"
                    aria-invalid={Boolean(erros.descricao)}
                  />
                )}
              </Campo>

              <Campo rotulo="C · Causa" erro={erros.causa} dica="Por que aconteceu.">
                {(id) => (
                  <AreaTexto
                    id={id}
                    value={form.causa}
                    onChange={(e) => definir('causa', e.target.value)}
                    placeholder="Ex.: rolamento do motor travado por falta de lubrificação"
                    aria-invalid={Boolean(erros.causa)}
                  />
                )}
              </Campo>

              <Campo rotulo="A · Ação" erro={erros.solucao} dica="O que foi feito para resolver.">
                {(id) => (
                  <AreaTexto
                    id={id}
                    value={form.solucao}
                    onChange={(e) => definir('solucao', e.target.value)}
                    placeholder="Ex.: rolamento substituído e plano de lubrificação ajustado"
                    aria-invalid={Boolean(erros.solucao)}
                  />
                )}
              </Campo>
            </fieldset>
        </div>

        {/* ---------------- Tempos ---------------- */}
        <div className="space-y-4 border-t border-slate-200 pt-6 dark:border-slate-800">
          <div>
            <h3 className="text-xs font-bold tracking-wide text-slate-500 uppercase dark:text-slate-400">
              Linha do tempo
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Parada → atendimento gera o <strong>TA</strong>. Atendimento → fim gera o{' '}
              <strong>MTTR</strong>.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <Campo rotulo="Início da parada" obrigatorio erro={erros.aberto_em}>
              {(id) => (
                <Entrada
                  id={id}
                  type="datetime-local"
                  value={form.aberto_em}
                  onChange={(e) => definir('aberto_em', e.target.value)}
                  aria-invalid={Boolean(erros.aberto_em)}
                />
              )}
            </Campo>

            <Campo rotulo="Início do atendimento" erro={erros.atendido_em}>
              {(id) => (
                <Entrada
                  id={id}
                  type="datetime-local"
                  value={form.atendido_em}
                  min={form.aberto_em || undefined}
                  onChange={(e) => definir('atendido_em', e.target.value)}
                  aria-invalid={Boolean(erros.atendido_em)}
                />
              )}
            </Campo>

            <Campo rotulo="Fim do reparo" erro={erros.fim_em}>
              {(id) => (
                <Entrada
                  id={id}
                  type="datetime-local"
                  value={form.fim_em}
                  min={form.atendido_em || form.aberto_em || undefined}
                  onChange={(e) => definir('fim_em', e.target.value)}
                  aria-invalid={Boolean(erros.fim_em)}
                />
              )}
            </Campo>
          </div>

        </div>
      </form>
    </Modal>
  );
}
