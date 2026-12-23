"""sitemap.xml: gerçek güncelleme tarihleriyle (23.12.2026).

  python -I araclar/site_haritasi.py     haritadaki sayfaların tarihini yeniler (index.html gibi elle yazılan sayfa değişince, commit'ten önce)

seo_sayfalar.py haritayı bu modülle yazar. <lastmod> yalnız sayfanın İÇERİĞİ (başlık, açıklama, <main> metni ve bağlantıları) değişince ilerler;
stil/betik sürümü (?v=) değişikliği sayılmaz. Önceden her üretimde bütün sayfalar "bugün" yazılıyordu, Google böyle tarihlere güvenmez.
Son içerik özeti ve tarihi: araclar/site_haritasi.json (Git'te). Kaydı olmayan sayfanın tarihi Git geçmişinden bulunur.
Kelime sayfaları (/sozluk/<kelime>/) haritada YOK: 3884 kısa sayfa, Google'ın önemli sayfaları taramasını geciktirebiliyor. Sayfalar açık, /sozluk/ hepsine bağlanır."""
import datetime, hashlib, html, json, os, re, subprocess

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = "https://erayhocam.com"
KAYIT = os.path.join(KOK, "araclar", "site_haritasi.json")
HARITA = os.path.join(KOK, "sitemap.xml")
DEPOLAR = [("/sinav/", r"D:\Projelerim\sinav-hazirlik"), ("/veli/", r"D:\Projelerim\veli-bilgilendirme-portal")]


def dosya(yol):
    for onek, kok in DEPOLAR:
        if yol.startswith(onek):
            return kok, yol[len(onek):] + "index.html"
    return KOK, yol.lstrip("/") + "index.html"


def ozet(h):
    h = re.sub(r"<!--.*?-->|<(script|style|svg)\b.*?</\1>", " ", h, flags=re.S)
    bas = re.findall(r'<title>.*?</title>|<meta name="description"[^>]*>', h, flags=re.S)
    m = re.search(r"<main\b.*</main>", h, flags=re.S)
    g = m.group(0) if m else h
    bag = [re.sub(r"\?v=[^#]*", "", x) for x in re.findall(r'<a\b[^>]*?href="([^"]*)"', g)]
    metin = re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", g))).strip()
    return hashlib.sha1("\n".join(bas + bag + [metin]).encode("utf-8")).hexdigest()[:16]


def _git(kok, *a):
    return subprocess.run(["git", "-C", kok, *a], capture_output=True, encoding="utf-8", errors="replace").stdout


def _gecmis_tarihi(kok, d, simdi):
    """Şimdiki içeriğin ilk göründüğü commit'in günü; içerik henüz commit'lenmediyse None."""
    tarih = None
    for satir in _git(kok, "log", "--format=%H %cs", "--", d).splitlines():
        c, gun = satir.split()
        if ozet(_git(kok, "show", f"{c}:{d}")) != simdi:
            break
        tarih = gun
    return tarih


def yaz(adresler, video_ek):
    """adresler: [(yol, öncelik)], video_ek: {yol: '<video:video>…'}"""
    eski = json.load(open(KAYIT, encoding="utf-8")) if os.path.isfile(KAYIT) else {}
    bugun, yeni, satirlar = datetime.date.today().isoformat(), {}, []
    for y, p in adresler:
        if y.startswith("/sozluk/") and y != "/sozluk/":
            continue
        kok, d = dosya(y)
        with open(os.path.join(kok, d), encoding="utf-8") as f:
            o = ozet(f.read())
        if y in eski:
            tarih = eski[y][1] if eski[y][0] == o else bugun
        else:
            tarih = _gecmis_tarihi(kok, d, o) or bugun
        yeni[y] = [o, tarih]
        satirlar.append(f"  <url><loc>{SITE}{y}</loc><lastmod>{tarih}</lastmod><priority>{p}</priority>{video_ek.get(y, '')}</url>")
    with open(HARITA, "w", encoding="utf-8", newline="\n") as f:
        f.write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:video="http://www.google.com/schemas/sitemap-video/1.1">\n' + "\n".join(satirlar) + "\n</urlset>\n")
    with open(KAYIT, "w", encoding="utf-8", newline="\n") as f:
        f.write("{\n" + ",\n".join(f"{json.dumps(y)}: {json.dumps(v)}" for y, v in sorted(yeni.items())) + "\n}\n")
    return len(satirlar), sum(v[1] == bugun for v in yeni.values())


if __name__ == "__main__":
    harita = open(HARITA, encoding="utf-8").read()
    l = re.findall(r"<url><loc>" + re.escape(SITE) + r"([^<]+)</loc><lastmod>[^<]*</lastmod><priority>([^<]+)</priority>(.*?)</url>", harita, flags=re.S)
    assert len(l) == harita.count("<url>"), "sitemap.xml beklenen biçimde değil"
    print("%d adres, %d tanesi bugün değişmiş" % yaz([(y, p) for y, p, _ in l], {y: v for y, _, v in l if v}))
