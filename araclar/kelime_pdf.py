"""📄 Kelime listesi PDF'leri: /kelimeler/<N>-sinif/<tema>/ sayfası → kelimeler/pdf/<N>-sinif-<tema>.pdf

  python -I araclar/kelime_pdf.py            değişen / eksik listeleri üretir (kelimeler/pdf/liste.json'daki özete bakar)
  python -I araclar/kelime_pdf.py --hepsi    hepsini yeniden üretir

ÖNCE python -I araclar/seo_sayfalar.py (kelime sayfalarını o üretir).
PDF, sayfanın kendi yazdırma düzeniyle basılır (araclar/seo_ek/ingilizce.css → @media print, @page kelime):
kâğıt tasarrufu için iki sütun, küçük yazı, yalnız liste; her sayfanın altında "erayhocam.com · sayfa no".
Öğrencinin 🖨 Yazdır düğmesi de aynı düzeni kullanır. Düzen değişince seo_sayfalar.py'deki KELIME_PDF_SURUM'u artır.
PDF'ler küçük (yalnız yazı) olduğu için Git deposundadır; site yayınlanınca gelir (kâğıt PDF'leri gibi ayrıca yüklenmez).
Çeviri yerel Chrome ile yapılır (başsız, --print-to-pdf); site kökü geçici bir yerel sunucudan verilir.
"""
import http.server, importlib.util, json, os, socketserver, subprocess, sys, threading
from concurrent.futures import ThreadPoolExecutor

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VERI = os.path.join(KOK, "calisma", "veri")
CIKTI = os.path.join(KOK, "kelimeler", "pdf")
CHROME = r"C:\Program Files\Google\Chrome\Application\chrome.exe"
PROFIL = r"D:\DevCache\chrome-kelime-pdf"   # C dolmasın

_spec = importlib.util.spec_from_file_location("seo_sayfalar", os.path.join(KOK, "araclar", "seo_sayfalar.py"))
SEO = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(SEO)


class Sessiz(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=KOK, **k)

    def log_message(self, *a):
        pass


def kucult(yol):
    """PDF yapısını sıkıştırır (yazı tipleri zaten alt küme)."""
    import pymupdf
    d = pymupdf.open(yol)
    gecici = yol + ".tmp"
    d.save(gecici, garbage=4, deflate=True, use_objstms=1)
    d.close()
    os.replace(gecici, yol)


def main():
    hepsi = "--hepsi" in sys.argv
    temalar = json.load(open(os.path.join(VERI, "temalar.json"), encoding="utf-8"))
    temalar.sort(key=lambda t: (t["sinif"], t["no"]))
    os.makedirs(CIKTI, exist_ok=True)
    liste_yol = os.path.join(CIKTI, "liste.json")
    liste = json.load(open(liste_yol, encoding="utf-8")) if os.path.exists(liste_yol) and not hepsi else {}
    isler, gecerli = [], set()
    for t in temalar:
        K = json.load(open(os.path.join(VERI, t["kod"], "kelime.json"), encoding="utf-8"))
        ad, o = SEO.kelime_pdf_ad(t), SEO.kelime_ozet(t, K)
        gecerli.add(ad)
        sayfa = os.path.join(KOK, *SEO.kelime_yol(t).strip("/").split("/"), "index.html")
        # 17.12'de PDF bağlantılarındaki ?v= kaldırıldı; artık yalnız sayfanın var olduğu ve bu temanın PDF'ine bağlandığı denetlenir
        if not os.path.exists(sayfa) or f"/kelimeler/pdf/{ad}.pdf" not in open(sayfa, encoding="utf-8").read():
            sys.exit(f"{SEO.kelime_yol(t)} sayfası eski ya da yok: önce python -I araclar/seo_sayfalar.py")
        hedef = os.path.join(CIKTI, ad + ".pdf")
        if not hepsi and liste.get(ad) == o and os.path.exists(hedef):
            continue
        isler.append((ad, o, SEO.kelime_yol(t), hedef))
    # artık olmayan temaların PDF'leri
    for f in os.listdir(CIKTI):
        if f.endswith(".pdf") and f[:-4] not in gecerli:
            os.remove(os.path.join(CIKTI, f))
            liste.pop(f[:-4], None)
    if not isler:
        json.dump(dict(sorted(liste.items())), open(liste_yol, "w", encoding="utf-8", newline="\n"), ensure_ascii=False, indent=0)
        print("Değişen kelime listesi yok.")
        return
    sunucu = socketserver.ThreadingTCPServer(("127.0.0.1", 0), Sessiz)
    port = sunucu.server_address[1]
    threading.Thread(target=sunucu.serve_forever, daemon=True).start()
    hatalar, sayfalar = [], {}

    def uret(is_, deneme=1):
        ad, o, yol, hedef = is_
        if os.path.exists(hedef):
            os.remove(hedef)
        p = subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--no-first-run", "--no-pdf-header-footer", "--hide-scrollbars",
                            f"--user-data-dir={PROFIL}-{threading.get_ident()}", "--virtual-time-budget=4000",
                            f"--print-to-pdf={hedef}", f"http://127.0.0.1:{port}{yol}"],
                           capture_output=True, timeout=120)
        if p.returncode or not os.path.exists(hedef) or os.path.getsize(hedef) < 2000:
            hatalar.append(ad)
            return
        kucult(hedef)
        import pymupdf   # denetim: son kelime PDF'te var mı (liste yarıda kesilmesin)
        d = pymupdf.open(hedef)
        sayfalar[ad] = d.page_count
        metin = " ".join(pg.get_text() for pg in d)
        d.close()
        K = json.load(open(os.path.join(VERI, next(t["kod"] for t in temalar if SEO.kelime_pdf_ad(t) == ad), "kelime.json"), encoding="utf-8"))
        son = K[-1]["words"][-1][1].split()[0]
        if "Alıştırma yap" in metin or "erayhocam.com" not in metin:   # yazdırma stili yetişmemiş (ekran düzeni basılmış): bir daha dene
            if deneme < 3:
                return uret(is_, deneme + 1)
            hatalar.append(ad + " (yazdırma düzeni uygulanmadı)")
            return
        if son not in metin:
            hatalar.append(ad + " (son kelime yok)")
            return
        liste[ad] = o

    with ThreadPoolExecutor(4) as ex:
        list(ex.map(uret, isler))
    sunucu.shutdown()
    json.dump(dict(sorted(liste.items())), open(liste_yol, "w", encoding="utf-8", newline="\n"), ensure_ascii=False, indent=0)
    boyut = sum(os.path.getsize(os.path.join(CIKTI, f)) for f in os.listdir(CIKTI) if f.endswith(".pdf"))
    print(f"{len(isler) - len(hatalar)} PDF üretildi; sayfa sayıları: "
          + ", ".join(f"{a.split('-sinif-')[0]}/{a.split('-sinif-')[1][:14]}={n}" for a, n in sorted(sayfalar.items()))
          + f"; klasör toplamı {boyut / 1e6:.1f} MB")
    if hatalar:
        sys.exit("HATA: " + ", ".join(hatalar))


if __name__ == "__main__":
    main()
