-- =====================================================================
-- Capricche - Senhas das maquinas (IHM)
--
-- Cria a tabela e as regras de acesso: so o administrador logado ve.
-- As senhas em si ficam em supabase/importar_senhas.sql, fora do
-- repositorio (que e publico): rode este arquivo primeiro e aquele depois.
--
-- Como usar: Supabase -> SQL Editor -> New query -> cole tudo -> Run.
-- Pode rodar mais de uma vez sem quebrar nada.
-- =====================================================================
create table if not exists maquinas_senha (
  id     bigint generated always as identity primary key,
  area   text not null,
  setor  text not null,
  linha  text not null,
  login  text,                           -- '-' quando a IHM so pede a senha
  senha  text,
  nivel  text,                           -- 1, 2, 3 ou 'Receitas'
  unique nulls not distinct (area, setor, linha, login, senha)
);

alter table maquinas_senha enable row level security;

-- So o administrador logado ve e mexe: sem login, nada aparece.
revoke all on maquinas_senha from anon, authenticated;
grant select, insert, update, delete on maquinas_senha to authenticated;

drop policy if exists admin_tudo_maquinas_senha on maquinas_senha;
create policy admin_tudo_maquinas_senha on maquinas_senha for all to authenticated using (true) with check (true);

-- Faz a API (PostgREST) enxergar a tabela nova na hora.
notify pgrst, 'reload schema';

select count(*) as linhas from maquinas_senha;
