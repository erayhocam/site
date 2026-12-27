"""İnteraktif Ders Kitapları oyunları (_oyunlar) → erayhocam.com/calisma/oyun/ (tek oyunculu).

Kaynağa dokunmaz (yalnız okur). Yapılanlar:
- oyun.html kopyalanır; öğretmen profili, öğrenci listeleri ve Tell Me çıkarılır; kok.js (tek oyuncu başlatıcısı) ve
  kok.css (takım/sınıf bölümlerini gizler) eklenir.
- Yeni oyunların betik / stil / resimleri kopyalanır; tek kişilik metin ve davranışlar oyun_metin.py'deki listeyle değiştirilir.
  Halat Çekme, Fetih (iki takım ister) ve Tell Me (anlatan bir sınıf ister) alınmaz. Şube listesi (sinif_turu.js) de alınmaz.
- Penaltı video sahnesi, klipleri (Google Flow ile üretildi, öğretmene ait) ve stadyum zemini AYNEN alınır.
- ALF görselleri ve sözleri ile gerçek kaleci fotoğrafları alınmaz (telif / kişilik hakkı); yerlerine maskot/ altındaki
  emoji görselleri gelir (video sahnesinde kaleci fotoğrafı zaten görünmez).
- "E-Ray" → "Eray Hocam"; okul adı geçerse betik durur.
- Her temanın oyun verisi (oyunlar.js → window.THEME_GAMES) calisma/veri/<s>-<t>/oyunlar.js olarak yazılır.
Kullanım:  python -I araclar/oyun_aktar.py
"""
import json
import os
import re
import shutil
import subprocess
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from oyun_metin import ALINMAZ, METIN, SINIFCA  # noqa: E402

KAYNAK = r"D:\Projelerim\İnteraktif Ders Kitapları"
OYN = os.path.join(KAYNAK, "_oyunlar")
SITE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HEDEF = os.path.join(SITE, "calisma", "oyun")
VERI = os.path.join(SITE, "calisma", "veri")
JS_OKU = os.path.join(os.path.dirname(os.path.abspath(__file__)), "js_oku.js")
YASAK = re.compile(r"bart[ıi]n|imam hatip|eray bayram|demet hoca", re.I)


def oku(p):
    return open(p, encoding="utf-8").read()


def yaz(p, t):
    os.makedirs(os.path.dirname(p), exist_ok=True)
    open(p, "w", encoding="utf-8", newline="\n").write(t)


def eray(t):
    return t.replace("E-Ray", "Eray Hocam")


def degistir(t, eski, yeni, adet=None):
    n = t.count(eski)
    assert n and (adet is None or n == adet), f"{n} kez bulundu: {eski[:70]!r}"
    return t.replace(eski, yeni)


# ---------- maskot ve kaleci görselleri (emoji, telifsiz) ----------
def emoji_svg(emoji, renk):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="48" fill="{renk}"/>'
            f'<text x="50" y="54" text-anchor="middle" dominant-baseline="middle" font-size="58">{emoji}</text></svg>')


MASKOT = {"laughing": ("😄", "#ffe082"), "jumping": ("🤩", "#b2ebf2"), "sleeping": ("😴", "#d1c4e9"), "thinking": ("🤔", "#ffe0b2"),
          "dancing": ("🥳", "#c8e6c9"), "running": ("🏃", "#bbdefb"), "eating": ("😋", "#f8bbd0")}
KALECI = [("Kedi Kaleci", "🐱", "#ffe0b2"), ("Aslan Kaleci", "🦁", "#fff3c4"), ("Ayı Kaleci", "🐻", "#d7ccc8"), ("Panda Kaleci", "🐼", "#eceff1"),
          ("Kaplan Kaleci", "🐯", "#ffe0b2"), ("Tilki Kaleci", "🦊", "#ffccbc"), ("Kurbağa Kaleci", "🐸", "#dcedc8"), ("Penguen Kaleci", "🐧", "#e1f5fe"),
          ("Robot Kaleci", "🤖", "#e0e0e0"), ("Ahtapot Kaleci", "🐙", "#f8bbd0")]


def oyunlar(h):
    """oyun.html'in çağırdığı yeni betik ve stiller + resimleri."""
    elde = {"on.js", "kok.js", "son.js", "penalti_video.js", "kok.css", "saha.css", "penalti_video.css"}
    dosya = [f for f in re.findall(r'(?:src|href)="([a-z_]+\.(?:js|css))\?v=[^"]*"', h) if f not in elde]
    assert set(METIN) <= set(dosya), set(METIN) - set(dosya)
    for f in dosya:
        assert f.split(".")[0] not in ALINMAZ, f
        t = oku(os.path.join(OYN, f))
        for eski, yeni in METIN.get(f, []):
            t = degistir(t, eski, yeni, 1)
        t = eray(t)
        assert not YASAK.search(t), f
        if f.endswith(".js"):
            for no, satir in enumerate(t.split("\n"), 1):
                m = re.search(SINIFCA, re.sub(r"(^|\s)//.*$|/\*.*?\*/", "", satir))
                if m and not re.search(r"kimler:|takim|o\.T|^\s*[·*]|^/\*|'sinif'|o\.sinif|tek\)", satir):
                    print(f"  ? {f}:{no} {satir[max(0, m.start() - 50):m.end() + 50].strip()}")
        yaz(os.path.join(HEDEF, f), t)
    for k in sorted({f.split(".")[0] for f in dosya} & {d for d in os.listdir(OYN) if os.path.isdir(os.path.join(OYN, d))}):
        shutil.copytree(os.path.join(OYN, k), os.path.join(HEDEF, k), ignore=shutil.ignore_patterns("kiz", "erkek"))
    # Eksik Parça'nın gizli resimleri (çalışma kâğıtlarından): gizli/<sınıf>-<tema>/r-<ad>.jpg
    T = {f"{int(x['grade'].split('.')[0])}-{x['no']}": x["path"] for x in js(os.path.join(KAYNAK, "temalar.js"))["TEMALAR"]}
    adlar = {x for L in js(os.path.join(OYN, "gizli_resim.js"))["GIZLI_RESIM"].values() for x in L}
    for x in adlar:
        k, n = x.split(":")
        os.makedirs(os.path.join(HEDEF, "gizli", k), exist_ok=True)
        shutil.copy2(os.path.join(KAYNAK, T[k].replace("/", os.sep), "medya", "ws", f"r-{n}.jpg"), os.path.join(HEDEF, "gizli", k, f"r-{n}.jpg"))
    print(f"yeni oyun dosyası {len(dosya)} · gizli resim {len(adlar)}")


def js(f):
    return json.loads(subprocess.run(["node", JS_OKU, f], capture_output=True, check=True).stdout)


def main():
    shutil.rmtree(HEDEF, ignore_errors=True)
    os.makedirs(os.path.join(HEDEF, "maskot"))
    for ad, (e, r) in MASKOT.items():
        yaz(os.path.join(HEDEF, "maskot", ad + ".svg"), emoji_svg(e, r))
    for i, (_, e, r) in enumerate(KALECI):
        yaz(os.path.join(HEDEF, "maskot", f"kaleci{i}.svg"), emoji_svg(e, r))

    h = oku(os.path.join(OYN, "oyun.html"))
    # dış betikler: profil / öğrenci listeleri / temalar / Tell Me çıkar (penaltı video sahnesi kalır)
    for desen in (r'<script src="\.\./_motor/profil\.js"></script>\n', r'<script src="\.\./Listeler/profiller\.js"></script>\n',
                  r'<script src="\.\./temalar\.js"></script>\n', r'<script src="tellme\.js[^"]*"></script>\n',
                  r'<script src="tellme_ui\.js[^"]*"></script>\n', r'<script src="sinif_turu\.js[^"]*"></script>\n',
                  r'<script src="halat\.js[^"]*"></script>\n', r'<script src="fetih\.js[^"]*"></script>\n',
                  r'<link rel="stylesheet" href="halat\.css[^"]*">\n', r'<link rel="stylesheet" href="fetih\.css[^"]*">\n'):
        h, n = re.subn(desen, "", h)
        assert n == 1, desen
    h, n = re.subn(r'<script src="on\.js[^"]*"></script>', '<script src="on.js?v=4"></script>', h); assert n == 1
    # kok.js penaltı video betiğinden SONRA: onun sarmaladığı fonksiyonları en son kok.js sarmalar
    h, n = re.subn(r'(<script src="penalti_video\.js[^"]*"></script>)', r'\1\n<script src="kok.js?v=8"></script>', h); assert n == 1
    h = degistir(h, "</head>", '<link rel="stylesheet" href="kok.css?v=7">\n</head>', 1)
    # ALF → maskot
    h = re.sub(r"alf_gifs/alf_([a-z]+)\.jpg", r"maskot/\1.svg", h)
    h = h.replace("'alf_gifs/' + randomResultAlf", "'maskot/' + randomResultAlf.replace('alf_', '').replace('.jpg', '.svg')")
    assert "alf_gifs" not in h, "alf_gifs kaldı"
    # gerçek kaleciler → hayvan kaleciler
    b = h.index("const FAMOUS_KEEPERS = ["); s = h.index("];", b) + 2
    h = h[:b] + "const FAMOUS_KEEPERS = [\n" + "".join(
        f'    {{ name: "{ad}", team: "Eray Hocam Ligi", file: "maskot/kaleci{i}.svg" }},\n' for i, (ad, _, _) in enumerate(KALECI)) + "  ];" + h[s:]
    h = re.sub(r"kaleciler/[a-z_]+\.jpg", "maskot/kaleci0.svg", h)
    assert "kaleciler/" not in h, "kaleciler kaldı"
    h = h.replace("penalti_kart.jpg", "maskot/jumping.svg").replace("tellme_kart.jpg", "maskot/thinking.svg")
    # sınıf odaklı ifadeler (tek oyuncu)
    h = h.replace("Sınıfça Patron Savaşı", "Patron Savaşı").replace("PATRON YENİLDİ! ZAFER SINIFIN!", "PATRON YENİLDİ! ZAFER SENİN!")
    h = h.replace("💥 Sınıfça Verilen Toplam Hasar:", "💥 Verilen Toplam Hasar:")
    h = degistir(h, "Tebrikler ${currentClass} Sınıfı! İşbirliği yaparak ${currentBoss.name} canavarını dize getirdiniz!",
                 "Tebrikler ${currentStudent ? currentStudent.name : ''}! ${currentBoss.name} canavarını dize getirdin!", 1)
    h, n = re.subn(r'\s*<tr style="border-bottom: 1px solid #eee;">\s*<td[^>]*>🌟 Savaşın En Değerli Oyuncusu \(MVP\):</td>\s*<td[^>]*>\$\{bestStudentName\}</td>\s*</tr>', "", h)
    assert n == 1, "MVP satırı"
    # tek oyuncu kartları: kura ifadeleri
    for a, b in (("Bireysel Pratik (Kura ile Sırayla)", "Tek Oyuncu"), ("Bireysel Kura (Günün Forveti)", "Tek Oyuncu"),
                 ("Bireysel Kura (Günün Dedektifi)", "Tek Oyuncu"), ("Kura ile Tahtaya Çağır", "Oyuna Başla"),
                 ("Kura ile Sırayla Şut Çek", "Şut Çekmeye Başla")):
        h = degistir(h, a, b)
    # YENİ / NEW etiketleri sitede yok (kullanıcı, 25.12.2026)
    h = re.sub(r'\s*<span class="tm-new">NEW</span>', "", h).replace(">YENİ: WORD ORDER<", ">WORD ORDER<")
    h = degistir(h, "\\n\\nGoller başarı tablosuna işlendi.", "", 1)
    h = degistir(h, "📌 Bugün Zorlandığımız Kelimeler", "📌 Zorlandığın Kelimeler", 1)
    h = eray(h).replace("<title>Games · Eray Hocam</title>", "<title>Oyunlar · Eray Hocam</title>")
    # tarayıcının Çevir'i sitede kapalı (20.12.2026)
    h = degistir(h, '<html lang="tr">', '<html lang="tr" translate="no">', 1)
    h = degistir(h, '<meta charset="UTF-8">', '<meta charset="UTF-8"><meta name="google" content="notranslate">', 1)
    h, n = re.subn(r'penalti_video\.js\?v=[^"]*', "penalti_video.js?v=20261227a", h); assert n == 1
    assert not YASAK.search(h), YASAK.search(h).group(0)
    yaz(os.path.join(HEDEF, "oyun.html"), h)

    son = eray(oku(os.path.join(OYN, "son.js")))
    son = degistir(son, "Konuyu ve oyun modunu seçin", "Konuyu seç, sonra başla", 1)
    son = degistir(son, "'1. Konuyu Seçin'", "'Konu'", 1)
    assert not YASAK.search(son)
    yaz(os.path.join(HEDEF, "son.js"), son)
    oyunlar(h)
    saha = eray(oku(os.path.join(OYN, "saha.css")))
    yaz(os.path.join(HEDEF, "saha.css"), saha)
    # Penaltı: video sahnesi, klipler (Google Flow ile üretildi, öğretmene ait) ve stadyum zemini (öğretmenin verdiği fotoğraftan)
    yaz(os.path.join(HEDEF, "penalti_video.css"), eray(oku(os.path.join(OYN, "penalti_video.css"))))
    pv = eray(oku(os.path.join(OYN, "penalti_video.js")))   # klipler (~27 MB) yalnız Penaltı seçilince iner (05.12.2026)
    for eski, yeni in (("  for (const tur of Object.keys(ADAY)) yokla(tur, 0);", "  let yoklandi = false;\n  const yoklaBasla = () => { if (yoklandi) return; yoklandi = true; for (const tur of Object.keys(ADAY)) yokla(tur, 0); };"),
                       ("window.startPenaltyGame = function () { kur();", "window.startPenaltyGame = function () { yoklaBasla(); kur();"),
                       ("window.chooseGameMode = function (m) { const r = _choose", "window.chooseGameMode = function (m) { if (m === 'penalty') yoklaBasla(); const r = _choose")):
        pv = degistir(pv, eski, yeni, 1)
    yaz(os.path.join(HEDEF, "penalti_video.js"), pv)
    shutil.copytree(os.path.join(OYN, "penalti"), os.path.join(HEDEF, "penalti"))
    shutil.copy2(os.path.join(OYN, "stadyum.jpg"), os.path.join(HEDEF, "stadyum.jpg"))
    for f in ("skins.css", "skins.js"):
        yaz(os.path.join(HEDEF, f), eray(oku(os.path.join(KAYNAK, "_motor", f))))
    # sitenin kendi ekleri (elle yazılır, araclar/oyun_ek/ altında durur): on.js, kok.js, kok.css
    ek = os.path.join(os.path.dirname(os.path.abspath(__file__)), "oyun_ek")
    for f in os.listdir(ek):
        shutil.copy2(os.path.join(ek, f), os.path.join(HEDEF, f))

    # tema verileri
    temalar = js(os.path.join(KAYNAK, "temalar.js"))["TEMALAR"]
    say = 0
    for T in temalar:
        kod = f"{int(T['grade'].split('.')[0])}-{T['no']}"
        f = os.path.join(KAYNAK, T["path"].replace("/", os.sep), "oyunlar.js")
        if not os.path.exists(f):
            continue
        G = js(f).get("THEME_GAMES")
        if not G:
            continue
        metin = json.dumps(G, ensure_ascii=False)
        metin = re.sub(r"Bart[ıi]n", "Ankara", metin).replace("BARTIN", "ANKARA")
        assert not YASAK.search(metin), kod
        yaz(os.path.join(VERI, kod, "oyunlar.js"), "window.THEME_GAMES = " + metin + ";\n")
        say += 1
    print(f"oyun.html {len(h)//1024} KB · tema verisi {say} · maskot {len(MASKOT) + len(KALECI)} görsel")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    main()
