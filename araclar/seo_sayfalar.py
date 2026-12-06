"""Google'ın okuyabildiği /ingilizce/ sayfalarını calisma/veri'den üretir.

  python -I araclar/seo_sayfalar.py

Üretilen yapı (ingilizce/ klasörü her seferinde silinip yeniden kurulur):
  /ingilizce/                                   bütün sınıflar ve temalar
  /ingilizce/<N>-sinif/                         sınıfın temaları
  /ingilizce/<N>-sinif/<tema>/                  tema: kelime listesi (kategori kategori), dil bilgisi konuları, kâğıtlar
  /ingilizce/<N>-sinif/<tema>/<konu>/           dil bilgisi konu anlatımı
  /kelimeler/                                   📖 Kelime Listeleri bölümü (04.12.2026'da ayrıldı; ana sayfada kendi kartı var)
  /kelimeler/<N>-sinif/                         sınıfın temaları (her biri kelime sayısı ve 📄 PDF)
  /kelimeler/<N>-sinif/<tema>/                  temanın kelime listesi (kategori kategori) + 📄 PDF olarak kaydet / 🖨 Yazdır
  /kelimeler/pdf/<N>-sinif-<tema>.pdf           araclar/kelime_pdf.py üretir (Git'te; yazdırma düzeni = sayfanın @media print'i, sıkı 2 sütun)
Kelime sayfaları değişince SONRA: python -I araclar/kelime_pdf.py (yalnız değişen PDF'leri yeniden üretir).
Burası ÖĞRENME bölümü (konu anlatımı + kelime listesi, giriş yok). PRATİK /calisma/ ("Çalışma Kâğıtları, Kelime Alıştırmaları ve Oyunlar")
uygulamasındadır; iki bölüm birbirini tekrar etmez, düğmelerle birbirine bağlanır.
calisma/veri/ingilizce_yollar.json: uygulamanın bu sayfalara bağlanması için adresler (kod → tema, konular, gr kâğıdı → konu).
sitemap.xml de buradan yeniden yazılır (SABIT listesi + üretilen sayfalar).
"""
import datetime, html, json, os, re, shutil, sys

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VERI = os.path.join(KOK, "calisma", "veri")
CIKTI = os.path.join(KOK, "ingilizce")
KCIKTI = os.path.join(KOK, "kelimeler")   # pdf/ alt klasörü silinmez (kelime_pdf.py'nin çıktısı)
KELIME_PDF_SURUM = "2"   # kelime sayfasının yazdırma düzeni (seo_ek/ingilizce.css @media print) değişince artır → bütün kelime PDF'leri yeniden üretilir
EK = os.path.join(KOK, "araclar", "seo_ek")
SITE = "https://erayhocam.com"
SURUM = "8"  # araclar/seo_ek/ingilizce.css / .js değişince artır (ingilizce/ altındakiler her çalıştırmada kaynaktan kopyalanır, oraya yazma)
ARAMA_SURUM = "3"  # /ortak/arama.js değişince artır (ana sayfadaki ?v= de)
ARAMA_KUTUSU = '<div class="eh-arama-yer" data-arama></div>'  # 🔍 site içi arama kutusu (/ortak/arama.js doldurur; dizin /ingilizce/arama.json)
BUGUN = datetime.date.today().isoformat()

SABIT = [("/", "1.0"), ("/kelimeler/", "0.9"), ("/calisma/", "0.9"), ("/sinav/", "0.8"), ("/veli/", "0.7")]  # /sinav/odev/ giriş sayfası (noindex): haritada olmamalı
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


def sayfa(yol, baslik, aciklama, kirinti, govde, govde_sinif=""):
    """yol: '/ingilizce/...' (sonu /). kirinti: [(ad, yol|None)] — Ana sayfa dahil."""
    url = SITE + yol
    ld = {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
        {"@type": "ListItem", "position": i + 1, "name": ad, **({"item": SITE + y} if y else {})}
        for i, (ad, y) in enumerate(kirinti)]}
    nav = "".join(
        ('<span aria-hidden="true">›</span>' if i else "") + (f'<a href="{e(y)}">{e(ad)}</a>' if y and i < len(kirinti) - 1 else f"<span>{e(ad)}</span>")
        for i, (ad, y) in enumerate(kirinti))
    return f"""<!doctype html>
<html lang="tr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{e(baslik)}</title>
<meta name="description" content="{e(aciklama)}">
<meta name="theme-color" content="#f4f7fa">
<link rel="icon" href="/ortak/logo/favicon.ico" sizes="any">
<link rel="icon" href="/ortak/logo/es-64.png" type="image/png">
<link rel="apple-touch-icon" href="/ortak/logo/apple-touch-icon.png">
<link rel="stylesheet" href="/ortak/tema.css?v=2">
<link rel="stylesheet" href="/calisma/calisma.css?v=13">
<link rel="stylesheet" href="/ingilizce/ingilizce.css?v={SURUM}">
<link rel="canonical" href="{url}">
<meta property="og:type" content="article">
<meta property="og:site_name" content="Eray Hocam">
<meta property="og:locale" content="tr_TR">
<meta property="og:title" content="{e(baslik)}">
<meta property="og:description" content="{e(aciklama)}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{SITE}/ortak/logo/icon-512.png">
<meta name="twitter:card" content="summary">
<script type="application/ld+json">{json.dumps(ld, ensure_ascii=False)}</script>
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
  <span>© {datetime.date.today().year} Eray Hocam</span>
  <span><a href="/ingilizce/">Konu Anlatımları</a> · <a href="/kelimeler/">Kelime Listeleri</a> · <a href="/calisma/">Çalışma Kâğıtları, Kelime Alıştırmaları ve Oyunlar</a></span>
</footer>
<script src="/ingilizce/ingilizce.js?v={SURUM}" defer></script>
{'<script src="/ortak/arama.js?v=' + ARAMA_SURUM + '" defer></script>' + chr(10) if 'data-arama' in govde else ''}<script src="/ortak/menu.js?v=1" defer></script>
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
    return f'<a class="cl-dugme {tur}" href="{e(href)}">{metin}</a>'


def ornek(en, tr):
    return (f'<div class="gr-ornek"><button class="cl-ses" type="button" data-soyle="{e(duz(en))}" aria-label="{e(kisalt(duz(en), 80))} — dinle">🔊</button>'
            f'<div><div class="gr-en">{md(en)}</div>' + (f'<div class="gr-tr">{e(tr)}</div>' if tr else "") + "</div></div>")


def kart(ikon, baslik, icerik, etiket="h2"):
    return f'<section class="gr-kart eh-cam"><{etiket}><span>{ikon}</span>{baslik}</{etiket}>{icerik}</section>'


def konu_govde(t, G, i, k, tyol, kyollar):
    sinif, no = t["sinif"], t["no"]
    ad = baslik_harf(t["title"])
    ks = next((x for x in t.get("kagitlar", []) if k.get("ws") and x["id"] == f"gr{k['ws']}"), None)
    p = []
    p.append('<article class="gr-ders">')
    p.append('<div class="gr-ust eh-cam">'
             f'<span class="gr-kucuk">{sinif}. Sınıf · {no}. Tema: {e(ad)} · {e(G["groups"].get(k["group"], ""))}</span>'
             f'<h1>{e(k["tr"])}</h1><p class="gr-alt">{e(k["en"])}</p>'
             + (f'<p class="gr-giris">{md(k["intro"])}</p>' if k.get("intro") else "")
             + "".join(f'<img class="gr-resim" src="{e(s)}" alt="{e(k["tr"])}" loading="lazy">' for s in k.get("img", []))
             + '<div class="cl-dugmeler">'
             + (dugme(f"/calisma/#/t/{t['kod']}/ks/{ks['id']}", "📝 Bu konunun çalışma kâğıdını çöz", "petrol kucuk") if ks else "")
             + "</div></div>")
    if k.get("use"):
        p.append(kart("🎯", "Ne zaman kullanırız?", "".join(
            f'<div class="gr-kullan"><div class="gr-kbas">{md(u["tr"])}</div>' + (ornek(u["ex"][0], u["ex"][1]) if u.get("ex") else "") + "</div>"
            for u in k["use"])))
    if k.get("form"):
        p.append(kart("🧩", "Nasıl kurarız?", '<div class="gr-tablo">' + "".join(
            f'<div class="gr-satir"><div class="gr-sbas">{md(f[0])}</div><div>' + "".join(f"<div>{md(x)}</div>" for x in f[1:]) + "</div></div>"
            for f in k["form"]) + "</div>"))
    if k.get("rules"):
        p.append(kart("📏", "Kurallar", '<ol class="gr-kurallar">' + "".join(f"<li>{md(x)}</li>" for x in k["rules"]) + "</ol>"))
    if k.get("examples"):
        p.append(kart("💬", "Örnek cümleler", "".join(ornek(x[0], x[1]) for x in k["examples"])))
    if k.get("mistakes"):
        p.append(kart("⚠️", "Dikkat! Sık yapılan hatalar", "".join(
            f'<div class="gr-hata"><span class="gr-yanlis">✗ {e(m[0])}</span><span class="gr-dogru">✓ {md(m[1])}</span>'
            + (f"<small>{e(m[2])}</small>" if len(m) > 2 and m[2] else "") + "</div>" for m in k["mistakes"])))
    if k.get("tip"):
        p.append(f'<div class="gr-ipucu eh-cam">💡 {md(k["tip"])}</div>')
    if k.get("quick"):
        p.append(kart("✅", "Hızlı kontrol", "".join(
            f'<div class="gr-soru"><div class="gr-sor">{md(q["q"])}</div><div class="gr-sec">'
            + "".join(f'<button type="button" class="cl-secenek"{" data-d" if oi == q["a"] else ""}>{e(o)}</button>' for oi, o in enumerate(q["ops"]))
            + f'</div><div class="gr-neden" hidden><span></span>{md(q.get("why", ""))}</div></div>' for q in k["quick"])))
    onceki = (G["topics"][i - 1], kyollar[i - 1]) if i else None
    sonraki = (G["topics"][i + 1], kyollar[i + 1]) if i + 1 < len(G["topics"]) else None
    p.append('<div class="gr-gezin">'
             + (dugme(onceki[1], "← " + e(onceki[0]["tr"]), "ikincil") if onceki else "<span></span>")
             + (dugme(sonraki[1], e(sonraki[0]["tr"]) + " →") if sonraki else dugme(tyol, f"{no}. temaya dön"))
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
             + dugme(kelime_yol(t), "📖 Kelime listesi", "kucuk")
             + dugme(f"/calisma/#/t/{kod}/kelime", "🔤 Kelime alıştırmaları", "ikincil kucuk")
             + dugme(f"/calisma/#/t/{kod}/kagit", "📝 Çalışma kâğıtları", "petrol kucuk")
             + dugme(f"/calisma/#/t/{kod}/oyun", "🎮 Oyunlar", "ikincil kucuk")
             + "</div></div>")
    # dil bilgisi
    p.append('<section class="ig-bolum" id="dil-bilgisi"><h2>📘 Dil bilgisi konuları</h2>'
             '<p>Konuya tıkla; anlatım, örnek cümleler, sık yapılan hatalar ve hızlı kontrol soruları açılır.</p>')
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
        p.append('<section class="ig-bolum"><h2>📝 Çalışma kâğıtları</h2><p>Ekranda sürükle-bırak ile çözülür; cevaplar anında kontrol edilir. '
                 'Yazdırıp kâğıt üzerinde çalışmak için 📄 PDF bağlantısını kullan (cevap anahtarı yok).</p><div class="ig-izgara">')
        pdfler = pdf_listesi()
        for x in t["kagitlar"]:
            pdf = ""
            if f'{kod}/{x["id"]}' in pdfler:
                dosya = re.sub(r'\s+', " ", re.sub(r'[\/:*?"<>|]+', " ", f'Eray Hocam - {t["sinif"]}. Sınıf {t["title"]} - {x["baslik"]}'
                                                   + (f' - {x["ad"]}' if x.get("ad") else "")))[:150].strip() + ".pdf"
                pdf = (f'<a class="ig-ks-pdf" href="/calisma/pdf/{kod}/{e(x["id"])}.pdf?v=6" download="{e(dosya)}" '
                       f'aria-label="{e(x.get("ad") or x["baslik"])} — PDF indir">📄 PDF</a>')
            p.append(f'<div class="ig-konu ig-ks eh-cam"><a class="ig-ks-ana" href="/calisma/#/t/{kod}/ks/{e(x["id"])}"><span style="font-size:22px">📝</span>'
                     + (f'<span><small class="ig-etiket">{e(x.get("etiket") or x["baslik"])}</small><strong>{e(x["ad"])}</strong>'
                        + (f'<small>{e(x["aciklama"])}</small>' if x.get("aciklama") else "")
                        if x.get("ad") else
                        f'<span><strong>{e(x["baslik"])}</strong>' + (f'<small>{e(x["alt"])}</small>' if x.get("alt") else ""))
                     + "</span></a>" + pdf + "</div>")
        p.append("</div></section>")
    p.append('<div class="gr-gezin">'
             + (dugme(onceki[1], f"← {onceki[0]['no']}. tema: {e(baslik_harf(onceki[0]['title']))}", "ikincil") if onceki else "<span></span>")
             + (dugme(sonraki[1], f"{sonraki[0]['no']}. tema: {e(baslik_harf(sonraki[0]['title']))} →") if sonraki else dugme(f"/ingilizce/{sinif}-sinif/", f"{sinif}. sınıf temaları"))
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


def pdf_bag(t, metin="📄 PDF"):
    """Kelime listesinin hazır PDF'ine indirme bağlantısı (?v= içerik özeti: liste değişince yeni dosya)."""
    ad = f'Eray Hocam - {t["sinif"]}. Sınıf {baslik_harf(t["title"])} Kelimeleri.pdf'
    return (f'<a class="ig-ks-pdf" href="/kelimeler/pdf/{kelime_pdf_ad(t)}.pdf?v={t["_kozet"]}" download="{e(ad)}" '
            f'aria-label="{e(baslik_harf(t["title"]))} kelimeleri — PDF indir">{metin}</a>')


def kelime_govde(t, K, onceki, sonraki, konu_yol):
    kod, sinif, no = t["kod"], t["sinif"], t["no"]
    ad = baslik_harf(t["title"])
    kelime_say = sum(len(c["words"]) for c in K)
    pdf_ad = f'Eray Hocam - {sinif}. Sınıf {ad} Kelimeleri.pdf'
    p = []
    p.append('<div class="ig-bas eh-cam kl-bas">'
             f'<span class="gr-kucuk">{sinif}. Sınıf İngilizce · {no}. Tema</span>'
             '<span class="kl-rozet">erayhocam.com</span>'
             f'<h1>{e(ad)} Kelimeleri <small>({e(t["titleTr"])})</small></h1>'
             f'<p class="kl-ozet">{kelime_say} kelime ve kalıp, Türkçe anlamlarıyla; konularına göre {len(K)} grup. 🔊 düğmesine basarak okunuşunu dinleyebilirsin.</p>'
             '<div class="cl-dugmeler">'
             f'<a class="cl-dugme petrol kucuk" href="/kelimeler/pdf/{kelime_pdf_ad(t)}.pdf?v={t["_kozet"]}" download="{e(pdf_ad)}">📄 PDF olarak kaydet</a>'
             '<button class="cl-dugme ikincil kucuk" type="button" data-yazdir>🖨 Yazdır</button>'
             + dugme(f"/calisma/#/t/{kod}/kelime", "🔤 Kelime alıştırmaları", "ikincil kucuk")
             + dugme(konu_yol, "📘 Konu anlatımı", "ikincil kucuk")
             + '</div><nav class="kl-gez" aria-label="Kelime grupları">'
             + "".join(f'<a href="#kelime-{ci}">{e(c.get("icon", ""))} {e(c["cat"])}</a>' for ci, c in enumerate(K))
             + "</nav></div>")
    p.append('<div class="kl-liste">')
    for ci, c in enumerate(K):
        p.append(f'<section class="ig-kat eh-cam" id="kelime-{ci}"><h2><span class="kl-ikon">{e(c.get("icon", ""))}</span> {e(c["cat"])} <small>{e(c["tr"])} · {len(c["words"])}</small>'
                 f'<a href="/calisma/#/t/{kod}/k/{ci}">Alıştırma yap →</a></h2><table class="ig-kelimeler"><tbody>'
                 + "".join(f'<tr><td><button class="ig-ses" type="button" data-soyle="{e(w[0])}" aria-label="{e(w[0])} — dinle">🔊</button>{e(w[0])}</td><td>{e(w[1])}</td></tr>'
                           for w in c["words"])
                 + "</tbody></table></section>")
    p.append("</div>")
    p.append('<div class="gr-gezin">'
             + (dugme(onceki[1], f"← {onceki[0]['no']}. tema: {e(baslik_harf(onceki[0]['title']))}", "ikincil") if onceki else "<span></span>")
             + (dugme(sonraki[1], f"{sonraki[0]['no']}. tema: {e(baslik_harf(sonraki[0]['title']))} →") if sonraki else dugme(f"/kelimeler/{sinif}-sinif/", f"{sinif}. sınıf kelime listeleri"))
             + "</div>")
    return "\n".join(p)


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
    for f in ("ingilizce.css", "ingilizce.js"):
        shutil.copy(os.path.join(EK, f), os.path.join(CIKTI, f))
    # 📖 Kelime Listeleri: sayfalar her seferinde yeniden kurulur, pdf/ (kelime_pdf.py çıktısı) korunur
    os.makedirs(KCIKTI, exist_ok=True)
    for d in os.listdir(KCIKTI):
        if d != "pdf":
            yol_ = os.path.join(KCIKTI, d)
            shutil.rmtree(yol_) if os.path.isdir(yol_) else os.remove(yol_)

    tyol = {t["kod"]: f"/ingilizce/{t['sinif']}-sinif/{slug(t['title'])}/" for t in temalar}
    assert len(set(tyol.values())) == len(tyol), "tema adresi çakışıyor"
    adresler = []
    siniflar = sorted({t["sinif"] for t in temalar})
    say = {"tema": 0, "konu": 0, "kelime": 0}
    yollar = {}
    # 🔍 arama dizini (küçük olsun diye diziler): T temalar [ad, Türkçe ad, sınıf, adres, kelime listesi adresi] · K konular [Türkçe, İngilizce, tema sırası, adres eki]
    #    W kelimeler [İngilizce, Türkçe, tema sırası, kategori sırası]
    #    C çalışma kâğıtları [ad, etiket, tema sırası, tema kodu, kâğıt kimliği] → /calisma/#/t/<kod>/ks/<kimlik>
    #    S deneme sınavları [başlık, temalar, sınıf, adres] (sinav-hazirlik/veri.js; 05.12.2026)  → /ingilizce/arama.json, /ortak/arama.js okur
    arama = {"T": [], "K": [], "W": [], "C": [], "S": []}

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
        ad = baslik_harf(t["title"])
        # konu adresleri (tema içinde benzersiz)
        kyollar, kullanilan = [], set()
        for k in G["topics"]:
            s = slug(k["tr"]) or "konu"  # "en" alanı örnek cümle; adres Türkçe konu adından (ör. simdiki-zaman-present-continuous)
            s0, n = s, 2
            while s in kullanilan:
                s, n = f"{s0}-{n}", n + 1
            kullanilan.add(s)
            kyollar.append(tyol[kod] + s + "/")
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
            ky, f"{sinif}. Sınıf İngilizce {t['no']}. Tema {ad} Kelimeleri (PDF) — Eray Hocam",
            kisalt(f"{sinif}. sınıf İngilizce {t['no']}. tema {ad} ({t['titleTr']}) kelime listesi: {kelime_say} kelime ve kalıp, "
                   f"Türkçe anlamları ve okunuşlarıyla. PDF olarak kaydet ya da yazdır."),
            [("Ana sayfa", "/"), ("Kelime Listeleri", "/kelimeler/"), (f"{sinif}. Sınıf", f"/kelimeler/{sinif}-sinif/"), (f"{t['no']}. Tema: {ad}", ky)],
            kelime_govde(t, K, konceki, ksonraki, tyol[kod]), "kl-sayfa"))
        adresler.append((ky, "0.7")); say["kelime"] += 1
        t["_ksay"] = kelime_say
        for i, k in enumerate(G["topics"]):
            yaz(kyollar[i], sayfa(
                kyollar[i], f"{k['tr']}{f' ({ad})' if konu_sayisi[(sinif, k['tr'])] > 1 else ''} — {sinif}. Sınıf İngilizce Konu Anlatımı | Eray Hocam",
                kisalt(k.get("intro") or f"{sinif}. sınıf İngilizce {k['tr']} konu anlatımı, örnek cümleler ve alıştırmalar."),
                kir + [(k["tr"], kyollar[i])], konu_govde(t, G, i, k, tyol[kod], kyollar)))
            adresler.append((kyollar[i], "0.6")); say["konu"] += 1

    # sınıf sayfaları
    denemeler = deneme_listesi()
    for s in siniflar:
        ts = [t for t in temalar if t["sinif"] == s]
        ds = sorted((x for x in denemeler if x["sinif"] == s), key=lambda x: (-x["yazili"], x["kisa"].startswith("Seçmeli")))   # en yeni yazılı üstte; önce İngilizce, sonra Seçmeli
        govde = (f'<div class="ig-bas eh-cam"><h1>{s}. Sınıf İngilizce</h1>'
                 f'<p>{s}. sınıf İngilizce temalarının dil bilgisi konu anlatımları. Bir tema seç.</p>' + ARAMA_KUTUSU
                 + '<div class="cl-dugmeler">' + dugme(f"/kelimeler/{s}-sinif/", "📖 Bu sınıfın kelime listeleri", "kucuk")
                 + dugme(f"/calisma/#/s/{s}", "✏️ Bu sınıfın alıştırmaları", "ikincil kucuk") + "</div></div>"
                 + '<div class="cl-izgara ig-iki">'
                 + "".join(f'<a class="cl-kart eh-cam ig-renkli" style="{renk(t["color"], 0.2)}" href="{e(tyol[t["kod"]])}">'
                           f'<span class="gr-kucuk">{t["no"]}. Tema</span><h2>{e(baslik_harf(t["title"]))}</h2>'
                           f'<p>{e(t["titleTr"])} · {t["kelime"]} kelime · {len(t.get("gramer", []))} dil bilgisi konusu</p></a>' for t in ts)
                 + "</div>"
                 + (f'<section class="ig-bolum" id="denemeler"><h2>✏️ {s}. sınıf yazılı deneme sınavları</h2>'
                    '<p>Ortak yazılıya hazırlık için deneme sınavları: ekranda incele, yazdır ya da cevap anahtarıyla kontrol et. '
                    '1. Dönem 2. Ortak Yazılı için her senaryoya bir sınav var: okulunun senaryosu belli olunca yalnız onu çöz.</p><div class="ig-izgara">'
                    + "".join(f'<a class="ig-konu eh-cam" href="{e(x["adres"])}"><span style="font-size:22px">✏️</span>'
                              f'<span><strong>{e(x["kisa"])}</strong><small>{e(x["donem"])}'
                              + (f' · {e(x["temalar"])}' if x["temalar"] else "") + '</small></span></a>' for x in ds)
                    + '</div></section>' if ds else ""))
        yaz(f"/ingilizce/{s}-sinif/", sayfa(
            f"/ingilizce/{s}-sinif/", f"{s}. Sınıf İngilizce Konu Anlatımları — Eray Hocam",
            kisalt(f"{s}. sınıf İngilizce: " + ", ".join(baslik_harf(t["title"]) for t in ts) + " temalarının dil bilgisi konu anlatımları ve kelime listeleri."),
            [("Ana sayfa", "/"), ("İngilizce", "/ingilizce/"), (f"{s}. Sınıf", f"/ingilizce/{s}-sinif/")], govde))
        adresler.append((f"/ingilizce/{s}-sinif/", "0.8"))

    # 📖 Kelime Listeleri: sınıf sayfaları
    for s in siniflar:
        ts = [t for t in temalar if t["sinif"] == s]
        govde = (f'<div class="ig-bas eh-cam"><h1>{s}. Sınıf İngilizce Kelime Listeleri</h1>'
                 f'<p>{s}. sınıf İngilizce temalarının kelimeleri, Türkçe anlamları ve okunuşlarıyla. Bir tema seç; '
                 'her listeyi 📄 PDF olarak kaydedip yazdırabilirsin.</p>' + ARAMA_KUTUSU
                 + '<div class="cl-dugmeler">' + dugme(f"/ingilizce/{s}-sinif/", "📘 Bu sınıfın konu anlatımları", "ikincil kucuk")
                 + dugme(f"/calisma/#/s/{s}", "✏️ Bu sınıfın alıştırmaları", "ikincil kucuk") + "</div></div>"
                 + '<div class="ig-izgara kl-temalar">'
                 + "".join(f'<div class="ig-konu ig-ks eh-cam kl-tema" style="{renk(t["color"], 0.2)}"><a class="ig-ks-ana" href="{e(kelime_yol(t))}">'
                           f'<span class="gr-no" style="--renk:{e(t["color"])}">{t["no"]}</span>'
                           f'<span><strong>{e(baslik_harf(t["title"]))}</strong><small>{e(t["titleTr"])} · {t["_ksay"]} kelime</small></span></a>'
                           + pdf_bag(t) + "</div>" for t in ts)
                 + "</div>")
        yaz(f"/kelimeler/{s}-sinif/", sayfa(
            f"/kelimeler/{s}-sinif/", f"{s}. Sınıf İngilizce Kelime Listeleri (PDF) — Eray Hocam",
            kisalt(f"{s}. sınıf İngilizce kelime listeleri: " + ", ".join(baslik_harf(t["title"]) for t in ts) + " temalarının kelimeleri Türkçe anlamlarıyla, PDF olarak."),
            [("Ana sayfa", "/"), ("Kelime Listeleri", "/kelimeler/"), (f"{s}. Sınıf", f"/kelimeler/{s}-sinif/")], govde))
        adresler.append((f"/kelimeler/{s}-sinif/", "0.8"))
    # 📖 Kelime Listeleri: genel sayfa
    govde = ('<div class="ig-bas eh-cam"><h1>İngilizce Kelime Listeleri</h1>'
             '<p>5, 6, 7 ve 8. sınıf İngilizce temalarının kelime listeleri: Türkçe anlamları ve okunuşlarıyla, konularına göre gruplanmış. '
             'Her listeyi 📄 PDF olarak kaydedip yazdırabilirsin. Sınıfını seç. Kelimeleri pekiştirmek için '
             '<a href="/calisma/">Kelime Alıştırmaları</a> bölümüne geç.</p>' + ARAMA_KUTUSU + '</div>'
             '<div class="cl-izgara ig-dort">'
             + "".join(f'<a class="cl-kart cl-sinif eh-cam ig-renkli" style="{renk(SINIF_RENK.get(s, "#3d8aa6"), 0.24)}" href="/kelimeler/{s}-sinif/">'
                       f'<span class="rakam">{s}</span><h2>{s}. Sınıf</h2>'
                       f'<small>{sum(1 for t in temalar if t["sinif"] == s)} tema · {sum(t["_ksay"] for t in temalar if t["sinif"] == s)} kelime</small></a>'
                       for s in siniflar)
             + "</div>")
    yaz("/kelimeler/", sayfa("/kelimeler/", "5–8. Sınıf İngilizce Kelime Listeleri (PDF) — Eray Hocam",
                             "5, 6, 7 ve 8. sınıf İngilizce temalarına göre kelime listeleri: Türkçe anlamları ve okunuşlarıyla, PDF olarak kaydedilebilir.",
                             [("Ana sayfa", "/"), ("Kelime Listeleri", "/kelimeler/")], govde))

    # genel sayfa
    govde = ('<div class="ig-bas eh-cam"><h1>İngilizce Konu Anlatımları</h1>'
             '<p>5, 6, 7 ve 8. sınıf İngilizce temalarının dil bilgisi konu anlatımları. Sınıfını seç. '
             'Kelimeler için <a href="/kelimeler/">Kelime Listeleri</a> bölümüne bak; öğrendiklerini pekiştirmek için <a href="/calisma/">Çalışma Kâğıtları, Kelime Alıştırmaları ve Oyunlar</a> bölümüne geç.</p>' + ARAMA_KUTUSU + '</div>'
             '<div class="cl-izgara ig-dort">'
             + "".join(f'<a class="cl-kart cl-sinif eh-cam ig-renkli" style="{renk(SINIF_RENK.get(s, "#3d8aa6"), 0.24)}" href="/ingilizce/{s}-sinif/">'
                       f'<span class="rakam">{s}</span><h2>{s}. Sınıf</h2>'
                       f'<small>{sum(1 for t in temalar if t["sinif"] == s)} tema · {sum(len(t.get("gramer", [])) for t in temalar if t["sinif"] == s)} dil bilgisi konusu</small></a>'
                       for s in siniflar)
             + "</div>")
    yaz("/ingilizce/", sayfa("/ingilizce/", "5–8. Sınıf İngilizce Konu Anlatımları — Eray Hocam",
                             "5, 6, 7 ve 8. sınıf İngilizce temalarına göre kelime listeleri, dil bilgisi konu anlatımları, çalışma kâğıtları ve oyunlar.",
                             [("Ana sayfa", "/"), ("İngilizce", "/ingilizce/")], govde))
    adresler.insert(0, ("/ingilizce/", "0.9"))

    # uygulamanın (/calisma/) bu sayfalara bağlanması için adres listesi
    with open(os.path.join(VERI, "ingilizce_yollar.json"), "w", encoding="utf-8", newline="\n") as f:
        json.dump(yollar, f, ensure_ascii=False, separators=(",", ":"))

    # 🔗 Sınava Hazırlık denemelerinin kendi sayfaları (/sinav/<kod>/; sinav-hazirlik/_araclar/sinav_sayfalari.js üretir)
    if os.path.isdir(SINAV_KOK):
        for d in sorted(os.listdir(SINAV_KOK)):
            if sinav_sayfasi_var(d):
                adresler.append((f"/sinav/{d}/", "0.7"))
    # 🔍 aramaya deneme sınavları (yalnız sayfası üretilmiş olanlar)
    for x in denemeler:
        arama["S"].append([x["ad"], x["temalar"], x["sinif"], x["adres"]])
    # 🔍 arama dizini (denemeler eklendikten sonra yazılır)
    with open(os.path.join(CIKTI, "arama.json"), "w", encoding="utf-8", newline="\n") as f:
        json.dump(arama, f, ensure_ascii=False, separators=(",", ":"))
    # site haritası
    satirlar = [f"  <url><loc>{SITE}{y}</loc><lastmod>{BUGUN}</lastmod><priority>{p}</priority></url>" for y, p in SABIT + adresler]
    with open(os.path.join(KOK, "sitemap.xml"), "w", encoding="utf-8", newline="\n") as f:
        f.write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + "\n".join(satirlar) + "\n</urlset>\n")
    print(f"tema {say['tema']}, konu {say['konu']}, kelime listesi {say['kelime']}, sınıf {len(siniflar)}; site haritasında {len(SABIT) + len(adresler)} adres")


if __name__ == "__main__":
    main()
