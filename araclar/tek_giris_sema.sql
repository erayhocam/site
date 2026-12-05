-- =====================================================================
-- erayhocam.com tek giriş: Veli Portalı'nın ortak oturumla (okul no + veli PIN'iyle alınan öğrenci oturum anahtarı) açılması.
-- Oturum anahtarı ogrenci_giris'ten gelir (calisma_sema.sql, ogrenci_oturum; 60 gün kullanılmazsa düşer).
-- Veli ve öğrenci aynı no + PIN'i kullanır; anahtar yalnız o öğrencinin kendi satırını getirir.
-- Yeniden çalıştırılabilir. DİKKAT: calisma_sema.sql bütün anon yetkilerini sıfırlar; ondan sonra bu dosya da yeniden çalıştırılmalı.
-- =====================================================================
\set ON_ERROR_STOP on

-- Veli Portalı: veli_sonuc_getir(no, pin) ile aynı satır, PIN yerine oturum anahtarıyla (deneme sınırı gerekmez: anahtar 48 haneli rastgele)
create or replace function public.veli_sonuc_oturum(p_token text) returns setof public."Sonuçlar"
language plpgsql volatile security definer set search_path = public as $$
declare v_no text := public._ogrenci(p_token);
begin
  if v_no is null then return; end if;
  return query select * from public."Sonuçlar" where ltrim("Öğrenci No", '0') = v_no limit 1;
end $$;

-- Veli Portalı LGS özeti: lgs_veli_ozet(no, pin) ile aynı, oturum anahtarıyla
create or replace function public.lgs_veli_ozet_oturum(p_token text) returns json
language plpgsql volatile security definer set search_path = public as $$
declare v_no text := public._ogrenci(p_token); v_row public."Sonuçlar";
begin
  if v_no is null then return null; end if;
  select * into v_row from public."Sonuçlar" where ltrim("Öğrenci No", '0') = v_no limit 1;
  if v_row."Öğrenci No" is null then return null; end if;
  return public.lgs_veli_ozet(v_row."Öğrenci No", v_row."Veli Pin");
end $$;

-- Ödev kutusu (odev.erayhocam.com): ana sayfadan giriş yapan öğrenci Ödev Gönder'de PIN'i yeniden yazmasın.
-- odev_pin_kontrol(no, pin) ile aynı biçim; YALNIZ odev_kutu rolü çağırır (sitenin REST ucundan çağrılamaz).
-- DİKKAT: gozlem_sema.sql bu işlevi gözlem denetimiyle yeniden tanımlar; bu dosya çalışınca gozlem_sema.sql de yeniden çalıştırılmalı.
create or replace function public.odev_oturum_kontrol(p_token text)
returns table(no text, ad text, sinif text) language plpgsql volatile security definer set search_path = public as $$
declare v_no text := public._ogrenci(p_token);
begin
  if v_no is null then return; end if;
  return query select ltrim(s."Öğrenci No", '0'), s."Ad Soyad",
         nullif(replace(coalesce(s."Kazanımlar"->'donem_raporu'->>'sinif', s."Kazanımlar"->>'sinif', ''), '/', ''), '')
    from public."Sonuçlar" s where ltrim(s."Öğrenci No", '0') = v_no limit 1;
end $$;
revoke all on function public.odev_oturum_kontrol(text) from public, anon, service_role;
do $$ begin if exists (select 1 from pg_roles where rolname = 'odev_kutu') then
  grant execute on function public.odev_oturum_kontrol(text) to odev_kutu; end if; end $$;

revoke all on function public.veli_sonuc_oturum(text) from public;
revoke all on function public.lgs_veli_ozet_oturum(text) from public;
grant execute on function public.veli_sonuc_oturum(text) to anon;
grant execute on function public.lgs_veli_ozet_oturum(text) to anon;
grant execute on function public.veli_sonuc_oturum(text) to service_role;
grant execute on function public.lgs_veli_ozet_oturum(text) to service_role;
notify pgrst, 'reload schema';
