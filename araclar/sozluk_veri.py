"""📖 Sözlük verisi (19.12.2026, deneme: 5. sınıf). Çıktı: araclar/sozluk.json — seo_sayfalar.py bundan /sozluk/ sayfalarını kurar.

Kullanım:  python -I -X utf8 araclar/sozluk_veri.py [5 6 7 8]      (varsayılan: 5)

Kaynaklar:
  · Madde başları ve Türkçe anlamlar: calisma/veri/<s>-<t>/kelime.json (sitenin kendi kelime listeleri).
  · Kitapta geçtiği sayfa: D:\\Projelerim\\Open Ended Questions\\_kaynak\\kitap\\<s>.json (ders kitabı dökümü). Yalnız ünite sayfaları
    (ana, isinma, tekrar) sayılır; dijital hikâye, dinleme metni, oyun ve kitabın sözlüğü sayılmaz (kitap kuralı). Cümle yazılmaz, yalnız sayfa.
  · Okunuş: espeak-ng (İngiliz İngilizcesi), D:\\DevCache\\kokoro-venv içindeki phonemizer ile. Önbellek: araclar/sozluk_ipa.json.
  · Örnek cümle: Tatoeba (CC BY 2.0 FR), D:\\DevCache\\sozluk-kaynak\\tatoeba. Cümledeki öteki bütün kelimeler o sınıfın kitabında geçmeli.
"""
import bz2, json, os, re, subprocess, sys, collections

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VERI = os.path.join(KOK, "calisma", "veri")
KITAP = r"D:\Projelerim\Open Ended Questions\_kaynak\kitap"
TATOEBA = r"D:\DevCache\sozluk-kaynak\tatoeba"
KOKORO = r"D:\DevCache\kokoro-venv\Scripts\python.exe"
CIKTI = os.path.join(KOK, "araclar", "sozluk.json")
IPA_ON = os.path.join(KOK, "araclar", "sozluk_ipa.json")
FIIL = os.path.join(KOK, "araclar", "duzensiz_fiiller.json")
RET = os.path.join(KOK, "araclar", "sozluk_ornek_ret.json")   # elle / denetimle elenen Tatoeba cümle numaraları
YOK = os.path.join(KOK, "araclar", "sozluk_ornek_yok.json")   # uygun örnek bulunamayan maddeler: örneksiz kalır
SAYILAN = {"ana", "isinma", "tekrar"}

TUR = {"Nouns": "isim", "Verbs": "fiil", "Adjectives": "sıfat", "Phrases": "kalıp", "Useful Expressions": "ifade", "Task Words": "yönerge sözcüğü"}
DUZENSIZ_COGUL = {"child": "children", "man": "men", "woman": "women", "person": "people", "foot": "feet", "tooth": "teeth", "mouse": "mice", "fish": "fish",
                  "sheep": "sheep", "knife": "knives", "leaf": "leaves", "wife": "wives", "life": "lives", "shelf": "shelves", "half": "halves"}
SIFAT = {"good": ["better", "best"], "bad": ["worse", "worst"], "far": ["farther", "farthest", "further"], "many": ["more", "most"], "much": ["more", "most"]}
SESLI = "aeiou"


def tr_kucuk(s):
    return s.replace("I", "ı").replace("İ", "i").lower()


def bicimler(w, v2):
    """tek kelimenin kitapta arayacağımız çekimli hâlleri"""
    B = {w, w + "s", w + "'s"}
    if re.search(r"(s|x|z|ch|sh|o)$", w): B.add(w + "es")
    if w.endswith("y") and len(w) > 2 and w[-2] not in SESLI: B |= {w[:-1] + "ies", w[:-1] + "ied", w[:-1] + "ier", w[:-1] + "iest"}
    if w.endswith("e"): B |= {w + "d", w[:-1] + "ing", w + "r", w + "st"}
    else: B |= {w + "ed", w + "ing", w + "er", w + "est"}
    if re.search(r"[^aeiou][aeiou][bdgklmnprt]$", w) and len(w) <= 6: B |= {w + w[-1] + "ed", w + w[-1] + "ing", w + w[-1] + "er", w + w[-1] + "est"}
    if w.endswith("ie"): B.add(w[:-2] + "ying")
    if w.endswith("f"): B.add(w[:-1] + "ves")
    if w.endswith("fe"): B.add(w[:-2] + "ves")
    B |= set(v2.get(w, [])) | ({DUZENSIZ_COGUL[w]} if w in DUZENSIZ_COGUL else set()) | set(SIFAT.get(w, []))
    return B


def bas_temizle(en):
    """madde başından ayraç içini ve … sonrasını at: 'be good at (doing)' → 'be good at'"""
    s = re.sub(r"\([^)]*\)", " ", en)
    s = s.split("…")[0].split("...")[0]
    s = re.sub(r"\s+", " ", s).strip(" ,;:")
    if not re.match(r"an? (lot|little|few|bit|lot of)\b", s): s = re.sub(r"^(a|an) ", "", s)   # 'a ball' → 'ball'
    return s


ONSET = {"pl", "bl", "kl", "ɡl", "fl", "sl", "pr", "br", "tr", "dr", "kr", "ɡr", "fr", "θr", "ʃr", "sp", "st", "sk", "sm", "sn", "sw", "sl", "tw", "kw",
         "dw", "ɡw", "θw", "pj", "bj", "kj", "ɡj", "fj", "vj", "mj", "nj", "hj", "lj", "tj", "dj", "spr", "str", "skr", "spl", "skw", "spj", "skj"}


def ipa_duzelt(x):
    """espeak (phonemizer) çıktısını sözlük biçimine yaklaştırır: vurgu hece başına, ɹ → r, a → æ, ɛ → e"""
    x = x.replace("ɹ", "r").replace("ɛ", "e").replace("ᵻ", "ɪ")
    x = re.sub(r"a(?![ɪʊː])", "æ", x)
    x = x.replace("æɪ", "aɪ")
    sesli = set("iɪeæaʌɑɒɔʊuəɜoː")
    out = list(x); i = 0
    while i < len(out):
        if out[i] in "ˈˌ":
            j = i
            while j > 0 and out[j - 1] not in sesli and out[j - 1] not in " ˈˌ": j -= 1
            kume = "".join(out[j:i]).replace("tʃ", "C").replace("dʒ", "J")
            k = len(kume)
            while k > 1 and kume[-k:] not in ONSET: k -= 1
            bas = i - len(kume[-k:].replace("C", "tʃ").replace("J", "dʒ")) if k else i
            if j < i and bas < i:
                isaret = out.pop(i); out.insert(bas, isaret)
        i += 1
    return "".join(out)


def kitap_sayfalari(sinif):
    L = json.load(open(os.path.join(KITAP, f"{sinif}.json"), encoding="utf-8"))
    S = []
    for p in L:
        if p.get("kaynak") not in SAYILAN: continue
        metin = re.sub(r"[\u2019`´]", "'", p["metin"])
        metin = re.sub(r"-\s*\n\s*", "", metin)          # satır sonunda bölünmüş kelime
        metin = " " + re.sub(r"\s+", " ", metin).lower() + " "
        S.append((p["tema"], p["sayfa"], metin))
    return S


def ipa_al(sozler):
    on = json.load(open(IPA_ON, encoding="utf-8")) if os.path.exists(IPA_ON) else {}
    eksik = [s for s in sozler if s not in on]
    if eksik:
        betik = ("import sys,json,os\nimport espeakng_loader as L\nfrom phonemizer.backend.espeak.wrapper import EspeakWrapper\n"
                 "EspeakWrapper.set_library(L.get_library_path()); os.environ['ESPEAK_DATA_PATH']=L.get_data_path()\n"
                 "from phonemizer.backend import EspeakBackend\nb=EspeakBackend('en-gb',with_stress=True)\n"
                 "S=json.load(sys.stdin); print(json.dumps(dict(zip(S,[x.strip() for x in b.phonemize(S)])),ensure_ascii=False))\n")
        r = subprocess.run([KOKORO, "-I", "-X", "utf8", "-c", betik], input=json.dumps(eksik), capture_output=True, text=True, encoding="utf-8")
        if r.returncode: sys.exit("espeak: " + r.stderr[-800:])
        on.update(json.loads(r.stdout.strip().splitlines()[-1]))
        json.dump(on, open(IPA_ON, "w", encoding="utf-8"), ensure_ascii=False, indent=0, sort_keys=True)
    return on


def tatoeba():
    """[(en_id, en, tr_id, tr)] kısa cümleler"""
    def oku(ad):
        D = {}
        with bz2.open(os.path.join(TATOEBA, ad), "rt", encoding="utf-8") as f:
            for satir in f:
                i, _, s = satir.rstrip("\n").split("\t", 2)
                D[int(i)] = s
        return D
    if not os.path.exists(os.path.join(TATOEBA, "eng-tur_links.tsv.bz2")):
        print("! Tatoeba yok: örnek cümlesiz"); return []
    en, tr = oku("eng_sentences.tsv.bz2"), oku("tur_sentences.tsv.bz2")
    C = []
    try:
        with bz2.open(os.path.join(TATOEBA, "eng-tur_links.tsv.bz2"), "rt", encoding="utf-8") as f:
            for satir in f:
                a, b = map(int, satir.split())
                if a in en and b in tr and len(en[a].split()) <= 9: C.append((a, en[a], b, tr[b]))
    except EOFError:
        print("! Tatoeba bağlantı dosyası yarım (indirme bitmemiş): örnek cümlesiz"); return []
    return C


def main():
    siniflar = [int(x) for x in sys.argv[1:]] or [5]
    temalar = {t["kod"]: t for t in json.load(open(os.path.join(VERI, "temalar.json"), encoding="utf-8"))}
    v2 = collections.defaultdict(list)
    for f in json.load(open(FIIL, encoding="utf-8")):
        v2[f["v1"]] += [x.strip() for x in f["v2"].split("/")]
    M = {}   # anahtar → madde
    for kod, t in sorted(temalar.items(), key=lambda x: (x[1]["sinif"], x[1]["no"])):
        if t["sinif"] not in siniflar: continue
        for c in json.load(open(os.path.join(VERI, kod, "kelime.json"), encoding="utf-8")):
            for en, tr in c["words"]:
                bas = bas_temizle(en)
                if not bas or not re.search(r"[a-z]", bas, re.I) or re.search(r"[/→0-9]|[^\x00-\x7f’]", bas): continue
                k = bas.lower().rstrip(".!?").replace("’", "'")
                m = M.setdefault(k, {"k": k, "en": bas, "tr": [], "tur": "", "sinif": set(), "tema": [], "kat": set()})
                for parca in re.split(r"\s*[;,]\s*", tr):
                    if parca and parca.lower() not in (x.lower() for x in m["tr"]): m["tr"].append(parca)
                if TUR.get(c["cat"]) and not m["tur"]: m["tur"] = TUR[c["cat"]]
                m["sinif"].add(t["sinif"]); m["kat"].add(c["cat"])
                if kod not in m["tema"]: m["tema"].append(kod)
    # 📕 kitapta geçtiği sayfalar
    sayfalar = {s: kitap_sayfalari(s) for s in (5, 6, 7, 8)}   # kelime hangi sınıfın listesinde olursa olsun, dört kitapta da aranır
    for k0, m in M.items():
        k = k0.replace("’", "'")
        if " " in k:
            desen = re.compile(r"(?<![a-z'])" + re.escape(k).replace(r"\ ", r"\s+") + r"(?![a-z])")
        else:
            desen = re.compile(r"(?<![a-z'])(" + "|".join(sorted(map(re.escape, bicimler(k, v2)), key=len, reverse=True)) + r")(?![a-z])")
        m["kitap"] = []
        for s in sorted(sayfalar):
            yer = collections.defaultdict(list)
            for tema, sf, metin in sayfalar[s]:
                if desen.search(metin): yer[str(tema)].append(sf)
            for tema in sorted(yer, key=lambda x: (x == "R", int(x) if x.isdigit() else 0)):
                m["kitap"].append({"sinif": s, "tema": tema, "sayfa": sorted(set(yer[tema]))})
    # 🔊 okunuş
    ipa = ipa_al(sorted({m["en"] for m in M.values()}))
    for m in M.values(): m["ipa"] = ipa_duzelt(ipa.get(m["en"], ""))
    # 💬 örnek cümle (Tatoeba): öteki kelimelerin hepsi sınıfın kitabında geçmeli
    C = tatoeba()
    if C:
        # öğrencinin bildiği kelimeler: kelimenin ilk geçtiği sınıfa kadarki kitaplar (6. sınıf kelimesi → 5 + 6. sınıf kitabı)
        bilinen_s = {}
        b = {"i", "a"}
        for s in (5, 6, 7, 8):
            for _, _, metin in sayfalar[s]: b |= set(re.findall(r"[a-z]+(?:'[a-z]+)?", metin))
            bilinen_s[s] = set(b)
        UYGUNSUZ = re.compile(r"\b(kill\w*|die[sd]?|dying|dead|death|gun|guns|blood\w*|drunk|beer|wine|alcohol\w*|cigarette\w*|smok\w+|hate[sd]?|stupid|idiot\w*|"
                              r"sex\w*|kiss\w*|naked|war|murder\w*|suicide|prison|steal\w*|stole|lie|lies|lied|ugly|fat|crazy|shut|damn|hell|attack\w*|fight\w*|"
                              r"in love|girlfriend|boyfriend|marr(y|ied|iage)|religio\w*|pray\w*|god|danger\w*)\b", re.I)
        cumle_soz = [(c, re.findall(r"[a-z]+(?:'[a-z]+)?", c[1].lower())) for c in C
                     if not re.search(r"\b(Tom|Mary|Mennad|Sami|Layla)\b", c[1]) and not UYGUNSUZ.search(c[1])]
        dizin = collections.defaultdict(list)
        for c, sz in cumle_soz:
            if 3 <= len(sz) <= 9 and c[1][:1].isupper() and c[1][-1] in ".?!":
                for w in set(sz): dizin[w].append((c, sz))
        kullanilan = collections.Counter()
        ret = set(json.load(open(RET, encoding="utf-8"))) if os.path.exists(RET) else set()
        duzelt = json.load(open(os.path.join(KOK, "araclar", "sozluk_ornek_duzelt.json"), encoding="utf-8"))
        DUR = {"bir", "ve", "ile", "için", "gibi", "çok", "daha", "en", "bu", "şu", "o", "ne", "mi", "da", "de"}
        def kokler(m):
            K = set()
            for anlam in m["tr"]:
                for w in re.findall(r"[a-zçğıöşüâî]+", tr_kucuk(anlam)):
                    if w in DUR: continue
                    w = re.sub(r"(mak|mek)$", "", w) if len(w) > 5 else w
                    K.add(w[:5] if len(w) > 5 else w[:max(3, len(w) - 1)] if len(w) > 3 else w)
            return K
        yok = set(json.load(open(YOK, encoding="utf-8"))) if os.path.exists(YOK) else set()
        for k, m in M.items():
            if k in yok: continue
            kk = kokler(m)
            bilinen = bilinen_s[min(m["sinif"])]
            parca = k.split()
            bic = {k} if len(parca) > 1 else bicimler(k, v2)
            aday = []
            havuz = dizin.get(parca[0], []) if len(parca) > 1 else [x for b in bic for x in dizin.get(b, [])]
            for c, sz in havuz:
                if c[0] in ret: continue
                metin = " " + " ".join(sz) + " "
                if len(parca) > 1 and f" {k} " not in metin: continue
                yabanci = [w for w in sz if w not in bilinen and w not in bic and w not in parca]
                if yabanci: continue
                trs = tr_kucuk(c[3])
                if not kk or not any(x in trs for x in kk) or re.search(r"aşı[kğ]|âşı[kğ]", trs): continue   # çeviride kelimenin Türkçe anlamı geçmeli (deyimsel çeviriler elenir)
                puan = abs(len(sz) - 6) + 2 * kullanilan[c[0]] + (0 if any(w == k for w in sz) else 1)
                aday.append((puan, len(c[3]), c))
            if aday:
                aday.sort(key=lambda x: (x[0], x[1], x[2][0]))
                c = aday[0][2]; kullanilan[c[0]] += 1
                m["ornek"] = {"en": c[1], "tr": c[3], "id": c[0]}
                if str(c[0]) in duzelt: m["ornek"].update(duzelt[str(c[0])], duz=1)   # dili düzeltilmiş cümle (sayfada belirtilir)
    cikti = []
    for k, m in sorted(M.items(), key=lambda x: x[0]):
        m["sinif"] = sorted(m["sinif"]); m["kat"] = sorted(m["kat"]); m["tr"] = m["tr"][:4]
        cikti.append(m)
    json.dump(cikti, open(CIKTI, "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    n_k = sum(1 for m in cikti if m["kitap"]); n_o = sum(1 for m in cikti if m.get("ornek"))
    print(f"{len(cikti)} madde · kitapta sayfası bulunan {n_k} · örnek cümleli {n_o}")


if __name__ == "__main__":
    main()
