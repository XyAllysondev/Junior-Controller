/* ---------------------------------------------------------------------
 * Relatório de turno: o resumo que a manutenção manda no grupo do
 * WhatsApp no fim do turno.
 *
 * Os chamados ficam salvos neste aparelho (um relatório por data e
 * turno). As paradas de linha são gravadas no banco, como ocorrências,
 * porque alimentam o Painel; aqui elas só entram no texto.
 * ------------------------------------------------------------------ */

import type { Ocorrencia, Turno } from './api';
import { paraInput } from './formato';

/** Seções na ordem em que saem no relatório. */
export const LINHAS = [
  'LW1',
  'LW2',
  'L01',
  'L02',
  'L03',
  'L04',
  'L05',
  'L06',
  'Utilidades',
] as const;

export type Relatorio = {
  tecnicos: string;
  /** Chamados de cada linha; linha ausente ou vazia sai como "Sem chamado". */
  chamados: Record<string, string[]>;
  observacao: string;
};

export const relatorioVazio = (): Relatorio => ({
  tecnicos: '',
  chamados: {},
  observacao: "Realizado OS'S e rotas de inspeção.",
});

/* ------------------------------------------------------------------ */
/* Texto                                                               */
/* ------------------------------------------------------------------ */

export const umEspaco = (s: string) => s.replace(/\s+/g, ' ').trim();

/** Setor do cadastro ("L2") -> nome da linha no relatório ("L02"). */
export const nomeLinha = (setor: string) => umEspaco(setor).replace(/^L(\d)$/i, 'L0$1');

const linhaDaParada = (p: Ocorrencia) => nomeLinha(p.setor_nome ?? 'Sem setor');

export const paradasDaLinha = (paradas: Ocorrencia[], linha: string) =>
  paradas.filter((p) => linhaDaParada(p) === linha);

/** As linhas de sempre e, no fim, outros setores que tiveram parada. */
export const linhasDoRelatorio = (paradas: Ocorrencia[]): string[] => [
  ...new Set<string>([...LINHAS, ...paradas.map(linhaDaParada)]),
];

export function textoParada(p: Ocorrencia): string {
  const hora = (v: string) => paraInput(v).slice(11);
  const periodo = p.fim_em ? `${hora(p.aberto_em)} às ${hora(p.fim_em)}` : `desde ${hora(p.aberto_em)}, em aberto`;
  return [
    `🛑 PARADA DE LINHA (${periodo})`,
    `Máquina: ${umEspaco(`${p.maquina_codigo ?? ''} ${p.maquina_nome ?? ''}`)}`,
    `Falha: ${p.descricao.trim()}`,
    p.causa?.trim() && `Causa: ${p.causa.trim()}`,
    p.solucao?.trim() && `Ação: ${p.solucao.trim()}`,
  ]
    .filter(Boolean)
    .join('\n');
}

export function textoRelatorio(
  data: string,
  turno: string,
  r: Relatorio,
  paradas: Ocorrencia[],
): string {
  const [ano, mes, dia] = data.split('-');
  const linhas = [
    umEspaco(`RELATÓRIO ${turno}`).toUpperCase(),
    `📅 Data: ${dia}/${mes}/${ano}`,
    `👷 Tec(s).: ${umEspaco(r.tecnicos)}`,
    '━━━━━━━━━━━━━━━━━━━━',
  ];

  for (const linha of linhasDoRelatorio(paradas)) {
    const itens = [
      ...paradasDaLinha(paradas, linha).map(textoParada),
      ...(r.chamados[linha] ?? []).map((t) => t.trim()).filter(Boolean),
    ];
    if (itens.length === 0) {
      linhas.push(`${linha} — Sem chamado`);
      continue;
    }
    // Um chamado só não precisa de número.
    const numerados = itens.length === 1 ? itens : itens.map((t, i) => `${i + 1}° ${t}`);
    linhas.push(`${linha} — ${numerados.join('\n\n')}`, '');
  }

  const observacao = r.observacao.trim();
  if (observacao) linhas.push(observacao);
  return linhas.join('\n').trim();
}

/* ------------------------------------------------------------------ */
/* Turno atual                                                         */
/* ------------------------------------------------------------------ */

const somarDias = (data: string, dias: number) => {
  const d = new Date(`${data}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
};

/**
 * Turno em que cai um momento ("2026-12-15T02:30") e a data em que esse
 * turno começou. De madrugada, o turno que vira o dia é da véspera.
 */
export function turnoDe(turnos: Turno[], momento: string): { turno?: Turno; data: string } {
  const [data, hora] = momento.split('T');
  for (const turno of turnos) {
    const { hora_inicio: ini, hora_fim: fim } = turno;
    if (ini <= fim ? hora >= ini && hora < fim : hora >= ini) return { turno, data };
    if (ini > fim && hora < fim) return { turno, data: somarDias(data, -1) };
  }
  return { turno: turnos[0], data };
}

/** Começo e fim (exclusivo) do turno, no formato "2026-12-15T13:40". */
export function janela(turno: Turno, data: string): { de: string; ate: string } {
  const viraODia = turno.hora_inicio >= turno.hora_fim;
  return {
    de: `${data}T${turno.hora_inicio}`,
    ate: `${viraODia ? somarDias(data, 1) : data}T${turno.hora_fim}`,
  };
}

/* ------------------------------------------------------------------ */
/* Guardar neste aparelho                                              */
/* ------------------------------------------------------------------ */

const CHAVE = 'manutencao-capricche-relatorios-v1';
/** Cerca de um mês com três turnos por dia. */
const MAXIMO = 100;

const chaveDe = (data: string, turnoId: number) => `${data}|${turnoId}`;

function lerTodos(): Record<string, Relatorio> {
  try {
    return JSON.parse(localStorage.getItem(CHAVE) ?? '{}') ?? {};
  } catch {
    return {};
  }
}

export function lerRelatorio(data: string, turnoId: number): Relatorio {
  return { ...relatorioVazio(), ...lerTodos()[chaveDe(data, turnoId)] };
}

/** Devolve false quando o navegador não deixa salvar. */
export function salvarRelatorio(data: string, turnoId: number, r: Relatorio): boolean {
  const todos = { ...lerTodos(), [chaveDe(data, turnoId)]: r };
  // A chave começa pela data, então a ordem alfabética é a cronológica.
  const recentes = Object.entries(todos)
    .sort(([a], [b]) => b.localeCompare(a))
    .slice(0, MAXIMO);
  try {
    localStorage.setItem(CHAVE, JSON.stringify(Object.fromEntries(recentes)));
    return true;
  } catch {
    return false;
  }
}
