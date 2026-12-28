import { useState } from 'react';
import { Search } from 'lucide-react';
import { Entrada, Selecao } from './ui';

/* Busca e filtros de linha e setor, das telas de IPs e de senhas. */

type ComLinha = { linha: string; setor: string };

const semAcento = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase();

export const nomeLinha = (l: string) => (/^\d+$/.test(l) ? `Linha ${l}` : l === 'GERAL' ? 'Geral' : l);

const unicos = (valores: string[]) => [...new Set(valores)];

export function useFiltro<T extends ComLinha>(todas: T[], textos: (item: T) => (string | null)[]) {
  const [busca, setBusca] = useState('');
  const [linha, setLinha] = useState('');
  const [setor, setSetor] = useState('');
  const termo = semAcento(busca.trim());
  const visiveis = todas.filter(
    (m) =>
      (!linha || m.linha === linha) &&
      (!setor || m.setor === setor) &&
      (!termo || semAcento(textos(m).join(' ')).includes(termo)),
  );
  return { busca, setBusca, linha, setLinha, setor, setSetor, visiveis };
}

export function BarraFiltros<T extends ComLinha>({
  filtro,
  todas,
  busca,
}: {
  filtro: ReturnType<typeof useFiltro<T>>;
  todas: T[];
  busca: string;
}) {
  return (
    <div className="flex flex-col gap-3 border-b border-slate-200 p-4 lg:flex-row lg:items-center dark:border-slate-800">
      <div className="relative flex-1">
        <Search
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400"
          aria-hidden
        />
        <Entrada
          type="search"
          value={filtro.busca}
          onChange={(e) => filtro.setBusca(e.target.value)}
          placeholder={busca}
          aria-label={busca}
          className="pl-9"
        />
      </div>
      <Selecao
        value={filtro.linha}
        onChange={(e) => filtro.setLinha(e.target.value)}
        aria-label="Filtrar por linha"
        className="lg:w-48"
      >
        <option value="">Todas as linhas</option>
        {unicos(todas.map((m) => m.linha)).map((l) => (
          <option key={l} value={l}>
            {nomeLinha(l)}
          </option>
        ))}
      </Selecao>
      <Selecao
        value={filtro.setor}
        onChange={(e) => filtro.setSetor(e.target.value)}
        aria-label="Filtrar por setor"
        className="lg:w-48"
      >
        <option value="">Todos os setores</option>
        {unicos(todas.map((m) => m.setor)).map((s) => (
          <option key={s} value={s}>
            {s}
          </option>
        ))}
      </Selecao>
    </div>
  );
}

export function ListaDatalist({ id, valores }: { id: string; valores: string[] }) {
  return (
    <datalist id={id}>
      {unicos(valores).map((v) => (
        <option key={v} value={v} />
      ))}
    </datalist>
  );
}
