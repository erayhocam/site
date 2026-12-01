-- 📊 Öğretmen sayfası · Sınav analizi (erayhocam.com/ogretmen). Veli veritabanında çalışır; yeniden çalıştırılabilir.
--   docker exec -i <veli-db> psql -U postgres -d veli -v ON_ERROR_STOP=1 < analiz_sema.sql
-- Hesap sunucuda yapılır; tarayıcıya yalnız özet gider (PIN yok). Kaynak: "Sonuçlar"."Kazanımlar" JSON'u
--   denemeler[] (deneme sınavları), kazanimlar[] + gecmis[] (kazanım takip / optik sınavlar), donem_raporu.kazanimlar[] (yazılı).
-- _sinav_analizi() yalnız sunucu içi (anon çağıramaz); ogretmen_sinav_analizi(p_token) öğretmen oturumunu denetleyip onu döndürür.

create or replace function public._dizi(j jsonb) returns jsonb language sql immutable as $$
  select case when jsonb_typeof(j) = 'array' then j else '[]'::jsonb end
$$;
create or replace function public._sayi(t text) returns numeric language sql immutable as $$
  select case when t ~ '^-?[0-9]+(\.[0-9]+)?$' then t::numeric end
$$;

create or replace function public._sinav_analizi() returns json
language sql stable security definer set search_path = public as $$
  with og as (
    select ltrim(s."Öğrenci No", '0') as no, s."Ad Soyad" as ad,
           case when jsonb_typeof(s."Kazanımlar") = 'object' then s."Kazanımlar" else '{}'::jsonb end as k
      from public."Sonuçlar" s where coalesce(s."Öğrenci No", '') <> ''),
  ogs as (select no, ad, k, public._sinif(k) as sube from og),
  o2 as (select * from ogs where sube ~ '^[0-9]{1,2}[A-ZÇĞİÖŞÜ]$'),
  -- denemeler (öğrenci × deneme)
  den as (
    select o2.no, o2.ad, o2.sube, e->>'id' as id, e->>'ad' as dad, public._sayi(e->>'sira') as sira, e->>'tarih' as tarih,
           coalesce(e->>'katildi', 'false') = 'true' as katildi, public._sayi(e->>'net') as net,
           public._sayi(e->>'dogru') as dogru, public._sayi(e->>'yanlis') as yanlis, public._sayi(e->>'bos') as bos,
           public._sayi(e->>'okul_ort') as okul_ort, e->'sorular' as sorular
      from o2, jsonb_array_elements(public._dizi(o2.k->'denemeler')) e where coalesce(e->>'id', '') <> ''),
  d_sube as (
    select id, sube, max(dad) as ad, max(sira) as sira, max(tarih) as tarih, max(okul_ort) as okul_ort,
           count(*) as mevcut, count(*) filter (where katildi) as giren, round(avg(net) filter (where katildi), 2) as ort
      from den group by id, sube),
  -- konu bazında: o konuda en az bir yanlış/boş bırakan öğrenci sayısı / o konudan soru gelen öğrenci sayısı
  d_soru as (
    select den.no, den.sube, den.id, den.dad, q->>'kazanim' as konu, q->>'sonuc' as sonuc
      from den, jsonb_array_elements(public._dizi(den.sorular)) q where den.katildi and coalesce(q->>'kazanim', '') <> ''),
  d_konu as (
    select sube, 'deneme'::text as kaynak, max(dad) as sinav, konu,
           count(distinct no) as ogrenci, count(distinct no) filter (where sonuc is distinct from 'dogru') as hatali
      from d_soru group by sube, id, konu),
  op as (
    select o2.no, o2.sube, coalesce(o2.k->>'sinav', 'Kazanım takip sınavı') as sinav, o2.k->'kazanimlar' as kz from o2 where jsonb_typeof(o2.k->'kazanimlar') = 'array'
    union all
    select o2.no, o2.sube, coalesce(g->>'sinav', 'Kazanım takip sınavı'), g->'kazanimlar'
      from o2, jsonb_array_elements(public._dizi(o2.k->'gecmis')) g where jsonb_typeof(g) = 'object'),
  o_konu as (
    select sube, 'optik'::text as kaynak, sinav, coalesce(x->>'kazanim', x->>'unite') as konu,
           count(distinct no) as ogrenci,
           count(distinct no) filter (where coalesce(public._sayi(x->>'yanlis'), 0) + coalesce(public._sayi(x->>'bos'), 0) > 0) as hatali
      from op, jsonb_array_elements(public._dizi(op.kz)) x where coalesce(x->>'kazanim', x->>'unite', '') <> ''
     group by sube, sinav, coalesce(x->>'kazanim', x->>'unite')),
  -- yazılı (dönem raporu) kazanımları
  r as (
    select o2.sube, x->>'ad' as ad, x->>'kod' as kod, count(*) as n, round(avg(public._sayi(x->>'yuzde'))) as ort
      from o2, jsonb_array_elements(public._dizi(o2.k->'donem_raporu'->'kazanimlar')) x where coalesce(x->>'ad', '') <> ''
     group by o2.sube, x->>'ad', x->>'kod'),
  -- dikkat: son denemeye katılmadı / son denemede İngilizce bölümü boş / katıldığı son iki denemede net 2 ya da daha çok düştü
  -- ("net düşük" ölçütü yok: düşük ortalamalı şubelerde neredeyse herkesi kapsıyordu)
  son_den as (select left(sube, 1) as sinif, max(sira) as sira from den group by 1),
  st as (
    select den.no, den.ad, den.sube,
           json_agg(json_build_object('ad', den.dad, 'net', den.net, 'katildi', den.katildi) order by den.sira) as liste,
           (array_agg(den.net order by den.sira desc) filter (where den.katildi))[1] as son_net,
           (array_agg(den.net order by den.sira desc) filter (where den.katildi))[2] as onceki_net,
           bool_or(not den.katildi and den.sira = sd.sira) as son_katilmadi,
           bool_or(den.katildi and coalesce(den.dogru, 0) + coalesce(den.yanlis, 0) = 0 and den.sira = sd.sira) as son_bos
      from den join son_den sd on sd.sinif = left(den.sube, 1)
     group by den.no, den.ad, den.sube)
  select json_build_object(
    'denemeler', (select coalesce(json_agg(d order by d.sira, d.sube), '[]') from d_sube d),
    'konular', (select coalesce(json_agg(x order by x.hatali::numeric / greatest(x.ogrenci, 1) desc, x.hatali desc), '[]')
                  from (select * from d_konu union all select * from o_konu) x where x.hatali > 0),
    'rapor', (select coalesce(json_agg(r order by r.sube, r.ort), '[]') from r),
    'dikkat', (select coalesce(json_agg(st order by st.sube, st.ad), '[]') from st
                where son_katilmadi or son_bos or (son_net - onceki_net <= -2)),
    'subeler', (select coalesce(json_agg(s order by s), '[]') from (select distinct sube as s from o2) z),
    'hazirlanma', now())
$$;

create or replace function public.ogretmen_sinav_analizi(p_token text) returns json
language plpgsql volatile security definer set search_path = public as $$
begin
  if not public._ogretmen(p_token) then return null; end if;
  return public._sinav_analizi();
end $$;

revoke all on function public._dizi(jsonb), public._sayi(text), public._sinav_analizi() from public, anon;
revoke all on function public.ogretmen_sinav_analizi(text) from public;
grant execute on function public.ogretmen_sinav_analizi(text) to anon;
notify pgrst, 'reload schema';
