"""İnteraktif Ders Kitapları → erayhocam.com/calisma veri aktarımı.

Kaynak projeye dokunmaz (yalnız okur). Çıktı: calisma/veri/
  temalar.json                       sınıf/tema listesi + her temanın kelime kategorileri ve çalışma kâğıtları
  <s>-<t>/kelime.json                kategoriler: [{cat, tr, icon, words:[[en, tr], …]}]
  <s>-<t>/ks/<id>.json               çalışma kâğıdı: {baslik, tur, css, html}
  <s>-<t>/img/<dosya>                kâğıtlarda kullanılan resimler
SONRA: python araclar/kagit_adlari.py (kâğıtlara Türkçe ad/açıklama ekler; bu betik temalar.json'u sıfırdan yazar)
Veri değişince calisma/calisma.js içindeki VERI_SURUM'u artır (yoksa tarayıcılar eski temalar.json'u gösterir).
Kurallar (erayhocam.com): okul adı ve "E-Ray" hiçbir yerde geçmez; logo ortak ES logosu.
Kullanım:  python -I araclar/calisma_aktar.py
"""
import json
import os
import re
import shutil
import subprocess
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from odaksiz import odaksiz

KAYNAK = r"D:\Projelerim\İnteraktif Ders Kitapları"
HEDEF = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "calisma", "veri")
JS_OKU = os.path.join(os.path.dirname(os.path.abspath(__file__)), "js_oku.js")

YASAK = re.compile(r"bart[ıi]n|imam hatip|e-ray|eray bayram|şah[iİ]n", re.I)


MASTAR = re.compile(r"(mak|mek)\b", re.I)


def to_siz(en, tr, kat):
    """Fiillerin başındaki "to" atılır (04.12.2026, kullanıcı: "öğrenciler karıştırır"): "to act" → "act".
    Yalnız küçük harfli "to " ile başlayan ve Verbs kategorisinde olan ya da Türkçesi -mak/-mek ile biten (fiil) kelimeler;
    "to each other", "To be honest, …" gibi kalıplara dokunulmaz."""
    if en.startswith("to ") and (kat == "Verbs" or MASTAR.search(tr)):
        return en[3:].strip()
    return en


def js(dosya):
    """data.js / worksheet.js gibi dosyayı node ile çalıştırıp window'a eklenenleri döndürür."""
    r = subprocess.run(["node", JS_OKU, dosya], capture_output=True, check=True)
    return json.loads(r.stdout.decode("utf-8"))


def temizle(html, tema_kod, resimler):
    html = re.sub(r'<span class="wk">[^<]*</span>', "", html)
    html = re.sub(r'<div class="wschool">.*?</div>', "", html, flags=re.S)
    html = html.replace('src="motor/logo.png"', 'src="/ortak/logo/es-128.png"')
    html = re.sub(r"BARTIN", "ANKARA", html)
    html = re.sub(r"Bart[ıi]n", "Ankara", html)
    html = re.sub(r"E-Ray", "Eray Hocam", html)
    html = re.sub(r"\bŞahin\b", "Doğan", html)   # kâğıtlardaki kurgusal soyadı (Ali Şahin, Zehra Şahin): sitede öğretmenin soyadı geçmez

    def resim(m):
        yol = m.group(1)
        resimler.add(yol)
        return f'src="/calisma/veri/{tema_kod}/img/{hedef_ad(yol)}"'
    html = re.sub(r'src="(medya/[^"]+)"', resim, html)
    return html


def hedef_ad(yol):
    """Sitedeki resim adı. PNG'ler JPG'ye çevrilir (07.12.2026: Worksheet 5–8 ~1.400 PNG getirdi, ~370 MB; JPG ile depo şişmez)."""
    ad = os.path.basename(yol)
    return re.sub(r"\.png$", ".jpg", ad, flags=re.I)


def resim_kopyala(kay, hedef):
    """JPG/diğerleri olduğu gibi kopyalanır; PNG en çok 800 px'e küçültülüp JPG (kalite 80) yapılır. Saydam yer beyaz olur."""
    if not kay.lower().endswith(".png"):
        shutil.copy2(kay, hedef)
        return
    from PIL import Image
    im = Image.open(kay)
    if im.mode in ("RGBA", "LA", "P"):
        im = im.convert("RGBA")
        zemin = Image.new("RGB", im.size, (255, 255, 255))
        zemin.paste(im, mask=im.split()[-1])
        im = zemin
    elif im.mode != "RGB":
        im = im.convert("RGB")
    im.thumbnail((800, 800), Image.LANCZOS)
    im.save(hedef, "JPEG", quality=80, optimize=True, progressive=True)


def gramer_yaz(gf, kod, hdir, resimler):
    """gramer.js → gramer.json (özetler, hızlı kontrol) + anlatim.json (konu sırasıyla: konu sayfasındaki adım adım anlatımın HTML'i; 22.12.2026)."""
    G = js(gf).get("THEME_GRAMMAR")
    if not G or not G.get("topics"):
        return []
    konular, anlatim = [], []
    for t in G["topics"]:
        k = {a: t.get(a) for a in ("group", "en", "tr", "intro", "use", "rules", "examples", "mistakes", "quick", "ws") if t.get(a) is not None}
        imgs = []
        for src in ([t["img"]] if isinstance(t.get("img"), str) else (t.get("img") or [])):
            resimler.add(src); imgs.append(f"/calisma/veri/{kod}/img/{hedef_ad(src)}")
        if imgs:
            k["img"] = imgs
        konular.append(k); anlatim.append(t["html"])
    metin = json.dumps([konular, anlatim], ensure_ascii=False)
    metin = re.sub(r"Bart[ıi]n", "Ankara", metin).replace("BARTIN", "ANKARA")
    assert not YASAK.search(metin), f"{kod} gramer: yasak ifade: {YASAK.search(metin).group(0)}"
    konular, anlatim = json.loads(metin)
    for ad, veri in (("gramer.json", {"groups": G.get("groups", {}), "topics": konular}), ("anlatim.json", anlatim)):
        json.dump(veri, open(os.path.join(hdir, ad), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    return [{"i": i, "group": k.get("group", ""), "tr": k.get("tr", ""), "en": k.get("en", ""), "ws": k.get("ws"), "n": len(k.get("quick") or [])}
            for i, k in enumerate(konular)]


def yalniz_gramer():
    """--gramer: kelime, kâğıt ve resimlere dokunmadan yalnız dil bilgisi verisini yeniler."""
    for T in js(os.path.join(KAYNAK, "temalar.js"))["TEMALAR"]:
        kod = f"{int(T['grade'].split('.')[0])}-{T['no']}"
        gf = os.path.join(KAYNAK, T["path"].replace("/", os.sep), "gramer.js")
        if os.path.exists(gf):
            print(kod, len(gramer_yaz(gf, kod, os.path.join(HEDEF, kod), set())), "konu")
    import subprocess
    subprocess.run([sys.executable, "-I", "-X", "utf8", os.path.join(os.path.dirname(os.path.abspath(__file__)), "sik_duzelt.py"), HEDEF, "--yaz"], check=True)


def main():
    temalar = js(os.path.join(KAYNAK, "temalar.js"))["TEMALAR"]
    os.makedirs(HEDEF, exist_ok=True)
    liste, toplam_kelime, toplam_ks, toplam_resim = [], 0, 0, 0
    for T in temalar:
        sinif = int(T["grade"].split(".")[0])
        kod = f"{sinif}-{T['no']}"
        tdir = os.path.join(KAYNAK, T["path"].replace("/", os.sep))
        hdir = os.path.join(HEDEF, kod)
        oyun = os.path.join(hdir, "oyunlar.js")   # oyun_aktar.py'nin dosyası: silinmesin
        oyun_icerik = open(oyun, "rb").read() if os.path.exists(oyun) else None
        shutil.rmtree(hdir, ignore_errors=True)
        os.makedirs(os.path.join(hdir, "ks"))
        if oyun_icerik is not None:
            open(oyun, "wb").write(oyun_icerik)

        vocab = js(os.path.join(tdir, "data.js"))["THEME"]["vocab"]
        vocab = [{"cat": c["cat"], "tr": c.get("tr", ""), "icon": c.get("icon", ""),
                  "words": [[to_siz(w[0], w[1], c["cat"]), w[1]] for w in c["words"] if len(w) >= 2 and w[0] and w[1]]} for c in vocab]
        vocab = [c for c in vocab if c["words"]]
        json.dump(vocab, open(os.path.join(hdir, "kelime.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))

        # Dil bilgisi dersleri (gramer.js → gramer.json). Theme Review videosu, kitap sayfası bağlantıları (refs) ve PDF'ler alınmaz.
        gramer_ozet = []
        gf = os.path.join(tdir, "gramer.js")
        resimler = set()
        if os.path.exists(gf):
            gramer_ozet = gramer_yaz(gf, kod, hdir, resimler)

        kagitlar = []
        gruplar = [("ws", "worksheet", "THEME_WORKSHEET", "Çalışma Kâğıdı"),
                   ("wb", "worksheet_wb", "THEME_WORKSHEET_WB", "Çalışma Kitabı Kâğıdı"),
                   ("gr", "gramer_ws", "THEME_GRAMMAR_WS", "Dil Bilgisi Kâğıdı")]
        for tur, dosya, glob, ad in gruplar:
            for n in range(1, 31):   # 6-1’de 12 dil bilgisi kâğıdı var; 10’da kesilince 11 ve 12 siteye gelmemişti (24.12.2026)
                f = os.path.join(tdir, f"{dosya}.js" if n == 1 else f"{dosya}{n}.js")
                if not os.path.exists(f):
                    continue
                W = js(f).get(glob if n == 1 else f"{glob}{n}")
                if not W or not W.get("html"):
                    continue
                kid = f"{tur}{n}"
                html = W["html"] if tur == "gr" else odaksiz(W["html"])[0]   # kâğıtta bilgi kutusu yok, yalnız alıştırma
                html = temizle(html, kod, resimler)
                css = W.get("css", "")
                assert not YASAK.search(html + css), f"{kod} {kid}: yasak ifade kaldı: {YASAK.search(html + css).group(0)}"
                alt = W.get("title", "") if tur == "gr" else ""
                json.dump({"baslik": f"{ad} {n}", "alt": alt, "tur": tur, "css": css, "html": html},
                          open(os.path.join(hdir, "ks", f"{kid}.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
                kagitlar.append({"id": kid, "tur": tur, "baslik": f"{ad} {n}", "alt": alt})
        if resimler:
            os.makedirs(os.path.join(hdir, "img"))
        adlar = {}
        for r in sorted(resimler):
            assert adlar.setdefault(hedef_ad(r), r) == r, f"{kod}: iki resim aynı ada düşüyor: {adlar[hedef_ad(r)]} / {r}"
            kay = os.path.join(tdir, r.replace("/", os.sep))
            if os.path.exists(kay):
                resim_kopyala(kay, os.path.join(hdir, "img", hedef_ad(r)))
                toplam_resim += 1
            else:
                print("  eksik resim:", kod, r)

        n_kelime = sum(len(c["words"]) for c in vocab)
        toplam_kelime += n_kelime; toplam_ks += len(kagitlar)
        liste.append({"kod": kod, "sinif": sinif, "no": T["no"], "title": T["title"], "titleTr": T.get("titleTr", ""),
                      "color": T.get("color", "#3d8aa6"), "kelime": n_kelime,
                      "kategoriler": [{"i": i, "cat": c["cat"], "tr": c["tr"], "icon": c["icon"], "n": len(c["words"])} for i, c in enumerate(vocab)],
                      "gramer": gramer_ozet, "kagitlar": kagitlar})
        print(f"{kod:5} {T['title'][:34]:34} kelime {n_kelime:4}  gramer {len(gramer_ozet):2}  kâğıt {len(kagitlar):2}  resim {len(resimler):3}")
    json.dump(liste, open(os.path.join(HEDEF, "temalar.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print(f"TOPLAM: {len(liste)} tema, {toplam_kelime} kelime, {toplam_ks} kâğıt, {toplam_resim} resim")
    # Hızlı kontrol seçenek düzeltmeleri (19.12.2026): kaynakta yapay seçenekler var, sitede gerçek karşıtlıklar.
    import subprocess
    subprocess.run([sys.executable, "-I", "-X", "utf8", os.path.join(os.path.dirname(os.path.abspath(__file__)), "sik_duzelt.py"), HEDEF, "--yaz"], check=True)


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    yalniz_gramer() if "--gramer" in sys.argv else main()
