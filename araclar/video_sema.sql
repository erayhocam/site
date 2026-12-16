-- 🎬 Video izleme kaydı (15.12.2026). Veli veritabanında çalışır; yeniden çalıştırılabilir. gozlem_sema.sql'den SONRA.
--   docker exec -i <veli-db> psql -U postgres -d veli -v ON_ERROR_STOP=1 < video_sema.sql
-- Giriş yapmış öğrenci/veli sitedeki bir videoyu (erayhocam.com/videolar/…, YouTube oynatıcısı) oynatınca ingilizce.js ölçer,
-- ortak/oturum.js gönderir: videonun kaç saniyesi izlendi (ileri sarılan kısım sayılmaz, tekrar izlenen bir kez sayılır;
-- bu cihazda önceki izlemelerle birleşik), toplam oynatma süresi, en son kalınan yer. Bir öğrenci + görünüm + video = tek satır.
-- Misafir, öğretmen cihazı, simülasyon (gozlem_engel), LGS deneme kipi yazmaz.
\set ON_ERROR_STOP on

create table if not exists public.video_izleme (
  ogrenci_no  text not null,
  gorunum     text not null default 'ogrenci',
  video       text not null,                 -- YouTube kimliği (11 karakter)
  yol         text not null default '',      -- sayfa adresi: /videolar/<seri>/<ders>/
  sure_sn     integer,                       -- videonun uzunluğu
  izlenen_sn  integer not null default 0,    -- izlenen farklı saniye sayısı (en büyüğü tutulur)
  oynatma_sn  integer not null default 0,    -- toplam oynatma süresi (tekrar izleme dahil)
  son_sn      integer,                       -- en son kalınan yer
  ilk         timestamptz not null default now(),
  son         timestamptz not null default now(),
  acilis      integer not null default 1,    -- kaç ayrı gün/oturumda oynatıldı (6 saatten uzun aradan sonra +1)
  primary key (ogrenci_no, gorunum, video)
);
alter table public.video_izleme enable row level security;
revoke all on table public.video_izleme from public, anon;
grant all on public.video_izleme to service_role;

drop trigger if exists gozlem_engel on public.video_izleme;
create trigger gozlem_engel before insert or update or delete on public.video_izleme for each row execute function public._gozlem_engel();

create or replace function public.video_izleme_kaydet(p_token text, p_gorunum text, p_video text, p_yol text,
                                                      p_sure int, p_izlenen int, p_oynatma int, p_son int)
returns void language plpgsql volatile security definer set search_path = public as $$
declare
  v_no text := public._ogrenci(p_token);
  v_g  text := case when p_gorunum = 'veli' then 'veli' else 'ogrenci' end;
  v_su int  := case when p_sure between 1 and 4 * 3600 then p_sure end;
  v_iz int  := greatest(0, least(coalesce(p_izlenen, 0), coalesce(v_su, 4 * 3600)));
  v_oy int  := greatest(0, least(coalesce(p_oynatma, 0), 900));      -- tek gönderimde en çok 15 dk
  v_sn int  := case when p_son between 0 and 4 * 3600 then p_son end;
begin
  if v_no is null or coalesce(p_video, '') !~ '^[A-Za-z0-9_-]{11}$' then return; end if;
  insert into public.video_izleme as v (ogrenci_no, gorunum, video, yol, sure_sn, izlenen_sn, oynatma_sn, son_sn)
  values (v_no, v_g, p_video, left(coalesce(p_yol, ''), 160), v_su, v_iz, v_oy, v_sn)
  on conflict (ogrenci_no, gorunum, video) do update
    set yol        = excluded.yol,
        sure_sn    = coalesce(excluded.sure_sn, v.sure_sn),
        izlenen_sn = greatest(v.izlenen_sn, excluded.izlenen_sn),
        oynatma_sn = least(v.oynatma_sn + excluded.oynatma_sn, 100 * 3600),
        son_sn     = coalesce(excluded.son_sn, v.son_sn),
        acilis     = v.acilis + case when v.son < now() - interval '6 hours' then 1 else 0 end,
        son        = now();
end $$;

revoke all on function public.video_izleme_kaydet(text, text, text, text, int, int, int, int) from public;
grant execute on function public.video_izleme_kaydet(text, text, text, text, int, int, int, int) to anon, service_role;
notify pgrst, 'reload schema';   -- yeni işlevi PostgREST görsün (16.12.2026: unutulunca canlıda 404 döndü)
