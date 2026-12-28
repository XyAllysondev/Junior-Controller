/* ---------------------------------------------------------------------
 * IPs das máquinas (CLP e IHM).
 *
 * A lista em si nunca entra no código: o repositório é público. Ela é
 * carregada no banco por supabase/importar_ips.sql (fora do git).
 * ------------------------------------------------------------------ */

import { colecao } from './guarda';

export type MaquinaIp = {
  id: number;
  area: string;
  setor: string;
  linha: string;
  /** IP, "SERIAL", "-" (não tem) ou null (não levantado). */
  clp: string | null;
  ihm: string | null;
  firmware_ihm: string | null;
};

export type Enderecos = Pick<MaquinaIp, 'clp' | 'ihm' | 'firmware_ihm'>;

const OCTETO = '(25[0-5]|2[0-4]\\d|1?\\d?\\d)';
/** Aceita uma observação entre parênteses depois do IP, como "192.168.1.1 (2)". */
const IP = new RegExp(`^${OCTETO}(\\.${OCTETO}){3}( \\(.+\\))?$`);

/** Arruma o que foi digitado; devolve undefined quando não é um endereço válido. */
export function lerEndereco(texto: string): string | null | undefined {
  const t = texto.replace(/\s+/g, ' ').trim().toUpperCase();
  if (!t) return null;
  return t === 'SERIAL' || t === '-' || IP.test(t) ? t : undefined;
}

export const ehIp = (v: string | null | undefined): v is string => Boolean(v && IP.test(v));

export const ips = colecao<MaquinaIp>({
  tabela: 'maquinas_ip',
  sql: 'patch_ips.sql',
  chave: 'manutencao-capricche-ips-v1',
  inicialDev: 'ips.local.json',
  semPermissao: 'Esta máquina não está mais na lista. Recarregue a página.',
});
