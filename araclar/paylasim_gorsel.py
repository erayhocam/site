"""🖼 Temaya özel paylaşım görselleri (öneri Y14, 20.12.2026).

WhatsApp / sosyal medya önizlemesi için her tema 1200×630 JPG: ortak/paylasim/<kod>.jpg (300 KB altı).
seo_sayfalar.py temanın konu, özet ve kelime sayfalarında og:image olarak kullanır (dosya yoksa genel /ortak/paylasim.jpg).
Tema adı / rengi değişince yeniden çalıştır:  python -I araclar/paylasim_gorsel.py
Yazı tipi Windows'un Segoe UI'si (Türkçe harfler tam); görseller depoya girer, sunucuda üretilmez.
"""
import json, os
from PIL import Image, ImageDraw, ImageFont, ImageFilter

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CIKTI = os.path.join(KOK, "ortak", "paylasim")
FONT = r"C:\Windows\Fonts\segoeuib.ttf"
FONT_N = r"C:\Windows\Fonts\segoeui.ttf"
LACIVERT, PETROL, BRONZ = (28, 53, 99), (61, 138, 166), (211, 154, 85)
SINIF_RENK = {5: "#d39a55", 6: "#3d8aa6", 7: "#5a63b0", 8: "#1c3563"}
W, H = 1200, 630


def rgb(h):
    h = h.lstrip("#"); return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def font(boy, kalin=True):
    return ImageFont.truetype(FONT if kalin else FONT_N, boy)


def sigdir(d, metin, genislik, boy, en_az=40):
    while boy > en_az and d.textlength(metin, font=font(boy)) > genislik: boy -= 2
    return font(boy)


def hap(d, xy, metin, f, zemin, yazi, pad=(26, 12), cizgi=None):
    x, y = xy
    g = d.textlength(metin, font=f); b = f.getbbox("Ağ")
    h = b[3] - b[1] + pad[1] * 2
    d.rounded_rectangle((x, y, x + g + pad[0] * 2, y + h), radius=h // 2, fill=zemin, outline=cizgi, width=2 if cizgi else 0)
    d.text((x + pad[0], y + pad[1] - b[1]), metin, font=f, fill=yazi)
    return x + g + pad[0] * 2


def ciz(t):
    renk = rgb(t["color"]); sr = rgb(SINIF_RENK[t["sinif"]])
    im = Image.new("RGB", (W, H), (244, 247, 250))
    # yumuşak renk lekeleri (sağ üst tema rengi, sol alt sınıf rengi)
    leke = Image.new("RGB", (W, H), (244, 247, 250)); ld = ImageDraw.Draw(leke)
    ld.ellipse((760, -260, 1460, 380), fill=tuple(int(c * .35 + 244 * .65) for c in renk))
    ld.ellipse((-300, 380, 420, 900), fill=tuple(int(c * .25 + 244 * .75) for c in sr))
    im = Image.blend(im, leke.filter(ImageFilter.GaussianBlur(120)), 1)
    d = ImageDraw.Draw(im)
    for x in range(W):   # üst şerit: lacivert → petrol → bronz (genel görselle aynı)
        k = x / W
        c = tuple(int(a + (b - a) * (k * 2)) for a, b in zip(LACIVERT, PETROL)) if k < .5 else tuple(int(a + (b - a) * ((k - .5) * 2)) for a, b in zip(PETROL, BRONZ))
        d.line((x, 0, x, 7), fill=c)
    # sol üst: logo + Eray Hocam
    logo = Image.open(os.path.join(KOK, "ortak", "logo", "es-256.png")).convert("RGBA").resize((92, 92), Image.LANCZOS)
    im.paste(logo, (70, 52), logo)
    d.text((178, 62), "Eray Hocam", font=font(44), fill=LACIVERT)
    d.text((180, 116), "5–8. sınıf İngilizce", font=font(24, False), fill=(91, 104, 120))
    # sınıf + tema hapı
    x = hap(d, (70, 214), f"{t['sinif']}. Sınıf", font(30), sr, (255, 255, 255))
    hap(d, (x + 14, 214), f"Tema {t['no']}", font(30), (255, 255, 255), renk, cizgi=renk)
    # tema adı (İngilizce, büyük) ve Türkçesi
    ad = t["title"].upper()
    f = sigdir(d, ad, W - 140, 96)
    d.text((66, 290), ad, font=f, fill=LACIVERT)
    by = 290 + f.getbbox(ad)[3] + 26
    d.rounded_rectangle((70, by, 70 + 110, by + 8), radius=4, fill=renk)
    d.text((70, by + 26), t["titleTr"], font=sigdir(d, t["titleTr"], W - 140, 44), fill=(55, 70, 95))
    # alt: içerik hapları + adres
    x = 70
    for m in ("Konu anlatımı", "Kelimeler", "Çalışma kâğıtları"):
        x = hap(d, (x, 536), m, font(24, False), (255, 255, 255), LACIVERT, pad=(20, 10), cizgi=(215, 224, 235)) + 12
    hap(d, (W - 70 - d.textlength("erayhocam.com", font=font(26)) - 52, 532), "erayhocam.com", font(26), LACIVERT, (255, 255, 255))
    return im


def main():
    T = json.load(open(os.path.join(KOK, "calisma", "veri", "temalar.json"), encoding="utf-8"))
    os.makedirs(CIKTI, exist_ok=True)
    en = 0
    for t in T:
        p = os.path.join(CIKTI, t["kod"] + ".jpg")
        ciz(t).save(p, "JPEG", quality=84, optimize=True, progressive=True)
        en = max(en, os.path.getsize(p))
    print(f"{len(T)} görsel: ortak/paylasim/ · en büyüğü {en // 1024} KB")
    assert en < 300 * 1024


if __name__ == "__main__":
    main()
