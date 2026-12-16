/* ---------------------------------------------------------------------
 * Requisições de peças.
 *
 * Como o estoque, ficam fora do roteador: o histórico só é lido quando a
 * tela é aberta. O pedido guarda uma cópia do nome e do preço de cada
 * peça, para continuar igual mesmo se o cadastro mudar depois.
 * ------------------------------------------------------------------ */

import { ErroApi, MODO_SERVIDOR, MODO_SUPABASE } from './api';
import { agora, normalizar } from './calculos';
import { consultarNuvem, listaLocal } from './guarda';
import { dataHora, numero, reais } from './formato';

export type ItemRequisicao = {
  codigo: string;
  descricao: string;
  posicao: string | null;
  /** Preço unitário no momento do pedido; null quando a peça não tem preço. */
  preco: number | null;
  quantidade: number;
};

export type Requisicao = {
  id: number;
  linha: string;
  maquina: string;
  requisitante: string;
  itens: ItemRequisicao[];
  total: number;
  criado_em: string;
};

export type NovaRequisicao = Omit<Requisicao, 'id' | 'criado_em' | 'total'>;

const centavos = (v: number) => Math.round(v * 100) / 100;

export const valorItem = (preco: number | null | undefined, quantidade: number): number | null =>
  preco == null || Number.isNaN(quantidade) ? null : centavos(preco * quantidade);

export const totalItens = (itens: Pick<ItemRequisicao, 'preco' | 'quantidade'>[]): number =>
  centavos(itens.reduce((soma, i) => soma + (valorItem(i.preco, i.quantidade) ?? 0), 0));

/** "2" ou "1,5". Qualquer outra coisa vira NaN. */
export const lerQuantidade = (s: string) => {
  const t = s.trim().replace(',', '.');
  return /^\d+(\.\d{1,2})?$/.test(t) ? Number(t) : NaN;
};

/** 2 -> "2"; 1.5 -> "1,5" */
export const quantidadeTexto = (q: number) => numero(q, Number.isInteger(q) ? 0 : 2).replace(/(,\d)0$/, '$1');

export function textoRequisicao(r: Requisicao): string {
  const semPreco = r.itens.filter((i) => i.preco == null).length;
  return [
    `REQUISIÇÃO DE PEÇAS Nº ${r.id}`,
    `📅 Data: ${dataHora(r.criado_em)}`,
    `👷 Requisitante: ${r.requisitante}`,
    `🏭 Linha: ${r.linha}`,
    `⚙️ Máquina: ${r.maquina}`,
    '━━━━━━━━━━━━━━━━━━━━',
    ...r.itens.map(
      (i, n) =>
        `${n + 1}° ${i.codigo} — ${i.descricao}\n` +
        [
          i.posicao && `Local: ${i.posicao}`,
          `Qtd: ${quantidadeTexto(i.quantidade)}`,
          i.preco == null ? 'Sem preço' : `Valor: ${reais(valorItem(i.preco, i.quantidade))}`,
        ]
          .filter(Boolean)
          .join(' | ') +
        '\n',
    ),
    `TOTAL: ${reais(r.total)}${semPreco ? ` (${semPreco} sem preço, fora do total)` : ''}`,
  ].join('\n');
}

/* ------------------------------------------------------------------ */
/* Guardar                                                             */
/* ------------------------------------------------------------------ */

const LIMITE = 50;
const lista = listaLocal<Requisicao>('manutencao-capricche-requisicoes-v1');
const nuvem = (caminho: string, init?: RequestInit) =>
  consultarNuvem('patch_requisicoes.sql', caminho, init);

const padronizar = (r: Requisicao): Requisicao => ({ ...r, criado_em: normalizar(r.criado_em) ?? '' });

/** As mais recentes primeiro. */
export async function listarRequisicoes(): Promise<Requisicao[]> {
  if (MODO_SERVIDOR) {
    throw new ErroApi('A requisição de peças funciona no modo Supabase ou navegador, não no modo servidor.', 501);
  }
  if (!MODO_SUPABASE) return lista.ler().slice(-LIMITE).reverse();
  return ((await nuvem(`requisicoes?select=*&order=id.desc&limit=${LIMITE}`)) as Requisicao[]).map(padronizar);
}

export async function registrarRequisicao(nova: NovaRequisicao): Promise<Requisicao> {
  const dados = { ...nova, total: totalItens(nova.itens) };
  if (MODO_SUPABASE) {
    const linhas = await nuvem('requisicoes', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify(dados),
    });
    return padronizar(linhas[0]);
  }
  const todas = lista.ler();
  const salva = { ...dados, id: (todas.at(-1)?.id ?? 0) + 1, criado_em: agora() };
  lista.gravar([...todas, salva]);
  return salva;
}

export async function excluirRequisicao(id: number): Promise<void> {
  if (!MODO_SUPABASE) return lista.gravar(lista.ler().filter((r) => r.id !== id));
  const linhas = await nuvem(`requisicoes?id=eq.${id}`, {
    method: 'DELETE',
    headers: { Prefer: 'return=representation' },
  });
  if (!linhas?.length) throw new ErroApi('Só o administrador pode excluir. Entre com a senha no menu lateral.', 403);
}
