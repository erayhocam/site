-- =====================================================================
-- erayhocam.com — giriş takibi: ortak girişle (okul no + veli PIN) giren kişinin hangi görünümde (veli / öğrenci)
-- girdiği ve sitede hangi bölümleri açtığı. Öğretmen sayfasındaki "👨‍👩‍👧 Veli girişleri" ekranı bunu okur.
-- Veli ve öğrenci aynı no + PIN'le girer; "görünüm" kişinin seçtiği tercihtir (telefonu kimin tuttuğunu bilemeyiz).
-- Eski Veli Portalı girişleri (veli_girisleri, 13.10.2026'dan beri; yalnız tarih + cihaz) de ekranda "Veli Portalı girişi" olarak görünür.
-- Kayıt yalnız giriş yapılmışken tutulur; misafir ziyaretleri burada YOK (onlar sayac_sema.sql'deki kişisiz sayaçta).
-- 400 günden eski kayıtlar kendiliğinden silinir. Yeniden çalıştırılabilir.
-- DİKKAT: calisma_sema.sql bütün anon yetkilerini sıfırlar; ondan sonra bu dosya da yeniden çalıştırılmalı.
-- =====================================================================
\set ON_ERROR_STOP on

-- Veli Portalı'nın eski giriş kaydı (canlıda zaten var; deneme veritabanında yoksa aynı biçimde kurulur)
create table if not exists public.veli_girisleri (
  id          bigserial primary key,
  ogrenci_no  text not null,
  zaman       timestamptz not null default now(),
  basarili    boolean not null default true,
  cihaz       text,
  oturum      text
);
create index if not exists veli_girisleri_no_zaman on public.veli_girisleri (ogrenci_no, zaman desc);
alter table public.veli_girisleri enable row level security;

create table if not exists public.oturum_iz (
  id          bigserial primary key,
  ogrenci_no  text not null,
  zaman       timestamptz not null default now(),
  gorunum     text not null check (gorunum in ('veli', 'ogrenci')),
  olay        text not null check (olay in ('giris', 'sayfa', 'gorunum')),   -- giriş yaptı | sayfa açtı | görünüm değiştirdi
  yol         text not null default '',   -- "/calisma/#/ilerleme", "/veli/"
  cihaz       text not null default '',   -- telefon | tablet | bilgisayar
  oturum      text not null default ''    -- oturum anahtarı özetinin başı: aynı cihazdaki aynı girişi gruplar
);
create index if not exists oturum_iz_zaman on public.oturum_iz (zaman desc);
create index if not exists oturum_iz_no_zaman on public.oturum_iz (ogrenci_no, zaman desc);
alter table public.oturum_iz enable row level security;

-- Sayfanın çağırdığı kayıt (oturum.js). Aynı kişi aynı görünümde aynı sayfayı 10 dakika içinde yeniden açarsa tekrar yazılmaz.
create or replace function public.oturum_iz_kaydet(p_token text, p_gorunum text, p_olay text, p_yol text default '', p_cihaz text default '')
returns void language plpgsql volatile security definer set search_path = public as $$
declare
  v_no  text := public._ogrenci(p_token);
  v_g   text := case when p_gorunum = 'veli' then 'veli' else 'ogrenci' end;
  v_o   text := case when p_olay in ('giris', 'gorunum') then p_olay else 'sayfa' end;
  v_yol text := left(coalesce(p_yol, ''), 160);
begin
  if v_no is null then return; end if;
  if (select count(*) from public.oturum_iz where ogrenci_no = v_no and zaman > now() - interval '1 hour') >= 300 then return; end if;
  if v_o = 'sayfa' and exists (select 1 from public.oturum_iz where ogrenci_no = v_no and gorunum = v_g and yol = v_yol
                                  and zaman > now() - interval '10 minutes') then return; end if;
  insert into public.oturum_iz (ogrenci_no, gorunum, olay, yol, cihaz, oturum)
  values (v_no, v_g, v_o, v_yol, left(coalesce(p_cihaz, ''), 12), left(public._ozet(p_token), 12));
  if random() < 0.01 then delete from public.oturum_iz where zaman < now() - interval '400 days'; end if;
end $$;

-- Ortak olay listesi: yeni kayıtlar + eski Veli Portalı girişleri (aynı anda ortak giriş kaydı da varsa eskisi sayılmaz)
create or replace function public._giris_olaylari(p_bas timestamptz, p_gorunum text, p_no text default null)
returns table(no text, zaman timestamptz, gorunum text, olay text, yol text, cihaz text, oturum text)
language sql stable security definer set search_path = public as $$
  select i.ogrenci_no, i.zaman, i.gorunum, i.olay, i.yol, i.cihaz, i.oturum
    from public.oturum_iz i
   where i.zaman >= p_bas and (p_gorunum = 'hepsi' or i.gorunum = p_gorunum) and (p_no is null or i.ogrenci_no = p_no)
  union all
  select g.ogrenci_no, g.zaman, 'veli', 'portal', '/veli/',
         case when g.cihaz in ('iPhone-iPad', 'Android', 'Telefon') then 'telefon' when g.cihaz = 'Bilgisayar' then 'bilgisayar' else coalesce(g.cihaz, '') end,
         coalesce(g.oturum, '')
    from public.veli_girisleri g
   where g.basarili and g.zaman >= p_bas and p_gorunum in ('veli', 'hepsi') and (p_no is null or g.ogrenci_no = p_no)
     and not exists (select 1 from public.oturum_iz i where i.ogrenci_no = g.ogrenci_no and i.olay = 'giris'
                        and i.zaman between g.zaman - interval '3 minutes' and g.zaman + interval '3 minutes');
$$;

-- Öğretmen: son p_gun günde giriş yapanlar (en yeni önce) ve en çok açılan bölümler
create or replace function public.ogretmen_giris_takip(p_token text, p_gun int default 30, p_gorunum text default 'veli')
returns json language plpgsql volatile security definer set search_path = public as $$
declare
  v_bas timestamptz := date_trunc('day', now() at time zone 'Europe/Istanbul') at time zone 'Europe/Istanbul'
                       - make_interval(days => greatest(1, least(coalesce(p_gun, 30), 400)) - 1);
  v_g   text := case when p_gorunum in ('veli', 'ogrenci', 'hepsi') then p_gorunum else 'veli' end;
begin
  if not public._ogretmen(p_token) then return null; end if;
  return (
    with e as (select * from public._giris_olaylari(v_bas, v_g)),
         s as (select distinct on (ltrim(x."Öğrenci No", '0')) ltrim(x."Öğrenci No", '0') as no, x."Ad Soyad" as ad, public._sinif(x."Kazanımlar") as sinif
                 from public."Sonuçlar" x)
    select json_build_object(
      'gorunum', v_g, 'gun', p_gun,
      'bugun', (select count(distinct e.no) from e where e.zaman >= date_trunc('day', now() at time zone 'Europe/Istanbul') at time zone 'Europe/Istanbul'),
      'hafta', (select count(distinct e.no) from e where e.zaman > now() - interval '7 days'),
      'kisiler', (select coalesce(json_agg(k order by k.son desc), '[]'::json) from (
          select e.no, s.ad, s.sinif, max(e.zaman) as son, min(e.zaman) as ilk,
                 count(distinct (e.zaman at time zone 'Europe/Istanbul')::date) as gun,
                 count(*) filter (where e.olay in ('giris', 'portal')) as giris,
                 count(*) as sayfa,
                 mode() within group (order by e.cihaz) as cihaz,
                 array_agg(distinct e.gorunum) as gorunumler,
                 (select json_agg(b) from (select e2.yol, count(*) as n, max(e2.zaman) as son from e e2 where e2.no = e.no
                                            group by e2.yol order by count(*) desc, max(e2.zaman) desc limit 8) b) as bolumler
            from e left join s on s.no = e.no
           group by e.no, s.ad, s.sinif) k),
      'sayfalar', (select coalesce(json_agg(p), '[]'::json) from (
          select e.yol, count(*) as n, count(distinct e.no) as kisi from e group by e.yol order by count(distinct e.no) desc, count(*) desc limit 80) p)
    ));
end $$;

-- Öğretmen: bir öğrencinin numarasıyla yapılan girişler ve açılan sayfalar (iki görünüm de, en yeni önce, en çok 500)
create or replace function public.ogretmen_giris_kisi(p_token text, p_no text)
returns json language plpgsql volatile security definer set search_path = public as $$
declare v_no text := ltrim(trim(coalesce(p_no, '')), '0');
begin
  if not public._ogretmen(p_token) then return null; end if;
  return coalesce((select json_agg(x order by x.zaman desc) from (
    select e.zaman, e.gorunum, e.olay, e.yol, e.cihaz, e.oturum
      from public._giris_olaylari(now() - interval '400 days', 'hepsi', v_no) e
     order by e.zaman desc limit 500) x), '[]'::json);
end $$;

revoke all on function public.oturum_iz_kaydet(text, text, text, text, text) from public;
revoke all on function public._giris_olaylari(timestamptz, text, text) from public, anon;
revoke all on function public.ogretmen_giris_takip(text, int, text) from public;
revoke all on function public.ogretmen_giris_kisi(text, text) from public;
grant execute on function public.oturum_iz_kaydet(text, text, text, text, text) to anon, service_role;
grant execute on function public.ogretmen_giris_takip(text, int, text) to anon, service_role;
grant execute on function public.ogretmen_giris_kisi(text, text) to anon, service_role;
grant execute on function public._giris_olaylari(timestamptz, text, text) to service_role;
grant all on public.oturum_iz to service_role;
grant usage, select on all sequences in schema public to service_role;
notify pgrst, 'reload schema';
