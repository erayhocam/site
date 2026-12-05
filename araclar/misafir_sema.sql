-- =====================================================================
-- erayhocam.com — misafir çalışmaları: giriş yapmadan (Misafir) Alıştırmalar'da çalışanların kaydı.
-- Misafir isterse bir ad yazar (bu tarayıcıda saklanır, okul no / PIN istenmez); cihaz başına rastgele bir kimlik tutulur.
-- Kaydedilen: kimlik, yazdığı ad, tema, etkinlik, öğe, doğru/yanlış/toplam, süre, cihaz türü. IP SAKLANMAZ.
-- Öğretmen sayfası "Alıştırma takibi › Misafirler" bunu okur. 400 günden eski kayıtlar kendiliğinden silinir.
-- Yeniden çalıştırılabilir. DİKKAT: calisma_sema.sql bütün anon yetkilerini sıfırlar; ondan sonra bu dosya da yeniden çalıştırılmalı.
-- =====================================================================
\set ON_ERROR_STOP on

create table if not exists public.misafir_kayit (
  id          bigserial primary key,
  kimlik      text not null,          -- tarayıcıdaki rastgele kimlik (24 hex)
  ad          text not null default '',
  zaman       timestamptz not null default now(),
  tema        text not null,          -- "6-2"
  etkinlik    text not null,          -- kart | en-tr | tr-en | dinle | yaz | kagit | pdf | oyun
  oge         text not null,
  dogru       integer not null default 0,
  yanlis      integer not null default 0,
  toplam      integer not null default 0,
  sure_sn     integer,
  cihaz       text not null default ''
);
create index if not exists misafir_kayit_zaman on public.misafir_kayit (zaman desc);
create index if not exists misafir_kayit_kimlik on public.misafir_kayit (kimlik, zaman desc);
alter table public.misafir_kayit enable row level security;

create or replace function public.misafir_kaydet(p_kimlik text, p_ad text, p_tema text, p_etkinlik text, p_oge text,
  p_dogru int default 0, p_yanlis int default 0, p_toplam int default 0, p_sure int default 0, p_cihaz text default '')
returns void language plpgsql volatile security definer set search_path = public as $$
declare
  v_hdr json := nullif(current_setting('request.headers', true), '')::json;
  v_ua  text := coalesce(v_hdr->>'user-agent', '');
  v_k   text := lower(coalesce(p_kimlik, ''));
  v_ad  text := left(regexp_replace(trim(coalesce(p_ad, '')), '\s+', ' ', 'g'), 30);
begin
  if v_ua ~* '(bot|crawl|spider|slurp|preview|headless|lighthouse)' then return; end if;
  if v_k !~ '^[0-9a-f]{24}$' or coalesce(p_tema, '') !~ '^[5-8]-[0-9]{1,2}$'
     or p_etkinlik not in ('kart', 'en-tr', 'tr-en', 'dinle', 'yaz', 'kagit', 'pdf', 'oyun') then return; end if;
  if (select count(*) from public.misafir_kayit where kimlik = v_k and zaman > now() - interval '1 hour') >= 200 then return; end if;
  if (select count(*) from public.misafir_kayit where zaman > now() - interval '1 hour') >= 3000 then return; end if;
  -- aynı oyun 5 dakika içinde yeniden açılırsa bir kez sayılır
  if p_etkinlik = 'oyun' and exists (select 1 from public.misafir_kayit where kimlik = v_k and etkinlik = 'oyun' and tema = p_tema
                                        and oge = left(coalesce(p_oge, ''), 40) and zaman > now() - interval '5 minutes') then return; end if;
  insert into public.misafir_kayit (kimlik, ad, tema, etkinlik, oge, dogru, yanlis, toplam, sure_sn, cihaz)
  values (v_k, v_ad, p_tema, p_etkinlik, left(coalesce(p_oge, ''), 40),
          greatest(0, least(coalesce(p_dogru, 0), 500)), greatest(0, least(coalesce(p_yanlis, 0), 500)), greatest(0, least(coalesce(p_toplam, 0), 500)),
          greatest(0, least(coalesce(p_sure, 0), 86400)), left(coalesce(p_cihaz, ''), 12));
  if random() < 0.01 then delete from public.misafir_kayit where zaman < now() - interval '400 days'; end if;
end $$;

-- Öğretmen: son p_gun günde çalışan misafirler (en yeni önce), temalar ve günler
create or replace function public.ogretmen_misafir(p_token text, p_gun int default 30)
returns json language plpgsql volatile security definer set search_path = public as $$
declare v_bas timestamptz := date_trunc('day', now() at time zone 'Europe/Istanbul') at time zone 'Europe/Istanbul'
                             - make_interval(days => greatest(1, least(coalesce(p_gun, 30), 400)) - 1);
begin
  if not public._ogretmen(p_token) then return null; end if;
  return (
    with m as (select * from public.misafir_kayit where zaman >= v_bas)
    select json_build_object(
      'gun', p_gun,
      'kisiler', (select coalesce(json_agg(k order by k.son desc), '[]'::json) from (
          select m.kimlik, max(m.zaman) as son, min(m.zaman) as ilk,
                 (select x.ad from public.misafir_kayit x where x.kimlik = m.kimlik and x.ad <> '' order by x.zaman desc limit 1) as ad,
                 (select array_agg(distinct x.ad) from public.misafir_kayit x where x.kimlik = m.kimlik and x.ad <> '') as adlar,
                 count(distinct (m.zaman at time zone 'Europe/Istanbul')::date) as gun,
                 count(*) filter (where m.etkinlik not in ('oyun', 'pdf')) as kayit,
                 count(*) filter (where m.etkinlik = 'oyun') as oyun,
                 count(*) filter (where m.etkinlik = 'pdf') as pdf,
                 round(avg(case when m.toplam > 0 then 100.0 * m.dogru / m.toplam end)) as ort,
                 array_agg(distinct left(m.tema, 1)) as siniflar,
                 (select json_agg(t) from (select x.tema, count(*) as n from m x where x.kimlik = m.kimlik group by x.tema order by count(*) desc limit 6) t) as temalar,
                 mode() within group (order by m.cihaz) as cihaz
            from m group by m.kimlik) k),
      'temalar', (select coalesce(json_agg(t), '[]'::json) from (
          select tema, count(*) as n, count(distinct kimlik) as kisi from m group by tema order by count(distinct kimlik) desc, count(*) desc limit 40) t),
      'etkinlikler', (select coalesce(json_agg(t), '[]'::json) from (
          select etkinlik, count(*) as n, count(distinct kimlik) as kisi from m group by etkinlik order by count(*) desc) t)
    ));
end $$;

-- Öğretmen: bir misafirin kayıtları (en yeni önce, en çok 300)
create or replace function public.ogretmen_misafir_kisi(p_token text, p_kimlik text)
returns json language plpgsql volatile security definer set search_path = public as $$
begin
  if not public._ogretmen(p_token) then return null; end if;
  return coalesce((select json_agg(x) from (
    select zaman, ad, tema, etkinlik, oge, dogru, yanlis, toplam, sure_sn, cihaz
      from public.misafir_kayit where kimlik = lower(coalesce(p_kimlik, ''))
     order by zaman desc limit 300) x), '[]'::json);
end $$;

revoke all on function public.misafir_kaydet(text, text, text, text, text, int, int, int, int, text) from public;
revoke all on function public.ogretmen_misafir(text, int) from public;
revoke all on function public.ogretmen_misafir_kisi(text, text) from public;
grant execute on function public.misafir_kaydet(text, text, text, text, text, int, int, int, int, text) to anon, service_role;
grant execute on function public.ogretmen_misafir(text, int) to anon, service_role;
grant execute on function public.ogretmen_misafir_kisi(text, text) to anon, service_role;
grant all on public.misafir_kayit to service_role;
grant usage, select on all sequences in schema public to service_role;
notify pgrst, 'reload schema';
