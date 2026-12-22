"""Çalışma kâğıtlarına anlaşılır ad ve açıklama verir (calisma/veri/temalar.json → kagitlar[]).

calisma_aktar.py'den SONRA çalıştırılır (o, temalar.json'u yeniden yazar):
    python araclar/calisma_aktar.py && python araclar/kagit_adlari.py && python araclar/seo_sayfalar.py

Her kâğıda üç alan eklenir (ks/*.json'a dokunulmaz → PDF'ler yeniden üretilmez):
  ad        konu adı          ör. "Olmak Fiili: am / is / are", "Okuldaki kişiler ve yerler, okul kulüpleri"
  etiket    numara + tür      ör. "Çalışma Kâğıdı 2 · Kelimeler"
  aciklama  bölümlerin özeti  ör. "Konu özeti + 4 alıştırma: eşleştirme, boşluk doldurma, cümle kurma, doğru-yanlış"
"baslik" (Çalışma Kâğıdı N) olduğu gibi kalır; ad bulunamazsa sayfalar onu gösterir.
Liste sayfası için ayrıca: cesit (renk/simge/süzgeç), n (alıştırma sayısı), bolum (bölüm adları), ozet, yeni (Worksheet 5–8)
ve kapak: kâğıdın 3 resminden küçük kapak resmi → calisma/veri/<tema>/kapak/<id>.jpg (dil bilgisi kâğıtlarında resim yok).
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
           "Writing": "Yazma", "Grammar review": "Dil Bilgisi Tekrarı", "Vocabulary and grammar review": "Kelime ve Dil Bilgisi Tekrarı",
           # Worksheet 5–8 (07.12.2026, yeni tarz bölümler): odak satırı "New style · <tür> · …" diye başlar
           "Picture words": "Resimli Kelimeler", "Picture stories": "Resimli Hikâyeler", "Real life": "Gerçek Hayat Metinleri",
           "Think and play": "Düşün ve Oyna"}

# Worksheet 5–8 yeni tarz bölümler: yalnız "Focus: New style" kâğıtlarında ve YONERGE'den önce bakılır
# (eski kâğıtlardaki "Read the notice and answer…" gibi yönergeler eski adlarını korusun)
YONERGE_YENI = [
    (r"crossword", "bulmaca"),
    (r"^Look and write the words", "resimle kelime yazma"),
    (r"\bcomic\b", "çizgi roman"),
    (r"^Put the pictures in order", "resimli hikâye sıralama"),
    (r"^Picture detective", "resim dedektifi"),
    (r"^Look and read and write", "bak-oku-yaz"),
    (r"^Who is who", "kim kim?"),
    (r"^Look at the chart", "grafik okuma"),
    (r"^Read the messages\. Put", "mesajlaşma"),
    (r"^Read and find\. Tap the picture", "resimde bulma"),
    (r"^Put the cards in the correct group", "gruplama"),
    (r"mind map", "akıl haritası"),
    (r"^Code breaker", "şifre çözme"),
    (r"^Find and fix", "hata bulup düzeltme"),
    (r"^Review Corner", "eski temaların tekrarı"),
    (r"Write the words for the pictures", "resimli metin"),
    (r"fill in the (form|recipe card)", "form doldurma"),
    (r"Read and put the .* in the boxes", "harita okuma"),
    (r"^Read the (poster|notice|timetable|menu|invitation|ticket|TV |e-mail|phone message|recipe note|chore chart|timeline|"
     r"sports programme|food festival|weather)", "gerçek hayat metni"),
]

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
    kaliplar = (YONERGE_YENI + YONERGE) if re.search(r'class="wfocus">\s*Focus:\s*New style', h) else YONERGE
    for x in re.findall(r"<h3>(.*?)</h3>", h, re.S):
        y = re.sub(r"^[A-Z]\s+", "", duz(x))
        y = re.sub(r"^[^\w(]+", "", y).strip()
        for kalip, ad in kaliplar:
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
    m = re.search(r'<div(?: hidden)? class="wfocus">(.*?)</div>', h, re.S)
    if not m:
        return "", ""
    metin = re.sub(r"^Focus:\s*", "", duz(m.group(1)))
    metin = re.sub(r"Find and fix \(.*\)", "Find and fix", metin)   # parantez içindeki konular da "·" ile ayrılıyor
    ogeler = [x.strip() for x in metin.split("·") if x.strip()]
    ogeler = [x for x in ogeler if x != "Workbook"]
    if ogeler and ogeler[0] == "New style":   # Worksheet 5–8: "New style · Picture words · <konular>"
        ogeler = ogeler[1:]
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


# Liste sayfasındaki renk/simge/süzgeç için kısa tür kodu (calisma.js → CESIT)
CESIT = {"karma": "karma", "Vocabulary": "kelime", "Grammar": "dilbilgisi", "Reading": "okuma", "Writing": "yazma",
         "Grammar review": "dilbilgisi", "Vocabulary and grammar review": "karma", "Picture words": "resimli",
         "Picture stories": "hikaye", "Real life": "gercek", "Think and play": "oyun"}


def kapak_uret(kod, k, h):
    """Kâğıdın farklı bölümlerinden 3 resimle küçük kapak (480×160 JPEG): calisma/veri/<kod>/kapak/<id>.jpg.
    Resmi olmayan kâğıtta (dil bilgisi kâğıtları) kapak yok → False."""
    from PIL import Image
    secilen = []
    for parca in re.split(r"<h3>", h)[1:] + [h]:        # önce her bölümün ilk resmi, sonra kalanlar
        for src in re.findall(r'<img[^>]+src="/calisma/veri/([^"]+)"', parca):
            if src not in secilen:
                secilen.append(src)
                if parca is not h:
                    break
        if len(secilen) >= 3:
            break
    secilen = secilen[:3]
    if not secilen:
        return False
    K, G = 160, 6                                      # karo boyu ve aradaki boşluk (2x ekran için)
    tuval = Image.new("RGB", (3 * K + 2 * G, K), "white")
    x0 = (tuval.width - (len(secilen) * K + (len(secilen) - 1) * G)) // 2
    for i, s in enumerate(secilen):
        im = Image.open(os.path.join(VERI, s.replace("/", os.sep))).convert("RGB")
        a = min(im.size)
        im = im.crop(((im.width - a) // 2, (im.height - a) // 2, (im.width + a) // 2, (im.height + a) // 2)).resize((K, K), Image.LANCZOS)
        tuval.paste(im, (x0 + i * (K + G), 0))
    hedef = os.path.join(VERI, kod, "kapak")
    os.makedirs(hedef, exist_ok=True)
    tuval.save(os.path.join(hedef, k["id"] + ".jpg"), "JPEG", quality=72, optimize=True, progressive=True)
    return True


def main():
    yol = os.path.join(VERI, "temalar.json")
    temalar = json.load(open(yol, encoding="utf-8"))
    bil_odak, bil_yon = set(), set()
    kapakli = 0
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
                cesit = "dilbilgisi"
            else:
                ad, tur = odak_adi(h, bil_odak)
                etiket = k["baslik"] + " · " + TUR_ADI[tur]
                cesit = CESIT[tur]
            k["ad"] = ad
            k["etiket"] = etiket
            k["aciklama"] = (("Konu özeti + " if ozet else "") + f"{n} alıştırma: " + ", ".join(adlar)) if n else ""
            # liste sayfası (calisma.js temaGoster) için yapılı alanlar
            k["cesit"] = cesit
            k["n"] = n
            k["bolum"] = adlar
            k.pop("ozet", None)
            if ozet:
                k["ozet"] = 1
            if re.search(r'class="wfocus">\s*Focus:\s*New style', h):
                k["yeni"] = 1
            if k["tur"] != "gr" and kapak_uret(t["kod"], k, h):
                k["kapak"] = 1
                kapakli += 1
    json.dump(temalar, open(yol, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    adsiz = sum(1 for t in temalar for k in t["kagitlar"] if not k["ad"])
    print(f"{sum(len(t['kagitlar']) for t in temalar)} kâğıt adlandırıldı; adsız: {adsiz}; kapak: {kapakli}")
    if bil_odak:
        print("Sözlükte olmayan odak öğeleri (İngilizce gösterilecek):", *sorted(bil_odak), sep="\n  ")
    if bil_yon:
        print("Tanınmayan yönergeler ('alıştırma' denildi):", *sorted(bil_yon), sep="\n  ")
    return 0


if __name__ == "__main__":
    sys.exit(main())
