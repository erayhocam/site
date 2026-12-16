-- ⏱ Sayfada geçen süre (15.12.2026). Veli veritabanında çalışır; yeniden çalıştırılabilir. giris_takip_sema.sql'den SONRA.
--   docker exec -i <veli-db> psql -U postgres -d veli -v ON_ERROR_STOP=1 < sure_sema.sql
-- Giriş yapmış öğrencinin/velinin bir sayfada geçirdiği ETKİN süre ve sayfanın en fazla nereye kadar kaydırıldığı (%).
-- Tarayıcı (ortak/oturum.js) sayfa ekrandayken ve son 3 dakikada dokunma/kaydırma/tuş varken sayar; sayfadan çıkınca,
-- sekme gizlenince ve 5 dakikada bir gönderir. Süre, o sayfanın oturum_iz'deki en son "sayfa" (ya da aynı adresteki "giris") kaydına EKLENİR (yeni satır açılmaz).
-- Misafir, öğretmen cihazı (eh-sayma), simülasyon (gozlem_engel tetikleyicisi) ve LGS deneme kipi yazmaz.
\set ON_ERROR_STOP on

alter table public.oturum_iz add column if not exists sure_sn integer;
alter table public.oturum_iz add column if not exists kaydirma smallint;   -- 0-100: sayfanın en fazla görülen yeri

create or replace function public.oturum_sure_kaydet(p_token text, p_gorunum text, p_yol text, p_sn int, p_kaydirma int default null)
returns void language plpgsql volatile security definer set search_path = public as $$
declare
  v_no  text := public._ogrenci(p_token);
  v_g   text := case when p_gorunum = 'veli' then 'veli' else 'ogrenci' end;
  v_sn  int  := greatest(0, least(coalesce(p_sn, 0), 900));            -- tek gönderimde en çok 15 dk (tarayıcı 5 dk'da bir gönderir)
  v_k   int  := case when p_kaydirma between 0 and 100 then p_kaydirma end;
  v_id  bigint;
begin
  if v_no is null or (v_sn = 0 and v_k is null) then return; end if;
  select id into v_id from public.oturum_iz
   where ogrenci_no = v_no and gorunum = v_g and olay in ('sayfa', 'giris') and yol = left(coalesce(p_yol, ''), 160)
     and zaman > now() - interval '12 hours'
   order by zaman desc limit 1;
  if v_id is null then return; end if;
  update public.oturum_iz
     set sure_sn  = least(coalesce(sure_sn, 0) + v_sn, 6 * 3600),       -- bir açılışta en çok 6 saat
         kaydirma = greatest(coalesce(kaydirma, 0), coalesce(v_k, 0))
   where id = v_id;
end $$;

revoke all on function public.oturum_sure_kaydet(text, text, text, int, int) from public;
grant execute on function public.oturum_sure_kaydet(text, text, text, int, int) to anon, service_role;
notify pgrst, 'reload schema';   -- yeni işlevi PostgREST görsün (16.12.2026: unutulunca canlıda 404 döndü)
