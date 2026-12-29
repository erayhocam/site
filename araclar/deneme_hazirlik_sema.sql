-- =====================================================================
-- 🎯 Denemeye Hazırlık (29.12.2026, GEÇİCİ): /deneme/ sayfası; öğrenci girişiyle sınıfı tutan öğrenci, girişsiz ise adını yazan misafir görür.
--   docker exec -i <veli-db> psql -U postgres -d veli -v ON_ERROR_STOP=1 < deneme_hazirlik_sema.sql
-- Sorular, cevaplar, çözümler ve kelime listesi YALNIZ veritabanında (herkese açık depoya yazılmaz):
--   Erayhocam/araclar/deneme_hazirlik_yukle.py yükler. Cevap ve çözüm, öğrenci teslim etmeden tarayıcıya gitmez.
-- Kaldırmak: update public.deneme_hazirlik set aktif = false;   (öğrenci cevapları durur, kart ve sayfa kapanır)
-- =====================================================================
\set ON_ERROR_STOP on

create table if not exists public.deneme_hazirlik (
  kod       text primary key,
  sinif     smallint not null,
  baslik    text not null,
  sorular   jsonb not null,          -- [{sira, konu, html, dogru, cozum}]
  kelimeler jsonb not null,          -- [{en, tr, kelime: [[en, tr], …]}]
  pdf       text not null,           -- kelime listesi PDF'i (base64)
  aktif     boolean not null default true,
  guncel    timestamptz not null default now()
);
create table if not exists public.deneme_hazirlik_cevap (
  kod        text not null references public.deneme_hazirlik(kod),
  ogrenci_no text not null,
  cevaplar   jsonb not null,         -- {"1": "A", …}; boş soru yazılmaz
  dogru      smallint not null,
  yanlis     smallint not null,
  bos        smallint not null,
  bitti      timestamptz not null default now(),
  primary key (kod, ogrenci_no)
);
alter table public.deneme_hazirlik enable row level security;
alter table public.deneme_hazirlik_cevap enable row level security;
revoke all on table public.deneme_hazirlik, public.deneme_hazirlik_cevap from public, anon;
grant all on public.deneme_hazirlik, public.deneme_hazirlik_cevap to service_role;

-- Oturumdaki öğrencinin açık testi (sınıfı tutmalı; öğretmenin kendi hesabı 9000 hangi düzeyde olursa olsun görür)
create or replace function public._deneme_hazirlik(p_token text, out no text, out kod text)
language plpgsql volatile security definer set search_path = public as $$
declare v_sinif int;
begin
  no := public._ogrenci(p_token);
  if no is null then return; end if;
  select nullif(substring(public._sinif(s."Kazanımlar") from '^[0-9]+'), '')::int into v_sinif
    from public."Sonuçlar" s where ltrim(s."Öğrenci No", '0') = no limit 1;
  select d.kod into kod from public.deneme_hazirlik d
   where d.aktif and (d.sinif = v_sinif or no = '9000') order by d.guncel desc limit 1;
end $$;

-- Ana sayfa kartı ve /deneme/ girişi: oturum geçersizse null, açık test yoksa {hata: 'yok'}
create or replace function public.deneme_hazirlik_durum(p_token text) returns json
language plpgsql volatile security definer set search_path = public as $$
declare o record;
begin
  select * into o from public._deneme_hazirlik(p_token);
  if o.no is null then return null; end if;
  if o.kod is null then return json_build_object('hata', 'yok'); end if;
  return (select json_build_object('kod', d.kod, 'baslik', d.baslik, 'soru', jsonb_array_length(d.sorular),
      'kelime', (select sum(jsonb_array_length(b->'kelime')) from jsonb_array_elements(d.kelimeler) b),
      'sonuc', (select json_build_object('dogru', c.dogru, 'yanlis', c.yanlis, 'bos', c.bos)
                  from public.deneme_hazirlik_cevap c where c.kod = d.kod and c.ogrenci_no = o.no))
    from public.deneme_hazirlik d where d.kod = o.kod);
end $$;

-- Test: teslim edilmediyse yalnız sorular; edildiyse işaretler, doğru cevaplar ve çözümler de
create or replace function public.deneme_hazirlik_test(p_token text) returns json
language plpgsql volatile security definer set search_path = public as $$
declare o record; c public.deneme_hazirlik_cevap; v_bitti boolean;
begin
  select * into o from public._deneme_hazirlik(p_token);
  if o.no is null then return null; end if;
  if o.kod is null then return json_build_object('hata', 'yok'); end if;
  select * into c from public.deneme_hazirlik_cevap x where x.kod = o.kod and x.ogrenci_no = o.no;
  v_bitti := found;
  return (select json_build_object('kod', d.kod, 'baslik', d.baslik, 'bitti', v_bitti, 'dogru', c.dogru, 'yanlis', c.yanlis, 'bos', c.bos,
      'sorular', (select json_agg(case when v_bitti
          then json_build_object('sira', q->'sira', 'konu', q->'konu', 'html', q->'html', 'isaret', c.cevaplar->>(q->>'sira'), 'cevap', q->'dogru', 'cozum', q->'cozum')
          else json_build_object('sira', q->'sira', 'konu', q->'konu', 'html', q->'html') end order by (q->>'sira')::int)
        from jsonb_array_elements(d.sorular) q))
    from public.deneme_hazirlik d where d.kod = o.kod);
end $$;

-- Teslim: ilk teslim geçerli; ikinci kez gelirse kayıt değişmez, var olan sonuç döner
create or replace function public.deneme_hazirlik_bitir(p_token text, p_cevaplar jsonb) returns json
language plpgsql volatile security definer set search_path = public as $$
declare o record;
begin
  select * into o from public._deneme_hazirlik(p_token);
  if o.no is null then return null; end if;
  if o.kod is null then return json_build_object('hata', 'yok'); end if;
  insert into public.deneme_hazirlik_cevap (kod, ogrenci_no, cevaplar, dogru, yanlis, bos)
  select o.kod, o.no, coalesce(jsonb_object_agg(x.sira, x.harf) filter (where x.harf is not null), '{}'),
         count(*) filter (where x.harf = x.dogru), count(*) filter (where x.harf <> x.dogru), count(*) filter (where x.harf is null)
    from (select q->>'sira' as sira, q->>'dogru' as dogru, substring(p_cevaplar->>(q->>'sira') from '^[ABCD]$') as harf
            from public.deneme_hazirlik d, jsonb_array_elements(d.sorular) q where d.kod = o.kod) x
  on conflict do nothing;
  return public.deneme_hazirlik_test(p_token);
end $$;

create or replace function public.deneme_hazirlik_kelime(p_token text) returns json
language plpgsql volatile security definer set search_path = public as $$
declare o record;
begin
  select * into o from public._deneme_hazirlik(p_token);
  if o.no is null then return null; end if;
  if o.kod is null then return json_build_object('hata', 'yok'); end if;
  return (select json_build_object('baslik', d.baslik, 'kelimeler', d.kelimeler, 'pdf', d.pdf) from public.deneme_hazirlik d where d.kod = o.kod);
end $$;

revoke all on function public._deneme_hazirlik(text), public.deneme_hazirlik_durum(text), public.deneme_hazirlik_test(text),
  public.deneme_hazirlik_bitir(text, jsonb), public.deneme_hazirlik_kelime(text) from public, anon;
grant execute on function public.deneme_hazirlik_durum(text), public.deneme_hazirlik_test(text),
  public.deneme_hazirlik_bitir(text, jsonb), public.deneme_hazirlik_kelime(text) to anon, service_role;

-- >>> OGRETMEN
-- 🙋 Misafir (29.12.2026): giriş yapmadan, ad yazarak. Kimlik cihazda rastgele üretilir (24 hex); ad sunucuda da zorunlu. IP saklanmaz.
create table if not exists public.deneme_hazirlik_misafir (
  kod      text not null references public.deneme_hazirlik(kod),
  kimlik   text not null,
  ad       text not null,
  ilk      timestamptz not null default now(),
  son      timestamptz not null default now(),
  test     boolean not null default false,     -- testi açtı
  kelime   boolean not null default false,     -- kelime listesini açtı
  cevaplar jsonb,
  dogru    smallint, yanlis smallint, bos smallint,
  bitti    timestamptz,
  primary key (kod, kimlik)
);
alter table public.deneme_hazirlik_misafir enable row level security;
revoke all on table public.deneme_hazirlik_misafir from public, anon;
grant all on public.deneme_hazirlik_misafir to service_role;

-- Misafir girişi KAPALI (kullanıcı, 29.12.2026: "misafiri es geç"). Açmak: update public.deneme_hazirlik set misafir = true;
alter table public.deneme_hazirlik add column if not exists misafir boolean not null default false;

-- p_is: durum | test | bitir | kelime. Ad yoksa {hata: 'ad'} (durum yalnız sayıları döner); açık test yoksa {hata: 'yok'}
create or replace function public.deneme_misafir(p_kimlik text, p_ad text, p_is text, p_cevaplar jsonb default null) returns json
language plpgsql volatile security definer set search_path = public as $$
declare
  d public.deneme_hazirlik; m public.deneme_hazirlik_misafir;
  v_k  text := lower(coalesce(p_kimlik, ''));
  v_ad text := left(regexp_replace(trim(coalesce(p_ad, '')), '\s+', ' ', 'g'), 40);
  v_adli boolean;
begin
  select * into d from public.deneme_hazirlik x where x.aktif and x.misafir order by x.guncel desc limit 1;
  if d.kod is null then return json_build_object('hata', 'yok'); end if;
  v_adli := v_k ~ '^[0-9a-f]{24}$' and length(regexp_replace(v_ad, '[^[:alpha:]]', '', 'g')) >= 2;
  if p_is = 'durum' then
    select * into m from public.deneme_hazirlik_misafir x where x.kod = d.kod and x.kimlik = v_k;
    return json_build_object('kod', d.kod, 'baslik', d.baslik, 'soru', jsonb_array_length(d.sorular),
      'kelime', (select sum(jsonb_array_length(b->'kelime')) from jsonb_array_elements(d.kelimeler) b),
      'sonuc', case when m.bitti is not null then json_build_object('dogru', m.dogru, 'yanlis', m.yanlis, 'bos', m.bos) end);
  end if;
  if not v_adli then return json_build_object('hata', 'ad'); end if;
  if p_is not in ('test', 'bitir', 'kelime') then return json_build_object('hata', 'yok'); end if;
  if not exists (select 1 from public.deneme_hazirlik_misafir x where x.kod = d.kod and x.kimlik = v_k)
     and (select count(*) from public.deneme_hazirlik_misafir x where x.ilk > now() - interval '1 hour') >= 1000 then return json_build_object('hata', 'yogun'); end if;
  insert into public.deneme_hazirlik_misafir as x (kod, kimlik, ad, test, kelime) values (d.kod, v_k, v_ad, p_is <> 'kelime', p_is = 'kelime')
  on conflict (kod, kimlik) do update set ad = excluded.ad, son = now(), test = x.test or excluded.test, kelime = x.kelime or excluded.kelime;
  if p_is = 'kelime' then return json_build_object('baslik', d.baslik, 'kelimeler', d.kelimeler, 'pdf', d.pdf); end if;
  if p_is = 'bitir' then   -- ilk teslim geçerli
    update public.deneme_hazirlik_misafir x set cevaplar = h.c, dogru = h.d, yanlis = h.y, bos = h.b, bitti = now()
      from (select coalesce(jsonb_object_agg(q.sira, q.harf) filter (where q.harf is not null), '{}') as c, count(*) filter (where q.harf = q.dogru) as d,
                   count(*) filter (where q.harf <> q.dogru) as y, count(*) filter (where q.harf is null) as b
              from (select e->>'sira' as sira, e->>'dogru' as dogru, substring(p_cevaplar->>(e->>'sira') from '^[ABCD]$') as harf from jsonb_array_elements(d.sorular) e) q) h
     where x.kod = d.kod and x.kimlik = v_k and x.bitti is null;
  end if;
  select * into m from public.deneme_hazirlik_misafir x where x.kod = d.kod and x.kimlik = v_k;
  return json_build_object('kod', d.kod, 'baslik', d.baslik, 'bitti', m.bitti is not null, 'dogru', m.dogru, 'yanlis', m.yanlis, 'bos', m.bos,
    'sorular', (select json_agg(case when m.bitti is not null
        then json_build_object('sira', q->'sira', 'konu', q->'konu', 'html', q->'html', 'isaret', m.cevaplar->>(q->>'sira'), 'cevap', q->'dogru', 'cozum', q->'cozum')
        else json_build_object('sira', q->'sira', 'konu', q->'konu', 'html', q->'html') end order by (q->>'sira')::int) from jsonb_array_elements(d.sorular) q));
end $$;
revoke all on function public.deneme_misafir(text, text, text, jsonb) from public, anon;
grant execute on function public.deneme_misafir(text, text, text, jsonb) to anon, service_role;

-- Öğretmen paneli (🎯 Denemeye Hazırlık): o sınıfın bütün öğrencileri + giren başka kişi; sayfaya giriş (oturum_iz, yalnız öğrenci görünümü) ve sonuç
create or replace function public.ogretmen_deneme(p_token text) returns json
language plpgsql volatile security definer set search_path = public as $$
declare d public.deneme_hazirlik;
begin
  if not public._ogretmen(p_token) then return null; end if;
  select * into d from public.deneme_hazirlik x order by x.aktif desc, x.guncel desc limit 1;
  if d.kod is null then return json_build_object('hata', 'yok'); end if;
  return (
    with s as (select distinct on (ltrim(x."Öğrenci No", '0')) ltrim(x."Öğrenci No", '0') as no, x."Ad Soyad" as ad, public._sinif(x."Kazanımlar") as sinif
                 from public."Sonuçlar" x order by 1),
         g as (select ltrim(i.ogrenci_no, '0') as no, min(i.zaman) as ilk, max(i.zaman) as son, sum(coalesce(i.sure_sn, 0)) as sure_sn,
                      bool_or(i.yol like '/deneme/#/test%') as test, bool_or(i.yol like '/deneme/#/kelime%') as kelime
                 from public.oturum_iz i where i.yol like '/deneme/%' and i.gorunum = 'ogrenci' and i.zaman >= d.guncel - interval '1 day' group by 1),
         c as (select ltrim(x.ogrenci_no, '0') as no, x.cevaplar, x.dogru, x.yanlis, x.bos, x.bitti from public.deneme_hazirlik_cevap x where x.kod = d.kod),
         kim as (select no from s where substring(sinif from '^[0-9]+') = d.sinif::text union select no from g union select no from c)
    select json_build_object('kod', d.kod, 'baslik', d.baslik, 'sinif', d.sinif, 'aktif', d.aktif,
      'misafirler', (select coalesce(json_agg(json_build_object('no', 'm' || left(x.kimlik, 8), 'ad', x.ad, 'ilk', x.ilk, 'son', x.son, 'test', x.test, 'kelime', x.kelime,
                       'cevaplar', x.cevaplar, 'dogru', x.dogru, 'yanlis', x.yanlis, 'bos', x.bos, 'bitti', x.bitti)), '[]'::json) from public.deneme_hazirlik_misafir x where x.kod = d.kod),
      'sorular', (select json_agg(json_build_object('sira', q->'sira', 'konu', q->'konu', 'dogru', q->'dogru') order by (q->>'sira')::int) from jsonb_array_elements(d.sorular) q),
      'kisiler', (select coalesce(json_agg(json_build_object('no', kim.no, 'ad', s.ad, 'sinif', s.sinif, 'ilk', g.ilk, 'son', g.son, 'sure_sn', coalesce(g.sure_sn, 0),
                     'test', coalesce(g.test, false), 'kelime', coalesce(g.kelime, false), 'cevaplar', c.cevaplar, 'dogru', c.dogru, 'yanlis', c.yanlis, 'bos', c.bos, 'bitti', c.bitti)), '[]'::json)
                    from kim left join s on s.no = kim.no left join g on g.no = kim.no left join c on c.no = kim.no where kim.no <> '9999')));
end $$;
revoke all on function public.ogretmen_deneme(text) from public, anon;
grant execute on function public.ogretmen_deneme(text) to anon, service_role;

-- "Gözünden gör" oturumu öğrenci adına teslim kaydı bırakamaz (gozlem_sema.sql)
drop trigger if exists gozlem_engel on public.deneme_hazirlik_cevap;
create trigger gozlem_engel before insert or update or delete on public.deneme_hazirlik_cevap for each row execute function public._gozlem_engel();

notify pgrst, 'reload schema';
