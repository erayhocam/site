-- 📈 Alıştırmalar · İlerlemem (erayhocam.com/calisma/#/ilerleme). Veli veritabanında çalışır; yeniden çalıştırılabilir.
--   docker exec -i <veli-db> psql -U postgres -d veli -v ON_ERROR_STOP=1 < ilerleme_sema.sql
-- Öğrenci yalnız kendi oturumuyla (ogrenci_giris belirteci) kendi çalıştığı günleri görür: son 35 gün, Türkiye saatiyle.
-- (Tema/etkinlik bazında en iyi puanlar zaten ogrenci_ilerleme ile geliyor.)

create or replace function public.ogrenci_gunler(p_token text) returns json
language plpgsql volatile security definer set search_path = public as $$
declare v_no text := public._ogrenci(p_token);
begin
  if v_no is null then return null; end if;
  return json_build_object(
    'bugun', (now() at time zone 'Europe/Istanbul')::date,
    'gunler', coalesce((select json_agg(x order by x.gun) from (
        select (zaman at time zone 'Europe/Istanbul')::date as gun, count(*) as n
          from public.calisma_kayit
         where ogrenci_no = v_no and zaman > now() - interval '36 days'
         group by 1) x), '[]'::json),
    'ilk', (select min(zaman) from public.calisma_kayit where ogrenci_no = v_no));
end $$;

revoke all on function public.ogrenci_gunler(text) from public;
grant execute on function public.ogrenci_gunler(text) to anon;
notify pgrst, 'reload schema';
