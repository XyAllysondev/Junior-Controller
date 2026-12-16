-- =====================================================================
-- Capricche - Pecas em reparo
--
-- Uma linha por peca enviada: envio, retorno e teste.
-- Qualquer pessoa registra e atualiza; so o administrador apaga.
--
-- Como usar: Supabase -> SQL Editor -> New query -> cole tudo -> Run.
-- Pode rodar mais de uma vez sem quebrar nada.
-- =====================================================================
create table if not exists reparos (
  id           bigint generated always as identity primary key,
  codigo       text,                     -- vazio quando a peca nao esta no cadastro
  descricao    text not null,
  quantidade   numeric(10,2) not null default 1 check (quantidade > 0),
  linha        text not null,
  maquina      text not null,
  observacao   text,
  enviado_por  text not null,
  enviado_em   date not null,
  retornado_em date check (retornado_em >= enviado_em),
  resultado    text check (resultado in ('Aprovado','Reprovado')),  -- vazio = nao testado
  testado_por  text,
  criado_em    timestamp not null default (now() at time zone 'America/Sao_Paulo'),
  -- So testa o que voltou, e todo teste tem responsavel.
  constraint teste_completo check (
    (resultado is null and testado_por is null)
    or (resultado is not null and testado_por is not null and retornado_em is not null)
  )
);

alter table reparos enable row level security;

-- Sem login so da para mudar o retorno e o teste, nunca os dados do envio.
revoke update on reparos from anon, authenticated;
grant select, insert on reparos to anon, authenticated;
grant update (retornado_em, resultado, testado_por) on reparos to anon, authenticated;
grant delete on reparos to authenticated;

drop policy if exists ler_reparos             on reparos;
drop policy if exists todos_inserir_reparos   on reparos;
drop policy if exists todos_atualizar_reparos on reparos;
drop policy if exists admin_apagar_reparos    on reparos;

create policy ler_reparos             on reparos for select to anon, authenticated using (true);
create policy todos_inserir_reparos   on reparos for insert to anon, authenticated with check (true);
create policy todos_atualizar_reparos on reparos for update to anon, authenticated using (true) with check (true);
create policy admin_apagar_reparos    on reparos for delete to authenticated using (true);

-- Faz a API (PostgREST) enxergar a tabela nova na hora.
notify pgrst, 'reload schema';

select count(*) as reparos_registrados from reparos;
