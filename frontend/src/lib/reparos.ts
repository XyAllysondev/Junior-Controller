/* ---------------------------------------------------------------------
 * Peças em reparo: cada registro é uma peça enviada, e vai ganhando a
 * data de retorno e o resultado do teste.
 * ------------------------------------------------------------------ */

import { ErroApi, MODO_SERVIDOR, MODO_SUPABASE } from './api';
import { agora } from './calculos';
import { dataHora } from './formato';
import { consultarNuvem, listaLocal } from './guarda';
import { quantidadeTexto } from './requisicoes';

export type Resultado = 'Aprovado' | 'Reprovado';

export type Reparo = {
  id: number;
  /** null quando a peça não está no cadastro. */
  codigo: string | null;
  descricao: string;
  quantidade: number;
  linha: string;
  maquina: string;
  observacao: string | null;
  enviado_por: string;
  enviado_em: string;
  retornado_em: string | null;
  /** null = não testado. */
  resultado: Resultado | null;
  testado_por: string | null;
  criado_em: string;
};

export type Andamento = Pick<Reparo, 'retornado_em' | 'resultado' | 'testado_por'>;
export type NovoReparo = Omit<Reparo, 'id' | 'criado_em' | keyof Andamento>;

export type Etapa = 'enviadas' | 'voltaram' | 'testadas';

export const ETAPAS: { chave: Etapa; rotulo: string; vazio: string }[] = [
  { chave: 'enviadas', rotulo: 'Enviadas para reparo', vazio: 'Nenhuma peça no reparo' },
  { chave: 'voltaram', rotulo: 'Voltaram, não testadas', vazio: 'Nenhuma peça aguardando teste' },
  { chave: 'testadas', rotulo: 'Testadas', vazio: 'Nenhuma peça testada' },
];

export const etapaDe = (r: Reparo): Etapa =>
  r.resultado ? 'testadas' : r.retornado_em ? 'voltaram' : 'enviadas';

export function textoReparos(rotulo: string, itens: Reparo[]): string {
  return [
    `PEÇAS EM REPARO — ${rotulo.toUpperCase()}`,
    `📅 Data: ${dataHora(agora()).slice(0, 10)}`,
    '━━━━━━━━━━━━━━━━━━━━',
    itens
      .map((r, n) =>
        [
          `${n + 1}° ${r.codigo ? `${r.codigo} — ` : ''}${r.descricao} (Qtd: ${quantidadeTexto(r.quantidade)})`,
          `${r.linha} | ${r.maquina}`,
          `Enviada em ${dataHora(r.enviado_em)} por ${r.enviado_por}`,
          r.retornado_em && `Voltou em ${dataHora(r.retornado_em)}`,
          r.retornado_em && (r.resultado ? `Testado: ${r.resultado.toUpperCase()}` : 'Não testado'),
          r.testado_por && `Testado por: ${r.testado_por}`,
          r.observacao && `Obs.: ${r.observacao}`,
        ]
          .filter(Boolean)
          .join('\n'),
      )
      .join('\n\n'),
  ].join('\n');
}

/* ------------------------------------------------------------------ */
/* Guardar                                                             */
/* ------------------------------------------------------------------ */

/** Testadas só crescem, então a tela mostra as mais recentes. */
export const MAXIMO_TESTADAS = 100;

const lista = listaLocal<Reparo>('manutencao-capricche-reparos-v1');
const nuvem = (caminho: string, init?: RequestInit) => consultarNuvem('patch_reparos.sql', caminho, init);
const DEVOLVER = { Prefer: 'return=representation' };

/** As mais recentes primeiro. */
export async function listarReparos(): Promise<Reparo[]> {
  if (MODO_SERVIDOR) {
    throw new ErroApi('Peças em reparo funciona no modo Supabase ou navegador, não no modo servidor.', 501);
  }
  if (!MODO_SUPABASE) return lista.ler().reverse();
  const [pendentes, testadas] = await Promise.all([
    nuvem('reparos?select=*&resultado=is.null&order=id.desc'),
    nuvem(`reparos?select=*&resultado=not.is.null&order=id.desc&limit=${MAXIMO_TESTADAS}`),
  ]);
  return [...pendentes, ...testadas];
}

export async function enviarParaReparo(novo: NovoReparo): Promise<void> {
  if (MODO_SUPABASE) {
    await nuvem('reparos', { method: 'POST', headers: DEVOLVER, body: JSON.stringify(novo) });
    return;
  }
  const todos = lista.ler();
  lista.gravar([
    ...todos,
    {
      ...novo,
      id: (todos.at(-1)?.id ?? 0) + 1,
      retornado_em: null,
      resultado: null,
      testado_por: null,
      criado_em: agora(),
    },
  ]);
}

export async function atualizarReparo(id: number, andamento: Andamento): Promise<void> {
  if (!MODO_SUPABASE) {
    return lista.gravar(lista.ler().map((r) => (r.id === id ? { ...r, ...andamento } : r)));
  }
  const linhas = await nuvem(`reparos?id=eq.${id}`, {
    method: 'PATCH',
    headers: DEVOLVER,
    body: JSON.stringify(andamento),
  });
  if (!linhas?.length) throw new ErroApi('Esta peça não está mais na lista. Recarregue a página.', 404);
}

export async function excluirReparo(id: number): Promise<void> {
  if (!MODO_SUPABASE) return lista.gravar(lista.ler().filter((r) => r.id !== id));
  const linhas = await nuvem(`reparos?id=eq.${id}`, { method: 'DELETE', headers: DEVOLVER });
  if (!linhas?.length) throw new ErroApi('Só o administrador pode excluir. Entre com a senha no menu lateral.', 403);
}
