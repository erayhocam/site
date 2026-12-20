"""Çizgi roman senaryosunun kitap kapısı: her İngilizce kelime o sınıfa kadarki kitaplarda geçiyor mu?
python -I -X utf8 araclar/cizgi/senaryo_denetle.py araclar/cizgi/senaryo/5-7-0.json ..."""
import json, re, sys

KITAP = "D:/Projelerim/Open Ended Questions/_kaynak/kitap/{}.json"
def kel(t): return re.findall(r"[a-z]+(?:'[a-z]+)?", t.replace("’", "'").replace("**", "").lower())
kitap = {}
for s in (5, 6, 7, 8):
    w = set()
    for p in json.load(open(KITAP.format(s), encoding="utf-8")): w.update(kel(p["metin"]))
    kitap[s] = w
hata = 0
for f in sys.argv[1:]:
    S = json.load(open(f, encoding="utf-8")); s = int(S["kod"][0])
    izin = set().union(*(kitap[x] for x in range(5, s + 1))) | {k.lower() for k in S["kisiler"]} | {"tom's"}
    metin = [S["baslik"]] + [x[1] for x in S["satirlar"]]
    def var(w):   # tekil/çoğul ve 's: kitapta "cousins" varsa "cousin", "boy" varsa "boys" geçer
        k = w.split("'")[0]
        return any(x in izin for x in (w, k, k + "s", k + "es", k[:-1], k[:-2] if k.endswith("es") else k, k[:-3] + "y" if k.endswith("ies") else k))
    yok = sorted({w for t in metin for w in kel(t) if not var(w)})
    print(f, "TAMAM" if not yok else f"KİTAPTA YOK: {yok}"); hata += bool(yok)
sys.exit(hata)
