/* ---------------------------------------------------------------------
 * Onde ficam as listas que não passam pelo roteador (requisições e
 * reparos): numa tabela do Supabase ou, sem ele, neste navegador.
 * ------------------------------------------------------------------ */

import { ErroApi } from './api';

/** Consulta o Supabase; sem a tabela, o erro diz qual arquivo SQL rodar. */
export async function consultarNuvem(sql: string, caminho: string, init?: RequestInit): Promise<any> {
  const { requisicao } = await import('./armazemSupabase');
  try {
    return await requisicao(caminho, init);
  } catch (e) {
    if (e instanceof ErroApi && e.status === 503 && e.message.includes('tabelas')) {
      throw new ErroApi(
        'A tabela desta tela ainda não existe no Supabase. Abra o SQL Editor do projeto e rode ' +
          `o arquivo supabase/${sql} do repositório.`,
        503,
      );
    }
    throw e;
  }
}

export function listaLocal<T>(chave: string) {
  return {
    ler(): T[] {
      try {
        return JSON.parse(localStorage.getItem(chave) ?? '[]') ?? [];
      } catch {
        return [];
      }
    },
    gravar(itens: T[]) {
      try {
        localStorage.setItem(chave, JSON.stringify(itens));
      } catch {
        throw new ErroApi('Não foi possível salvar. O armazenamento do navegador pode estar cheio.', 507);
      }
    },
  };
}
