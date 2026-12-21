-- 📊 Öğrencinin site analizi (22.12.2026). Veli veritabanında çalışır; yeniden çalıştırılabilir. Tablo değiştirmez, yalnız okur.
-- giris_takip_sema.sql, sure_sema.sql, video_sema.sql ve lgs_sema.sql'den SONRA çalıştır.
--   docker exec -i <veli-db> psql -U postgres -d veli -v ON_ERROR_STOP=1 < ogrenci_analiz_sema.sql
-- Öğretmen sayfasında öğrenciye tıklayınca en üstte çıkan "📊 Site analizi" (ogretmen.js analizKutusu): bütün kayıtların özeti (500 satır sınırı yok).
-- Tamamlama oranlarının paydası (kaç kelime grubu, kâğıt, video … var) tarayıcıda temalar.json ve arama.json'dan hesaplanır.
-- DİKKAT: calisma_sema.sql bütün anon yetkilerini sıfırlar; ondan sonra bu dosya da yeniden çalıştırılmalı.
\set ON_ERROR_STOP on

create or replace function public.ogretmen_ogrenci_analiz(p_token text, p_no text)
returns json language plpgsql volatile security definer set search_path = public as $$
declare v_no text := ltrim(trim(coalesce(p_no, '')), '0');
begin
  if not public._ogretmen(p_token) then return null; end if;
  return json_build_object(
    'sinif', (select public._sinif(x."Kazanımlar") from public."Sonuçlar" x where ltrim(x."Öğrenci No", '0') = v_no limit 1),
    'bugun', (now() at time zone 'Europe/Istanbul')::date,
    -- tema + etkinlik + öğe başına: en iyi yüzde, kaç kez
    'ilerleme', (select coalesce(json_agg(i), '[]'::json) from (
        select tema, etkinlik, oge, count(*) as kez, sum(coalesce(dogru, 0)) as dogru, sum(coalesce(toplam, 0)) as toplam,
               max(case when toplam > 0 then round(100.0 * dogru / toplam) else 0 end)::int as en_iyi
          from public.calisma_kayit where ogrenci_no = v_no group by tema, etkinlik, oge) i),
    -- açılan sayfalar: kaç kez, etkin süre (süre 16.12.2026 akşamından beri)
    'yollar', (select coalesce(json_agg(y), '[]'::json) from (
        select yol, count(*) as n, coalesce(sum(sure_sn), 0) as sn, coalesce(sum(sure_sn) filter (where gorunum = 'veli'), 0) as veli_sn,
               count(*) filter (where gorunum = 'veli') as veli_n
          from public.oturum_iz where ogrenci_no = v_no and olay in ('sayfa', 'giris') group by yol) y),
    -- gün gün: açılan sayfa, etkin süre, alıştırma, bitirilen LGS seti
    'gunler', (select coalesce(json_agg(g order by g.gun), '[]'::json) from (
        select gun, sum(sayfa) as sayfa, sum(sn) as sn, sum(alistirma) as alistirma, sum(lgs) as lgs from (
          select (zaman at time zone 'Europe/Istanbul')::date as gun, 1 as sayfa, coalesce(sure_sn, 0) as sn, 0 as alistirma, 0 as lgs
            from public.oturum_iz where ogrenci_no = v_no and olay in ('sayfa', 'giris')
          union all
          select (zaman at time zone 'Europe/Istanbul')::date, 0, 0, 1, 0 from public.calisma_kayit where ogrenci_no = v_no and etkinlik <> 'pdf'
          union all
          select (bitti at time zone 'Europe/Istanbul')::date, 0, 0, 0, 1 from public.lgs_set where bitti is not null
             and (ogrenci_no = v_no or (v_no = '9000' and ogrenci_no ~ '^900[5-8]$'))
        ) h group by gun) g),
    'video', (select coalesce(json_agg(v order by v.son desc), '[]'::json) from (
        select video, max(yol) as yol, max(sure_sn) as sure_sn, max(izlenen_sn) as izlenen_sn, max(son) as son
          from public.video_izleme where ogrenci_no = v_no group by video) v),
    'lgs_katildi', (select min(katildi) from public.lgs_katilimci where ogrenci_no = v_no or (v_no = '9000' and ogrenci_no ~ '^900[5-8]$')),
    'lgs', (select coalesce(json_agg(l order by l.hafta), '[]'::json) from (
        select hafta, basladi, bitti, dogru, yanlis, bos, sure_sn
          from public.lgs_set where ogrenci_no = v_no or (v_no = '9000' and ogrenci_no ~ '^900[5-8]$')) l)
  );
end $$;

revoke all on function public.ogretmen_ogrenci_analiz(text, text) from public;
grant execute on function public.ogretmen_ogrenci_analiz(text, text) to anon, service_role;
notify pgrst, 'reload schema';
