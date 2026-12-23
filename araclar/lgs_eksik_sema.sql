-- 🎯 LGS sonrası "Eksiğini çalış" (lgs/eksik.js, 23.12.2026): öğretmen LGS sayfası için özet.
-- Kayıtlar calisma_kayit içinde: etkinlik 'eksik', oge '<kel|dil>-<set id>'. Tablo değişikliği yok; yeniden çalıştırılabilir.
create or replace function public.lgs_ogretmen_eksik(p_token text, p_sinif int) returns json
language plpgsql volatile security definer set search_path = public as $$
begin
  if not public._ogretmen(p_token) then return null; end if;
  return coalesce((select json_agg(x order by x.no, x.hafta, x.son) from (
    select z.ogrenci_no as no, z.hafta, k.tema, split_part(k.oge, '-', 1) as tur, count(*) as kez,
           max(round(100.0 * k.dogru / nullif(k.toplam, 0))) as en_iyi, max(k.zaman) as son
      from public.lgs_set z
      join public.calisma_kayit k on k.ogrenci_no = z.ogrenci_no and k.etkinlik = 'eksik' and k.oge in ('kel-' || z.id, 'dil-' || z.id)
     where z.sinif = p_sinif and z.bitti is not null
     group by z.ogrenci_no, z.hafta, k.tema, split_part(k.oge, '-', 1)) x), '[]'::json);
end $$;
revoke all on function public.lgs_ogretmen_eksik(text, int) from public;
grant execute on function public.lgs_ogretmen_eksik(text, int) to anon, service_role;
notify pgrst, 'reload schema';
