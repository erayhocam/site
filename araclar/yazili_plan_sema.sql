-- =====================================================================
-- 🗓️ Yazılıya gün gün plan (23.12.2026): erayhocam.com/yazili/plan/<n>-sinif/ (araclar/yazili_plani.py) + öğretmen sayfası "Yazılı planı".
--   docker exec -i <veli-db> psql -U postgres -d veli -v ON_ERROR_STOP=1 < yazili_plan_sema.sql
-- Kelime günü: o kelime grubunda bir alıştırma bitince (calisma_kayit), sınav günü: hazırlık sınavı bitince (hazirlik_sonuc) kendiliğinden tamam sayılır.
-- Dil bilgisi günü ve kâğıt üzerinde yapılanlar: öğrencinin kendi ✓ işareti (yazili_plan_isaret).
-- Yeniden çalıştırılabilir. gozlem_sema.sql ve hazirlik_sema.sql'den SONRA. calisma_sema.sql yeniden çalışırsa bu da çalıştırılmalı.
-- =====================================================================
\set ON_ERROR_STOP on

create table if not exists public.yazili_plan_isaret (
  ogrenci_no  text not null,
  plan        text not null,               -- 2027-1-2 (yıl, dönem, yazılı)
  sinif       smallint not null,           -- planın sınıfı (5–8)
  gun         smallint not null,           -- 1'den başlar
  gorunum     text not null default 'ogrenci',
  zaman       timestamptz not null default now(),
  primary key (ogrenci_no, plan, sinif, gun)
);
alter table public.yazili_plan_isaret enable row level security;
revoke all on table public.yazili_plan_isaret from public, anon;
grant all on public.yazili_plan_isaret to service_role;

drop trigger if exists gozlem_engel on public.yazili_plan_isaret;
create trigger gozlem_engel before insert or update or delete on public.yazili_plan_isaret for each row execute function public._gozlem_engel();

create or replace function public.yazili_plan_isaretle(p_token text, p_plan text, p_sinif int, p_gun int, p_yapildi boolean, p_gorunum text default 'ogrenci')
returns boolean language plpgsql volatile security definer set search_path = public as $$
declare v_no text := public._ogrenci(p_token);
begin
  if v_no is null or coalesce(p_plan, '') !~ '^20[0-9]{2}-[12]-[12]$' or p_sinif is null or p_sinif not between 5 and 8 or p_gun is null or p_gun not between 1 and 40 then return false; end if;
  if coalesce(p_yapildi, false) then
    if (select count(*) from public.yazili_plan_isaret where ogrenci_no = v_no) >= 400 then return false; end if;
    insert into public.yazili_plan_isaret (ogrenci_no, plan, sinif, gun, gorunum)
    values (v_no, p_plan, p_sinif, p_gun, case when p_gorunum = 'veli' then 'veli' else 'ogrenci' end)
    on conflict (ogrenci_no, plan, sinif, gun) do nothing;
  else
    delete from public.yazili_plan_isaret where ogrenci_no = v_no and plan = p_plan and sinif = p_sinif and gun = p_gun;
  end if;
  return true;
end $$;

-- Bir öğrencinin plan verisi: kendi işaretleri + p_bas'tan beri çalıştığı kelime grupları ('6-1/k0') + bitirdiği hazırlık sınavları ('6-y2s1')
create or replace function public._yazili_plan(p_no text, p_plan text, p_bas date) returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'isaret', coalesce((select json_agg(json_build_object('sinif', i.sinif, 'gun', i.gun, 'zaman', i.zaman, 'gorunum', i.gorunum) order by i.gun)
                          from public.yazili_plan_isaret i where i.ogrenci_no = p_no and i.plan = p_plan), '[]'::json),
    'is', coalesce((select json_object_agg(x.oge, x.zaman) from (
        select k.tema || '/' || k.oge as oge, min(k.zaman) as zaman from public.calisma_kayit k
         where k.ogrenci_no = p_no and k.zaman >= (p_bas::timestamp at time zone 'Europe/Istanbul') and k.oge ~ '^k[0-9]+$'
           and k.etkinlik in ('kart', 'en-tr', 'tr-en', 'yaz', 'dinle', 'beyin') group by 1
        union all
        select h.kod, min(h.bitti) from public.hazirlik_sonuc h where h.ogrenci_no = p_no and h.bitti is not null group by 1) x), '{}'::json))
$$;

create or replace function public.yazili_plan_benim(p_token text, p_plan text, p_bas date) returns json
language plpgsql volatile security definer set search_path = public as $$
declare v_no text := public._ogrenci(p_token);
begin
  if v_no is null then return null; end if;
  return public._yazili_plan(v_no, p_plan, p_bas);
end $$;

create or replace function public.ogretmen_yazili_plan(p_token text, p_plan text, p_bas date) returns json
language plpgsql volatile security definer set search_path = public as $$
begin
  if not public._ogretmen(p_token) then return null; end if;
  return (with s as (select distinct on (ltrim(o."Öğrenci No", '0')) ltrim(o."Öğrenci No", '0') as no, o."Ad Soyad" as ad, public._sinif(o."Kazanımlar") as sinif
                       from public."Sonuçlar" o where coalesce(o."Öğrenci No", '') <> '' order by 1)
          select coalesce(json_agg(json_build_object('no', s.no, 'ad', s.ad, 'sinif', s.sinif, 'v', public._yazili_plan(s.no, p_plan, p_bas)) order by s.sinif, s.ad), '[]'::json) from s);
end $$;

revoke all on function public._yazili_plan(text, text, date) from public, anon;
revoke all on function public.yazili_plan_isaretle(text, text, int, int, boolean, text), public.yazili_plan_benim(text, text, date), public.ogretmen_yazili_plan(text, text, date) from public;
grant execute on function public.yazili_plan_isaretle(text, text, int, int, boolean, text), public.yazili_plan_benim(text, text, date), public.ogretmen_yazili_plan(text, text, date) to anon, service_role;
notify pgrst, 'reload schema';
