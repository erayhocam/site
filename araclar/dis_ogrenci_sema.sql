-- 🌍 Dışarıdan öğrenci (22.12.2026): Eray Hoca'nın öğrencisi olmayan çocuk, velisi erayhocam.com/takip/ sayfasından başvurunca takip sistemine girer.
--  * Sonuçlar'da sıradan bir satır: numara 80001-89999 (okul numaralarıyla çakışmaz), Kazanımlar {"sinif":"6/Z"} → şube "6Z".
--    Site "Z" şubesini "dışarıdan" diye gösterir (ortak/oturum.js, ogretmen.js); ödev ve "Eray Hocam'a yaz" kapalıdır.
--  * Başvuru, e-posta doğrulama ve onay ödev kutusu sunucusunda (odev-kutu/src/takip.mjs); velinin e-postası burada TUTULMAZ.
--  * Buradaki işlevleri YALNIZ odev_kutu rolü çağırır (sitenin REST ucundan çağrılamaz).
--  * E-Ray'deki "bütün sonuçları buluttan kaldır" Kazanımlar'ı boşaltır; dis_ogrenci_durum sınıfı dis_ogrenci'den geri koyar.
--  * Eray'ın elle eklediği öğrenci okul numarasıyla da girebilir (dis_ogrenci_ekle_no, 24.12.2026): ayrım numaradan değil şubeden ("6Z") / dis_ogrenci'den.
-- Yeniden çalıştırılabilir. calisma_sema.sql'den (_sinif, ogrenci_oturum) sonra çalıştırılır.
create sequence if not exists public.dis_ogrenci_no_sira start 80001 maxvalue 89999;
create table if not exists public.dis_ogrenci (
  ogrenci_no text primary key check (ogrenci_no ~ '^[1-9][0-9]{0,4}$'),
  sinif      int not null check (sinif between 5 and 8),
  eklendi    timestamptz not null default now()
);
alter table public.dis_ogrenci drop constraint if exists dis_ogrenci_ogrenci_no_check, add constraint dis_ogrenci_ogrenci_no_check check (ogrenci_no ~ '^[1-9][0-9]{0,4}$');
alter table public.dis_ogrenci enable row level security;
revoke all on public.dis_ogrenci from public, anon, service_role;
revoke all on sequence public.dis_ogrenci_no_sira from public, anon, service_role;

create or replace function public._yeni_pin() returns text language sql volatile set search_path = public as $$
  select (100000 + (('x' || encode(gen_random_bytes(4), 'hex'))::bit(32)::bigint % 900000))::text;
$$;

create or replace function public.dis_ogrenci_ekle(p_ad text, p_sinif int) returns table(no text, pin text)
language plpgsql volatile security definer set search_path = public as $$
declare v_no text; v_pin text := public._yeni_pin(); v_ad text := left(trim(coalesce(p_ad, '')), 60);
begin
  if v_ad = '' or p_sinif is null or p_sinif not between 5 and 8 then raise exception 'ad ya da sınıf eksik'; end if;
  v_no := nextval('public.dis_ogrenci_no_sira')::text;
  insert into public."Sonuçlar" ("Öğrenci No", "Ad Soyad", "Veli Pin", "Kazanımlar") values (v_no, v_ad, v_pin, jsonb_build_object('sinif', p_sinif || '/Z'));
  insert into public.dis_ogrenci (ogrenci_no, sinif) values (v_no, p_sinif);
  return query select v_no, v_pin;
end $$;

-- Numara dışarıdan bir öğrencinin mi? (80001+ ya da elle numara verilerek eklenen)
create or replace function public._disari(p_no text) returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(p_no ~ '^8[0-9]{4}$' or exists (select 1 from public.dis_ogrenci where ogrenci_no = ltrim(p_no, '0')), false);
$$;

-- Eray elle ekler, numarayı kendisi seçer (24.12.2026). Yalnız veritabanı yöneticisi çağırır; numara kullanımdaysa eklemez.
create or replace function public.dis_ogrenci_ekle_no(p_ad text, p_sinif int, p_no text) returns table(no text, pin text)
language plpgsql volatile security definer set search_path = public as $$
declare v_pin text := public._yeni_pin(); v_ad text := left(trim(coalesce(p_ad, '')), 60);
begin
  if v_ad = '' or p_sinif is null or p_sinif not between 5 and 8 then raise exception 'ad ya da sınıf eksik'; end if;
  if p_no is null or p_no !~ '^[1-9][0-9]{0,4}$' or p_no ~ '^(900[0-9]|9999|8[0-9]{4})$' then raise exception 'numara uygun değil: %', p_no; end if;
  if exists (select 1 from public."Sonuçlar" where ltrim("Öğrenci No", '0') = p_no) then raise exception 'numara kullanımda: %', p_no; end if;
  insert into public."Sonuçlar" ("Öğrenci No", "Ad Soyad", "Veli Pin", "Kazanımlar") values (p_no, v_ad, v_pin, jsonb_build_object('sinif', p_sinif || '/Z'));
  insert into public.dis_ogrenci (ogrenci_no, sinif) values (p_no, p_sinif);
  return query select p_no, v_pin;
end $$;
revoke all on function public._disari(text), public.dis_ogrenci_ekle_no(text, int, text) from public, anon, service_role;

-- Yeni PIN: eski PIN ve açık oturumlar geçersiz olur
create or replace function public.dis_ogrenci_pin_yenile(p_no text) returns text
language plpgsql volatile security definer set search_path = public as $$
declare v_pin text := public._yeni_pin();
begin
  if not exists (select 1 from public.dis_ogrenci where ogrenci_no = p_no) then return null; end if;
  update public."Sonuçlar" set "Veli Pin" = v_pin where "Öğrenci No" = p_no;
  if not found then return null; end if;
  delete from public.ogrenci_oturum where ogrenci_no = p_no;
  return v_pin;
end $$;

create or replace function public.dis_ogrenci_sinif(p_no text, p_sinif int) returns boolean
language plpgsql volatile security definer set search_path = public as $$
begin
  if p_sinif is null or p_sinif not between 5 and 8 then return false; end if;
  update public.dis_ogrenci set sinif = p_sinif where ogrenci_no = p_no;
  if not found then return false; end if;
  update public."Sonuçlar" set "Kazanımlar" = coalesce("Kazanımlar", '{}'::jsonb) || jsonb_build_object('sinif', p_sinif || '/Z') where "Öğrenci No" = p_no;
  delete from public.lgs_katilimci where ogrenci_no = p_no;   -- LGS katılımı sınıf düzeyine bağlı: yeni sınıfta yeniden katılır
  return true;
end $$;

-- Son kullanım (oturum / sayfa açma / alıştırma / LGS) ve son 30 gündeki çalışma sayısı; eksilen sınıf bilgisini onarır
create or replace function public.dis_ogrenci_durum() returns table(no text, sinif int, eklendi timestamptz, son timestamptz, calisma30 bigint)
language plpgsql volatile security definer set search_path = public as $$
begin
  update public."Sonuçlar" s set "Kazanımlar" = coalesce(s."Kazanımlar", '{}'::jsonb) || jsonb_build_object('sinif', d.sinif || '/Z')
    from public.dis_ogrenci d where s."Öğrenci No" = d.ogrenci_no and public._sinif(s."Kazanımlar") is distinct from (d.sinif || 'Z');
  return query select d.ogrenci_no, d.sinif, d.eklendi,
      greatest((select max(o.son) from public.ogrenci_oturum o where o.ogrenci_no = d.ogrenci_no and not o.gozlem),   -- öğretmenin simülasyonu kullanım sayılmaz
               (select max(i.zaman) from public.oturum_iz i where i.ogrenci_no = d.ogrenci_no),
               (select max(c.zaman) from public.calisma_kayit c where c.ogrenci_no = d.ogrenci_no),
               (select max(l.basladi) from public.lgs_set l where l.ogrenci_no = d.ogrenci_no)),
      (select count(*) from public.calisma_kayit c where c.ogrenci_no = d.ogrenci_no and c.zaman > now() - interval '30 days')
    from public.dis_ogrenci d order by d.ogrenci_no;
end $$;

-- Kaydı ve bütün izlerini siler. ogrenci_no sütunu olan her tabloyu dolaşır: sonradan eklenen tablolar da kapsanır. Yalnız dis_ogrenci'deki numaralarda çalışır.
create or replace function public.dis_ogrenci_sil(p_no text) returns boolean
language plpgsql volatile security definer set search_path = public as $$
declare t text;
begin
  if not exists (select 1 from public.dis_ogrenci where ogrenci_no = p_no) then return false; end if;
  delete from public."Sonuçlar" where "Öğrenci No" = p_no;
  for t in select c.table_name from information_schema.columns c join information_schema.tables x on x.table_schema = c.table_schema and x.table_name = c.table_name
            where c.table_schema = 'public' and x.table_type = 'BASE TABLE' and c.column_name = 'ogrenci_no' loop
    execute format('delete from public.%I where ogrenci_no::text = $1', t) using p_no;
  end loop;
  return true;
end $$;

revoke all on function public._yeni_pin(), public.dis_ogrenci_ekle(text, int), public.dis_ogrenci_pin_yenile(text), public.dis_ogrenci_sinif(text, int),
  public.dis_ogrenci_durum(), public.dis_ogrenci_sil(text) from public, anon, service_role;
do $$ begin if exists (select 1 from pg_roles where rolname = 'odev_kutu') then
  grant execute on function public.dis_ogrenci_ekle(text, int), public.dis_ogrenci_pin_yenile(text), public.dis_ogrenci_sinif(text, int),
    public.dis_ogrenci_durum(), public.dis_ogrenci_sil(text) to odev_kutu; end if; end $$;
