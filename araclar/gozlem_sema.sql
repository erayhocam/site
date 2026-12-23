-- =====================================================================
-- Öğretmen simülasyonu: "veli gözünden / öğrenci gözünden" (05.12.2026).
-- Öğretmen sayfasından gerçek bir öğrencinin oturumu açılır; site o öğrencinin ve velisinin gördüğü gibi görünür.
--
-- * Oturum ogrenci_oturum'da gozlem = true, 4 saat geçerli; öğretmen anahtarıyla açılır (PIN gerekmez, veli_denemeleri'ne yazılmaz).
-- * HİÇBİR ŞEY KAYDEDİLMEZ: gözlem anahtarıyla gelen istekte _ogrenci() 'eh.gozlem' işaretini koyar; öğrenci verisi ve
--   giriş kaydı tutan tablolardaki gozlem_engel tetikleyicisi yazmayı reddeder (oturum_iz, calisma_kayit, LGS, tekrar …).
-- * gozlem_cagir(fn, args): sayfa (/ortak/oturum.js) gözlemdeyken öğrenci işlevlerini bunun üstünden çağırır. İşlev bir alt
--   işlemde çalışır, sonucu döner, yaptığı her değişiklik geri alınır: LGS'de setin hazırlanması, "Başla" vb. ekranda görünür
--   ama veritabanında iz kalmaz.
-- * Ödev kutusu gözlem anahtarını kabul etmez (odev_oturum_kontrol boş döner): simülasyonda ödev gönderilemez.
--
-- Yeniden çalıştırılabilir. DİKKAT: calisma_sema.sql (_ogrenci'yi eski hâline döndürür) ya da tek_giris_sema.sql
-- (odev_oturum_kontrol'ü eski hâline döndürür) yeniden çalışırsa bu dosya da sonra yeniden çalıştırılmalı.
-- =====================================================================
\set ON_ERROR_STOP on

alter table public.ogrenci_oturum add column if not exists gozlem boolean not null default false;

-- Oturumdan öğrenci no (calisma_sema.sql'deki aynı işlev + gözlem): gözlem oturumu 4 saat geçerli ve işlemi "gözlem" diye işaretler
create or replace function public._ogrenci(p_token text) returns text
language plpgsql volatile security definer set search_path = public as $$
declare v_no text; v_gozlem boolean;
begin
  update public.ogrenci_oturum set son = now()
   where token_ozet = public._ozet(p_token)
     and case when gozlem then olusturma > now() - interval '4 hours' else son > now() - interval '60 days' end
   returning ogrenci_no, gozlem into v_no, v_gozlem;
  if v_gozlem then perform set_config('eh.gozlem', '1', true); end if;   -- yalnız bu işlem boyunca
  return v_no;
end $$;

-- Yazma engeli: gözlem işlemi (gozlem_cagir'ın geri alınan alt işlemi dışında) bu tablolara yazamaz
create or replace function public._gozlem_engel() returns trigger
language plpgsql as $$
begin
  if current_setting('eh.gozlem', true) = '1' and coalesce(current_setting('eh.kuru', true), '') <> '1' then
    raise exception 'simülasyon oturumu: kayıt yapılmaz' using errcode = 'EH001';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;

do $$
declare t text;
begin
  foreach t in array array['calisma_kayit', 'kelime_tekrar', 'dilbilgisi_tekrar', 'oturum_iz', 'veli_girisleri', 'veli_denemeleri',
                           'lgs_katilimci', 'lgs_set', 'lgs_cevap', 'ziyaret', 'misafir_kayit', 'video_izleme', 'cevrimici', 'hazirlik_sonuc'] loop
    if to_regclass('public.' || t) is not null then
      execute format('drop trigger if exists gozlem_engel on public.%I', t);
      execute format('create trigger gozlem_engel before insert or update or delete on public.%I for each row execute function public._gozlem_engel()', t);
    end if;
  end loop;
end $$;

-- Öğretmen: bir öğrencinin gözlem oturumunu aç → {token, ad, ad_soyad, sinif}; öğretmen anahtarı geçersizse null
create or replace function public.ogretmen_gozlem(p_token text, p_no text) returns json
language plpgsql volatile security definer set search_path = public as $$
declare
  v_no  text := ltrim(trim(coalesce(p_no, '')), '0');
  v_row public."Sonuçlar";
  v_tok text;
begin
  if not public._ogretmen(p_token) then return null; end if;
  select * into v_row from public."Sonuçlar" where ltrim("Öğrenci No", '0') = v_no limit 1;
  if v_row.id is null then return json_build_object('hata', 'yok'); end if;
  delete from public.ogrenci_oturum where gozlem and olusturma < now() - interval '4 hours';
  v_tok := encode(gen_random_bytes(24), 'hex');
  insert into public.ogrenci_oturum (token_ozet, ogrenci_no, gozlem) values (public._ozet(v_tok), v_no, true);
  return json_build_object('token', v_tok, 'ad', split_part(trim(coalesce(v_row."Ad Soyad", '')), ' ', 1),
                           'ad_soyad', trim(coalesce(v_row."Ad Soyad", '')), 'sinif', public._sinif(v_row."Kazanımlar"));
end $$;

-- Dene ve geri al: öğrenci işlevini p_args (PostgREST gövdesiyle aynı JSON) ile çağırır, sonucu döner, değişiklikleri geri alır.
-- Çağıranın yetkisiyle çalışır (security invoker): anon'un çağıramadığı bir işlevi bu yolla da çağıramaz.
create or replace function public.gozlem_cagir(p_fn text, p_args jsonb default '{}') returns json
language plpgsql volatile set search_path = public as $$
declare
  f       record;
  v_bulundu boolean := false;
  v_arg   text;
  v_sql   text;
  v_sonuc json;
begin
  p_args := coalesce(p_args, '{}'::jsonb);
  if p_fn !~ '^[a-z][a-z0-9_]*$' or p_fn like 'ogretmen%' or p_fn like 'lgs_ogretmen%' or p_fn like 'lgs_deneme%'
     or p_fn in ('gozlem_cagir', 'ogrenci_giris', 'ogrenci_cikis') then
    raise exception 'gozlem_cagir: izin yok (%)', p_fn using errcode = '42501';
  end if;
  -- aynı adlı işlevlerden, gövdedeki bütün anahtarları parametre olarak alan ilki
  for f in select p.oid, p.proretset, p.prorettype, p.pronargs, p.proargnames, p.proargtypes
             from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = p_fn order by p.pronargs loop
    if not exists (select 1 from jsonb_object_keys(p_args) k where not (k = any (coalesce(f.proargnames[1:f.pronargs], '{}'::text[])))) then
      v_bulundu := true; exit;
    end if;
  end loop;
  if not v_bulundu then raise exception 'gozlem_cagir: işlev yok (%)', p_fn using errcode = '42883'; end if;

  select string_agg(format('%I => ($1%s%L)::%s', x.n, case when x.t in ('json'::regtype, 'jsonb'::regtype) then '->' else '->>' end, x.n, x.t::text), ', ')
    into v_arg
    from (select f.proargnames[i] as n, f.proargtypes[i - 1]::regtype as t
            from generate_series(1, f.pronargs) i) x
   where p_args ? x.n;
  v_arg := coalesce(v_arg, '');
  v_sql := case when f.proretset then format('select coalesce(json_agg(x), ''[]''::json) from public.%I(%s) x', p_fn, v_arg)
                when f.prorettype = 'void'::regtype then format('select null::json from public.%I(%s)', p_fn, v_arg)
                else format('select to_json(public.%I(%s))', p_fn, v_arg) end;
  begin
    perform set_config('eh.kuru', '1', true);
    execute v_sql into v_sonuc using p_args;
    raise exception 'geri al' using errcode = 'EH002';   -- alt işlemi geri al (eh.kuru da geri döner)
  exception when sqlstate 'EH002' then null;
  end;
  return v_sonuc;
end $$;

-- Ödev kutusu: gözlem anahtarıyla ödev oturumu açılmaz (tek_giris_sema.sql'deki aynı işlev + gözlem denetimi)
create or replace function public.odev_oturum_kontrol(p_token text)
returns table(no text, ad text, sinif text) language plpgsql volatile security definer set search_path = public as $$
declare v_no text := public._ogrenci(p_token);
begin
  if v_no is null or current_setting('eh.gozlem', true) = '1' then return; end if;
  return query select ltrim(s."Öğrenci No", '0'), s."Ad Soyad",
         nullif(replace(coalesce(s."Kazanımlar"->'donem_raporu'->>'sinif', s."Kazanımlar"->>'sinif', ''), '/', ''), '')
    from public."Sonuçlar" s where ltrim(s."Öğrenci No", '0') = v_no limit 1;
end $$;
revoke all on function public.odev_oturum_kontrol(text) from public, anon, service_role;
do $$ begin if exists (select 1 from pg_roles where rolname = 'odev_kutu') then
  grant execute on function public.odev_oturum_kontrol(text) to odev_kutu; end if; end $$;

revoke all on function public._gozlem_engel() from public;
revoke all on function public.ogretmen_gozlem(text, text) from public;
revoke all on function public.gozlem_cagir(text, jsonb) from public;
grant execute on function public.ogretmen_gozlem(text, text) to anon, service_role;
grant execute on function public.gozlem_cagir(text, jsonb) to anon, service_role;
notify pgrst, 'reload schema';
