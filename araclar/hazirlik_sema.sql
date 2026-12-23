-- 📝 Hazırlık sınavı sonuçları (23.12.2026): erayhocam.com/sinav/<kod>/ ekranda çözülünce sonuç kaydedilir. Yeniden çalıştırılabilir.
--   docker exec -i <veli-db> psql -U postgres -d veli -v ON_ERROR_STOP=1 < hazirlik_sema.sql
-- gozlem_sema.sql'den SONRA. calisma_sema.sql bütün anon yetkilerini sıfırlar; ondan sonra bu dosya da yeniden çalıştırılmalı.
-- Öğrencinin YAZDIĞI cevap saklanmaz; alt soru başına yalnız durum harfi tutulur (cevap sütunu, sorular | ile ayrılır):
--   d doğru · y yanlış · b boş · k kendini değerlendirecek (yazma sorusu) · . henüz kontrol etmedi
-- Durum İLK kontroldeki cevaba göredir: doğrusunu gördükten sonra düzeltilen cevap puanı yükseltmez (sinav-hazirlik/cevapla.js).
-- bakilan: "Cevabı göster"e kontrolden ÖNCE bastığı sorular (1'den başlar).
\set ON_ERROR_STOP on

create table if not exists public.hazirlik_sonuc (
  ogrenci_no  text not null,
  kod         text not null,                -- 6-y2s1 …
  deneme      text not null,                -- tarayıcının ürettiği rastgele kimlik; "Baştan çöz" yenisini açar
  gorunum     text not null default 'ogrenci',
  puan        smallint not null default 0,
  dogru       smallint not null default 0,
  yanlis      smallint not null default 0,
  bos         smallint not null default 0,
  bekliyor    smallint not null default 0,
  cevap       text not null default '',
  bakilan     smallint[] not null default '{}',
  basladi     timestamptz not null default now(),
  guncel      timestamptz not null default now(),
  bitti       timestamptz,                  -- bütün sorular ilk kez kontrol edilince
  primary key (ogrenci_no, kod, deneme)
);
alter table public.hazirlik_sonuc enable row level security;
revoke all on table public.hazirlik_sonuc from public, anon;
grant all on public.hazirlik_sonuc to service_role;
drop trigger if exists gozlem_engel on public.hazirlik_sonuc;
create trigger gozlem_engel before insert or update or delete on public.hazirlik_sonuc for each row execute function public._gozlem_engel();

create or replace function public.hazirlik_kaydet(p_token text, p_kod text, p_deneme text, p_puan int, p_cevap text, p_bakilan jsonb default '[]', p_gorunum text default 'ogrenci')
returns boolean language plpgsql volatile security definer set search_path = public as $$
declare
  v_no text := public._ogrenci(p_token);
  v_h  text := replace(coalesce(p_cevap, ''), '|', '');
  v_b  smallint[];
  n    int := length(v_h);
begin
  if v_no is null then return null; end if;
  if coalesce(p_kod, '') !~ '^[5-8]-[a-z0-9]{1,8}$' or coalesce(p_deneme, '') !~ '^[0-9a-f]{16}$' or coalesce(p_cevap, '') !~ '^[dybk.|]{1,160}$'
     or v_h !~ '[dyk]' then return false; end if;      -- hiç cevap yazmadan "Sonucumu gör" kaydedilmez
  if not exists (select 1 from public.hazirlik_sonuc where ogrenci_no = v_no and kod = p_kod and deneme = p_deneme)
     and (select count(*) from public.hazirlik_sonuc where ogrenci_no = v_no and kod = p_kod) >= 20 then return false; end if;
  select coalesce(array_agg(distinct x::smallint order by x::smallint), '{}') into v_b
    from jsonb_array_elements_text(case when jsonb_typeof(p_bakilan) = 'array' then p_bakilan else '[]'::jsonb end) x where x ~ '^[1-9][0-9]?$';
  insert into public.hazirlik_sonuc as h (ogrenci_no, kod, deneme, gorunum, puan, dogru, yanlis, bos, bekliyor, cevap, bakilan, bitti)
  values (v_no, p_kod, p_deneme, case when p_gorunum = 'veli' then 'veli' else 'ogrenci' end, greatest(0, least(100, coalesce(p_puan, 0))),
          n - length(replace(v_h, 'd', '')), n - length(replace(v_h, 'y', '')), n - length(replace(v_h, 'b', '')), n - length(replace(v_h, 'k', '')),
          p_cevap, v_b, case when position('.' in v_h) = 0 then now() end)
  on conflict (ogrenci_no, kod, deneme) do update
     set puan = excluded.puan, dogru = excluded.dogru, yanlis = excluded.yanlis, bos = excluded.bos, bekliyor = excluded.bekliyor,
         cevap = excluded.cevap, bakilan = excluded.bakilan, guncel = now(), bitti = coalesce(h.bitti, excluded.bitti)
   where (h.cevap, h.bakilan, h.puan) is distinct from (excluded.cevap, excluded.bakilan, excluded.puan);   -- sayfayı yalnız açmak "son çalışma" saatini değiştirmez
  return true;
end $$;

-- Öğrenci: bitirdiği sınavlar (ana sayfadaki Bugün kartı; başka cihazda bitirdiği de görünsün)
create or replace function public.hazirlik_benim(p_token text) returns json
language plpgsql volatile security definer set search_path = public as $$
declare v_no text := public._ogrenci(p_token);
begin
  if v_no is null then return null; end if;
  return coalesce((select json_agg(x order by x.bitti) from (
      select kod, min(bitti) as bitti, (min(bitti) at time zone 'Europe/Istanbul')::date = public._bugun() as bugun
        from public.hazirlik_sonuc where ogrenci_no = v_no and bitti is not null group by kod) x), '[]'::json);
end $$;

-- Öğretmen: bütün öğrenciler + denemeleri (eskiden yeniye)
create or replace function public.ogretmen_hazirlik(p_token text) returns json
language plpgsql volatile security definer set search_path = public as $$
begin
  if not public._ogretmen(p_token) then return null; end if;
  return (
    with s as (select distinct on (ltrim(o."Öğrenci No", '0')) ltrim(o."Öğrenci No", '0') as no, o."Ad Soyad" as ad, public._sinif(o."Kazanımlar") as sinif
                 from public."Sonuçlar" o where coalesce(o."Öğrenci No", '') <> '' order by 1),
         h as (select ltrim(ogrenci_no, '0') as no,
                      json_agg(json_build_object('kod', kod, 'gorunum', gorunum, 'puan', puan, 'd', dogru, 'y', yanlis, 'b', bos, 'k', bekliyor,
                        'cevap', cevap, 'bakilan', bakilan, 'basladi', basladi, 'guncel', guncel, 'bitti', bitti) order by basladi) as l
                 from public.hazirlik_sonuc group by 1)
    select coalesce(json_agg(json_build_object('no', s.no, 'ad', s.ad, 'sinif', s.sinif, 'l', coalesce(h.l, '[]'::json)) order by s.sinif, s.ad), '[]'::json)
      from s left join h on h.no = s.no where s.no <> '9999');
end $$;

revoke all on function public.hazirlik_kaydet(text, text, text, int, text, jsonb, text), public.hazirlik_benim(text), public.ogretmen_hazirlik(text) from public;
grant execute on function public.hazirlik_kaydet(text, text, text, int, text, jsonb, text), public.hazirlik_benim(text), public.ogretmen_hazirlik(text) to anon, service_role;
notify pgrst, 'reload schema';
