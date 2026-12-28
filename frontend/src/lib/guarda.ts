/* ---------------------------------------------------------------------
 * Onde ficam as listas que não passam pelo roteador (requisições e
 * reparos): numa tabela do Supabase ou, sem ele, neste navegador.
 * ------------------------------------------------------------------ */

import { ErroApi, MODO_SERVIDOR, MODO_SUPABASE } from './api';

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

/**
 * Tabela simples, lida inteira: no Supabase ou neste navegador.
 * Rodando nesta máquina (npm run dev) e com o navegador ainda vazio, a
 * lista começa pelo arquivo `inicialDev` da pasta frontend, que o build
 * não leva para o site publicado.
 */
export function colecao<T extends { id: number }>(opcoes: {
  tabela: string;
  /** Arquivo de supabase/ que cria a tabela. */
  sql: string;
  chave: string;
  inicialDev?: string;
  /** Mensagem quando o banco não altera nem apaga a linha. */
  semPermissao: string;
}) {
  const { tabela, sql, semPermissao } = opcoes;
  const local = listaLocal<T>(opcoes.chave);
  const nuvem = (caminho: string, init?: RequestInit) => consultarNuvem(sql, caminho, init);
  const DEVOLVER = { Prefer: 'return=representation' };
  const naoPodeServidor = () => {
    if (MODO_SERVIDOR) throw new ErroApi('Esta tela funciona no modo Supabase ou navegador, não no modo servidor.', 501);
  };

  return {
    async listar(): Promise<T[]> {
      naoPodeServidor();
      if (MODO_SUPABASE) return nuvem(`${tabela}?select=*&order=id.asc`);
      const salvos = local.ler();
      if (salvos.length || !import.meta.env.DEV || !opcoes.inicialDev) return salvos;
      try {
        const inicial = (await (await fetch(`/${opcoes.inicialDev}`)).json()) as T[];
        local.gravar(inicial);
        return inicial;
      } catch {
        return [];
      }
    },

    async inserir(dados: Omit<T, 'id'>): Promise<T> {
      naoPodeServidor();
      if (MODO_SUPABASE) {
        const linhas = await nuvem(tabela, { method: 'POST', headers: DEVOLVER, body: JSON.stringify(dados) });
        return linhas[0];
      }
      const todos = local.ler();
      const novo = { ...dados, id: todos.reduce((m, r) => Math.max(m, r.id), 0) + 1 } as T;
      local.gravar([...todos, novo]);
      return novo;
    },

    async atualizar(id: number, dados: Partial<Omit<T, 'id'>>): Promise<void> {
      if (!MODO_SUPABASE) {
        return local.gravar(local.ler().map((r) => (r.id === id ? { ...r, ...dados } : r)));
      }
      const linhas = await nuvem(`${tabela}?id=eq.${id}`, {
        method: 'PATCH',
        headers: DEVOLVER,
        body: JSON.stringify(dados),
      });
      if (!linhas?.length) throw new ErroApi(semPermissao, 403);
    },

    async excluir(id: number): Promise<void> {
      if (!MODO_SUPABASE) return local.gravar(local.ler().filter((r) => r.id !== id));
      const linhas = await nuvem(`${tabela}?id=eq.${id}`, { method: 'DELETE', headers: DEVOLVER });
      if (!linhas?.length) throw new ErroApi('Só o administrador pode excluir. Entre com a senha no menu lateral.', 403);
    },
  };
}
