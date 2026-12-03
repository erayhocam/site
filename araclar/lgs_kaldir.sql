-- 🧭 LGS Yolculuğu'nu veritabanından tamamen kaldırır (geri alma). Yalnız "lgs_" tablolarını ve işlevlerini siler.
--   docker exec -i <veli-db> psql -U postgres -d veli -v ON_ERROR_STOP=1 < lgs_kaldir.sql
\set ON_ERROR_STOP on
begin;
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as imza from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and (p.proname like 'lgs\_%' or p.proname like '\_lgs\_%') loop
    execute 'drop function ' || f.imza;
  end loop;
end $$;
drop table if exists public.lgs_cevap, public.lgs_set, public.lgs_saat, public.lgs_deneme, public.lgs_katilimci, public.lgs_ayar, public.lgs_tema, public.lgs_soru;
commit;
notify pgrst, 'reload schema';
