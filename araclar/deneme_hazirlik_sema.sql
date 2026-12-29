-- =====================================================================
-- 🎯 Denemeye Hazırlık (29.12.2026, GEÇİCİ): /deneme/ sayfası; yalnız öğrenci girişi yapan, sınıfı tutan öğrenci görür.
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

notify pgrst, 'reload schema';
