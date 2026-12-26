"""İnteraktif Ders Kitapları oyunları (_oyunlar) → erayhocam.com/calisma/oyun/ (tek oyunculu).

Kaynağa dokunmaz (yalnız okur). Yapılanlar:
- oyun.html kopyalanır; öğretmen profili, öğrenci listeleri ve Tell Me çıkarılır; kok.js (tek oyuncu başlatıcısı) ve
  kok.css (takım/sınıf bölümlerini gizler) eklenir.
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
                  r'<script src="tellme_ui\.js[^"]*"></script>\n'):
        h, n = re.subn(desen, "", h)
        assert n == 1, desen
    h, n = re.subn(r'<script src="on\.js[^"]*"></script>', '<script src="on.js?v=1"></script>', h); assert n == 1
    # kok.js penaltı video betiğinden SONRA: onun sarmaladığı fonksiyonları en son kok.js sarmalar
    h, n = re.subn(r'(<script src="penalti_video\.js[^"]*"></script>)', r'\1\n<script src="kok.js?v=6"></script>', h); assert n == 1
    h = degistir(h, "</head>", '<link rel="stylesheet" href="kok.css?v=5">\n</head>', 1)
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
    h = eray(h).replace("<title>Games · Eray Hocam</title>", "<title>Oyunlar · Eray Hocam</title>")
    assert not YASAK.search(h), YASAK.search(h).group(0)
    yaz(os.path.join(HEDEF, "oyun.html"), h)

    son = eray(oku(os.path.join(OYN, "son.js")))
    assert not YASAK.search(son)
    yaz(os.path.join(HEDEF, "son.js"), son)
    saha = eray(oku(os.path.join(OYN, "saha.css")))
    yaz(os.path.join(HEDEF, "saha.css"), saha)
    # Penaltı: video sahnesi, klipler (Google Flow ile üretildi, öğretmene ait) ve stadyum zemini (öğretmenin verdiği fotoğraftan)
    for f in ("penalti_video.js", "penalti_video.css"):
        yaz(os.path.join(HEDEF, f), eray(oku(os.path.join(OYN, f))))
    shutil.copytree(os.path.join(OYN, "penalti"), os.path.join(HEDEF, "penalti"))
    shutil.copy2(os.path.join(OYN, "stadyum.jpg"), os.path.join(HEDEF, "stadyum.jpg"))
    for f in ("skins.css", "skins.js"):
        yaz(os.path.join(HEDEF, f), eray(oku(os.path.join(KAYNAK, "_motor", f))))
    # sitenin kendi ekleri (elle yazılır, araclar/oyun_ek/ altında durur): on.js, kok.js, kok.css
    ek = os.path.join(os.path.dirname(os.path.abspath(__file__)), "oyun_ek")
    for f in os.listdir(ek):
        shutil.copy2(os.path.join(ek, f), os.path.join(HEDEF, f))

    # tema verileri
    temalar = json.loads(subprocess.run(["node", JS_OKU, os.path.join(KAYNAK, "temalar.js")], capture_output=True, check=True).stdout)["TEMALAR"]
    say = 0
    for T in temalar:
        kod = f"{int(T['grade'].split('.')[0])}-{T['no']}"
        f = os.path.join(KAYNAK, T["path"].replace("/", os.sep), "oyunlar.js")
        if not os.path.exists(f):
            continue
        G = json.loads(subprocess.run(["node", JS_OKU, f], capture_output=True, check=True).stdout).get("THEME_GAMES")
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
