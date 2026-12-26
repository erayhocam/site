-- =====================================================================
-- 🎁 Hesaba özel ek içerik (26.12.2026): /calisma/ sayfasında yalnız izin verilen öğrenci hesabında görünen kart.
--   docker exec -i <veli-db> psql -U postgres -d veli -v ON_ERROR_STOP=1 < ek_icerik_sema.sql
-- İzin elle verilir (öğrenci numarası depoya YAZILMAZ):  insert into public.ek_icerik (ogrenci_no, kod) values ('<no>', 'penalti3');
-- kod: penalti3 = 3. sınıf kelimeleriyle Penaltı (calisma/veri/3-1/oyunlar.js). İzni kaldırmak: aynı satırı sil.
-- =====================================================================
\set ON_ERROR_STOP on

create table if not exists public.ek_icerik (
  ogrenci_no  text not null,
  kod         text not null,
  zaman       timestamptz not null default now(),
  primary key (ogrenci_no, kod)
);
alter table public.ek_icerik enable row level security;
revoke all on table public.ek_icerik from public, anon;
grant all on public.ek_icerik to service_role;

create or replace function public.ogrenci_ek_icerik(p_token text) returns json
language plpgsql volatile security definer set search_path = public as $$
declare v_no text := public._ogrenci(p_token);
begin
  if v_no is null then return '[]'::json; end if;
  return coalesce((select json_agg(kod order by kod) from public.ek_icerik where ogrenci_no = v_no), '[]'::json);
end $$;
revoke all on function public.ogrenci_ek_icerik(text) from public;
grant execute on function public.ogrenci_ek_icerik(text) to anon, service_role;

notify pgrst, 'reload schema';
