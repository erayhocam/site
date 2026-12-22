"""📄 Çalışma kâğıtlarının PDF'leri: calisma/veri/<tema>/ks/<id>.json → calisma/pdf/<tema>/<id>.pdf

  python -I araclar/kagit_pdf.py            değişen / eksik kâğıtları üretir (calisma/pdf/liste.json'daki özete bakar)
  python -I araclar/kagit_pdf.py --hepsi    hepsini yeniden üretir
  python -I araclar/kagit_pdf.py 6-1/ws1    yalnız verilen kâğıtlar
  python -I araclar/kagit_pdf.py --yukle    üretilen PDF'lerden sunucuda olmayan / değişenleri sunucuya gönderir

PDF'ler Git deposunda DEĞİL (toplam ~200 MB; .gitignore): sunucuda Coolify "ana-sayfa" uygulamasının kalıcı biriminde
(psbpblcfnybdc7fpn8x18kkq-kagit-pdf → /usr/share/nginx/html/calisma/pdf) durur. Kâğıt ekleyip değiştirince: üret, sonra --yukle.

Öğrenci /calisma/'da kâğıdı açınca "📄 PDF olarak kaydet" ile indirir (yazdırıp kâğıt üzerinde çalışmak için).
Her PDF'te başlıkta "erayhocam.com" rozeti ve her sayfanın altında alt bilgi (erayhocam.com · sayfa no) var.
PDF'de yalnız kâğıdın kendisi (1. sayfa) var; cevap anahtarı (2. sayfa) konmaz. Boşluklar boş, kelime kutuları görünür.
Ekrana özgü yönerge ("Drag the correct word…") kâğıda uygun yazılır. Kâğıtlar zaten A4 (210×297 mm) tasarlandı.
Çeviri yerel Chrome ile yapılır (başsız; araclar/kagit_bas.mjs, node ile); site kökü geçici bir yerel sunucudan verilir (resimler, logo, yazı tipleri).
"""
import hashlib, http.server, json, os, shutil, socketserver, subprocess, sys, threading
from concurrent.futures import ThreadPoolExecutor

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from qr_kod import qr_blok

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VERI = os.path.join(KOK, "calisma", "veri")
CIKTI = os.path.join(KOK, "calisma", "pdf")
GECICI = os.path.join(KOK, "_pdf_gecici")
CHROME = r"C:\Program Files\Google\Chrome\Application\chrome.exe"
PROFIL = r"D:\DevCache\chrome-kagit-pdf"   # C dolmasın
SURUM = "16"   # yazdırma düzeni değişince artır (hepsi yeniden üretilir)
ANAHTAR = '<div class="wpage"><div class="key">'
YAZI = [("Drag the correct word under each picture.", "Write the correct word under each picture.")]
# Worksheet 5–8 (yeni tarz, "Focus: New style"): ekrana özgü yönergeler kâğıda uygun yazılır; motordaki gibi border-box
YENI_YAZI = [(r"Tap or circle it\.", "Circle it."), (r"Tap or write ", "Write "),
             (r"Tap the picture \(or write the numbers on it\)\.", "Write the numbers on the picture."),
             (r"Put the sentences in the empty (bubbles|messages)\.", r"Write the correct letters in the empty \1."),   # kutudaki cümleler baskıda A, B, C… harfli
             (r"Put the cards in the correct group\.", "Write the words in the correct group."),
             (r"Read and put the ", "Read and write the ")]
YENI_CSS = "\n.ws *, .ws *::before, .ws *::after { box-sizing: border-box; }\n"
EK_CSS = """
@page { size: A4; margin: 10mm 0 9mm; }
html, body { margin: 0; padding: 0; background: #fff; }
* { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.ws .wpage { margin: 0 !important; min-height: 0; padding-top: 2mm; padding-bottom: 0; box-shadow: none !important; }
.ws .key { display: none !important; }
/* erayhocam.com imzası (02.12.2026, kullanıcı "E" seçeneğini seçti): başlıkta rozet + her sayfanın altında alt bilgi.
   Alt bilgi sayfa kenar boşluğuna yazılır (@page kutusu): içeriğin üstüne binmez, sayfa sayısını değiştirmez. */
.eh-bas { flex-shrink: 0; align-self: center; font: 800 12px/1 Arial, sans-serif; color: #fff; background: #3d8aa6; padding: 6px 10px; border-radius: 99px; letter-spacing: .02em; }
@page { @bottom-center { content: "erayhocam.com  ·  Eray Hocam İngilizce çalışma kâğıtları  ·  " counter(page) " / " counter(pages);
  font: 600 8.5pt Arial, sans-serif; color: #6b7a90; vertical-align: middle; } }
"""
ROZET = '</div></div><div class="wname">'
# 📱 QR kod (20.12.2026, Y13): rozetin yerinde, kâğıdın ekrandaki hâline götürür (araclar/qr_kod.py)
QR_CSS = """
.ws .whead { position: relative; padding-right: 39mm; }   /* QR akışın dışında: başlık yüksekliği değişmesin, kâğıt bir sayfa taşmasın */
.ws .whead .eh-qr { position: absolute; right: 3mm; top: 50%; transform: translateY(-50%); display: flex; align-items: center; gap: 6px; }
.ws .renkli .whead { padding-right: calc(39mm + 14px); }
.ws .wpage:not(.renkli) .whead .eh-qr { top: auto; bottom: 0; transform: none; }
.ws .wpage:not(.renkli) .whead { min-height: 48px; }   /* düz başlıkta 16 mm QR sığsın: başlık 2px uzar (4px uzayınca 2 kâğıt bir sayfa taştı); 657 PDF sayfa sayısı denetlendi */
.ws .whead .eh-qr-y { display: flex; flex-direction: column; text-align: right; width: 18mm; font: 600 8px/1.25 Arial, sans-serif; color: var(--acc); }
.ws .whead .eh-qr-y b { font-size: 9px; font-weight: 800; }
.ws .whead .eh-qr-y i { font-style: normal; font-weight: 800; }
.ws .renkli .whead .eh-qr-y { color: #fff; }
.ws .whead .eh-qr-k { background: #fff; border-radius: 6px; padding: 1.5px; line-height: 0; box-shadow: 0 0 0 1px rgba(0,0,0,.12); }
.ws .whead .eh-qr-k svg { display: block; width: 16mm; height: 16mm; }   /* 16 mm: bulanık fotokopide de okunur (14 mm okunmadı) */
"""


def resim_veri(yol):
    """Kâğıt resmini baskıya yetecek boyuta küçültür: (tür, bayt). Logo gibi küçük dosyalar olduğu gibi."""
    veri = _resim_onbellek.get(yol)
    if veri is None:
        import io
        from PIL import Image
        dosya = os.path.join(KOK, *yol.strip("/").split("/"))
        im = Image.open(dosya)
        im.thumbnail((RESIM_EN, RESIM_EN))
        b = io.BytesIO()
        if im.mode in ("RGBA", "LA") or (im.mode == "P" and "transparency" in im.info):
            im.save(b, "PNG", optimize=True); tur = "image/png"
        else:
            im.convert("RGB").save(b, "JPEG", quality=72, optimize=True); tur = "image/jpeg"
        veri = _resim_onbellek[yol] = (tur, b.getvalue())
    return veri


def resim_gom(html):
    """Bütün <img src="/…"> resimlerini sayfanın içine gömer (data: adresi). Böylece Chrome PDF'i basarken
    ağdan resim beklemez; aynı anda birkaç Chrome çalışırken aşağıdaki resimlerin yetişmemesi (kırık resim) olmaz."""
    import base64, re

    def degis(m):
        yol = m.group(1)
        if not os.path.exists(os.path.join(KOK, *yol.strip("/").split("/"))):
            return m.group(0)
        tur, b = resim_veri(yol)
        return 'src="data:' + tur + ";base64," + base64.b64encode(b).decode("ascii") + '"'
    return re.sub(r'src="(/[^"]+\.(?:jpe?g|png|webp))"', degis, html, flags=re.I)


def beklenen_resim(W):
    import re
    html = W["html"].split(ANAHTAR)[0]
    return len(set(re.findall(r'<img[^>]*src="([^"]+)"', html)))


def sayfa(W, ad):
    html = W["html"]
    i = html.find(ANAHTAR)
    if i > 0:
        html = html[:i]
    for a, b in YAZI:
        html = html.replace(a, b)
    yeni = 'class="wfocus">Focus: New style' in html
    if yeni:
        import re
        for a, b in YENI_YAZI:
            html = re.sub(a, b, html)
    html = html.replace(ROZET, '</div>' + qr_blok(f"/calisma/#/t/{ad.split('/')[0]}/ks/{ad.split('/')[1]}",
                        "ekranda çöz, cevapları gör") + '</div><div class="wname">', 1)
    html = resim_gom(html)
    return ('<!doctype html><html lang="en"><head><meta charset="utf-8"><title>' + W.get("baslik", "") + "</title>"
            '<link rel="stylesheet" href="/calisma/fonts/fonts.css"><style>' + W["css"] + EK_CSS + QR_CSS + (YENI_CSS if yeni else "") + "</style></head>"
            '<body><div class="ws">' + html + "</div></body></html>")


SIKIS = ("ws", "wb")   # bu türler arkalı önlü tek yaprağa (2 sayfa) sığdırılmaya çalışılır (22.12.2026); dil bilgisi kâğıtları eski düzende


def ozet(W):
    return hashlib.sha1((SURUM + ("-iki-sayfa-2" if W.get("tur") in SIKIS else "") + json.dumps(W, sort_keys=True, ensure_ascii=False)).encode("utf-8")).hexdigest()[:16]


def kucult(yol):
    """Yalnız PDF yapısını sıkıştırır. (PyMuPDF rewrite_images renk geçişlerini bozuyor; resimler bu yüzden Chrome'a küçültülerek verilir: Sessiz.)"""
    import pymupdf
    d = pymupdf.open(yol)
    gecici = yol + ".tmp"
    d.save(gecici, garbage=3, deflate=True)
    d.close()
    os.replace(gecici, yol)


RESIM_EN = 420          # kâğıttaki resimler en çok ~70 mm; 420 px ≈ 150 dpi
_resim_onbellek = {}


class Sessiz(http.server.SimpleHTTPRequestHandler):
    """Site kökünü verir; kâğıt resimlerini (calisma/veri/*/img) baskıya yetecek boyuta küçültüp JPEG olarak verir (PDF küçük olsun)."""
    def __init__(self, *a, **k):
        super().__init__(*a, directory=KOK, **k)

    def do_GET(self):
        yol = self.path.split("?")[0]
        if yol.startswith("/calisma/veri/") and "/img/" in yol and yol.lower().endswith((".jpg", ".jpeg", ".png", ".webp")):
            veri = _resim_onbellek.get(yol)
            if veri is None:
                import io
                from PIL import Image
                dosya = os.path.join(KOK, *yol.strip("/").split("/"))
                if not os.path.exists(dosya):
                    return super().do_GET()
                im = Image.open(dosya)
                im.thumbnail((RESIM_EN, RESIM_EN))
                b = io.BytesIO()
                if im.mode in ("RGBA", "LA", "P") and "transparency" in im.info or im.mode in ("RGBA", "LA"):
                    im.save(b, "PNG", optimize=True); tur = "image/png"
                else:
                    im.convert("RGB").save(b, "JPEG", quality=72, optimize=True); tur = "image/jpeg"
                veri = _resim_onbellek[yol] = (tur, b.getvalue())
            self.send_response(200)
            self.send_header("Content-Type", veri[0])
            self.send_header("Content-Length", str(len(veri[1])))
            self.end_headers()
            self.wfile.write(veri[1])
            return
        return super().do_GET()

    def log_message(self, *a):
        pass

    def handle(self):
        try:
            super().handle()
        except ConnectionError:   # Chrome kapanırken açık bağlantıyı keser, sorun değil
            pass


SSH = ["ssh", "-i", r"D:\DevCache\ssh\erayhocam_ed25519", "-o", r"UserKnownHostsFile=D:\DevCache\ssh\known_hosts", "-o", "BatchMode=yes", "root@185.250.240.22"]
BIRIM = "/var/lib/docker/volumes/psbpblcfnybdc7fpn8x18kkq-kagit-pdf/_data"


def yukle():
    """Değişen PDF'leri (yerel liste.json ile sunucudaki liste.json karşılaştırılır) tar akışıyla sunucudaki birime yazar."""
    import io, tarfile
    yerel = json.load(open(os.path.join(CIKTI, "liste.json"), encoding="utf-8"))
    p = subprocess.run(SSH + [f"cat {BIRIM}/liste.json 2>/dev/null || echo {{}}"], capture_output=True, text=True, encoding="utf-8")
    if p.returncode:
        sys.exit("sunucuya bağlanılamadı: " + p.stderr[:200])
    try:
        uzak = json.loads(p.stdout or "{}")
    except ValueError:
        uzak = {}
    gidecek = [ad for ad, o in yerel.items() if uzak.get(ad) != o and os.path.exists(os.path.join(CIKTI, ad + ".pdf"))]
    if not gidecek:
        print("Sunucudaki PDF'ler güncel.")
        return
    b = io.BytesIO()
    with tarfile.open(fileobj=b, mode="w") as t:
        for ad in gidecek:
            t.add(os.path.join(CIKTI, ad + ".pdf"), arcname=ad + ".pdf")
        t.add(os.path.join(CIKTI, "liste.json"), arcname="liste.json")   # en sonda: yarıda kalırsa bir dahaki sefere yeniden gönderilir
    p = subprocess.run(SSH + [f"test -d {BIRIM} && tar -x --no-same-owner -C {BIRIM} && chmod -R a+rX {BIRIM} && echo tamam"], input=b.getvalue(), capture_output=True)
    if p.returncode or b"tamam" not in p.stdout:
        sys.exit("yükleme hatası (birim yok mu? önce siteyi Coolify'dan yayınla): " + p.stderr.decode("utf-8", "replace")[:300])
    print(f"{len(gidecek)} PDF sunucuya gönderildi ({len(b.getvalue()) / 1e6:.1f} MB).")


def main():
    if "--yukle" in sys.argv:
        return yukle()
    arg = [a for a in sys.argv[1:] if not a.startswith("--")]
    hepsi = "--hepsi" in sys.argv
    liste_yol = os.path.join(CIKTI, "liste.json")
    liste = json.load(open(liste_yol, encoding="utf-8")) if os.path.exists(liste_yol) and not hepsi else {}
    isler = []
    for tema in sorted(os.listdir(VERI)):
        ks = os.path.join(VERI, tema, "ks")
        if not os.path.isdir(ks):
            continue
        for f in sorted(os.listdir(ks)):
            if not f.endswith(".json"):
                continue
            ad = tema + "/" + f[:-5]
            if arg and ad not in arg:
                continue
            W = json.load(open(os.path.join(ks, f), encoding="utf-8"))
            o = ozet(W)
            hedef = os.path.join(CIKTI, tema, f[:-5] + ".pdf")
            if not hepsi and not arg and liste.get(ad) == o and os.path.exists(hedef):
                continue
            isler.append((ad, W, o, hedef))
    if not isler:
        print("Değişen kâğıt yok.")
        return
    os.makedirs(GECICI, exist_ok=True)
    sunucu = socketserver.ThreadingTCPServer(("127.0.0.1", 0), Sessiz)
    port = sunucu.server_address[1]
    threading.Thread(target=sunucu.serve_forever, daemon=True).start()
    hatalar = []

    basilacak = []
    for ad, W, o, hedef in isler:
        gecici = ad.replace("/", "_") + ".html"
        open(os.path.join(GECICI, gecici), "w", encoding="utf-8").write(sayfa(W, ad))
        os.makedirs(os.path.dirname(hedef), exist_ok=True)
        if os.path.exists(hedef):
            os.remove(hedef)
        basilacak.append({"url": f"http://127.0.0.1:{port}/_pdf_gecici/{gecici}", "hedef": hedef, "sikis": W.get("tur") in SIKIS})
    is_dosya = os.path.join(GECICI, "isler.json")
    json.dump(basilacak, open(is_dosya, "w", encoding="utf-8"))
    p = subprocess.run(["node", os.path.join(os.path.dirname(os.path.abspath(__file__)), "kagit_bas.mjs"), is_dosya, CHROME, PROFIL + "-cdp"],
                       capture_output=True, text=True, encoding="utf-8")
    sonuc = [json.loads(x) for x in p.stdout.splitlines() if x.startswith("{")]
    if p.returncode or len(sonuc) != len(isler):
        print("baskı motoru:", p.returncode, p.stderr[:400], len(sonuc), "/", len(isler))
    from collections import Counter
    print("sayfa sayısı:", dict(Counter(x.get("n") for x in sonuc)), "· küçültme:", dict(Counter(x.get("z") for x in sonuc)), "· hata:", [x for x in sonuc if "hata" in x][:5])

    def uret(is_):
        ad, W, o, hedef = is_
        if not os.path.exists(hedef) or os.path.getsize(hedef) < 2000:
            hatalar.append(ad)
            return
        kucult(hedef)
        import pymupdf   # denetim: kâğıttaki her resim PDF'e girdi mi (kırık resim olmasın)
        d = pymupdf.open(hedef)
        bulunan = len({im[0] for p in d for im in p.get_images(full=True)})
        d.close()
        if bulunan < beklenen_resim(W):
            hatalar.append(ad + f" (resim {bulunan}/{beklenen_resim(W)})")
            return
        liste[ad] = o

    with ThreadPoolExecutor(4) as ex:
        for i, _ in enumerate(ex.map(uret, isler), 1):
            if i % 25 == 0 or i == len(isler):
                print(f"{i}/{len(isler)}", flush=True)
    sunucu.shutdown()
    shutil.rmtree(GECICI, ignore_errors=True)
    os.makedirs(CIKTI, exist_ok=True)
    json.dump(dict(sorted(liste.items())), open(liste_yol, "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    boyut = sum(os.path.getsize(os.path.join(r, f)) for r, _, fs in os.walk(CIKTI) for f in fs if f.endswith(".pdf"))
    print(f"üretilen {len(isler) - len(hatalar)}, hata {len(hatalar)} {hatalar[:10]}; toplam PDF {boyut / 1e6:.1f} MB")


if __name__ == "__main__":
    main()
