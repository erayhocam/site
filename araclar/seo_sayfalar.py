"""Google'ın okuyabildiği /ingilizce/ sayfalarını calisma/veri'den üretir.

  python -I araclar/seo_sayfalar.py

Üretilen yapı (ingilizce/ klasörü her seferinde silinip yeniden kurulur):
  /ingilizce/                                   bütün sınıflar ve temalar
  /ingilizce/<N>-sinif/                         sınıfın temaları
  /ingilizce/<N>-sinif/<tema>/                  tema: kelime listesi (kategori kategori), dil bilgisi konuları, kâğıtlar
  /ingilizce/<N>-sinif/<tema>/<konu>/           dil bilgisi konu anlatımı
  /kelimeler/                                   📖 Kelime Listeleri bölümü (04.12.2026'da ayrıldı; ana sayfada kendi kartı var)
  /kelimeler/<N>-sinif/                         sınıfın temaları (her biri kelime sayısı ve 📄 PDF)
  /kelimeler/<N>-sinif/<tema>/                  temanın kelime listesi (kategori kategori) + 📄 PDF Olarak Kaydet / 🖨 Yazdır
  /kelimeler/pdf/<N>-sinif-<tema>.pdf           araclar/kelime_pdf.py üretir (Git'te; yazdırma düzeni = sayfanın @media print'i, sıkı 2 sütun)
  /videolar/                                    🎬 Video Dersler (07.12.2026): seriler; araclar/videolar.json'dan
  /videolar/<seri>/                             serinin videoları
  /videolar/<seri>/<video>/                     izleme sayfası: video (YouTube, youtube-nocookie), bölümler, mini soru, metin;
                                                VideoObject + Clip yapısal verisi, site haritasında video:video. Serinin "konular"ındaki
                                                konu anlatımı sayfalarına da 🎬 video kartı konur.
  /sarkilar/                                    🎵 Şarkılarla Öğren (18.12.2026): dil bilgisi şarkıları; araclar/sarkilar.json'dan
                                                (önce python -I araclar/sarki_aktar.py)
  /sarkilar/<şarkı>/                            karaoke oynatıcı (sözler kelime kelime renklenir, altında Türkçesi), sözler, konu bağlantıları;
                                                şarkının "konular"ındaki konu anlatımı sayfalarına da 🎵 kart konur.
Kelime sayfaları değişince SONRA: python -I araclar/kelime_pdf.py (yalnız değişen PDF'leri yeniden üretir).
Burası ÖĞRENME bölümü (konu anlatımı + kelime listesi, giriş yok). PRATİK /calisma/ ("Çalışma Kâğıtları, Kelime Alıştırmaları ve Oyunlar")
uygulamasındadır; iki bölüm birbirini tekrar etmez, düğmelerle birbirine bağlanır.
calisma/veri/ingilizce_yollar.json: uygulamanın bu sayfalara bağlanması için adresler (kod → tema, konular, gr kâğıdı → konu).
sitemap.xml de buradan yeniden yazılır (SABIT listesi + üretilen sayfalar).
"""
import collections, datetime, html, json, os, re, shutil, sys, urllib.parse

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import dugmeler, site_haritasi
from qr_kod import qr_blok   # 📱 basılı kâğıtlara QR (Y13, 20.12.2026)

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VERI = os.path.join(KOK, "calisma", "veri")
CIKTI = os.path.join(KOK, "ingilizce")
KCIKTI = os.path.join(KOK, "kelimeler")   # pdf/ alt klasörü silinmez (kelime_pdf.py'nin çıktısı)
KELIME_PDF_SURUM = "3"   # kelime sayfasının yazdırma düzeni (seo_ek/ingilizce.css @media print) değişince artır → bütün kelime PDF'leri yeniden üretilir
EK = os.path.join(KOK, "araclar", "seo_ek")
VCIKTI = os.path.join(KOK, "videolar")   # 🎬 Video Dersler: sayfalar her seferinde yeniden kurulur, resim/ (küçük resimler) korunur
VIDEO_VERI = os.path.join(KOK, "araclar", "videolar.json")   # "Ders Videolari" projesindeki araclar/site_veri.py üretir (resimlerle birlikte)
SCIKTI = os.path.join(KOK, "sarkilar")   # 🎵 Şarkılarla Öğren: sayfalar her seferinde yeniden kurulur; ses/, sarki.css, sarki.js korunur
DIZIN_VERI = os.path.join(KOK, "araclar", "dil_bilgisi_dizini.json")   # 📚 Dil Bilgisi Dizini (elle gruplanır)
SARKI_VERI = os.path.join(KOK, "araclar", "sarkilar.json")   # araclar/sarki_aktar.py üretir (İnteraktif Ders Kitapları/Songs'tan)
SARKI_SURUM = "1"   # /sarkilar/sarki.css ve sarki.js değişince artır
SITE = "https://erayhocam.com"
# 🖼 Paylaşım görseli (09.12.2026): WhatsApp/sosyal medyada bağlantı önizlemesi. 22.12.2026'da 3B simgelerle yenilendi: genel + bölüm + tema,
# hepsini araclar/paylasim/uret.py üretir (ortak/paylasim.jpg, ortak/paylasim/<bölüm ya da tema kodu>.jpg). Görsel değişince ?v= artır (WhatsApp eski önizlemeyi önbellekte tutar);
# aynı satırlar elle yazılan sayfalarda da var: index.html, calisma/, sinav-hazirlik index.html (+ deneme sayfaları), veli-portal index.html.
PAYLASIM_GORSELI = "/ortak/paylasim.jpg?v=2"
PAYLASIM_OLCU = ('<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">\n'
                 '<meta property="og:image:alt" content="Eray Hocam · 5–8. sınıf İngilizce">\n')
SURUM = "31"  # araclar/seo_ek/ingilizce.css / .js değişince artır (ingilizce/ altındakiler her çalıştırmada kaynaktan kopyalanır, oraya yazma)
ARAMA_SURUM = "6"  # /ortak/arama.js değişince artır (ana sayfadaki ?v= de)
ARAMA_KUTUSU = '<div class="eh-arama-yer" data-arama></div>'  # 🔍 site içi arama kutusu (/ortak/arama.js doldurur; dizin /ingilizce/arama.json)

SABIT = [("/", "1.0"), ("/kelimeler/", "0.9"), ("/calisma/", "0.9"), ("/unite-tekrar/", "0.8"), ("/sinav/", "0.8"), ("/veli/", "0.7"), ("/tahta/", "0.6"), ("/saat/", "0.6"), ("/sayac/", "0.7"), ("/kronometre/", "0.6"), ("/deneme-saati/", "0.7"), ("/teacher/", "0.7"), ("/takip/", "0.6"), ("/teacher/yazili/", "0.7"), ("/teacher/konu-anlatimi/", "0.7"), ("/teacher/calisma-kagitlari/", "0.7"), ("/teacher/planlar/", "0.7"), ("/teacher/dinleme/", "0.7"), ("/kvkk/", "0.3")]  # /sinav/odev/ giriş sayfası (noindex): haritada olmamalı
SINAV_KOK = r"D:\Projelerim\sinav-hazirlik"   # deneme sayfaları buradan okunur (site haritası için)
YASAK = re.compile(r"E-Ray\b|(?i:bart[ıi]n|ortaokulu)")  # okul adı vb. sızmasın (calisma_aktar.py ile aynı ilke)

TR = str.maketrans("çğıöşüÇĞİÖŞÜâîû", "cgiosucgiosuaiu")
KUCUK = {"and", "in", "the", "of", "on", "at", "to", "a", "an", "for", "with"}


def pdf_listesi():
    """Sunucuya yüklenmiş kâğıt PDF'leri (araclar/kagit_pdf.py'nin liste.json'u): yalnız bunlara PDF bağlantısı konur."""
    yol = os.path.join(os.path.dirname(VERI), "pdf", "liste.json")
    return set(json.load(open(yol, encoding="utf-8"))) if os.path.exists(yol) else set()


def e(s):
    return html.escape(str(s if s is not None else ""), quote=True)


def md(s):
    return re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", e(s))


def duz(s):
    return str(s or "").replace("**", "")


def slug(s):
    s = duz(s).translate(TR).lower().replace("&", " and ").replace("'", "").replace("’", "")
    s = re.sub(r"[^a-z0-9]+", "-", s).strip("-")
    return s if len(s) <= 64 else s[:65].rsplit("-", 1)[0]


def baslik_harf(s):
    sozler = s.lower().split()
    return " ".join(w if (i and w in KUCUK) else (w[:1].upper() + w[1:]) for i, w in enumerate(sozler)).replace(" & ", " & ")


def kisalt(s, n=155):
    s = re.sub(r"\s+", " ", duz(s)).strip()
    return s if len(s) <= n else s[: n - 1].rsplit(" ", 1)[0].rstrip(",.;:") + "…"


def _bolum_resim():
    """🖼 bölümün kendi paylaşım görseli (adres öneki → görsel); en uzun önek kazanır, temanınki bölümünkinden önce gelir"""
    B = [("/ingilizce/", "konular", "İngilizce konu anlatımları"), ("/kelimeler/", "kelimeler", "İngilizce kelime listeleri"), ("/videolar/", "videolar", "İngilizce video dersler"), ("/sarkilar/", "sarkilar", "İngilizce dil bilgisi şarkıları"),
         ("/yazili/", "yazili", "İngilizce yazılıda neler çıkar?"), ("/rehber/veli/", "veli-rehberi", "Veliler için rehber"), ("/sozluk/", "sozluk", "İngilizce okul sözlüğü"),
         ("/tatil/", "tatil", "Yarıyıl tatili İngilizce planı"), ("/hikaye-kitaplari/", "hikaye", "6. sınıf İngilizce hikâye kitapları")]
    return {o: (f"/ortak/paylasim/{d}.jpg?v=2", f"Eray Hocam · {a}") for o, d, a in B}


TEMA_RESIM = _bolum_resim()   # 🖼 adres öneki → (temanın paylaşım görseli, alt metni); main() doldurur (Y14, araclar/paylasim_gorsel.py)
PAYLAS_ONEK = ("/ingilizce/", "/kelimeler/", "/hikaye-kitaplari/", "/yazili/", "/videolar/", "/rehber/")   # 💬 "Sınıfına gönder" düğmesi olan sayfalar


def paylas_kutusu(yol, baslik):
    """💬 WhatsApp'ta hazır mesaj (wa.me/?text=, numara gerekmez); not kutusu isteğe bağlı (ingilizce.js mesaja ekler)"""
    metin = f"{baslik}\n{SITE}{yol}"
    return ('<details class="eh-paylas eh-cam"><summary><span>Sınıfına Gönder</span></summary><div>'
            '<input type="text" maxlength="80" placeholder="İsteğe bağlı not (ör. Cuma\'ya kadar çözün)" aria-label="Mesaja not">'
            f'<a class="cl-dugme kucuk" target="_blank" rel="noopener" data-metin="{e(metin)}" href="https://wa.me/?text={urllib.parse.quote(metin)}">WhatsApp\'ta Aç</a>'
            '<p>Sayfanın adı ve adresiyle bir mesaj hazırlanır; göndereceğin grubu WhatsApp\'ta sen seçersin.</p></div></details>')


def sayfa(yol, baslik, aciklama, kirinti, govde, govde_sinif="", ld_ek=(), resim=None):
    """yol: '/ingilizce/...' (sonu /). kirinti: [(ad, yol|None)] — Ana sayfa dahil. ld_ek: ek JSON-LD nesneleri; resim: og:image (site içi yol)."""
    url = SITE + yol
    resim_alt = None
    if not resim:
        on = max((k for k in TEMA_RESIM if yol.startswith(k)), key=len, default=None)
        if on: resim, resim_alt = TEMA_RESIM[on]
    if yol.startswith(PAYLAS_ONEK) and "eh-paylas" not in govde:
        govde += paylas_kutusu(yol, baslik.split(" — ")[0])
    govde = dugmeler.bicimle(govde)
    ld = {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
        {"@type": "ListItem", "position": i + 1, "name": ad, **({"item": SITE + y} if y else {})}
        for i, (ad, y) in enumerate(kirinti)]}
    nav = "".join(
        ('<span aria-hidden="true">›</span>' if i else "") + (f'<a href="{e(y)}">{e(ad)}</a>' if y and i < len(kirinti) - 1 else f"<span>{e(ad)}</span>")
        for i, (ad, y) in enumerate(kirinti))
    return f"""<!doctype html>
<html lang="tr" translate="no">
<head>
<meta charset="utf-8">
<meta name="google" content="notranslate">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{e(baslik)}</title>
<meta name="description" content="{e(aciklama)}">
<meta name="theme-color" content="#f4f7fa">
<link rel="icon" href="/ortak/logo/favicon.ico" sizes="any">
<link rel="icon" href="/ortak/logo/es-64.png" type="image/png">
<link rel="apple-touch-icon" href="/ortak/logo/apple-touch-icon.png">
<link rel="stylesheet" href="/ortak/tema.css?v=2">
<link rel="stylesheet" href="/calisma/calisma.css?v=25">
<link rel="stylesheet" href="/ingilizce/ingilizce.css?v={SURUM}">
{'<link rel="stylesheet" href="/ingilizce/anlatim.css?v=' + SURUM + '">' + chr(10) if 'class="ka"' in govde else ''}<link rel="canonical" href="{url}">
<meta property="og:type" content="article">
<meta property="og:site_name" content="Eray Hocam">
<meta property="og:locale" content="tr_TR">
<meta property="og:title" content="{e(baslik)}">
<meta property="og:description" content="{e(aciklama)}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{SITE}{resim or PAYLASIM_GORSELI}">
{PAYLASIM_OLCU if not resim else PAYLASIM_OLCU.replace('Eray Hocam · 5–8. sınıf İngilizce', e(resim_alt)) if resim_alt else ''}<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">{json.dumps(ld, ensure_ascii=False)}</script>
{"".join(ld_script(x) for x in ld_ek)}
</head>
<body class="eh-zemin{(" " + govde_sinif) if govde_sinif else ""}">
<div class="eh-ust-sar">
  <header class="eh-ust eh-cam">
    <a class="eh-marka" href="/" aria-label="Eray Hocam ana sayfa">
      <img src="/ortak/logo/es-128.png" alt="" width="40" height="40">
      <span><span class="eh-marka-ad">Eray Hocam</span><br><span class="eh-marka-alt">İngilizce</span></span>
    </a>
    <nav class="eh-menu" aria-label="Bölümler">
      <a href="/ingilizce/" class="eh-gizle-dar">Konu Anlatımları</a>
      <a href="/kelimeler/" class="eh-gizle-dar">Kelime Listeleri</a>
      <a href="/calisma/" class="eh-vurgu">Alıştırmalar</a>
    </nav>
  </header>
</div>
<main class="ig-sayfa">
<nav class="cl-yol" aria-label="Konum">{nav}</nav>
{govde}
</main>
<footer class="eh-alt">
  <span>© {datetime.date.today().year} Eray Hocam · <a href="/kvkk/">Kişisel verilerin korunması</a></span>
  <span><a href="/ingilizce/">Konu Anlatımları</a> · <a href="/kelimeler/">Kelime Listeleri</a> · <a href="/calisma/">Çalışma Kâğıtları, Kelime Alıştırmaları ve Oyunlar</a></span>
</footer>
<script src="/ingilizce/ingilizce.js?v={SURUM}" defer></script>
{'<script src="/ingilizce/anlatim.js?v=' + SURUM + '" defer></script>' + chr(10) if 'class="ka"' in govde else ''}{'<script src="/ortak/arama.js?v=' + ARAMA_SURUM + '" defer></script>' + chr(10) if 'data-arama' in govde else ''}<script src="/ortak/menu.js?v=1" defer></script>
<script src="/ortak/sayac.js?v=1" defer></script>
</body>
</html>
"""


SINIF_RENK = {5: "#d39a55", 6: "#3d8aa6", 7: "#5a63b0", 8: "#1c3563"}  # /calisma/ ile aynı


def renk(hex_, a=0.22):
    """Kart için --renk ve hafif zemin (ana sayfa kartları gibi renkten beyaza geçiş)."""
    h = hex_.lstrip("#")
    r_, g, b = (int(h[i:i + 2], 16) for i in (0, 2, 4))
    return f"--renk:{hex_};--renk-zemin:rgba({r_},{g},{b},{a})"


def sinav_sayfasi_var(kod):
    f = os.path.join(SINAV_KOK, kod, "index.html")
    return os.path.isfile(f) and open(f, encoding="utf-8").read(80).startswith("<!-- Otomatik üretildi: _araclar/sinav_sayfalari.js")


def deneme_listesi():
    """Sayfası üretilmiş Sınava Hazırlık denemeleri (sinav-hazirlik/veri.js sırasıyla): ad, kısa ad, temalar, sınıf, adres.
    Arama dizinine ve /ingilizce/<sınıf>-sinif/ sayfalarındaki deneme bağlantılarına gider (06.12.2026: Google deneme
    sayfalarına site içinden düz bağlantı bulamıyordu; /sinav/ listesi JavaScript ile ve yalnız seçili sınıf için çiziliyor)."""
    vj = os.path.join(SINAV_KOK, "veri.js")
    if not os.path.isfile(vj):
        return []
    metin = open(vj, encoding="utf-8").read()
    DERS = {"ingilizce": "İngilizce", "secmeli": "Seçmeli İngilizce"}
    l = []
    for x in json.loads(metin[metin.index("["):metin.rindex("]") + 1]):
        if not sinav_sayfasi_var(x["kod"]):
            continue
        ders, donem = DERS.get(x["ders"], "İngilizce"), x["donem"].replace(" Ortak Yazılı", " Yazılı")
        ad = f"Senaryo {x['senaryo']}" if x.get("yazili") == 2 else f"Deneme {x['deneme']}"   # 2. yazılı: her senaryoya bir sınav (06.12.2026)
        l.append({"ad": f"{x['sinif']}. Sınıf {ders} {donem} — {ad}", "kisa": f"{ders} · {ad}",
                  "donem": donem, "yazili": x.get("yazili", 1), "temalar": ", ".join(dict.fromkeys(q.get("tema_adi") for q in x["sorular"] if q.get("tema_adi"))),
                  "sinif": x["sinif"], "adres": f"/sinav/{x['kod']}/"})
    return l


def dugme(href, metin, tur=""):
    return f'<a class="cl-dugme {tur}" href="{e(href)}">{metin}</a>'   # simge, renk ve ok: dugmeler.bicimle (sayfa() uygular)


def arac_kartlari(ek=()):
    """📌 Konular sayfalarında başvuru kartları (20.12.2026 kullanıcı: küçük düğmeler dikkat çekmiyordu). ek: başa eklenecek (href, ikon, başlık, açıklama, renk)."""
    k = list(ek) + [(DIZIN_YOL, "📚", "Dil Bilgisi Dizini", "Bütün konular tek sayfada", "petrol"),
                    (FIIL_YOL, "📋", "Düzensiz Fiiller", "62 fiil: go → went, PDF", "bronz"),
                    (SOZLUK_YOL, "📖", "İngilizce–Türkçe Sözlük", "Anlam, okunuş, kitaptaki yeri", "mor")]
    return ('<nav class="ig-arac" aria-label="Başvuru">' + "".join(
        f'<a class="ig-arac-k {r}" href="{e(h)}"><span class="i" aria-hidden="true">{i}</span><span class="m"><b>{b}</b><small>{a}</small></span><span class="o" aria-hidden="true">→</span></a>'
        for h, i, b, a, r in k) + "</nav>")


def ornek(en, tr):
    return (f'<div class="gr-ornek"><button class="cl-ses" type="button" data-soyle="{e(duz(en))}" aria-label="{e(kisalt(duz(en), 80))} — dinle">🔊</button>'
            f'<div><div class="gr-en">{md(en)}</div>' + (f'<div class="gr-tr">{e(tr)}</div>' if tr else "") + "</div></div>")


def kart(ikon, baslik, icerik, etiket="h2"):
    return f'<section class="gr-kart eh-cam"><{etiket}><span>{ikon}</span>{baslik}</{etiket}>{icerik}</section>'


CIZGI_SENARYO = os.path.join(KOK, "araclar", "cizgi", "senaryo")


def cizgi_konu_karti(kod, i, konu_ad):
    """📖 Dil bilgisi çizgi romanı (20.12.2026 pilot): araclar/cizgi/senaryo/<kod>-<i>.json + calisma/veri/<kod>/cizgi-konu/<i>.webp.
    Resimler Gemini Notebook'la çizilir; metin bizim (kitap kapısı: araclar/cizgi/senaryo_denetle.py). Resimde yalnız balonlar var,
    hedef yapı aşağıdaki cümlelerde kalın; 🔊 tarayıcı sesi (ornek ile aynı). Sonunda "Fark ettin mi?" soruları."""
    f = os.path.join(CIZGI_SENARYO, f"{kod}-{i}.json")
    src = f"/calisma/veri/{kod}/cizgi-konu/{i}.webp"
    if not (os.path.exists(f) and os.path.exists(os.path.join(KOK, src.lstrip("/").replace("/", os.sep)))):
        return ""
    S = json.load(open(f, encoding="utf-8"))
    from PIL import Image
    with Image.open(os.path.join(KOK, src.lstrip("/").replace("/", os.sep))) as im:
        g, y = im.size
    satir = "".join(
        f'<div class="gr-ornek"><button class="cl-ses" type="button" data-soyle="{e(duz(en))}" aria-label="{e(kisalt(duz(en), 80))} — dinle">🔊</button>'
        f'<div><div class="gr-en"><span class="cz-kim">{e(kim)}:</span> {md(en)}</div><div class="gr-tr">{e(tr)}</div></div></div>'
        for kim, en, tr, _ in S["satirlar"])
    fark = "".join(f'<details class="cz-fark"><summary>{md(q)}</summary><p>{md(c)}</p></details>' for q, c in S.get("fark", []))
    return kart("📖", f'<span>Çizgi romanla gör: <i lang="en" class="cz-ad">{e(S["baslik"])}</i></span>',
                f'<p class="cz-yon">Önce resimlere bak ve balonları oku. Kalın yazılanlar bu konunun yapısı.</p>'
                f'<img class="cz-resim" src="{src}" width="{g}" height="{y}" style="height:auto" loading="lazy" decoding="async" '
                f'alt="{e(konu_ad)} konusunu anlatan çizgi roman: {e(S["baslik"])}">'
                f'<div class="cz-metin" lang="en">{satir}</div>'
                + (f'<h3 class="cz-fbas">🔎 Fark ettin mi?</h3>{fark}' if fark else "")
                + '<p class="cz-not">Resimler yapay zekâ ile (Gemini Notebook) çizildi; konuşmayı Eray Hocam yazdı.</p>')


def ld_script(x):
    return '<script type="application/ld+json">' + json.dumps(x, ensure_ascii=False).replace("</", "<\\/") + "</script>\n"


# ---------------------------------------------------------------- 🎬 Video Dersler (07.12.2026)
# Google bir videoyu yalnız videonun sayfanın ana içeriği olduğu "izleme sayfası"nda dizine ekler: her video kendi sayfasında,
# oynatıcı gerçek <iframe> (tıklayınca yüklenen kapak değil; Google gömülü videoyu görsün), VideoObject + bölümler (Clip).
# Bölüm bağlantıları ?t=<saniye>: ingilizce.js oynatıcıyı o saniyeden başlatır (Clip.url de aynı adresi gösterir).

def sure_iso(sn):
    d, s = divmod(int(sn), 60)
    return f"PT{d}M{s}S" if d else f"PT{s}S"


def sure_yazi(sn):
    return f"{int(sn) // 60}:{int(sn) % 60:02d}"


def video_yol(S, v=None):
    return f"/videolar/{S['kod']}/" + (f"{v['slug']}/" if v else "")


def video_resim(v):
    return f"/videolar/resim/{v.get('resim', v['slug'])}.jpg"


def video_kapak(v):
    """Listelerdeki kapak: 1280x720 asıl resim ~320 piksel gösteriliyordu (42 kapak 3,1 MB). 640x360 WebP kopya
    üretilir (/videolar/resim/k/), asıl JPG paylaşım görseli ve site haritası için kalır (13.12.2026)."""
    asil = video_resim(v)
    try:
        from PIL import Image
        kaynak = os.path.join(KOK, asil.strip("/").replace("/", os.sep))
        kucuk = f"/videolar/resim/k/{v.get('resim', v['slug'])}.webp"
        hedef = os.path.join(KOK, kucuk.strip("/").replace("/", os.sep))
        if not os.path.exists(hedef) or os.path.getmtime(hedef) < os.path.getmtime(kaynak):
            os.makedirs(os.path.dirname(hedef), exist_ok=True)
            with Image.open(kaynak) as im:
                im.convert("RGB").resize((640, 360), Image.LANCZOS).save(hedef, "WEBP", quality=80, method=6)
        return kucuk
    except Exception:
        return asil   # resim okunamazsa asıl JPG


# Gömülü oynatıcı: arayüz Türkçe (hl=tr) olunca YouTube Türkçe videoda altyazıyı kendiliğinden açmaz; cc_load_policy=0.
# enablejsapi=1: ingilizce.js oynatıcı hazır olunca / ilk oynatmada altyazı modülünü kapatır (tahtalarda altyazı çıkıyordu, 08.12.2026).
YT_PARAM = "rel=0&hl=tr&cc_lang_pref=tr&cc_load_policy=0&iv_load_policy=3&playsinline=1&enablejsapi=1"


def video_h1(v):
    return re.sub(r"\s+—\s+Video Ders \d+$", "", v["sayfa_basligi"])


def video_ld(S, v, n):
    yol = video_yol(S, v)
    bol = v["bolumler"]
    return {"@context": "https://schema.org", "@type": "VideoObject",
            "name": video_h1(v), "description": v["aciklama"],
            "thumbnailUrl": [SITE + video_resim(v)],
            "uploadDate": v["tarih"] + "T12:00:00+03:00", "duration": sure_iso(v["sure"]),
            "embedUrl": f"https://www.youtube.com/embed/{v['yt']}", "inLanguage": "tr",
            "isFamilyFriendly": True, "learningResourceType": "Video ders",
            "educationalLevel": "Ortaokul (5-8. sınıf)",
            "transcript": " ".join(m[1] for m in v["metin"]),
            "publisher": {"@type": "Organization", "name": "Eray Hocam", "url": SITE + "/",
                          "logo": {"@type": "ImageObject", "url": SITE + "/ortak/logo/icon-512.png"}},
            "hasPart": [{"@type": "Clip", "name": ad, "startOffset": t,
                         "endOffset": bol[i + 1][0] if i + 1 < len(bol) else v["sure"],
                         "url": f"{SITE}{yol}?t={t}"} for i, (t, ad) in enumerate(bol)]}


def video_soru(q):
    return (f'<div class="gr-soru"><div class="gr-sor">{md(q["q"])}</div><div class="gr-sec">'
            + "".join(f'<button type="button" class="cl-secenek"{" data-d" if oi == q["a"] else ""}>{e(o)}</button>' for oi, o in enumerate(q["ops"]))
            + f'</div><div class="gr-neden" hidden><span></span>{md(q.get("why", ""))}</div></div>')


def video_kucuk(S, v, n, simdi=False):
    """Seri listesindeki bir video: küçük resim, numara, ad, süre."""
    return (f'<a class="vd-oge eh-cam" href="{e(video_yol(S, v))}"' + (' aria-current="page"' if simdi else "") + '>'
            f'<span class="vd-kapak"><img src="{e(video_kapak(v))}" alt="" width="320" height="180" loading="lazy" decoding="async">'
            f'<span class="vd-sure">{sure_yazi(v["sure"])}</span></span>'
            f'<span class="vd-oge-metin"><small>{e(S.get("oge_kisa", "Ders"))} {n}{" · izliyorsun" if simdi else ""}</small><strong>{e(v["kisa"])}</strong></span></a>')


def video_konu_karti(S):
    """Konu anlatımı sayfalarına konan 🎬 kart: serinin videoları."""
    top = sum(v["sure"] for v in S["videolar"])
    return kart("🎬", f'Video ders: {e(S["kisa"])}',
                f'<p class="vd-not">Bu konuyu {len(S["videolar"])} kısa videoda izle (toplam {round(top / 60)} dakika). '
                f'Her videonun sonunda bir mini soru var.</p><div class="vd-liste">'
                + "".join(video_kucuk(S, v, n + 1) for n, v in enumerate(S["videolar"]))
                + f'</div><div class="cl-dugmeler">{dugme(video_yol(S), "🎬 Serinin Sayfası", "ikincil kucuk")}</div>')


def video_ilgili(S, konular):
    ks = [k for k in (konular.get(y) for y in S["konular"]) if k]
    if not ks:
        return ""
    return kart("📘", "Konu anlatımı sayfaları",
                '<p class="vd-not">Kurallar, örnek cümleler ve hızlı kontrol soruları; temalara göre:</p><div class="ig-izgara">'
                + "".join(f'<a class="ig-konu eh-cam" href="{e(k["yol"])}"><span class="gr-no" style="--renk:{e(k["renk"])}">{k["sinif"]}</span>'
                          f'<span><strong>{e(k["ad"])}</strong><small>{k["sinif"]}. Sınıf · {e(k["tema"])}</small></span></a>' for k in ks)
                + "</div>")


def video_govde(S, v, n, konular):
    vs = S["videolar"]
    yol = video_yol(S, v)
    p = ['<article class="gr-ders vd-ders">']
    p.append('<div class="gr-ust eh-cam">'
             f'<span class="gr-kucuk">🎬 {e(S.get("oge", "Video ders"))} {n} / {len(vs)} · {e(S["kisa"])}</span>'
             f'<h1>{e(video_h1(v))}</h1><p class="gr-giris">{e(v["aciklama"])}</p></div>')
    if v.get("sinav"):   # yazılı çözüm videosu: önce sınavı çözmeye yönlendir (11.12.2026)
        p.append(kart("📄", "Önce sınavı kendin çöz",
                      '<p class="vd-not">Bu video bir hazırlık sınavını soru soru çözüyor. Önce sınavı aç, cevaplarını yaz ve puanına bak; '
                      'sonra çözümü izle, yanlış yaptığın soruya bölümlerden atla.</p><div class="cl-dugmeler">'
                      + dugme(v["sinav"], "📄 Sınavı Aç ve Çöz", "petrol kucuk") + "</div>"))
    p.append(f'<div class="vd-oynatici eh-cam"><div class="vd-cerceve">'
             f'<iframe id="vd-yt" src="https://www.youtube-nocookie.com/embed/{e(v["yt"])}?{e(YT_PARAM)}" title="{e(video_h1(v))}" '
             'allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" '
             'referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe></div>'
             f'<p class="vd-bilgi"><span>⏱ {sure_yazi(v["sure"])}</span>'
             f'<a href="https://www.youtube.com/watch?v={e(v["yt"])}{"&amp;list=" + e(S["liste"]) if S["liste"] else ""}" target="_blank" rel="noopener">▶ YouTube\'da İzle</a>'
             + (f'<a href="https://www.youtube.com/playlist?list={e(S["liste"])}" target="_blank" rel="noopener">📃 Oynatma Listesi</a>' if S["liste"] else "")
             + (f'<a href="{e(v["sinav"])}">📄 Sınavı Aç</a>' if v.get("sinav") else "") + '</p></div>')
    p.append(kart("📑", "Bölümler", '<ol class="vd-bolumler">' + "".join(
        f'<li><a href="{e(yol)}?t={t}" data-t="{t}"><span class="vd-zaman">{sure_yazi(t)}</span>{e(ad)}</a></li>' for t, ad in v["bolumler"]) + "</ol>"))
    p.append(kart("📌", "Bu derste", '<ul class="vd-maddeler">' + "".join(f"<li>{e(x)}</li>" for x in v["maddeler"]) + "</ul>"))
    if v.get("sorular"):
        p.append(kart("✅", "Kendini dene" if len(v["sorular"]) == 1 else f'Alıştırma: {len(v["sorular"])} soru',
                      '<p class="vd-not">Videodaki ' + ("soru" if len(v["sorular"]) == 1 else "sorular") + '; cevabını seç, açıklaması açılır.</p>'
                      + "".join(video_soru(q) for q in v["sorular"])))
    p.append('<details class="gr-kart eh-cam vd-metin"><summary><span>📝</span>Videonun metni <small>(göster)</small></summary>'
             + "".join(f'<p lang="en" class="vd-en">{e(x)}</p>' if d == "en" else f"<p>{e(x)}</p>" for d, x in v["metin"])
             + "</details>")
    p.append(video_ilgili(S, konular))
    p.append(kart("🎬", f'{e(S["kisa"])} serisi', '<div class="vd-liste">'
                  + "".join(video_kucuk(S, x, i + 1, x is v) for i, x in enumerate(vs)) + "</div>"))
    i = n - 1
    og = S.get("oge_kisa", "Ders")
    p.append('<div class="gr-gezin">'
             + (dugme(video_yol(S, vs[i - 1]), f"← {og} {i}: {e(vs[i - 1]['kisa'])}", "ikincil") if i else dugme(video_yol(S), "← Serinin Sayfası", "ikincil"))
             + (dugme(video_yol(S, vs[i + 1]), f"{og} {i + 2}: {e(vs[i + 1]['kisa'])} →") if i + 1 < len(vs) else dugme("/videolar/", "🎬 Bütün Video Dersler"))
             + "</div></article>")
    return "\n".join(p)


def seri_govde(S, konular):
    top = sum(v["sure"] for v in S["videolar"])
    p = ['<div class="ig-bas eh-cam">'
         f'<span class="gr-kucuk">🎬 Video dersler · {len(S["videolar"])} video · toplam {round(top / 60)} dakika</span>'
         f'<h1>{e(S["ad"])}{"" if S.get("seri_not") else " Video Dersleri"}</h1><p>{e(S["aciklama"])} '
         f'{e(S.get("seri_not", "Her video 1-1,5 dakika; istediğin yerde durdurup tekrar izleyebilirsin."))}</p>'
         '<div class="cl-dugmeler">'
         + dugme(video_yol(S, S["videolar"][0]), S.get("basla", "▶ 1. Dersten Başla"), "petrol kucuk")
         + (f'<a class="cl-dugme ikincil kucuk" href="https://www.youtube.com/playlist?list={e(S["liste"])}" target="_blank" rel="noopener">📃 YouTube Oynatma Listesi</a>' if S["liste"] else "")
         + "</div></div>",
         '<section class="ig-bolum"><h2>Videolar</h2><div class="vd-liste vd-buyuk">'
         + "".join(video_kucuk(S, v, n + 1) for n, v in enumerate(S["videolar"])) + "</div></section>"]
    p.append(video_ilgili(S, konular))
    return "\n".join(p)


def videolar_govde(seriler):
    return ('<div class="ig-bas eh-cam"><h1>🎬 Video Dersler</h1>'
            '<p>İngilizce dil bilgisi konuları kısa videolarla (1-1,5 dakika, sonunda bir mini soru) ve yazılı hazırlık sınavlarının '
            'soru soru çözümleri. Videolar Eray Hocam YouTube kanalında da var; sayfalarda bölümler, videonun metni ve soruların açıklamaları bulunur.</p>'
            + ARAMA_KUTUSU
            + '<div class="cl-dugmeler"><a class="cl-dugme ikincil kucuk" href="https://www.youtube.com/@ErayHocam" target="_blank" rel="noopener">▶ YouTube Kanalı</a>'
            + dugme("/ingilizce/", "📘 Konu Anlatımları", "ikincil kucuk") + "</div></div>"
            + "".join('<section class="ig-bolum"><h2>' + e(S["ad"]) + '</h2>'
                      f'<p>{e(S["aciklama"])}</p><div class="cl-dugmeler vd-seri">{dugme(video_yol(S), "🎬 Serinin Sayfası →", "ikincil kucuk")}</div><div class="vd-liste vd-buyuk">'
                      + "".join(video_kucuk(S, v, n + 1) for n, v in enumerate(S["videolar"])) + "</div></section>" for S in seriler))


def video_site_haritasi(S, v):
    """sitemap.xml'de izleme sayfasının <video:video> etiketi."""
    x = lambda s: html.escape(str(s), quote=False)
    return ("<video:video>"
            f"<video:thumbnail_loc>{SITE}{video_resim(v)}</video:thumbnail_loc>"
            f"<video:title>{x(video_h1(v))}</video:title>"
            f"<video:description>{x(v['aciklama'])}</video:description>"
            f"<video:player_loc>https://www.youtube.com/embed/{v['yt']}</video:player_loc>"
            f"<video:duration>{int(v['sure'])}</video:duration>"
            f"<video:publication_date>{v['tarih']}T12:00:00+03:00</video:publication_date>"
            "</video:video>")


# ---------------------------------------------------------------- 🎵 Şarkılarla Öğren (18.12.2026)
# Ses dosyası sitede (/sarkilar/ses/), oynatıcı /sarkilar/sarki.js; sözler sayfada düz metin (Google okusun), Türkçesiyle.

def sarki_yol(s):
    return f"/sarkilar/{s['slug']}/"


def sarki_karti(s, kucuk=False):
    return (f'<a class="sr-kart{" sr-kucuk" if kucuk else ""}" style="--h:{int(s["renk"])}" href="{e(sarki_yol(s))}">'
            f'<small>{e(s["konu"])}</small><strong lang="en">{e(s["ad"])}</strong><i lang="en">{e(s["altbaslik"])}</i>'
            f'<span class="sr-cal">▶ Dinle ve söyle <span>{sure_yazi(s["sure"])}</span></span></a>')


def sarki_konu_karti(ss):
    """Konu anlatımı sayfalarına konan 🎵 kart: bu konunun şarkısı."""
    return kart("🎵", "Şarkıyla öğren" if len(ss) == 1 else "Şarkılarla öğren",
                '<p class="vd-not">Bu konunun şarkısını dinle, sözleri ekranda kelime kelime renklenirken sen de söyle. Her satırın Türkçesi altında.</p>'
                '<div class="sr-izgara">' + "".join(sarki_karti(s, True) for s in ss) + "</div>")


def sarki_stil():
    return f'<link rel="stylesheet" href="/sarkilar/sarki.css?v={SARKI_SURUM}">'


def sarki_govde(s, sarkilar, konular):
    p = [sarki_stil(), '<article class="gr-ders sr-ders">',
         '<div class="gr-ust eh-cam">'
         '<span class="gr-kucuk">🎵 Şarkılarla Öğren</span>'   # konu adı buraya konmaz: büyük harfe çevrilince did → DİD olur
         f'<h1><span lang="en">{e(s["ad"])}</span> şarkısı</h1><p class="gr-giris"><b>Konu: {e(s["konu"])}.</b> {e(s["aciklama"])}</p></div>',
         f'<section class="sr-oyn" style="--h:{int(s["renk"])}" aria-label="Şarkı oynatıcı: {e(s["ad"])}">'
         '<div class="sr-ust"><span class="sr-bolum" lang="en" aria-hidden="true"></span><span class="sr-bosluk"></span>'
         '<button type="button" class="sr-d sr-trd" aria-pressed="true" title="Satırların Türkçesini göster / gizle">TR Türkçesi</button>'
         '<button type="button" class="sr-d sr-kucult sr-gizle" title="Yazıyı küçült" aria-label="Yazıyı küçült">A−</button>'
         '<button type="button" class="sr-d sr-buyut sr-gizle" title="Yazıyı büyüt" aria-label="Yazıyı büyüt">A+</button>'
         '<button type="button" class="sr-d sr-tam" title="Tam ekran (tahtada söylemek için)" aria-label="Tam ekran">⛶</button></div>'
         '<div class="sr-ekran"><div class="sr-satirlar" aria-hidden="true"></div>'
         f'<div class="sr-giris"><div><b lang="en">{e(s["ad"])}</b><i lang="en">{e(s["altbaslik"])}</i></div></div></div>'
         '<div class="sr-alt"><button type="button" class="sr-d sr-onceki" title="Önceki satır" aria-label="Önceki satır">⏮</button>'
         '<button type="button" class="sr-cal-d" aria-label="Çal">▶</button>'
         '<button type="button" class="sr-d sr-sonraki" title="Sonraki satır" aria-label="Sonraki satır">⏭</button>'
         f'<div class="sr-cubuk" tabindex="0" role="slider" aria-label="Şarkının yeri" aria-valuemin="0" aria-valuemax="{int(s["sure"])}" aria-valuenow="0"><i></i></div>'
         f'<span class="sr-zaman">0:00 / {sure_yazi(s["sure"])}</span></div></section>',
         f'<p class="sr-not">🎧 Süre {sure_yazi(s["sure"])} · tür: {e(s["tur"])}. Bir satıra tıklayınca şarkı oradan çalar. '
         'Tahtada söylemek için ⛶ tam ekran.</p>']
    p.append(kart("📌", "Bu şarkıda", '<ul class="vd-maddeler">' + "".join(f'<li>{e(x)}</li>' for x in s["maddeler"]) + "</ul>"))
    soz, b = [], None
    for i, l in enumerate(s["satirlar"]):
        if l["b"] and l["b"] != b:
            b = l["b"]
            soz.append(f'<h3 lang="en">{e(b)}</h3>')
        soz.append(f'<button type="button" class="sr-soz" data-i="{i}"><span class="en" lang="en">{e(" ".join(w[0] for w in l["w"]))}</span>'
                   f'<span class="tr">{e(l["tr"])}</span></button>')
    p.append(kart("📝", "Sözleri ve Türkçesi", '<div class="sr-sozler">' + "".join(soz) + "</div>"))
    ks = [k for k in (konular.get(y) for y in s["konular"]) if k]
    if ks or s.get("video"):
        p.append(kart("📘", "Bu konuyu öğren",
                      '<p class="vd-not">Kurallar, örnek cümleler ve hızlı kontrol soruları:</p><div class="ig-izgara">'
                      + "".join(f'<a class="ig-konu eh-cam" href="{e(k["yol"])}"><span class="gr-no" style="--renk:{e(k["renk"])}">{k["sinif"]}</span>'
                                f'<span><strong>{e(k["ad"])}</strong><small>{k["sinif"]}. Sınıf · {e(k["tema"])}</small></span></a>' for k in ks)
                      + "</div>" + (f'<div class="cl-dugmeler">{dugme(s["video"], "🎬 Bu Konunun Video Dersleri", "ikincil kucuk")}</div>' if s.get("video") else "")))
    digerleri = [x for x in sarkilar if x is not s]
    if digerleri:
        p.append(kart("🎵", "Diğer şarkılar", '<div class="sr-izgara">' + "".join(sarki_karti(x, True) for x in digerleri) + "</div>"))
    p.append(f'<p class="sr-not">Sözler Eray Hocam\'ın; müzik ve ses yapay zekâyla ({e(s["uretim"])}) üretildi.</p>')
    p.append('<div class="gr-gezin">' + dugme("/sarkilar/", "← Bütün Şarkılar", "ikincil") + "</div></article>")
    veri = {"ses": s["ses"], "sure": s["sure"], "satirlar": s["satirlar"]}
    p.append('<script type="application/json" id="sr-veri">' + json.dumps(veri, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/") + "</script>")
    p.append(f'<script src="/sarkilar/sarki.js?v={SARKI_SURUM}" defer></script>')
    return "\n".join(p)


def sarki_ld(s):
    return {"@context": "https://schema.org", "@type": "MusicRecording", "name": s["ad"], "url": SITE + sarki_yol(s),
            "duration": sure_iso(s["sure"]), "inLanguage": "en", "description": s["aciklama"],
            "audio": {"@type": "AudioObject", "contentUrl": SITE + s["ses"], "encodingFormat": "audio/mpeg", "duration": sure_iso(s["sure"])},
            "recordingOf": {"@type": "MusicComposition", "name": s["ad"], "lyricist": {"@type": "Person", "name": "Eray Hocam"},
                            "lyrics": {"@type": "CreativeWork", "text": "\n".join(" ".join(w[0] for w in l["w"]) for l in s["satirlar"])}}}


def sarkilari_yaz(sarkilar, konular, adresler, arama):
    os.makedirs(SCIKTI, exist_ok=True)
    for d in os.listdir(SCIKTI):   # yalnız üretilen sayfalar silinir
        y = os.path.join(SCIKTI, d)
        if d == "index.html" or (os.path.isdir(y) and d != "ses"):
            shutil.rmtree(y) if os.path.isdir(y) else os.remove(y)
    for s in sarkilar:
        assert os.path.isfile(os.path.join(KOK, s["ses"].strip("/"))), "ses dosyası yok: " + s["ses"]
        eksik = [y for y in s["konular"] if y not in konular]
        assert not eksik, f"{s['id']}: konu sayfası yok: {eksik}"
        yol = sarki_yol(s)
        yaz(yol, sayfa(yol, f"{s['ad']} Şarkısı: {s['konu']} | Eray Hocam",
                       kisalt(f"{s['konu']} şarkısı ({s['ad']}): sözler ekranda kelime kelime renklenir, her satırın Türkçesi altında. " + s["aciklama"]),
                       [("Ana sayfa", "/"), ("Şarkılarla Öğren", "/sarkilar/"), (s["ad"], yol)],
                       sarki_govde(s, sarkilar, konular), ld_ek=[sarki_ld(s)]))
        adresler.append((yol, "0.6"))
        arama["V"].append([f"🎵 {s['ad']} şarkısı", f"{s['konu']} · şarkı · {sure_yazi(s['sure'])}", yol, " ".join(s["maddeler"])])
    govde = (sarki_stil() + '<div class="ig-bas eh-cam"><h1>🎵 Şarkılarla Öğren</h1>'
             '<p>Dil bilgisi konularını şarkıyla öğren: şarkıyı dinle, sözler ekranda kelime kelime renklenirken sen de söyle. '
             'Her satırın Türkçesi altında; istersen gizleyebilirsin. Tahtada sınıfça söylemek için tam ekran düğmesi var.</p>'
             '<div class="cl-dugmeler">' + dugme("/ingilizce/", "📘 Konu Anlatımları", "ikincil kucuk")
             + dugme("/videolar/", "🎬 Video Dersler", "ikincil kucuk") + "</div></div>"
             '<div class="sr-izgara">' + "".join(sarki_karti(s) for s in sarkilar) + "</div>"
             '<p class="sr-not">Sözler Eray Hocam\'ın; müzik ve ses yapay zekâyla üretildi. Yeni şarkılar eklendikçe burada.</p>')
    yaz("/sarkilar/", sayfa("/sarkilar/", "İngilizce Dil Bilgisi Şarkıları — Eray Hocam",
                            kisalt("İngilizce dil bilgisi şarkıları: question tags, have got, iyelik zamirleri, geçmiş zaman. "
                                   "Sözler ekranda kelime kelime renklenir, her satırın Türkçesi altında; karaoke gibi birlikte söyle."),
                            [("Ana sayfa", "/"), ("Şarkılarla Öğren", "/sarkilar/")], govde))
    adresler.append(("/sarkilar/", "0.8"))
    return len(sarkilar)


def videolari_yaz(seriler, konular, adresler, arama, video_ek):
    os.makedirs(VCIKTI, exist_ok=True)
    for d in os.listdir(VCIKTI):
        if d != "resim":
            y = os.path.join(VCIKTI, d)
            shutil.rmtree(y) if os.path.isdir(y) else os.remove(y)
    say = 0
    for S in seriler:
        sy = video_yol(S)
        kir = [("Ana sayfa", "/"), ("Video Dersler", "/videolar/"), (S["kisa"], sy)]
        top = sum(v["sure"] for v in S["videolar"])
        yaz(sy, sayfa(sy, S.get("seri_baslik", f"{S['ad']} Video Dersleri — Eray Hocam"),
                      kisalt(f"{S['ad']}: {len(S['videolar'])} {'çözüm videosu' if S.get('seri_not') else 'kısa video ders'} (toplam {round(top / 60)} dakika). " + S["aciklama"]),
                      kir, seri_govde(S, konular), resim=video_resim(S["videolar"][0])))
        adresler.append((sy, "0.7"))
        for n, v in enumerate(S["videolar"], 1):
            assert os.path.isfile(os.path.join(KOK, video_resim(v).strip("/"))), "küçük resim yok: " + video_resim(v)
            yol = video_yol(S, v)
            yaz(yol, sayfa(yol, f"{v['sayfa_basligi']} | Eray Hocam", kisalt(v["aciklama"]),
                           kir + [(f"{S.get('oge_kisa', 'Ders')} {n}: {v['kisa']}", yol)], video_govde(S, v, n, konular),
                           ld_ek=[video_ld(S, v, n)], resim=video_resim(v)))
            adresler.append((yol, "0.7"))
            video_ek[yol] = video_site_haritasi(S, v)
            arama["V"].append([f"{S['kisa']} {n}: {v['kisa']}", f"{S['ad']} · video ders · {sure_yazi(v['sure'])}", yol,
                               " ".join(v["maddeler"])])
            say += 1
    yaz("/videolar/", sayfa("/videolar/", "İngilizce Video Dersler — Eray Hocam",
                            kisalt("İngilizce dil bilgisi videoları: zamanlar, modallar, karşılaştırma, sıklık zarfları, miktar. "
                                   "Kısa dersler, mini sorular ve yazılı sınav çözümleri."),
                            [("Ana sayfa", "/"), ("Video Dersler", "/videolar/")], videolar_govde(seriler) + hakkinda(
                                "ℹ️ Video dersler hakkında",
                                [f"{len(seriler)} seride {say} video var. Konu videoları 1-1,5 dakikalık kısa derslerdir; her videonun sonunda bir mini soru, "
                                 "sayfasında da bölümler, videonun metni ve sorunun açıklaması bulunur.",
                                 "Seriler: " + " · ".join(f'<a href="{e(video_yol(S))}">{e(S["kisa"])}</a>' for S in seriler) + "."],
                                "",
                                [("Videolar hangi sınıflar için?",
                                  "5-8. sınıf İngilizce dersindeki dil bilgisi konuları için. Her videonun sayfasında, konunun hangi sınıf ve temada "
                                  "anlatıldığını gösteren konu anlatımı bağlantıları var."),
                                 ("Yazılı sınav soruları çözülüyor mu?",
                                  "Evet. “Yazılıya Hazırlık” serisinde sınava hazırlık sorularının soru soru çözümleri var. Önce soruları "
                                  '<a href="/sinav/">Sınava Hazırlık</a> bölümünde kendin çöz, sonra videoyu izle.'),
                                 ("Altyazı var mı?",
                                  "Videolar altyazı kapalı başlar; oynatıcıdaki altyazı (CC) düğmesiyle açabilirsin."),
                                 ("Videoları YouTube'da da izleyebilir miyim?",
                                  'Evet, hepsi <a href="https://www.youtube.com/@ErayHocam" target="_blank" rel="noopener">Eray Hocam YouTube kanalında</a> da var.')]),
                            resim=None))   # /ortak/paylasim/videolar.jpg (_bolum_resim)
    adresler.append(("/videolar/", "0.8"))
    return say


# 🔎 Arama başlıkları (11.12.2026, Search Console verisine göre): insanlar "have to konu anlatımı",
#    "will ile ilgili cümleler" diye arıyor; konu adı ve aranan söz başlığın başında dursun.
_INGILIZCE = re.compile(r"^(?:[a-z'’]|-(?:ing|ed|er|est|ly)\b|There\b|Present\b|Passive\b|Past\b|It's\b|I\b|I'|Whose\b|How\b|Why\b|What\b|Where\b|Who\b)")
_EK_AYRAC = re.compile(r"\s*\((?:\d+|tekrar|resim anlatırken|Giriş)\)")
_EK_SIL = re.compile(r"\s*\((?:…[^)]*|[^)]*\?)\)")   # "(… için / … mek için)", "(Have you ever been to …?)"


# 🔎 Y3 (20.12.2026): Search Console'da gösterim alıp tıklanmayan aramalar için başlığa aranan söz (sınıf, konu adı → başlığın baş kısmı)
ARAMA_BASLIK = {
    (5, "Yapabilirim / Yapamam: can"): "Yapabilirim / Yapamam Cümleleri: can / can't Konu Anlatımı",
    (5, "Nesne Zamirleri: me / him / her / us / them"): "Nesne Zamirleri (me, him, her, us, them) Nerede Kullanılır?",
    (5, "Emir Cümleleri · Hadi …"): "Emir Cümleleri ve Let's (Hadi …) Konu Anlatımı",
    (6, "Emir Cümleleri · Hadi …"): "Emir Cümleleri ve Let's (Hadi …) Konu Anlatımı",
}


def konu_baslik(k, sinif, tema=None):
    """<title>: 'Konu adı Konu Anlatımı — 5. Sınıf İngilizce'; arama sonucunda ~60 harf görünür, site adı yalnız sığarsa eklenir."""
    ozel = ARAMA_BASLIK.get((int(sinif), k["tr"].strip()))
    if ozel:
        return f"{ozel} — {sinif}. Sınıf İngilizce{f', {tema}' if tema else ''}"
    ad = k["tr"].strip()
    ara = " " if re.search(r"[0-9A-Za-zçğıöşüÇĞİÖŞÜ)]$", ad) else " · "
    b = f"{ad}{ara}Konu Anlatımı — {sinif}. Sınıf İngilizce{f', {tema}' if tema else ''}"
    return b + (" | Eray Hocam" if len(b) <= 48 else "")



def kelime_baslik(sinif, ad):
    """Kelime sayfası <title>: aranan kalıp '8. sınıf (ingilizce) friendship kelimeleri (ve anlamları)'."""
    b = f"{sinif}. Sınıf İngilizce {ad} Kelimeleri ve Anlamları"
    return b + (" (PDF)" if len(b) <= 54 else "")

def yapi_adi(k):
    """'Örnek cümleler' başlığına girecek kısa yapı adı ('will', 'have to / has to', 'Geniş Zaman'); uygun değilse None."""
    if k.get("kisa"):
        return k["kisa"]
    ad = _EK_AYRAC.sub("", _EK_SIL.sub("", k["tr"])).replace("…", "").strip()

    def ingilizce(x):
        parca = [y.strip() for y in x.split("·") if y.strip()]
        return ", ".join(parca) if parca and len(parca) <= 3 and all(_INGILIZCE.match(y) for y in parca) else None

    if ":" in ad:
        once, sonra = (x.strip() for x in ad.split(":", 1))
        if "?" in once:
            return None
        ad = (None if "?" in sonra else ingilizce(sonra)) or once
    elif "?" in ad:
        return None
    elif "·" in ad:
        ad = ingilizce(ad) or ad.split("·")[0]
    ad = re.sub(r"\s{2,}", " ", ad).strip(" ·,")
    return ad if 2 <= len(ad) <= 45 else None


def konu_aciklama(k, sinif, videolu=False):
    """meta description: konu adı + anlatımdaki adım başlıkları (her başlık kuralın kendisidir)."""
    ad = _EK_AYRAC.sub("", _EK_SIL.sub("", k["tr"])).replace(" …", "").strip()
    if ":" in ad:   # "Tavsiye: should" → "Tavsiye (should)": cümlede iki tane iki nokta olmasın
        once, sonra = (x.strip() for x in ad.split(":", 1))
        ad = f"{once} ({sonra})"
    basliklar = [html.unescape(re.sub(r"<[^>]+>", "", x)) for x in re.findall(r'<h2 class="ka-ab">(.*?)</h2>', k["html"])]
    return kisalt(f"{ad}, {sinif}. sınıf İngilizce{' videolu' if videolu else ''} konu anlatımı. " + " ".join(basliklar[:4]))


def konu_resmi(src, alt, ilk):
    """Konu sayfasının üst resmi. Ölçü yazılır (yüklenince alttaki metin kaymasın); ilk resim sayfanın en büyük
    öğesi olduğu için geç yüklenmez, öne alınır; telefona 960 piksellik hafif kopya verilir, asıl resme dokunulmaz
    (12.12.2026, Unlighthouse: LCP 4,6 sn, CLS 0,12-0,22)."""
    ek = ""
    try:
        from PIL import Image
        yol = src.split("?")[0].lstrip("/")
        asil = os.path.join(KOK, yol.replace("/", os.sep))
        with Image.open(asil) as im:
            g, y = im.size
            ek = f' width="{g}" height="{y}" style="height:auto"'
            if g > 1100:
                # /calisma/veri/6-2/img/ad.jpg -> /ingilizce/resim/6-2-ad.jpg
                p = yol.split("/")
                kucuk = f"ingilizce/resim/{p[-3]}-{p[-1]}"
                hedef = os.path.join(KOK, kucuk.replace("/", os.sep))
                if not os.path.exists(hedef) or os.path.getmtime(hedef) < os.path.getmtime(asil):
                    os.makedirs(os.path.dirname(hedef), exist_ok=True)
                    im.convert("RGB").resize((960, round(960 * y / g)), Image.LANCZOS).save(
                        hedef, "JPEG", quality=82, optimize=True, progressive=True)
                ek += (f' srcset="/{kucuk} 960w, {e(src)} {g}w"'
                       ' sizes="(max-width: 800px) 92vw, 780px"')
    except Exception:
        pass   # resim okunamazsa eski davranış (ölçüsüz, tek dosya)
    return (f'<img class="gr-resim" src="{e(src)}" alt="{e(alt)}"{ek} '
            + ('fetchpriority="high" decoding="async">' if ilk else 'loading="lazy" decoding="async">'))


def sik_sirala(sorular, tohum):
    """Hızlı kontrol şıkları: doğru cevabın yeri her soruda düzensiz seçilir (site genelinde şıklara eşit dağılır),
    bir sayfadaki bütün sorular aynı şıkta olmaz. gramer.json'daki sıra değişmez; tohum sabit, her üretimde aynı sonuç."""
    import random
    r = random.Random("hizli-" + tohum)
    for _ in range(100):
        hedef = [r.randrange(len(q["ops"])) for q in sorular]
        if len(sorular) < 2 or len(set(hedef)) > 1:
            break
    sonuc = []
    for q, h in zip(sorular, hedef):
        ops = list(q["ops"])
        d = ops.pop(q["a"])
        ops.insert(h, d)
        sonuc.append((ops, h))
    return sonuc


# ---------------------------------------------------------------- 📚 Dil Bilgisi Dizini (19.12.2026)
# /ingilizce/dil-bilgisi/: 235 konu sınıftan bağımsız dil bilgisi başlıkları altında (araclar/dil_bilgisi_dizini.json, elle
# gruplanır; konu anahtarı "<tema kodu>:<konu sırası>"). Search Console'da "have to konu anlatımı", "dönüşlü zamir" gibi genel
# aramalar vardı; konular sınıf/tema içinde dağınıktı. Konu sayfalarına da "📚 Bu konu diğer sınıflarda" kartı konur.
# YENİ KONU EKLENİNCE: json'a ekle; eklenmezse main() hata verir (her konu en az bir başlıkta olmalı).
DIZIN_YOL = "/ingilizce/dil-bilgisi/"


# ---------------------------------------------------------------- ℹ️ Bölüm sayfalarında "hakkında + sık sorulanlar" (19.12.2026)
# Search Console: /calisma/ ve /ingilizce/ üst sıralarda gösteriliyor ama az tıklanıyordu (sayfa metni 80-110 söz). Her bölüm
# sayfasının altına kısa tanıtım, sınıf sınıf tema bağlantıları ve SSS (<details>) konur. Stil calisma.css'te (.hk-*).
# /calisma/index.html elle yazılır: bölüm orada <!-- HAKKINDA --> … <!-- /HAKKINDA --> arasına buradan yazılır.
# SSS'ye yalnız sitede gerçekten olan şeyleri yaz.

def tema_listesi(temalar, href):
    return ('<div class="hk-siniflar">' + "".join(
        f'<p><strong>{s}. sınıf:</strong> ' + " · ".join(f'<a href="{e(href(t))}" lang="en">{e(baslik_harf(t["title"]))}</a>'
                                                          for t in temalar if t["sinif"] == s) + "</p>"
        for s in sorted({t["sinif"] for t in temalar})) + "</div>")


def hakkinda(baslik, giris, ara, sss, kimlik="hakkinda"):
    return (f'<section class="ig-bolum hk" id="{kimlik}"><h2>{baslik}</h2><div class="eh-cam hk-kart">'
            + "".join(f"<p>{x}</p>" for x in giris) + ara
            + '<h3>Sık sorulan sorular</h3>'
            + "".join(f'<details class="hk-soru"><summary>{e(s)}</summary><p>{c}</p></details>' for s, c in sss)
            + "</div></section>")


# ---------------------------------------------------------------- 👨‍👩‍👧 Veli rehberi (19.12.2026): /veli-rehberi/
# "Evde nasıl destek olurum?" Yalnız sitede gerçekten olan özellikler (ana sayfa veli görünümü: index.html kartları;
# Veli Portalı: veli-bilgilendirme-portal; çalışma takibi: calisma.js #/ilerleme; LGS: /lgs/). Hitap "siz". Okul adı YOK (YASAK).
VELI_REHBER_YOL = "/rehber/veli/"   # /veli ile başlayan her adres Veli Portalı uygulamasına gider: /veli-rehberi/ olmaz


def veli_rehber_govde():
    def madde(ikon, bas, metin):
        return f'<li><span class="vr-ikon" aria-hidden="true">{ikon}</span><span><strong>{bas}</strong> {metin}</span></li>'
    p = ['<div class="ig-bas eh-cam"><h1>Veliler İçin Rehber: Çocuğunuza Evde Nasıl Destek Olursunuz?</h1>'
         '<p>İngilizce bilmeseniz de çocuğunuzun derslerini takip edebilir ve evde destek olabilirsiniz. Bu sayfada veli girişiyle neleri '
         'görebileceğinizi, haftada birkaç dakikayla neler yapabileceğinizi ve sınav dönemlerinde nereye bakacağınızı bulacaksınız.</p>'
         '<div class="cl-dugmeler">' + dugme("/", "👨‍👩‍👧 Veli Girişi (Ana Sayfa)", "petrol kucuk")
         + dugme("/videolar/site-rehberi/siteyi-nasil-kullanirim/", "▶ Siteyi Nasıl Kullanırım? (7 dk Video)", "ikincil kucuk") + "</div></div>"]
    p.append(kart("🔑", "Nasıl giriş yapılır?",
        '<ol class="gr-kurallar">'
        '<li>Ana sayfada <strong>Veli girişi</strong>’ne dokunun. Çocuğunuzun <strong>okul numarasını</strong> ve size verilen '
        '<strong>6 haneli PIN</strong> kodunu yazın. Bu PIN, Veli Portalı’ndaki PIN ile aynıdır.</li>'
        '<li>Girişi bir kez yapmanız yeter: aynı telefonda siteyi bir dahaki açışınızda, çıkış yapmadıysanız doğrudan veli sayfanız gelir.</li>'
        '<li>Çocuğunuz aynı numara ve PIN ile <strong>Öğrenci girişi</strong> yapar. Aynı telefonu kullanıyorsanız sayfanın üstündeki '
        'şeritten “Öğrenci görünümüne geç” ya da “Veli görünümüne geç” diyebilirsiniz; yeniden giriş gerekmez.</li>'
        '<li>Siteyi uygulama gibi açmak için telefonun ana ekranına ekleyin: Android’de Chrome’un sağ üstündeki <strong>⋮</strong> menüsünden '
        '“Ana ekrana ekle”, iPhone’da Safari’nin <strong>Paylaş</strong> düğmesinden “Ana Ekrana Ekle”.</li></ol>'))
    p.append(kart("👀", "Veli sayfasında neler var?",
        '<ul class="vr-liste">'
        + madde("📊", "Sınav sonuçları ve dönem raporu:", "yazılı, dinleme ve konuşma sınavlarının sonuçları; sınıf ortalamasıyla karşılaştırma, "
                "ünite ünite başarı ve <em>tekrar edilmesi önerilen konular</em>. Önerilen konuların yanında o konunun anlatımına ve alıştırmasına "
                "giden bağlantılar vardır. Deneme sınavları okul sınavlarından ayrı gösterilir ve dönem notunu etkilemez. Rapor yazdırılabilir.")
        + madde("✏️", "Çalışma takibi:", "çocuğunuzun sitede hangi günler çalıştığı, hangi temada ne kadar ilerlediği. Ana sayfadaki kartta "
                "“Bu hafta kaç gün çalıştı” bilgisi de görünür.")
        + madde("🧭", "LGS Yolculuğu:", "katılan öğrencilerde haftalık soru setinin durumu (çözdü mü, sırada mı) ve ilerleme haritası.")
        + madde("📘", "Konular ve kelimeler:", "çocuğunuzun sınıfında işlenen dil bilgisi konuları ve temaların kelime listeleri. Kelime listeleri "
                "Türkçe anlamlıdır, 🔊 düğmesiyle okunuşu dinlenir ve PDF olarak yazdırılabilir.")
        + "</ul>"))
    p.append(kart("🗓️", "Haftada 3 küçük adım (İngilizce bilmeniz gerekmez)",
        '<ol class="gr-kurallar">'
        '<li><strong>Takibe bakın (2 dakika):</strong> haftada bir, veli sayfasındaki <em>Çalışma takibi</em>’ni açın. O hafta hiç çalışma yoksa '
        'birlikte 15 dakikalık bir zaman belirleyin. Düzenli kısa çalışma, seyrek uzun çalışmadan daha etkilidir.</li>'
        '<li><strong>Kelime sorun (5 dakika):</strong> o haftanın temasının kelime listesinden 5 kelime seçin. Siz Türkçesini söyleyin, o '
        'İngilizcesini söylesin; doğru mu diye 🔊 ile birlikte dinleyin.</li>'
        '<li><strong>Bir konuyu birlikte açın (10 dakika):</strong> sınav raporundaki “tekrar edilmesi önerilen konular”dan birine dokunun. '
        'Konu sayfasının sonundaki <em>Hızlı kontrol</em> sorularını çocuğunuz çözsün; doğru cevap ekranda hemen görünür.</li></ol>'))
    # Y21 (20.12.2026): Hill ve Tyson 2009 meta-analizi: ortaokulda en etkili veli desteği beklenti koymak ve sorumluluğu çocuğa bırakmak
    p.append(kart("🤝", "Ödevi sizin yapmanız gerekmez",
        '<p>Ortaokulda çocuğunuza en çok yardım eden şey, ödevi onun yerine yapmak ya da başında durup her yanlışı düzeltmek değil. '
        'Araştırmalar, bu yaşta en etkili desteğin <strong>düzenli bir çalışma saati</strong>, <strong>ilgi göstermek</strong> ve '
        '<strong>beklentiyi açıkça söylemek</strong> olduğunu gösteriyor. Ödevin sorumluluğu çocukta kalsın; siz takip edin ve ilgilenin.</p>'
        '<ul class="vr-liste">'
        + madde("⏰", "Bir saat belirleyin:", "“Her gün akşam yemeğinden önce 15 dakika İngilizce” gibi. Saat sabit olunca hatırlatmaya gerek kalmaz.")
        + madde("🎯", "Beklentinizi söyleyin:", "“Bu hafta her gün biraz çalışmanı bekliyorum” demek, “Ödevini yaptın mı?” diye sormaktan daha etkilidir.")
        + madde("💬", "Merak edin (İngilizce bilmeniz gerekmez):", "“Bugün hangi 3 kelimeyi öğrendin, bana söyler misin?”, "
                "“Bana bir cümle kur, ne demek olduğunu anlat.” Çocuğunuz anlatırken öğrendiğini pekiştirir.")
        + madde("👏", "Çabayı fark edin:", "Notu değil, düzenli çalışmayı övün: “Bu hafta 4 gün çalışmışsın, harika.”")
        + '</ul>'))
    p.append(kart("📝", "Sınav dönemlerinde",
        '<ul class="vr-liste">'
        + madde("📄", "Sınava hazırlık soruları:", '<a href="/sinav/">Sınava Hazırlık</a> bölümünde her yazılı senaryosu için ayrı bir hazırlık sınavı '
                "vardır. Ekranda cevaplanır, “Kontrol et” ile sonuç hemen görülür; istenirse yazdırılır.")
        + madde("🎬", "Çözüm videoları:", 'bazı hazırlık sınavlarının soru soru çözüm videoları <a href="/videolar/yazili-hazirlik/">Yazılıya Hazırlık</a> '
                "sayfasındadır. Önce soruları çözsün, sonra videoyu izlesin.")
        + madde("🗒️", "Tema özeti:", "her temanın sayfasındaki “Tema Özeti”, temanın kurallarını ve önemli kelimelerini tek sayfada toplar. "
                "Sınavdan önceki akşam birlikte gözden geçirmek için uygundur.")
        + "</ul>"))
    p.append(hakkinda(
        "❓ Sık sorulan sorular", [], "",
        [("PIN kodumu bilmiyorum ya da unuttum.",
          "Çocuğunuzun İngilizce öğretmeniyle iletişime geçin; PIN size yeniden iletilir."),
         ("Çocuğum çalıştığını söylüyor ama takipte görünmüyor.",
          "Çocuğunuz siteye <strong>Öğrenci girişi</strong> yapmadan, “Misafir olarak” çalıştıysa çalışması kaydedilmez ve takipte görünmez. "
          "Numara ve PIN ile giriş yapmasını hatırlatın."),
         ("Deneme sınavları dönem notunu etkiler mi?",
          "Hayır. Deneme sınavları okul sınavlarından ayrı değerlendirilir; Veli Portalı’nda ayrı bölümde ve kendi gidişatıyla gösterilir."),
         ("Kaç çocuğum varsa ayrı ayrı mı girmeliyim?",
          "Evet. Her çocuğun numarası ve PIN’i ayrıdır. Bir çocuğun sayfasından çıkış yapıp öbürünün numarası ve PIN’iyle girebilirsiniz.")],
        kimlik="sss"))
    return "\n".join(p)


YONERGE_YOL = "/yonergeler/"   # 📋 Ders kitabı ve sınav yönergeleri (19.12.2026; veri araclar/yonergeler.py)


def yonerge_govde():
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import yonergeler as Y
    def ses(en):
        return f'<button class="ig-ses" type="button" data-soyle="{e(en)}" aria-label="{e(en)}: dinle">🔊</button>'
    def bag(en):   # yönerge fiili sözlükte varsa sözlük sayfasına
        k = re.sub(r"\s*\(.*?\)", "", en).strip()
        # yalnız tam eşleşme (Cross out → "cross" yanlış anlam); sözlükte yalnız isim/sıfat anlamı olanlar bağlanmaz (number = sayı, correct = doğru)
        y = None if k.lower() in ("number", "correct") else SOZ.get(soz_anahtar(k.lower()))
        return f'<a class="sz-bag" href="{y}">{e(en)}</a>' if y else e(en)
    def tablo(satirlar):
        return '<table class="ig-kelimeler yn-tablo"><tbody>' + "".join(satirlar) + "</tbody></table>"
    p = ['<div class="ig-bas eh-cam"><span class="gr-kucuk">5–8. Sınıf İngilizce</span>'
         '<h1>İngilizce Yönergeler Ne Demek? Ders Kitabı ve Sınav Yönergeleri</h1>'
         '<p>“Listen and fill in the blanks”, “Match the words with their definitions”, “Correct the false ones”… Ders kitabında ve yazılı '
         'sınavda bir etkinliğin ne istediğini anlamak, soruyu çözmenin yarısıdır. Bu sayfada 5–8. sınıf ders kitaplarında en sık geçen '
         'yönergelerin Türkçe anlamlarını bulacaksın. 🔊 düğmesiyle okunuşunu da dinleyebilirsin.</p>'
         '<nav class="yn-git" aria-label="Bu sayfada">'
         '<a href="#fiiller">Yönerge fiilleri</a><a href="#kucuk">Küçük ama önemli kelimeler</a><a href="#kitap">Kitaptaki yönergeler</a>'
         '<a href="#sinav">Sınav yönergeleri</a><a href="#ornek">Bir yönergeyi çözmek</a></nav></div>']
    p.append(kart("🔑", "Yönerge fiilleri: ne yapmalıyım?",
        "<p>Yönergeler çoğunlukla bir <strong>emir fiiliyle</strong> başlar. Önce bu fiili bul: ne yapacağını o söyler. "
        "İki fiil <em>and</em> ile bağlanmışsa (Listen <em>and</em> repeat) ikisini de sırayla yaparsın.</p>"
        + tablo(f'<tr><td lang="en">{ses(en)}{bag(en)}</td><td><strong>{e(tr)}</strong><br><small>{e(ac)}</small></td></tr>' for en, tr, ac in Y.FIILLER))
        .replace('<section class="gr-kart', '<section id="fiiller" class="gr-kart', 1))
    p.append(kart("🔎", "Yönergelerdeki küçük ama önemli kelimeler",
        "<p>Fiili anladıktan sonra yönergenin geri kalanı <em>nasıl</em> yapacağını söyler: eşinle mi, metne göre mi, verilen kelimelerle mi?</p>"
        + tablo(f'<tr><td lang="en">{ses(en)}{e(en)}</td><td>{e(tr)}</td></tr>' for en, tr in Y.KUCUK))
        .replace('<section class="gr-kart', '<section id="kucuk" class="gr-kart', 1))
    p.append(kart("📕", "Ders kitabında sık geçen yönergeler",
        "<p>5, 6, 7 ve 8. sınıf ders kitaplarında en çok karşılaşacağın yönerge kalıpları. Etkinlikteki kelimeler biraz farklı olabilir "
        "(ör. <em>words</em> yerine <em>phrases</em>), ama kalıp aynıdır.</p>"
        + tablo(f'<tr><td lang="en">{ses(en)}{e(en)}</td><td>{e(tr)}</td></tr>' for en, tr in Y.KITAP))
        .replace('<section class="gr-kart', '<section id="kitap" class="gr-kart', 1))
    p.append(kart("✏️", "Yazılı sınavlarda sık yönergeler",
        '<p>Sınavda yönergeyi okumadan cevap yazma: “Write <strong>questions</strong>” diyorsa cevap değil soru yazarsın; '
        '“<strong>Correct</strong> the false ones” diyorsa yalnız D/Y yazmak yetmez. Kendini denemek için '
        '<a href="/sinav/">Sınava Hazırlık</a> bölümüne bak.</p>'
        + tablo(f'<tr><td lang="en">{ses(en)}{e(en)}</td><td>{e(tr)}</td></tr>' for en, tr in Y.SINAV))
        .replace('<section class="gr-kart', '<section id="sinav" class="gr-kart', 1))
    en, parcalar, tr, orn = Y.ORNEK
    p.append(kart("🧩", "Bir yönergeyi parça parça çözmek",
        f'<p>Örnek yönerge:</p><p class="yn-ornek" lang="en">{ses(en)}<strong>{e(en)}</strong></p>'
        '<ol class="gr-kurallar">' + "".join(f'<li><span lang="en"><strong>{e(a)}</strong></span> → {e(b)}</li>' for a, b in parcalar) + "</ol>"
        f'<p><strong>Türkçesi:</strong> {e(tr)}</p>'
        '<p><strong>Ne yaparsın?</strong> 5. etkinliğe dön, oradaki kuralları oku. Her kural için <em>must</em> (zorunlu) ya da '
        "<em>can't</em> (yasak) ile bir cümle yaz:</p>"
        + "".join(ornek(x, "") for x in orn)
        + '<p>Konuyu tekrar etmek istersen: <a href="/ingilizce/5-sinif/school-life/yasaklar-mustnt-cant/">Yasaklar: mustn’t / can’t</a>.</p>')
        .replace('<section class="gr-kart', '<section id="ornek" class="gr-kart', 1))
    p.append(hakkinda(
        "❓ Sık sorulan sorular", [], "",
        [("Yönergedeki bir kelimeyi bilmiyorum, ne yapmalıyım?",
          'Önce fiili bul (Read, Write, Match…): ne yapacağını o söyler. Bilmediğin diğer kelimeleri <a href="/sozluk/">İngilizce–Türkçe Okul Sözlüğü</a>’nde arayabilirsin; '
          "sözlük her kelimenin ders kitabında hangi sayfada geçtiğini de gösterir."),
         ("“In pairs” ne demek?", "Eşinle, ikili çalışarak demek. “In groups of 4” ise dörderli gruplar hâlinde demektir."),
         ("“Fill in the blanks” ile “Complete” arasında fark var mı?",
          "İkisi de boş kalan yerleri doldurmanı ister. “Fill in the blanks” genelde tek kelimelik boşluklar içindir; “Complete” bir cümlenin, tablonun ya da diyaloğun eksik kısmını tamamlamayı da kapsar."),
         ("“Correct the false ones” ne demek?",
          "“Yanlış olanları düzelt” demek. Doğru/Yanlış etkinliğinde Y (F) dediğin cümleleri, metne göre doğru olacak biçimde yeniden yazarsın."),
         ("“Give reasons” ne demek?", "“Nedenlerini söyle” demek. Cevabını “because …” ile açıklarsın: I like summer because I can swim.")],
        kimlik="sss"))
    return "\n".join(p)


def calisma_hakkinda(temalar, tyol):
    return hakkinda(
        "ℹ️ Alıştırmalar hakkında",
        ["Her temada üç tür çalışma var: <strong>çalışma kâğıtları</strong> (ekranda sürükle-bırak ve yazarak çözülür, cevaplar anında "
         "kontrol edilir), <strong>kelime alıştırmaları</strong> (kartlar, yazarak öğren ve test) ve <strong>oyunlar</strong>. "
         "Temalarda ayrıca dinleme ve konuşma bölümleri bulunur.",
         'Konuyu önce okumak istersen <a href="/ingilizce/">konu anlatımlarına</a>, kelimeler için <a href="/kelimeler/">kelime listelerine</a> bak. '
         "Bir temanın bütün çalışma kâğıtlarını görmek için temasını seç:"],
        tema_listesi(temalar, lambda t: tyol[t["kod"]] + "#kagitlar"),
        [("Giriş yapmak gerekiyor mu?",
          "Hayır. Eray Hoca'nın öğrencileri okul numarası ve PIN ile girer; çalışmaları öğretmenine ulaşır, ilerlemesi ve rozetleri kaydedilir. "
          "Diğer herkes “Misafir olarak” çalışabilir; misafirden okul numarası istenmez, ad yazmak da isteğe bağlıdır."),
         ("Cevap anahtarı var mı?",
          "Ekranda çözerken her cevap anında kontrol edilir. Bir kâğıdın bütün cevaplarını görmek için önce her soruyu en az bir kez cevaplaman gerekir. "
          "PDF'lerde cevap anahtarı yoktur."),
         ("Çalışma kâğıtlarını yazdırabilir miyim?",
          "Evet. Kâğıtların PDF'ini tema sayfasındaki 📄 PDF bağlantısından indirip yazdırabilirsin."),
         ("Hangi sınıflar için?",
          f"5, 6, 7 ve 8. sınıf İngilizce dersinin {len(temalar)} temasının hepsi için; temalar MEB ders kitabındaki sırayla.")])


def konu_yollari(G, tema_yolu):
    """Konu adresleri (tema içinde benzersiz; "en" alanı örnek cümle, adres Türkçe konu adından)."""
    kyollar, kullanilan = [], set()
    for k in G["topics"]:
        s = slug(k["tr"]) or "konu"
        s0, n = s, 2
        while s in kullanilan:
            s, n = f"{s0}-{n}", n + 1
        kullanilan.add(s)
        kyollar.append(tema_yolu + s + "/")
    return kyollar


def dizin_hazirla(temalar, tyol):
    D = json.load(open(DIZIN_VERI, encoding="utf-8"))
    bilgi = {}
    for t in temalar:
        G = json.load(open(os.path.join(VERI, t["kod"], "gramer.json"), encoding="utf-8"))
        for i, (k, y) in enumerate(zip(G["topics"], konu_yollari(G, tyol[t["kod"]]))):
            bilgi[f"{t['kod']}:{i}"] = {"yol": y, "ad": k["tr"], "sinif": t["sinif"], "no": t["no"], "i": i,
                                        "kod": t["kod"], "tema": baslik_harf(t["title"]), "renk": t["color"]}
    uyelik, idler = {}, set()
    for b in D:
        for c in b["kavramlar"]:
            c["id"] = s = c.get("id") or slug(c["ad"]) or "konu"
            assert s not in idler and s != b["id"], f"dizin kimliği tekrar ediyor: {s}"
            idler.add(s)
            bilinmeyen = [x for x in c["konular"] if x not in bilgi]
            assert not bilinmeyen, f"dil_bilgisi_dizini.json'da olmayan konu: {bilinmeyen}"
            c["konular"] = sorted(set(c["konular"]), key=lambda x: (bilgi[x]["sinif"], bilgi[x]["no"], bilgi[x]["i"]))
            for x in c["konular"]:
                uyelik.setdefault(x, []).append(c)
    eksik = [f"{x} {bilgi[x]['ad']}" for x in bilgi if x not in uyelik]
    assert not eksik, f"Dil Bilgisi Dizini'nde yeri olmayan konular (araclar/dil_bilgisi_dizini.json): {eksik}"
    return D, bilgi, uyelik


# ✍️ "… ile ilgili cümleler" (araclar/cumle_sayfalari.py) ve 📘 kitaptaki yönergeler (araclar/kitap_cumleleri.py), 19.12.2026
def cumle_sayfalari():
    """Dizin başlık kimliği → cümle sayfası yolu."""
    v = os.path.join(KOK, "araclar", "cumle_sayfalari.json")
    return {k["kavram"]: f'/ingilizce/dil-bilgisi/{k["yol"]}/' for k in json.load(open(v, encoding="utf-8"))} if os.path.exists(v) else {}


def kitap_temalari():
    """Kitap yönergesi verisi olan temalar (araclar/kitap_cumleleri/<sınıf>-<tema>.json)."""
    d = os.path.join(KOK, "araclar", "kitap_cumleleri")
    return sorted(f[:-5] for f in os.listdir(d) if f.endswith(".json")) if os.path.isdir(d) else []


def dizin_govde(D, bilgi, konu_video):
    say = sum(len(b["kavramlar"]) for b in D)
    cumle = cumle_sayfalari()
    p = ['<div class="ig-bas eh-cam"><h1>İngilizce Dil Bilgisi Konuları</h1>'
         f'<p>5, 6, 7 ve 8. sınıfta işlenen bütün İngilizce dil bilgisi konuları, sınıftan bağımsız olarak tek sayfada: {say} başlık, '
         f'{len(bilgi)} konu anlatımı. Bir konu bul; hangi sınıfta, hangi temada anlatıldığını gör ve tıkla. Aynı konu birden çok sınıfta '
         'geçiyorsa önce küçük sınıfınkini oku, sonra büyüğe geç.</p>' + ARAMA_KUTUSU
         + '<nav class="db-git" aria-label="Bölümler">'
         + "".join(f'<a href="#{b["id"]}">{b["ikon"]} {e(b["bolum"] if ":" in b["bolum"] else dugmeler.buyut(b["bolum"]))}</a>' for b in D) + "</nav></div>"]
    for b in D:
        p.append(f'<section class="ig-bolum" id="{b["id"]}"><h2>{b["ikon"]} {e(b["bolum"])}</h2>')
        for c in b["kavramlar"]:
            p.append(f'<div class="ig-kat eh-cam db-kavram" id="{c["id"]}"><h3>{e(c["ad"])} <small lang="en">{e(c["en"])}</small></h3>'
                     f'<p class="db-aciklama">{md(c["aciklama"])}</p><div class="db-konular">'
                     + "".join(f'<a class="db-konu" href="{e(x["yol"])}"><span class="gr-no" style="--renk:{e(x["renk"])}">{x["sinif"]}</span>'
                               f'<span><strong>{e(x["ad"])}</strong><small>{x["sinif"]}. sınıf · {x["no"]}. Tema: <span lang="en">{e(x["tema"])}</span>'
                               + (" · 🎬 video" if x["yol"] in konu_video else "") + "</small></span></a>"
                               for x in (bilgi[k] for k in c["konular"]))
                     + "</div>" + (f'<p class="db-bag"><a href="{e(c["ek"][0])}">{e(c["ek"][1])} →</a></p>' if c.get("ek") else "")
                     + (f'<p class="db-bag"><a href="{cumle[c["id"]]}">✍️ {e(c["ad"])}: 10 Örnek Cümle →</a></p>' if c["id"] in cumle else "")
                     + "</div>")
        p.append("</section>")
    return "\n".join(p)


def dizin_konu_karti(anahtar, bilgi, uyelik):
    """Konu sayfasında: aynı başlıktaki öteki konular (başka tema / sınıf) + dizindeki başlık(lar)ına bağlantı."""
    ben = bilgi[anahtar]
    kavramlar = uyelik[anahtar]
    diger, gor = [], set()
    for c in kavramlar:
        for x in c["konular"]:
            if bilgi[x]["kod"] != ben["kod"] and bilgi[x]["yol"] not in gor:
                gor.add(bilgi[x]["yol"]); diger.append(bilgi[x])
    diger.sort(key=lambda x: (x["sinif"] == ben["sinif"], x["sinif"], x["no"], x["i"]))   # önce öteki sınıflar
    diger = sorted(diger[:8], key=lambda x: (x["sinif"], x["no"], x["i"]))
    bas = "Bu konu başka temalarda da var" if diger else "Dil Bilgisi Dizini"
    return kart("📚", bas,
                ('<div class="db-konular db-kucuk">' + "".join(
                    f'<a class="db-konu" href="{e(x["yol"])}"><span class="gr-no" style="--renk:{e(x["renk"])}">{x["sinif"]}</span>'
                    f'<span><strong>{e(x["ad"])}</strong><small>{x["sinif"]}. sınıf · <span lang="en">{e(x["tema"])}</span></small></span></a>'
                    for x in diger) + "</div>" if diger else "")
                + '<p class="db-bag">Dil Bilgisi Dizini’nde: '
                + " · ".join(f'<a href="{DIZIN_YOL}#{c["id"]}">{e(c["ad"])}</a>' for c in kavramlar) + "</p>"
                + "".join(f'<p class="db-bag"><a href="{e(c["ek"][0])}">{e(c["ek"][1])} →</a></p>' for c in kavramlar if c.get("ek")))


# ---------------------------------------------------------------- 📋 Düzensiz fiiller listesi (19.12.2026)
# /ingilizce/duzensiz-fiiller/ — araclar/duzensiz_fiiller.json: ders kitaplarında (5-8, Open Ended Questions/_kaynak/kitap)
# geçmiş hâli geçen düzensiz fiiller; "sinif" = geçmiş hâlinin geçtiği kitaplar, "sik" = en sık 20. Örnek cümleler elle yazıldı.
# Yazdırma / PDF: ingilizce.css @page fiil (tek A4, iki sütun) — PDF'i araclar/fiil_pdf.py basar (FIIL_PDF).
FIIL_YOL = "/ingilizce/duzensiz-fiiller/"
FIIL_VERI = os.path.join(KOK, "araclar", "duzensiz_fiiller.json")
FIIL_PDF = "/ingilizce/duzensiz-fiiller/duzensiz-fiiller.pdf"
FIIL_PDF_KAYNAK = os.path.join(KOK, "araclar", "seo_ek", "duzensiz-fiiller.pdf")   # ingilizce/ her çalıştırmada silinir


def fiil_govde(F):
    sik = [f for f in F if f["sik"]]
    pdf_var = os.path.exists(FIIL_PDF_KAYNAK)
    p = ['<div class="ig-bas eh-cam kl-bas df-bas"><span class="gr-kucuk">5–8. Sınıf İngilizce</span><span class="kl-rozet">erayhocam.com</span>'
         '<h1>İngilizce Düzensiz Fiiller Listesi</h1>'
         f'<p class="kl-ozet">5, 6, 7 ve 8. sınıf İngilizce ders kitaplarında geçmiş zamanla kullanılan {len(F)} düzensiz fiil: yalın hâli (V1), '
         'geçmiş hâli (V2), Türkçe anlamı ve örnek cümlesiyle. 🔊 ile okunuşunu dinle, sınıfına göre süz; ⭐ işaretli olanlar en sık kullanılan '
         f'{len(sik)} fiil, önce onları öğren.</p>'
         '<div class="cl-dugmeler">'
         + (f'<a class="cl-dugme petrol kucuk" href="{FIIL_PDF}" download="Eray Hocam - Düzensiz Fiiller Listesi.pdf">📄 PDF Olarak Kaydet</a>' if pdf_var else "")
         + '<button class="cl-dugme ikincil kucuk" type="button" data-yazdir>🖨 Yazdır</button>'
         + dugme(DIZIN_YOL + "#gecmis-zaman-ed-did-ve-duzensiz-fiiller", "📚 Geçmiş Zaman Konuları", "ikincil kucuk") + "</div></div>"]
    p.append('<section class="ig-bolum df-kural"><h2>📏 Düzenli ve düzensiz fiil</h2><div class="eh-cam hk-kart">'
             '<p><strong>Düzenli fiiller</strong> geçmiş zamanda <strong>-ed</strong> alır: <span lang="en">play → played, visit → visited, study → studied</span>. '
             '<strong>Düzensiz fiillerin</strong> kendine özgü bir geçmiş hâli vardır ve ezberlenir: <span lang="en">go → went, see → saw, eat → ate</span>.</p>'
             '<p>Olumsuz cümlede ve soruda <strong>did / didn’t</strong> gelir; fiil yine <strong>yalın hâline</strong> döner: '
             '<span lang="en">I went to school. → I <strong>didn’t go</strong> to school. → <strong>Did</strong> you <strong>go</strong> to school?</span> '
             '(<span lang="en">didn’t went</span> yanlıştır.)</p>'
             '<p>Bazı fiillerin geçmiş hâli yazılışta aynı kalır: <span lang="en">put → put, cut → cut, hit → hit</span>. '
             '<span lang="en">read → read</span> aynı yazılır ama geçmiş hâli “red” diye okunur.</p></div></section>')
    p.append('<div class="df-suzgec" role="group" aria-label="Süzgeç"><button type="button" class="df-sec" aria-pressed="true" data-s="">Hepsi</button>'
             f'<button type="button" class="df-sec" aria-pressed="false" data-s="sik">⭐ En sık {len(sik)}</button>'
             + "".join(f'<button type="button" class="df-sec" aria-pressed="false" data-s="{s}">{s}. sınıf</button>' for s in (5, 6, 7, 8))
             + '<input type="search" class="df-ara" placeholder="Fiil ara: go, went, gitmek…" aria-label="Fiil ara"></div>')
    p.append('<div class="eh-cam df-kutu"><table class="df-tablo"><thead><tr><th>Yalın hâli (V1)</th><th>Geçmiş hâli (V2)</th><th>Anlamı</th>'
             '<th class="df-orn">Örnek</th></tr></thead><tbody>')
    for f in F:
        ara = " ".join([f["v1"], f["v2"], f["tr"]]).lower()
        v2_soyle = f["v2"].replace(" / ", ", ")
        p.append(f'<tr data-s="{" ".join(map(str, f["sinif"]))}{" sik" if f["sik"] else ""}" data-ara="{e(ara)}">'
                 f'<td lang="en"><button class="ig-ses" type="button" data-soyle="{e(f["v1"])}, {e(v2_soyle)}" aria-label="{e(f["v1"])}, {e(f["v2"])} — dinle">🔊</button>'
                 f'<strong>{e(f["v1"])}</strong>{" <span class=df-yildiz title=\"En sık kullanılanlardan\">⭐</span>" if f["sik"] else ""}</td>'
                 f'<td lang="en"><strong class="df-v2">{e(f["v2"])}</strong></td><td>{e(f["tr"])}'
                 f'<small class="df-sinif">{" · ".join(f"{s}." for s in f["sinif"])} sınıf</small></td>'
                 f'<td class="df-orn"><span lang="en">{e(f["ornek"][0])}</span><small>{e(f["ornek"][1])}</small></td></tr>')
    p.append('</tbody></table><p class="df-yok" hidden>Bu süzgeçte fiil yok.</p></div>')
    p.append(hakkinda(
        "ℹ️ Düzensiz fiiller hakkında",
        ["Listede yalnız ortaokul İngilizce ders kitaplarında geçmiş hâliyle kullanılan fiiller var; “arise, forbid” gibi "
         "ortaokulda karşına çıkmayacak fiiller eklenmedi. Fiilin altındaki “6. · 7. sınıf” yazısı, geçmiş hâlinin hangi sınıfların kitabında geçtiğini gösterir.",
         f'Geçmiş zamanın anlatımı ve alıştırmaları için <a href="{DIZIN_YOL}#gecmis-zaman-ed-did-ve-duzensiz-fiiller">geçmiş zaman konularına</a> bak.'],
        "",
        [("Fiillerin 3. hâli (V3) neden yok?",
          "3. hâl (go – went – gone) “present perfect” ve edilgen yapılarda kullanılır; bu konular lisede işlenir. "
          "Ortaokulda geçmiş zaman için yalın hâl ile geçmiş hâli bilmek yeter."),
         ("Düzensiz fiilleri nasıl ezberlerim?",
          "Önce ⭐ işaretli en sık 20 fiille başla. Her gün 5 fiil seç: 🔊 ile dinle, yüksek sesle “go – went” diye tekrar et, sonra kendi "
          "hayatından bir cümle kur (I went to the park yesterday.). PDF'i yazdırıp Türkçe sütunu kapatarak kendini dene."),
         ("“did” gelince neden fiil değişmiyor?",
          "Geçmiş zaman bilgisini did taşır; fiile ikinci kez geçmiş eki konmaz. Bu yüzden “Did you see?”, “I didn’t see” doğru; "
          "“Did you saw?”, “I didn’t saw” yanlıştır."),
         ("read neden aynı yazılıp farklı okunur?",
          "read fiilinin yalın hâli “riid”, geçmiş hâli “red” diye okunur; yazılışları aynıdır. 🔊 düğmesiyle ikisini art arda dinleyebilirsin.")],
        kimlik="duzensiz-hakkinda"))
    return "\n".join(p)


def konu_govde(t, G, i, k, tyol, kyollar, ek="", son=""):
    sinif, no = t["sinif"], t["no"]
    ad = baslik_harf(t["title"])
    ks = next((x for x in t.get("kagitlar", []) if k.get("ws") and x["id"] == f"gr{k['ws']}"), None)
    p = []
    p.append('<article class="gr-ders">')
    p.append('<div class="gr-ust eh-cam">'
             f'<span class="gr-kucuk">{sinif}. Sınıf · {no}. Tema: <span lang="en">{e(ad)}</span> · {e(G["groups"].get(k["group"], ""))}</span>'
             f'<h1>{e(k["tr"])}</h1><p class="gr-alt">{e(k["en"])}</p>'
             + "".join(konu_resmi(s, k["tr"], n == 0) for n, s in enumerate(k.get("img", [])))
             + '<div class="cl-dugmeler">'
             '<button class="cl-dugme kucuk" type="button" data-ka="ac">🖥 Tahtada Aç</button>'
             '<button class="cl-dugme ikincil kucuk" type="button" data-ka="yaz">🖨 Yazdır</button>'
             + (dugme(f"/calisma/#/t/{t['kod']}/ks/{ks['id']}", "📝 Bu Konunun Çalışma Kâğıdını Çöz", "petrol kucuk") if ks else "")
             + "</div></div>")
    if ek:
        p.append(ek)   # 🎬 bu konunun video dersi
    p.append(k["html"].replace(">Cevabı göster<", ">Cevabı Göster<"))   # adım adım anlatım + mini alıştırma (anlatim.json ← Erayhocam/konu-anlatimi-ornek/ortak.py)
    if k.get("quick"):
        p.append(kart("✅", "Hızlı kontrol", "".join(
            f'<div class="gr-soru" data-t="{t["kod"]}" data-q="{e(q["q"])}"><div class="gr-sor">{md(q["q"])}</div><div class="gr-sec">'
            + "".join(f'<button type="button" class="cl-secenek"{" data-d" if oi == a else ""}>{e(o)}</button>' for oi, o in enumerate(ops))
            + f'</div><div class="gr-neden" hidden><span></span>{md(q.get("why", ""))}</div></div>'
            for q, (ops, a) in zip(k["quick"], sik_sirala(k["quick"], f'{t["kod"]}-{i}')))))
    if son:
        p.append(son)   # 📚 bu konu diğer sınıflarda (Dil Bilgisi Dizini)
    onceki = (G["topics"][i - 1], kyollar[i - 1]) if i else None
    sonraki = (G["topics"][i + 1], kyollar[i + 1]) if i + 1 < len(G["topics"]) else None
    p.append('<div class="gr-gezin">'
             + (dugme(onceki[1], "← " + e(onceki[0]["tr"]), "ikincil") if onceki else "<span></span>")
             + (dugme(sonraki[1], e(sonraki[0]["tr"]) + " →") if sonraki else dugme(tyol, f"{no}. Temaya Dön"))
             + "</div></article>")
    return "\n".join(p)


def tema_govde(t, K, G, kyollar, onceki, sonraki):
    kod, sinif, no = t["kod"], t["sinif"], t["no"]
    ad = baslik_harf(t["title"])
    kelime_say = sum(len(c["words"]) for c in K)
    p = []
    p.append('<div class="ig-bas eh-cam">'
             f'<span class="gr-kucuk">{sinif}. Sınıf İngilizce · {no}. Tema</span>'
             f'<h1>{e(ad)} <small style="font-weight:600;color:var(--eh-soluk)">({e(t["titleTr"])})</small></h1>'
             f'<p>{sinif}. sınıf İngilizce {no}. tema “{e(ad)}” için {len(G["topics"])} dil bilgisi konusunun anlatımı, '
             f'<a href="{e(kelime_yol(t))}">kelime listesi</a> ({kelime_say} kelime ve kalıp, Türkçe anlamlarıyla), çalışma kâğıtları ve oyunlar.</p>'
             '<div class="cl-dugmeler">'
             + dugme(kelime_yol(t), "📖 Kelime Listesi", "kucuk")
             + dugme(ozet_yol(t), "📄 Tema Özeti (Tek Sayfa)", "petrol kucuk")
             + (dugme(ozet_yol(t)[:-len("ozet/")] + "kitap/", "📘 Kitaptaki Yönergeler", "ikincil kucuk") if kod in kitap_temalari() else "")
             + dugme(f"/calisma/#/t/{kod}/kelime", "🔤 Kelime Alıştırmaları", "ikincil kucuk")
             + dugme(f"/calisma/#/t/{kod}/kagit", "📝 Çalışma Kâğıtları", "ikincil kucuk")
             + dugme(f"/calisma/#/t/{kod}/oyun", "🎮 Oyunlar", "ikincil kucuk")
             + "</div></div>")
    # dil bilgisi
    p.append('<section class="ig-bolum" id="dil-bilgisi"><h2>📘 Dil bilgisi konuları</h2>'
             '<p>Konuya tıkla; tablolarla adım adım anlatım, mini alıştırma ve hızlı kontrol soruları açılır. Her konu tahtada açılabilir ve yazdırılabilir.</p>')
    grup = None
    for i, k in enumerate(G["topics"]):
        if k["group"] != grup:
            if grup is not None:
                p.append("</div>")
            grup = k["group"]
            p.append(f'<div class="ig-grup">{e(G["groups"].get(grup, ""))}</div><div class="ig-izgara">')
        p.append(f'<a class="ig-konu eh-cam" href="{e(kyollar[i])}"><span class="gr-no" style="--renk:{e(t["color"])}">{i + 1}</span>'
                 f'<span><strong>{e(k["tr"])}</strong><small>{e(k["en"])}</small></span></a>')
    if grup is not None:
        p.append("</div>")
    p.append("</section>")
    # kelimeler: listenin kendisi 📖 Kelime Listeleri bölümünde (/kelimeler/…); burada bağlantı kartı
    kyol = kelime_yol(t)
    p.append(f'<section class="ig-bolum" id="kelimeler"><h2>🔤 {e(ad)} kelimeleri</h2>'
             '<p>Temanın kelime listesi Kelime Listeleri bölümünde: Türkçe anlamları, okunuşları ve PDF olarak kaydetme.</p><div class="ig-izgara">'
             f'<div class="ig-konu ig-ks eh-cam"><a class="ig-ks-ana" href="{e(kyol)}"><span style="font-size:22px">📖</span>'
             f'<span><strong>Kelime listesini aç</strong><small>{kelime_say} kelime ve kalıp · {len(K)} grup: '
             + e(", ".join(c["cat"] for c in K[:4]) + (" …" if len(K) > 4 else "")) + '</small></span></a>'
             + pdf_bag(t) + '</div></div></section>')
    # kâğıtlar
    if t.get("kagitlar"):
        p.append('<section class="ig-bolum" id="kagitlar"><h2>📝 Çalışma kâğıtları</h2><p>Ekranda sürükle-bırak ile çözülür; cevaplar anında kontrol edilir. '
                 'Yazdırıp kâğıt üzerinde çalışmak için 📄 PDF bağlantısını kullan (cevap anahtarı yok).</p><div class="ig-izgara">')
        pdfler = pdf_listesi()
        for x in t["kagitlar"]:
            pdf = ""
            if f'{kod}/{x["id"]}' in pdfler:
                dosya = re.sub(r'\s+', " ", re.sub(r'[\/:*?"<>|]+', " ", f'Eray Hocam - {t["sinif"]}. Sınıf {t["title"]} - {x["baslik"]}'
                                                   + (f' - {x["ad"]}' if x.get("ad") else "")))[:150].strip() + ".pdf"
                pdf = (f'<a class="ig-ks-pdf" href="/calisma/pdf/{kod}/{e(x["id"])}.pdf" download="{e(dosya)}" '
                       f'aria-label="{e(x.get("ad") or x["baslik"])} — PDF indir"><img src="/ortak/simge/pdf.svg" alt="" width="18" height="18" decoding="async">PDF</a>')
            p.append(f'<div class="ig-konu ig-ks eh-cam"><a class="ig-ks-ana" href="/calisma/#/t/{kod}/ks/{e(x["id"])}"><span style="font-size:22px">📝</span>'
                     + (f'<span><small class="ig-etiket">{e(x.get("etiket") or x["baslik"])}</small><strong>{e(x["ad"])}</strong>'
                        + (f'<small>{e(x["aciklama"])}</small>' if x.get("aciklama") else "")
                        if x.get("ad") else
                        f'<span><strong>{e(x["baslik"])}</strong>' + (f'<small>{e(x["alt"])}</small>' if x.get("alt") else ""))
                     + "</span></a>" + pdf + "</div>")
        p.append("</div></section>")
    p.append('<div class="gr-gezin">'
             + (dugme(onceki[1], f"← {onceki[0]['no']}. Tema: {e(baslik_harf(onceki[0]['title']))}", "ikincil") if onceki else "<span></span>")
             + (dugme(sonraki[1], f"{sonraki[0]['no']}. Tema: {e(baslik_harf(sonraki[0]['title']))} →") if sonraki else dugme(f"/ingilizce/{sinif}-sinif/", f"{sinif}. Sınıf Temaları"))
             + "</div>")
    return "\n".join(p)


def kelime_yol(t):
    return f"/kelimeler/{t['sinif']}-sinif/{slug(t['title'])}/"


def kelime_pdf_ad(t):
    """kelimeler/pdf/ altındaki dosya adı (uzantısız): 6-sinif-school-life"""
    return f"{t['sinif']}-sinif-{slug(t['title'])}"


def kelime_ozet(t, K):
    """PDF'in yeniden üretilmesi gerekip gerekmediği: kelimeler + başlık + yazdırma düzeni sürümü (kelime_pdf.py de bunu kullanır)."""
    import hashlib
    veri = json.dumps([KELIME_PDF_SURUM, SURUM, t["sinif"], t["no"], t["title"], t["titleTr"], K], ensure_ascii=False)
    return hashlib.sha1(veri.encode("utf-8")).hexdigest()[:10]


def pdf_bag(t, metin='<img src="/ortak/simge/pdf.svg" alt="" width="18" height="18" decoding="async">PDF'):
    """Kelime listesinin hazır PDF'ine indirme bağlantısı (?v= yok: PDF no-cache verilir, ek Google'da kopya sayılıyordu)."""
    ad = f'Eray Hocam - {t["sinif"]}. Sınıf {baslik_harf(t["title"])} Kelimeleri.pdf'
    return (f'<a class="ig-ks-pdf" href="/kelimeler/pdf/{kelime_pdf_ad(t)}.pdf" download="{e(ad)}" '
            f'aria-label="{e(baslik_harf(t["title"]))} kelimeleri — PDF indir">{metin}</a>')


# 📄 Tema özeti (13.12.2026): her tema için tek sayfalık tekrar kâğıdı. İçerik gramer.json ve kelime.json'dan kendiliğinden
#    gelir (hedef konular: kalıp, kural, örnek · temaya özgü kelimeler · sık yapılan hatalar · 4 soruluk mini test).
#    Sayfa /ingilizce/<sınıf>-sinif/<tema>/ozet/, PDF'i /ozetler/<sınıf>-sinif-<tema>.pdf (araclar/ozet_pdf.py basar).
#    PDF bağlantısında ?v= yok: nginx PDF'leri no-cache verir (tarayıcı her seferinde sorar), ek koyunca Google kopya sayıyordu.
OZET_GENEL = {"Nouns", "Verbs", "Adjectives", "Adverbs & Others", "Phrases", "Task Words", "Useful Expressions", "Blogs & E-mails"}
OZET_KELIME = 25


def ozet_yol(t):
    return f"/ingilizce/{t['sinif']}-sinif/{slug(t['title'])}/ozet/"


def ozet_pdf_ad(t):
    return f"{t['sinif']}-sinif-{slug(t['title'])}"


def ozet_pdf_bag(t, metin="📄 PDF Olarak Kaydet", tur="petrol kucuk"):
    ad = f'Eray Hocam - {t["sinif"]}. Sınıf {baslik_harf(t["title"])} Konu Özeti.pdf'
    return f'<a class="cl-dugme {tur}" href="/ozetler/{ozet_pdf_ad(t)}.pdf" download="{e(ad)}">{metin}</a>'


def _anah(w):
    return w.lower().replace("’", "'").strip()


def ozet_kelimeler(K):
    """Temaya özgü kelime gruplarından, her grup KENDİ İÇİNDE BİR ARADA ve sırasıyla: [(grup, [kelimeler])].
    Toplam en çok OZET_KELIME kelime; yer gruplara büyüklükleriyle orantılı (her gruba en az 3) paylaştırılır.
    (13.12.2026: önce gruplardan sırayla birer kelime alınıyordu, sayılarla iyelik sıfatları karışıyordu.)"""
    ozel = [c for c in K if c["cat"] not in OZET_GENEL] or [c for c in K if c["cat"] == "Useful Expressions"]
    ozel = [c for c in ozel if c["words"]][:4]
    toplam = sum(len(c["words"]) for c in ozel) or 1
    yer = OZET_KELIME - len(ozel)   # grup başlıkları da birer satır: kelime + başlık en çok OZET_KELIME (tek sayfa)
    pay = [max(3, round(yer * len(c["words"]) / toplam)) for c in ozel]
    while sum(pay) > yer and max(pay) > 3:
        pay[pay.index(max(pay))] -= 1
    gruplar, goruldu = [], set()
    for c, n in zip(ozel, pay):
        l = []
        for w in c["words"]:
            if len(l) >= n:
                break
            if _anah(w[0]) not in goruldu:
                goruldu.add(_anah(w[0])); l.append(w)
        if l:
            gruplar.append((c, l))
    kalan = OZET_KELIME - sum(len(l) + 1 for _, l in gruplar) - 1   # yeni grubun başlığı da yer kaplar
    if kalan >= 3:   # az kelimeli temalar: kalıp ifadelerle tamamla (ayrı grup olarak)
        for c in K:
            if c["cat"] in ("Useful Expressions", "Phrases") and all(c is not g for g, _ in gruplar):
                l = [w for w in c["words"] if _anah(w[0]) not in goruldu][:kalan]
                if l:
                    gruplar.append((c, l)); kalan -= len(l) + 1
                if kalan < 3:
                    break
    return gruplar


def ozet_test(t, hedef):
    """Mini test: konulardan sırayla 4 soru. Doğru seçeneğin yeri sıralara dengeli ve desensiz dağılır
    (hep a ya da a-b-a-b olmasın; kullanıcı kuralı 09.12.2026). Tema koduyla belirlenir, her üretimde aynı çıkar."""
    import random
    havuz, j = [], 0
    while len(havuz) < 4 and any(j < len(k.get("quick", [])) for k in hedef):
        for k in hedef:
            if j < len(k.get("quick", [])) and len(havuz) < 4:
                havuz.append(k["quick"][j])
        j += 1
    r = random.Random("ozet-" + t["kod"])
    while True:
        sira = [0, 1, 2, r.randrange(3)]
        r.shuffle(sira)
        if not (sira[0] == sira[2] and sira[1] == sira[3]) and len(set(sira)) == 3:
            break
    sorular = []
    for q, hedef_yer in zip(havuz, sira):
        ops = list(q["ops"]); dogru = ops.pop(q["a"])
        yer = min(hedef_yer, len(ops))
        ops.insert(yer, dogru)
        sorular.append((q["q"], ops, yer))
    return sorular


def ozet_govde(t, K, G, kyollar, onceki, sonraki):
    sinif, no = t["sinif"], t["no"]
    ad = baslik_harf(t["title"])
    hedef = [(i, k) for i, k in enumerate(G["topics"]) if k["group"] == "hedef"]
    diger = [(i, k) for i, k in enumerate(G["topics"]) if k["group"] != "hedef"]
    kural_say = 3 if len(hedef) <= 3 else 2 if len(hedef) <= 5 else 1   # tek sayfayı doldursun, taşmasın (ozet_pdf.py denetler)
    ornek_say = 2 if len(hedef) <= 3 else 1
    p = ['<div class="ig-bas eh-cam oz-bas">'
         f'<span class="gr-kucuk">{sinif}. Sınıf İngilizce · {no}. Tema · Konu özeti</span>'
         '<span class="oz-rozet">erayhocam.com</span>'
         +
         f'<h1>{e(ad)} Konu Özeti <small>({e(t["titleTr"])})</small></h1>'
         '<p class="oz-tanit">Temanın dil bilgisi konuları, önemli kelimeleri, sık yapılan hatalar ve 4 soruluk mini test tek sayfada. '
         'Sınavdan önce tekrar etmek için yazdır ya da PDF olarak kaydet.</p>'
         '<div class="cl-dugmeler">' + ozet_pdf_bag(t)
         + '<button class="cl-dugme ikincil kucuk" type="button" data-yazdir>🖨 Yazdır</button>'
         + dugme(ozet_yol(t)[:-len("ozet/")], "📘 Konu Anlatımı", "ikincil kucuk")
         + dugme(kelime_yol(t), "📖 Kelime Listesi", "ikincil kucuk")
         + "</div></div>"]
    p.append('<div class="oz-kagit eh-cam"><section class="oz-gramer" aria-label="Dil bilgisi">')
    for n, (i, k) in enumerate(hedef, 1):
        p.append(f'<div class="oz-konu"><h2><span class="oz-no" style="--renk:{e(t["color"])}">{n}</span>'
                 f'<a href="{e(kyollar[i])}">{e(k["tr"])}</a></h2>'
                 + (f'<p class="oz-kalip">{md(k["en"])}</p>' if k.get("en") else "")
                 + "<ul>" + "".join(f"<li>{md(x)}</li>" for x in k.get("rules", [])[:kural_say]) + "</ul>"
                 + "".join(f'<p class="oz-ornek"><span lang="en">{md(x[0])}</span> <span class="oz-tr">{md(x[1])}</span></p>'
                           for x in k.get("examples", [])[:ornek_say] if len(x) > 1)
                 + "</div>")
    if diger:
        p.append('<p class="oz-diger"><b>Bu temada ayrıca:</b> ' + " · ".join(
            f'<a href="{e(kyollar[i])}">{e(duz(k["tr"]))}</a>' + (" (tekrar)" if k["group"] == "tekrar" else "") for i, k in diger) + "</p>")
    p.append('</section><div class="oz-alt">')
    # kelimeler
    W = ozet_kelimeler(K)
    p.append('<section class="oz-kutu oz-kelime"><h2>🔤 Önemli kelimeler</h2><table><tbody>'
             + "".join(f'<tr class="oz-grup"><th colspan="2"><span class="oz-ikon">{e(c.get("icon", ""))} </span>{e(c["cat"])} <small>{e(c["tr"])}</small></th></tr>'
                       + "".join(f'<tr><td lang="en">{e(w[0])}</td><td>{e(w[1])}</td></tr>' for w in l) for c, l in W)
             + f'</tbody></table><p class="oz-dip">Bütün liste: {sum(len(c["words"]) for c in K)} kelime · <a href="{e(kelime_yol(t))}">kelime listesi</a></p></section>')
    # hatalar
    H = [(k["mistakes"][0]) for _, k in hedef if k.get("mistakes")][:6]
    p.append('<section class="oz-kutu oz-hata"><h2>⚠️ Sık yapılan hatalar</h2><ul>'
             + "".join(f'<li><s lang="en">{e(duz(m[0]))}</s> <span lang="en">✓ {md(m[1])}</span>'
                       + (f'<small>{md(m[2])}</small>' if len(m) > 2 and m[2] else "") + "</li>" for m in H)
             + "</ul></section>")
    # mini test
    S = ozet_test(t, [k for _, k in hedef])
    harf = "abcd"
    p.append('<section class="oz-kutu oz-test"><h2>✅ Mini test</h2><ol>'
             + "".join(f'<li><span lang="en">{md(q)}</span><span class="oz-sec">'
                       + "".join(f'<span><b>{harf[j]})</b> <span lang="en">{md(o)}</span></span>' for j, o in enumerate(ops)) + "</span></li>"
                       for q, ops, _ in S)
             + '</ol><p class="oz-cevap" aria-label="Cevaplar">Cevaplar: ' + " · ".join(f"{n}-{harf[y]}" for n, (_, _, y) in enumerate(S, 1)) + "</p>"
             # 📱 QR (Y13): başlık büyüyünce sıkışık özetler 2. sayfaya taşıyordu; Mini test kutusunun altı çoğu temada boş
             + qr_blok(ozet_yol(t)[:-len("ozet/")], "konu anlatımı, video ve alıştırmalar", "eh-qr oz-qr") + "</section>")
    p.append("</div></div>")
    p.append('<div class="gr-gezin">'
             + (dugme(onceki[1], f"← {onceki[0]['no']}. Tema Özeti", "ikincil") if onceki else "<span></span>")
             + (dugme(sonraki[1], f"{sonraki[0]['no']}. Tema Özeti →") if sonraki else dugme(f"/ingilizce/{sinif}-sinif/", f"{sinif}. Sınıf Temaları"))
             + "</div>")
    return "\n".join(p)


def kelime_govde(t, K, onceki, sonraki, konu_yol):
    kod, sinif, no = t["kod"], t["sinif"], t["no"]
    ad = baslik_harf(t["title"])
    kelime_say = sum(len(c["words"]) for c in K)
    pdf_ad = f'Eray Hocam - {sinif}. Sınıf {ad} Kelimeleri.pdf'
    p = []
    p.append('<div class="ig-bas eh-cam kl-bas">'
             f'<span class="gr-kucuk">{sinif}. Sınıf İngilizce · {no}. Tema</span>'
             '<span class="kl-rozet">erayhocam.com</span>'
             + qr_blok(kelime_yol(t), "okunuşları dinle, kelime oyunları") +
             f'<h1>{e(ad)} Kelimeleri <small>({e(t["titleTr"])})</small></h1>'
             f'<p class="kl-ozet">{kelime_say} kelime ve kalıp, Türkçe anlamlarıyla; konularına göre {len(K)} grup. 🔊 düğmesine basarak okunuşunu dinleyebilirsin.</p>'
             '<div class="cl-dugmeler">'
             f'<a class="cl-dugme petrol kucuk" href="/kelimeler/pdf/{kelime_pdf_ad(t)}.pdf" download="{e(pdf_ad)}">📄 PDF Olarak Kaydet</a>'
             '<button class="cl-dugme ikincil kucuk" type="button" data-yazdir>🖨 Yazdır</button>'
             + dugme(f"/calisma/#/t/{kod}/kelime", "🔤 Kelime Alıştırmaları", "ikincil kucuk")
             + dugme(konu_yol, "📘 Konu Anlatımı", "ikincil kucuk")
             + '</div><nav class="kl-gez" aria-label="Kelime grupları">'
             + "".join(f'<a href="#kelime-{ci}">{e(c.get("icon", ""))} {e(c["cat"])}</a>' for ci, c in enumerate(K))
             + "</nav></div>")
    p.append('<div class="kl-liste">')
    for ci, c in enumerate(K):
        p.append(f'<section class="ig-kat eh-cam" id="kelime-{ci}"><h2><span class="kl-ikon">{e(c.get("icon", ""))}</span> {e(c["cat"])} <small>{e(c["tr"])} · {len(c["words"])}</small>'
                 f'<a href="/calisma/#/t/{kod}/k/{ci}">Alıştırma Yap →</a></h2><table class="ig-kelimeler"><tbody>'
                 + "".join(f'<tr><td><button class="ig-ses" type="button" data-soyle="{e(w[0])}"{soz_ses(w[0])} aria-label="{e(w[0])} — dinle">🔊</button>{soz_bag(w[0])}</td><td>{e(w[1])}</td></tr>'
                           for w in c["words"])
                 + "</tbody></table></section>")
    p.append("</div>")
    p.append('<div class="gr-gezin">'
             + (dugme(onceki[1], f"← {onceki[0]['no']}. Tema: {e(baslik_harf(onceki[0]['title']))}", "ikincil") if onceki else "<span></span>")
             + (dugme(sonraki[1], f"{sonraki[0]['no']}. Tema: {e(baslik_harf(sonraki[0]['title']))} →") if sonraki else dugme(f"/kelimeler/{sinif}-sinif/", f"{sinif}. Sınıf Kelime Listeleri"))
             + "</div>")
    return "\n".join(p)


# 📖 Sözlük (19.12.2026; 5. sınıf, aynı gün 5–8): araclar/sozluk_veri.py → araclar/sozluk.json → /sozluk/ ve /sozluk/<kelime>/.
#    Kelime sayfası yalnız kitapta sayfası ya da örnek cümlesi olan maddeye açılır; ötekiler yalnız dizinde görünür.
SOZLUK_YOL = "/sozluk/"
SOZLUK_VERI = os.path.join(KOK, "araclar", "sozluk.json")
SOZLUK_CIKTI = os.path.join(KOK, "sozluk")
SOZ = {}   # küçük harfli madde başı → kelime sayfasının adresi (kelime listeleri buradan bağlanır)


def soz_anahtar(en):
    s = re.sub(r"\([^)]*\)", " ", en).split("…")[0].split("...")[0]
    s = re.sub(r"\s+", " ", s).strip(" ,;:")
    if not re.match(r"an? (lot|little|few|bit|lot of)\b", s): s = re.sub(r"^(a|an) ", "", s)
    return s.lower().rstrip(".!?").replace("’", "'")


def sozluk_hazirla():
    if not os.path.exists(SOZLUK_VERI): return []
    M = json.load(open(SOZLUK_VERI, encoding="utf-8"))
    kullanilan = set()
    for m in M:
        m["sayfa_var"] = bool(m["kitap"] or m.get("ornek"))
        y = slug(m["en"]) or "kelime"; n = 2
        while y in kullanilan: y = f"{slug(m['en'])}-{n}"; n += 1
        kullanilan.add(y); m["yol"] = f"{SOZLUK_YOL}{y}/"
        if m["sayfa_var"]: SOZ[m["k"]] = m["yol"]
    # 👪 kelime ailesi + 🤝 birlikte kullanılır (Y9, 20.12.2026): araclar/sozluk_aile.py üretir; yalnız sözlükte (kitapta) olan biçimler
    f = os.path.join(KOK, "araclar", "sozluk_aile.json")
    A = json.load(open(f, encoding="utf-8")) if os.path.exists(f) else {}
    km = {m["k"]: m for m in M}
    for m in M:
        a = A.get(m["k"], {})
        m["aile"] = [km[x] for x in a.get("aile", []) if x in km and km[x]["sayfa_var"]]
        m["birlikte"] = [km[x] for x in a.get("birlikte", []) if x in km and km[x]["sayfa_var"]]
    return M


SOZ_SES = os.path.join(KOK, "sozluk-ses")   # 🔊 Kokoro sesleri (araclar/sozluk_ses.py; 19.12.2026)


def ses_att(ad):
    """mp3 varsa düğmeye data-ses ekler (ingilizce.js önce onu çalar, olmazsa tarayıcının sesi)"""
    return f' data-ses="/sozluk-ses/{ad}.mp3"' if ad and os.path.exists(os.path.join(SOZ_SES, ad + ".mp3")) else ""


def soz_ses(en):
    y = SOZ.get(soz_anahtar(en))
    return ses_att(y[len(SOZLUK_YOL):-1]) if y else ""


def soz_bag(en):
    """kelime listesindeki kelimeyi sözlük sayfasına bağlar (sayfası yoksa düz yazı)"""
    y = SOZ.get(soz_anahtar(en))
    return f'<a class="sz-bag" href="{y}">{e(en)}</a>' if y else e(en)


def tema_adi(temalar_kod, s, tema):
    if tema == "R": return "Tekrar sayfaları"
    t = temalar_kod.get(f"{s}-{tema}")
    return f"{tema}. Tema: {baslik_harf(t['title'])}" if t else f"{tema}. Tema"


def soz_kitap(m, temalar_kod):
    return [f"{k['sinif']}. sınıf {tema_adi(temalar_kod, k['sinif'], k['tema'])}: s. {', '.join(map(str, k['sayfa']))}" for k in m["kitap"]]


def soz_govde(m, temalar_kod, tyol, onceki, sonraki, kardes):
    tr = "; ".join(m["tr"])
    sinif = " · ".join(f"{s}. Sınıf" for s in m["sinif"])
    p = ['<div class="ig-bas eh-cam sz-bas">'
         f'<span class="gr-kucuk">İngilizce–Türkçe Sözlük · {sinif}</span>'
         f'<h1 lang="en">{e(m["en"])}</h1>'
         '<p class="sz-okunus">'
         f'<button class="ig-ses" type="button" data-soyle="{e(m["en"])}"{ses_att(m["yol"][len(SOZLUK_YOL):-1])} aria-label="{e(m["en"])}: dinle">🔊</button>'
         # 19.12.2026 kullanıcı: ses Amerikan (af_bella), yazılı okunuş İngiliz; ikisi de belirtilir
         + ('<span class="sz-aksan">Amerikan okunuşu</span>' if ses_att(m["yol"][len(SOZLUK_YOL):-1]) else "")
         + (f'<span class="sz-ipa" title="Okunuşu (İngiliz İngilizcesi)">/{e(m["ipa"])}/<small> İngiliz</small></span>' if m["ipa"] else "")
         + (f'<span class="sz-tur">{e(m["tur"])}</span>' if m["tur"] else "") + '</p>'
         f'<p class="sz-anlam">{e(tr)}</p></div>']
    if m["kitap"]:
        p.append('<section class="ig-bolum"><h2>📕 Ders kitabında</h2><div class="eh-cam sz-kart"><ul class="sz-kitap">'
                 + "".join(f'<li><a href="{tyol.get(str(k["sinif"]) + "-" + k["tema"], "/ingilizce/")}">{e(k["sinif"])}. Sınıf · {e(tema_adi(temalar_kod, k["sinif"], k["tema"]))}</a>'
                           f'<span>{"s. " if len(k["sayfa"]) == 1 else "sayfalar "}{", ".join(map(str, k["sayfa"]))}</span></li>' for k in m["kitap"])
                 + '</ul><p class="sz-not">MEB İngilizce ders kitabının ünite sayfaları; çekimli hâlleri de sayıldı (ör. <span lang="en">plays, played</span>).</p></div></section>')
    if m.get("ornek"):
        o = m["ornek"]
        p.append('<section class="ig-bolum"><h2>💬 Örnek cümle</h2><div class="eh-cam sz-kart sz-ornek">'
                 f'<p lang="en"><button class="ig-ses" type="button" data-soyle="{e(o["en"])}"{ses_att("o" + str(o["id"]) + ("b" if o.get("duz") else ""))} aria-label="Cümleyi dinle">🔊</button>{e(o["en"])}</p>'
                 f'<p class="sz-ceviri">{e(o["tr"])}</p>'
                 f'<p class="sz-kaynak">Kaynak: <a href="https://tatoeba.org/tr/sentences/show/{o["id"]}" rel="nofollow noopener" target="_blank">Tatoeba #{o["id"]}</a> (CC BY 2.0 FR){" · cümle düzeltildi" if o.get("duz") else ""}</p></div></section>')
    def cipler(L):
        return '<div class="sz-kardes sz-aile">' + "".join(f'<a href="{x["yol"]}"><span lang="en">{e(x["en"])}</span> <small style="font-weight:500;opacity:.7">{e(x["tr"][0] if x["tr"] else "")}</small></a>' for x in L) + '</div>'
    if m.get("aile"):
        p.append('<section class="ig-bolum"><h2>👪 Kelime ailesi</h2><p class="sz-not">Aynı kökten gelen, ders kitabında geçen kelimeler.</p>' + cipler(m["aile"]) + '</section>')
    if m.get("birlikte"):
        p.append(f'<section class="ig-bolum"><h2>🤝 Birlikte kullanılır</h2><p class="sz-not"><span lang="en">{e(m["en"])}</span> kelimesinin ders kitabında geçen kalıpları.</p>' + cipler(m["birlikte"]) + '</section>')
    calis = []
    for kod in m["tema"]:
        t = temalar_kod[kod]
        calis.append(dugme(kelime_yol(t), f"📖 {t['sinif']}. Sınıf {baslik_harf(t['title'])} Kelimeleri", "ikincil kucuk"))
    if m["tema"]:
        calis.append(dugme(f"/calisma/#/t/{m['tema'][0]}/kelime", "🔤 Kelime Alıştırmaları", "ikincil kucuk"))
    p.append('<section class="ig-bolum"><h2>📚 Çalış</h2><div class="cl-dugmeler">' + "".join(calis) + '</div></section>')
    if kardes:
        p.append('<section class="ig-bolum"><h2>🔗 Aynı temadan kelimeler</h2><div class="sz-kardes">'
                 + "".join(f'<a href="{x["yol"]}" lang="en">{e(x["en"])}</a>' for x in kardes) + '</div></section>')
    p.append('<div class="gr-gezin">'
             + (dugme(onceki["yol"], f"← {e(onceki['en'])}", "ikincil") if onceki else "<span></span>")
             + dugme(SOZLUK_YOL, "📖 Sözlük", "ikincil")
             + (dugme(sonraki["yol"], f"{e(sonraki['en'])} →") if sonraki else "<span></span>") + '</div>')
    return "\n".join(p)


def sinif_yazi(siniflar):
    return "5–8." if siniflar == [5, 6, 7, 8] else " ve ".join(f"{s}." for s in siniflar)


def sozluk_dizin_govde(M):
    harfler = collections.OrderedDict()
    for m in sorted(M, key=lambda x: x["en"].lower()):
        h = m["en"][0].upper()
        harfler.setdefault(h if h.isalpha() else "#", []).append(m)
    n_sayfa = sum(1 for m in M if m["sayfa_var"])
    siniflar = sorted({s for m in M for s in m["sinif"]})
    p = ['<div class="ig-bas eh-cam kl-bas sz-dizin-bas"><span class="gr-kucuk">Ortaokul İngilizce</span><span class="kl-rozet">erayhocam.com</span>'
         '<h1>İngilizce–Türkçe Okul Sözlüğü</h1>'
         f'<p class="kl-ozet">{sinif_yazi(siniflar)} sınıf İngilizce ders kitaplarındaki {len(M)} kelime ve kalıp: Türkçe anlamı, okunuşu ve '
         'ders kitabında geçtiği sayfa. İngilizce ya da Türkçe yaz, hemen bul.</p>'
         f'<p class="kl-ozet">📋 Etkinliklerdeki “Listen and fill in the blanks” gibi yönergeler için: <a href="{YONERGE_YOL}">Yönergeler ne demek?</a></p></div>',
         '<div class="df-suzgec sz-suzgec"><input type="search" class="df-ara sz-ara" placeholder="Kelime ara: borrow, ödünç, dondurma…" aria-label="Sözlükte ara" autocomplete="off">'
         + (('<button type="button" class="df-sec sz-sec" data-s="" aria-pressed="true">Hepsi</button>'
             + "".join(f'<button type="button" class="df-sec sz-sec" data-s="{s}" aria-pressed="false">{s}. sınıf</button>' for s in siniflar))
            if len(siniflar) > 1 else "") + '</div>',
         '<nav class="sz-harfler" aria-label="Harfler">' + "".join(f'<a href="#harf-{e(h)}">{e(h)}</a>' for h in harfler) + '</nav>',
         '<div class="eh-cam df-kutu sz-liste">']
    for h, L in harfler.items():
        p.append(f'<section class="sz-harf" id="harf-{e(h)}"><h2>{e(h)}</h2><ul>')
        for m in L:
            ara = (m["en"] + " " + " ".join(m["tr"])).lower()
            ad = f'<a href="{m["yol"]}">{e(m["en"])}</a>' if m["sayfa_var"] else f'<span>{e(m["en"])}</span>'
            p.append(f'<li data-ara="{e(ara)}" data-s="{" ".join(map(str, m["sinif"]))}"><span lang="en">{ad}</span><span class="sz-tr">{e("; ".join(m["tr"]))}</span></li>')
        p.append('</ul></section>')
    p.append('<p class="df-yok" hidden>Bu kelime sözlükte yok. Başka bir yazılışla dene.</p></div>')
    p.append(hakkinda(
        "ℹ️ Sözlük hakkında",
        [f"Bu sözlük, {sinif_yazi(siniflar)} sınıf ortaokul İngilizce ders kitaplarında geçen kelimeleri içerir"
         + ("; şimdilik bu sınıflar var, öteki sınıflar eklenecek. " if siniflar != [5, 6, 7, 8] else ". Sınıf düğmeleriyle yalnız kendi sınıfının kelimelerini görebilirsin. ")
         + 
         "Her kelimenin sayfasında Türkçe anlamı, okunuşu, ders kitabında hangi temada ve kaçıncı sayfada geçtiği ve o temanın kelime alıştırmaları bulunur.",
         "Okunuşlar İngiliz İngilizcesine göredir. Örnek cümleler <a href=\"https://tatoeba.org\" rel=\"nofollow noopener\" target=\"_blank\">Tatoeba</a> "
         "projesinden (CC BY 2.0 FR) seçildi; cümledeki öteki kelimelerin hepsi, kelimenin öğretildiği sınıfa kadarki ders kitaplarında geçer."],
        "",
        [("Kitapta sayfa numarası neden yazıyor?",
          "Öğrenci kelimeyi kitapta nerede gördüğünü bulsun, o sayfadaki etkinliğe dönüp kelimeyi bağlamıyla hatırlasın diye. "
          "Sayılar MEB İngilizce ders kitaplarının ünite sayfalarıdır; kelime başka sınıfın kitabında da geçiyorsa o da yazılır; kitabın arkasındaki dijital hikâye ve dinleme metinleri sayılmadı."),
         ("Bazı kelimelerin neden ayrı sayfası yok?",
          "Ders kitabının ünite sayfalarında geçmeyen (yalnız resimde, dinleme metninde ya da dijital hikâyede geçen) kelimelerin şimdilik ayrı sayfası yok; "
          "anlamları bu listede yazıyor."),
         ("Kelimeleri nasıl çalışırım?",
          "Kelime sayfasındaki 🔊 ile dinle, yüksek sesle tekrar et, sonra “Kelime alıştırmaları” ile eşleştirme ve yazma oyunlarını oyna. "
          "Temanın bütün kelimeleri için kelime listesi sayfasını PDF olarak indirip Türkçe sütunu kapatarak kendini dene.")],
        kimlik="sozluk-hakkinda"))
    return "\n".join(p), n_sayfa


def sozlugu_yaz(M, temalar, tyol, adresler):
    if not M: return 0
    if os.path.isdir(SOZLUK_CIKTI): shutil.rmtree(SOZLUK_CIKTI)
    temalar_kod = {t["kod"]: t for t in temalar}
    govde, n_sayfa = sozluk_dizin_govde(M)
    siniflar = sorted({s for m in M for s in m["sinif"]})
    yaz(SOZLUK_YOL, sayfa(
        SOZLUK_YOL, f"İngilizce–Türkçe Okul Sözlüğü ({sinif_yazi(siniflar)} Sınıf): Anlam, Okunuş, Kitap Sayfası — Eray Hocam",
        kisalt(f"Ortaokul İngilizce ders kitabındaki {len(M)} kelimenin Türkçe anlamı, okunuşu ve kitapta geçtiği sayfa. İngilizce ya da Türkçe ara; "
               "her kelimeye örnek cümle ve kelime alıştırması."),
        [("Ana sayfa", "/"), ("Sözlük", SOZLUK_YOL)], govde, govde_sinif="sz-sayfa"))
    adresler.insert(3, (SOZLUK_YOL, "0.8"))
    sayfali = sorted([m for m in M if m["sayfa_var"]], key=lambda x: x["en"].lower())
    tema_uye = collections.defaultdict(list)
    for m in sayfali:
        for kod in m["tema"][:1]: tema_uye[kod].append(m)
    for i, m in enumerate(sayfali):
        kardes = [x for x in tema_uye[m["tema"][0]] if x is not m][:400] if m["tema"] else []
        if len(kardes) > 12:   # aynı temadan, sözlükte bu kelimenin yakınındaki 12 kelime (her kelimede farklı küme)
            j = next((k for k, x in enumerate(kardes) if x["en"].lower() > m["en"].lower()), len(kardes))
            bas = max(0, min(j - 6, len(kardes) - 12)); kardes = kardes[bas:bas + 12]
        tr = "; ".join(m["tr"])
        kitap = soz_kitap(m, temalar_kod)
        aciklama = kisalt(f"{m['en']}: {tr}" + (f" ({m['tur']})" if m["tur"] else "") + (f". Okunuşu /{m['ipa']}/" if m["ipa"] else "")
                          + (f". Ders kitabında: {kitap[0]}" if kitap else "") + ". Örnek cümle ve kelime alıştırmaları.")
        ld = {"@context": "https://schema.org", "@type": "DefinedTerm", "name": m["en"], "description": tr, "inLanguage": "en",
              "inDefinedTermSet": {"@type": "DefinedTermSet", "name": "İngilizce–Türkçe Okul Sözlüğü", "url": SITE + SOZLUK_YOL}, "url": SITE + m["yol"]}
        yaz(m["yol"], sayfa(
            m["yol"], f"{m['en']} ne demek? Türkçe anlamı ve okunuşu — {' / '.join(f'{s}. Sınıf' for s in m['sinif'])} İngilizce Sözlük",
            aciklama, [("Ana sayfa", "/"), ("Sözlük", SOZLUK_YOL), (m["en"], m["yol"])],
            soz_govde(m, temalar_kod, tyol, sayfali[i - 1] if i else None, sayfali[i + 1] if i + 1 < len(sayfali) else None, kardes),
            govde_sinif="sz-sayfa", ld_ek=[ld]))
        adresler.append((m["yol"], "0.5"))
    # 🔍 site araması için küçük sözlük dizini (19.12.2026): [kelime, kısa anlam, adres parçası, ilk sınıf]; /ortak/arama.js okur
    with open(os.path.join(SOZLUK_CIKTI, "arama.json"), "w", encoding="utf-8", newline="\n") as f:
        json.dump([[m["en"], "; ".join(m["tr"][:3]), m["yol"][len(SOZLUK_YOL):-1], min(m["sinif"]) if m["sinif"] else 0] for m in sayfali],
                  f, ensure_ascii=False, separators=(",", ":"))
    # 📅 Günün kelimesi (ana sayfa, /ortak/gunun-kelimesi.js; 19.12.2026): her sınıfa kitabında geçen, örnek cümleli kelimeler, karışık sırada
    import hashlib
    for gs in (5, 6, 7, 8):
        L = []
        for m in sayfali:
            o = m.get("ornek"); kk = [k for k in m["kitap"] if k["sinif"] == gs and k["tema"] != "R"]
            if not o or not kk or m["tur"] not in ("isim", "sıfat", "fiil", "kalıp", "ifade") or len(m["en"]) > 24 or len(o["en"]) > 70: continue
            k0 = kk[0]
            L.append([min(m["sinif"]) != gs] + [m["en"], "; ".join(m["tr"][:2]), m["yol"][len(SOZLUK_YOL):-1], m["ipa"] or "", m["tur"], o["en"], o.get("tr", ""),
                      f"{gs}. sınıf {tema_adi(temalar_kod, gs, k0['tema'])}, s. {k0['sayfa'][0]}"])
        L.sort(key=lambda x: (x[0], hashlib.md5((str(gs) + x[1]).encode()).hexdigest()))   # önce o sınıfta ilk kez görülen kelimeler
        L = [x[1:] for x in L[:240]]
        L.sort(key=lambda x: hashlib.md5((str(gs) + x[0]).encode()).hexdigest())
        with open(os.path.join(SOZLUK_CIKTI, f"gunluk-{gs}.json"), "w", encoding="utf-8", newline="\n") as f:
            json.dump(L, f, ensure_ascii=False, separators=(",", ":"))
    # yayından sonra adresi değişen kelimeler (19.12.2026: ’ ile ' yazılışı birleşti) → eski adres yenisine yönlendirir
    eski = os.path.join(KOK, "araclar", "sozluk_eski_adres.json")
    for y0, y1 in (json.load(open(eski, encoding="utf-8")).items() if os.path.exists(eski) else []):
        if os.path.exists(os.path.join(KOK, y0.strip("/").replace("/", os.sep), "index.html")): continue
        yaz(y0, f'<!DOCTYPE html><html lang="tr" translate="no"><head><meta charset="utf-8"><meta name="google" content="notranslate"><title>Yönlendiriliyor…</title>'
                f'<meta name="robots" content="noindex"><link rel="canonical" href="{SITE}{y1}">'
                f'<meta http-equiv="refresh" content="0;url={y1}"></head><body><a href="{y1}">{y1}</a></body></html>')
    return n_sayfa


# 🏖️ Yarıyıl tatili planı (19.12.2026): /tatil/ ve /tatil/<n>-sinif/. Her sınıfa 10 iş günü (MEB takvimi: 25 Ocak – 5 Şubat 2027),
#    günde ~20 dk; yalnız sitede var olan içerik: konu anlatımı, kelime alıştırması (oyun YOK), çalışma kâğıdı; cuma haftanın tekrarı (sınav YOK: tatil yazılılardan sonra).
#    Öğrenci işi işaretler: cihazda (localStorage) + girişliyse sunucuda (araclar/tatil_sema.sql → tatil_isaretle); öğretmen sayfasında "Yarıyıl tatili".
TATIL_YOL = "/tatil/"
TATIL_GUNLER = ["2027-01-25", "2027-01-26", "2027-01-27", "2027-01-28", "2027-01-29",
                "2027-02-01", "2027-02-02", "2027-02-03", "2027-02-04", "2027-02-05"]
TATIL_TEMALAR = {5: [1, 2, 3], 6: [1, 2, 3], 7: [1, 2, 3, 4, 5], 8: [1, 2, 3, 4, 5]}   # 1. dönemde işlenen temalar
GUN_ADI = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma"]
AY_ADI = {"01": "Ocak", "02": "Şubat"}


def tatil_plani(temalar, yollar):
    """{sınıf: [{gun, tarih, gun_adi, baslik, isler:[{id, tur, ad, alt, link, pdf, dk}]}]}"""
    P = {}
    for s, nolar in TATIL_TEMALAR.items():
        T = [t for t in temalar if t["sinif"] == s and t["no"] in nolar]
        T.sort(key=lambda t: t["no"])
        n = len(T)
        # 8 çalışma günü: 3 temada her tema iki gün + 2 karışık gün; 5 temada her tema bir gün + 3 karışık gün
        sira = [x for t in T for x in [(t, 0), (t, 1)]] if n == 3 else [(t, 0) for t in T]
        sira += [("M", i) for i in range(8 - len(sira))]
        gunler, ci = [], 0
        for gi, tarih in enumerate(TATIL_GUNLER):
            gun = {"gun": gi + 1, "tarih": tarih, "gun_adi": GUN_ADI[gi % 5],
                   "etiket": f"{int(tarih[8:])} {AY_ADI[tarih[5:7]]}", "isler": []}
            if gi % 5 == 4:   # cuma: haftanın tekrarı (1. hafta o haftanın temaları, 2. hafta hepsi); tatil sınavlardan sonra, sınav YOK
                r = gi // 5
                secim = list(dict.fromkeys(x[0]["kod"] for x in sira[:4] if x[0] != "M")) if r == 0 else [t["kod"] for t in T]
                secim = [t for t in T if t["kod"] in secim]
                gun["baslik"] = "Haftanın tekrarı" if r == 0 else "Genel tekrar"
                gun["isler"].append({"id": "konu", "tur": "📘 Konu tekrarı", "ad": "Tema özetleri",
                                     "alt": "Bu " + ("haftanın" if r == 0 else "iki haftanın") + " temalarının özetlerini oku; aklında kalmayan konuya geri dön.",
                                     "linkler": [[baslik_harf(x["title"]) + " özeti", yollar[x["kod"]]["tema"] + "ozet/"] for x in secim], "dk": 5})
                kt = secim[-1]
                gun["isler"].append({"id": "kelime", "tur": "🔤 Kelime", "ad": f"{baslik_harf(kt['title'])}: karışık kelime alıştırması",
                                     "alt": "Temanın bütün kelimelerinden karışık sorular (kart, eşleştirme, yazma).",
                                     "link": f"/calisma/#/t/{kt['kod']}/k/hepsi", "dk": 5})
                wb = [(x, k) for x in secim for k in x["kagitlar"] if k["tur"] == "wb"]
                gr = [(x, k) for x in secim for k in x["kagitlar"] if k["tur"] == "gr"]
                kk, kg = (wb[r % len(wb)] if wb else gr[(len(gr) - 1 - r) % len(gr)]) if (wb or gr) else (None, None)
                if kg:
                    gun["isler"].append({"id": "kagit", "tur": "📝 Çalışma kâğıdı", "ad": f"{baslik_harf(kk['title'])}: {kg['baslik']}",
                                         "alt": kg.get("aciklama") or kg.get("ad", ""), "link": f"/calisma/#/t/{kk['kod']}/ks/{kg['id']}",
                                         "pdf": f"/calisma/pdf/{kk['kod']}/{kg['id']}.pdf", "dk": 10})
            else:
                t, v = sira[ci]; ci += 1
                if t == "M":
                    # karışık gün: temaların özetleri + karışık kelime + dil bilgisi kâğıdı
                    secim = T if n <= 3 else [T[i % n] for i in (2 * v, 2 * v + 1)]
                    gun["baslik"] = "Karışık tekrar: " + ", ".join(baslik_harf(x["title"]) for x in secim)
                    gun["isler"].append({"id": "konu", "tur": "📘 Konu tekrarı", "ad": "Tema özetleri",
                                         "alt": "Özet sayfalarını oku: " + " · ".join(baslik_harf(x["title"]) for x in secim),
                                         "linkler": [[baslik_harf(x["title"]) + " özeti", yollar[x["kod"]]["tema"] + "ozet/"] for x in secim], "dk": 5})
                    kt = secim[v % len(secim)]
                    gun["isler"].append({"id": "kelime", "tur": "🔤 Kelime", "ad": f"{baslik_harf(kt['title'])}: karışık kelime alıştırması",
                                         "alt": "Temanın bütün kelimelerinden karışık sorular (kart, eşleştirme, yazma).",
                                         "link": f"/calisma/#/t/{kt['kod']}/k/hepsi", "dk": 5})
                    grler = [k for x in secim for k in x["kagitlar"] if k["tur"] == "gr"]
                    kg = grler[v % len(grler)] if grler else None
                    kk = next(x for x in secim if kg in x["kagitlar"]) if kg else secim[0]
                    if kg:
                        gun["isler"].append({"id": "kagit", "tur": "📝 Çalışma kâğıdı", "ad": f"{baslik_harf(kk['title'])}: {kg.get('etiket') or kg['baslik']}",
                                             "alt": kg.get("ad") or "Dil bilgisi kâğıdı", "link": f"/calisma/#/t/{kk['kod']}/ks/{kg['id']}",
                                             "pdf": f"/calisma/pdf/{kk['kod']}/{kg['id']}.pdf", "dk": 10})
                else:
                    G = json.load(open(os.path.join(VERI, t["kod"], "gramer.json"), encoding="utf-8"))
                    kyol = yollar[t["kod"]]["g"]
                    hedef = [i for i, k in enumerate(G["topics"]) if k.get("group") == "hedef"] or list(range(len(G["topics"])))
                    ziyaret = 2 if n == 3 else 1
                    pay = hedef[v::ziyaret][:2] or hedef[:1]
                    ad = baslik_harf(t["title"])
                    gun["baslik"] = f"{t['no']}. Tema: {ad}" + (f" ({v + 1}. gün)" if ziyaret == 2 else "")
                    gun["isler"].append({"id": "konu", "tur": "📘 Konu tekrarı", "ad": " · ".join(G["topics"][i]["tr"] for i in pay),
                                         "alt": "Konu anlatımını oku, sayfanın sonundaki hızlı kontrol sorularını çöz.",
                                         "linkler": [[G["topics"][i]["tr"], kyol[i]] for i in pay], "dk": 5})
                    kat = t["kategoriler"]
                    k = kat[(v * max(1, len(kat) // 2)) % len(kat)]
                    gun["isler"].append({"id": "kelime", "tur": "🔤 Kelime", "ad": f"{k['tr']} ({k['cat']})",
                                         "alt": f"{k['n']} kelime: kartlarla öğren, eşleştir, yazarak dene.",
                                         "link": f"/calisma/#/t/{t['kod']}/k/{k['i']}", "dk": 5})
                    ws = next((x for x in t["kagitlar"] if x["id"] == f"ws{v + 1}"), t["kagitlar"][0])
                    gun["isler"].append({"id": "kagit", "tur": "📝 Çalışma kâğıdı", "ad": f"{ad}: {ws['baslik']}",
                                         "alt": ws.get("aciklama") or ws.get("ad", ""), "link": f"/calisma/#/t/{t['kod']}/ks/{ws['id']}",
                                         "pdf": f"/calisma/pdf/{t['kod']}/{ws['id']}.pdf", "dk": 10})
            gunler.append(gun)
        P[s] = gunler
    return P


def tatil_govde(s, gunler):
    toplam_dk = sum(i["dk"] for g in gunler for i in g["isler"])
    p = [f'<div class="ig-bas eh-cam tt-bas"><span class="gr-kucuk">Yarıyıl tatili · 25 Ocak – 5 Şubat 2027</span>'
         f'<h1>{s}. Sınıf Yarıyıl Tatili İngilizce Çalışma Planı</h1>'
         '<p>İki hafta, hafta içi her gün yaklaşık 20 dakika; hafta sonları serbest. 1. dönemde işlediğimiz konuları unutmadan 2. döneme başla. '
         'Bitirdiğin işi ✓ ile işaretle; 10 günü tamamlayan tatil rozetini alır.</p>'
         '<div class="tt-ilerleme" aria-live="polite"><div class="tt-cubuk"><span style="width:0%"></span></div><b class="tt-sayi">0 / 10 gün</b></div>'
         '<p class="tt-kayit sol"></p>'
         '<div class="cl-dugmeler"><button type="button" class="cl-dugme ikincil kucuk tt-yazdir">🖨️ Çizelgeyi Yazdır / PDF</button>'
         f'<a class="cl-dugme ikincil kucuk" href="{TATIL_YOL}">Öteki Sınıflar</a></div></div>',
         '<div class="tt-rozet eh-cam" hidden>🏅 <b>Tatil şampiyonu!</b> 10 günün hepsini bitirdin. 2. döneme hazırsın.</div>',
         f'<div class="tt-plan" data-sinif="{s}">']
    for h in (0, 1):
        p.append(f'<h2 class="tt-hafta">{h + 1}. hafta</h2>')
        for g in gunler[h * 5:(h + 1) * 5]:
            isler = []
            for i in g["isler"]:
                bag = ("".join(f'<a href="{e(y)}">{e(a)}</a>' for a, y in i["linkler"]) if i.get("linkler")
                       else f'<a href="{e(i["link"])}">{e(i["ad"])}</a>')
                isler.append(f'<li class="tt-is" data-is="{i["id"]}">'
                             f'<button type="button" class="tt-tik" aria-pressed="false" aria-label="{e(i["tur"])}: yaptım"></button>'
                             f'<div><span class="tt-tur">{i["tur"]} · {i["dk"]} dk</span>'
                             + f'<span class="tt-bag">{bag}</span>'
                             + (f'<span class="tt-alt">{e(i["alt"])}</span>' if i.get("alt") else "")
                             + (f'<a class="tt-pdf" href="{e(i["pdf"])}" download>📄 PDF (yazdırmak için)</a>' if i.get("pdf") else "")
                             + '</div></li>')
            p.append(f'<section class="tt-gun eh-cam" data-gun="{g["gun"]}" data-tarih="{g["tarih"]}">'
                     f'<header><span class="tt-tarih"><b>{g["gun"]}. gün</b> {g["etiket"]}, {g["gun_adi"]}</span>'
                     f'<h3>{e(g["baslik"])}</h3><span class="tt-durum"></span></header><ul>{"".join(isler)}</ul></section>')
    p.append('</div>')
    p.append(hakkinda(
        "ℹ️ Plan hakkında",
        [f"Plan {s}. sınıfta 1. dönemde işlenen temalardan hazırlandı: her gün bir konu tekrarı, bir kelime alıştırması ve bir çalışma kâğıdı; "
         f"cuma günleri haftanın tekrarı, hafta sonları serbest. Toplam yaklaşık {round(toplam_dk / 60)} saat.",
         "Giriş yaptıysan işaretlerin Eray Hoca'ya da görünür; giriş yapmadan da kullanabilirsin, o zaman işaretler yalnız bu cihazda kalır."],
        "",
        [("Bir günü kaçırırsam ne olur?", "Hiçbir şey; ertesi gün kaldığın yerden devam et. Günlerin sırası önemli değil, hepsini bitirmen yeter."),
         ("Plana tatil başlamadan başlayabilir miyim?", "Evet, istediğin zaman başlayabilirsin."),
         ("Çalışma kâğıdını kâğıt üzerinde çözebilir miyim?", "Evet. “📄 PDF” bağlantısıyla indirip yazdır; çözdükten sonra işaretle."),
         ("Veli olarak nasıl takip ederim?", "Çizelgeyi yazdırıp buzdolabına asabilir, biten günleri birlikte işaretleyebilirsiniz. "
          "Çocuğunuz giriş yaparak çalıştıysa Veli Portalı'ndaki çalışma takibinde de görünür.")],
        kimlik="tatil-hakkinda"))
    return "\n".join(p)



# ---------------------------------------------------------------- 📚 MEB hikâye kitaplarına eşlikçi sayfalar (Y18, 20.12.2026)
HIKAYE_YOL = "/hikaye-kitaplari/"
HIKAYE_VERI = os.path.join(KOK, "araclar", "hikaye_kitaplari.json")


def hikayeleri_yaz(sozluk, temalar, tyol, adresler):
    """Kitabın künyesi alıntıyı yasaklıyor: sayfada kitaptan cümle, soru ya da görsel yok. Özet ve sorular bizim; kelimeler sözlüğümüzden."""
    if not os.path.exists(HIKAYE_VERI): return 0
    H = json.load(open(HIKAYE_VERI, encoding="utf-8"))["kitaplar"]
    km = {m["k"]: m for m in sozluk if m["sayfa_var"]}
    tk = {t["kod"]: t for t in temalar}
    cikti = os.path.join(KOK, "hikaye-kitaplari")
    if os.path.isdir(cikti): shutil.rmtree(cikti)
    kir0 = [("Ana sayfa", "/"), ("İngilizce", "/ingilizce/"), ("Hikâye kitapları", HIKAYE_YOL)]
    def yolu(k): return f"{HIKAYE_YOL}{k['sinif']}-sinif/{k['slug']}/"
    for i, k in enumerate(H):
        y = yolu(k)
        K = [km[w] for w in k["kelimeler"] if w in km]
        tablo = ('<table class="ig-kelimeler"><tbody>' + "".join(
            f'<tr><td><button class="ig-ses" type="button" data-soyle="{e(m["en"])}"{ses_att(m["yol"][len(SOZLUK_YOL):-1])} aria-label="{e(m["en"])} — dinle">🔊</button>'
            f'<a class="sz-bag" href="{m["yol"]}" lang="en">{e(m["en"])}</a></td><td>{e("; ".join(m["tr"][:2]))}</td></tr>' for m in K) + '</tbody></table>')
        tema_d = "".join(dugme(tyol[x], f"📘 {tk[x]['sinif']}. Sınıf {baslik_harf(tk[x]['title'])}", "ikincil kucuk") for x in k.get("temalar", []) if x in tyol)
        govde = (f'<div class="ig-bas eh-cam hk-bas"><span class="gr-kucuk">MEB {k["sinif"]}. Sınıf İngilizce Hikâye Kitabı {k["no"]}</span>'
                 f'<h1><span lang="en">{e(k["ad"])}</span> <small>({e(k["ad_tr"])})</small></h1>'
                 f'<p>{e(k["ozet"])}</p>'
                 '<div class="cl-dugmeler">' + dugme(k["pdf"], "📕 Kitabı Aç (MEB, PDF)") + (dugme(k["tymm"], "MEB Sayfası", "ikincil kucuk") if k.get("tymm") else "") + '</div>'
                 '<p class="sz-not">Kitap Millî Eğitim Bakanlığının; metni, soruları ve görselleri yalnız MEB\'in sayfasındadır. Bu sayfadaki özet ve sorular Eray Hocam\'ın, kelimeler sitedeki sözlükten.</p></div>'
                 + kart("📖", f"Hikâyenin kelimeleri <small>· {len(K)}</small>", '<p class="sz-not">Kitabı okumadan önce bir göz at; 🔊 ile dinle, kelimeye dokununca sözlük sayfası açılır.</p>' + tablo)
                 + kart("✅", "Hikâyeyi anladın mı?", '<p class="sz-not">Kitabı okuduktan sonra çöz.</p>' + "".join(video_soru(q) for q in k["sorular"]))
                 + (f'<section class="ig-bolum"><h2>📚 İlgili temalar</h2><div class="cl-dugmeler">{tema_d}</div></section>' if tema_d else "")
                 + '<div class="gr-gezin">'
                 + (dugme(yolu(H[i - 1]), f"← {e(H[i - 1]['ad'])}", "ikincil") if i else "<span></span>")
                 + dugme(HIKAYE_YOL, "📚 Bütün Kitaplar", "ikincil")
                 + (dugme(yolu(H[i + 1]), f"{e(H[i + 1]['ad'])} →") if i + 1 < len(H) else "<span></span>") + '</div>')
        yaz(y, sayfa(y, f"{k['sinif']}. Sınıf İngilizce Hikâye Kitabı {k['no']}: {k['ad']} — Kelimeler, Özet ve Sorular",
                     kisalt(f"MEB {k['sinif']}. sınıf İngilizce hikâye kitabı {k['no']} ({k['ad']}): Türkçe özet, hikâyenin kelimeleri ve okunuşları, anlama soruları."),
                     kir0 + [(k["ad"], y)], govde))
        adresler.append((y, "0.6"))
    kartlar = "".join(f'<a class="cl-kart eh-cam" href="{yolu(k)}"><span class="gr-kucuk">{k["sinif"]}. Sınıf · Kitap {k["no"]}</span>'
                      f'<h2 lang="en">{e(k["ad"])}</h2><p>{e(k["ad_tr"])} · {len([w for w in k["kelimeler"] if w in km])} kelime · {len(k["sorular"])} soru</p></a>' for k in H)
    govde = ('<div class="ig-bas eh-cam"><span class="gr-kucuk">Ortaokul İngilizce</span><h1>MEB İngilizce Hikâye Kitapları</h1>'
             '<p>Millî Eğitim Bakanlığının 6. sınıf İngilizce hikâye kitaplarına yardımcı sayfalar: her kitabın kısa Türkçe özeti, '
             'okumadan önce bakılacak kelimeleri (sesli) ve okuduktan sonra anlama soruları. Kitapların kendisi MEB\'in sitesinde.</p></div>'
             f'<div class="cl-izgara ig-iki">{kartlar}</div>')
    yaz(HIKAYE_YOL, sayfa(HIKAYE_YOL, "6. Sınıf İngilizce Hikâye Kitapları (MEB) — Kelimeler, Özetler ve Sorular — Eray Hocam",
                          "MEB 6. sınıf İngilizce hikâye kitapları Teamwork, On the Stage, The School Ceremony ve Saving Nature için Türkçe özet, kelimeler ve anlama soruları.",
                          kir0, govde))
    adresler.append((HIKAYE_YOL, "0.7"))
    return len(H)


def tatili_yaz(temalar, yollar, adresler):
    P = tatil_plani(temalar, yollar)
    cikti = os.path.join(KOK, "tatil")
    if os.path.isdir(cikti): shutil.rmtree(cikti)
    os.makedirs(cikti, exist_ok=True)
    # öğretmen sayfası için: her günün iş kimlikleri
    json.dump({"gunler": TATIL_GUNLER, "plan": {str(s): [[i["id"] for i in g["isler"]] for g in G] for s, G in P.items()}},
              open(os.path.join(cikti, "plan.json"), "w", encoding="utf-8"), ensure_ascii=False)
    kartlar = "".join(f'<a class="cl-kart eh-cam tt-sinif" href="{TATIL_YOL}{s}-sinif/"><span class="gr-kucuk">10 gün · günde ~20 dk</span>'
                      f'<h2>{s}. Sınıf</h2><p>{", ".join(baslik_harf(t["title"]) for t in sorted((t for t in temalar if t["sinif"] == s and t["no"] in TATIL_TEMALAR[s]), key=lambda t: t["no"]))}</p></a>'
                      for s in sorted(P))
    govde = ('<div class="ig-bas eh-cam tt-bas"><span class="gr-kucuk">Yarıyıl tatili · 25 Ocak – 5 Şubat 2027</span>'
             '<h1>Yarıyıl Tatili İngilizce Çalışma Planı</h1>'
             '<p>5, 6, 7 ve 8. sınıf için iki haftalık plan: hafta içi her gün yaklaşık 20 dakika konu tekrarı, kelime alıştırması ve çalışma kâğıdı; '
             'cuma günleri haftanın tekrarı, hafta sonları serbest. Sınıfını seç.</p></div>'
             f'<div class="cl-izgara ig-iki tt-siniflar">{kartlar}</div>')
    yaz(TATIL_YOL, sayfa(TATIL_YOL, "Yarıyıl Tatili İngilizce Çalışma Planı (5–8. Sınıf) — Eray Hocam",
                         "Ortaokul 5, 6, 7 ve 8. sınıf için 2 haftalık yarıyıl tatili İngilizce çalışma planı: hafta içi günde 20 dakika konu tekrarı, kelime ve çalışma kâğıdı.",
                         [("Ana sayfa", "/"), ("Yarıyıl tatili", TATIL_YOL)], govde, govde_sinif="tt-sayfa"))
    adresler.insert(3, (TATIL_YOL, "0.8"))
    for s, G in P.items():
        y = f"{TATIL_YOL}{s}-sinif/"
        yaz(y, sayfa(y, f"{s}. Sınıf Yarıyıl Tatili İngilizce Çalışma Planı (Günde 20 Dakika) — Eray Hocam",
                     kisalt(f"{s}. sınıf için 25 Ocak – 5 Şubat 2027 yarıyıl tatili İngilizce planı: 10 gün, her gün konu tekrarı, kelime alıştırması ve "
                            "çalışma kâğıdı; cuma günleri haftanın tekrarı. İşaretle, takip et, yazdır."),
                     [("Ana sayfa", "/"), ("Yarıyıl tatili", TATIL_YOL), (f"{s}. Sınıf", y)], tatil_govde(s, G), govde_sinif="tt-sayfa"))
        adresler.append((y, "0.7"))
    return P


# ---------------------------------------------------------------- 🎯 "Bu yazılıda neler çıkar?" (20.12.2026)
# /yazili/<s>-sinif-<d>-donem-<y>-yazili/: senaryo tablosu (sinav-hazirlik/veri.js "kazanimlar", Türkçesi kazanim_tr.js),
# kazanım kazanım çalışma bağlantıları ve hazırlık sınavındaki örnek sorular (/sinav/<kod>/#s<n>).
# Yeni yazılı dönemi: veri.js'e o yazılının senaryo sınavları ("yazili", "donem", "kazanimlar") girince sayfa kendiliğinden çıkar.
YAZILI_YOL = "/yazili/"
BECERI = {"R": "Okuma", "W": "Yazma", "V": "Kelime", "G": "Dil bilgisi", "L": "Dinleme", "S": "Konuşma"}
BECERI_IKON = {"R": "📖", "W": "✍️", "V": "🔤", "G": "🧩", "L": "🎧", "S": "🗣️"}
BECERI_ALT = {"R2": "göz gezdirerek okuma", "R3": "dikkatli okuma", "W3": "örneğe bakarak yazma", "W4": "kendi başına yazma"}


def kazanim_tr():
    f = os.path.join(SINAV_KOK, "kazanim_tr.js")
    if not os.path.isfile(f):
        return {}
    return {k: v.replace("\\'", "'") for k, v in re.findall(r"'([A-Z0-9.]+)':\s*'((?:[^'\\]|\\.)*)'", open(f, encoding="utf-8").read())}


def kazanim_parca(kod):
    """'ENG.5.1.R2' → (5, 1, 'R2') · 'E7.2.R1' → (7, 2, 'R1')"""
    p = kod.split(".")
    return (int(p[1]), int(p[2]), p[3]) if p[0] == "ENG" else (int(p[0][1:]), int(p[1]), p[2])


def yazili_listesi():
    """veri.js'teki senaryo sınavları → {(sınıf, dönem, yazılı): [sınav, ...]} (senaryo sırasıyla)."""
    vj = os.path.join(SINAV_KOK, "veri.js")
    if not os.path.isfile(vj):
        return {}
    m = open(vj, encoding="utf-8").read()
    Y = {}
    for x in json.loads(m[m.index("["):m.rindex("]") + 1]):
        if x.get("ders") != "ingilizce" or not x.get("kazanimlar") or not x.get("senaryo") or not sinav_sayfasi_var(x["kod"]):
            continue
        d = int(x["donem"][0])
        Y.setdefault((x["sinif"], d, x.get("yazili", 1)), []).append(x)
    for l in Y.values():
        l.sort(key=lambda x: x["senaryo"])
    # yalnız "her senaryoya bir sınav" olan yazılılar (1. yazılıdaki tek senaryolu deneme 1-2-3'ler tabloya uymaz)
    return {a: l for a, l in Y.items() if len(l) >= 2 and len({x["senaryo"] for x in l}) == len(l)}


# 📅 açıklanan sınav tarihleri (22.12.2026, MEB OYSS: 5-7; 8. sınıf listede yok). Poster: Erayhocam/instagram/araclar/sinav_tarih.py --site
YAZILI_TARIH = {(s, 1, 2): "1. dönem 2. ortak yazılı takviminde İngilizce 11 Ocak 2027 Pazartesi günü. Bütün derslerin tarihleri “Yazılıda neler çıkar?” ana sayfasındaki posterde." for s in (5, 6, 7)}
YAZILI_TARIH_BOLUM = '<section class="ig-bolum" id="sinav-tarihleri"><h2>📅 1. Dönem 2. Yazılı sınav tarihleri</h2><figure class="yz-gorsel" style="margin:12px auto 16px;max-width:430px;text-align:center"><a href="/ortak/duyuru/sinav-tarihleri-1-2.jpg?v=1" target="_blank" rel="noopener"><img src="/ortak/duyuru/sinav-tarihleri-1-2.jpg?v=1" style="display:block;width:100%;height:auto;border-radius:18px;box-shadow:var(--eh-golge)" width="1440" height="1800" loading="lazy" decoding="async" alt="Ortak yazılı sınav tarihleri, Ocak 2027: 4 Ocak Pazartesi Matematik; 5 Ocak Salı Türkçe (Yalnız 7. sınıflar · ülke geneli ortak sınav); 6 Ocak Çarşamba Din Kültürü ve Ahlak Bilgisi; 7 Ocak Perşembe Fen Bilimleri; 8 Ocak Cuma Türkçe (7. sınıflar hariç); 11 Ocak Pazartesi İngilizce; 12 Ocak Salı Sosyal Bilgiler"></a><figcaption style="margin-top:8px;font-size:13.5px;color:var(--eh-soluk)">🖼 Büyütmek ya da kaydetmek için görsele dokun.</figcaption></figure><ul><li><b>Saat:</b> 2. ders; günde iki sınav varsa 2. ve 4. ders. Gerekirse okul farklı bir ders saati belirleyebilir.</li><li><b>Süre:</b> her sınav 40 dakika.</li><li><b>Mazeret sınavları:</b> 11-19 Ocak 2027; gününü okul müdürlüğü planlar.</li></ul></section>'   # /yazili/ sayfasında; yeni dönemde değiştir, tarih yoksa boş bırak


def yazili_yol(s, d, y):
    return f"{YAZILI_YOL}{s}-sinif-{d}-donem-{y}-yazili/"


def senaryo_karti(s, d, y, n):
    """🖼 Senaryonun tek görsellik kartı (22.12.2026; Erayhocam/instagram/araclar/senaryo_kart.py çıktısı). Dosya yoksa boş."""
    g = f"/ortak/senaryo/{s}-{d}-{y}/{n}.jpg"
    if not os.path.isfile(os.path.join(KOK, g.lstrip("/"))):
        return ""
    return (f'<figure class="yz-gorsel" style="margin:12px auto 16px;max-width:430px;text-align:center"><a href="{g}?v=1" target="_blank" rel="noopener">'
            f'<img src="{g}?v=1" style="display:block;width:100%;height:auto;border-radius:18px;box-shadow:var(--eh-golge)" width="1080" height="1350" loading="lazy" decoding="async" '
            f'alt="{s}. sınıf İngilizce {d}. dönem {y}. yazılı Senaryo {n}: çıkacak kazanımlar ve soru sayıları"></a>'
            '<figcaption style="margin-top:8px;font-size:13.5px;color:var(--eh-soluk)">🖼 Senaryonun özeti tek görselde. Büyütmek ya da kaydetmek için görsele dokun.</figcaption></figure>')


def yazili_govde(s, d, y, sinavlar, temalar, yollar, KTR):
    T = {t["no"]: t for t in temalar if t["sinif"] == s}
    kitap = set(kitap_temalari())
    # kazanım → {tema, metin, senaryolar: {senaryo: (adet, [soru no])}, tipler}
    K = {}
    for x in sinavlar:
        for z in x["kazanimlar"]:
            k = K.setdefault(z["kod"], {"metin": z["metin"], "tema": z["tema"], "sen": {}, "tip": []})
            k["sen"][x["senaryo"]] = (z["adet"], [i + 1 for i, q in enumerate(x["sorular"]) if q.get("kazanim") == z["kod"]])
        for q in x["sorular"]:
            if q.get("kazanim") in K and q.get("soru_tipi") and q["soru_tipi"] not in K[q["kazanim"]]["tip"]:
                K[q["kazanim"]]["tip"].append(q["soru_tipi"])
    sira = sorted(K, key=lambda c: (kazanim_parca(c)[1], kazanim_parca(c)[2]))
    tema_nolar = list(dict.fromkeys(kazanim_parca(c)[1] for c in sira))
    n_sen = len(sinavlar)
    oyss = s in (5, 6)
    ad = f"{d}. Dönem {y}. Yazılı"
    sen_ad = {x["senaryo"]: f"Senaryo {x['senaryo']}" for x in sinavlar}

    def tema_ad(no):
        return baslik_harf(T[no]["title"]) if no in T else ""

    p = [f'<div class="ig-bas eh-cam yz-bas"><span class="gr-kucuk">{s}. Sınıf İngilizce · {d}. Dönem {y}. Ortak Yazılı</span>'
         f'<h1>{s}. Sınıf İngilizce {ad}da Neler Çıkar?</h1>'
         f'<p>Bu yazılıda <b>{len(tema_nolar)} tema</b> var: '
         + ", ".join(f'<a href="{e(yollar[T[no]["kod"]]["tema"])}">{e(tema_ad(no))}</a>' for no in tema_nolar if no in T)
         + f'. MEB bu sınav için <b>{n_sen} senaryo</b> hazırladı. Okulunun hangi senaryoyu seçtiğini İngilizce öğretmenin söyler; '
         'aşağıda o senaryonun bölümüne bak: hangi kazanımdan kaç soru geleceği, kazanımın ne anlama geldiği ve nasıl çalışacağın orada.</p>'
         '<p class="yz-not">' + ("ℹ️ 5. ve 6. sınıfta bu sınav MEB'in Okul Geneli Ortak Sınav sistemiyle yapılır: soruların 2'sini okulun öğretmenleri hazırlar, "
                                "kalanı MEB'in soru havuzundan gelir." if oyss else
                                f"ℹ️ {s}. sınıfta soruların hepsini okulun İngilizce öğretmenleri hazırlar.")
         + " Hazırlık sınavları örnektir; yazılıdaki sorular bunlarla aynı olmaz.</p>"
         '<nav class="yz-git" aria-label="Senaryolar">' + "".join(f'<a href="#senaryo-{x["senaryo"]}">Senaryo {x["senaryo"]}<small>{sum(z["adet"] for z in x["kazanimlar"])} soru</small></a>' for x in sinavlar)
         + '</nav><div class="cl-dugmeler">' + dugme("#dagilim", "📊 Bütün Senaryolar Tek Tabloda", "ikincil kucuk")
         + dugme(YAZILI_YOL, "Öteki Sınıflar", "ikincil kucuk") + "</div></div>"]

    def calis(c):
        _, tno, bc = kazanim_parca(c)
        t, bag = T.get(tno), []
        if not t:
            return bag
        kod_, Y = t["kod"], yollar[t["kod"]]
        ids = {x["id"] for x in t["kagitlar"]}
        def kagit(i, metin):
            if i in ids:
                bag.append((metin, f"/calisma/#/t/{kod_}/ks/{i}"))
        G = json.load(open(os.path.join(VERI, kod_, "gramer.json"), encoding="utf-8"))["topics"]
        hedef = [i for i, g in enumerate(G) if g.get("group") == "hedef"] or list(range(len(G)))
        h = bc[0]
        if h == "R":
            kagit("ws4", "📝 Okuma kâğıdı")
            kagit("ws7", "📰 Gerçek hayat metinleri")
            if f"{s}-{tno}" in kitap:
                bag.append(("📘 Kitaptaki Yönergeler", Y["tema"] + "kitap/"))
        elif h == "V":
            bag.append(("🔤 Kelime listesi", Y["k"]))
            bag.append(("🎯 Kelime alıştırması", f"/calisma/#/t/{kod_}/k/hepsi"))
            kagit("ws2", "📝 Kelime kâğıdı")
        elif h in ("G", "W"):
            for i in hedef[:3 if h == "G" else 2]:
                bag.append(("🧩 " + G[i]["tr"], Y["g"][i]))
            kagit("ws3" if h == "G" else "ws1", "📝 Dil bilgisi kâğıdı" if h == "G" else "📝 Karma tekrar kâğıdı")
        bag.append(("📄 Tema özeti", Y["tema"] + "ozet/"))
        return bag

    # 📚 senaryo senaryo (20.12.2026 kullanıcı: "1. senaryonun kazanımları, 2. senaryonun kazanımları gibi")
    for x in sinavlar:
        n = x["senaryo"]
        kz = sorted(x["kazanimlar"], key=lambda z: (min(K[z["kod"]]["sen"][n][1] or [99]), kazanim_parca(z["kod"])[1:]))
        temalar_ = ", ".join(dict.fromkeys(tema_ad(kazanim_parca(z["kod"])[1]) for z in sorted(x["kazanimlar"], key=lambda z: kazanim_parca(z["kod"])[1:])))
        kartlar = []
        for z in kz:
            c = z["kod"]
            k, (_, tno, bc) = K[c], kazanim_parca(c)
            sorular = k["sen"][n][1]
            tr = KTR.get(c)
            bag = calis(c)
            kartlar.append(
                f'<section class="eh-cam yz-kaz" id="senaryo-{n}-{slug(c)}"><header><code>{e(c)}</code>'
                f'<span class="yz-bec">{BECERI_IKON.get(bc[0], "")} {BECERI.get(bc[0], bc)}{(" · " + BECERI_ALT[bc]) if bc in BECERI_ALT and c.startswith("ENG.") else ""}</span>'
                f'<span class="yz-adet">{z["adet"]} soru</span>'
                f'<span class="yz-sen">{tno}. Tema · {e(tema_ad(tno))}</span>'
                + ('<span class="yz-her">⭐ Bütün senaryolarda var</span>' if len(k["sen"]) == n_sen else "") + '</header>'
                + (f'<p class="yz-tr">{e(tr)}</p><p class="yz-en" lang="en">{e(k["metin"])}</p>' if tr else f'<p class="yz-tr" lang="en">{e(k["metin"])}</p>')
                + (f'<p class="yz-ornek"><b>Hazırlık sınavında:</b> ' + " · ".join(f'<a href="/sinav/{x["kod"]}/#s{q}">{q}. soru</a>' for q in sorular) + '</p>' if sorular else "")
                + ('<div class="yz-bag"><b>Çalış:</b> ' + "".join(f'<a href="{e(y_)}">{e(m_)}</a>' for m_, y_ in bag) + '</div>' if bag else "")
                + '</section>')
        p.append(f'<section class="ig-bolum yz-senaryo" id="senaryo-{n}"><h2>✏️ Senaryo {n}</h2>'
                 f'<p><b>{sum(z["adet"] for z in x["kazanimlar"])} soru</b> · {len(x["kazanimlar"])} kazanım · Temalar: {e(temalar_)}</p>'
                 + senaryo_karti(s, d, y, n)
                 + "".join(kartlar)
                 + f'<div class="cl-dugmeler">{dugme("/sinav/" + x["kod"] + "/", f"✏️ Senaryo {n} Hazırlık Sınavını Çöz", "")}'
                 + dugme("#", "↑ Başa Dön", "ikincil kucuk") + '</div></section>')

    # 📊 bütün senaryolar tek tabloda
    bas = "".join(f'<th scope="col"><a href="#senaryo-{x["senaryo"]}">S{x["senaryo"]}</a></th>' for x in sinavlar)
    satir, onceki = [], None
    for c in sira:
        k, (_, tno, bc) = K[c], kazanim_parca(c)
        if tno != onceki:
            satir.append(f'<tr class="yz-tema"><th colspan="{n_sen + 1}" scope="rowgroup">{tno}. Tema · {e(tema_ad(tno))}</th></tr>')
            onceki = tno
        hucre = "".join((f'<td class="var"><a href="#senaryo-{x["senaryo"]}-{slug(c)}">{k["sen"][x["senaryo"]][0]}</a></td>' if x["senaryo"] in k["sen"] else '<td class="yok">–</td>')
                        for x in sinavlar)
        satir.append(f'<tr><th scope="row"><code>{e(c)}</code>'
                     f'<span class="yz-bec">{BECERI_IKON.get(bc[0], "")} {BECERI.get(bc[0], bc)}</span></th>{hucre}</tr>')
    toplam = "".join(f'<td>{sum(z["adet"] for z in x["kazanimlar"])}</td>' for x in sinavlar)
    p.append(f'<section class="ig-bolum" id="dagilim"><h2>📊 Bütün Senaryolar Tek Tabloda</h2>'
             '<p>Sayılar o kazanımdan kaç soru geleceğini gösterir; “–” o senaryoda o kazanım yok demek. Sayıya basınca o senaryodaki açıklamasına gidersin.</p>'
             f'<div class="eh-cam yz-tablo-sar"><table class="yz-tablo"><thead><tr><th scope="col">Kazanım</th>{bas}</tr></thead>'
             f'<tbody>{"".join(satir)}</tbody><tfoot><tr><th scope="row">Toplam soru</th>{toplam}</tr></tfoot></table></div></section>')
    p.append(hakkinda(
        "ℹ️ Bu sayfa hakkında",
        [f"Tablo, MEB'in 2026-2027 {s}. sınıf İngilizce {d}. dönem {y}. ortak yazılı konu-soru dağılım tablosundan hazırlandı. "
         "Kazanımların Türkçe açıklamaları kolay anlaşılsın diye sadeleştirildi; resmî metin İngilizcesidir."],
        "",
        [("Okulumda hangi senaryo çıkacak?", "Senaryoyu okulun İngilizce zümresi seçer; İngilizce öğretmenin sınavdan önce söyler. Bilmiyorsan ⭐ işaretli kazanımlarla başla: onlar bütün senaryolarda var."),
         ("Hazırlık sınavındaki sorular yazılıda çıkar mı?", "Hayır. Hazırlık sınavları aynı kazanımlardan hazırlanmış örneklerdir; soru tipini ve çalışman gereken konuyu görmen için."),
         ("Yazma sorularında puan nasıl verilir?", "Her hazırlık sınavında “Cevap anahtarı” bölümünde puanlamanın nasıl yapıldığı ve çözüm yolu yazıyor. Kendi cevabını onunla karşılaştır."),
         ("Yazılı ne zaman?", YAZILI_TARIH.get((s, d, y), "Tarihi okulun belirler; sınıfına yapılan duyuruya bak."))],
        kimlik="yazili-hakkinda"))
    return "\n".join(p), tema_nolar


def yazililari_yaz(temalar, yollar, adresler, arama):
    Y = yazili_listesi()
    cikti = os.path.join(KOK, YAZILI_YOL.strip("/"))
    if os.path.isdir(cikti): shutil.rmtree(cikti)
    if not Y:
        return 0
    KTR = kazanim_tr()
    T = {(t["sinif"], t["no"]): t for t in temalar}
    kartlar = []
    import yazili_plani   # 🗓️ 11 Ocak'a kadar gün gün plan (23.12.2026)
    import meb_hazirlik   # 📘 MEB "Yazılıya Hazırlanıyorum" soruları (23.12.2026)
    for (s, d, y), sinavlar in sorted(Y.items(), key=lambda a: (-a[0][1], -a[0][2], a[0][0])):
        yol = yazili_yol(s, d, y)
        govde, nolar = yazili_govde(s, d, y, sinavlar, temalar, yollar, KTR)
        if (d, y) == meb_hazirlik.DONEM:
            govde = govde.replace('<section class="ig-bolum yz-senaryo" id="senaryo-1">', yazili_plani.tanit(s) + meb_hazirlik.tanit(s) + '<section class="ig-bolum yz-senaryo" id="senaryo-1">', 1)
        temalar_ad = ", ".join(baslik_harf(T[(s, n)]["title"]) for n in nolar if (s, n) in T)
        baslik = f"{s}. Sınıf İngilizce {d}. Dönem {y}. Yazılıda Neler Çıkar? Konular ve Senaryolar"
        yaz(yol, sayfa(yol, baslik + " — Eray Hocam",
                       kisalt(f"{s}. sınıf İngilizce {d}. dönem {y}. yazılı konu-soru dağılımı: {len(sinavlar)} senaryo, kazanımların Türkçesi, "
                              f"örnek sorular ve çalışma bağlantıları. Temalar: {temalar_ad}."),
                       [("Ana sayfa", "/"), ("Yazılıda neler çıkar?", YAZILI_YOL), (f"{s}. Sınıf {d}. Dönem {y}. Yazılı", yol)], govde, govde_sinif="yz-sayfa"))
        adresler.append((yol, "0.8"))
        arama["S"].append([baslik, temalar_ad, s, yol])
        kartlar.append(f'<a class="cl-kart eh-cam ig-renkli" style="{renk(SINIF_RENK.get(s, "#1c3563"), 0.2)}" href="{yol}">'
                       f'<span class="gr-kucuk">{d}. Dönem {y}. Yazılı · {len(sinavlar)} senaryo</span><h2>{s}. Sınıf</h2><p>{e(temalar_ad)}</p></a>')
    govde = ('<div class="ig-bas eh-cam yz-bas"><h1>İngilizce Yazılıda Neler Çıkar?</h1>'
             '<p>5, 6, 7 ve 8. sınıf İngilizce ortak yazılılarının konu-soru dağılımı: hangi senaryoda hangi kazanımdan kaç soru var, '
             'kazanımlar ne anlama geliyor, nasıl çalışmalısın. Sınıfını seç.</p></div>'
             + yazili_plani.tanit() + meb_hazirlik.tanit() + f'<div class="cl-izgara ig-iki">{"".join(kartlar)}</div>' + YAZILI_TARIH_BOLUM)
    yaz(YAZILI_YOL, sayfa(YAZILI_YOL, "İngilizce Yazılıda Neler Çıkar? 5–8. Sınıf Konu-Soru Dağılımı — Eray Hocam",
                          "5, 6, 7 ve 8. sınıf İngilizce ortak yazılı konu-soru dağılımı: senaryolar, kazanımların Türkçe açıklamaları, örnek sorular ve çalışma bağlantıları.",
                          [("Ana sayfa", "/"), ("Yazılıda neler çıkar?", YAZILI_YOL)], govde, govde_sinif="yz-sayfa"))
    adresler.insert(3, (YAZILI_YOL, "0.8"))
    meb_hazirlik.yaz(sys.modules[__name__], Y, adresler, arama)
    yazili_plani.yaz(sys.modules[__name__], temalar, yollar, adresler, arama)
    return len(Y)


def yaz(yol, icerik):
    hedef = os.path.join(KOK, yol.strip("/").replace("/", os.sep), "index.html")
    os.makedirs(os.path.dirname(hedef), exist_ok=True)
    if YASAK.search(icerik):
        sys.exit(f"YASAK kelime: {yol} → {YASAK.search(icerik).group(0)}")
    with open(hedef, "w", encoding="utf-8", newline="\n") as f:
        f.write(icerik)


def main():
    temalar = json.load(open(os.path.join(VERI, "temalar.json"), encoding="utf-8"))
    temalar.sort(key=lambda t: (t["sinif"], t["no"]))
    if os.path.isdir(CIKTI):
        shutil.rmtree(CIKTI)
    os.makedirs(CIKTI)
    for f in ("ingilizce.css", "ingilizce.js", "anlatim.css", "anlatim.js"):
        shutil.copy(os.path.join(EK, f), os.path.join(CIKTI, f))
    # 📖 Kelime Listeleri: sayfalar her seferinde yeniden kurulur, pdf/ (kelime_pdf.py çıktısı) korunur
    os.makedirs(KCIKTI, exist_ok=True)
    for d in os.listdir(KCIKTI):
        if d != "pdf":
            yol_ = os.path.join(KCIKTI, d)
            shutil.rmtree(yol_) if os.path.isdir(yol_) else os.remove(yol_)

    tyol = {t["kod"]: f"/ingilizce/{t['sinif']}-sinif/{slug(t['title'])}/" for t in temalar}
    assert len(set(tyol.values())) == len(tyol), "tema adresi çakışıyor"
    assert DIZIN_YOL not in tyol.values()
    for t in temalar:   # 🖼 temanın konu/özet/kelime sayfaları kendi paylaşım görselini gösterir (yoksa genel görsel)
        g = f"/ortak/paylasim/{t['kod']}.jpg"
        if os.path.exists(os.path.join(KOK, g.lstrip("/"))):
            alt = f"{t['sinif']}. Sınıf İngilizce · Tema {t['no']}: {baslik_harf(t['title'])}"
            TEMA_RESIM[tyol[t["kod"]]] = TEMA_RESIM[kelime_yol(t)] = (g + "?v=2", alt)
    dizin, dbilgi, duyelik = dizin_hazirla(temalar, tyol)   # 📚 Dil Bilgisi Dizini
    sozluk = sozluk_hazirla()   # 📖 Sözlük: kelime listeleri sözlük sayfalarına bağlanacak
    adresler = []
    siniflar = sorted({t["sinif"] for t in temalar})
    say = {"tema": 0, "konu": 0, "kelime": 0}
    yollar = {}
    # 🔍 arama dizini (küçük olsun diye diziler): T temalar [ad, Türkçe ad, sınıf, adres, kelime listesi adresi] · K konular [Türkçe, İngilizce, tema sırası, adres eki]
    #    W kelimeler [İngilizce, Türkçe, tema sırası, kategori sırası]
    #    C çalışma kâğıtları [ad, etiket, tema sırası, tema kodu, kâğıt kimliği] → /calisma/#/t/<kod>/ks/<kimlik>
    #    S deneme sınavları [başlık, temalar, sınıf, adres] (sinav-hazirlik/veri.js; 05.12.2026)  → /ingilizce/arama.json, /ortak/arama.js okur
    #    V video dersler [başlık, alt satır, adres, anahtar sözler] (07.12.2026)
    arama = {"T": [], "K": [], "W": [], "C": [], "S": [], "V": []}
    # 🎬 video dersler: konu adresi → seri (konu sayfasına video kartı), konu adresi → bilgi (izleme sayfasında "Konu anlatımı sayfaları")
    seriler = json.load(open(VIDEO_VERI, encoding="utf-8")) if os.path.isfile(VIDEO_VERI) else []
    konu_video = {y: S for S in seriler for y in S["konular"]}
    # 🎵 şarkılar: konu adresi → şarkılar (konu sayfasına şarkı kartı)
    sarkilar = json.load(open(SARKI_VERI, encoding="utf-8")) if os.path.isfile(SARKI_VERI) else []
    konu_sarki = {}
    for s in sarkilar:
        for y in s["konular"]:
            konu_sarki.setdefault(y, []).append(s)
    konular = {}

    # Aynı sınıfta birden çok temada geçen konu adları (ör. 5. sınıf "There is / There are" iki temada):
    # bunların sayfa başlığına tema adı eklenir, yoksa Google aynı başlıklı iki sayfa görür (05.12.2026).
    konu_sayisi = {}
    for t in temalar:
        for k in json.load(open(os.path.join(VERI, t["kod"], "gramer.json"), encoding="utf-8"))["topics"]:
            konu_sayisi[(t["sinif"], k["tr"])] = konu_sayisi.get((t["sinif"], k["tr"]), 0) + 1

    for t in temalar:
        kod, sinif = t["kod"], t["sinif"]
        K = json.load(open(os.path.join(VERI, kod, "kelime.json"), encoding="utf-8"))
        G = json.load(open(os.path.join(VERI, kod, "gramer.json"), encoding="utf-8"))
        A = json.load(open(os.path.join(VERI, kod, "anlatim.json"), encoding="utf-8"))   # adım adım anlatım (konu sırasıyla)
        assert len(A) == len(G["topics"]), kod
        for k, h in zip(G["topics"], A): k["html"] = h
        ad = baslik_harf(t["title"])
        kyollar = konu_yollari(G, tyol[kod])   # konu adresleri (tema içinde benzersiz)
        assert DIZIN_YOL not in kyollar
        gr = {}
        for k, y in zip(G["topics"], kyollar):
            if k.get("ws"):
                gr.setdefault(f"gr{k['ws']}", y)
        t["_kozet"] = kelime_ozet(t, K)
        yollar[kod] = {"tema": tyol[kod], "k": kelime_yol(t), "g": kyollar, "gr": gr}
        ti = len(arama["T"])
        arama["T"].append([ad, t["titleTr"], sinif, tyol[kod], kelime_yol(t)])
        for k, y in zip(G["topics"], kyollar):
            arama["K"].append([duz(k["tr"]), duz(k.get("en", "")), ti, y[len(tyol[kod]):]])
        goruldu = set()
        for ci, c in enumerate(K):
            for w in c["words"]:
                if (w[0].lower(), w[1]) not in goruldu:
                    goruldu.add((w[0].lower(), w[1]))
                    arama["W"].append([w[0], w[1], ti, ci])
        for x in t.get("kagitlar", []):
            arama["C"].append([x.get("ad") or x["baslik"], x.get("etiket") or x.get("alt") or x["baslik"], ti, kod, x["id"]])
        ayni = [x for x in temalar if x["sinif"] == sinif]
        j = ayni.index(t)
        onceki = (ayni[j - 1], tyol[ayni[j - 1]["kod"]]) if j else None
        sonraki = (ayni[j + 1], tyol[ayni[j + 1]["kod"]]) if j + 1 < len(ayni) else None
        kir = [("Ana sayfa", "/"), ("İngilizce", "/ingilizce/"), (f"{sinif}. Sınıf", f"/ingilizce/{sinif}-sinif/"), (f"{t['no']}. Tema: {ad}", tyol[kod])]
        kelime_say = sum(len(c["words"]) for c in K)
        yaz(tyol[kod], sayfa(
            tyol[kod], f"{sinif}. Sınıf İngilizce {t['no']}. Tema {ad}: Konu Anlatımı — Eray Hocam",
            kisalt(f"{sinif}. sınıf İngilizce {t['no']}. tema {ad} ({t['titleTr']}): dil bilgisi konu anlatımları, "
                   f"{kelime_say} kelimelik kelime listesi, çalışma kâğıtları ve oyunlar."),
            kir, tema_govde(t, K, G, kyollar, onceki, sonraki)))
        adresler.append((tyol[kod], "0.7")); say["tema"] += 1
        # 📖 temanın kelime listesi sayfası
        ky = kelime_yol(t)
        konceki = (ayni[j - 1], kelime_yol(ayni[j - 1])) if j else None
        ksonraki = (ayni[j + 1], kelime_yol(ayni[j + 1])) if j + 1 < len(ayni) else None
        yaz(ky, sayfa(
            ky, kelime_baslik(sinif, ad),
            kisalt(f"{sinif}. sınıf İngilizce {t['no']}. ünite {ad} ({t['titleTr']}) kelimeleri ve anlamları: {kelime_say} kelime ve kalıp, "
                   f"Türkçe anlamları ve okunuşlarıyla. PDF olarak indir ya da yazdır, kelime oyunlarıyla çalış."),
            [("Ana sayfa", "/"), ("Kelime Listeleri", "/kelimeler/"), (f"{sinif}. Sınıf", f"/kelimeler/{sinif}-sinif/"), (f"{t['no']}. Tema: {ad}", ky)],
            kelime_govde(t, K, konceki, ksonraki, tyol[kod]), "kl-sayfa"))
        adresler.append((ky, "0.7")); say["kelime"] += 1
        # 📄 tema özeti (tek sayfa)
        oy = ozet_yol(t)
        assert oy not in kyollar, "konu adresi özet adresiyle çakışıyor"
        yaz(oy, sayfa(
            oy, f"{sinif}. Sınıf İngilizce {t['no']}. Tema {ad} Konu Özeti (PDF) — Eray Hocam",
            kisalt(f"{sinif}. sınıf İngilizce {t['no']}. tema {ad} ({t['titleTr']}) konu özeti: dil bilgisi kuralları, önemli kelimeler, "
                   "sık yapılan hatalar ve mini test tek sayfada. PDF olarak kaydet ya da yazdır."),
            kir + [("Konu özeti", oy)],
            ozet_govde(t, K, G, kyollar, (ayni[j - 1], ozet_yol(ayni[j - 1])) if j else None,
                       (ayni[j + 1], ozet_yol(ayni[j + 1])) if j + 1 < len(ayni) else None), "oz-sayfa"))
        adresler.append((oy, "0.6")); say["ozet"] = say.get("ozet", 0) + 1
        yollar[kod]["oz"] = oy
        t["_ksay"] = kelime_say
        for i, k in enumerate(G["topics"]):
            yaz(kyollar[i], sayfa(
                kyollar[i], konu_baslik(k, sinif, ad if konu_sayisi[(sinif, k['tr'])] > 1 else None),
                konu_aciklama(k, sinif, kyollar[i] in konu_video),
                kir + [(k["tr"], kyollar[i])],
                konu_govde(t, G, i, k, tyol[kod], kyollar,
                           (video_konu_karti(konu_video[kyollar[i]]) if kyollar[i] in konu_video else "")
                           + (sarki_stil() + sarki_konu_karti(konu_sarki[kyollar[i]]) if kyollar[i] in konu_sarki else "")
                           + cizgi_konu_karti(kod, i, k["tr"]),
                           dizin_konu_karti(f"{kod}:{i}", dbilgi, duyelik))))
            konular[kyollar[i]] = {"yol": kyollar[i], "ad": k["tr"], "sinif": sinif, "tema": ad, "renk": t["color"]}
            adresler.append((kyollar[i], "0.6")); say["konu"] += 1

    # sınıf sayfaları
    denemeler = deneme_listesi()
    yazili_kume = set(yazili_listesi())   # 🎯 "Bu yazılıda neler çıkar?" sayfası olan (sınıf, dönem, yazılı)
    for s in siniflar:
        ts = [t for t in temalar if t["sinif"] == s]
        ds = sorted((x for x in denemeler if x["sinif"] == s), key=lambda x: (-x["yazili"], x["kisa"].startswith("Seçmeli")))   # en yeni yazılı üstte; önce İngilizce, sonra Seçmeli
        govde = (f'<div class="ig-bas eh-cam"><h1>{s}. Sınıf İngilizce</h1>'
                 f'<p>{s}. sınıf İngilizce temalarının dil bilgisi konu anlatımları. Bir tema seç.</p>' + ARAMA_KUTUSU
                 + '<div class="cl-dugmeler">' + dugme(f"/kelimeler/{s}-sinif/", "📖 Bu Sınıfın Kelime Listeleri", "kucuk")
                 + dugme(f"/calisma/#/s/{s}", "✏️ Bu Sınıfın Alıştırmaları", "ikincil kucuk") + "</div>" + arac_kartlari() + "</div>"
                 + '<div class="cl-izgara ig-iki">'
                 + "".join(f'<a class="cl-kart eh-cam ig-renkli" style="{renk(t["color"], 0.2)}" href="{e(tyol[t["kod"]])}">'
                           f'<span class="gr-kucuk">{t["no"]}. Tema</span><h2>{e(baslik_harf(t["title"]))}</h2>'
                           f'<p>{e(t["titleTr"])} · {t["kelime"]} kelime · {len(t.get("gramer", []))} dil bilgisi konusu</p></a>' for t in ts)
                 + "</div>"
                 + (f'<section class="ig-bolum" id="denemeler"><h2>✏️ {s}. sınıf yazılı deneme sınavları</h2>'
                    '<p>Ortak yazılıya hazırlık için deneme sınavları: ekranda incele, yazdır ya da cevap anahtarıyla kontrol et. '
                    '1. Dönem 2. Ortak Yazılı için her senaryoya bir sınav var: okulunun senaryosu belli olunca yalnız onu çöz.</p>'
                    + "".join(f'<a class="ig-arac-k bronz yz-tanit" href="{yazili_yol(*a)}"><span class="i" aria-hidden="true">🎯</span>'
                              f'<span class="m"><b>{a[1]}. Dönem {a[2]}. Yazılıda neler çıkar?</b>'
                              '<small>Senaryonu seç: hangi kazanımdan kaç soru gelecek, kazanım ne demek, hangi konu anlatımı ve kâğıtla çalışmalısın, hepsi tek sayfada.</small></span>'
                              '<span class="yz-tanit-git">Senaryoları İncele <span aria-hidden="true">→</span></span></a>'
                              for a in sorted(yazili_kume, key=lambda a: (-a[1], -a[2])) if a[0] == s)
                    + ('<h3 class="yz-sinavlar-bas">✏️ Hazırlık sınavları</h3>' if any(a[0] == s for a in yazili_kume) else "")
                    + '<div class="ig-izgara">'
                    + "".join(f'<a class="ig-konu eh-cam" href="{e(x["adres"])}"><span style="font-size:22px">✏️</span>'
                              f'<span><strong>{e(x["kisa"])}</strong><small>{e(x["donem"])}'
                              + (f' · {e(x["temalar"])}' if x["temalar"] else "") + '</small></span></a>' for x in ds)
                    + '</div></section>' if ds else ""))
        if s == 6 and os.path.exists(HIKAYE_VERI):   # 📚 Y18: MEB hikâye kitaplarına eşlikçi sayfalar
            govde += ('<section class="ig-bolum"><h2>📚 Hikâye kitapları</h2><a class="ig-arac-k yz-tanit" href="' + HIKAYE_YOL + '"><span class="i" aria-hidden="true">📚</span>'
                      '<span class="m"><b>MEB 6. sınıf İngilizce hikâye kitapları</b><small>Teamwork, On the Stage, The School Ceremony, Saving Nature: '
                      'Türkçe özet, okumadan önce kelimeler (sesli), okuduktan sonra anlama soruları.</small></span>'
                      '<span class="yz-tanit-git">Kitaplara Git <span aria-hidden="true">→</span></span></a></section>')
        yaz(f"/ingilizce/{s}-sinif/", sayfa(
            f"/ingilizce/{s}-sinif/", f"{s}. Sınıf İngilizce Konu Anlatımları — Eray Hocam",
            kisalt(f"{s}. sınıf İngilizce konu anlatımları: {len(ts)} tema, {sum(len(t.get('gramer', [])) for t in ts)} dil bilgisi konusu. "
                   "Her konuda kurallar, örnek cümleler, sık yapılan hatalar ve hızlı kontrol soruları; kelime listeleri ve çalışma kâğıtlarıyla."),
            [("Ana sayfa", "/"), ("İngilizce", "/ingilizce/"), (f"{s}. Sınıf", f"/ingilizce/{s}-sinif/")], govde))
        adresler.append((f"/ingilizce/{s}-sinif/", "0.8"))

    # 📖 Kelime Listeleri: sınıf sayfaları
    for s in siniflar:
        ts = [t for t in temalar if t["sinif"] == s]
        govde = (f'<div class="ig-bas eh-cam"><h1>{s}. Sınıf İngilizce Kelime Listeleri</h1>'
                 f'<p>{s}. sınıf İngilizce temalarının kelimeleri, Türkçe anlamları ve okunuşlarıyla. Bir tema seç; '
                 'her listeyi 📄 PDF olarak kaydedip yazdırabilirsin.</p>' + ARAMA_KUTUSU
                 + '<div class="cl-dugmeler">' + dugme(f"/ingilizce/{s}-sinif/", "📘 Bu Sınıfın Konu Anlatımları", "ikincil kucuk")
                 + dugme(f"/calisma/#/s/{s}", "✏️ Bu Sınıfın Alıştırmaları", "ikincil kucuk") + "</div></div>"
                 + '<div class="ig-izgara kl-temalar">'
                 + "".join(f'<div class="ig-konu ig-ks eh-cam kl-tema" style="{renk(t["color"], 0.2)}"><a class="ig-ks-ana" href="{e(kelime_yol(t))}">'
                           f'<span class="gr-no" style="--renk:{e(t["color"])}">{t["no"]}</span>'
                           f'<span><strong>{e(baslik_harf(t["title"]))}</strong><small>{e(t["titleTr"])} · {t["_ksay"]} kelime</small></span></a>'
                           + pdf_bag(t) + "</div>" for t in ts)
                 + "</div>")
        yaz(f"/kelimeler/{s}-sinif/", sayfa(
            f"/kelimeler/{s}-sinif/", f"{s}. Sınıf İngilizce Kelimeleri ve Anlamları: Ünite Ünite (PDF)",
            kisalt(f"{s}. sınıf İngilizce kelimeleri ünite ünite: {sum(t['_ksay'] for t in ts)} kelime ve kalıp, Türkçe anlamları ve okunuşlarıyla. "
                   f"Her temanın listesini PDF olarak indir ya da yazdır; kelime oyunlarıyla çalış."),
            [("Ana sayfa", "/"), ("Kelime Listeleri", "/kelimeler/"), (f"{s}. Sınıf", f"/kelimeler/{s}-sinif/")], govde))
        adresler.append((f"/kelimeler/{s}-sinif/", "0.8"))
    # 📖 Kelime Listeleri: genel sayfa
    govde = ('<div class="ig-bas eh-cam"><h1>İngilizce Kelime Listeleri</h1>'
             '<p>5, 6, 7 ve 8. sınıf İngilizce temalarının kelime listeleri: Türkçe anlamları ve okunuşlarıyla, konularına göre gruplanmış. '
             'Her listeyi 📄 PDF olarak kaydedip yazdırabilirsin. Sınıfını seç. Kelimeleri pekiştirmek için '
             '<a href="/calisma/">Kelime Alıştırmaları</a> bölümüne geç.</p>'
             + (f'<div class="cl-dugmeler">{dugme(SOZLUK_YOL, "📖 İngilizce–Türkçe Sözlük: Kelimeyi Ara, Kitaptaki Yerini Gör", "petrol kucuk")}</div>' if SOZ else "")
             + ARAMA_KUTUSU + '</div>'
             '<div class="cl-izgara ig-dort">'
             + "".join(f'<a class="cl-kart cl-sinif eh-cam ig-renkli" style="{renk(SINIF_RENK.get(s, "#3d8aa6"), 0.24)}" href="/kelimeler/{s}-sinif/">'
                       f'<span class="rakam">{s}</span><h2>{s}. Sınıf</h2>'
                       f'<small>{sum(1 for t in temalar if t["sinif"] == s)} tema · {sum(t["_ksay"] for t in temalar if t["sinif"] == s)} kelime</small></a>'
                       for s in siniflar)
             + "</div>"
             + hakkinda(
                 "ℹ️ Kelime listeleri hakkında",
                 [f"{len(temalar)} temanın toplam {sum(t['_ksay'] for t in temalar)} kelime ve kalıbı, her temada konularına göre gruplanmış olarak "
                  "(isimler, fiiller, sıfatlar, kalıplar gibi) Türkçe anlamlarıyla verilir. Kelimenin yanındaki 🔊 düğmesiyle okunuşunu dinleyebilirsin.",
                  "Doğrudan bir temanın kelime listesine git:"],
                 tema_listesi(temalar, kelime_yol),
                 [("Kelime listesini PDF olarak indirebilir miyim?",
                   "Evet. Her temanın sayfasında “📄 PDF Olarak Kaydet” düğmesi var; liste 2-3 sayfalık, yazdırmaya uygun bir PDF'tir. "
                   "“🖨 Yazdır” ile doğrudan yazdırabilirsin de."),
                  ("Kelimeleri nasıl ezberleyebilirim?",
                   'Listeyi okuduktan sonra <a href="/calisma/">Alıştırmalar</a> bölümündeki kelime alıştırmalarını çöz: kartlarla tanı, '
                   "yazarak öğren, sonra testle kendini dene. Yanlış yaptığın kelimeler tekrar listene eklenir ve sonraki günlerde yeniden sorulur."),
                  ("Kelimeler nasıl okunur?",
                   "Her kelimenin ve kalıbın yanında 🔊 düğmesi var; basınca tarayıcı İngilizce okunuşunu seslendirir."),
                  ("Bir kelimeyi nasıl bulurum?",
                   "Sayfanın üstündeki arama kutusuna kelimeyi İngilizce ya da Türkçe yaz; hangi temada geçtiği listelenir.")]))
    yaz("/kelimeler/", sayfa("/kelimeler/", "5–8. Sınıf İngilizce Kelime Listeleri (PDF) — Eray Hocam",
                             "5, 6, 7 ve 8. sınıf İngilizce temalarına göre kelime listeleri: Türkçe anlamları ve okunuşlarıyla, PDF olarak kaydedilebilir.",
                             [("Ana sayfa", "/"), ("Kelime Listeleri", "/kelimeler/")], govde))

    # genel sayfa
    govde = ('<div class="ig-bas eh-cam"><h1>İngilizce Konu Anlatımları</h1>'
             '<p>5, 6, 7 ve 8. sınıf İngilizce temalarının dil bilgisi konu anlatımları. Sınıfını seç. '
             'Kelimeler için <a href="/kelimeler/">Kelime Listeleri</a> bölümüne bak; öğrendiklerini pekiştirmek için <a href="/calisma/">Çalışma Kâğıtları, Kelime Alıştırmaları ve Oyunlar</a> bölümüne geç.</p>' + ARAMA_KUTUSU
             + arac_kartlari() + '</div>'
             '<div class="cl-izgara ig-dort">'
             + "".join(f'<a class="cl-kart cl-sinif eh-cam ig-renkli" style="{renk(SINIF_RENK.get(s, "#3d8aa6"), 0.24)}" href="/ingilizce/{s}-sinif/">'
                       f'<span class="rakam">{s}</span><h2>{s}. Sınıf</h2>'
                       f'<small>{sum(1 for t in temalar if t["sinif"] == s)} tema · {sum(len(t.get("gramer", [])) for t in temalar if t["sinif"] == s)} dil bilgisi konusu</small></a>'
                       for s in siniflar)
             + "</div>"
             + hakkinda(
                 "ℹ️ Konu anlatımları hakkında",
                 [f"{len(temalar)} temanın {len(dbilgi)} dil bilgisi konusu temalarına göre sıralanmıştır: önce temanın hedef yapıları, "
                  "sonra ders kitabında geçen diğer kalıplar. Her konu sayfasında konunun ne zaman kullanıldığı, cümlenin nasıl kurulduğu, kurallar, "
                  "Türkçesiyle örnek cümleler (🔊 ile dinlenebilir), sık yapılan hatalar ve hızlı kontrol soruları bulunur.",
                  f'Bir konuyu sınıftan bağımsız aramak için <a href="{DIZIN_YOL}">Dil Bilgisi Dizini</a>’ne bak. Doğrudan bir temaya git:'],
                 tema_listesi(temalar, lambda t: tyol[t["kod"]]),
                 [("Konu anlatımlarını kullanmak için giriş gerekiyor mu?",
                   "Hayır. Konu anlatımları, kelime listeleri ve video dersler herkese açıktır; giriş yapmadan okuyabilirsin."),
                  ("Konuyu okuduktan sonra nasıl pekiştirebilirim?",
                   'Konu sayfasındaki “Hızlı kontrol” sorularını çöz; varsa “Bu Konunun Çalışma Kâğıdını Çöz” düğmesiyle ilgili kâğıda geç. '
                   'Bütün kâğıtlar, kelime alıştırmaları ve oyunlar <a href="/calisma/">Alıştırmalar</a> bölümünde.'),
                  ("Konuların özetini yazdırabilir miyim?",
                   "Evet. Her temanın sayfasında “Tema Özeti” var: temanın kurallarını, önemli kelimelerini, sık yapılan hataları ve "
                   "kısa bir testi tek sayfada toplar; PDF olarak kaydedilebilir."),
                  ("Konuların videoları var mı?",
                   'Birçok konunun 1-1,5 dakikalık videosu var; konu sayfasının başında “🎬 Video ders” bölümü olarak görünür. Hepsi <a href="/videolar/">Video Dersler</a> bölümünde.')]))
    yaz("/ingilizce/", sayfa("/ingilizce/", "5–8. Sınıf İngilizce Konu Anlatımları — Eray Hocam",
                             "5, 6, 7 ve 8. sınıf İngilizce dil bilgisi konu anlatımları: kurallar, örnek cümleler, sık yapılan hatalar, video dersler ve temaların kelime listeleri.",
                             [("Ana sayfa", "/"), ("İngilizce", "/ingilizce/")], govde))
    adresler.insert(0, ("/ingilizce/", "0.9"))
    # 📚 Dil Bilgisi Dizini
    yaz(DIZIN_YOL, sayfa(
        DIZIN_YOL, "İngilizce Dil Bilgisi Konuları (5–8. Sınıf): Konu Dizini — Eray Hocam",
        kisalt(f"5–8. sınıf İngilizce dil bilgisi konuları Türkçe adlarıyla tek sayfada: geniş zaman (olumsuz, soru), şimdiki zaman, emir cümleleri, "
               f"nesne zamirleri, iyelik sıfatları, dönüşlü zamirler, can, must, karşılaştırma… {len(dbilgi)} konu anlatımı."),
        [("Ana sayfa", "/"), ("İngilizce", "/ingilizce/"), ("Dil Bilgisi Dizini", DIZIN_YOL)], dizin_govde(dizin, dbilgi, konu_video)))
    adresler.insert(1, (DIZIN_YOL, "0.8"))
    # ✍️ cümle sayfaları dizinden SONRA (konu bağlantılarını dizin sayfasından alır); 📘 kitap yönergeleri konu sayfalarından sonra
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import cumle_sayfalari, kitap_cumleleri
    S = sys.modules[__name__]
    for y in cumle_sayfalari.yaz(S):
        adresler.append((y, "0.6"))
    for ad in kitap_temalari():
        adresler.append((kitap_cumleleri.yaz(ad, S), "0.6"))
    # 📋 Düzensiz fiiller listesi
    fiiller = json.load(open(FIIL_VERI, encoding="utf-8"))
    yaz(FIIL_YOL, sayfa(
        FIIL_YOL, f"İngilizce Düzensiz Fiiller Listesi (5–8. Sınıf, PDF) — Eray Hocam",
        kisalt(f"Ortaokul İngilizce düzensiz fiiller listesi: {len(fiiller)} fiilin yalın ve geçmiş hâli (V1, V2), Türkçe anlamı, okunuşu ve "
               "örnek cümlesi. Sınıfa göre süz, PDF olarak indir."),
        [("Ana sayfa", "/"), ("İngilizce", "/ingilizce/"), ("Düzensiz Fiiller", FIIL_YOL)], fiil_govde(fiiller), govde_sinif="df-sayfa"))
    adresler.insert(2, (FIIL_YOL, "0.8"))
    if os.path.exists(FIIL_PDF_KAYNAK):
        shutil.copyfile(FIIL_PDF_KAYNAK, os.path.join(KOK, *FIIL_PDF.strip("/").split("/")))
    say["fiil"] = len(fiiller)
    say["sozluk"] = sozlugu_yaz(sozluk, temalar, tyol, adresler)
    say["tatil"] = len(tatili_yaz(temalar, yollar, adresler))
    say["hikaye"] = hikayeleri_yaz(sozluk, temalar, tyol, adresler)
    say["yazili"] = yazililari_yaz(temalar, yollar, adresler, arama)
    # 📋 Yönergeler (19.12.2026)
    yaz(YONERGE_YOL, sayfa(
        YONERGE_YOL, "İngilizce Yönergeler Ne Demek? Ders Kitabı ve Sınav Yönergeleri (5–8. Sınıf) — Eray Hocam",
        "Listen and repeat, Fill in the blanks, Match the words with their definitions, Correct the false ones… 5–8. sınıf İngilizce ders kitabı "
        "ve yazılı sınav yönergelerinin Türkçe anlamları, okunuşları ve örnekleri.",
        [("Ana sayfa", "/"), ("Yönergeler", YONERGE_YOL)], yonerge_govde()))
    adresler.append((YONERGE_YOL, "0.7"))
    # 👨‍👩‍👧 Veli rehberi
    yaz(VELI_REHBER_YOL, sayfa(
        VELI_REHBER_YOL, "Veliler İçin Rehber: Çocuğunuza İngilizcede Evde Nasıl Destek Olursunuz? — Eray Hocam",
        "İngilizce bilmeseniz de takip edebilirsiniz: veli girişi, sınav sonuçları ve dönem raporu, çalışma takibi, haftada 3 küçük adım "
        "ve sınav dönemlerinde nereye bakılacağı.",
        [("Ana sayfa", "/"), ("Veli Rehberi", VELI_REHBER_YOL)], veli_rehber_govde()))
    adresler.append((VELI_REHBER_YOL, "0.6"))
    # 🌱 Sıfırdan İngilizce (yetişkinler, 25.12.2026)
    import sifirdan
    adresler.append((sifirdan.yaz(S), "0.8"))
    say["dizin"] = sum(len(b["kavramlar"]) for b in dizin)

    # ℹ️ /calisma/index.html (elle yazılır): hakkında + SSS bölümü işaretlerin arasına
    cy = os.path.join(KOK, "calisma", "index.html")
    ch = open(cy, encoding="utf-8").read()
    bas, son = "<!-- HAKKINDA: araclar/seo_sayfalar.py yazar, elle değiştirme -->", "<!-- /HAKKINDA -->"
    assert bas in ch and son in ch, "calisma/index.html'de HAKKINDA işaretleri yok"
    ch = ch[:ch.index(bas) + len(bas)] + calisma_hakkinda(temalar, tyol) + ch[ch.index(son):]
    with open(cy, "w", encoding="utf-8", newline="\n") as f:
        f.write(ch)

    # uygulamanın (/calisma/) bu sayfalara bağlanması için adres listesi
    with open(os.path.join(VERI, "ingilizce_yollar.json"), "w", encoding="utf-8", newline="\n") as f:
        json.dump(yollar, f, ensure_ascii=False, separators=(",", ":"))

    # 🔗 Sınava Hazırlık denemelerinin kendi sayfaları (/sinav/<kod>/; sinav-hazirlik/_araclar/sinav_sayfalari.js üretir)
    if os.path.isdir(SINAV_KOK):
        for d in sorted(os.listdir(SINAV_KOK)):
            if sinav_sayfasi_var(d):
                adresler.append((f"/sinav/{d}/", "0.7"))
    # 🎬 video dersler
    eksik = [y for y in konu_video if y not in konular]
    assert not eksik, f"videolar.json'daki konu sayfası yok: {eksik}"
    video_ek = {}
    say["video"] = videolari_yaz(seriler, konular, adresler, arama, video_ek)
    say["sarki"] = sarkilari_yaz(sarkilar, konular, adresler, arama)
    # 🔍 aramaya deneme sınavları (yalnız sayfası üretilmiş olanlar)
    for x in denemeler:
        arama["S"].append([x["ad"], x["temalar"], x["sinif"], x["adres"]])
    # 🔍 arama dizini (denemeler eklendikten sonra yazılır)
    with open(os.path.join(CIKTI, "arama.json"), "w", encoding="utf-8", newline="\n") as f:
        json.dump(arama, f, ensure_ascii=False, separators=(",", ":"))
    # site haritası
    site_haritasi.yaz(SABIT + adresler, video_ek)   # gerçek tarihler, sözlük kelimeleri hariç (23.12.2026)
    print(f"sözlük {len(sozluk)} madde ({say['sozluk']} sayfa), düzensiz fiil {say['fiil']}, dil bilgisi dizini {say['dizin']} başlık, tema {say['tema']}, konu {say['konu']},kelime listesi {say['kelime']}, video {say['video']}, şarkı {say['sarki']}, sınıf {len(siniflar)}; site haritasında {len(SABIT) + len(adresler)} adres")


if __name__ == "__main__":
    main()
