-- 🧠 Alıştırmalar · Kelime tekrarı (aralıklı tekrar; erayhocam.com/calisma/#/tekrar). Veli veritabanında çalışır; yeniden çalıştırılabilir.
--   docker exec -i <veli-db> psql -U postgres -d veli -v ON_ERROR_STOP=1 < tekrar_sema.sql
-- Öğrencinin yanlış yaptığı kelime "kutu 1"e girer, ertesi gün sorulur. Doğru bildikçe kutu ilerler ve aralık uzar:
--   kutu 2 → 3 gün, kutu 3 → 7 gün, kutu 4 → 14 gün, kutu 5 → 30 gün; kutu 5'te de bilirse kutu 6 = öğrenildi (bir daha sorulmaz).
--   Yanlışta kutu 1'e (1 gün) döner. Alıştırmada yeniden yanlış yapılan öğrenilmiş kelime de kutu 1'e döner.
-- Tabloya doğrudan erişim yok; öğrenci yalnız kendi oturumuyla (ogrenci_giris belirteci) bu işlevleri çağırır. Misafirde aynısı tarayıcıda (localStorage).

create table if not exists public.kelime_tekrar (
  ogrenci_no text not null,
  tema       text not null,
  kelime     text not null,
  anlam      text not null default '',
  kutu       smallint not null default 1,
  sonraki    date not null,
  guncel     timestamptz not null default now(),
  primary key (ogrenci_no, tema, kelime)
);
create index if not exists kelime_tekrar_sira on public.kelime_tekrar (ogrenci_no, sonraki);
alter table public.kelime_tekrar enable row level security;
revoke all on table public.kelime_tekrar from public, anon;

create or replace function public._bugun() returns date language sql stable as $$ select (now() at time zone 'Europe/Istanbul')::date $$;
create or replace function public._dizi(j jsonb) returns jsonb language sql immutable as $$
  select case when jsonb_typeof(j) = 'array' then j else '[]'::jsonb end
$$;

-- yanlış yapılan kelimeler kutuya (en çok 40): [[ingilizce, türkçe], …]
create or replace function public.tekrar_ekle(p_token text, p_tema text, p_kelimeler jsonb) returns int
language plpgsql volatile security definer set search_path = public as $$
declare v_no text := public._ogrenci(p_token); n int;
begin
  if v_no is null then return null; end if;
  insert into public.kelime_tekrar (ogrenci_no, tema, kelime, anlam, kutu, sonraki)
  select distinct on (left(x->>0, 120)) v_no, left(coalesce(p_tema, ''), 10), left(x->>0, 120), left(coalesce(x->>1, ''), 200), 1, public._bugun() + 1
    from (select x from jsonb_array_elements(public._dizi(p_kelimeler)) x limit 40) y
   where coalesce(trim(x->>0), '') <> '' and coalesce(p_tema, '') ~ '^[0-9]{1,2}-[0-9]{1,2}$'
  on conflict (ogrenci_no, tema, kelime) do update set kutu = 1, sonraki = excluded.sonraki, anlam = excluded.anlam, guncel = now();
  get diagnostics n = row_count;
  return n;
end $$;

-- bugün sorulacaklar (en çok 30) + kutu sayıları
create or replace function public.tekrar_listesi(p_token text) returns json
language plpgsql volatile security definer set search_path = public as $$
declare v_no text := public._ogrenci(p_token);
begin
  if v_no is null then return null; end if;
  return json_build_object(
    'bugun', public._bugun(),
    'sira', coalesce((select json_agg(x) from (
        select tema, kelime, anlam, kutu from public.kelime_tekrar
         where ogrenci_no = v_no and kutu <= 5 and sonraki <= public._bugun()
         order by sonraki, kutu, guncel limit 30) x), '[]'::json),
    'bekleyen', (select count(*) from public.kelime_tekrar where ogrenci_no = v_no and kutu <= 5 and sonraki <= public._bugun()),
    'kutular', coalesce((select json_object_agg(kutu, n) from (select kutu, count(*) n from public.kelime_tekrar where ogrenci_no = v_no group by kutu) k), '{}'::json),
    'yakin', (select min(sonraki) from public.kelime_tekrar where ogrenci_no = v_no and kutu <= 5 and sonraki > public._bugun()));
end $$;

-- tekrar testinin sonuçları: [{tema, kelime, dogru, yakin}] (yalnız bugün sırası gelmiş kelimeler işlenir)
create or replace function public.tekrar_sonuc(p_token text, p_sonuclar jsonb) returns json
language plpgsql volatile security definer set search_path = public as $$
declare v_no text := public._ogrenci(p_token); r record; ilerledi int := 0; geri int := 0; ogrenildi int := 0; yakin int := 0; k int;
begin
  if v_no is null then return null; end if;
  -- yakin = "neredeyse doğru" (yazma sorusunda tek harf hatası, 19.12.2026): kutu değişmez, yarın yeniden sorulur
  for r in select x->>'tema' as tema, x->>'kelime' as kelime, coalesce(x->>'dogru', 'false') = 'true' as dogru,
                  coalesce(x->>'yakin', 'false') = 'true' as yakin
             from (select x from jsonb_array_elements(public._dizi(p_sonuclar)) x limit 40) y loop
    update public.kelime_tekrar set
        kutu = case when r.dogru then least(kutu + 1, 6) when r.yakin then kutu else 1 end,
        sonraki = public._bugun() + case when not r.dogru then 1
                    else case least(kutu + 1, 6) when 2 then 3 when 3 then 7 when 4 then 14 when 5 then 30 else 3650 end end,
        guncel = now()
     where ogrenci_no = v_no and tema = r.tema and kelime = r.kelime and kutu <= 5 and sonraki <= public._bugun()
     returning kutu into k;
    if found then
      if r.dogru then if k = 6 then ogrenildi := ogrenildi + 1; else ilerledi := ilerledi + 1; end if;
      elsif r.yakin then yakin := yakin + 1; else geri := geri + 1; end if;
    end if;
  end loop;
  return json_build_object('ilerledi', ilerledi, 'geri', geri, 'ogrenildi', ogrenildi, 'yakin', yakin);
end $$;

revoke all on function public._bugun(), public._dizi(jsonb) from public, anon;
revoke all on function public.tekrar_ekle(text, text, jsonb), public.tekrar_listesi(text), public.tekrar_sonuc(text, jsonb) from public;
grant execute on function public.tekrar_ekle(text, text, jsonb), public.tekrar_listesi(text), public.tekrar_sonuc(text, jsonb) to anon;
grant all on table public.kelime_tekrar to service_role;
notify pgrst, 'reload schema';
