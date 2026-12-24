-- 🟢 Online Öğretmenler (24.12.2026). Veli veritabanında çalışır; yeniden çalıştırılabilir. calisma_sema.sql'den SONRA çalıştır.
--   docker exec -i <veli-db> psql -U postgres -d veli -v ON_ERROR_STOP=1 < online_ogretmen_sema.sql
-- Üye öğretmenler (/teacher/) odev.erayhocam.com'da tutulur. Eray'ın paneli (/ogretmen/) o listeyi kendi oturum anahtarıyla ister;
-- ödev kutusu sunucusu anahtarın geçerli olup olmadığını bu işlevle sorar. YALNIZ odev_kutu rolü çağırır (sitenin REST ucundan çağrılamaz).
\set ON_ERROR_STOP on

create or replace function public.odev_ogretmen_kontrol(p_token text)
returns boolean language sql volatile security definer set search_path = public as $$
  select public._ogretmen(p_token);
$$;
revoke all on function public.odev_ogretmen_kontrol(text) from public, anon, service_role;
do $$ begin if exists (select 1 from pg_roles where rolname = 'odev_kutu') then
  grant execute on function public.odev_ogretmen_kontrol(text) to odev_kutu; end if; end $$;
