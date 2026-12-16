import { useId, useMemo, useState } from 'react';
import { Entrada } from './ui';
import type { Peca } from '../lib/pecas';

const MAXIMO = 8;

const simples = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

/** Campo que acha a peça por código ou por partes da descrição. */
export function BuscaPeca({
  id,
  pecas,
  texto,
  aoDigitar,
  aoEscolher,
  rotulo,
  invalido,
}: {
  id?: string;
  pecas: Peca[];
  texto: string;
  aoDigitar: (texto: string) => void;
  aoEscolher: (peca: Peca) => void;
  rotulo: string;
  invalido?: boolean;
}) {
  const listaId = useId();
  const [aberta, setAberta] = useState(false);
  const [destaque, setDestaque] = useState(0);

  const achadas = useMemo(() => {
    const termos = simples(texto).split(/\s+/).filter(Boolean);
    if (!aberta || termos.length === 0) return [];
    const saida: Peca[] = [];
    for (const p of pecas) {
      const alvo = simples(`${p.codigo} ${p.descricao}`);
      if (termos.every((t) => alvo.includes(t)) && saida.push(p) === MAXIMO) break;
    }
    return saida;
  }, [aberta, texto, pecas]);

  const mostrando = aberta && texto.trim() !== '';

  function escolher(peca: Peca) {
    aoEscolher(peca);
    setAberta(false);
  }

  return (
    <div className="relative">
      <Entrada
        id={id}
        role="combobox"
        aria-label={rotulo}
        aria-expanded={mostrando}
        aria-controls={listaId}
        aria-autocomplete="list"
        aria-activedescendant={achadas[destaque] ? `${listaId}-${destaque}` : undefined}
        aria-invalid={invalido}
        autoComplete="off"
        placeholder="Código ou nome"
        value={texto}
        className={invalido ? 'border-rose-500 dark:border-rose-500' : undefined}
        onChange={(e) => {
          aoDigitar(e.target.value);
          setDestaque(0);
          setAberta(true);
        }}
        onBlur={() => {
          setAberta(false);
          // Código digitado inteiro vale como escolha.
          const exata = pecas.find((p) => p.codigo === texto.trim());
          if (exata) aoEscolher(exata);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') setAberta(false);
          if (achadas.length === 0) return;
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            const passo = e.key === 'ArrowDown' ? 1 : -1;
            setDestaque((destaque + passo + achadas.length) % achadas.length);
          } else if (e.key === 'Enter') {
            e.preventDefault();
            escolher(achadas[destaque]);
          }
        }}
      />
      {mostrando && (
        <ul
          id={listaId}
          role="listbox"
          aria-label="Peças encontradas"
          className="absolute top-full left-0 z-10 mt-1 w-full min-w-72 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg sm:w-96 dark:border-slate-700 dark:bg-slate-900"
        >
          {achadas.map((p, i) => (
            <li
              key={p.id}
              id={`${listaId}-${i}`}
              role="option"
              aria-selected={i === destaque}
              // Sem isto o campo perde o foco e a lista some antes do clique.
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => escolher(p)}
              onMouseEnter={() => setDestaque(i)}
              className={`cursor-pointer px-3 py-2 text-sm ${i === destaque ? 'bg-slate-100 dark:bg-slate-800' : ''}`}
            >
              <span className="block font-semibold text-slate-800 dark:text-slate-100">{p.descricao}</span>
              <span className="block text-xs text-slate-500 dark:text-slate-400">
                {p.codigo} · {p.posicao ?? 'sem posição'}
              </span>
            </li>
          ))}
          {achadas.length === 0 && (
            <li className="px-3 py-2.5 text-sm text-slate-500 dark:text-slate-400">Nenhuma peça encontrada</li>
          )}
        </ul>
      )}
    </div>
  );
}
