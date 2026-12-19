"""📖 Ders kitabındaki yönergeler ve cümleler, tema tema (PİLOT, 19.12.2026: yalnız 5. sınıf School Life).
Sayfa: /ingilizce/<sınıf>-sinif/<tema>/kitap/  Veri: araclar/kitap_cumleleri/<sınıf>-<tema>.json
Neden: Search Console'da öğrenciler kitaptaki yönerge ve cümleleri "… ne demek" diye aratıyor.
Kural: yalnız yönergeler ve tek tek cümleler alınır; okuma metinleri bütün olarak ve etkinlik cevapları ALINMAZ.

seo_sayfalar.py main() araclar/kitap_cumleleri/ içindeki her tema için yaz()'ı çağırır (site haritası + tema sayfasında 📘 düğmesi). YAYINDA 19.12.2026.
Önizleme:  python -I -X utf8 araclar/kitap_cumleleri.py 5-1   → ingilizce/5-sinif/school-life/kitap/index.html yazar.
Yeni tema: araclar/kitap_cumleleri/<sınıf>-<tema>.json ekle, siteyi yeniden üret."""
import json, os, re, sys, html

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VERI = os.path.join(KOK, "araclar", "kitap_cumleleri")


def yukle(ad):
    return json.load(open(os.path.join(VERI, ad + ".json"), encoding="utf-8"))


def tema_yolu(V):
    return f"/ingilizce/{V['sinif']}-sinif/{V['tema_klasor']}/"


def yol(V):
    return tema_yolu(V) + "kitap/"


def konu_adlari(V):
    """Konu klasörü → konu sayfasının h1'i (üretilmiş sayfalardan okunur)."""
    k = os.path.join(KOK, tema_yolu(V).strip("/").replace("/", os.sep))
    d = {}
    for ad in os.listdir(k):
        f = os.path.join(k, ad, "index.html")
        if ad in ("ozet", "kitap") or not os.path.isfile(f):
            continue
        m = re.search(r"<h1>([^<]*)", open(f, encoding="utf-8").read())
        if m:
            d[ad] = html.unescape(m.group(1)).strip()
    return d


def govde(V, S):
    """S: seo_sayfalar modülü (e, kart, hakkinda…)."""
    e = S.e
    ad = konu_adlari(V)
    ty = tema_yolu(V)
    for s in V["sayfalar"]:
        for c in s["cumleler"]:
            assert not c["konu"] or c["konu"] in ad, f"bilinmeyen konu: {c['konu']}"

    def ses(en):
        return f'<button class="ig-ses" type="button" data-soyle="{e(en)}" aria-label="{e(en)}: dinle">🔊</button>'

    tema_en = V["tema_ad"]
    p = [f'<div class="ig-bas eh-cam"><span class="gr-kucuk">{V["sinif"]}. Sınıf İngilizce · {V["tema"]}. Tema: <span lang="en">{e(tema_en)}</span></span>'
         f'<h1><span lang="en">{e(tema_en)}</span>: Ders Kitabındaki Yönergeler ve Cümleler Ne Demek?</h1>'
         f'<p>{V["sinif"]}. sınıf ders kitabının <span lang="en">{e(tema_en)}</span> temasında (s. {V["sayfalar"][0]["sayfa"]}–{V["sayfalar"][-1]["sayfa"]}) '
         'her etkinliğin yönergesini ve kitaptaki önemli cümleleri sayfa sayfa Türkçeleriyle buldun. '
         '🔊 düğmesiyle okunuşunu dinleyebilirsin. <strong>Etkinliklerin cevapları burada yok:</strong> ne istendiğini ve nasıl yapacağını anlatıyoruz, '
         'cevabı sen bulacaksın.</p>'
         '<nav class="yn-git" aria-label="Kitap sayfaları">'
         + "".join(f'<a href="#sayfa-{s["sayfa"]}">s. {s["sayfa"]}</a>' for s in V["sayfalar"])
         + "</nav></div>"]
    for s in V["sayfalar"]:
        bas = " · ".join(f'<span lang="en">{e(en)}</span>' for en, _ in s["bolumler"])
        alt = " · ".join(e(tr) for _, tr in s["bolumler"])
        ic = [f'<p class="gr-kucuk">{alt}</p>']
        if s["yonergeler"]:
            satir = []
            for y in s["yonergeler"]:
                kod = f'<strong>{e(y["kod"])}</strong> ' if y["kod"] else ("• " if not y["kod"] else "")
                ne = f'<br><small>Ne yapacaksın? {e(y["ne"])}</small>' if y["ne"] else ""
                satir.append(f'<tr><td lang="en">{ses(y["en"])}{kod}{e(y["en"])}</td><td><strong>{e(y["tr"])}</strong>{ne}</td></tr>')
            ic.append('<h3>Yönergeler</h3><table class="ig-kelimeler yn-tablo"><tbody>' + "".join(satir) + "</tbody></table>")
        if s["cumleler"]:
            c = []
            for x in s["cumleler"]:
                bag = (f' · <a href="{ty}{x["konu"]}/">{e(ad[x["konu"]])}</a>') if x["konu"] else ""
                c.append(f'<div class="gr-ornek">{ses(x["en"])}<div><div class="gr-en" lang="en">{e(x["en"])}</div>'
                         f'<div class="gr-tr">{e(x["tr"])}{bag}</div></div></div>')
            ic.append("<h3>Bu sayfadaki cümleler</h3>" + "".join(c))
        p.append(S.kart("📖", f'<span>Sayfa {s["sayfa"]} · {bas}</span>', "".join(ic))
                 .replace('<section class="gr-kart', f'<section id="sayfa-{s["sayfa"]}" class="gr-kart', 1))
    p.append(S.kart("🧭", "Sonra ne yapabilirsin?",
        f'<p><a href="{ty}">📘 <span lang="en">{e(tema_en)}</span> konu anlatımları</a> · '
        f'<a href="/kelimeler/{V["sinif"]}-sinif/{V["tema_klasor"]}/">🔤 Kelime listesi</a> · '
        f'<a href="{ty}ozet/">📝 Tema özeti</a> · <a href="/yonergeler/">📋 Bütün yönerge kalıpları</a></p>'
        f'<p class="gr-kucuk">{e(V["kaynak"])}</p>'))
    return "\n".join(p)


def yaz(ad, S):
    V = yukle(ad)
    y = yol(V)
    baslik = f'{V["sinif"]}. Sınıf {V["tema_ad"]}: Kitaptaki Yönergeler ve Cümleler Ne Demek? | Eray Hocam'
    aciklama = S.kisalt(f'{V["sinif"]}. sınıf İngilizce ders kitabı {V["tema_ad"]} temasındaki yönergeler ve cümleler sayfa sayfa Türkçeleriyle: '
                        '“Listen and match”, “You mustn’t run in the classroom” ne demek, etkinlikte ne yapacaksın?')
    kirinti = [("Ana sayfa", "/"), ("Konu Anlatımları", "/ingilizce/"), (f'{V["sinif"]}. Sınıf', f'/ingilizce/{V["sinif"]}-sinif/'),
               (V["tema_ad"], tema_yolu(V)), ("Kitaptaki yönergeler", None)]
    icerik = S.sayfa(y, baslik, aciklama, kirinti, govde(V, S))
    d = os.path.join(KOK, y.strip("/").replace("/", os.sep))
    os.makedirs(d, exist_ok=True)
    open(os.path.join(d, "index.html"), "w", encoding="utf-8", newline="\n").write(icerik)
    return y


if __name__ == "__main__":
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    import seo_sayfalar as S
    for ad in sys.argv[1:] or ["5-1"]:
        print("yazıldı:", yaz(ad, S))
