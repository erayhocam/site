-- 👨‍🏫 Öğretmen hesabı (19.12.2026): Eray Hocam'ın kendi öğrenci girişi, okul no 9000 + kendi PIN'i (Sonuçlar'da tek satır,
-- Kazanımlar {"sinif":"8/Ö","ogretmen_hesabi":true}). Siteyi öğrenci gibi kullanır: alıştırma, kendi sınıfı, ödev, LGS Yolculuğu.
--  * Sınıf düzeyi değiştirilebilir (5-8): kişi menüsündeki "Sınıf düzeyi" → ogretmen_hesabi_sinif. Şube "<düzey>Ö" olur.
--  * LGS geçmişi düzey başına ayrı tutulur: _lgs_ogrenci (lgs_sema.sql) 9000'i 9005-9008'e çevirir; Sonuçlar'da bu numaralar yok.
--  * Öğretmen sayfasında öğrenci sayımlarına girmez, "👨‍🏫 Öğretmen hesabım" süzgecinde ayrı görünür (ogretmen.js OGR_HESAP);
--    LGS kazanım istatistiklerine katılmaz; E-Ray'in "LGS'de görüldü" listesine (lgs_kullanilan.py) ve sınav analizine girmez.
-- Geri alma: delete from "Sonuçlar" where "Öğrenci No" = '9000'; lgs_katilimci / lgs_set'te ogrenci_no ~ '^900[5-8]$' satırları silinir.

create or replace function public.ogretmen_hesabi_sinif(p_token text, p_sinif int) returns text
language plpgsql volatile security definer set search_path = public as $$
declare v_no text := public._ogrenci(p_token);
begin
  if v_no is distinct from '9000' or p_sinif not between 5 and 8 then return null; end if;
  if current_setting('eh.gozlem', true) = '1' then return null; end if;   -- simülasyonda değişmez
  update public."Sonuçlar"
     set "Kazanımlar" = coalesce("Kazanımlar", '{}'::jsonb) || jsonb_build_object('sinif', p_sinif || '/Ö', 'ogretmen_hesabi', true)
   where ltrim("Öğrenci No", '0') = '9000';
  return (select public._sinif("Kazanımlar") from public."Sonuçlar" where ltrim("Öğrenci No", '0') = '9000' limit 1);
end $$;

revoke all on function public.ogretmen_hesabi_sinif(text, int) from public;
grant execute on function public.ogretmen_hesabi_sinif(text, int) to anon, service_role;
notify pgrst, 'reload schema';
