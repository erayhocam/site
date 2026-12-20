-- 🧠 Dil bilgisi tekrarı ("Yanlışlarım" kutusu, öneri Y6, 20.12.2026). Veli veritabanında çalışır; yeniden çalıştırılabilir.
--   docker exec -i <veli-db> psql -U postgres -d veli -v ON_ERROR_STOP=1 < dilbilgisi_tekrar_sema.sql
-- Konu sayfasındaki "Hızlı kontrol" sorusunda ilk denemede yanlış yapan öğrencinin sorusu "kutu 1"e girer, ertesi gün
-- /calisma/#/tekrar'da yeniden sorulur. Doğru bildikçe: kutu 2 → 3 gün, kutu 3 → 7 gün; kutu 3'te de bilirse kutu 4 = öğrenildi.
-- Yanlışta kutu 1'e (1 gün) döner. Soru, metniyle (gramer.json "quick" q) tanınır: sıra değişse de bulunur.
-- Tabloya doğrudan erişim yok; öğrenci yalnız kendi oturumuyla bu işlevleri çağırır. Misafirde aynısı tarayıcıda (localStorage eh-cl-gtekrar).
-- Notlara, sıralamaya, öğretmen raporlarına girmez.
\set ON_ERROR_STOP on

create table if not exists public.dilbilgisi_tekrar (
  ogrenci_no text not null,
  tema       text not null,              -- "5-1"
  soru       text not null,              -- gramer.json quick[].q (en çok 300 harf)
  kutu       smallint not null default 1,
  sonraki    date not null,
  guncel     timestamptz not null default now(),
  primary key (ogrenci_no, tema, soru)
);
create index if not exists dilbilgisi_tekrar_sira on public.dilbilgisi_tekrar (ogrenci_no, sonraki);
alter table public.dilbilgisi_tekrar enable row level security;
revoke all on table public.dilbilgisi_tekrar from public, anon;

-- yanlış yapılan soru kutuya (aynı soru zaten varsa kutu 1'e döner)
create or replace function public.dilbilgisi_tekrar_ekle(p_token text, p_tema text, p_soru text) returns int
language plpgsql volatile security definer set search_path = public as $$
declare v_no text := public._ogrenci(p_token);
begin
  if v_no is null then return null; end if;
  if coalesce(p_tema, '') !~ '^[0-9]{1,2}-[0-9]{1,2}$' or coalesce(trim(p_soru), '') = '' then return 0; end if;
  if (select count(*) from public.dilbilgisi_tekrar where ogrenci_no = v_no) >= 400 then return 0; end if;   -- taşma koruması
  insert into public.dilbilgisi_tekrar (ogrenci_no, tema, soru, kutu, sonraki)
  values (v_no, p_tema, left(p_soru, 300), 1, public._bugun() + 1)
  on conflict (ogrenci_no, tema, soru) do update set kutu = 1, sonraki = excluded.sonraki, guncel = now();
  return 1;
end $$;

-- bugün sorulacaklar (en çok 20) + kutu sayıları
create or replace function public.dilbilgisi_tekrar_listesi(p_token text) returns json
language plpgsql volatile security definer set search_path = public as $$
declare v_no text := public._ogrenci(p_token);
begin
  if v_no is null then return null; end if;
  return json_build_object(
    'bugun', public._bugun(),
    'sira', coalesce((select json_agg(x) from (
        select tema, soru, kutu from public.dilbilgisi_tekrar
         where ogrenci_no = v_no and kutu <= 3 and sonraki <= public._bugun()
         order by sonraki, kutu, guncel limit 20) x), '[]'::json),
    'bekleyen', (select count(*) from public.dilbilgisi_tekrar where ogrenci_no = v_no and kutu <= 3 and sonraki <= public._bugun()),
    'kutular', coalesce((select json_object_agg(kutu, n) from (select kutu, count(*) n from public.dilbilgisi_tekrar where ogrenci_no = v_no group by kutu) k), '{}'::json),
    'yakin', (select min(sonraki) from public.dilbilgisi_tekrar where ogrenci_no = v_no and kutu <= 3 and sonraki > public._bugun()));
end $$;

-- tekrarın sonuçları: [{tema, soru, dogru} | {tema, soru, sil: true}] (yalnız bugün sırası gelmiş sorular işlenir)
create or replace function public.dilbilgisi_tekrar_sonuc(p_token text, p_sonuclar jsonb) returns json
language plpgsql volatile security definer set search_path = public as $$
declare v_no text := public._ogrenci(p_token); r record; ilerledi int := 0; geri int := 0; ogrenildi int := 0; k int;
begin
  if v_no is null then return null; end if;
  for r in select x->>'tema' as tema, left(x->>'soru', 300) as soru, coalesce(x->>'dogru', 'false') = 'true' as dogru,
                  coalesce(x->>'sil', 'false') = 'true' as sil
             from (select x from jsonb_array_elements(public._dizi(p_sonuclar)) x limit 30) y loop
    if r.sil then   -- soru sitede artık yok (metni değişti ya da kaldırıldı): kutudan silinir, sayılmaz
      delete from public.dilbilgisi_tekrar where ogrenci_no = v_no and tema = r.tema and soru = r.soru;
      continue;
    end if;
    update public.dilbilgisi_tekrar set
        kutu = case when r.dogru then least(kutu + 1, 4) else 1 end,
        sonraki = public._bugun() + case when not r.dogru then 1 else case least(kutu + 1, 4) when 2 then 3 when 3 then 7 else 3650 end end,
        guncel = now()
     where ogrenci_no = v_no and tema = r.tema and soru = r.soru and kutu <= 3 and sonraki <= public._bugun()
     returning kutu into k;
    if found then
      if r.dogru then if k = 4 then ogrenildi := ogrenildi + 1; else ilerledi := ilerledi + 1; end if; else geri := geri + 1; end if;
    end if;
  end loop;
  return json_build_object('ilerledi', ilerledi, 'geri', geri, 'ogrenildi', ogrenildi);
end $$;

revoke all on function public.dilbilgisi_tekrar_ekle(text, text, text), public.dilbilgisi_tekrar_listesi(text), public.dilbilgisi_tekrar_sonuc(text, jsonb) from public;
grant execute on function public.dilbilgisi_tekrar_ekle(text, text, text), public.dilbilgisi_tekrar_listesi(text), public.dilbilgisi_tekrar_sonuc(text, jsonb) to anon;
grant all on table public.dilbilgisi_tekrar to service_role;

-- öğretmenin "gözünden gör" kipinde yazma reddedilir (gozlem_sema.sql ile aynı tetikleyici)
do $$ begin
  if to_regprocedure('public._gozlem_engel()') is not null then
    drop trigger if exists gozlem_engel on public.dilbilgisi_tekrar;
    create trigger gozlem_engel before insert or update or delete on public.dilbilgisi_tekrar for each row execute function public._gozlem_engel();
  end if;
end $$;
notify pgrst, 'reload schema';
