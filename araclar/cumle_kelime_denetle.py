"""✍️ Cümle sayfaları kelime denetimi (yeni cümle eklerken çalıştır: python -I -X utf8 araclar/cumle_kelime_denetle.py).
cumle_sayfalari.json'daki her İngilizce kelime, sayfanın sınıfına kadar olan kitaplarda (dökümde) geçiyor mu?"""
import json, os, re, sys

KITAP = "D:/Projelerim/Open Ended Questions/_kaynak/kitap/{}.json"
SITE = os.path.dirname(os.path.abspath(__file__)) + "/"
C = json.load(open(SITE + "cumle_sayfalari.json", encoding="utf-8"))
F = json.load(open(SITE + "duzensiz_fiiller.json", encoding="utf-8"))
V2 = {}
for f in F:
    for v in re.split(r"\s*/\s*", f["v2"]):
        V2[v.lower()] = f["v1"].lower()

def kelimeler(t):
    t = t.replace("’", "'").lower()
    return re.findall(r"[a-z]+(?:'[a-z]+)?", t)

kitap = {}
for s in (5, 6, 7, 8):
    w = set()
    for p in json.load(open(KITAP.format(s), encoding="utf-8")):
        w.update(kelimeler(p["metin"]))
    kitap[s] = w

def adaylar(w):
    w = re.sub(r"'(s|ll|re|m|ve|d)$", "", w)
    w = {"won't": "will", "can't": "can", "mustn't": "must", "don't": "do", "doesn't": "does", "didn't": "did",
         "isn't": "is", "aren't": "are"}.get(w, w)
    if w.endswith("n't"):
        w = w[:-3]
    a = {w}
    if w in V2: a.add(V2[w])
    for suf, rep in (("ies", "y"), ("ied", "y"), ("es", ""), ("s", ""), ("ed", ""), ("ed", "e"), ("d", ""), ("ing", ""), ("ing", "e")):
        if w.endswith(suf) and len(w) > len(suf) + 2:
            k = w[: -len(suf)] + rep
            a.add(k)
            if len(k) > 2 and k[-1] == k[-2]: a.add(k[:-1])   # swimming → swimm → swim
    return a

hepsi = 0
for k in C:
    sozluk = set().union(*(kitap[s] for s in range(5, k["sinif"] + 1)))
    eksik = []
    for _, cumleler in k["gruplar"]:
        for en, _ in cumleler:
            for w in kelimeler(en):
                if not (adaylar(w) & sozluk):
                    eksik.append(w)
    hepsi += len(eksik)
    print(f'{k["yol"]} (≤{k["sinif"]}. sınıf): ' + (", ".join(sorted(set(eksik))) or "tamam"))
sys.exit(1 if hepsi else 0)
