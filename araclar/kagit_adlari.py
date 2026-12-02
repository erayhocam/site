"""Çalışma kâğıtlarına anlaşılır ad ve açıklama verir (calisma/veri/temalar.json → kagitlar[]).

calisma_aktar.py'den SONRA çalıştırılır (o, temalar.json'u yeniden yazar):
    python araclar/calisma_aktar.py && python araclar/kagit_adlari.py && python araclar/seo_sayfalar.py

Her kâğıda üç alan eklenir (ks/*.json'a dokunulmaz → PDF'ler yeniden üretilmez):
  ad        konu adı          ör. "Olmak Fiili: am / is / are", "Okuldaki kişiler ve yerler, okul kulüpleri"
  etiket    numara + tür      ör. "Çalışma Kâğıdı 2 · Kelimeler"
  aciklama  bölümlerin özeti  ör. "Konu özeti + 4 alıştırma: eşleştirme, boşluk doldurma, cümle kurma, doğru-yanlış"
"baslik" (Çalışma Kâğıdı N) olduğu gibi kalır; ad bulunamazsa sayfalar onu gösterir.
Odak ("Focus:") öğelerinin Türkçeleri araclar/kagit_odak_tr.json'dadır; listede olmayan öğe İngilizce görünür
ve bu betik onu ekrana yazar — sözlüğe eklemek yeterli.
"""
import html as H
import json
import os
import re
import sys

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VERI = os.path.join(KOK, "calisma", "veri")
SOZLUK = json.load(open(os.path.join(KOK, "araclar", "kagit_odak_tr.json"), encoding="utf-8"))
TUR_ADI = {"karma": "Karma Tekrar", "Vocabulary": "Kelimeler", "Grammar": "Dil Bilgisi", "Reading": "Okuma",
           "Writing": "Yazma", "Grammar review": "Dil Bilgisi Tekrarı", "Vocabulary and grammar review": "Kelime ve Dil Bilgisi Tekrarı"}

# Bölüm yönergesi → kısa Türkçe ad (sıra önemli: ilk eşleşen kazanır)
YONERGE = [
    (r"^(Remember|Grammar Focus)", None),  # konu özeti kutusu, bölüm sayılmaz
    (r"T \(True\)|True \(T\)|True or False|\bT or F\b", "doğru-yanlış"),
    (r"^Read\b.*\b(answer|choose|circle|complete|match)", "okuduğunu anlama"),
    (r"question tag", "onay soruları"),
    (r"\border\b|^Reorder|make (questions|sentences)\b", "cümle kurma"),
    (r"^Look at the pictures\.? (Circle|Choose|Drag|Write)|under each picture", "resimle kelime"),
    (r"^Match\b.*(Turkish|meaning)", "kelime anlamı eşleştirme"),
    (r"\bMatch\b", "eşleştirme"),
    (r"odd one out", "farklı olanı bulma"),
    (r"negative", "olumsuz cümle"),
    (r"^Rewrite\b", "cümleleri yeniden yazma"),
    (r"^(Fill|Complete)\b|\bcomplete\b", "boşluk doldurma"),
    (r"^(Circle|Choose|Tick|Underline)\b|\bCircle\b", "doğru seçeneği bulma"),
    (r"^(Write|Describe|Compare)\b", "yazma"),
    (r"^Answer\b", "soruları cevaplama"),
    (r"^Correct\b", "hata düzeltme"),
    (r".", "yazma"),  # "What do you…? Write three sentences." türü açık uçlu sorular
]


def duz(s):
    return re.sub(r"\s+", " ", H.unescape(re.sub(r"<[^>]+>", " ", s))).strip()


def buyuk_bas(s):
    # İngilizce kalıpla başlayan ad küçük harfle kalır: "am / is / are, …", "must / have to"
    if not s or re.match(r"(am|a|an|can|must|will|was|have|has|some|should|may|be|enjoy|like|prefer|would|because|when)(?![\wçğıöşü])", s):
        return s
    ilk = {"i": "İ", "ı": "I"}.get(s[0], s[0].upper())
    return ilk + s[1:]


def bolumler(h, bilinmeyen):
    adlar, n, ozet = [], 0, False
    for x in re.findall(r"<h3>(.*?)</h3>", h, re.S):
        y = re.sub(r"^[A-Z]\s+", "", duz(x))
        y = re.sub(r"^[^\w(]+", "", y).strip()
        for kalip, ad in YONERGE:
            if re.search(kalip, y, re.I):
                break
        else:
            ad = "alıştırma"
            bilinmeyen.add(y)
        if ad is None:
            ozet = True
            continue
        n += 1
        if ad not in adlar:
            adlar.append(ad)
    return n, adlar, ozet


def odak_adi(h, bilinmeyen):
    m = re.search(r'<div class="wfocus">(.*?)</div>', h, re.S)
    if not m:
        return "", ""
    ogeler = [x.strip() for x in re.sub(r"^Focus:\s*", "", duz(m.group(1))).split("·") if x.strip()]
    ogeler = [x for x in ogeler if x != "Workbook"]
    tur = ogeler[0] if ogeler and ogeler[0] in TUR_ADI else "karma"
    secilen = []
    for x in ogeler:
        if x not in SOZLUK:
            bilinmeyen.add(x)
        tr = SOZLUK.get(x, x)
        if tr and tr.lower() not in [s.lower() for s in secilen]:
            secilen.append(tr)
    ad = ""
    for s in secilen:
        aday = (ad + ", " + s) if ad else s
        if ad and len(aday) > 70:
            break
        ad = aday
    return buyuk_bas(ad), tur


def main():
    yol = os.path.join(VERI, "temalar.json")
    temalar = json.load(open(yol, encoding="utf-8"))
    bil_odak, bil_yon = set(), set()
    for t in temalar:
        gramer = {g.get("ws"): g for g in t.get("gramer", [])}
        for k in t["kagitlar"]:
            W = json.load(open(os.path.join(VERI, t["kod"], "ks", k["id"] + ".json"), encoding="utf-8"))
            h = W["html"].split('<div class="wpage"><div class="key">')[0]
            n, adlar, ozet = bolumler(h, bil_yon)
            if k["tur"] == "gr":
                no = int(re.sub(r"\D", "", k["id"]) or 0)
                g = gramer.get(no)
                ad = g["tr"] if g else k.get("alt", "")
                etiket = k["baslik"]
            else:
                ad, tur = odak_adi(h, bil_odak)
                etiket = k["baslik"] + " · " + TUR_ADI[tur]
            k["ad"] = ad
            k["etiket"] = etiket
            k["aciklama"] = (("Konu özeti + " if ozet else "") + f"{n} alıştırma: " + ", ".join(adlar)) if n else ""
    json.dump(temalar, open(yol, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    adsiz = sum(1 for t in temalar for k in t["kagitlar"] if not k["ad"])
    print(f"{sum(len(t['kagitlar']) for t in temalar)} kâğıt adlandırıldı; adsız: {adsiz}")
    if bil_odak:
        print("Sözlükte olmayan odak öğeleri (İngilizce gösterilecek):", *sorted(bil_odak), sep="\n  ")
    if bil_yon:
        print("Tanınmayan yönergeler ('alıştırma' denildi):", *sorted(bil_yon), sep="\n  ")
    return 0


if __name__ == "__main__":
    sys.exit(main())
