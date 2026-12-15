/* ---------------------------------------------------------------------
 * Relatório de turno: o resumo que a manutenção manda no grupo do
 * WhatsApp no fim do turno.
 *
 * É independente das ocorrências: aqui não há tempo por técnico, só o
 * que foi feito em cada linha. Os relatórios ficam salvos neste aparelho
 * (um por data e turno), para ninguém perder o que digitou.
 * ------------------------------------------------------------------ */

import type { Turno } from './api';
import { diaISO } from './formato';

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

export function textoRelatorio(data: string, turno: string, r: Relatorio): string {
  const [ano, mes, dia] = data.split('-');
  const linhas = [
    umEspaco(`RELATÓRIO ${turno}`).toUpperCase(),
    `📅 Data: ${dia}/${mes}/${ano}`,
    `👷 Tec(s).: ${umEspaco(r.tecnicos)}`,
    '━━━━━━━━━━━━━━━━━━━━',
  ];

  for (const linha of LINHAS) {
    const itens = (r.chamados[linha] ?? []).map((t) => t.trim()).filter(Boolean);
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

/**
 * Turno em andamento e a data em que ele começou. De madrugada, o turno
 * que vira o dia ainda pertence à data de ontem.
 */
export function turnoAtual(turnos: Turno[], hora: string): { turno?: Turno; data: string } {
  for (const turno of turnos) {
    const { hora_inicio: ini, hora_fim: fim } = turno;
    if (ini <= fim ? hora >= ini && hora < fim : hora >= ini) return { turno, data: diaISO(0) };
    if (ini > fim && hora < fim) return { turno, data: diaISO(1) };
  }
  return { turno: turnos[0], data: diaISO(0) };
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
