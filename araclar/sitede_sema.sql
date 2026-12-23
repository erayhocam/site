-- 🟢 Bugün sitede (16.12.2026). Veli veritabanında çalışır; yeniden çalıştırılabilir.
-- giris_takip_sema.sql, sure_sema.sql, video_sema.sql ve lgs_sema.sql'den SONRA çalıştır.
--   docker exec -i <veli-db> psql -U postgres -d veli -v ON_ERROR_STOP=1 < sitede_sema.sql
-- Öğretmen sayfasındaki "🟢 Bugün sitede" ekranı: seçilen günlerde şifreyle giren HER kişi (öğrenci ya da veli görünümü),
-- alıştırma yapmasa da LGS'ye girmese de. Kişi başına: giriş saati, baktığı bölümler ve etkin süre, alıştırma, LGS, video.
-- Giriş yapmadan gezenler (misafir) burada yok: kim oldukları bilinmez.
-- DİKKAT: calisma_sema.sql bütün anon yetkilerini sıfırlar; ondan sonra bu dosya da yeniden çalıştırılmalı.
\set ON_ERROR_STOP on

-- p_gun: kaç gün (1 = tek gün), p_geri: kaç gün geriden başlansın (0 = bugün dahil, 1 = dün ile biten)
create or replace function public.ogretmen_sitede(p_token text, p_gun int default 1, p_geri int default 0)
returns json language plpgsql volatile security definer set search_path = public as $$
declare
  v_gun  int := greatest(1, least(coalesce(p_gun, 1), 90));
  v_geri int := greatest(0, least(coalesce(p_geri, 0), 90));
  v_bugun timestamptz := date_trunc('day', now() at time zone 'Europe/Istanbul') at time zone 'Europe/Istanbul';
  v_bit timestamptz := v_bugun - make_interval(days => v_geri) + interval '1 day';
  v_bas timestamptz := v_bugun - make_interval(days => v_geri + v_gun - 1);
begin
  if not public._ogretmen(p_token) then return null; end if;
  return (
    with e as (select ltrim(x.no, '0') as no, x.zaman, x.gorunum, x.olay, x.yol, x.cihaz
                 from public._giris_olaylari(v_bas, 'hepsi') x where x.zaman < v_bit),
         sr as (select ltrim(i.ogrenci_no, '0') as no, i.yol, coalesce(i.sure_sn, 0) as sn
                  from public.oturum_iz i where i.zaman >= v_bas and i.zaman < v_bit),
         c as (select ltrim(k.ogrenci_no, '0') as no, count(*) as n, sum(coalesce(k.dogru, 0)) as dogru, sum(coalesce(k.toplam, 0)) as toplam,
                      sum(coalesce(k.sure_sn, 0)) as sn, max(k.zaman) as son,
                      (select json_agg(distinct t) from unnest(array_agg(k.tema || ' · ' || k.etkinlik)) t) as neler
                 from public.calisma_kayit k where k.zaman >= v_bas and k.zaman < v_bit group by 1),
         l as (select ltrim(g.ogrenci_no, '0') as no, count(*) filter (where g.basladi >= v_bas) as basladi,
                      count(*) filter (where g.bitti >= v_bas and g.bitti < v_bit) as bitti,
                      -- birden çok set bittiyse sonuncusu; doğru ve soru sayısı AYNI setten
                      (array_agg(g.dogru order by g.bitti desc) filter (where g.bitti >= v_bas and g.bitti < v_bit))[1] as dogru,
                      (array_agg(g.dogru + g.yanlis + g.bos order by g.bitti desc) filter (where g.bitti >= v_bas and g.bitti < v_bit))[1] as soru,
                      max(greatest(g.basladi, g.bitti)) as son,
                      -- süresi dolmamış açık set = şu an sınavda (bitti yok, basladi + sure_dk henüz gelmedi)
                      (max(greatest(0, extract(epoch from g.basladi + make_interval(mins => coalesce(a.sure_dk, 30)) - now())))
                        filter (where g.bitti is null and g.basladi is not null))::int as kalan_sn
                 from public.lgs_set g left join public.lgs_ayar a on a.sinif = g.sinif
                where (g.basladi >= v_bas and g.basladi < v_bit) or (g.bitti >= v_bas and g.bitti < v_bit) group by 1),
         v as (select ltrim(w.ogrenci_no, '0') as no, count(*) as n, sum(coalesce(w.izlenen_sn, 0)) as sn, max(w.son) as son
                 from public.video_izleme w where w.son >= v_bas and w.son < v_bit group by 1),
         kim as (select no from e union select no from c union select no from l union select no from v),
         s as (select distinct on (ltrim(x."Öğrenci No", '0')) ltrim(x."Öğrenci No", '0') as no, x."Ad Soyad" as ad, public._sinif(x."Kazanımlar") as sinif
                 from public."Sonuçlar" x)
    select json_build_object(
      'bas', v_bas, 'bit', v_bit,
      'kisiler', (select coalesce(json_agg(k order by k.son desc), '[]'::json) from (
          select kim.no, s.ad, s.sinif,
                 greatest((select max(zaman) from e where e.no = kim.no), c.son, l.son, v.son) as son,
                 (select min(zaman) from e where e.no = kim.no) as ilk,
                 (select count(*) from e where e.no = kim.no and e.olay in ('giris', 'portal')) as giris,
                 (select count(*) from e where e.no = kim.no) as sayfa,
                 (select coalesce(sum(sn), 0) from sr where sr.no = kim.no) as sure_sn,
                 (select array_agg(distinct gorunum) from e where e.no = kim.no) as gorunumler,
                 (select mode() within group (order by cihaz) from e where e.no = kim.no and cihaz <> '') as cihaz,
                 (select json_agg(b) from (select e2.yol, count(*) as n,
                                                  (select coalesce(sum(sn), 0) from sr where sr.no = kim.no and sr.yol = e2.yol) as sn
                                             from e e2 where e2.no = kim.no and e2.olay <> 'gorunum'
                                            group by e2.yol order by max(e2.zaman) desc limit 12) b) as bolumler,
                 coalesce(c.n, 0) as alistirma, c.dogru as al_dogru, c.toplam as al_toplam, c.sn as al_sn, c.neler as al_neler,
                 coalesce(l.basladi, 0) as lgs_basladi, coalesce(l.bitti, 0) as lgs_bitti, l.dogru as lgs_dogru, l.soru as lgs_soru,
                 coalesce(l.kalan_sn, 0) as lgs_kalan_sn,
                 coalesce(v.n, 0) as video, coalesce(v.sn, 0) as video_sn
            from kim left join s on s.no = kim.no left join c on c.no = kim.no left join l on l.no = kim.no left join v on v.no = kim.no
           where kim.no <> '9999') k)
    ));
end $$;

revoke all on function public.ogretmen_sitede(text, int, int) from public;
grant execute on function public.ogretmen_sitede(text, int, int) to anon, service_role;
notify pgrst, 'reload schema';
