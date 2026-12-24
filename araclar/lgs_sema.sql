-- =====================================================================
-- 🧭 LGS Yolculuğu — haftalık kişiye özel (soru sayısı sınıf başına ayarlanır: lgs_ayar.soru_sayisi) beceri temelli set (erayhocam.com/lgs/)
-- Veli veritabanında çalışır; yeniden çalıştırılabilir. Yalnız "lgs_" tablolarına yazar.
--   docker exec -i <veli-db> psql -U postgres -d veli -v ON_ERROR_STOP=1 < lgs_sema.sql
-- DİKKAT: calisma_sema.sql yeniden çalıştırılırsa bütün anon yetkileri sıfırlanır; ardından bu dosya da çalıştırılmalı.
--
-- Kurallar (öğretmenle kararlaştırıldı, 02.12.2026):
--  * Hafta pazartesi 00:00'da açılır (İstanbul saati). Öğrenci o hafta sayfayı ilk açınca seti hazırlanır.
--  * "Başla"dan sonra tek oturum: süre (varsayılan 30 dk) sunucuda işler, bitince sınav kendiliğinden kapanır. Tek hak.
--  * İlk set (öğrencinin hiç bitmiş seti yoksa): açık temaların kazanımlarına dengeli; aynı hafta başlayan herkese aynı set.
--  * Sonraki setler: 12 zayıf kazanım + 4 hiç görmediği kazanım + 4 yeni açılan tema (yoksa o 4 soru unutma kontrolüne).
--    Bir grupta soru yetmezse kalanı sıradaki gruba geçer. Bir kazanımdan bir sette en çok 4 soru.
--  * Kazanım bir haftada "doğru" = o hafta o kazanımdan gelen bütün sorular doğru. Son iki haftası doğruysa "öğrenildi";
--    öğrenilen kazanım 3 hafta sonra yoklanır, yanlışsa yeniden çalışılanlara döner.
--  * Görülen soru 8 hafta tekrar gelmez; sonra (önce hiç görülmeyenler) şıkları karışık hâliyle gelebilir.
--  * Cevap anahtarı ve çözüm, set bitmeden hiçbir işlevden dönmez. Önce "yanlışlarını yeniden çöz" (ya da atla), sonra cevaplar.
--  * Deneme öğrencisi: öğretmen oturumuyla öğrenci işlevleri "9999" olarak çalışır; saati ileri sarılabilir.
--    Sınıfı lgs_deneme tablosunda (varsayılan 6); lgs_deneme_sinif ile değişir, değişince deneme kayıtları silinir.
-- =====================================================================
\set ON_ERROR_STOP on

create table if not exists public.lgs_soru (
  id          text primary key,
  sinif       smallint not null,
  tema        smallint not null,
  kazanim     text not null,
  kazanim_ad  text not null default '',
  tip         text not null default '',
  html        text not null,
  dogru       char(1) not null check (dogru in ('A', 'B', 'C', 'D')),
  cozum       text not null default '',
  k_html      text,                       -- şıkları karışık hâl (yoksa özgün sıra kullanılır)
  k_dogru     char(1) check (k_dogru in ('A', 'B', 'C', 'D')),
  aktif       boolean not null default true,
  guncel      timestamptz not null default now()
);
create index if not exists lgs_soru_kaz on public.lgs_soru (sinif, kazanim) where aktif;

create table if not exists public.lgs_tema (
  sinif   smallint not null,
  tema    smallint not null,
  ad      text not null default '',
  acik    boolean not null default false,
  acildi  timestamptz,
  primary key (sinif, tema)
);

create table if not exists public.lgs_ayar (
  sinif          smallint primary key,
  katilima_acik  boolean not null default false,   -- false iken yalnız deneme öğrencisi katılabilir
  sure_dk        int not null default 30,
  soru_sayisi    int not null default 20,
  zayif          int not null default 12,
  gormedi        int not null default 4,
  yeni           int not null default 4,
  kazanim_ust    int not null default 4,
  geri_hafta     int not null default 8,
  yoklama_hafta  int not null default 3
);
insert into public.lgs_ayar (sinif) values (6) on conflict do nothing;

create table if not exists public.lgs_katilimci (
  ogrenci_no  text primary key,
  sinif       smallint not null,
  sube        text not null default '',
  durum       text not null default 'aktif' check (durum in ('aktif', 'durduruldu', 'birakti')),
  katildi     timestamptz not null default now(),
  guncel      timestamptz not null default now()
);

create table if not exists public.lgs_set (
  id             bigserial primary key,
  ogrenci_no     text not null,
  sinif          smallint not null,
  hafta          date not null,                  -- haftanın pazartesisi
  ilk            boolean not null default false,
  olusturma      timestamptz not null default now(),   -- gerçek saat (yeni tema karşılaştırması)
  basladi        timestamptz,
  bitti          timestamptz,
  sure_sn        int,
  dogru          int,
  yanlis         int,
  bos            int,
  yeniden_bitti  timestamptz,
  sure_dk        int,                            -- başladığı andaki süre ayarı (ayar sonra değişse de "süre doldu" doğru kalsın)
  unique (ogrenci_no, hafta)
);
alter table public.lgs_set add column if not exists sure_dk int;
-- 23.12.2026: sütundan önceki setlerin hepsi o günkü ayarla (35 dk) çözüldü
update public.lgs_set s set sure_dk = a.sure_dk from public.lgs_ayar a where a.sinif = s.sinif and s.basladi is not null and s.sure_dk is null;
-- Bir setin GERÇEK soru sayısı. Ayar haftadan haftaya değişebilir: "x / y doğru" yazarken y hep buradan (ya da doğru+yanlış+boş) gelir, ayardan değil.
create or replace function public._lgs_set_soru(p_set bigint) returns int
language sql stable security definer set search_path = public as $$
  select count(*)::int from public.lgs_cevap where set_id = p_set;
$$;

create table if not exists public.lgs_cevap (
  set_id        bigint not null references public.lgs_set (id) on delete cascade,
  sira          smallint not null,
  soru_id       text not null,
  kazanim       text not null,
  neden         text not null,               -- ilk | zayif | yeni | gormedi | tekrar | ek
  karisik       boolean not null default false,
  isaret        char(1),
  dogru         boolean,
  sure_sn       int not null default 0,
  ikinci        char(1),
  ikinci_dogru  boolean,
  primary key (set_id, sira)
);
create index if not exists lgs_cevap_soru on public.lgs_cevap (soru_id);
-- Sınav izi (yalnız öğretmen görür): soru ekrandayken sekmeden/uygulamadan çıkma sayısı, dışarıda geçen süre, işaret değiştirme sayısı
alter table public.lgs_cevap add column if not exists cikis smallint not null default 0;
alter table public.lgs_cevap add column if not exists disari_sn int not null default 0;
alter table public.lgs_cevap add column if not exists degisim smallint not null default 0;

create table if not exists public.lgs_saat (     -- yalnız deneme öğrencisi: ileri sarılmış saat
  ogrenci_no  text primary key,
  kaydirma    interval not null default '0'
);

create table if not exists public.lgs_deneme (   -- deneme öğrencisinin sınıfı (tek satır; yoksa 6)
  tek    boolean primary key default true check (tek),
  sinif  smallint not null default 6
);

alter table public.lgs_soru enable row level security;
alter table public.lgs_tema enable row level security;
alter table public.lgs_ayar enable row level security;
alter table public.lgs_katilimci enable row level security;
alter table public.lgs_set enable row level security;
alter table public.lgs_cevap enable row level security;
alter table public.lgs_saat enable row level security;
alter table public.lgs_deneme enable row level security;

-- ---------- yardımcılar ----------
create or replace function public._lgs_simdi(p_no text) returns timestamptz
language sql stable security definer set search_path = public as $$
  -- deneme saati: psql'de postgres kullanıcısı "set lgs.simdi" ile sınayabilir (PostgREST'ten ayarlanamaz)
  select case when session_user = 'postgres' and coalesce(current_setting('lgs.simdi', true), '') <> ''
              then current_setting('lgs.simdi', true)::timestamptz else now() end
         + coalesce((select kaydirma from public.lgs_saat where ogrenci_no = p_no), '0'::interval);
$$;
create or replace function public._lgs_haftasi(t timestamptz) returns date language sql immutable as $$
  select date_trunc('week', t at time zone 'Europe/Istanbul')::date;
$$;

-- Oturumdan öğrenci: öğrenci belirteci → kendi kaydı; öğretmen belirteci → deneme öğrencisi 9999 (sınıfı lgs_deneme'de, yoksa 6)
create or replace function public._lgs_ogrenci(p_token text, out no text, out sinif int, out sube text, out ad text)
language plpgsql volatile security definer set search_path = public as $$
declare v_row public."Sonuçlar";
begin
  no := public._ogrenci(p_token);
  if no is not null then
    select * into v_row from public."Sonuçlar" where ltrim("Öğrenci No", '0') = no limit 1;
    sube := public._sinif(v_row."Kazanımlar");
    sinif := nullif(substring(sube from '^[0-9]+'), '')::int;
    ad := split_part(trim(coalesce(v_row."Ad Soyad", '')), ' ', 1);
    -- 👨‍🏫 öğretmen hesabı 9000 (araclar/ogretmen_hesabi_sema.sql): sınıf düzeyi değiştirilebilir; LGS geçmişi düzey başına ayrı (9005-9008)
    if no = '9000' and sinif between 5 and 8 then no := '900' || sinif; end if;
  elsif public._ogretmen(p_token) then
    no := '9999'; sinif := coalesce((select d.sinif from public.lgs_deneme d limit 1), 6); sube := 'Deneme'; ad := 'Deneme öğrencisi';
  end if;
end $$;

-- Kazanım durumları (yalnız bitmiş setlerden): haftalık sonuç = o hafta o kazanımdaki bütün sorular doğru mu
create or replace function public._lgs_kazanim(p_no text)
returns table (kazanim text, son1 boolean, son2 boolean, son_hafta date, hafta_sayisi int, soru int, dogru int, ort_sure numeric)
language sql stable security definer set search_path = public as $$
  with h as (
    select c.kazanim, s.hafta, bool_and(coalesce(c.dogru, false)) as hd, count(*) as n,
           count(*) filter (where c.dogru) as d, sum(c.sure_sn) as sure
      from public.lgs_cevap c join public.lgs_set s on s.id = c.set_id
     where s.ogrenci_no = p_no and s.bitti is not null
     group by c.kazanim, s.hafta),
  r as (select h.*, row_number() over (partition by h.kazanim order by h.hafta desc) as rn from h)
  select r.kazanim,
         bool_or(r.hd) filter (where r.rn = 1),
         coalesce(bool_or(r.hd) filter (where r.rn = 2), false),
         max(r.hafta), count(*)::int, sum(r.n)::int, sum(r.d)::int,
         round(sum(r.sure)::numeric / nullif(sum(r.n), 0), 1)
    from r group by r.kazanim;
$$;

create or replace function public._lgs_durum_adi(son1 boolean, son2 boolean) returns text language sql immutable as $$
  select case when son1 is null then 'gormedi' when son1 and son2 then 'ogrendi' else 'calisiyor' end;
$$;

-- Setin süresi dolduysa (ya da p_zorla) kapatır: cevapları puanlar
create or replace function public._lgs_kapat(p_set bigint, p_zorla boolean default false) returns void
language plpgsql volatile security definer set search_path = public as $$
declare s public.lgs_set; a public.lgs_ayar; v_simdi timestamptz; v_son timestamptz;
begin
  select * into s from public.lgs_set where id = p_set for update;
  if s.id is null or s.basladi is null or s.bitti is not null then return; end if;
  select * into a from public.lgs_ayar where sinif = s.sinif;
  v_simdi := public._lgs_simdi(s.ogrenci_no);
  v_son := s.basladi + make_interval(mins => coalesce(a.sure_dk, 30));
  if not p_zorla and v_simdi < v_son + interval '1 minute' then return; end if;
  update public.lgs_cevap c set dogru = (c.isaret is not null and c.isaret = case when c.karisik then q.k_dogru else q.dogru end)
    from public.lgs_soru q where q.id = c.soru_id and c.set_id = p_set;
  update public.lgs_set set bitti = least(v_simdi, v_son),
         sure_sn = greatest(0, extract(epoch from least(v_simdi, v_son) - s.basladi))::int,
         dogru = (select count(*) from public.lgs_cevap where set_id = p_set and dogru),
         bos = (select count(*) from public.lgs_cevap where set_id = p_set and isaret is null),
         yanlis = (select count(*) from public.lgs_cevap where set_id = p_set and isaret is not null and not dogru)
   where id = p_set;
end $$;

-- Bir kazanım listesinden sırayla (her turda kazanım başına bir soru) en çok p_adet soru seçer
create or replace function public._lgs_doldur(p_set bigint, p_no text, p_hafta date, p_kaz text[], p_adet int, p_neden text, p_tohum text)
returns int language plpgsql volatile security definer set search_path = public as $$
declare a public.lgs_ayar; v_sinif int; v_n int := 0; v_tur int; k text; q record; v_var int;
begin
  if p_adet <= 0 or coalesce(array_length(p_kaz, 1), 0) = 0 then return 0; end if;
  select sinif into v_sinif from public.lgs_set where id = p_set;
  select * into a from public.lgs_ayar where sinif = v_sinif;
  for v_tur in 1 .. a.kazanim_ust loop
    foreach k in array p_kaz loop
      exit when v_n >= p_adet;
      select count(*) into v_var from public.lgs_cevap where set_id = p_set and kazanim = k;
      continue when v_var >= a.kazanim_ust or v_var >= v_tur;
      select x.id, x.gorulmus, (x.gorulmus and x.k_html is not null) as karisik into q
        from (select s.id, s.k_html, g.son is not null as gorulmus, coalesce(g.son_dogru, false) as son_dogru, g.son
                from public.lgs_soru s
                left join lateral (
                  select max(ss.hafta) as son, (array_agg(c.dogru order by ss.hafta desc))[1] as son_dogru
                    from public.lgs_cevap c join public.lgs_set ss on ss.id = c.set_id
                   where ss.ogrenci_no = p_no and ss.basladi is not null and c.soru_id = s.id) g on true
               where s.kazanim = k and s.aktif
                 and not exists (select 1 from public.lgs_cevap c2 where c2.set_id = p_set and c2.soru_id = s.id)
                 and (g.son is null or g.son <= p_hafta - 7 * a.geri_hafta)) x
       order by x.gorulmus, x.son_dogru, md5(x.id || p_tohum) limit 1;
      continue when q.id is null;
      v_n := v_n + 1;
      insert into public.lgs_cevap (set_id, sira, soru_id, kazanim, neden, karisik)
      values (p_set, 1000 + (select count(*) from public.lgs_cevap where set_id = p_set), q.id, k, p_neden, q.karisik);
    end loop;
    exit when v_n >= p_adet;
  end loop;
  return v_n;
end $$;

-- Üzerinde çalışılacak set: süresi dolmamış, başlamış set (pazar gece yarısını aşsa da) önce; yoksa bu haftanın seti
create or replace function public._lgs_aktif_set(p_no text) returns bigint
language sql stable security definer set search_path = public as $$
  select coalesce(
    (select s.id from public.lgs_set s join public.lgs_ayar a on a.sinif = s.sinif
      where s.ogrenci_no = p_no and s.basladi is not null and s.bitti is null
        and public._lgs_simdi(p_no) < s.basladi + make_interval(mins => coalesce(a.sure_dk, 30)) + interval '1 minute'
      order by s.hafta desc limit 1),
    (select id from public.lgs_set where ogrenci_no = p_no and hafta = public._lgs_haftasi(public._lgs_simdi(p_no))));
$$;

-- Haftanın setini hazırlar (yoksa). Döner: set id ya da null (açık tema yok)
create or replace function public._lgs_set_hazirla(p_no text, p_sinif int) returns bigint
language plpgsql volatile security definer set search_path = public as $$
declare
  a public.lgs_ayar; v_hafta date; v_set bigint; v_ilk boolean; v_onceki timestamptz; v_tohum text;
  v_acik text[]; v_zayif text[]; v_yeni text[]; v_gormedi text[]; v_tekrar text[]; v_ogrendi text[];
  v_kalan int; v_alinan int; v_z int; v_y int; v_g int; v_t int;
begin
  select * into a from public.lgs_ayar where sinif = p_sinif;
  if a.sinif is null then return null; end if;
  v_hafta := public._lgs_haftasi(public._lgs_simdi(p_no));
  select id into v_set from public.lgs_set where ogrenci_no = p_no and hafta = v_hafta;
  if v_set is not null then return v_set; end if;
  -- önce süresi dolmuş, yarıda bırakılmış eski setleri kapat: sonuçları bu haftanın seçimine (ve "ilk" kararına) girsin
  perform public._lgs_kapat(x.id) from public.lgs_set x where x.ogrenci_no = p_no and x.basladi is not null and x.bitti is null;

  v_acik := array(select distinct q.kazanim from public.lgs_soru q
                    join public.lgs_tema t on t.sinif = q.sinif and t.tema = q.tema and t.acik
                   where q.sinif = p_sinif and q.aktif order by 1);
  if coalesce(array_length(v_acik, 1), 0) = 0 then return null; end if;

  v_ilk := not exists (select 1 from public.lgs_set where ogrenci_no = p_no and bitti is not null);
  select max(olusturma) into v_onceki from public.lgs_set where ogrenci_no = p_no;
  insert into public.lgs_set (ogrenci_no, sinif, hafta, ilk) values (p_no, p_sinif, v_hafta, v_ilk) returning id into v_set;

  if v_ilk then
    -- aynı hafta başlayan herkese aynı set: tohum yalnız sınıf + hafta
    v_tohum := p_sinif || '-' || v_hafta;
    v_acik := array(select x from unnest(v_acik) x order by md5(x || v_tohum));
    perform public._lgs_doldur(v_set, p_no, v_hafta, v_acik, a.soru_sayisi, 'ilk', v_tohum);
  else
    v_tohum := p_no || '-' || v_hafta;
    -- zayıf: son haftası yanlış olanlar önce, sonra çok yanlış yapılan, sonra uzun süredir görülmeyen
    v_zayif := array(select d.kazanim from public._lgs_kazanim(p_no) d
                      where d.kazanim = any (v_acik) and not (d.son1 and d.son2)
                      order by d.son1, (d.soru - d.dogru) desc, d.son_hafta, md5(d.kazanim || v_tohum));
    -- yeni tema: önceki set hazırlandıktan sonra açılan temaların henüz görülmemiş kazanımları
    v_yeni := array(select distinct q.kazanim from public.lgs_soru q
                      join public.lgs_tema t on t.sinif = q.sinif and t.tema = q.tema and t.acik and t.acildi > v_onceki
                     where q.sinif = p_sinif and q.aktif
                       and q.kazanim not in (select kazanim from public._lgs_kazanim(p_no)) order by 1);
    v_gormedi := array(select x from unnest(v_acik) x
                        where x not in (select kazanim from public._lgs_kazanim(p_no)) and not (x = any (v_yeni))
                        order by md5(x || v_tohum));
    -- unutma kontrolü: yoklama zamanı gelmiş öğrenilenler (en eskisi önce); ardından diğer öğrenilenler
    v_tekrar := array(select d.kazanim from public._lgs_kazanim(p_no) d
                       where d.kazanim = any (v_acik) and d.son1 and d.son2
                       order by (d.son_hafta > v_hafta - 7 * a.yoklama_hafta), d.son_hafta, md5(d.kazanim || v_tohum));

    -- zayif/gormedi/yeni payları 20 soruluk sete göredir; soru sayısı değişince aynı oranda küçülür/büyür
    v_y := case when coalesce(array_length(v_yeni, 1), 0) > 0 then greatest(1, round(a.yeni * a.soru_sayisi / 20.0))::int else 0 end;
    v_z := round(a.zayif * a.soru_sayisi / 20.0)::int; v_g := round(a.gormedi * a.soru_sayisi / 20.0)::int; v_t := greatest(0, a.soru_sayisi - v_z - v_g - v_y);
    v_kalan := a.soru_sayisi;
    v_alinan := public._lgs_doldur(v_set, p_no, v_hafta, v_zayif, least(v_z, v_kalan), 'zayif', v_tohum);
    v_kalan := v_kalan - v_alinan; v_g := v_g + (v_z - v_alinan);          -- zayıfta eksik kalan görmediklerine geçer
    v_alinan := public._lgs_doldur(v_set, p_no, v_hafta, v_yeni, least(v_y, v_kalan), 'yeni', v_tohum);
    v_kalan := v_kalan - v_alinan; v_g := v_g + (v_y - v_alinan);
    v_alinan := public._lgs_doldur(v_set, p_no, v_hafta, v_gormedi, least(v_g, v_kalan), 'gormedi', v_tohum);
    v_kalan := v_kalan - v_alinan; v_t := v_t + (v_g - v_alinan);
    v_alinan := public._lgs_doldur(v_set, p_no, v_hafta, v_tekrar, least(v_t, v_kalan), 'tekrar', v_tohum);
    v_kalan := v_kalan - v_alinan;
    -- hâlâ eksikse: açık kazanımların hepsinden (önce zayıflar)
    if v_kalan > 0 then
      perform public._lgs_doldur(v_set, p_no, v_hafta, v_zayif || v_gormedi || v_yeni || v_tekrar, v_kalan, 'ek', v_tohum);
    end if;
  end if;

  -- sıra: karışık (LGS'deki gibi kazanımlar art arda gelmez)
  update public.lgs_cevap c set sira = r.rn
    from (select sira, row_number() over (order by md5(soru_id || v_tohum)) as rn from public.lgs_cevap where set_id = v_set) r
   where c.set_id = v_set and c.sira = r.sira;
  return v_set;
end $$;

-- Hafta serisi: bu hafta (bitmişse) ya da geçen haftadan geriye, art arda bitirilen haftalar
create or replace function public._lgs_seri(p_no text) returns int
language plpgsql stable security definer set search_path = public as $$
declare v_h date := public._lgs_haftasi(public._lgs_simdi(p_no)); n int := 0;
begin
  if not exists (select 1 from public.lgs_set where ogrenci_no = p_no and hafta = v_h and bitti is not null) then v_h := v_h - 7; end if;
  while exists (select 1 from public.lgs_set where ogrenci_no = p_no and hafta = v_h and bitti is not null) loop
    n := n + 1; v_h := v_h - 7;
  end loop;
  return n;
end $$;

-- Yolculuk haritası: sınıfın bütün kazanımları + öğrencinin durumu
create or replace function public._lgs_harita(p_no text, p_sinif int) returns json
language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(json_build_object(
           'kazanim', k.kazanim, 'ad', k.kazanim_ad, 'tema', k.tema, 'acik', coalesce(t.acik, false),
           'durum', public._lgs_durum_adi(d.son1, d.son2), 'soru', coalesce(d.soru, 0), 'dogru', coalesce(d.dogru, 0),
           'ort_sure', d.ort_sure) order by k.tema, k.kazanim), '[]'::json)
    from (select distinct on (kazanim) kazanim, kazanim_ad, tema from public.lgs_soru where sinif = p_sinif and aktif order by kazanim, id) k
    left join public.lgs_tema t on t.sinif = p_sinif and t.tema = k.tema
    left join public._lgs_kazanim(p_no) d on d.kazanim = k.kazanim;
$$;

-- ---------- öğrenci (öğretmen oturumuyla: deneme öğrencisi) ----------
create or replace function public.lgs_durum(p_token text) returns json
language plpgsql volatile security definer set search_path = public as $$
declare o record; a public.lgs_ayar; k public.lgs_katilimci; s public.lgs_set; v_set bigint; v_hafta date; v_uygun boolean; v_kalan int;
begin
  select * into o from public._lgs_ogrenci(p_token);
  if o.no is null then return null; end if;
  select * into a from public.lgs_ayar where sinif = o.sinif;
  select * into k from public.lgs_katilimci where ogrenci_no = o.no;
  v_uygun := a.sinif is not null and (a.katilima_acik or o.no = '9999');
  v_hafta := public._lgs_haftasi(public._lgs_simdi(o.no));
  -- geçen haftadan hâlâ süren sınav (pazar gece yarısını aştı): önce o bitsin, yeni hafta seti sonra hazırlanır
  select id into v_set from public.lgs_set where id = public._lgs_aktif_set(o.no) and hafta < v_hafta;
  if v_set is null and k.durum = 'aktif' and v_uygun then v_set := public._lgs_set_hazirla(o.no, o.sinif); end if;
  if v_set is null then select id into v_set from public.lgs_set where ogrenci_no = o.no and hafta = v_hafta; end if;
  if v_set is not null then perform public._lgs_kapat(v_set); select * into s from public.lgs_set where id = v_set; end if;
  if s.basladi is not null and s.bitti is null then
    v_kalan := greatest(0, extract(epoch from s.basladi + make_interval(mins => a.sure_dk) - public._lgs_simdi(o.no)))::int;
  end if;
  -- önceki haftalarda süresi dolmuş açık setler
  perform public._lgs_kapat(x.id) from public.lgs_set x where x.ogrenci_no = o.no and x.basladi is not null and x.bitti is null and x.id <> coalesce(v_set, 0);
  return json_build_object(
    'ad', o.ad, 'sube', o.sube, 'sinif', o.sinif, 'deneme', o.no = '9999', 'uygun', v_uygun,
    'katilim', case when k.ogrenci_no is null then null else json_build_object('durum', k.durum, 'katildi', k.katildi) end,
    'sure_dk', a.sure_dk, 'soru_sayisi', coalesce(nullif(public._lgs_set_soru(s.id), 0), a.soru_sayisi),   -- bu haftanın seti varsa onun gerçek sayısı
    'hafta', coalesce(s.hafta, v_hafta), 'simdi', public._lgs_simdi(o.no),
    'temalar', (select coalesce(json_agg(json_build_object('tema', tema, 'ad', ad, 'acik', acik) order by tema), '[]'::json) from public.lgs_tema where sinif = o.sinif),
    'harita', case when o.sinif is null then '[]'::json else public._lgs_harita(o.no, o.sinif) end,
    'seri', public._lgs_seri(o.no),
    'bu_hafta', case when s.id is null then null else json_build_object(
        'id', s.id, 'ilk', s.ilk,
        'durum', case when s.bitti is not null then 'bitti' when s.basladi is not null then 'basladi' else 'hazir' end,
        'kalan_sn', v_kalan, 'dogru', s.dogru, 'yanlis', s.yanlis, 'bos', s.bos, 'sure_sn', s.sure_sn,
        'yeniden', s.bitti is not null and s.yeniden_bitti is null and coalesce(s.yanlis, 0) + coalesce(s.bos, 0) > 0,
        'dagilim', (select json_object_agg(neden, n) from (select neden, count(*) as n from public.lgs_cevap where set_id = s.id group by neden) x)) end,
    'gecmis', (select coalesce(json_agg(json_build_object('id', id, 'hafta', hafta, 'dogru', dogru, 'yanlis', yanlis, 'bos', bos, 'sure_sn', sure_sn) order by hafta desc), '[]'::json)
                 from public.lgs_set where ogrenci_no = o.no and bitti is not null));
end $$;

create or replace function public.lgs_katil(p_token text) returns json
language plpgsql volatile security definer set search_path = public as $$
declare o record; a public.lgs_ayar; v_durum text;
begin
  select * into o from public._lgs_ogrenci(p_token);
  if o.no is null then return null; end if;
  select * into a from public.lgs_ayar where sinif = o.sinif;
  if a.sinif is null or not (a.katilima_acik or o.no = '9999') then return json_build_object('hata', 'kapali'); end if;
  select durum into v_durum from public.lgs_katilimci where ogrenci_no = o.no;
  if v_durum = 'durduruldu' then return json_build_object('hata', 'durduruldu'); end if;
  insert into public.lgs_katilimci (ogrenci_no, sinif, sube) values (o.no, o.sinif, coalesce(o.sube, ''))
  on conflict (ogrenci_no) do update set durum = 'aktif', guncel = now();
  return public.lgs_durum(p_token);
end $$;

create or replace function public.lgs_birak(p_token text) returns json
language plpgsql volatile security definer set search_path = public as $$
declare o record;
begin
  select * into o from public._lgs_ogrenci(p_token);
  if o.no is null then return null; end if;
  update public.lgs_katilimci set durum = 'birakti', guncel = now() where ogrenci_no = o.no and durum = 'aktif';
  return public.lgs_durum(p_token);
end $$;

-- Sınavı başlatır (ya da sürdürür). Döner: sorular (cevapsız), işaretler, kalan süre
create or replace function public.lgs_basla(p_token text) returns json
language plpgsql volatile security definer set search_path = public as $$
declare o record; a public.lgs_ayar; s public.lgs_set; v_hafta date;
begin
  select * into o from public._lgs_ogrenci(p_token);
  if o.no is null then return null; end if;
  select * into a from public.lgs_ayar where sinif = o.sinif;
  if not exists (select 1 from public.lgs_katilimci where ogrenci_no = o.no and durum = 'aktif') then return json_build_object('hata', 'katilim'); end if;
  select * into s from public.lgs_set where id = public._lgs_aktif_set(o.no) for update;
  if s.id is null then return json_build_object('hata', 'set_yok'); end if;
  if s.basladi is null then
    update public.lgs_set set basladi = public._lgs_simdi(o.no), sure_dk = a.sure_dk where id = s.id returning * into s;
  end if;
  perform public._lgs_kapat(s.id);
  select * into s from public.lgs_set where id = s.id;
  if s.bitti is not null then return json_build_object('bitti', true, 'id', s.id); end if;
  return json_build_object(
    'id', s.id, 'kalan_sn', greatest(0, extract(epoch from s.basladi + make_interval(mins => a.sure_dk) - public._lgs_simdi(o.no)))::int,
    'sure_dk', a.sure_dk,
    'sorular', (select json_agg(json_build_object('sira', c.sira, 'kazanim_ad', q.kazanim_ad, 'isaret', c.isaret, 'sure_sn', c.sure_sn,
                                                  'cikis', c.cikis, 'disari_sn', c.disari_sn,
                                                  'html', case when c.karisik then q.k_html else q.html end) order by c.sira)
                  from public.lgs_cevap c join public.lgs_soru q on q.id = c.soru_id where c.set_id = s.id));
end $$;

-- İşaretleme (p_harf '' = işareti kaldır) ve soru başına süreler {"sıra": saniye, …} (toplam, üzerine yazılır)
-- p_sureler'de ayrıca "c<sıra>": sekmeden çıkış sayısı, "d<sıra>": dışarıda geçen saniye (toplam; eski istemci göndermez)
create or replace function public.lgs_isaretle(p_token text, p_sira int, p_harf text, p_sureler jsonb default null) returns json
language plpgsql volatile security definer set search_path = public as $$
declare o record; a public.lgs_ayar; s public.lgs_set; v_kalan int;
begin
  select * into o from public._lgs_ogrenci(p_token);
  if o.no is null then return null; end if;
  select * into a from public.lgs_ayar where sinif = o.sinif;
  select * into s from public.lgs_set where id = public._lgs_aktif_set(o.no);
  if s.id is null or s.basladi is null then return json_build_object('hata', 'set_yok'); end if;
  perform public._lgs_kapat(s.id);
  if exists (select 1 from public.lgs_set where id = s.id and bitti is not null) then return json_build_object('bitti', true); end if;
  if p_sira is not null and coalesce(p_harf, '') ~ '^[ABCD]?$' then
    update public.lgs_cevap set degisim = degisim + case when isaret is not null and isaret is distinct from nullif(p_harf, '') then 1 else 0 end,
           isaret = nullif(p_harf, '') where set_id = s.id and sira = p_sira;
  end if;
  if jsonb_typeof(p_sureler) = 'object' then
    update public.lgs_cevap c set sure_sn = greatest(c.sure_sn, least((x.value #>> '{}')::numeric, 3600)::int)
      from jsonb_each(p_sureler) x
     where c.set_id = s.id and x.key ~ '^[0-9]{1,2}$' and c.sira = x.key::int and jsonb_typeof(x.value) = 'number';
    update public.lgs_cevap c set cikis = greatest(c.cikis, least((x.value #>> '{}')::numeric, 999)::int)
      from jsonb_each(p_sureler) x
     where c.set_id = s.id and x.key ~ '^c[0-9]{1,2}$' and c.sira = substr(x.key, 2)::int and jsonb_typeof(x.value) = 'number';
    update public.lgs_cevap c set disari_sn = greatest(c.disari_sn, least((x.value #>> '{}')::numeric, 3600)::int)
      from jsonb_each(p_sureler) x
     where c.set_id = s.id and x.key ~ '^d[0-9]{1,2}$' and c.sira = substr(x.key, 2)::int and jsonb_typeof(x.value) = 'number';
  end if;
  v_kalan := greatest(0, extract(epoch from s.basladi + make_interval(mins => a.sure_dk) - public._lgs_simdi(o.no)))::int;
  return json_build_object('kalan_sn', v_kalan);
end $$;

create or replace function public.lgs_bitir(p_token text, p_sureler jsonb default null) returns json
language plpgsql volatile security definer set search_path = public as $$
declare o record; s public.lgs_set;
begin
  select * into o from public._lgs_ogrenci(p_token);
  if o.no is null then return null; end if;
  select * into s from public.lgs_set where id = public._lgs_aktif_set(o.no);
  if s.id is null or s.basladi is null then return json_build_object('hata', 'set_yok'); end if;
  if s.bitti is null then
    perform public.lgs_isaretle(p_token, null, null, p_sureler);
    perform public._lgs_kapat(s.id, true);
  end if;
  return public.lgs_sonuc(p_token, s.id);
end $$;

-- Sonuç: yeniden çözme aşamasında yalnız hangi soruların yanlış/boş olduğu; sonra doğru cevaplar ve çözümler
create or replace function public.lgs_sonuc(p_token text, p_set bigint default null) returns json
language plpgsql volatile security definer set search_path = public as $$
declare o record; s public.lgs_set; v_acik boolean;
begin
  select * into o from public._lgs_ogrenci(p_token);
  if o.no is null then return null; end if;
  select * into s from public.lgs_set where ogrenci_no = o.no
     and (id = p_set or (p_set is null and hafta = public._lgs_haftasi(public._lgs_simdi(o.no))));
  if s.id is null then return json_build_object('hata', 'set_yok'); end if;
  perform public._lgs_kapat(s.id);
  select * into s from public.lgs_set where id = s.id;
  if s.bitti is null then return json_build_object('hata', 'bitmedi'); end if;
  if s.yeniden_bitti is null and coalesce(s.yanlis, 0) + coalesce(s.bos, 0) = 0 then
    update public.lgs_set set yeniden_bitti = now() where id = s.id returning * into s;
  end if;
  v_acik := s.yeniden_bitti is not null;
  return json_build_object(
    'id', s.id, 'hafta', s.hafta, 'dogru', s.dogru, 'yanlis', s.yanlis, 'bos', s.bos, 'sure_sn', s.sure_sn,
    'yeniden', not v_acik,
    'sorular', (select json_agg(json_build_object(
        'sira', c.sira, 'kazanim', c.kazanim, 'kazanim_ad', q.kazanim_ad, 'isaret', c.isaret, 'dogru_mu', c.dogru, 'sure_sn', c.sure_sn,
        'html', case when c.karisik then q.k_html else q.html end,
        'ikinci', c.ikinci, 'ikinci_dogru', c.ikinci_dogru,
        'cevap', case when v_acik then case when c.karisik then q.k_dogru else q.dogru end end,
        'cozum', case when v_acik then q.cozum end) order by c.sira)
      from public.lgs_cevap c join public.lgs_soru q on q.id = c.soru_id where c.set_id = s.id));
end $$;

-- Yanlışlarını yeniden çöz: {"sıra": "harf", …} ({} = atla). Puanı değiştirmez; sonra cevaplar açılır
create or replace function public.lgs_yeniden(p_token text, p_set bigint, p_cevaplar jsonb) returns json
language plpgsql volatile security definer set search_path = public as $$
declare o record; s public.lgs_set;
begin
  select * into o from public._lgs_ogrenci(p_token);
  if o.no is null then return null; end if;
  select * into s from public.lgs_set where id = p_set and ogrenci_no = o.no;
  if s.id is null or s.bitti is null then return json_build_object('hata', 'set_yok'); end if;
  if s.yeniden_bitti is null then
    if jsonb_typeof(p_cevaplar) = 'object' then
      update public.lgs_cevap c set ikinci = x.value #>> '{}',
             ikinci_dogru = (x.value #>> '{}') = case when c.karisik then q.k_dogru else q.dogru end
        from jsonb_each(p_cevaplar) x, public.lgs_soru q
       where c.set_id = s.id and q.id = c.soru_id and x.key ~ '^[0-9]{1,2}$' and c.sira = x.key::int
         and not coalesce(c.dogru, false) and (x.value #>> '{}') ~ '^[ABCD]$';
    end if;
    update public.lgs_set set yeniden_bitti = now() where id = s.id;
  end if;
  return public.lgs_sonuc(p_token, s.id);
end $$;

-- ---------- öğretmen ----------
create or replace function public.lgs_ogretmen_ozet(p_token text, p_sinif int default 6) returns json
language plpgsql volatile security definer set search_path = public as $$
begin
  if not public._ogretmen(p_token) then return null; end if;
  perform public._lgs_kapat(x.id) from public.lgs_set x where x.basladi is not null and x.bitti is null;
  return (
    with k as (select * from public.lgs_katilimci where sinif = p_sinif),
         d as (select k.ogrenci_no, k.durum, x.* from k, public._lgs_kazanim(k.ogrenci_no) x
                where k.ogrenci_no !~ '^900[0-9]$' and not public._disari(k.ogrenci_no)),   -- her öğrenci için bir kez; öğretmen hesabı (9005-9008) ve dışarıdan öğrenciler (80001+) sayılmaz
         c as (select c.kazanim, count(*) as n, count(*) filter (where c.dogru) as dg, round(avg(nullif(c.sure_sn, 0))) as sure
                 from public.lgs_cevap c join public.lgs_set z on z.id = c.set_id
                where z.bitti is not null and z.sinif = p_sinif and z.ogrenci_no !~ '^900[0-9]$' and not public._disari(z.ogrenci_no) group by c.kazanim)
    select json_build_object(
      'hafta', public._lgs_haftasi(now()),
      'ayar', (select row_to_json(a) from public.lgs_ayar a where sinif = p_sinif),
      'soru_sayisi_toplam', (select count(*) from public.lgs_soru where sinif = p_sinif and aktif),
      'temalar', (select coalesce(json_agg(json_build_object('tema', t.tema, 'ad', t.ad, 'acik', t.acik, 'acildi', t.acildi,
                     'soru', (select count(*) from public.lgs_soru q where q.sinif = t.sinif and q.tema = t.tema and q.aktif)) order by t.tema), '[]'::json)
                    from public.lgs_tema t where t.sinif = p_sinif),
      'katilimcilar', (select coalesce(json_agg(x order by x.sube, x.ad), '[]'::json) from (
          select k.ogrenci_no as no, coalesce(s."Ad Soyad", case when k.ogrenci_no = '9999' then 'Deneme öğrencisi' when k.ogrenci_no ~ '^900[5-8]$' then 'Eray Hocam' end) as ad, k.sube, k.durum, k.katildi,
                 public._lgs_seri(k.ogrenci_no) as seri,
                 (select count(*) from d where d.ogrenci_no = k.ogrenci_no and d.son1 and d.son2) as ogrendi,
                 (select count(*) from public.lgs_set z where z.ogrenci_no = k.ogrenci_no and z.bitti is not null) as hafta_sayisi,
                 -- öğretmen listesi "en son hareket" sırası için: son başlama / son bitirme zamanı
                 (select max(z.basladi) from public.lgs_set z where z.ogrenci_no = k.ogrenci_no) as son_basladi,
                 (select max(z.bitti) from public.lgs_set z where z.ogrenci_no = k.ogrenci_no) as son_bitti,
                 (select case when z.bitti is not null then 'bitti' when z.basladi is not null then 'basladi' else 'hazir' end
                    from public.lgs_set z where z.ogrenci_no = k.ogrenci_no and z.hafta = public._lgs_haftasi(public._lgs_simdi(k.ogrenci_no))) as bu_hafta,
                 -- şüphe işaretleri için set başına iz: hızlı cevaplar (<8 sn), çok hızlı doğrular (<5 sn ya da okuma sorusunda <8 sn),
                 -- sekmeden çıkış, şık değiştirme, "yeniden çöz" (yapti / atladi / null = gerek yok ya da yapmadı)
                 (select json_agg(json_build_object('hafta', z.hafta, 'dogru', z.dogru, 'soru', i.soru, 'bos', z.bos, 'sure_sn', z.sure_sn, 'sure_dk', z.sure_dk,
                         'isaretli', i.isaretli, 'hizli', i.hizli, 'hizli_dogru', i.hizli_dogru, 'cikis', i.cikis, 'disari_sn', i.disari_sn, 'degisim', i.degisim,
                         'yeniden', case when z.yeniden_bitti is null or coalesce(z.yanlis, 0) + coalesce(z.bos, 0) = 0 then null
                                         when i.ikinci > 0 then 'yapti' else 'atladi' end) order by z.hafta desc)
                    from (select * from public.lgs_set z where z.ogrenci_no = k.ogrenci_no and z.bitti is not null order by z.hafta desc limit 6) z,
                         lateral (select count(*) as soru, count(*) filter (where c.isaret is not null) as isaretli,
                                         count(*) filter (where c.isaret is not null and c.sure_sn < 8) as hizli,
                                         count(*) filter (where c.dogru and (c.sure_sn < 5 or (c.sure_sn < 8 and c.kazanim ~ '\.R[0-9]$'))) as hizli_dogru,
                                         coalesce(sum(c.cikis), 0) as cikis, coalesce(sum(c.disari_sn), 0) as disari_sn, coalesce(sum(c.degisim), 0) as degisim,
                                         count(*) filter (where c.ikinci is not null) as ikinci
                                    from public.lgs_cevap c where c.set_id = z.id) i) as son
            from k left join lateral (select "Ad Soyad" from public."Sonuçlar" where ltrim("Öğrenci No", '0') = k.ogrenci_no limit 1) s on true) x),
      'kazanimlar', (select coalesce(json_agg(y order by y.tema, y.kazanim), '[]'::json) from (
          select q.kazanim, q.ad, q.tema,
                 (select count(*) from d where d.kazanim = q.kazanim and d.durum = 'aktif' and d.son1 and d.son2) as ogrendi,
                 (select count(*) from d where d.kazanim = q.kazanim and d.durum = 'aktif' and not (d.son1 and d.son2)) as calisiyor,
                 round(100.0 * c.dg / nullif(c.n, 0)) as dogru_yuzde, c.sure as ort_sure
            from (select kazanim, min(kazanim_ad) as ad, min(tema) as tema from public.lgs_soru where sinif = p_sinif and aktif group by kazanim) q
            left join c on c.kazanim = q.kazanim) y)));
end $$;

create or replace function public.lgs_ogretmen_ogrenci(p_token text, p_no text) returns json
language plpgsql volatile security definer set search_path = public as $$
declare v_no text := ltrim(trim(coalesce(p_no, '')), '0'); k public.lgs_katilimci;
begin
  if not public._ogretmen(p_token) then return null; end if;
  select * into k from public.lgs_katilimci where ogrenci_no = v_no;
  if k.ogrenci_no is null then return null; end if;
  return json_build_object(
    'no', v_no, 'durum', k.durum, 'sube', k.sube, 'seri', public._lgs_seri(v_no),
    'harita', public._lgs_harita(v_no, k.sinif),
    'setler', (select coalesce(json_agg(json_build_object(
        'id', z.id, 'hafta', z.hafta, 'ilk', z.ilk, 'basladi', z.basladi, 'bitti', z.bitti, 'dogru', z.dogru, 'yanlis', z.yanlis, 'bos', z.bos, 'sure_sn', z.sure_sn,
        'yeniden_bitti', z.yeniden_bitti,
        'sorular', (select json_agg(json_build_object('sira', c.sira, 'soru', c.soru_id, 'kazanim', c.kazanim, 'neden', c.neden, 'karisik', c.karisik,
                                                       'isaret', c.isaret, 'dogru', c.dogru, 'sure_sn', c.sure_sn, 'ikinci', c.ikinci, 'ikinci_dogru', c.ikinci_dogru,
                                                       'cikis', c.cikis, 'disari_sn', c.disari_sn, 'degisim', c.degisim) order by c.sira)
                      from public.lgs_cevap c where c.set_id = z.id)) order by z.hafta desc), '[]'::json)
                 from public.lgs_set z where z.ogrenci_no = v_no));
end $$;

-- Öğretmen: bir setteki tek soru, öğrencinin gördüğü hâliyle (şıklar karışıksa karışık) + doğru şık + çözüm.
-- Yalnız öğretmen oturumuyla; cevap anahtarı öğrenci tarafına bu yoldan gitmez.
create or replace function public.lgs_ogretmen_soru(p_token text, p_set bigint, p_sira int) returns json
language plpgsql volatile security definer set search_path = public as $$
begin
  if not public._ogretmen(p_token) then return null; end if;
  return (select json_build_object(
      'html', case when c.karisik and q.k_html is not null then q.k_html else q.html end,
      'cevap', case when c.karisik and q.k_dogru is not null then q.k_dogru else q.dogru end,
      'cozum', q.cozum, 'isaret', c.isaret, 'ikinci', c.ikinci)
    from public.lgs_cevap c join public.lgs_soru q on q.id = c.soru_id
   where c.set_id = p_set and c.sira = p_sira);
end $$;

create or replace function public.lgs_ogretmen_tema(p_token text, p_sinif int, p_tema int, p_acik boolean) returns boolean
language plpgsql volatile security definer set search_path = public as $$
begin
  if not public._ogretmen(p_token) then return false; end if;
  update public.lgs_tema set acik = coalesce(p_acik, false),
         acildi = case when coalesce(p_acik, false) and not acik then now() else acildi end
   where sinif = p_sinif and tema = p_tema;
  return found;
end $$;

drop function if exists public.lgs_ogretmen_ayar(text, int, boolean, int);   -- eski imza kalırsa PostgREST çağrıyı ayıramaz
-- Soru sayısı yalnız bundan sonra hazırlanan setlere uygulanır; hazırlanmış setler değişmez
create or replace function public.lgs_ogretmen_ayar(p_token text, p_sinif int, p_katilima_acik boolean, p_sure_dk int default null, p_soru_sayisi int default null) returns boolean
language plpgsql volatile security definer set search_path = public as $$
begin
  if not public._ogretmen(p_token) then return false; end if;
  update public.lgs_ayar set katilima_acik = coalesce(p_katilima_acik, katilima_acik),
         sure_dk = case when p_sure_dk between 10 and 90 then p_sure_dk else sure_dk end,
         soru_sayisi = case when p_soru_sayisi between 5 and 40 then p_soru_sayisi else soru_sayisi end
   where sinif = p_sinif;
  return found;
end $$;

create or replace function public.lgs_ogretmen_katilimci(p_token text, p_no text, p_durum text) returns boolean
language plpgsql volatile security definer set search_path = public as $$
begin
  if not public._ogretmen(p_token) or p_durum not in ('aktif', 'durduruldu') then return false; end if;
  update public.lgs_katilimci set durum = p_durum, guncel = now() where ogrenci_no = ltrim(trim(coalesce(p_no, '')), '0');
  return found;
end $$;

-- Deneme öğrencisi: saati p_gun gün ileri sar (0 = sıfırla); p_sil = bütün deneme kayıtlarını sil
create or replace function public.lgs_deneme_saat(p_token text, p_gun int, p_sil boolean default false) returns json
language plpgsql volatile security definer set search_path = public as $$
begin
  if not public._ogretmen(p_token) then return null; end if;
  if p_sil then
    delete from public.lgs_set where ogrenci_no = '9999';
    delete from public.lgs_katilimci where ogrenci_no = '9999';
    delete from public.lgs_saat where ogrenci_no = '9999';
  elsif coalesce(p_gun, 0) = 0 then
    delete from public.lgs_saat where ogrenci_no = '9999';
  else
    insert into public.lgs_saat (ogrenci_no, kaydirma) values ('9999', make_interval(days => least(greatest(p_gun, 0), 400)))
    on conflict (ogrenci_no) do update set kaydirma = public.lgs_saat.kaydirma + make_interval(days => least(greatest(p_gun, 0), 400));
  end if;
  return json_build_object('simdi', public._lgs_simdi('9999'));
end $$;

-- Deneme öğrencisinin sınıfını değiştir (öğretmen). Sınıf değişirse deneme kayıtları silinir (setler ve harita sınıfa bağlı).
create or replace function public.lgs_deneme_sinif(p_token text, p_sinif int) returns json
language plpgsql volatile security definer set search_path = public as $$
declare v_eski int;
begin
  if not public._ogretmen(p_token) then return null; end if;
  if not exists (select 1 from public.lgs_ayar a where a.sinif = p_sinif) then return json_build_object('hata', 'sinif'); end if;
  select d.sinif into v_eski from public.lgs_deneme d limit 1;
  if coalesce(v_eski, 6) <> p_sinif then
    delete from public.lgs_set where ogrenci_no = '9999';
    delete from public.lgs_katilimci where ogrenci_no = '9999';
    delete from public.lgs_saat where ogrenci_no = '9999';
  end if;
  insert into public.lgs_deneme (tek, sinif) values (true, p_sinif) on conflict (tek) do update set sinif = excluded.sinif;
  return json_build_object('sinif', p_sinif);
end $$;

-- ---------- veli portalı: kısa özet (öğrenci no + veli PIN; veli_sonuc_getir ile aynı kilit) ----------
-- Yalnız katılımcının özeti döner; PIN yanlışsa ya da katılımcı değilse null. Soru, cevap, çözüm yok.
-- Başarılı sorgu veli_denemeleri'ne yazılmaz (portal girişi zaten yazıyor); başarısızlar kilit sayacına girer.
create or replace function public.lgs_veli_ozet(p_no text, p_pin text) returns json
language plpgsql volatile security definer set search_path = public as $$
declare
  v_no text := ltrim(trim(coalesce(p_no, '')), '0');
  v_ip text := public._istek_ip();
  k public.lgs_katilimci; s public.lgs_set; a public.lgs_ayar; v_hafta date; v_toplam int; v_ogrendi int; v_acik boolean;
begin
  if (select count(*) from public.veli_denemeleri where not basarili and ip = v_ip and zaman > now() - interval '15 minutes') >= 20
     or (select count(*) from public.veli_denemeleri where not basarili and ogrenci_no = v_no and zaman > now() - interval '1 hour') >= 30 then
    return null;
  end if;
  if v_no = '' or not exists (select 1 from public."Sonuçlar" where ltrim("Öğrenci No", '0') = v_no and "Veli Pin" = trim(coalesce(p_pin, ''))) then
    insert into public.veli_denemeleri (ip, ogrenci_no, basarili) values (v_ip, left(v_no, 20), false);
    return null;
  end if;
  select * into k from public.lgs_katilimci where ogrenci_no = v_no;
  if k.ogrenci_no is null then return null; end if;
  select * into a from public.lgs_ayar where sinif = k.sinif;
  perform public._lgs_kapat(x.id) from public.lgs_set x where x.ogrenci_no = v_no and x.basladi is not null and x.bitti is null;
  v_hafta := public._lgs_haftasi(public._lgs_simdi(v_no));
  select * into s from public.lgs_set where ogrenci_no = v_no and hafta = v_hafta;
  select count(distinct kazanim) into v_toplam from public.lgs_soru where sinif = k.sinif and aktif;
  select count(*) into v_ogrendi from public._lgs_kazanim(v_no) d
   where d.son1 and d.son2 and d.kazanim in (select kazanim from public.lgs_soru where sinif = k.sinif and aktif);
  v_acik := exists (select 1 from public.lgs_tema where sinif = k.sinif and acik) and coalesce(a.katilima_acik, false);
  return json_build_object(
    'durum', k.durum, 'sinif', k.sinif, 'ogrendi', v_ogrendi, 'toplam', v_toplam, 'seri', public._lgs_seri(v_no),
    'soru_sayisi', coalesce(nullif(public._lgs_set_soru(s.id), 0), a.soru_sayisi), 'hafta', v_hafta, 'acik', v_acik,
    'bu_hafta', case when s.id is null then null else json_build_object(
        'durum', case when s.bitti is not null then 'bitti' when s.basladi is not null then 'basladi' else 'hazir' end,
        'dogru', s.dogru, 'yanlis', s.yanlis, 'bos', s.bos) end,
    'son', (select json_build_object('hafta', z.hafta, 'dogru', z.dogru, 'yanlis', z.yanlis, 'bos', z.bos)
              from public.lgs_set z where z.ogrenci_no = v_no and z.bitti is not null and z.hafta < v_hafta order by z.hafta desc limit 1));
end $$;
revoke all on function public.lgs_veli_ozet(text, text) from public;
grant execute on function public.lgs_veli_ozet(text, text) to anon;

-- ---------- yetkiler ----------
revoke all on table public.lgs_soru, public.lgs_tema, public.lgs_ayar, public.lgs_katilimci, public.lgs_set, public.lgs_cevap, public.lgs_saat, public.lgs_deneme from public, anon;
revoke all on function public._lgs_simdi(text), public._lgs_haftasi(timestamptz), public._lgs_ogrenci(text), public._lgs_kazanim(text),
  public._lgs_durum_adi(boolean, boolean), public._lgs_kapat(bigint, boolean), public._lgs_doldur(bigint, text, date, text[], int, text, text),
  public._lgs_set_hazirla(text, int), public._lgs_seri(text), public._lgs_harita(text, int), public._lgs_aktif_set(text), public._lgs_set_soru(bigint) from public, anon;
revoke all on function public.lgs_durum(text), public.lgs_katil(text), public.lgs_birak(text), public.lgs_basla(text),
  public.lgs_isaretle(text, int, text, jsonb), public.lgs_bitir(text, jsonb), public.lgs_sonuc(text, bigint), public.lgs_yeniden(text, bigint, jsonb),
  public.lgs_ogretmen_ozet(text, int), public.lgs_ogretmen_ogrenci(text, text), public.lgs_ogretmen_soru(text, bigint, int), public.lgs_ogretmen_tema(text, int, int, boolean),
  public.lgs_ogretmen_ayar(text, int, boolean, int, int), public.lgs_ogretmen_katilimci(text, text, text), public.lgs_deneme_saat(text, int, boolean), public.lgs_deneme_sinif(text, int) from public;
grant execute on function public.lgs_durum(text), public.lgs_katil(text), public.lgs_birak(text), public.lgs_basla(text),
  public.lgs_isaretle(text, int, text, jsonb), public.lgs_bitir(text, jsonb), public.lgs_sonuc(text, bigint), public.lgs_yeniden(text, bigint, jsonb),
  public.lgs_ogretmen_ozet(text, int), public.lgs_ogretmen_ogrenci(text, text), public.lgs_ogretmen_soru(text, bigint, int), public.lgs_ogretmen_tema(text, int, int, boolean),
  public.lgs_ogretmen_ayar(text, int, boolean, int, int), public.lgs_ogretmen_katilimci(text, text, text), public.lgs_deneme_saat(text, int, boolean), public.lgs_deneme_sinif(text, int) to anon;
grant all on table public.lgs_soru, public.lgs_tema, public.lgs_ayar, public.lgs_katilimci, public.lgs_set, public.lgs_cevap, public.lgs_saat, public.lgs_deneme to service_role;
grant usage, select on sequence public.lgs_set_id_seq to service_role;

notify pgrst, 'reload schema';
