-- =====================================================================
-- erayhocam.com/calisma — öğrenci girişi, çalışma kayıtları, öğretmen sayfası
-- Veli portalıyla aynı veritabanı ("veli"). Yeniden çalıştırılabilir.
-- Öğrenci: okul no + veli PIN (Sonuçlar tablosu) → oturum anahtarı. Misafirler sunucuya hiç yazmaz.
-- Öğretmen: şifre (bcrypt) → 12 saatlik oturum. Bütün erişim fonksiyonlarla; tablolar herkese kapalı.
-- =====================================================================
\set ON_ERROR_STOP on
create extension if not exists pgcrypto;

create table if not exists public.ogrenci_oturum (
  token_ozet  text primary key,
  ogrenci_no  text not null,
  olusturma   timestamptz not null default now(),
  son         timestamptz not null default now()
);
create index if not exists ogrenci_oturum_son on public.ogrenci_oturum (son);

create table if not exists public.calisma_kayit (
  id          bigserial primary key,
  ogrenci_no  text not null,
  zaman       timestamptz not null default now(),
  tema        text not null,          -- "6-2"
  etkinlik    text not null,          -- kart | en-tr | tr-en | dinle | yaz | kagit
  oge         text not null,          -- kategori no ("k3") ya da kâğıt kimliği ("ws1")
  dogru       integer not null default 0,
  yanlis      integer not null default 0,
  toplam      integer not null default 0,
  sure_sn     integer,
  ayrinti     jsonb                    -- ör. {"yanlis": ["headmaster", …]}
);
create index if not exists calisma_kayit_no_zaman on public.calisma_kayit (ogrenci_no, zaman desc);
create index if not exists calisma_kayit_zaman on public.calisma_kayit (zaman desc);

create table if not exists public.ogretmen_ayar (
  id          int primary key default 1 check (id = 1),
  sifre_ozet  text not null
);
create table if not exists public.ogretmen_oturum (
  token_ozet  text primary key,
  olusturma   timestamptz not null default now(),
  son         timestamptz not null default now()
);

alter table public.ogrenci_oturum enable row level security;
alter table public.calisma_kayit enable row level security;
alter table public.ogretmen_ayar enable row level security;
alter table public.ogretmen_oturum enable row level security;

-- ---------- yardımcılar ----------
create or replace function public._istek_ip() returns text language sql stable as $$
  select left(trim(coalesce(
    nullif(current_setting('request.headers', true), '')::json->>'x-real-ip',
    split_part(nullif(current_setting('request.headers', true), '')::json->>'x-forwarded-for', ',', 1), '')), 64);
$$;
-- Sınıf: son sınavın sınıfı, yoksa dönem raporundaki; "5/B" → "5B"
create or replace function public._sinif(k jsonb) returns text language sql immutable as $$
  select upper(replace(replace(coalesce(nullif(k->>'sinif', ''), nullif(k->'donem_raporu'->>'sinif', ''), ''), '/', ''), ' ', ''));
$$;
create or replace function public._ozet(p text) returns text language sql immutable as $$
  select encode(digest(coalesce(p, ''), 'sha256'), 'hex');
$$;
-- DİKKAT: gozlem_sema.sql bu işlevi genişletir (öğretmen simülasyonu); bu dosya çalışınca gozlem_sema.sql de yeniden çalıştırılmalı.
create or replace function public._ogrenci(p_token text) returns text
language plpgsql volatile security definer set search_path = public as $$
declare v_no text;
begin
  update public.ogrenci_oturum set son = now()
   where token_ozet = public._ozet(p_token) and son > now() - interval '60 days'
   returning ogrenci_no into v_no;
  return v_no;
end $$;

-- ---------- öğrenci ----------
-- Giriş: veli portalıyla aynı deneme sınırı (veli_denemeleri). Dönen: {token, ad, sinif} ya da null.
create or replace function public.ogrenci_giris(p_no text, p_pin text) returns json
language plpgsql volatile security definer set search_path = public as $$
declare
  v_no  text := ltrim(trim(coalesce(p_no, '')), '0');
  v_ip  text := public._istek_ip();
  v_row public."Sonuçlar";
  v_tok text;
begin
  if (select count(*) from public.veli_denemeleri where not basarili and ip = v_ip and zaman > now() - interval '15 minutes') >= 20
     or (select count(*) from public.veli_denemeleri where not basarili and ogrenci_no = v_no and zaman > now() - interval '1 hour') >= 30 then
    return json_build_object('hata', 'kilit');
  end if;
  select * into v_row from public."Sonuçlar"
   where ltrim("Öğrenci No", '0') = v_no and "Veli Pin" = trim(coalesce(p_pin, '')) limit 1;
  insert into public.veli_denemeleri (ip, ogrenci_no, basarili) values (v_ip, left(v_no, 20), found);
  if v_row.id is null then return null; end if;
  delete from public.ogrenci_oturum where son < now() - interval '60 days';
  v_tok := encode(gen_random_bytes(24), 'hex');
  insert into public.ogrenci_oturum (token_ozet, ogrenci_no) values (public._ozet(v_tok), v_no);
  return json_build_object('token', v_tok, 'ad', split_part(trim(coalesce(v_row."Ad Soyad", '')), ' ', 1),
                           'sinif', public._sinif(v_row."Kazanımlar"));
end $$;

create or replace function public.ogrenci_cikis(p_token text) returns void
language sql volatile security definer set search_path = public as $$
  delete from public.ogrenci_oturum where token_ozet = public._ozet(p_token);
$$;

create or replace function public.calisma_kaydet(p_token text, p_tema text, p_etkinlik text, p_oge text,
  p_dogru int, p_yanlis int, p_toplam int, p_sure int default null, p_ayrinti jsonb default null) returns boolean
language plpgsql volatile security definer set search_path = public as $$
declare v_no text := public._ogrenci(p_token);
begin
  if v_no is null then return false; end if;
  if p_tema !~ '^[5-8]-[0-9]{1,2}$' or p_etkinlik !~ '^[a-z-]{2,12}$' or p_oge !~ '^[a-z0-9-]{1,12}$' then return false; end if;
  if (select count(*) from public.calisma_kayit where ogrenci_no = v_no and zaman > now() - interval '1 hour') >= 400 then return false; end if;
  insert into public.calisma_kayit (ogrenci_no, tema, etkinlik, oge, dogru, yanlis, toplam, sure_sn, ayrinti)
  values (v_no, p_tema, p_etkinlik, p_oge,
          greatest(0, least(coalesce(p_dogru, 0), 1000)), greatest(0, least(coalesce(p_yanlis, 0), 1000)),
          greatest(0, least(coalesce(p_toplam, 0), 1000)), greatest(0, least(coalesce(p_sure, 0), 86400)),
          case when p_ayrinti is null or length(p_ayrinti::text) > 6000 then null else p_ayrinti end);
  return true;
end $$;

-- Öğrencinin kendi ilerlemesi: her (tema, etkinlik, öğe) için en iyi yüzde ve deneme sayısı
create or replace function public.ogrenci_ilerleme(p_token text) returns json
language plpgsql volatile security definer set search_path = public as $$
declare v_no text := public._ogrenci(p_token);
begin
  if v_no is null then return null; end if;
  return coalesce((select json_agg(x) from (
    select tema, etkinlik, oge, count(*) as kez,
           max(case when toplam > 0 then round(100.0 * dogru / toplam) else 0 end) as en_iyi, max(zaman) as son
      from public.calisma_kayit where ogrenci_no = v_no group by tema, etkinlik, oge) x), '[]'::json);
end $$;

-- ---------- öğretmen ----------
create or replace function public._ogretmen(p_token text) returns boolean
language plpgsql volatile security definer set search_path = public as $$
declare v boolean;
begin
  update public.ogretmen_oturum set son = now()
   where token_ozet = public._ozet(p_token) and olusturma > now() - interval '12 hours'
   returning true into v;
  return coalesce(v, false);
end $$;

create or replace function public.ogretmen_giris(p_sifre text) returns text
language plpgsql volatile security definer set search_path = public as $$
declare
  v_ip  text := public._istek_ip();
  v_ok  boolean;
  v_tok text;
begin
  if (select count(*) from public.veli_denemeleri where ogrenci_no = '__ogretmen__' and not basarili and ip = v_ip and zaman > now() - interval '15 minutes') >= 5
     or (select count(*) from public.veli_denemeleri where ogrenci_no = '__ogretmen__' and not basarili and zaman > now() - interval '1 hour') >= 20 then
    return 'kilit';
  end if;
  select sifre_ozet = crypt(coalesce(p_sifre, ''), sifre_ozet) into v_ok from public.ogretmen_ayar where id = 1;
  v_ok := coalesce(v_ok, false);
  insert into public.veli_denemeleri (ip, ogrenci_no, basarili) values (v_ip, '__ogretmen__', v_ok);
  if not v_ok then return null; end if;
  delete from public.ogretmen_oturum where olusturma < now() - interval '12 hours';
  v_tok := encode(gen_random_bytes(24), 'hex');
  insert into public.ogretmen_oturum (token_ozet) values (public._ozet(v_tok));
  return v_tok;
end $$;

create or replace function public.ogretmen_cikis(p_token text) returns void
language sql volatile security definer set search_path = public as $$
  delete from public.ogretmen_oturum where token_ozet = public._ozet(p_token);
$$;

create or replace function public.ogretmen_sifre_degistir(p_token text, p_eski text, p_yeni text) returns boolean
language plpgsql volatile security definer set search_path = public as $$
begin
  if not public._ogretmen(p_token) then return false; end if;
  if length(coalesce(p_yeni, '')) < 12 then return false; end if;
  update public.ogretmen_ayar set sifre_ozet = crypt(p_yeni, gen_salt('bf', 12))
   where id = 1 and sifre_ozet = crypt(coalesce(p_eski, ''), sifre_ozet);
  return found;
end $$;

-- Öğrenci listesi: Sonuçlar'daki bütün öğrenciler + çalışma özetleri
create or replace function public.ogretmen_ozet(p_token text) returns json
language plpgsql volatile security definer set search_path = public as $$
begin
  if not public._ogretmen(p_token) then return null; end if;
  return coalesce((select json_agg(x order by x.sinif, x.ad) from (
    select s."Öğrenci No" as no, s."Ad Soyad" as ad, public._sinif(s."Kazanımlar") as sinif,
           count(k.id) filter (where k.etkinlik <> 'pdf') as kayit, count(k.id) filter (where k.etkinlik <> 'pdf' and k.zaman > now() - interval '7 days') as hafta,
           count(k.id) filter (where k.etkinlik = 'pdf') as pdf,   -- 📄 kâğıdı PDF olarak kaydetti (kâğıt üzerinde çalışmak için)
           max(k.zaman) as son,
           round(avg(case when k.toplam > 0 then 100.0 * k.dogru / k.toplam end)) as ort,
           count(distinct k.tema) as tema_sayisi
      from public."Sonuçlar" s
      left join public.calisma_kayit k on k.ogrenci_no = ltrim(s."Öğrenci No", '0')
     group by s."Öğrenci No", s."Ad Soyad", public._sinif(s."Kazanımlar")) x), '[]'::json);
end $$;

-- Tek öğrencinin bütün kayıtları (en yeni önce, en çok 500)
create or replace function public.ogretmen_ogrenci(p_token text, p_no text) returns json
language plpgsql volatile security definer set search_path = public as $$
begin
  if not public._ogretmen(p_token) then return null; end if;
  return coalesce((select json_agg(x) from (
    select zaman, tema, etkinlik, oge, dogru, yanlis, toplam, sure_sn, ayrinti
      from public.calisma_kayit where ogrenci_no = ltrim(trim(coalesce(p_no, '')), '0')
     order by zaman desc limit 500) x), '[]'::json);
end $$;

-- Son etkinlikler (bütün öğrenciler, en çok 300)
create or replace function public.ogretmen_son(p_token text) returns json
language plpgsql volatile security definer set search_path = public as $$
begin
  if not public._ogretmen(p_token) then return null; end if;
  return coalesce((select json_agg(x) from (
    select k.zaman, k.ogrenci_no as no, s."Ad Soyad" as ad, k.tema, k.etkinlik, k.oge, k.dogru, k.yanlis, k.toplam
      from public.calisma_kayit k
      left join public."Sonuçlar" s on ltrim(s."Öğrenci No", '0') = k.ogrenci_no
     order by k.zaman desc limit 300) x), '[]'::json);
end $$;

-- ---------- yetkiler ----------
-- DİKKAT: bu bölüm bütün işlevlerin anon yetkisini sıfırlar. Bu dosyayı çalıştırdıktan sonra sayac_sema.sql ve analiz_sema.sql de yeniden çalıştırılmalı
-- (ziyaret sayacı, öğretmen sınav analizi, öğrenci "İlerlemem" ve kelime tekrarı yetkileri oradadır; ilerleme_sema.sql, tekrar_sema.sql, lgs_sema.sql, tek_giris_sema.sql, giris_takip_sema.sql, misafir_sema.sql, sinif_takip_sema.sql ve foto_sema.sql de çalıştırılmalı).
revoke all on all tables in schema public from anon, public;
revoke all on all functions in schema public from public, anon;
grant execute on function public.veli_sonuc_getir(text, text) to anon;
grant execute on function public.veli_giris_kaydet(text, text, text, text) to anon;
grant execute on function public.ogrenci_giris(text, text) to anon;
grant execute on function public.ogrenci_cikis(text) to anon;
grant execute on function public.calisma_kaydet(text, text, text, text, int, int, int, int, jsonb) to anon;
grant execute on function public.ogrenci_ilerleme(text) to anon;
grant execute on function public.ogretmen_giris(text) to anon;
grant execute on function public.ogretmen_cikis(text) to anon;
grant execute on function public.ogretmen_sifre_degistir(text, text, text) to anon;
grant execute on function public.ogretmen_ozet(text) to anon;
grant execute on function public.ogretmen_ogrenci(text, text) to anon;
grant execute on function public.ogretmen_son(text) to anon;
grant execute on all functions in schema public to service_role;
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;

notify pgrst, 'reload schema';
