"""📄 Düzensiz fiiller PDF'i: /ingilizce/duzensiz-fiiller/ → ingilizce/duzensiz-fiiller/duzensiz-fiiller.pdf (19.12.2026)

  python -I araclar/fiil_pdf.py

ÖNCE python -I araclar/seo_sayfalar.py; PDF yoksa sayfada "PDF olarak kaydet" düğmesi çıkmaz, o yüzden ilk kez üretince
seo_sayfalar.py'yi bir kez daha çalıştır. ingilizce/ klasörünü seo_sayfalar.py her çalıştırmada siler: PDF önce
araclar/seo_ek/duzensiz-fiiller.pdf'e yazılır, seo_sayfalar.py oradan kopyalar.
Düzen ingilizce.css @page fiil (tek A4, iki sütun). İkinci sayfaya taşarsa hata verir.
"""
import http.server, os, shutil, socketserver, subprocess, sys, threading

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
KAYNAK = os.path.join(KOK, "araclar", "seo_ek", "duzensiz-fiiller.pdf")
CHROME = r"C:\Program Files\Google\Chrome\Application\chrome.exe"
PROFIL = r"D:\DevCache\chrome-fiil-pdf"


class Sessiz(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=KOK, **k)

    def log_message(self, *a):
        pass


sunucu = socketserver.ThreadingTCPServer(("127.0.0.1", 0), Sessiz)
threading.Thread(target=sunucu.serve_forever, daemon=True).start()
gecici = KAYNAK + ".tmp.pdf"
subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--no-first-run", "--no-pdf-header-footer", "--hide-scrollbars",
                f"--user-data-dir={PROFIL}", "--virtual-time-budget=4000", f"--print-to-pdf={gecici}",
                f"http://127.0.0.1:{sunucu.server_address[1]}/ingilizce/duzensiz-fiiller/"], capture_output=True, timeout=120)
sunucu.shutdown()
import pymupdf
d = pymupdf.open(gecici)
metin = " ".join(p.get_text() for p in d)
n = d.page_count
d.save(KAYNAK, garbage=4, deflate=True, use_objstms=1)
d.close()
os.remove(gecici)
if "write" not in metin or "Sık sorulan" in metin:
    sys.exit("HATA: liste eksik ya da yazdırma düzeni uygulanmadı")
hedef = os.path.join(KOK, "ingilizce", "duzensiz-fiiller", "duzensiz-fiiller.pdf")
shutil.copyfile(KAYNAK, hedef)
print(f"{n} sayfa, {os.path.getsize(KAYNAK) // 1024} KB")
if n > 1:
    sys.exit("HATA: tek sayfaya sığmadı")
