"""📄 Tema özeti PDF'leri: /ingilizce/<N>-sinif/<tema>/ozet/ sayfası → ozetler/<N>-sinif-<tema>.pdf (13.12.2026)

  python -I araclar/ozet_pdf.py            değişen / eksik özetleri üretir (ozetler/liste.json'daki özete bakar)
  python -I araclar/ozet_pdf.py --hepsi    hepsini yeniden üretir

ÖNCE python -I araclar/seo_sayfalar.py (özet sayfalarını o üretir).
PDF, sayfanın kendi yazdırma düzeniyle basılır (araclar/seo_ek/ingilizce.css → @media print, @page ozet): tek A4 sayfa.
Bir tema ikinci sayfaya taşarsa betik hata verir; o temanın içeriği ya da yazdırma düzeni küçültülmeli.
PDF'ler küçük (yalnız yazı), Git deposundadır; site yayınlanınca gelir. Çeviri yerel Chrome ile (başsız, --print-to-pdf).
"""
import hashlib, http.server, importlib.util, json, os, re, socketserver, subprocess, sys, threading
from concurrent.futures import ThreadPoolExecutor

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VERI = os.path.join(KOK, "calisma", "veri")
CIKTI = os.path.join(KOK, "ozetler")
CHROME = r"C:\Program Files\Google\Chrome\Application\chrome.exe"
PROFIL = r"D:\DevCache\chrome-ozet-pdf"   # C dolmasın

_spec = importlib.util.spec_from_file_location("seo_sayfalar", os.path.join(KOK, "araclar", "seo_sayfalar.py"))
SEO = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(SEO)


class Sessiz(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=KOK, **k)

    def log_message(self, *a):
        pass


def sayfa_ozeti(yol):
    """Sayfanın PDF'e giren kısmı (ana içerik + stil sürümü): değişmediyse PDF yeniden basılmaz."""
    h = open(yol, encoding="utf-8").read()
    govde = h[h.index("<main"):h.index("</main>")]
    css = open(os.path.join(KOK, "araclar", "seo_ek", "ingilizce.css"), encoding="utf-8").read()
    css = css[css.index("/* 📄 Tema özeti"):]
    return hashlib.sha1((govde + css).encode("utf-8")).hexdigest()[:10]


def main():
    hepsi = "--hepsi" in sys.argv
    temalar = json.load(open(os.path.join(VERI, "temalar.json"), encoding="utf-8"))
    temalar.sort(key=lambda t: (t["sinif"], t["no"]))
    os.makedirs(CIKTI, exist_ok=True)
    liste_yol = os.path.join(CIKTI, "liste.json")
    liste = json.load(open(liste_yol, encoding="utf-8")) if os.path.exists(liste_yol) and not hepsi else {}
    isler, gecerli = [], set()
    for t in temalar:
        ad, yol = SEO.ozet_pdf_ad(t), SEO.ozet_yol(t)
        gecerli.add(ad)
        sayfa = os.path.join(KOK, *yol.strip("/").split("/"), "index.html")
        if not os.path.exists(sayfa):
            sys.exit(f"{yol} sayfası yok: önce python -I araclar/seo_sayfalar.py")
        o = sayfa_ozeti(sayfa)
        hedef = os.path.join(CIKTI, ad + ".pdf")
        if not hepsi and liste.get(ad) == o and os.path.exists(hedef):
            continue
        isler.append((ad, o, yol, hedef))
    for f in os.listdir(CIKTI):   # artık olmayan temaların PDF'leri
        if f.endswith(".pdf") and f[:-4] not in gecerli:
            os.remove(os.path.join(CIKTI, f))
            liste.pop(f[:-4], None)
    if not isler:
        json.dump(dict(sorted(liste.items())), open(liste_yol, "w", encoding="utf-8", newline="\n"), ensure_ascii=False, indent=0)
        print("Değişen özet yok.")
        return
    sunucu = socketserver.ThreadingTCPServer(("127.0.0.1", 0), Sessiz)
    port = sunucu.server_address[1]
    threading.Thread(target=sunucu.serve_forever, daemon=True).start()
    hatalar, sayfalar = [], {}

    def uret(is_, deneme=1):
        import pymupdf
        ad, o, yol, hedef = is_
        try:
            if os.path.exists(hedef):
                os.remove(hedef)
        except PermissionError:
            hatalar.append(ad + " (dosya açık: PDF'i kapatıp yeniden çalıştır)")
            return
        p = subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--no-first-run", "--no-pdf-header-footer", "--hide-scrollbars",
                            f"--user-data-dir={PROFIL}-{threading.get_ident()}", "--virtual-time-budget=4000",
                            f"--print-to-pdf={hedef}", f"http://127.0.0.1:{port}{yol}"],
                           capture_output=True, timeout=120)
        if p.returncode or not os.path.exists(hedef) or os.path.getsize(hedef) < 2000:
            hatalar.append(ad)
            return
        d = pymupdf.open(hedef)
        gecici = hedef + ".tmp"
        d.save(gecici, garbage=4, deflate=True, use_objstms=1)
        n, metin = d.page_count, " ".join(pg.get_text() for pg in d)
        d.close()
        os.replace(gecici, hedef)
        sayfalar[ad] = n
        if "PDF olarak kaydet" in metin or "erayhocam.com" not in metin:   # yazdırma stili yetişmemiş: bir daha dene
            if deneme < 3:
                return uret(is_, deneme + 1)
            hatalar.append(ad + " (yazdırma düzeni uygulanmadı)")
            return
        if "Cevaplar:" not in metin:
            hatalar.append(ad + " (mini test eksik)")
            return
        if n != 1:
            hatalar.append(f"{ad} ({n} sayfa; tek sayfaya sığmalı)")
            return
        liste[ad] = o

    with ThreadPoolExecutor(4) as ex:
        list(ex.map(uret, isler))
    sunucu.shutdown()
    json.dump(dict(sorted(liste.items())), open(liste_yol, "w", encoding="utf-8", newline="\n"), ensure_ascii=False, indent=0)
    boyut = sum(os.path.getsize(os.path.join(CIKTI, f)) for f in os.listdir(CIKTI) if f.endswith(".pdf"))
    print(f"{len(isler) - len(hatalar)} özet PDF'i üretildi; klasör toplamı {boyut / 1e6:.1f} MB")
    if hatalar:
        sys.exit("HATA: " + ", ".join(hatalar))


if __name__ == "__main__":
    main()
