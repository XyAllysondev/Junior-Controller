import { useState } from 'react';
import { Lock, Network, Save, Search, SquarePen } from 'lucide-react';

import { TituloPagina } from '../components/Layout';
import {
  Alerta,
  Botao,
  Campo,
  Carregando,
  Cartao,
  Entrada,
  Etiqueta,
  EstadoVazio,
  Modal,
  Selecao,
  useAviso,
} from '../components/ui';
import { useAdmin } from '../lib/admin';
import { ErroApi } from '../lib/api';
import { useApi } from '../lib/hooks';
import { ehIp, lerEndereco, listarIps, trocarIp, type MaquinaIp } from '../lib/ips';

const semAcento = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase();

const nomeLinha = (l: string) => (/^\d+$/.test(l) ? `Linha ${l}` : l === 'GERAL' ? 'Geral' : l);
const unicos = (valores: string[]) => [...new Set(valores)];

export function Ips() {
  const { ehAdmin } = useAdmin();

  return (
    <>
      <TituloPagina
        titulo="IPs das Máquinas"
        descricao="Endereço do CLP e da IHM de cada máquina, e a versão de firmware da IHM."
      />
      {ehAdmin ? (
        <ListaIps />
      ) : (
        <Cartao>
          <EstadoVazio
            icone={<Lock className="size-6" aria-hidden />}
            titulo="Entre para ver os IPs"
            descricao="A lista só aparece para o administrador. Use o botão no fim do menu lateral."
          />
        </Cartao>
      )}
    </>
  );
}

function ListaIps() {
  const ips = useApi<MaquinaIp[]>(listarIps, 'ips');
  const [busca, setBusca] = useState('');
  const [linha, setLinha] = useState('');
  const [setor, setSetor] = useState('');
  const [editando, setEditando] = useState<MaquinaIp | null>(null);

  const todas = ips.dados ?? [];
  const termo = semAcento(busca.trim());
  const visiveis = todas.filter(
    (m) =>
      (!linha || m.linha === linha) &&
      (!setor || m.setor === setor) &&
      (!termo || semAcento([m.area, m.clp, m.ihm].join(' ')).includes(termo)),
  );

  return (
    <>
      <Cartao semPadding>
        <div className="flex flex-col gap-3 border-b border-slate-200 p-4 lg:flex-row lg:items-center dark:border-slate-800">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400"
              aria-hidden
            />
            <Entrada
              type="search"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar por máquina ou IP"
              aria-label="Buscar por máquina ou IP"
              className="pl-9"
            />
          </div>
          <Selecao
            value={linha}
            onChange={(e) => setLinha(e.target.value)}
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
            value={setor}
            onChange={(e) => setSetor(e.target.value)}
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

        {ips.erro ? (
          <div className="p-5">
            <Alerta titulo="Não foi possível carregar os IPs">
              <p>{ips.erro}</p>
              <Botao variante="secundario" tamanho="pequeno" className="mt-3" onClick={ips.recarregar}>
                Tentar de novo
              </Botao>
            </Alerta>
          </div>
        ) : !ips.dados ? (
          <Carregando />
        ) : visiveis.length === 0 ? (
          <EstadoVazio
            icone={<Network className="size-6" aria-hidden />}
            titulo={todas.length ? 'Nenhuma máquina encontrada' : 'A lista de IPs está vazia'}
            descricao={
              todas.length
                ? 'Tente outro termo ou limpe os filtros.'
                : 'Rode o arquivo supabase/importar_ips.sql no SQL Editor do Supabase.'
            }
          />
        ) : (
          <div className="relative overflow-x-auto">
            <table className="w-full text-sm md:min-w-[820px]">
              <caption className="sr-only">IPs das máquinas</caption>
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs font-bold tracking-wide text-slate-500 uppercase dark:border-slate-800 dark:text-slate-400">
                  <th scope="col" className="px-3 sm:px-5 py-3">Máquina</th>
                  <th scope="col" className="hidden px-3 sm:px-5 py-3 md:table-cell">Linha</th>
                  <th scope="col" className="hidden px-3 sm:px-5 py-3 md:table-cell">Setor</th>
                  <th scope="col" className="px-3 sm:px-5 py-3">CLP</th>
                  <th scope="col" className="px-3 sm:px-5 py-3">IHM</th>
                  <th scope="col" className="px-3 sm:px-5 py-3">Firmware IHM</th>
                  <th scope="col" className="px-3 sm:px-5 py-3">
                    <span className="sr-only">Ações</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700 dark:divide-slate-800 dark:text-slate-200">
                {visiveis.map((m) => (
                  <tr key={m.id} className="transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-3 sm:px-5 py-2 font-semibold">
                      {m.area}
                      <span className="block text-xs font-normal text-slate-500 md:hidden dark:text-slate-400">
                        {nomeLinha(m.linha)} · {m.setor}
                      </span>
                    </td>
                    <td className="hidden px-3 sm:px-5 py-2 whitespace-nowrap md:table-cell">{nomeLinha(m.linha)}</td>
                    <td className="hidden px-3 sm:px-5 py-2 md:table-cell">{m.setor}</td>
                    <td className="px-3 sm:px-5 py-2">
                      <Endereco valor={m.clp} />
                    </td>
                    <td className="px-3 sm:px-5 py-2">
                      <Endereco valor={m.ihm} />
                    </td>
                    <td className="px-3 sm:px-5 py-2 tabular-nums">{m.firmware_ihm ?? '—'}</td>
                    <td className="px-3 sm:px-5 py-2 text-right">
                      <Botao
                        tamanho="pequeno"
                        variante="secundario"
                        icone={<SquarePen className="size-4" aria-hidden />}
                        onClick={() => setEditando(m)}
                        aria-label={`Trocar IP de ${m.area}, ${nomeLinha(m.linha)}`}
                        className="whitespace-nowrap"
                      >
                        Trocar IP
                      </Botao>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Cartao>

      {editando && (
        <FormularioIp
          key={editando.id}
          maquina={editando}
          todas={todas}
          aoFechar={() => setEditando(null)}
          aoSalvar={() => {
            setEditando(null);
            ips.recarregar();
          }}
        />
      )}
    </>
  );
}

function Endereco({ valor }: { valor: string | null }) {
  if (ehIp(valor)) return <span className="font-mono font-semibold whitespace-nowrap">{valor}</span>;
  if (valor === 'SERIAL') return <Etiqueta>Serial</Etiqueta>;
  if (valor === '-') return <span className="text-slate-500 dark:text-slate-400">Não tem</span>;
  return <span className="text-slate-500 dark:text-slate-400">Não informado</span>;
}

function FormularioIp({
  maquina,
  todas,
  aoFechar,
  aoSalvar,
}: {
  maquina: MaquinaIp;
  todas: MaquinaIp[];
  aoFechar: () => void;
  aoSalvar: () => void;
}) {
  const avisar = useAviso();
  const [clp, setClp] = useState(maquina.clp ?? '');
  const [ihm, setIhm] = useState(maquina.ihm ?? '');
  const [firmware, setFirmware] = useState(maquina.firmware_ihm ?? '');
  const [tentou, setTentou] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  const novoClp = lerEndereco(clp);
  const novoIhm = lerEndereco(ihm);

  /* IP repetido é só aviso: várias máquinas têm rede própria e usam a
     mesma faixa, então não dá para tratar como erro. */
  const dica = (novo: string | null | undefined, outroCampo: string | null | undefined) => {
    if (!ehIp(novo)) return 'IP, SERIAL, ou - se não tiver.';
    if (novo === outroCampo) return 'Atenção: CLP e IHM estão com o mesmo IP.';
    const iguais = todas.filter(
      (m) => m.id !== maquina.id && m.linha === maquina.linha && (m.clp === novo || m.ihm === novo),
    );
    return iguais.length
      ? `Também usado nesta linha por: ${iguais.map((m) => m.area).join(', ')}.`
      : undefined;
  };
  const invalido = (v: unknown) =>
    tentou && v === undefined ? 'Use um IP como 192.168.1.10, SERIAL ou -.' : undefined;

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    setTentou(true);
    if (novoClp === undefined || novoIhm === undefined) return;
    setErro(null);
    setSalvando(true);
    try {
      await trocarIp(maquina.id, { clp: novoClp, ihm: novoIhm, firmware_ihm: firmware.trim() || null });
      avisar(`Dados de ${maquina.area} atualizados.`);
      aoSalvar();
    } catch (falha) {
      setErro(falha instanceof ErroApi ? falha.message : 'Não foi possível salvar.');
      setSalvando(false);
    }
  }

  return (
    <Modal
      aberto
      aoFechar={aoFechar}
      titulo={`Trocar IP: ${maquina.area}`}
      descricao={`${nomeLinha(maquina.linha)} · ${maquina.setor}`}
      largura="max-w-lg"
      rodape={
        <>
          <Botao variante="secundario" onClick={aoFechar}>
            Cancelar
          </Botao>
          <Botao type="submit" form="form-ip" carregando={salvando} icone={<Save className="size-4" aria-hidden />}>
            Salvar
          </Botao>
        </>
      }
    >
      <form id="form-ip" onSubmit={salvar} className="space-y-4" noValidate>
        {erro && <Alerta>{erro}</Alerta>}
        <Campo rotulo="IP do CLP" erro={invalido(novoClp)} dica={dica(novoClp, novoIhm)}>
          {(id) => <Entrada id={id} value={clp} onChange={(e) => setClp(e.target.value)} className="font-mono" />}
        </Campo>
        <Campo rotulo="IP da IHM" erro={invalido(novoIhm)} dica={dica(novoIhm, novoClp)}>
          {(id) => <Entrada id={id} value={ihm} onChange={(e) => setIhm(e.target.value)} className="font-mono" />}
        </Campo>
        <Campo rotulo="Firmware da IHM">
          {(id) => <Entrada id={id} value={firmware} onChange={(e) => setFirmware(e.target.value)} />}
        </Campo>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Isto atualiza só a lista. O IP do equipamento precisa ser trocado nele mesmo.
        </p>
      </form>
    </Modal>
  );
}
