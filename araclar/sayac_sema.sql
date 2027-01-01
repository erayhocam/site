-- =====================================================================
-- erayhocam.com — görünmeyen ziyaretçi sayacı (veli veritabanı). Yeniden çalıştırılabilir.
-- Kişi tanınmaz: IP ve tarayıcı bilgisi SAKLANMAZ; yalnız günlük değişen bir özet (aynı gün aynı cihaz = 1 ziyaretçi).
-- Kaynak: sayfaya dışarıdan gelindiyse nereden (Google, WhatsApp, Instagram…), sitenin içinden geçişler "ic".
-- =====================================================================
\set ON_ERROR_STOP on

create table if not exists public.ziyaret (
  id          bigserial primary key,
  zaman       timestamptz not null default now(),
  yol         text not null,             -- "/calisma/#/t/6-1/oyun"
  kaynak      text not null default '',  -- google | whatsapp | instagram | … | dogrudan | ic | diger:<alan adı>
  cihaz       text not null default '',  -- telefon | tablet | bilgisayar
  ziyaretci   text not null              -- günlük özet (md5), kişiyi tanımlamaz
);
create index if not exists ziyaret_zaman on public.ziyaret (zaman desc);
alter table public.ziyaret enable row level security;

create table if not exists public.sayac_tuz (gun date primary key, tuz text not null);
alter table public.sayac_tuz enable row level security;

create or replace function public.ziyaret_kaydet(p_yol text, p_kaynak text default '', p_cihaz text default '') returns void
language plpgsql volatile security definer set search_path = public as $$
declare
  v_hdr json := nullif(current_setting('request.headers', true), '')::json;
  v_ua  text := left(coalesce(v_hdr->>'user-agent', ''), 300);
  v_tuz text;
  v_id  text;
begin
  if v_ua ~* '(bot|crawl|spider|slurp|preview|headless|lighthouse|facebookexternalhit|whatsapp/)' then return; end if;
  insert into public.sayac_tuz (gun, tuz) values (current_date, encode(gen_random_bytes(16), 'hex')) on conflict (gun) do nothing;
  select tuz into v_tuz from public.sayac_tuz where gun = current_date;
  delete from public.sayac_tuz where gun < current_date - 1;           -- eski tuzlar silinir: geçmiş günlerin özeti geri çözülemez
  v_id := md5(v_tuz || public._istek_ip() || v_ua);
  if (select count(*) from public.ziyaret where ziyaretci = v_id and zaman > now() - interval '1 hour') >= 300 then return; end if;
  insert into public.ziyaret (yol, kaynak, cihaz, ziyaretci)
  values (left(coalesce(p_yol, '/'), 160), left(coalesce(p_kaynak, ''), 60), left(coalesce(p_cihaz, ''), 12), v_id);
end $$;

-- Öğretmen sayfası: son p_gun günün özeti
create or replace function public.ogretmen_ziyaret(p_token text, p_gun int default 30) returns json
language plpgsql volatile security definer set search_path = public as $$
declare v_bas timestamptz := date_trunc('day', now()) - make_interval(days => greatest(1, least(coalesce(p_gun, 30), 365)) - 1);
begin
  if not public._ogretmen(p_token) then return null; end if;
  return json_build_object(
    'toplam', (select json_build_object('ziyaretci', count(distinct ziyaretci), 'goruntuleme', count(*)) from public.ziyaret where zaman >= v_bas),
    'bugun', (select json_build_object('ziyaretci', count(distinct ziyaretci), 'goruntuleme', count(*)) from public.ziyaret where zaman >= date_trunc('day', now())),
    'gunler', (select coalesce(json_agg(x order by x.gun), '[]') from (
        select (zaman at time zone 'Europe/Istanbul')::date as gun, count(distinct ziyaretci) as ziyaretci, count(*) as goruntuleme
          from public.ziyaret where zaman >= v_bas group by 1) x),
    'sayfalar', (select coalesce(json_agg(x), '[]') from (
        select yol, count(*) as goruntuleme, count(distinct ziyaretci) as ziyaretci
          from public.ziyaret where zaman >= v_bas group by yol order by 2 desc limit 60) x),
    'kaynaklar', (select coalesce(json_agg(x), '[]') from (
        select kaynak, count(distinct ziyaretci) as ziyaretci
          from public.ziyaret where zaman >= v_bas and kaynak <> 'ic' group by kaynak order by 2 desc limit 30) x),
    'google', (select coalesce(json_agg(x), '[]') from (                 -- Google'dan gelenlerin ilk açtığı sayfa (01.01.2027)
        select yol, count(distinct ziyaretci) as ziyaretci
          from public.ziyaret where zaman >= v_bas and kaynak = 'google' group by yol order by 2 desc limit 200) x),
    'cihazlar', (select coalesce(json_agg(x), '[]') from (
        select cihaz, count(distinct ziyaretci) as ziyaretci from public.ziyaret where zaman >= v_bas group by cihaz order by 2 desc) x),
    'saatler', (select coalesce(json_agg(x order by x.saat), '[]') from (
        select extract(hour from zaman at time zone 'Europe/Istanbul')::int as saat, count(*) as goruntuleme
          from public.ziyaret where zaman >= v_bas group by 1) x)
  );
end $$;

revoke all on function public.ziyaret_kaydet(text, text, text) from public;
revoke all on function public.ogretmen_ziyaret(text, int) from public;
grant execute on function public.ziyaret_kaydet(text, text, text) to anon, service_role;
grant execute on function public.ogretmen_ziyaret(text, int) to anon, service_role;
grant all on public.ziyaret, public.sayac_tuz to service_role;
grant usage, select on all sequences in schema public to service_role;
notify pgrst, 'reload schema';
