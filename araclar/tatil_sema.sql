-- =====================================================================
-- 🏖️ Yarıyıl tatili planı (19.12.2026): erayhocam.com/tatil/<n>-sinif/ işaretleri + öğretmen sayfası "Yarıyıl tatili" analizi.
--   docker exec -i <veli-db> psql -U postgres -d veli -v ON_ERROR_STOP=1 < tatil_sema.sql
-- Giriş yapmış öğrenci (ya da veli görünümü) bir işi "yaptım" diye işaretler; misafir yalnız kendi cihazında tutar, sunucuya yazmaz.
-- Öğretmen: bütün öğrenciler (Sonuçlar), işaretleri ve tatil süresince (23 Ocak – 7 Şubat 2027) sitedeki alıştırma/video çalışmaları.
-- Yeniden çalıştırılabilir. gozlem_sema.sql'den SONRA (gözlem kipi yazamaz). calisma_sema.sql yeniden çalışırsa bu da çalıştırılmalı.
-- =====================================================================
\set ON_ERROR_STOP on

create table if not exists public.tatil_isaret (
  ogrenci_no  text not null,
  sinif       smallint not null,           -- planın sınıfı (5–8)
  gun         smallint not null,           -- 1–10
  is_         text not null,               -- konu | kelime | kagit | sinav
  gorunum     text not null default 'ogrenci',
  zaman       timestamptz not null default now(),
  primary key (ogrenci_no, sinif, gun, is_)
);
alter table public.tatil_isaret enable row level security;
revoke all on table public.tatil_isaret from public, anon;
grant all on public.tatil_isaret to service_role;

drop trigger if exists gozlem_engel on public.tatil_isaret;
create trigger gozlem_engel before insert or update or delete on public.tatil_isaret for each row execute function public._gozlem_engel();

create or replace function public.tatil_isaretle(p_token text, p_sinif int, p_gun int, p_is text, p_yapildi boolean, p_gorunum text default 'ogrenci')
returns boolean language plpgsql volatile security definer set search_path = public as $$
declare v_no text := public._ogrenci(p_token);
begin
  if v_no is null or p_sinif not between 5 and 8 or p_gun not between 1 and 10 or coalesce(p_is, '') !~ '^(konu|kelime|kagit|sinav)$' then return false; end if;
  if coalesce(p_yapildi, false) then
    if (select count(*) from public.tatil_isaret where ogrenci_no = v_no) >= 200 then return false; end if;
    insert into public.tatil_isaret (ogrenci_no, sinif, gun, is_, gorunum)
    values (v_no, p_sinif, p_gun, p_is, case when p_gorunum = 'veli' then 'veli' else 'ogrenci' end)
    on conflict (ogrenci_no, sinif, gun, is_) do nothing;
  else
    delete from public.tatil_isaret where ogrenci_no = v_no and sinif = p_sinif and gun = p_gun and is_ = p_is;
  end if;
  return true;
end $$;

create or replace function public.tatil_benim(p_token text) returns json
language plpgsql volatile security definer set search_path = public as $$
declare v_no text := public._ogrenci(p_token);
begin
  if v_no is null then return null; end if;
  return coalesce((select json_agg(json_build_object('sinif', sinif, 'gun', gun, 'is', is_) order by sinif, gun)
                     from public.tatil_isaret where ogrenci_no = v_no), '[]'::json);
end $$;

create or replace function public.ogretmen_tatil(p_token text) returns json
language plpgsql volatile security definer set search_path = public as $$
declare
  v_bas timestamptz := '2027-01-23 00:00 Europe/Istanbul';   -- tatil (hafta sonlarıyla) başı
  v_son timestamptz := '2027-02-08 00:00 Europe/Istanbul';   -- 2. dönem başı
begin
  if not public._ogretmen(p_token) then return null; end if;
  return json_build_object(
    'simdi', now(), 'bas', v_bas, 'son', v_son,
    'ogrenciler', (select coalesce(json_agg(x order by x.sinif, x.ad), '[]'::json) from (
      with s as (select distinct on (ltrim(o."Öğrenci No", '0')) ltrim(o."Öğrenci No", '0') as no, o."Ad Soyad" as ad, public._sinif(o."Kazanımlar") as sinif
                   from public."Sonuçlar" o where coalesce(o."Öğrenci No", '') <> '')
      select s.no, s.ad, s.sinif, t.isaret, t.ilk, t.son_isaret, c.kayit as cal_kayit, c.gun as cal_gun, v.video, v.video_sn
        from s
        left join lateral (
          select json_agg(json_build_object('sinif', i.sinif, 'gun', i.gun, 'is', i.is_, 'zaman', i.zaman, 'gorunum', i.gorunum) order by i.zaman) as isaret,
                 min(i.zaman) as ilk, max(i.zaman) as son_isaret
            from public.tatil_isaret i where i.ogrenci_no = s.no) t on true
        left join lateral (
          select count(*) filter (where k.etkinlik <> 'pdf') as kayit, count(distinct (k.zaman at time zone 'Europe/Istanbul')::date) as gun
            from public.calisma_kayit k where k.ogrenci_no = s.no and k.zaman >= v_bas and k.zaman < v_son) c on true
        left join lateral (
          select count(*) as video, sum(z.izlenen_sn) as video_sn
            from public.video_izleme z where z.ogrenci_no = s.no and z.son >= v_bas and z.ilk < v_son) v on true
    ) x));
end $$;

revoke all on function public.tatil_isaretle(text, int, int, text, boolean, text) from public;
revoke all on function public.tatil_benim(text) from public;
revoke all on function public.ogretmen_tatil(text) from public;
grant execute on function public.tatil_isaretle(text, int, int, text, boolean, text) to anon, service_role;
grant execute on function public.tatil_benim(text) to anon, service_role;
grant execute on function public.ogretmen_tatil(text) to anon, service_role;
notify pgrst, 'reload schema';
