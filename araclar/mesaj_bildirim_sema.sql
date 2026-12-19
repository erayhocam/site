-- 📬 Öğrenci cevabı bildirimi (19.12.2026): öğrenci/veli öğretmenin mesajına yazılı cevap verince ya da kendiliğinden
--    "Eray Hocam'a yaz" deyince (yon 'ogrenci') öğretmene mail.
-- Maili ödev kutusu sunucusu (odev.erayhocam.com) atar; bu işlevi YALNIZ odev_kutu rolü çağırır (sitenin REST ucundan çağrılamaz).
--   odev_mesaj_cevaplari(p_son) → p_son'dan sonra yazılmış cevaplar (en çok 50), eskiden yeniye.
-- mesaj_sema.sql'den sonra çalıştırılır (ogrenci_mesaj tablosu orada).
drop function if exists public.odev_mesaj_cevaplari(timestamptz);
create function public.odev_mesaj_cevaplari(p_son timestamptz)
returns table(id bigint, ad text, sinif text, cevap text, cevap_zaman timestamptz, gorunum text, metin text, yon text)
language sql stable security definer set search_path = public as $$
  select m.id, s.ad, s.sinif, m.cevap, m.cevap_zaman, m.cevap_gorunum, m.metin, m.yon
    from public.ogrenci_mesaj m
    left join lateral (select o."Ad Soyad" as ad, public._sinif(o."Kazanımlar") as sinif from public."Sonuçlar" o
                        where ltrim(o."Öğrenci No", '0') = m.ogrenci_no limit 1) s on true
   where m.cevap is not null and m.cevap_zaman > p_son
   order by m.cevap_zaman
   limit 50;
$$;
revoke all on function public.odev_mesaj_cevaplari(timestamptz) from public, anon, service_role;
do $$ begin if exists (select 1 from pg_roles where rolname = 'odev_kutu') then
  grant execute on function public.odev_mesaj_cevaplari(timestamptz) to odev_kutu; end if; end $$;
