"""Temanın bütün çalışma kâğıtları tek PDF: calisma/pdf/<tema>/calisma-kagitlari.pdf (22.12.2026, /teacher/ için). kagit_pdf.py'den SONRA çalıştır, sonra kagit_pdf.py --yukle.
Tek sayfalık kâğıdın arkasına boş sayfa konur: arkalı önlü basınca her kâğıt kendi yaprağında başlar. python -I -X utf8 araclar/kagit_tum.py"""
import hashlib, json, os
import pymupdf
KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); PDF = os.path.join(KOK, "calisma", "pdf")
yol = os.path.join(PDF, "liste.json"); L = json.load(open(yol, encoding="utf-8")); n = 0
for t in json.load(open(os.path.join(KOK, "calisma", "veri", "temalar.json"), encoding="utf-8")):
    K = [k for k in t["kagitlar"] if k["tur"] in ("ws", "wb")]
    ad = t["kod"] + "/calisma-kagitlari"; hedef = os.path.join(PDF, *ad.split("/")) + ".pdf"
    oz = "t2" + hashlib.sha1("".join(L[f'{t["kod"]}/{k["id"]}'] for k in K).encode()).hexdigest()[:14]
    if L.get(ad) == oz and os.path.exists(hedef):
        continue
    R, ic = pymupdf.open(), []
    for k in K:
        with pymupdf.open(os.path.join(PDF, t["kod"], k["id"] + ".pdf")) as P:
            ic.append([1, f'{k["baslik"]}: {k["ad"]}', len(R) + 1]); R.insert_pdf(P)
            if len(P) % 2:
                R.new_page(width=P[0].rect.width, height=P[0].rect.height)
    R.set_toc(ic); R.set_metadata({"title": f'{t["sinif"]}. Sınıf Tema {t["no"]} {t["title"].title()} – Çalışma Kâğıtları', "author": "erayhocam.com"})
    R.save(hedef, garbage=4, deflate=True); L[ad] = oz; n += 1
json.dump(dict(sorted(L.items())), open(yol, "w", encoding="utf-8"), ensure_ascii=False, indent=0)
print(n, "tema PDF'i yazıldı")
