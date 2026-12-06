-- =====================================================================
-- erayhocam.com/ogretmen — öğrenci fotoğrafları: YALNIZ öğretmen sayfasında, öğretmen oturumuyla görünür.
-- Fotoğraflar kişisel veridir: sitede dosya olarak DURMAZ, Git'e GİRMEZ; yalnız bu tabloda (Türkiye'deki sunucu).
-- Kaynak: E-Ray Derslik web/photos/<okul no>.jpg (e-Okul fotoğraflı sınıf listeleri). Yükleme: Erayhocam/araclar/foto_yukle.py
-- (yalnız sitedeki öğrencilerin fotoğrafını küçültüp yükler; okuldan ayrılan öğrencinin fotoğrafını siler).
-- Öğrenci/veli ve simülasyon (gozlem_cagir 'ogretmen%' işlevlerini reddeder) bu işlevi çağıramaz. Yeniden çalıştırılabilir.
-- DİKKAT: calisma_sema.sql bütün anon yetkilerini sıfırlar; ondan sonra bu dosya da yeniden çalıştırılmalı.
-- =====================================================================
\set ON_ERROR_STOP on

create table if not exists public.ogrenci_foto (
  ogrenci_no  text primary key,          -- baştaki sıfırsız okul no
  foto        text not null,             -- base64 JPEG (küçültülmüş, ~4 KB)
  guncel      timestamptz not null default now()
);
alter table public.ogrenci_foto enable row level security;
revoke all on table public.ogrenci_foto from public, anon;

-- Öğretmen: bütün fotoğraflar {no: base64}
create or replace function public.ogretmen_fotolar(p_token text) returns json
language plpgsql volatile security definer set search_path = public as $$
begin
  if not public._ogretmen(p_token) then return null; end if;
  return coalesce((select json_object_agg(f.ogrenci_no, f.foto) from public.ogrenci_foto f), '{}'::json);
end $$;

revoke all on function public.ogretmen_fotolar(text) from public;
grant execute on function public.ogretmen_fotolar(text) to anon, service_role;
grant all on table public.ogrenci_foto to service_role;
notify pgrst, 'reload schema';
