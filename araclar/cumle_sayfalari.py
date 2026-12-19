"""✍️ "… ile ilgili cümleler" sayfaları (PİLOT, 19.12.2026: 8 başlık). Sayfa: /ingilizce/dil-bilgisi/<yol>/
Veri: araclar/cumle_sayfalari.json (her başlığa 10 cümle: 4 + 3 + 3, Türkçeli). "kavram" = Dil Bilgisi Dizini'ndeki başlığın kimliği.
Neden: Search Console'da "will ile ilgili cümleler", "did ile ilgili cümleler" gibi aramalarda 40-80. sıradayız.
Kural: cümlelerdeki her kelime, sayfanın "sinif" alanına kadar olan ders kitaplarında geçmeli (araclar/cumle_kelime_denetle.py). Cümleler konu sayfalarındaki örneklerden farklı tutulur (kopya sayfa sayılmasın).

seo_sayfalar.py main() dizin sayfasından sonra yaz()'ı çağırır; dizindeki başlık kartında "✍️ 10 örnek cümle" bağlantısı var. YAYINDA 19.12.2026.
Önizleme: python -I -X utf8 araclar/cumle_sayfalari.py   → ingilizce/dil-bilgisi/<yol>/index.html yazar.
Yayına alınırken: seo_sayfalar.py main() yaz()'ı çağırmalı (dizin sayfası üretildikten SONRA: konu bağlantıları oradan alınır),
dizindeki başlık kartına "✍️ 10 örnek cümle" bağlantısı ve site haritası eklenmeli."""
import json, os, re, sys

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIZIN = "/ingilizce/dil-bilgisi/"


def dizin_konulari(kimlik):
    """Dizin sayfasındaki başlık kartından konu bağlantıları (db-konular bloğu)."""
    t = open(os.path.join(KOK, "ingilizce", "dil-bilgisi", "index.html"), encoding="utf-8").read()
    i = t.find(f'id="{kimlik}"')
    assert i >= 0, f"dizinde yok: {kimlik}"
    m = re.search(r'<div class="db-konular">.*?</a></div>', t[i:], re.S)
    return m.group(0) if m else ""


def govde(k, S):
    e = S.e
    adet = sum(len(g) for _, g in k["gruplar"])
    p = [f'<div class="ig-bas eh-cam"><span class="gr-kucuk">Dil Bilgisi Dizini · <span lang="en">{e(k["en"])}</span></span>'
         f'<h1>{e(k["baslik"])}: {adet} Örnek Cümle</h1>'
         f'<p>Olumlu, olumsuz ve soru cümleleri Türkçeleriyle. 🔊 düğmesiyle okunuşunu dinleyebilirsin. '
         f'Cümlelerdeki kelimelerin hepsi {k["sinif"]}. sınıfa kadarki İngilizce ders kitaplarında geçer.</p></div>',
         S.kart("📏", "Kural", f'<p>{e(k["kural"])}</p>')]
    ikon = ["✅", "🚫", "❓"]
    for i, (ad, cumleler) in enumerate(k["gruplar"]):
        p.append(S.kart(ikon[i] if i < 3 else "•", e(ad), "".join(S.ornek(en, tr) for en, tr in cumleler)))
    p.append(S.kart("📘", "Konuyu öğrenmek için",
        "<p>Bu konunun anlatıldığı sınıf ve tema sayfaları:</p>" + dizin_konulari(k["kavram"])
        + f'<p><a href="{DIZIN}#{k["kavram"]}">📚 Dil Bilgisi Dizini’nde bu başlık</a> · <a href="{DIZIN}">Bütün başlıklar</a></p>'))
    return "\n".join(p)


def yaz(S):
    C = json.load(open(os.path.join(KOK, "araclar", "cumle_sayfalari.json"), encoding="utf-8"))
    yollar = []
    for k in C:
        y = f'{DIZIN}{k["yol"]}/'
        adet = sum(len(g) for _, g in k["gruplar"])
        baslik = f'{k["baslik"]}: {adet} Örnek Cümle (Türkçeli) | Eray Hocam'
        aciklama = S.kisalt(f'{k["baslik"]}: olumlu, olumsuz ve soru cümlelerinden {adet} örnek, Türkçe anlamları ve sesli okunuşlarıyla. '
                            f'Kural özeti ve konu anlatımı bağlantıları.')
        kirinti = [("Ana sayfa", "/"), ("Konu Anlatımları", "/ingilizce/"), ("Dil Bilgisi Dizini", DIZIN), (k["baslik"], None)]
        d = os.path.join(KOK, y.strip("/").replace("/", os.sep))
        os.makedirs(d, exist_ok=True)
        open(os.path.join(d, "index.html"), "w", encoding="utf-8", newline="\n").write(S.sayfa(y, baslik, aciklama, kirinti, govde(k, S)))
        yollar.append(y)
    return yollar


if __name__ == "__main__":
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    import seo_sayfalar as S
    for y in yaz(S):
        print("yazıldı:", y)
