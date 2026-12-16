/* ---------------------------------------------------------------------
 * IPs das máquinas (CLP e IHM).
 *
 * A lista em si nunca entra no código nem no site publicado: os dois são
 * públicos. Ela é carregada no banco por supabase/importar_ips.sql, e lá
 * só aparece para quem entrou com a senha.
 * ------------------------------------------------------------------ */

import { ErroApi, MODO_SERVIDOR, MODO_SUPABASE } from './api';
import { consultarNuvem, listaLocal } from './guarda';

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

/* ------------------------------------------------------------------ */
/* Guardar                                                             */
/* ------------------------------------------------------------------ */

const lista = listaLocal<MaquinaIp>('manutencao-capricche-ips-v1');
const nuvem = (caminho: string, init?: RequestInit) => consultarNuvem('importar_ips.sql', caminho, init);

/**
 * Rodando nesta máquina (npm run dev), a lista vem de frontend/ips.local.json.
 * O servidor do Vite entrega esse arquivo, mas o build não o inclui no site.
 */
async function listaInicial(): Promise<MaquinaIp[]> {
  if (!import.meta.env.DEV) return [];
  try {
    return await (await fetch('/ips.local.json')).json();
  } catch {
    return [];
  }
}

export async function listarIps(): Promise<MaquinaIp[]> {
  if (MODO_SERVIDOR) {
    throw new ErroApi('A lista de IPs funciona no modo Supabase ou navegador, não no modo servidor.', 501);
  }
  if (MODO_SUPABASE) return nuvem('maquinas_ip?select=*&order=id.asc');

  const salvos = lista.ler();
  if (salvos.length) return salvos;
  const inicial = await listaInicial();
  if (inicial.length) lista.gravar(inicial);
  return inicial;
}

export async function trocarIp(id: number, enderecos: Enderecos): Promise<void> {
  if (!MODO_SUPABASE) {
    return lista.gravar(lista.ler().map((m) => (m.id === id ? { ...m, ...enderecos } : m)));
  }
  const linhas = await nuvem(`maquinas_ip?id=eq.${id}`, {
    method: 'PATCH',
    headers: { Prefer: 'return=representation' },
    body: JSON.stringify(enderecos),
  });
  if (!linhas?.length) {
    throw new ErroApi('Só o administrador pode trocar IPs. Entre com a senha no menu lateral.', 403);
  }
}
