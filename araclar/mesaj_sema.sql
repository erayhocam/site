-- =====================================================================
-- 💌 Eray Hocam'dan mesaj (12.12.2026): öğretmen sayfasından öğrencilere mesaj; öğrenci siteye girince bildirim görür.
--
-- * ogrenci_mesaj: bir satır = bir öğrenciye giden bir mesaj. Metindeki {ad} gönderirken öğrencinin adıyla değişir.
--   okundu: öğrenci (ya da aynı hesapla veli görünümünde) "Okudum" deyince; okuyan 'ogrenci' | 'veli'.
--   tepki: öğrencinin tek dokunuşla cevabı (👍 ❤️ 💪 🙏 😊).
--   cevap: öğrencinin bu mesaja kısa yazılı cevabı (≤300, her mesaja BİR kez; kendiliğinden yeni mesaj açamaz; günde en çok 10).
--          cevap_goruldu: öğretmen Gönderilenler'i açınca (panelde "yeni cevap" sayısı buna göre). Öğretmen uygunsuz cevabı silebilir.
--   hoca_tepki (13.12.2026): öğretmenin öğrencinin cevabına tek emojiyle karşılığı (yazı yok, sohbet uzamaz). Öğrenci girince
--          "Eray Hocam cevabına 👏 dedi" penceresi çıkar; kapatınca hoca_tepki_goruldu yazılır. Değiştirilir / kaldırılabilir.
-- * yon (19.12.2026, kullanıcı: "öğrenciler de bana mesaj atabilsin, Eray Hocam'a mesaj gibi"): 'hoca' = öğretmenden öğrenciye (eskiler);
--   'ogrenci' = öğrencinin (ya da veli görünümünde velinin) KENDİLİĞİNDEN yazdığı mesaj. Bu satırda yazı cevap sütunlarında durur
--   (cevap, cevap_zaman, cevap_gorunum, cevap_goruldu), metin sabit '✍️'; böylece öğretmen sayfasındaki cevap görme, emojiyle karşılık,
--   silme ve mail bildirimi aynen çalışır. Satır öğrenci için baştan okundu sayılır. Günde en çok 3, ≤300 karakter.
-- * ogretmen_mesaj_sablon: öğretmenin kendi kaydettiği hazır mesajlar (sitedeki hazır mesajlara ek; her cihazda aynı).
-- * Öğrenci yalnız kendi mesajını görür (oturum anahtarıyla); 120 günden eski mesajlar silinir.
-- * Simülasyon (gozlem) okundu/tepki yazamaz: tabloda gozlem_engel tetikleyicisi.
--
-- Yeniden çalıştırılabilir. DİKKAT: calisma_sema.sql bütün anon yetkilerini sıfırlar; ondan sonra bu dosya da yeniden çalıştırılmalı.
-- Gereken: calisma_sema.sql (_ogrenci, _ogretmen, _sinif), gozlem_sema.sql (_gozlem_engel).
-- =====================================================================
\set ON_ERROR_STOP on

create table if not exists public.ogrenci_mesaj (
  id          bigserial primary key,
  ogrenci_no  text not null,
  metin       text not null check (length(metin) between 1 and 1500),
  tur         text,                          -- hazır mesajın türü (tebrik, hatirlatma …) ya da null (kendi yazdığı)
  gonderildi  timestamptz not null default now(),
  okundu      timestamptz,
  okuyan      text check (okuyan in ('ogrenci', 'veli')),
  tepki       text check (tepki in ('👍', '❤️', '💪', '🙏', '😊', ':turkkalbi:')),
  tepki_zaman timestamptz
);
alter table public.ogrenci_mesaj add column if not exists cevap text check (length(cevap) between 1 and 300);
alter table public.ogrenci_mesaj add column if not exists cevap_zaman timestamptz;
alter table public.ogrenci_mesaj add column if not exists cevap_gorunum text check (cevap_gorunum in ('ogrenci', 'veli'));
alter table public.ogrenci_mesaj add column if not exists cevap_goruldu timestamptz;
alter table public.ogrenci_mesaj add column if not exists hoca_tepki text check (hoca_tepki in ('👍', '👏', '❤️', '🌟', '💪', '😊', '😂', '🙏', ':turkkalbi:'));
alter table public.ogrenci_mesaj add column if not exists hoca_tepki_zaman timestamptz;
alter table public.ogrenci_mesaj add column if not exists hoca_tepki_goruldu timestamptz;
alter table public.ogrenci_mesaj add column if not exists yon text not null default 'hoca' check (yon in ('hoca', 'ogrenci'));
-- 13.12.2026: mesaj sınırı 600 → 1200 (öğretmen yazarken). Tabloda 1500: {ad} öğrencinin adıyla değişince metin uzayabilir.
alter table public.ogrenci_mesaj drop constraint if exists ogrenci_mesaj_metin_check;
alter table public.ogrenci_mesaj add constraint ogrenci_mesaj_metin_check check (length(metin) between 1 and 1500);
-- 14.12.2026: Türk kalbi emojisi (resim: /ortak/emoji/turk-kalbi.png). Metinde ve tepkide ':turkkalbi:' olarak saklanır.
alter table public.ogrenci_mesaj drop constraint if exists ogrenci_mesaj_tepki_check;
alter table public.ogrenci_mesaj add constraint ogrenci_mesaj_tepki_check check (tepki in ('👍', '❤️', '💪', '🙏', '😊', ':turkkalbi:'));
alter table public.ogrenci_mesaj drop constraint if exists ogrenci_mesaj_hoca_tepki_check;
alter table public.ogrenci_mesaj add constraint ogrenci_mesaj_hoca_tepki_check check (hoca_tepki in ('👍', '👏', '❤️', '🌟', '💪', '😊', '😂', '🙏', ':turkkalbi:'));
create index if not exists ogrenci_mesaj_no on public.ogrenci_mesaj (ogrenci_no, gonderildi desc);
create index if not exists ogrenci_mesaj_zaman on public.ogrenci_mesaj (gonderildi desc);
alter table public.ogrenci_mesaj enable row level security;
revoke all on table public.ogrenci_mesaj from public, anon;

create table if not exists public.ogretmen_mesaj_sablon (
  id          bigserial primary key,
  metin       text not null check (length(metin) between 1 and 1500),
  olusturma   timestamptz not null default now()
);
alter table public.ogretmen_mesaj_sablon drop constraint if exists ogretmen_mesaj_sablon_metin_check;
alter table public.ogretmen_mesaj_sablon add constraint ogretmen_mesaj_sablon_metin_check check (length(metin) between 1 and 1500);
alter table public.ogretmen_mesaj_sablon enable row level security;
revoke all on table public.ogretmen_mesaj_sablon from public, anon;

do $$ begin
  if to_regprocedure('public._gozlem_engel()') is not null then
    drop trigger if exists gozlem_engel on public.ogrenci_mesaj;
    create trigger gozlem_engel before insert or update or delete on public.ogrenci_mesaj for each row execute function public._gozlem_engel();
  end if;
end $$;

-- Ad düzeltme: "ZEYNEP" → "Zeynep", "IŞIL" → "Işıl", "İREM" → "İrem" (Türkçe büyük/küçük harf)
create or replace function public._ad_duzgun(p text) returns text language sql immutable as $$
  select case when coalesce(p, '') = '' then '' else
    upper(replace(replace(left(p, 1), 'i', 'İ'), 'ı', 'I')) || lower(replace(replace(substr(p, 2), 'I', 'ı'), 'İ', 'i')) end;
$$;

-- ---------- öğretmen ----------
-- Gönder: p_nolar okul numaraları; metindeki {ad} her öğrencinin adıyla değişir. Dönen: gönderilen sayı (null = oturum yok).
create or replace function public.ogretmen_mesaj_gonder(p_token text, p_nolar text[], p_metin text, p_tur text default null) returns int
language plpgsql volatile security definer set search_path = public as $$
declare v_n int;
begin
  if not public._ogretmen(p_token) then return null; end if;
  p_metin := trim(coalesce(p_metin, ''));
  if p_metin = '' or length(p_metin) > 1200 or coalesce(array_length(p_nolar, 1), 0) = 0 or array_length(p_nolar, 1) > 400 then return 0; end if;
  delete from public.ogrenci_mesaj where gonderildi < now() - interval '120 days';
  insert into public.ogrenci_mesaj (ogrenci_no, metin, tur)
  select s.no, replace(p_metin, '{ad}', public._ad_duzgun(split_part(trim(s.ad), ' ', 1))), left(nullif(trim(coalesce(p_tur, '')), ''), 30)
    from (select distinct on (ltrim(o."Öğrenci No", '0')) ltrim(o."Öğrenci No", '0') as no, o."Ad Soyad" as ad
            from public."Sonuçlar" o
           where ltrim(o."Öğrenci No", '0') in (select ltrim(trim(x), '0') from unnest(p_nolar) x)) s;
  get diagnostics v_n = row_count;
  return v_n;
end $$;

-- Gönderilenler (son p_gun gün): okundu ve tepkiyle
create or replace function public.ogretmen_mesajlar(p_token text, p_gun int default 60) returns json
language plpgsql volatile security definer set search_path = public as $$
begin
  if not public._ogretmen(p_token) then return null; end if;
  return coalesce((select json_agg(json_build_object('id', m.id, 'no', m.ogrenci_no, 'ad', s.ad, 'sinif', s.sinif, 'metin', m.metin, 'tur', m.tur,
                                                     'gonderildi', m.gonderildi, 'okundu', m.okundu, 'okuyan', m.okuyan, 'tepki', m.tepki, 'tepki_zaman', m.tepki_zaman,
                                                     'cevap', m.cevap, 'cevap_zaman', m.cevap_zaman, 'cevap_gorunum', m.cevap_gorunum, 'cevap_yeni', m.cevap is not null and m.cevap_goruldu is null,
                                                     'hoca_tepki', m.hoca_tepki, 'hoca_tepki_goruldu', m.hoca_tepki_goruldu, 'yon', m.yon)
                                   order by m.gonderildi desc, s.sinif, s.ad)
                     from public.ogrenci_mesaj m
                     left join lateral (select o."Ad Soyad" as ad, public._sinif(o."Kazanımlar") as sinif from public."Sonuçlar" o
                                         where ltrim(o."Öğrenci No", '0') = m.ogrenci_no limit 1) s on true
                    where m.gonderildi > now() - make_interval(days => greatest(1, least(coalesce(p_gun, 60), 120)))), '[]'::json);
end $$;

-- Gönderilenler açıldı: bütün cevaplar görüldü
create or replace function public.ogretmen_cevap_goruldu(p_token text) returns int
language plpgsql volatile security definer set search_path = public as $$
declare v_n int;
begin
  if not public._ogretmen(p_token) then return null; end if;
  update public.ogrenci_mesaj set cevap_goruldu = now() where cevap is not null and cevap_goruldu is null;
  get diagnostics v_n = row_count;
  return v_n;
end $$;

-- Öğrencinin cevabına emojiyle karşılık (boş = kaldır). Değişince öğrenci yeniden görür.
create or replace function public.ogretmen_cevap_tepki(p_token text, p_id bigint, p_tepki text) returns boolean
language plpgsql volatile security definer set search_path = public as $$
begin
  if not public._ogretmen(p_token) then return null; end if;
  p_tepki := nullif(trim(coalesce(p_tepki, '')), '');
  if p_tepki is not null and p_tepki not in ('👍', '👏', '❤️', '🌟', '💪', '😊', '😂', '🙏', ':turkkalbi:') then return false; end if;
  update public.ogrenci_mesaj set hoca_tepki = p_tepki, hoca_tepki_zaman = case when p_tepki is null then null else now() end, hoca_tepki_goruldu = null,
         cevap_goruldu = coalesce(cevap_goruldu, now())
   where id = p_id and cevap is not null and hoca_tepki is distinct from p_tepki;
  return true;
end $$;

-- Uygunsuz cevabı sil (mesaj kalır; öğrenci yeniden cevap YAZAMAZ: cevap_zaman dolu kalır)
create or replace function public.ogretmen_cevap_sil(p_token text, p_id bigint) returns boolean
language plpgsql volatile security definer set search_path = public as $$
begin
  if not public._ogretmen(p_token) then return null; end if;
  update public.ogrenci_mesaj set cevap = null, hoca_tepki = null, cevap_goruldu = coalesce(cevap_goruldu, now()) where id = p_id and cevap is not null;
  return found;
end $$;

-- Geri al: okunmamış ya da okunmuş, fark etmez; öğrencinin ekranından da kalkar
create or replace function public.ogretmen_mesaj_sil(p_token text, p_id bigint) returns boolean
language plpgsql volatile security definer set search_path = public as $$
begin
  if not public._ogretmen(p_token) then return null; end if;
  delete from public.ogrenci_mesaj where id = p_id;
  return found;
end $$;

-- Kendi hazır mesajları
create or replace function public.ogretmen_sablonlar(p_token text) returns json
language plpgsql volatile security definer set search_path = public as $$
begin
  if not public._ogretmen(p_token) then return null; end if;
  return coalesce((select json_agg(json_build_object('id', t.id, 'metin', t.metin) order by t.olusturma desc) from public.ogretmen_mesaj_sablon t), '[]'::json);
end $$;
create or replace function public.ogretmen_sablon_kaydet(p_token text, p_metin text) returns bigint
language plpgsql volatile security definer set search_path = public as $$
declare v bigint;
begin
  if not public._ogretmen(p_token) then return null; end if;
  p_metin := trim(coalesce(p_metin, ''));
  if p_metin = '' or length(p_metin) > 1200 or (select count(*) from public.ogretmen_mesaj_sablon) >= 100 then return null; end if;
  select id into v from public.ogretmen_mesaj_sablon where metin = p_metin;
  if v is null then insert into public.ogretmen_mesaj_sablon (metin) values (p_metin) returning id into v; end if;
  return v;
end $$;
create or replace function public.ogretmen_sablon_sil(p_token text, p_id bigint) returns boolean
language plpgsql volatile security definer set search_path = public as $$
begin
  if not public._ogretmen(p_token) then return null; end if;
  delete from public.ogretmen_mesaj_sablon where id = p_id;
  return found;
end $$;

-- ---------- öğrenci ----------
-- Son 120 günün mesajları (en yeni önce). Oturum geçersizse null.
create or replace function public.ogrenci_mesajlar(p_token text) returns json
language plpgsql volatile security definer set search_path = public as $$
declare v_no text := public._ogrenci(p_token);
begin
  if v_no is null then return null; end if;
  return coalesce((select json_agg(json_build_object('id', m.id, 'metin', m.metin, 'gonderildi', m.gonderildi, 'okundu', m.okundu, 'tepki', m.tepki,
                                                     'cevap', m.cevap, 'cevaplandi', m.cevap_zaman is not null,
                                                     'hoca_tepki', m.hoca_tepki, 'hoca_yeni', m.cevap is not null and m.hoca_tepki is not null and m.hoca_tepki_goruldu is null,
                                                     'yon', m.yon)
                                   order by m.gonderildi desc)
                     from (select * from public.ogrenci_mesaj where ogrenci_no = v_no and gonderildi > now() - interval '120 days'
                            order by gonderildi desc limit 50) m), '[]'::json);
end $$;

-- "Okudum": p_ids içindeki okunmamış mesajlar; p_gorunum 'ogrenci' | 'veli'
create or replace function public.ogrenci_mesaj_okundu(p_token text, p_ids bigint[], p_gorunum text default 'ogrenci') returns int
language plpgsql volatile security definer set search_path = public as $$
declare v_no text := public._ogrenci(p_token); v_n int;
begin
  if v_no is null then return null; end if;
  update public.ogrenci_mesaj set okundu = now(), okuyan = case when p_gorunum = 'veli' then 'veli' else 'ogrenci' end
   where ogrenci_no = v_no and okundu is null and id = any (p_ids);
  get diagnostics v_n = row_count;
  update public.ogrenci_mesaj set hoca_tepki_goruldu = now() where ogrenci_no = v_no and hoca_tepki is not null and hoca_tepki_goruldu is null and id = any (p_ids);
  return v_n;
end $$;

-- Tepki (tek dokunuş; yeniden dokununca değişir, boş verilirse kalkar). Tepki veren mesajı okumuş sayılır.
create or replace function public.ogrenci_mesaj_tepki(p_token text, p_id bigint, p_tepki text, p_gorunum text default 'ogrenci') returns boolean
language plpgsql volatile security definer set search_path = public as $$
declare v_no text := public._ogrenci(p_token);
begin
  if v_no is null then return null; end if;
  if p_tepki is not null and p_tepki not in ('👍', '❤️', '💪', '🙏', '😊', ':turkkalbi:') then return false; end if;
  update public.ogrenci_mesaj set tepki = nullif(p_tepki, ''), tepki_zaman = case when nullif(p_tepki, '') is null then null else now() end,
         okundu = coalesce(okundu, now()), okuyan = coalesce(okuyan, case when p_gorunum = 'veli' then 'veli' else 'ogrenci' end)
   where ogrenci_no = v_no and id = p_id;
  return found;
end $$;

-- Yazılı cevap: yalnız kendi mesajına, bir kez. Dönen: 'tamam' | 'var' (zaten cevaplandı) | 'sinir' (günde 10) | 'bos' | null (oturum yok)
create or replace function public.ogrenci_mesaj_cevap(p_token text, p_id bigint, p_metin text, p_gorunum text default 'ogrenci') returns text
language plpgsql volatile security definer set search_path = public as $$
declare v_no text := public._ogrenci(p_token);
begin
  if v_no is null then return null; end if;
  p_metin := left(regexp_replace(trim(coalesce(p_metin, '')), '\s*\n\s*\n\s*(\n\s*)+', E'\n\n', 'g'), 300);
  if p_metin = '' then return 'bos'; end if;
  if (select count(*) from public.ogrenci_mesaj where ogrenci_no = v_no and cevap_zaman > now() - interval '1 day') >= 10 then return 'sinir'; end if;
  update public.ogrenci_mesaj set cevap = p_metin, cevap_zaman = now(), cevap_gorunum = case when p_gorunum = 'veli' then 'veli' else 'ogrenci' end,
         okundu = coalesce(okundu, now()), okuyan = coalesce(okuyan, case when p_gorunum = 'veli' then 'veli' else 'ogrenci' end)
   where ogrenci_no = v_no and id = p_id and cevap_zaman is null;
  if found then return 'tamam'; end if;
  return case when exists (select 1 from public.ogrenci_mesaj where ogrenci_no = v_no and id = p_id) then 'var' else 'bos' end;
end $$;

-- Eray Hocam'a yaz: öğrencinin kendiliğinden mesajı (yon 'ogrenci'). Dönen: 'tamam' | 'sinir' (günde 3) | 'bos' | null (oturum yok)
create or replace function public.ogrenci_hocaya_yaz(p_token text, p_metin text, p_gorunum text default 'ogrenci') returns text
language plpgsql volatile security definer set search_path = public as $$
declare v_no text := public._ogrenci(p_token); v_g text := case when p_gorunum = 'veli' then 'veli' else 'ogrenci' end;
begin
  if v_no is null then return null; end if;
  p_metin := left(regexp_replace(trim(coalesce(p_metin, '')), '\s*\n\s*\n\s*(\n\s*)+', E'\n\n', 'g'), 300);
  if p_metin = '' then return 'bos'; end if;
  if (select count(*) from public.ogrenci_mesaj where ogrenci_no = v_no and yon = 'ogrenci' and gonderildi > now() - interval '1 day') >= 3 then return 'sinir'; end if;
  insert into public.ogrenci_mesaj (ogrenci_no, metin, tur, yon, okundu, okuyan, cevap, cevap_zaman, cevap_gorunum)
  values (v_no, '✍️', 'ogrenci', 'ogrenci', now(), v_g, p_metin, now(), v_g);
  return 'tamam';
end $$;
revoke all on function public.ogrenci_hocaya_yaz(text, text, text) from public;
grant execute on function public.ogrenci_hocaya_yaz(text, text, text) to anon, service_role;

revoke all on function public._ad_duzgun(text) from public, anon;
revoke all on function public.ogretmen_cevap_goruldu(text) from public;
revoke all on function public.ogretmen_cevap_sil(text, bigint) from public;
revoke all on function public.ogretmen_cevap_tepki(text, bigint, text) from public;
grant execute on function public.ogretmen_cevap_tepki(text, bigint, text) to anon, service_role;
revoke all on function public.ogrenci_mesaj_cevap(text, bigint, text, text) from public;
grant execute on function public.ogretmen_cevap_goruldu(text) to anon, service_role;
grant execute on function public.ogretmen_cevap_sil(text, bigint) to anon, service_role;
grant execute on function public.ogrenci_mesaj_cevap(text, bigint, text, text) to anon, service_role;
revoke all on function public.ogretmen_mesaj_gonder(text, text[], text, text) from public;
revoke all on function public.ogretmen_mesajlar(text, int) from public;
revoke all on function public.ogretmen_mesaj_sil(text, bigint) from public;
revoke all on function public.ogretmen_sablonlar(text) from public;
revoke all on function public.ogretmen_sablon_kaydet(text, text) from public;
revoke all on function public.ogretmen_sablon_sil(text, bigint) from public;
revoke all on function public.ogrenci_mesajlar(text) from public;
revoke all on function public.ogrenci_mesaj_okundu(text, bigint[], text) from public;
revoke all on function public.ogrenci_mesaj_tepki(text, bigint, text, text) from public;
grant execute on function public.ogretmen_mesaj_gonder(text, text[], text, text) to anon, service_role;
grant execute on function public.ogretmen_mesajlar(text, int) to anon, service_role;
grant execute on function public.ogretmen_mesaj_sil(text, bigint) to anon, service_role;
grant execute on function public.ogretmen_sablonlar(text) to anon, service_role;
grant execute on function public.ogretmen_sablon_kaydet(text, text) to anon, service_role;
grant execute on function public.ogretmen_sablon_sil(text, bigint) to anon, service_role;
grant execute on function public.ogrenci_mesajlar(text) to anon, service_role;
grant execute on function public.ogrenci_mesaj_okundu(text, bigint[], text) to anon, service_role;
grant execute on function public.ogrenci_mesaj_tepki(text, bigint, text, text) to anon, service_role;
grant all on table public.ogrenci_mesaj, public.ogretmen_mesaj_sablon to service_role;
grant usage on all sequences in schema public to service_role;
notify pgrst, 'reload schema';
