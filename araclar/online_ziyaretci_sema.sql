-- 🟢 Online Ziyaretçiler (27.12.2026): giriş yapmadan gezenler, isimsiz. Veli veritabanında çalışır; yeniden çalıştırılabilir.
-- calisma_sema.sql ve sayac_sema.sql'den SONRA çalıştır.
--   docker exec -i <veli-db> psql -U postgres -d veli -v ON_ERROR_STOP=1 < online_ziyaretci_sema.sql
-- Sinyal: ortak/sayac.js (sayfa ekrandayken dakikada bir "buradayım", gizlenince / kapanınca "ayrıldım", giriş yapınca satır silinir).
-- Kişi tanınmaz: kimlik, sekme kapanınca silinen rastgele bir sayıdır; IP SAKLANMAZ (yalnız kötüye kullanım sınırı için ziyaret
-- sayacındaki günlük özet). Sekme başına TEK satır tutulur, 1 günden eskiler silinir.
-- DİKKAT: calisma_sema.sql bütün anon yetkilerini sıfırlar; ondan sonra bu dosya da yeniden çalıştırılmalı.
\set ON_ERROR_STOP on

create table if not exists public.ziyaretci_canli (
  kimlik   text primary key,                    -- sekmenin rastgele kimliği (sessionStorage)
  sayfa    text not null default '',            -- sayfa açılışının kimliği: eski sayfanın geç gelen "ayrıldım"ı yenisini kapatmasın
  gun      date not null,                       -- numaranın günü (İstanbul)
  no       int  not null,                       -- "Ziyaretçi 14": o gün içinde sıra, yalnız satırları ayırmak için
  yol      text not null default '',
  kaynak   text not null default '',            -- bu gelişin kaynağı (google, instagram, kagit-qr…)
  cihaz    text not null default '',
  ozet     text not null default '',            -- ziyaret.ziyaretci ile aynı günlük özet; yalnız sınır için
  basladi  timestamptz not null default now(),  -- bu gelişin başı (10 dk'dan uzun ara = yeni geliş)
  son      timestamptz not null default now(),
  etkin    timestamptz not null default now(),
  ayrildi  boolean not null default false
);
create index if not exists ziyaretci_canli_son on public.ziyaretci_canli (son desc);
alter table public.ziyaretci_canli enable row level security;

-- p_durum: 'acik' | 'ayrildi' | 'sil' (öğrenci / üye öğretmen girişi yaptı: artık ziyaretçi değil)
create or replace function public.ziyaretci_bildir(p_kimlik text, p_sayfa text, p_yol text default '', p_kaynak text default '',
                                                   p_cihaz text default '', p_bosta int default 0, p_durum text default 'acik')
returns void language plpgsql volatile security definer set search_path = public as $$
declare
  v_ua    text := left(coalesce(nullif(current_setting('request.headers', true), '')::json->>'user-agent', ''), 300);
  v_sayfa text := left(coalesce(p_sayfa, ''), 24);
  v_gun   date := (now() at time zone 'Europe/Istanbul')::date;
  v_etkin timestamptz := now() - make_interval(secs => greatest(0, least(coalesce(p_bosta, 0), 86400)));
  v_kay   text := left(coalesce(p_kaynak, ''), 60);
  v_eski  public.ziyaretci_canli;
  v_yeni  boolean;
  v_tuz   text;
  v_ozet  text;
begin
  if coalesce(p_kimlik, '') !~ '^[0-9a-f]{24}$' then return; end if;
  if v_ua ~* '(bot|crawl|spider|slurp|preview|headless|lighthouse|facebookexternalhit|whatsapp/)' then return; end if;
  if p_durum = 'sil' then delete from public.ziyaretci_canli where kimlik = p_kimlik; return; end if;
  if p_durum = 'ayrildi' then
    update public.ziyaretci_canli set ayrildi = true, son = now(), etkin = greatest(etkin, v_etkin)
     where kimlik = p_kimlik and sayfa = v_sayfa and not ayrildi;
    return;
  end if;
  select * into v_eski from public.ziyaretci_canli where kimlik = p_kimlik;
  if found then
    v_yeni := v_eski.son < now() - interval '10 minutes';
    update public.ziyaretci_canli set sayfa = v_sayfa, yol = left(coalesce(p_yol, ''), 160), cihaz = left(coalesce(p_cihaz, ''), 12),
           kaynak = case when v_yeni and v_kay not in ('', 'ic') then v_kay else kaynak end,
           basladi = case when v_yeni then now() else basladi end, son = now(), etkin = v_etkin, ayrildi = false
     where kimlik = p_kimlik;
    return;
  end if;
  delete from public.ziyaretci_canli where son < now() - interval '1 day';
  insert into public.sayac_tuz (gun, tuz) values (current_date, encode(gen_random_bytes(16), 'hex')) on conflict (gun) do nothing;
  select tuz into v_tuz from public.sayac_tuz where gun = current_date;
  v_ozet := md5(v_tuz || public._istek_ip() || v_ua);
  -- Bir sınıf dolusu aynı tablet aynı özeti verir; 100 bunun üstünde. Toplam sınır tablo şişmesin diye.
  if (select count(*) from public.ziyaretci_canli where ozet = v_ozet and son > now() - interval '1 hour') >= 100
     or (select count(*) from public.ziyaretci_canli) >= 20000 then return; end if;
  insert into public.ziyaretci_canli (kimlik, sayfa, gun, no, yol, kaynak, cihaz, ozet, etkin)
  values (p_kimlik, v_sayfa, v_gun, (select coalesce(max(no), 0) + 1 from public.ziyaretci_canli where gun = v_gun),
          left(coalesce(p_yol, ''), 160), v_kay, left(coalesce(p_cihaz, ''), 12), v_ozet, v_etkin)
  on conflict (kimlik) do nothing;
end $$;

-- Öğretmen: şu an gezenler + son 30 dakikada ayrılanlar; p_bugun = bugün (İstanbul günü) gelen herkes. En çok 300 satır, süreler sunucuda hesaplanır.
drop function if exists public.ogretmen_online_ziyaretci(text);   -- 01.01.2027: p_bugun eklendi; iki imza birlikte kalırsa PostgREST hangisi diye şaşırır
create or replace function public.ogretmen_online_ziyaretci(p_token text, p_bugun boolean default false)
returns json language plpgsql volatile security definer set search_path = public as $$
declare
  v_bas timestamptz := case when p_bugun then date_trunc('day', now() at time zone 'Europe/Istanbul') at time zone 'Europe/Istanbul' else now() - interval '30 minutes' end;
begin
  if not public._ogretmen(p_token) then return null; end if;
  return (select coalesce(json_agg(k order by k.online desc, case when k.online then k.sure_sn else k.son_sn end), '[]'::json) from (
    select x.no, x.yol, x.kaynak, x.cihaz, x.online,
           extract(epoch from now() - x.son)::int as son_sn,
           extract(epoch from now() - x.etkin)::int as bosta_sn,
           extract(epoch from (case when x.online then now() else x.son end) - x.basladi)::int as sure_sn
      from (select z.*, (not z.ayrildi and z.son > now() - interval '130 seconds') as online
              from public.ziyaretci_canli z where z.son > v_bas) x
     order by x.online desc, x.son desc limit 300) k);
end $$;

revoke all on function public.ziyaretci_bildir(text, text, text, text, text, int, text) from public;
revoke all on function public.ogretmen_online_ziyaretci(text, boolean) from public;
grant execute on function public.ziyaretci_bildir(text, text, text, text, text, int, text) to anon, service_role;
grant execute on function public.ogretmen_online_ziyaretci(text, boolean) to anon, service_role;
revoke all on public.ziyaretci_canli from anon;
grant all on public.ziyaretci_canli to service_role;
notify pgrst, 'reload schema';
