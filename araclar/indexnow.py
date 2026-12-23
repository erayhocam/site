"""IndexNow: değişen sayfaları Bing ve Yandex'e bildirir (19.12.2026). Google IndexNow kullanmaz; onun için site haritası yeter.

  python -I araclar/indexnow.py            son commit'te değişen sayfalar (yayından SONRA çalıştır)
  python -I araclar/indexnow.py HEAD~3     o commit'ten bu yana değişenler
  python -I araclar/indexnow.py --hepsi    site haritasındaki bütün adresler (ilk kez ya da toplu değişiklikte)
  ... --dene                               göndermeden yalnız listele

Anahtar: kökteki <32 hex>.txt (içinde yalnız anahtar). Değiştirilirse eski dosyayı da sil.
Yalnız site haritasındaki adresler gönderilir (giriş isteyen ve noindex sayfalar haritada yok)."""
import glob, json, os, re, subprocess, sys, urllib.request

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = "https://erayhocam.com"
anahtarlar = [os.path.basename(f)[:-4] for f in glob.glob(os.path.join(KOK, "*.txt"))
              if re.fullmatch(r"[0-9a-f]{32}\.txt", os.path.basename(f))]
assert len(anahtarlar) == 1, f"kökte tek anahtar dosyası olmalı: {anahtarlar}"
ANAHTAR = anahtarlar[0]

harita = re.findall(r"<loc>([^<]+)</loc>", open(os.path.join(KOK, "sitemap.xml"), encoding="utf-8").read())
args = [a for a in sys.argv[1:] if not a.startswith("--")]
# Yalnız verilen adresler (20.12.2026): stil sürümü değişince binlerce sayfa "değişmiş" görünür; içeriği değişenleri elle ver.
if args and all(a.startswith("https://") for a in args):
    adresler = [u for u in args if u in harita]
elif "--hepsi" in sys.argv:
    adresler = harita
else:
    taban = args[0] if args else "HEAD~1"
    dosyalar = subprocess.run(["git", "-C", KOK, "diff", "--name-only", taban, "HEAD"],
                              capture_output=True, text=True, encoding="utf-8", check=True).stdout.split()
    degisen = {SITE + "/" + (f[:-len("index.html")] if f.endswith("index.html") else f) for f in dosyalar}
    adresler = [u for u in harita if u in degisen]
    # sözlük kelimeleri haritada yok (site_haritasi.py), Bing/Yandex'e yine bildirilir
    adresler += sorted(u for u in degisen if u.startswith(SITE + "/sozluk/") and u.endswith("/") and u not in harita
                       and os.path.isfile(os.path.join(KOK, u[len(SITE) + 1:], "index.html")))
print(f"{len(adresler)} adres", *adresler[:5], "…" if len(adresler) > 5 else "", sep="\n  ")
if not adresler or "--dene" in sys.argv:
    sys.exit(0)
for i in range(0, len(adresler), 10000):
    govde = json.dumps({"host": "erayhocam.com", "key": ANAHTAR, "keyLocation": f"{SITE}/{ANAHTAR}.txt",
                        "urlList": adresler[i:i + 10000]}).encode()
    istek = urllib.request.Request("https://api.indexnow.org/indexnow", data=govde, method="POST",
                                   headers={"Content-Type": "application/json; charset=utf-8"})
    try:
        with urllib.request.urlopen(istek, timeout=30) as y:
            print("IndexNow:", y.status, "(200/202 = alındı)")
    except urllib.error.HTTPError as h:
        print("IndexNow HATA:", h.code, h.read()[:300])   # 403: anahtar dosyası okunamadı, 422: adres bu siteye ait değil
        sys.exit(1)
