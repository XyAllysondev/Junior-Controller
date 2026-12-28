/* ---------------------------------------------------------------------
 * Senhas das IHMs. Como os IPs, os dados ficam só no banco
 * (supabase/importar_senhas.sql, fora do git), e aqui só para quem
 * entrou com a senha de administrador.
 * ------------------------------------------------------------------ */

import { colecao } from './guarda';

export type SenhaMaquina = {
  id: number;
  area: string;
  setor: string;
  linha: string;
  /** "-" quando a IHM só pede a senha. */
  login: string | null;
  senha: string | null;
  /** 1, 2, 3 ou "Receitas". */
  nivel: string | null;
};

export const senhas = colecao<SenhaMaquina>({
  tabela: 'maquinas_senha',
  sql: 'patch_senhas.sql',
  chave: 'manutencao-capricche-senhas-v1',
  inicialDev: 'senhas.local.json',
  semPermissao: 'Só o administrador pode mexer nas senhas. Entre com a senha no menu lateral.',
});
