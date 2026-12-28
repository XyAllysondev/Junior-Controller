-- =====================================================================
-- Capricche - IPs das maquinas (CLP e IHM)
--
-- Cria a tabela e as regras de acesso. Os IPs em si ficam em
-- supabase/importar_ips.sql, fora do repositorio (que e publico):
-- rode este arquivo primeiro e aquele depois.
--
-- Como usar: Supabase -> SQL Editor -> New query -> cole tudo -> Run.
-- Pode rodar mais de uma vez sem quebrar nada.
-- =====================================================================
create table if not exists maquinas_ip (
  id            bigint generated always as identity primary key,
  area          text not null,
  setor         text not null,
  linha         text not null,
  clp           text,                    -- IP, 'SERIAL', '-' (nao tem) ou vazio
  ihm           text,
  firmware_ihm  text,
  unique (area, setor, linha)
);

alter table maquinas_ip enable row level security;

-- Qualquer pessoa consulta, cadastra maquina e troca IP; so o
-- administrador apaga.
revoke all on maquinas_ip from anon, authenticated;
grant select on maquinas_ip to anon, authenticated;
grant insert (area, setor, linha, clp, ihm, firmware_ihm) on maquinas_ip to anon, authenticated;
grant update (clp, ihm, firmware_ihm) on maquinas_ip to anon, authenticated;
grant delete on maquinas_ip to authenticated;

drop policy if exists admin_ler_maquinas_ip       on maquinas_ip;
drop policy if exists admin_atualizar_maquinas_ip on maquinas_ip;
drop policy if exists ler_maquinas_ip             on maquinas_ip;
drop policy if exists todos_inserir_maquinas_ip   on maquinas_ip;
drop policy if exists todos_atualizar_maquinas_ip on maquinas_ip;
drop policy if exists admin_apagar_maquinas_ip    on maquinas_ip;

create policy ler_maquinas_ip             on maquinas_ip for select to anon, authenticated using (true);
create policy todos_inserir_maquinas_ip   on maquinas_ip for insert to anon, authenticated with check (true);
create policy todos_atualizar_maquinas_ip on maquinas_ip for update to anon, authenticated using (true) with check (true);
create policy admin_apagar_maquinas_ip    on maquinas_ip for delete to authenticated using (true);

-- Faz a API (PostgREST) enxergar a tabela nova na hora.
notify pgrst, 'reload schema';

select count(*) as linhas from maquinas_ip;
