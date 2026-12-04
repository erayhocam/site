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

    def resim(m):
        yol = m.group(1)
        resimler.add(yol)
        return f'src="/calisma/veri/{tema_kod}/img/{os.path.basename(yol)}"'
    html = re.sub(r'src="(medya/[^"]+)"', resim, html)
    return html


def main():
    temalar = js(os.path.join(KAYNAK, "temalar.js"))["TEMALAR"]
    os.makedirs(HEDEF, exist_ok=True)
    liste, toplam_kelime, toplam_ks, toplam_resim = [], 0, 0, 0
    for T in temalar:
        sinif = int(T["grade"].split(".")[0])
        kod = f"{sinif}-{T['no']}"
        tdir = os.path.join(KAYNAK, T["path"].replace("/", os.sep))
        hdir = os.path.join(HEDEF, kod)
        shutil.rmtree(hdir, ignore_errors=True)
        os.makedirs(os.path.join(hdir, "ks"))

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
            G = js(gf).get("THEME_GRAMMAR")
            if G and G.get("topics"):
                konular = []
                for t in G["topics"]:
                    k = {a: t.get(a) for a in ("group", "en", "tr", "intro", "use", "form", "rules", "examples", "mistakes", "tip", "quick", "ws") if t.get(a) is not None}
                    imgs = []
                    for src in ([t["img"]] if isinstance(t.get("img"), str) else (t.get("img") or [])):
                        resimler.add(src); imgs.append(f"/calisma/veri/{kod}/img/{os.path.basename(src)}")
                    if imgs:
                        k["img"] = imgs
                    konular.append(k)
                metin = json.dumps(konular, ensure_ascii=False)
                metin = re.sub(r"Bart[ıi]n", "Ankara", metin).replace("BARTIN", "ANKARA")
                assert not YASAK.search(metin), f"{kod} gramer: yasak ifade: {YASAK.search(metin).group(0)}"
                konular = json.loads(metin)
                json.dump({"groups": G.get("groups", {}), "topics": konular}, open(os.path.join(hdir, "gramer.json"), "w", encoding="utf-8"),
                          ensure_ascii=False, separators=(",", ":"))
                gramer_ozet = [{"i": i, "group": k.get("group", ""), "tr": k.get("tr", ""), "en": k.get("en", ""), "ws": k.get("ws"), "n": len(k.get("quick") or [])}
                               for i, k in enumerate(konular)]

        kagitlar = []
        gruplar = [("ws", "worksheet", "THEME_WORKSHEET", "Çalışma Kâğıdı"),
                   ("wb", "worksheet_wb", "THEME_WORKSHEET_WB", "Çalışma Kitabı Kâğıdı"),
                   ("gr", "gramer_ws", "THEME_GRAMMAR_WS", "Dil Bilgisi Kâğıdı")]
        for tur, dosya, glob, ad in gruplar:
            for n in range(1, 11):
                f = os.path.join(tdir, f"{dosya}.js" if n == 1 else f"{dosya}{n}.js")
                if not os.path.exists(f):
                    continue
                W = js(f).get(glob if n == 1 else f"{glob}{n}")
                if not W or not W.get("html"):
                    continue
                kid = f"{tur}{n}"
                html = temizle(W["html"], kod, resimler)
                css = W.get("css", "")
                assert not YASAK.search(html + css), f"{kod} {kid}: yasak ifade kaldı: {YASAK.search(html + css).group(0)}"
                alt = W.get("title", "") if tur == "gr" else ""
                json.dump({"baslik": f"{ad} {n}", "alt": alt, "tur": tur, "css": css, "html": html},
                          open(os.path.join(hdir, "ks", f"{kid}.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
                kagitlar.append({"id": kid, "tur": tur, "baslik": f"{ad} {n}", "alt": alt})
        if resimler:
            os.makedirs(os.path.join(hdir, "img"))
        for r in sorted(resimler):
            kay = os.path.join(tdir, r.replace("/", os.sep))
            if os.path.exists(kay):
                shutil.copy2(kay, os.path.join(hdir, "img", os.path.basename(r)))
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


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    main()
