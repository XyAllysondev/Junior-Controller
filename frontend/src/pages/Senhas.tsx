import { useState } from 'react';
import { Eye, EyeOff, KeyRound, Lock, Plus, Save, SquarePen, Trash2 } from 'lucide-react';

import { BarraFiltros, ListaDatalist, nomeLinha, useFiltro } from '../components/FiltroMaquinas';
import { TituloPagina } from '../components/Layout';
import { Alerta, Botao, Campo, Carregando, Cartao, Entrada, EstadoVazio, Modal, useAviso } from '../components/ui';
import { useAdmin } from '../lib/admin';
import { ErroApi } from '../lib/api';
import { useApi } from '../lib/hooks';
import { senhas, type SenhaMaquina } from '../lib/senhas';

const umEspaco = (s: string) => s.replace(/\s+/g, ' ').trim();
const VAZIO = { area: '', setor: '', linha: '', login: '', senha: '', nivel: '' };

export function Senhas() {
  const { ehAdmin } = useAdmin();
  return (
    <>
      <TituloPagina
        titulo="Senhas das Máquinas"
        descricao="Login, senha e nível de acesso das IHMs."
      />
      {ehAdmin ? (
        <ListaSenhas />
      ) : (
        <Cartao>
          <EstadoVazio
            icone={<Lock className="size-6" aria-hidden />}
            titulo="Entre para ver as senhas"
            descricao="As senhas só aparecem para o administrador. Use o botão no fim do menu lateral."
          />
        </Cartao>
      )}
    </>
  );
}

function ListaSenhas() {
  const avisar = useAviso();
  const lista = useApi<SenhaMaquina[]>(senhas.listar, 'senhas');
  const todas = lista.dados ?? [];
  const filtro = useFiltro(todas, (m) => [m.area, m.login]);
  const [mostrar, setMostrar] = useState(false);
  const [editando, setEditando] = useState<SenhaMaquina | 'nova' | null>(null);
  const [paraExcluir, setParaExcluir] = useState<SenhaMaquina | null>(null);

  async function excluir() {
    if (!paraExcluir) return;
    try {
      await senhas.excluir(paraExcluir.id);
      avisar('Senha excluída.');
      setParaExcluir(null);
      lista.recarregar();
    } catch (e) {
      avisar(e instanceof ErroApi ? e.message : 'Não foi possível excluir.', 'erro');
    }
  }

  return (
    <>
      <Cartao
        semPadding
        titulo="Acessos"
        acao={
          <>
            <Botao
              variante="secundario"
              tamanho="pequeno"
              aria-pressed={mostrar}
              icone={mostrar ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
              onClick={() => setMostrar(!mostrar)}
            >
              {mostrar ? 'Esconder senhas' : 'Mostrar senhas'}
            </Botao>
            <Botao tamanho="pequeno" icone={<Plus className="size-4" aria-hidden />} onClick={() => setEditando('nova')}>
              Nova senha
            </Botao>
          </>
        }
      >
        <BarraFiltros filtro={filtro} todas={todas} busca="Buscar por máquina ou login" />

        {lista.erro ? (
          <div className="p-5">
            <Alerta titulo="Não foi possível carregar as senhas">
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
            icone={<KeyRound className="size-6" aria-hidden />}
            titulo={todas.length ? 'Nenhuma senha encontrada' : 'A lista de senhas está vazia'}
            descricao={
              todas.length
                ? 'Tente outro termo ou limpe os filtros.'
                : 'Use “Nova senha” ou rode o arquivo supabase/importar_senhas.sql no Supabase.'
            }
          />
        ) : (
          <div className="relative overflow-x-auto">
            <table className="w-full text-sm md:min-w-[820px]">
              <caption className="sr-only">Senhas das máquinas</caption>
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs font-bold tracking-wide text-slate-500 uppercase dark:border-slate-800 dark:text-slate-400">
                  <th scope="col" className="px-3 py-3 sm:px-5">Máquina</th>
                  <th scope="col" className="hidden px-3 py-3 sm:px-5 md:table-cell">Linha</th>
                  <th scope="col" className="hidden px-3 py-3 sm:px-5 md:table-cell">Setor</th>
                  <th scope="col" className="px-3 py-3 sm:px-5">Login</th>
                  <th scope="col" className="px-3 py-3 sm:px-5">Senha</th>
                  <th scope="col" className="px-3 py-3 sm:px-5">Nível</th>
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
                    <td className="px-3 py-2 font-mono sm:px-5">{m.login === '-' ? <Apagado>Sem login</Apagado> : m.login ?? <Apagado>—</Apagado>}</td>
                    <td className="px-3 py-2 font-mono font-semibold sm:px-5">
                      {m.senha === null ? <Apagado>—</Apagado> : m.senha === '-' ? <Apagado>Sem senha</Apagado> : mostrar ? m.senha : '••••••'}
                    </td>
                    <td className="px-3 py-2 sm:px-5">{m.nivel ?? '—'}</td>
                    <td className="px-3 py-2 sm:px-5">
                      <div className="flex justify-end gap-1">
                        <Botao
                          tamanho="pequeno"
                          variante="fantasma"
                          onClick={() => setEditando(m)}
                          aria-label={`Editar senha de ${m.area}, ${nomeLinha(m.linha)}`}
                          title="Editar"
                        >
                          <SquarePen className="size-4" aria-hidden />
                        </Botao>
                        <Botao
                          tamanho="pequeno"
                          variante="fantasma"
                          onClick={() => setParaExcluir(m)}
                          aria-label={`Excluir senha de ${m.area}, ${nomeLinha(m.linha)}`}
                          title="Excluir"
                        >
                          <Trash2 className="size-4" aria-hidden />
                        </Botao>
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
        <FormularioSenha
          key={editando === 'nova' ? 'nova' : editando.id}
          registro={editando === 'nova' ? null : editando}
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
        titulo="Excluir senha"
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
          Excluir o acesso <strong>{paraExcluir?.login ?? 'sem login'}</strong> de{' '}
          <strong>{paraExcluir?.area}</strong> ({paraExcluir && nomeLinha(paraExcluir.linha)})?
        </p>
      </Modal>
    </>
  );
}

const Apagado = ({ children }: { children: React.ReactNode }) => (
  <span className="font-sans font-normal text-slate-500 dark:text-slate-400">{children}</span>
);

function FormularioSenha({
  registro,
  todas,
  aoFechar,
  aoSalvar,
}: {
  registro: SenhaMaquina | null;
  todas: SenhaMaquina[];
  aoFechar: () => void;
  aoSalvar: () => void;
}) {
  const avisar = useAviso();
  const [v, setV] = useState<Record<keyof typeof VAZIO, string>>(() =>
    registro
      ? Object.fromEntries(Object.keys(VAZIO).map((k) => [k, registro[k as keyof typeof VAZIO] ?? ''])) as typeof VAZIO
      : VAZIO,
  );
  const [tentou, setTentou] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  const definir = (campo: keyof typeof VAZIO) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setV((atual) => ({ ...atual, [campo]: e.target.value }));
  const maiusculo = (s: string) => umEspaco(s).toUpperCase();
  const dados = {
    area: maiusculo(v.area),
    setor: maiusculo(v.setor),
    linha: maiusculo(v.linha),
    // Login e senha valem como foram digitados: maiúscula faz diferença.
    login: v.login.trim() || null,
    senha: v.senha.trim() || null,
    nivel: umEspaco(v.nivel) || null,
  };
  const falta = (s: string) => (tentou && !s ? 'Preencha este campo.' : undefined);

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    setTentou(true);
    if (!dados.area || !dados.setor || !dados.linha) return;
    setErro(null);
    setSalvando(true);
    try {
      if (registro) await senhas.atualizar(registro.id, dados);
      else await senhas.inserir(dados);
      avisar(registro ? 'Senha atualizada.' : 'Senha cadastrada.');
      aoSalvar();
    } catch (falha) {
      setErro(
        falha instanceof ErroApi && falha.status === 409
          ? 'Este login e esta senha já estão cadastrados para esta máquina.'
          : falha instanceof ErroApi
            ? falha.message
            : 'Não foi possível salvar.',
      );
      setSalvando(false);
    }
  }

  return (
    <Modal
      aberto
      aoFechar={aoFechar}
      titulo={registro ? `Editar senha: ${registro.area}` : 'Nova senha'}
      largura="max-w-lg"
      rodape={
        <>
          <Botao variante="secundario" onClick={aoFechar}>
            Cancelar
          </Botao>
          <Botao type="submit" form="form-senha" carregando={salvando} icone={<Save className="size-4" aria-hidden />}>
            Salvar
          </Botao>
        </>
      }
    >
      <form id="form-senha" onSubmit={salvar} className="space-y-4" noValidate>
        {erro && <Alerta>{erro}</Alerta>}
        <Campo rotulo="Máquina" obrigatorio erro={falta(dados.area)}>
          {(id) => (
            <>
              <Entrada id={id} list="senhas-maquinas" value={v.area} onChange={definir('area')} />
              <ListaDatalist id="senhas-maquinas" valores={todas.map((m) => m.area)} />
            </>
          )}
        </Campo>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo rotulo="Linha" obrigatorio erro={falta(dados.linha)} dica="02, 03, W1, GERAL...">
            {(id) => (
              <>
                <Entrada id={id} list="senhas-linhas" value={v.linha} onChange={definir('linha')} />
                <ListaDatalist id="senhas-linhas" valores={todas.map((m) => m.linha)} />
              </>
            )}
          </Campo>
          <Campo rotulo="Setor" obrigatorio erro={falta(dados.setor)}>
            {(id) => (
              <>
                <Entrada id={id} list="senhas-setores" value={v.setor} onChange={definir('setor')} />
                <ListaDatalist id="senhas-setores" valores={todas.map((m) => m.setor)} />
              </>
            )}
          </Campo>
          <Campo rotulo="Login" dica="Use - se a IHM só pede a senha.">
            {(id) => <Entrada id={id} value={v.login} autoComplete="off" onChange={definir('login')} className="font-mono" />}
          </Campo>
          <Campo rotulo="Senha">
            {(id) => <Entrada id={id} value={v.senha} autoComplete="off" onChange={definir('senha')} className="font-mono" />}
          </Campo>
        </div>
        <Campo rotulo="Nível" dica="1, 2, 3 ou Receitas.">
          {(id) => <Entrada id={id} value={v.nivel} onChange={definir('nivel')} />}
        </Campo>
      </form>
    </Modal>
  );
}
