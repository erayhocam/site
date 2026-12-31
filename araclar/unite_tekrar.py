"""📝 Ünite Tekrar Kâğıtları (/unite-tekrar/): İnteraktif Ders Kitapları'ndaki "Worksheets" bölümünün site hâli (31.12.2026).

  python -I araclar/unite_tekrar.py     motoru, kâğıt verisini, resimleri ve PDF'leri kaynaktan yeniden alır

Kaynak: D:/Projelerim/İnteraktif Ders Kitapları → _motor/kagit.js, _motor/kagit.css, Kagitlar/<kod>/ ve _calisma/Ünite Çalışma Kâğıtları/*.pdf
(üretici orada: _araclar/unite_kagidi.py). Burada içerik elle değiştirilmez. PDF'ler calisma/pdf/unite-tekrar/ içine konur (Git'te değil):
sonra python -I araclar/kagit_pdf.py --yukle. Cevap anahtarı siteye konmaz; ekrandaki "Cevapları Göster" düğmesi de sitede kapalıdır."""
import hashlib, io, json, os, shutil
import pymupdf
from PIL import Image

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
K = r"D:\Projelerim\İnteraktif Ders Kitapları"
KOD = {"5_1-3": "5. Sınıf İngilizce 1-3. Tema", "6_1-3": "6. Sınıf İngilizce 1-3. Tema", "7_1-4": "7. Sınıf İngilizce 1-4. Ünite", "8_1-4": "8. Sınıf İngilizce 1-4. Ünite"}
S = os.path.join(KOK, "unite-tekrar"); P = os.path.join(KOK, "calisma", "pdf", "unite-tekrar"); os.makedirs(P, exist_ok=True)
LY = os.path.join(KOK, "calisma", "pdf", "liste.json"); liste = json.load(open(LY, encoding="utf-8"))
for ad in ("kagit.js", "kagit.css"): shutil.copy2(os.path.join(K, "_motor", ad), os.path.join(S, ad))
for kod, ad in KOD.items():
    h = os.path.join(S, "veri", kod); shutil.rmtree(h, ignore_errors=True); shutil.copytree(os.path.join(K, "Kagitlar", kod), h)
    for ek, son in (("", ""), (" - Yazıcı (Az Mürekkep)", "-yazici")):
        hedef = os.path.join(P, f"{kod}{son}.pdf"); shutil.copy2(os.path.join(K, "_calisma", "Ünite Çalışma Kâğıtları", f"{ad} Çalışma Kâğıdı{ek}.pdf"), hedef)
        liste[f"unite-tekrar/{kod}{son}"] = "u" + hashlib.sha1(open(hedef, "rb").read()).hexdigest()[:15]
    d = pymupdf.open(os.path.join(P, f"{kod}.pdf")); assert len(d) == 4, (kod, len(d))
    im = Image.open(io.BytesIO(d[0].get_pixmap(dpi=80).tobytes("png"))).convert("RGB"); im.thumbnail((520, 740)); im.save(os.path.join(S, f"{kod}.webp"), quality=80)
    print(kod, len(os.listdir(h)), "dosya")
json.dump(dict(sorted(liste.items())), open(LY, "w", encoding="utf-8"), ensure_ascii=False, indent=0)
