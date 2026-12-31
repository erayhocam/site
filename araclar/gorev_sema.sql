-- =====================================================================
-- 🚀 Denemeye göre kişisel görev (31.12.2026): /gorev/ sayfası. Öğrencinin son denemedeki yanlış ve boşlarına göre 9 duraklık çalışma.
--   docker exec -i <veli-db> psql -U postgres -d veli -v ON_ERROR_STOP=1 < gorev_sema.sql     (yeniden çalıştırılabilir)
-- İçerik, cevaplar ve öğrencilerin deneme cevapları YALNIZ veritabanında; Erayhocam/deneme-gorev/betik/yukle.py yükler (açık depoya yazılmaz).
-- Kapatmak: öğretmen paneli › Kişisel görev › Görevi Kapat (ya da update public.gorev set aktif = false).
-- =====================================================================
\set ON_ERROR_STOP on

create table if not exists public.gorev (
  kod     text primary key,            -- '6-tg3'
  sinif   smallint not null,
  baslik  text not null,
  veri    jsonb not null,              -- gorev.js'in okuduğu içerik {kod, sinif, soru_sayisi, duraklar: […]}
  aktif   boolean not null default true,
  guncel  timestamptz not null default now()
);
create table if not exists public.gorev_ogrenci (   -- denemeye girenler; satırı olmayan öğrenci denemeye girmemiştir
  kod        text not null references public.gorev(kod),
  ogrenci_no text not null,
  y          jsonb not null,           -- {"KAZANIM|doğru harf": "verdiği harf"}; boş soru "", hepsi doğruysa {}
  primary key (kod, ogrenci_no)
);
create table if not exists public.gorev_ilerleme (
  kod        text not null references public.gorev(kod),
  ogrenci_no text not null,
  arkadas    text,
  duraklar   jsonb not null default '{}',   -- {durak: {y: yıldız, ilk: ilk turda son soruyu ilk seferde bildi mi, son: herhangi bir turda bildi mi, hata}}
  gordu      timestamptz not null default now(),
  basladi    timestamptz,
  son        timestamptz,
  bitti      timestamptz,
  primary key (kod, ogrenci_no)
);
alter table public.gorev enable row level security;
alter table public.gorev_ogrenci enable row level security;
alter table public.gorev_ilerleme enable row level security;
revoke all on table public.gorev, public.gorev_ogrenci, public.gorev_ilerleme from public, anon;
grant all on public.gorev, public.gorev_ogrenci, public.gorev_ilerleme to service_role;

-- Oturumdaki öğrencinin açık görevi: sınıf düzeyi tutmalı; dışarıdan öğrenci (şube Z) okul denemesine girmediği için hariç
create or replace function public._gorev(p_token text, out no text, out kod text)
language plpgsql volatile security definer set search_path = public as $$
declare v text;
begin
  no := public._ogrenci(p_token);
  if no is null then return; end if;
  select public._sinif(s."Kazanımlar") into v from public."Sonuçlar" s where ltrim(s."Öğrenci No", '0') = no limit 1;
  if v is null or v ~ 'Z$' then return; end if;
  select g.kod into kod from public.gorev g where g.aktif and g.sinif::text = substring(v from '^[0-9]+') order by g.guncel desc limit 1;
end $$;

-- Ana sayfa kartı ve ilk girişte yönlendirme: oturum geçersizse null, açık görev yoksa {hata: 'yok'}
create or replace function public.gorev_durum(p_token text) returns json
language plpgsql volatile security definer set search_path = public as $$
declare o record; i public.gorev_ilerleme;
begin
  select * into o from public._gorev(p_token);
  if o.no is null then return null; end if;
  if o.kod is null then return json_build_object('hata', 'yok'); end if;
  select * into i from public.gorev_ilerleme x where x.kod = o.kod and x.ogrenci_no = o.no;
  return (select json_build_object('kod', g.kod, 'adet', jsonb_array_length(g.veri->'duraklar'), 'gordu', i.gordu is not null, 'basladi', i.basladi is not null,
      'biten', (select count(*) from jsonb_object_keys(coalesce(i.duraklar, '{}'))), 'bitti', i.bitti is not null,
      'bugun', coalesce((i.bitti at time zone 'Europe/Istanbul')::date = (now() at time zone 'Europe/Istanbul')::date, false)) from public.gorev g where g.kod = o.kod);
end $$;

-- Sayfa açılışı: içerik + öğrencinin deneme cevapları + ilerlemesi. İlk açılış "gördü" yazar; yönlendirme bir daha olmaz.
create or replace function public.gorev_getir(p_token text) returns json
language plpgsql volatile security definer set search_path = public as $$
declare o record; i public.gorev_ilerleme;
begin
  select * into o from public._gorev(p_token);
  if o.no is null then return null; end if;
  if o.kod is null then return json_build_object('hata', 'yok'); end if;
  insert into public.gorev_ilerleme (kod, ogrenci_no) values (o.kod, o.no) on conflict do nothing;
  select * into i from public.gorev_ilerleme x where x.kod = o.kod and x.ogrenci_no = o.no;
  return (select json_build_object('no', o.no, 'veri', g.veri, 'y', (select q.y from public.gorev_ogrenci q where q.kod = o.kod and q.ogrenci_no = o.no),
      'arkadas', i.arkadas, 'basladi', i.basladi is not null, 'duraklar', i.duraklar) from public.gorev g where g.kod = o.kod);
end $$;

-- p_durak null: yalnız "başladı" + yol arkadaşı. Durak biterse: yıldızın en iyisi, "ilk" ilk turdan kalır.
create or replace function public.gorev_kaydet(p_token text, p_kod text, p_arkadas text default null, p_durak text default null,
  p_yildiz int default null, p_ilk boolean default null, p_hata int default null) returns json
language plpgsql volatile security definer set search_path = public as $$
declare o record; i public.gorev_ilerleme; e jsonb; v_adet int;
begin
  select * into o from public._gorev(p_token);
  if o.no is null then return null; end if;
  if o.kod is null or o.kod <> p_kod then return json_build_object('hata', 'yok'); end if;
  insert into public.gorev_ilerleme (kod, ogrenci_no) values (o.kod, o.no) on conflict do nothing;
  select * into i from public.gorev_ilerleme x where x.kod = o.kod and x.ogrenci_no = o.no for update;
  if p_durak is not null then
    if not exists (select 1 from public.gorev g, jsonb_array_elements(g.veri->'duraklar') d where g.kod = o.kod and d->>'id' = p_durak) then
      return json_build_object('hata', 'durak'); end if;
    e := i.duraklar->p_durak;
    e := case when e is null
      then jsonb_build_object('y', least(3, greatest(1, coalesce(p_yildiz, 1))), 'ilk', coalesce(p_ilk, false), 'son', coalesce(p_ilk, false), 'hata', least(99, greatest(0, coalesce(p_hata, 0))))
      else e || jsonb_build_object('y', greatest((e->>'y')::int, least(3, greatest(1, coalesce(p_yildiz, 1)))), 'son', (e->>'son')::boolean or coalesce(p_ilk, false)) end;
    i.duraklar := i.duraklar || jsonb_build_object(p_durak, e);
  end if;
  select jsonb_array_length(g.veri->'duraklar') into v_adet from public.gorev g where g.kod = o.kod;
  update public.gorev_ilerleme x set duraklar = i.duraklar, son = now(), basladi = coalesce(x.basladi, now()),
      arkadas = case when p_arkadas in ('kiz', 'oglan') then p_arkadas else x.arkadas end,
      bitti = coalesce(x.bitti, case when (select count(*) from jsonb_object_keys(i.duraklar)) >= v_adet then now() end)
   where x.kod = o.kod and x.ogrenci_no = o.no;
  return json_build_object('duraklar', i.duraklar);
end $$;

revoke all on function public._gorev(text), public.gorev_durum(text), public.gorev_getir(text), public.gorev_kaydet(text, text, text, text, int, boolean, int) from public, anon;
grant execute on function public.gorev_durum(text), public.gorev_getir(text), public.gorev_kaydet(text, text, text, text, int, boolean, int) to anon, service_role;

-- Öğretmen paneli: her sınıfın görevi ve o düzeydeki bütün öğrenciler. "eksik": denemede takıldığı duraklar (null: denemeye girmedi)
create or replace function public.ogretmen_gorev(p_token text) returns json
language plpgsql volatile security definer set search_path = public as $$
begin
  if not public._ogretmen(p_token) then return null; end if;
  return (
    with g as (select distinct on (x.sinif) x.* from public.gorev x order by x.sinif, x.aktif desc, x.guncel desc),
         s as (select distinct on (ltrim(x."Öğrenci No", '0')) ltrim(x."Öğrenci No", '0') as no, x."Ad Soyad" as ad, public._sinif(x."Kazanımlar") as sinif
                 from public."Sonuçlar" x order by 1)
    select json_build_object(
      'gorevler', (select coalesce(json_agg(json_build_object('kod', g.kod, 'sinif', g.sinif, 'baslik', g.baslik, 'aktif', g.aktif,
          'duraklar', (select json_agg(json_build_object('id', d->'id', 'ad', d->'ad', 'simge', d->'simge')) from jsonb_array_elements(g.veri->'duraklar') d)) order by g.sinif), '[]'::json) from g),
      'kisiler', (select coalesce(json_agg(json_build_object('no', s.no, 'ad', s.ad, 'sinif', s.sinif,
          'eksik', case when q.y is null then null else (select coalesce(json_agg(d->'id'), '[]'::json) from jsonb_array_elements(g.veri->'duraklar') d
                     where exists (select 1 from jsonb_object_keys(d->'soru') k where q.y ? k)) end,
          'gordu', i.gordu, 'basladi', i.basladi, 'son', i.son, 'bitti', i.bitti, 'duraklar', coalesce(i.duraklar, '{}'))), '[]'::json)
        from s join g on g.sinif::text = substring(s.sinif from '^[0-9]+') and s.sinif !~ '[ZÖ]$'
        left join public.gorev_ogrenci q on q.kod = g.kod and q.ogrenci_no = s.no
        left join public.gorev_ilerleme i on i.kod = g.kod and i.ogrenci_no = s.no
       where s.no not in ('9999', '9000'))));
end $$;
create or replace function public.ogretmen_gorev_aktif(p_token text, p_kod text, p_aktif boolean) returns boolean
language plpgsql volatile security definer set search_path = public as $$
begin
  if not public._ogretmen(p_token) then return null; end if;
  update public.gorev set aktif = p_aktif where kod = p_kod;
  return found;
end $$;
revoke all on function public.ogretmen_gorev(text), public.ogretmen_gorev_aktif(text, text, boolean) from public, anon;
grant execute on function public.ogretmen_gorev(text), public.ogretmen_gorev_aktif(text, text, boolean) to anon, service_role;

-- "Gözünden gör" oturumu öğrenci adına kayıt bırakamaz (gozlem_sema.sql)
drop trigger if exists gozlem_engel on public.gorev_ilerleme;
create trigger gozlem_engel before insert or update or delete on public.gorev_ilerleme for each row execute function public._gozlem_engel();

notify pgrst, 'reload schema';
