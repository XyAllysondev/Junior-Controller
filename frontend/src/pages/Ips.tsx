import { useState } from 'react';
import { Network, Plus, Save, SquarePen, Trash2 } from 'lucide-react';

import { BarraFiltros, ListaDatalist, nomeLinha, useFiltro } from '../components/FiltroMaquinas';
import { TituloPagina } from '../components/Layout';
import { Alerta, Botao, Campo, Carregando, Cartao, Entrada, Etiqueta, EstadoVazio, Modal, useAviso } from '../components/ui';
import { useAdmin } from '../lib/admin';
import { ErroApi } from '../lib/api';
import { useApi } from '../lib/hooks';
import { ehIp, ips, lerEndereco, type MaquinaIp } from '../lib/ips';

const umEspaco = (s: string) => s.replace(/\s+/g, ' ').trim();

export function Ips() {
  const { ehAdmin } = useAdmin();
  const avisar = useAviso();
  const lista = useApi<MaquinaIp[]>(ips.listar, 'ips');
  const todas = lista.dados ?? [];
  const filtro = useFiltro(todas, (m) => [m.area, m.clp, m.ihm]);
  const [editando, setEditando] = useState<MaquinaIp | 'nova' | null>(null);
  const [paraExcluir, setParaExcluir] = useState<MaquinaIp | null>(null);

  async function excluir() {
    if (!paraExcluir) return;
    try {
      await ips.excluir(paraExcluir.id);
      avisar(`${paraExcluir.area} saiu da lista.`);
      setParaExcluir(null);
      lista.recarregar();
    } catch (e) {
      avisar(e instanceof ErroApi ? e.message : 'Não foi possível excluir.', 'erro');
    }
  }

  return (
    <>
      <TituloPagina
        titulo="IPs das Máquinas"
        descricao="Endereço do CLP e da IHM de cada máquina, e a versão de firmware da IHM."
        acoes={
          <Botao icone={<Plus className="size-4" aria-hidden />} onClick={() => setEditando('nova')}>
            Nova máquina
          </Botao>
        }
      />

      <Cartao semPadding>
        <BarraFiltros filtro={filtro} todas={todas} busca="Buscar por máquina ou IP" />

        {lista.erro ? (
          <div className="p-5">
            <Alerta titulo="Não foi possível carregar os IPs">
              <p>{lista.erro}</p>
              <Botao variante="secundario" tamanho="pequeno" className="mt-3" onClick={lista.recarregar}>
                Tentar de novo
              </Botao>
            </Alerta>
          </div>
        ) : !lista.dados ? (
          <Carregando />
        ) : filtro.visiveis.length === 0 ? (
          <EstadoVazio
            icone={<Network className="size-6" aria-hidden />}
            titulo={todas.length ? 'Nenhuma máquina encontrada' : 'A lista de IPs está vazia'}
            descricao={
              todas.length
                ? 'Tente outro termo ou limpe os filtros.'
                : 'Use “Nova máquina” ou rode o arquivo supabase/importar_ips.sql no Supabase.'
            }
          />
        ) : (
          <div className="relative overflow-x-auto">
            <table className="w-full text-sm md:min-w-[820px]">
              <caption className="sr-only">IPs das máquinas</caption>
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs font-bold tracking-wide text-slate-500 uppercase dark:border-slate-800 dark:text-slate-400">
                  <th scope="col" className="px-3 py-3 sm:px-5">Máquina</th>
                  <th scope="col" className="hidden px-3 py-3 sm:px-5 md:table-cell">Linha</th>
                  <th scope="col" className="hidden px-3 py-3 sm:px-5 md:table-cell">Setor</th>
                  <th scope="col" className="px-3 py-3 sm:px-5">CLP</th>
                  <th scope="col" className="px-3 py-3 sm:px-5">IHM</th>
                  <th scope="col" className="px-3 py-3 sm:px-5">Firmware IHM</th>
                  <th scope="col" className="px-3 py-3 sm:px-5">
                    <span className="sr-only">Ações</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700 dark:divide-slate-800 dark:text-slate-200">
                {filtro.visiveis.map((m) => (
                  <tr key={m.id} className="transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-3 py-2 font-semibold sm:px-5">
                      {m.area}
                      <span className="block text-xs font-normal text-slate-500 md:hidden dark:text-slate-400">
                        {nomeLinha(m.linha)} · {m.setor}
                      </span>
                    </td>
                    <td className="hidden px-3 py-2 whitespace-nowrap sm:px-5 md:table-cell">{nomeLinha(m.linha)}</td>
                    <td className="hidden px-3 py-2 sm:px-5 md:table-cell">{m.setor}</td>
                    <td className="px-3 py-2 sm:px-5">
                      <Endereco valor={m.clp} />
                    </td>
                    <td className="px-3 py-2 sm:px-5">
                      <Endereco valor={m.ihm} />
                    </td>
                    <td className="px-3 py-2 tabular-nums sm:px-5">{m.firmware_ihm ?? '—'}</td>
                    <td className="px-3 py-2 sm:px-5">
                      <div className="flex justify-end gap-1">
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
                        {ehAdmin && (
                          <Botao
                            tamanho="pequeno"
                            variante="fantasma"
                            onClick={() => setParaExcluir(m)}
                            aria-label={`Excluir ${m.area}, ${nomeLinha(m.linha)}`}
                            title="Excluir"
                          >
                            <Trash2 className="size-4" aria-hidden />
                          </Botao>
                        )}
                      </div>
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
          key={editando === 'nova' ? 'nova' : editando.id}
          maquina={editando === 'nova' ? null : editando}
          todas={todas}
          aoFechar={() => setEditando(null)}
          aoSalvar={() => {
            setEditando(null);
            lista.recarregar();
          }}
        />
      )}

      <Modal
        aberto={paraExcluir !== null}
        aoFechar={() => setParaExcluir(null)}
        titulo="Excluir máquina da lista"
        largura="max-w-lg"
        rodape={
          <>
            <Botao variante="secundario" onClick={() => setParaExcluir(null)}>
              Cancelar
            </Botao>
            <Botao variante="perigo" onClick={() => void excluir()}>
              Excluir
            </Botao>
          </>
        }
      >
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Tirar <strong>{paraExcluir?.area}</strong> ({paraExcluir && nomeLinha(paraExcluir.linha)}) da lista de IPs?
        </p>
      </Modal>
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
  /** null = máquina nova. */
  maquina: MaquinaIp | null;
  todas: MaquinaIp[];
  aoFechar: () => void;
  aoSalvar: () => void;
}) {
  const avisar = useAviso();
  const [area, setArea] = useState('');
  const [setor, setSetor] = useState('');
  const [linha, setLinha] = useState('');
  const [clp, setClp] = useState(maquina?.clp ?? '');
  const [ihm, setIhm] = useState(maquina?.ihm ?? '');
  const [firmware, setFirmware] = useState(maquina?.firmware_ihm ?? '');
  const [tentou, setTentou] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  const novoClp = lerEndereco(clp);
  const novoIhm = lerEndereco(ihm);
  const nova = {
    area: umEspaco(area).toUpperCase(),
    setor: umEspaco(setor).toUpperCase(),
    linha: umEspaco(linha).toUpperCase(),
  };
  const linhaAtual = maquina?.linha ?? nova.linha;

  /* IP repetido é só aviso: várias máquinas têm rede própria e usam a
     mesma faixa, então não dá para tratar como erro. */
  const dica = (novo: string | null | undefined, outroCampo: string | null | undefined) => {
    if (!ehIp(novo)) return 'IP, SERIAL, ou - se não tiver.';
    if (novo === outroCampo) return 'Atenção: CLP e IHM estão com o mesmo IP.';
    const iguais = todas.filter(
      (m) => m.id !== maquina?.id && m.linha === linhaAtual && (m.clp === novo || m.ihm === novo),
    );
    return iguais.length
      ? `Também usado nesta linha por: ${iguais.map((m) => m.area).join(', ')}.`
      : undefined;
  };
  const invalido = (v: unknown) =>
    tentou && v === undefined ? 'Use um IP como 192.168.1.10, SERIAL ou -.' : undefined;
  const falta = (v: string) => (tentou && !v ? 'Preencha este campo.' : undefined);

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    setTentou(true);
    if (novoClp === undefined || novoIhm === undefined) return;
    if (!maquina && (!nova.area || !nova.setor || !nova.linha)) return;
    const repetida =
      !maquina && todas.find((m) => m.area === nova.area && m.setor === nova.setor && m.linha === nova.linha);
    if (repetida) return setErro(`${nova.area} já está na lista nesta linha e setor. Use “Trocar IP” nela.`);

    const enderecos = { clp: novoClp, ihm: novoIhm, firmware_ihm: umEspaco(firmware) || null };
    setErro(null);
    setSalvando(true);
    try {
      if (maquina) {
        await ips.atualizar(maquina.id, enderecos);
        avisar(`Dados de ${maquina.area} atualizados.`);
      } else {
        await ips.inserir({ ...nova, ...enderecos });
        avisar(`${nova.area} entrou na lista.`);
      }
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
      titulo={maquina ? `Trocar IP: ${maquina.area}` : 'Nova máquina'}
      descricao={maquina ? `${nomeLinha(maquina.linha)} · ${maquina.setor}` : 'Cadastre o CLP e a IHM de uma máquina.'}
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
        {!maquina && (
          <>
            <Campo rotulo="Máquina" obrigatorio erro={falta(nova.area)}>
              {(id) => <Entrada id={id} value={area} placeholder="FP12" onChange={(e) => setArea(e.target.value)} />}
            </Campo>
            <div className="grid gap-4 sm:grid-cols-2">
              <Campo rotulo="Linha" obrigatorio erro={falta(nova.linha)} dica="02, 03, W1, GERAL...">
                {(id) => (
                  <>
                    <Entrada id={id} list="ips-linhas" value={linha} onChange={(e) => setLinha(e.target.value)} />
                    <ListaDatalist id="ips-linhas" valores={todas.map((m) => m.linha)} />
                  </>
                )}
              </Campo>
              <Campo rotulo="Setor" obrigatorio erro={falta(nova.setor)}>
                {(id) => (
                  <>
                    <Entrada id={id} list="ips-setores" value={setor} onChange={(e) => setSetor(e.target.value)} />
                    <ListaDatalist id="ips-setores" valores={todas.map((m) => m.setor)} />
                  </>
                )}
              </Campo>
            </div>
          </>
        )}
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
