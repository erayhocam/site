"""🎵 Şarkılarla Öğren (18.12.2026): İnteraktif Ders Kitapları/Songs'taki şarkıları siteye aktarır.

  python -I araclar/sarki_aktar.py        (sonra: python -I araclar/seo_sayfalar.py)

araclar/sarkilar_kaynak.json (şarkı bilgileri + satır satır Türkçe) ile Songs/songs.js'teki kelime zamanlamasını birleştirir,
araclar/sarkilar.json'u yazar ve mp3'leri /sarkilar/ses/<id>.mp3 olarak kopyalar (yalnız değişenleri).
Yalnız kaynak dosyadaki şarkılar alınır: sınıfa özel, öğrenci adlı şarkılar (every-day-6f, class-6f) siteye KONMAZ.
Bir satırın Türkçesi eksikse durur (sitede çevirisiz satır olmasın).
"""
import json, os, shutil, sys

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SONGS = r"D:\Projelerim\İnteraktif Ders Kitapları\Songs"
KAYNAK = os.path.join(KOK, "araclar", "sarkilar_kaynak.json")
CIKTI = os.path.join(KOK, "araclar", "sarkilar.json")
SES = os.path.join(KOK, "sarkilar", "ses")
YASAK = {"every-day-6f", "class-6f"}


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    t = open(os.path.join(SONGS, "songs.js"), encoding="utf-8").read()
    songs = {s["id"]: s for s in json.loads(t[t.index("["):t.rindex("]") + 1])}
    kaynak = json.load(open(KAYNAK, encoding="utf-8"))["sarkilar"]
    os.makedirs(SES, exist_ok=True)
    cikti = []
    for k in kaynak:
        assert k["id"] not in YASAK, "sınıfa özel şarkı siteye konmaz: " + k["id"]
        s = songs[k["id"]]
        satirlar, eksik = [], []
        for l in s["lines"]:
            en = " ".join(w[0] for w in l["words"])
            tr = k["tr"].get(en)
            if not tr:
                eksik.append(en)
            satirlar.append({"b": l.get("sec", ""), "w": l["words"], "tr": tr or ""})
        if eksik:
            sys.exit(f"{k['id']}: Türkçesi eksik satırlar:\n  " + "\n  ".join(eksik))
        kullanilmayan = set(k["tr"]) - {" ".join(w[0] for w in l["words"]) for l in s["lines"]}
        if kullanilmayan:
            print(f"uyarı {k['id']}: kullanılmayan çeviri: {sorted(kullanilmayan)}")
        kay = os.path.join(SONGS, os.path.basename(s["audio"]))
        hedef = os.path.join(SES, k["id"] + ".mp3")
        if not os.path.exists(hedef) or os.path.getsize(hedef) != os.path.getsize(kay) or os.path.getmtime(hedef) < os.path.getmtime(kay):
            shutil.copy2(kay, hedef)
            print("kopyalandı:", hedef)
        x = {a: b for a, b in k.items() if a != "tr"}
        x.update({"altbaslik": s["sub"], "renk": s["hue"], "sure": s["dur"], "ses": f"/sarkilar/ses/{k['id']}.mp3",
                  "boyut": os.path.getsize(hedef), "satirlar": satirlar})
        cikti.append(x)
    with open(CIKTI, "w", encoding="utf-8", newline="\n") as f:
        json.dump(cikti, f, ensure_ascii=False, separators=(",", ":"))
    print(f"{len(cikti)} şarkı → {CIKTI}")


if __name__ == "__main__":
    main()
