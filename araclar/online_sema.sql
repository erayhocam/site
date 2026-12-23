-- 🟢 Online Öğrenciler (23.12.2026). Veli veritabanında çalışır; yeniden çalıştırılabilir.
-- giris_takip_sema.sql, gozlem_sema.sql ve lgs_sema.sql'den SONRA çalıştır.
--   docker exec -i <veli-db> psql -U postgres -d veli -v ON_ERROR_STOP=1 < online_sema.sql
-- Giriş yapmış kişinin sayfası ekranda açıkken ortak/oturum.js dakikada bir "buradayım" der; sekme gizlenince / kapanınca "ayrıldım".
-- Giriş başına TEK satır tutulur (geçmiş birikmez), 2 günden eskiler silinir. Geçmiş kayıtlar oturum_iz'de.
-- Misafir, öğretmen cihazı (eh-sayma), simülasyon ve LGS deneme kipi yazmaz.
-- DİKKAT: calisma_sema.sql bütün anon yetkilerini sıfırlar; ondan sonra bu dosya da yeniden çalıştırılmalı.
\set ON_ERROR_STOP on

create table if not exists public.cevrimici (
  ogrenci_no  text not null,
  oturum      text not null,              -- oturum anahtarı özetinin başı (oturum_iz.oturum ile aynı): cihaz başına bir satır
  sayfa       text not null default '',   -- sayfa açılışının rastgele kimliği: eski sayfanın geç gelen "ayrıldım"ı yenisini kapatmasın
  gorunum     text not null default 'ogrenci',
  yol         text not null default '',
  cihaz       text not null default '',
  basladi     timestamptz not null default now(),   -- bu gelişin başı (10 dk'dan uzun ara = yeni geliş)
  son         timestamptz not null default now(),   -- son sinyal
  etkin       timestamptz not null default now(),   -- son dokunma / kaydırma / tuş
  ayrildi     boolean not null default false,
  primary key (ogrenci_no, oturum)
);
create index if not exists cevrimici_son on public.cevrimici (son desc);
alter table public.cevrimici enable row level security;
drop trigger if exists gozlem_engel on public.cevrimici;
create trigger gozlem_engel before insert or update or delete on public.cevrimici for each row execute function public._gozlem_engel();

create or replace function public.cevrimici_bildir(p_token text, p_sayfa text, p_gorunum text default 'ogrenci', p_yol text default '',
                                                   p_cihaz text default '', p_bosta int default 0, p_ayrildi boolean default false)
returns void language plpgsql volatile security definer set search_path = public as $$
declare
  v_no    text := public._ogrenci(p_token);
  v_ot    text := left(public._ozet(p_token), 12);
  v_sayfa text := left(coalesce(p_sayfa, ''), 24);
  v_etkin timestamptz := now() - make_interval(secs => greatest(0, least(coalesce(p_bosta, 0), 86400)));
begin
  if v_no is null or current_setting('eh.gozlem', true) = '1' then return; end if;
  if coalesce(p_ayrildi, false) then
    update public.cevrimici set ayrildi = true, son = now(), etkin = greatest(etkin, v_etkin)
     where ogrenci_no = v_no and oturum = v_ot and sayfa = v_sayfa and not ayrildi;
    return;
  end if;
  insert into public.cevrimici as c (ogrenci_no, oturum, sayfa, gorunum, yol, cihaz, etkin)
  values (v_no, v_ot, v_sayfa, case when p_gorunum = 'veli' then 'veli' else 'ogrenci' end, left(coalesce(p_yol, ''), 160), left(coalesce(p_cihaz, ''), 12), v_etkin)
  on conflict (ogrenci_no, oturum) do update
     set sayfa = excluded.sayfa, gorunum = excluded.gorunum, yol = excluded.yol, cihaz = excluded.cihaz, etkin = excluded.etkin,
         basladi = case when c.son < now() - interval '10 minutes' then now() else c.basladi end, son = now(), ayrildi = false;
  if random() < 0.005 then delete from public.cevrimici where son < now() - interval '2 days'; end if;
end $$;

-- Öğretmen: şu an sitede olanlar + son 30 dakikada ayrılanlar. Süreler sunucuda hesaplanır (tarayıcı saati yanlış olabilir).
create or replace function public.ogretmen_online(p_token text)
returns json language plpgsql volatile security definer set search_path = public as $$
begin
  if not public._ogretmen(p_token) then return null; end if;
  return (
    with c as (select x.*, ltrim(x.ogrenci_no, '0') as no, (not x.ayrildi and x.son > now() - interval '130 seconds'
                        and exists (select 1 from public.ogrenci_oturum o where left(o.token_ozet, 12) = x.oturum)) as online   -- çıkış yapan hemen düşer
                 from public.cevrimici x where x.son > now() - interval '30 minutes'),
         t as (select distinct on (c.no) c.* from c order by c.no, c.online desc, c.etkin desc),   -- iki cihazı varsa açık ve en etkin olanı
         s as (select distinct on (ltrim(x."Öğrenci No", '0')) ltrim(x."Öğrenci No", '0') as no, x."Ad Soyad" as ad, public._sinif(x."Kazanımlar") as sinif
                 from public."Sonuçlar" x order by 1),
         l as (select ltrim(g.ogrenci_no, '0') as no,
                      max(greatest(0, extract(epoch from g.basladi + make_interval(mins => coalesce(a.sure_dk, 30)) - now())))::int as kalan_sn
                 from public.lgs_set g left join public.lgs_ayar a on a.sinif = g.sinif
                where g.bitti is null and g.basladi > now() - interval '1 day' group by 1)
    select coalesce(json_agg(k order by k.online desc, k.son_sn), '[]'::json) from (
      select t.no, s.ad, s.sinif, t.online, t.gorunum, t.yol, t.cihaz,
             extract(epoch from now() - t.son)::int as son_sn,
             extract(epoch from now() - t.etkin)::int as bosta_sn,
             extract(epoch from (case when t.online then now() else t.son end) - t.basladi)::int as sure_sn,
             case when t.online then coalesce(l.kalan_sn, 0) else 0 end as lgs_kalan_sn
        from t left join s on s.no = t.no left join l on l.no = t.no
       where t.no <> '9999') k
  );
end $$;

revoke all on function public.cevrimici_bildir(text, text, text, text, text, int, boolean) from public;
revoke all on function public.ogretmen_online(text) from public;
grant execute on function public.cevrimici_bildir(text, text, text, text, text, int, boolean) to anon, service_role;
grant execute on function public.ogretmen_online(text) to anon, service_role;
grant all on public.cevrimici to service_role;
notify pgrst, 'reload schema';
