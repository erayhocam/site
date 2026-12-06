-- =====================================================================
-- erayhocam.com/ogretmen — "🏫 Sınıf listesi": her bölümde (Alıştırmalar, Veli girişleri, LGS Yolculuğu) bir sınıfa
-- dokununca sınıftaki BÜTÜN öğrenciler; kim en son ne yaptı, kim siteye hiç girmedi, kim girip hiç çalışmadı.
-- Tek işlev, bütün öğrenciler (öğretmen sayfası sınıfa göre süzer). Yeni tablo yok; var olan kayıtlardan okur:
--   giriş: veli_denemeleri (başarılı PIN girişleri: site ortak girişi + Veli Portalı), veli_girisleri (eski portal kaydı),
--          oturum_iz (05.12.2026'dan beri görünüm + açılan sayfa), ogrenci_oturum (simülasyon oturumları HARİÇ)
--   alıştırma: calisma_kayit · LGS: lgs_katilimci, lgs_set
-- Yeniden çalıştırılabilir. DİKKAT: calisma_sema.sql bütün anon yetkilerini sıfırlar; ondan sonra bu dosya da yeniden çalıştırılmalı.
-- Gereken: calisma_sema.sql, giris_takip_sema.sql, lgs_sema.sql, gozlem_sema.sql (ogrenci_oturum.gozlem sütunu).
-- =====================================================================
\set ON_ERROR_STOP on

create or replace function public.ogretmen_sinif_takip(p_token text) returns json
language plpgsql volatile security definer set search_path = public as $$
begin
  if not public._ogretmen(p_token) then return null; end if;
  perform public._lgs_kapat(x.id) from public.lgs_set x where x.basladi is not null and x.bitti is null;   -- süresi dolan setler kapanır
  return json_build_object(
    'simdi', now(),
    'lgs_ayar', (select coalesce(json_agg(json_build_object('sinif', a.sinif, 'acik', a.katilima_acik) order by a.sinif), '[]'::json) from public.lgs_ayar a),
    'ogrenciler', (select coalesce(json_agg(x order by x.sinif, x.ad), '[]'::json) from (
      with s as (select distinct on (ltrim(o."Öğrenci No", '0')) ltrim(o."Öğrenci No", '0') as no, o."Ad Soyad" as ad, public._sinif(o."Kazanımlar") as sinif
                   from public."Sonuçlar" o where coalesce(o."Öğrenci No", '') <> '')
      select s.no, s.ad, s.sinif,
             g.giris_son, g.giris_gun, g.veli_son, g.ogr_son,
             iz.yol as son_yol, iz.zaman as son_yol_zaman, iz.gorunum as son_yol_gorunum,
             c.kayit as cal_kayit, c.hafta as cal_hafta, c.gun as cal_gun, c.ort as cal_ort, c.tema_sayisi as cal_tema, c.son as cal_son_zaman,
             cs.son as cal_son,
             l.lgs
        from s
        -- girişler: hangi kaynaktan olursa olsun
        left join lateral (
          select max(e.z) as giris_son,
                 count(distinct (e.z at time zone 'Europe/Istanbul')::date) as giris_gun,
                 max(e.z) filter (where e.g = 'veli') as veli_son,
                 max(e.z) filter (where e.g = 'ogrenci') as ogr_son
            from (select d.zaman as z, null::text as g from public.veli_denemeleri d where d.basarili and ltrim(d.ogrenci_no, '0') = s.no
                  union all select v.zaman, 'veli' from public.veli_girisleri v where v.basarili and ltrim(v.ogrenci_no, '0') = s.no
                  union all select i.zaman, i.gorunum from public.oturum_iz i where i.ogrenci_no = s.no
                  union all select t.olusturma, null from public.ogrenci_oturum t where t.ogrenci_no = s.no and not t.gozlem) e) g on true
        -- sitede en son açtığı bölüm (05.12.2026'dan beri)
        left join lateral (select i.yol, i.zaman, i.gorunum from public.oturum_iz i where i.ogrenci_no = s.no order by i.zaman desc limit 1) iz on true
        -- alıştırmalar
        left join lateral (
          select count(*) filter (where k.etkinlik <> 'pdf') as kayit,
                 count(*) filter (where k.etkinlik <> 'pdf' and k.zaman > now() - interval '7 days') as hafta,
                 count(distinct (k.zaman at time zone 'Europe/Istanbul')::date) as gun,
                 round(avg(case when k.toplam > 0 then 100.0 * k.dogru / k.toplam end)) as ort,
                 count(distinct k.tema) as tema_sayisi, max(k.zaman) as son
            from public.calisma_kayit k where k.ogrenci_no = s.no) c on true
        left join lateral (
          select json_build_object('zaman', k.zaman, 'tema', k.tema, 'etkinlik', k.etkinlik, 'oge', k.oge, 'dogru', k.dogru, 'toplam', k.toplam) as son
            from public.calisma_kayit k where k.ogrenci_no = s.no order by k.zaman desc limit 1) cs on true
        -- LGS Yolculuğu (yalnız katılanlarda dolu)
        left join lateral (
          select json_build_object(
                   'durum', p.durum, 'katildi', p.katildi, 'sinif', p.sinif,
                   'hafta_sayisi', (select count(*) from public.lgs_set z where z.ogrenci_no = p.ogrenci_no and z.bitti is not null),
                   'son_basladi', (select max(z.basladi) from public.lgs_set z where z.ogrenci_no = p.ogrenci_no),
                   'son_bitti', (select max(z.bitti) from public.lgs_set z where z.ogrenci_no = p.ogrenci_no),
                   'bu_hafta', (select case when z.bitti is not null then 'bitti' when z.basladi is not null then 'basladi' else 'hazir' end
                                  from public.lgs_set z where z.ogrenci_no = p.ogrenci_no and z.hafta = public._lgs_haftasi(public._lgs_simdi(p.ogrenci_no))),
                   'seri', public._lgs_seri(p.ogrenci_no),
                   'son', (select json_build_object('hafta', z.hafta, 'dogru', z.dogru, 'yanlis', z.yanlis, 'bos', z.bos, 'bitti', z.bitti, 'basladi', z.basladi, 'soru', (select count(*) from public.lgs_cevap c where c.set_id = z.id))
                             from public.lgs_set z where z.ogrenci_no = p.ogrenci_no and z.basladi is not null order by z.basladi desc limit 1)) as lgs
            from public.lgs_katilimci p where p.ogrenci_no = s.no) l on true
    ) x));
end $$;

revoke all on function public.ogretmen_sinif_takip(text) from public;
grant execute on function public.ogretmen_sinif_takip(text) to anon, service_role;
notify pgrst, 'reload schema';
