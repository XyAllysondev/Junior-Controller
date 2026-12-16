-- =====================================================================
-- Capricche - Requisicoes de pecas
--
-- Guarda cada requisicao feita na tela "Requisicao de Pecas". Linha,
-- maquina, requisitante e itens ficam como texto do momento do pedido:
-- mudar um cadastro ou um preco depois nao altera pedido antigo.
--
-- Qualquer pessoa registra e consulta; so o administrador apaga.
--
-- Como usar: Supabase -> SQL Editor -> New query -> cole tudo -> Run.
-- Pode rodar mais de uma vez sem quebrar nada.
-- =====================================================================
create table if not exists requisicoes (
  id           bigint generated always as identity primary key,
  linha        text not null,
  maquina      text not null,
  requisitante text not null,
  itens        jsonb not null check (jsonb_typeof(itens) = 'array'),
  total        numeric(14,2) not null default 0,
  criado_em    timestamp not null default (now() at time zone 'America/Sao_Paulo')
);

alter table requisicoes enable row level security;

grant select, insert on requisicoes to anon, authenticated;
grant delete on requisicoes to authenticated;

drop policy if exists ler_requisicoes           on requisicoes;
drop policy if exists todos_inserir_requisicoes on requisicoes;
drop policy if exists admin_apagar_requisicoes  on requisicoes;

create policy ler_requisicoes           on requisicoes for select to anon, authenticated using (true);
create policy todos_inserir_requisicoes on requisicoes for insert to anon, authenticated with check (true);
create policy admin_apagar_requisicoes  on requisicoes for delete to authenticated using (true);

-- Faz a API (PostgREST) enxergar a tabela nova na hora.
notify pgrst, 'reload schema';

select count(*) as requisicoes_registradas from requisicoes;
