-- =====================================================================
-- Capricche - Relatorios de turno salvos
--
-- Um relatorio por data e turno. Salvar de novo atualiza o mesmo.
--
-- Como usar: Supabase -> SQL Editor -> New query -> cole tudo -> Run.
-- Pode rodar mais de uma vez sem quebrar nada.
-- =====================================================================
create table if not exists relatorios (
  id          bigint generated always as identity primary key,
  data        date   not null,             -- dia em que o turno comecou
  turno_id    bigint not null,
  turno       text   not null,             -- nome do turno quando foi salvo
  tecnicos    text   not null,
  chamados    jsonb  not null default '{}'::jsonb check (jsonb_typeof(chamados) = 'object'),
  observacao  text   not null default '',
  texto       text   not null,             -- a mensagem pronta, como foi enviada
  salvo_em    timestamp not null default (now() at time zone 'America/Sao_Paulo'),
  unique (data, turno_id)
);

alter table relatorios enable row level security;

-- Qualquer pessoa salva e atualiza o relatorio do turno; so o
-- administrador apaga.
grant select, insert, update on relatorios to anon, authenticated;
grant delete on relatorios to authenticated;

drop policy if exists ler_relatorios             on relatorios;
drop policy if exists todos_inserir_relatorios   on relatorios;
drop policy if exists todos_atualizar_relatorios on relatorios;
drop policy if exists admin_apagar_relatorios    on relatorios;

create policy ler_relatorios             on relatorios for select to anon, authenticated using (true);
create policy todos_inserir_relatorios   on relatorios for insert to anon, authenticated with check (true);
create policy todos_atualizar_relatorios on relatorios for update to anon, authenticated using (true) with check (true);
create policy admin_apagar_relatorios    on relatorios for delete to authenticated using (true);

-- Faz a API (PostgREST) enxergar a tabela nova na hora.
notify pgrst, 'reload schema';

select count(*) as linhas from relatorios;
