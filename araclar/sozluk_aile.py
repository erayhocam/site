"""👪 Sözlüğe "kelime ailesi" ve "birlikte kullanılır" kutuları (öneri Y9, 20.12.2026).

Girdi: araclar/sozluk.json (MEB ders kitaplarından 4.051 madde). Çıktı: araclar/sozluk_aile.json
  {madde_k: {"aile": [k, …], "birlikte": [k, …]}}
- Aile: tek kelimelik maddeler arasında ek kurallarıyla (help → helpful, happy → happiness, kind → unkind) bağ kurulur.
  Yalnız sözlükte olan (= kitapta geçen) biçimler gösterilir; kitapta olmayan türev uydurulmaz.
  Yanlış eşleşmeler (flower ≠ flow + -er) AYIRMA listesine yazılır.
- Birlikte: kelimeyle kurulan çok kelimelik maddeler (take → take part in, take photos; school → school bus).
Seo üreticisi (seo_sayfalar.py soz_govde) bu dosyayı okur; sözlük değişince bu betiği yeniden çalıştır.
  python -I araclar/sozluk_aile.py            → json'u yazar
  python -I araclar/sozluk_aile.py --ornek    → denetim için aile listesini yazdırır
"""
import json, os, re, sys

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VERI = os.path.join(KOK, "araclar", "sozluk.json")
CIKTI = os.path.join(KOK, "araclar", "sozluk_aile.json")

# (ek, türev türü): türetilen kelimenin sözcük türü bilinip uyuşmuyorsa bağ kurulmaz ('' = bilinmiyor, kabul)
EKLER = [
    ("fully", "sıfat|"), ("ful", "sıfat"), ("less", "sıfat"), ("ness", "isim"), ("ment", "isim"), ("ation", "isim"), ("ition", "isim"),
    ("tion", "isim"), ("sion", "isim"), ("ion", "isim"), ("ity", "isim"), ("ance", "isim"), ("ence", "isim"),
    ("er", "isim"), ("or", "isim"), ("ist", "isim"), ("ian", "isim"), ("ily", ""), ("ly", ""), ("y", "sıfat"),
    ("able", "sıfat"), ("ible", "sıfat"), ("ous", "sıfat"), ("ive", "sıfat"), ("al", "sıfat"), ("ic", "sıfat"), ("ish", "sıfat"),
    ("ing", "sıfat|isim"), ("ed", "sıfat"), ("en", "fiil|sıfat"),
]
ONEKLER = ["un", "dis", "im", "in", "ir", "il", "re", "non"]
# -er / -or / -ing / -ed ile yalnız fiilden türeyen (teacher ← teach, boring ← bore); isim kökünden olmaz (corner ≠ corn)
FIIL_EKI = {"er", "or", "ing", "ed", "ment", "able", "ible", "ive", "ation", "ition", "tion", "sion", "ion", "ance", "ence"}

# Ek kuralının yakaladığı ama aynı aileden olmayan çiftler (türev, kök); denetimde bulundukça eklenir
AYIRMA = {
    ("flower", "flow"), ("corner", "corn"), ("butter", "butt"), ("tower", "tow"), ("number", "numb"), ("letter", "let"),
    ("hamster", "ham"), ("finger", "fin"), ("partly", "part"), ("lately", "late"), ("hardly", "hard"), ("really", "real"),
    ("nearly", "near"), ("only", "on"), ("early", "ear"), ("family", "fam"), ("sunday", "sun"), ("monday", "mon"),
    ("planet", "plan"), ("market", "mark"), ("carpet", "carp"), ("ticket", "tick"), ("pocket", "pock"), ("rocket", "rock"),
    ("island", "is"), ("person", "pers"), ("lesson", "less"), ("season", "seas"), ("reason", "reas"), ("garden", "gard"),
    ("chicken", "chick"), ("kitchen", "kitch"), ("listen", "list"), ("often", "oft"), ("open", "op"), ("seven", "sev"),
    ("country", "count"), ("history", "hist"), ("story", "stor"), ("puppy", "pup"), ("busy", "bus"), ("lady", "lad"),
    ("candy", "can"), ("party", "part"), ("city", "cit"), ("army", "arm"), ("belly", "bell"), ("jelly", "jell"),
    ("bully", "bull"), ("holly", "holl"), ("ready", "read"), ("heavy", "heav"), ("worry", "wor"), ("hobby", "hob"),
    ("station", "stat"), ("nation", "nat"), ("mention", "ment"), ("question", "quest"), ("onion", "on"), ("lion", "li"),
    ("million", "mill"), ("billion", "bill"), ("opinion", "opin"), ("fashion", "fash"), ("cousin", "cous"),
    ("reality", "real"), ("ability", "abil"), ("important", "import"), ("interesting", "interest"), ("ring", "r"),
    ("thing", "th"), ("king", "k"), ("evening", "even"), ("morning", "morn"), ("ceiling", "ceil"), ("pudding", "pudd"),
    ("wedding", "wed"), ("bed", "b"), ("red", "r"), ("shed", "sh"), ("sled", "sl"), ("naked", "nak"), ("hundred", "hund"),
    ("biscuit", "bisc"), ("medal", "med"), ("metal", "met"), ("animal", "anim"), ("hospital", "hospit"), ("capital", "capit"),
    ("normal", "norm"), ("final", "fin"), ("rival", "riv"), ("total", "tot"), ("pedal", "ped"), ("petal", "pet"),
    ("music", "mus"), ("topic", "top"), ("comic", "com"), ("panic", "pan"), ("picnic", "picn"), ("traffic", "traff"),
    ("polish", "pol"), ("finish", "fin"), ("dish", "d"), ("fish", "f"), ("wish", "w"), ("rubbish", "rubb"), ("english", "engl"),
    ("spanish", "span"), ("radish", "rad"), 
    ("discuss", "cuss"), ("display", "play"), 
    ("insect", "sect"), ("inside", "side"), ("invite", "vite"), ("invent", "vent"), ("injure", "jure"), ("income", "come"),
    ("include", "clude"), ("ink", "k"), ("into", "to"), ("inch", "ch"),
    ("ill", "l"), ("image", "age"), ("impress", "press"), ("important", "portant"), ("improve", "prove"),
    ("remote", "mote"), ("report", "port"), ("reply", "ply"), ("rest", "st"), ("read", "ad"), ("real", "al"),
    ("relax", "lax"), ("repair", "pair"), ("recipe", "cipe"), ("remember", "member"), ("result", "sult"), ("reserve", "serve"),
    ("respect", "spect"), ("record", "cord"), ("receive", "ceive"), ("recycle", "cycle"),
    ("reduce", "duce"), ("refuse", "fuse"), ("remove", "move"), ("rescue", "scue"), ("research", "search"),
    ("restaurant", "staurant"), ("uncle", "cle"),
    ("under", "der"), ("unit", "it"), ("universe", "iverse"), ("university", "iversity"), ("unique", "ique"), ("uniform", "iform"),
}
AYIRMA = {x for x in AYIRMA if x}
# 20.12.2026 denetim: anlamı ayrılmış ya da yalnız yazılışı benzeyenler
AYIRMA |= {("apartment", "apart"), ("business", "busy"), ("career", "care"), ("comment", "come"), ("curly", "cure"), ("fatal", "fat"),
           ("inform", "form"), ("mission", "miss"), ("passion", "pass"), ("probable", "probe"), ("resolution", "solution"),
           ("resort", "sort"), ("resource", "source"), ("retired", "tired"), ("return", "turn"), ("shower", "show"), ("tiny", "tin"),
           ("university", "universe"), ("likely", "like"), ("poster", "post"), ("jumper", "jump"), ("starter", "start"),
           ("drawer", "draw"), ("flipper", "flip"), ("discover", "cover"), ("recreation", "creation"), ("recreation", "create")}
# Kuralın bulamadığı ama kitapta birlikte geçen düzensiz türevler (türev, kök)
EKLE = [("ability", "able"), ("choice", "choose"), ("death", "die"), ("dead", "die"), ("success", "succeed"), ("successful", "success"),
        ("height", "high"), ("length", "long"), ("width", "wide"), ("strength", "strong"), ("knowledge", "know"),
        ("speech", "speak"), ("flight", "fly"), ("sale", "sell"), ("gift", "give"), ("life", "live"), ("lively", "live"),
        ("truth", "true"), ("growth", "grow"), ("belief", "believe"), ("proof", "prove"), ("loss", "lose"),
        ("decision", "decide"), ("explanation", "explain"), ("pronunciation", "pronounce"), ("description", "describe"),
        ("invitation", "invite"), ("introduction", "introduce"), ("production", "produce"), ("pollution", "pollute"),
        ("energetic", "energy"), ("scientist", "science"), ("scientific", "science"), ("historical", "history"),
        ("historic", "history"), ("musician", "music"), ("musical", "music"), ("poem", "poet"), ("poetry", "poet"),
        ("anger", "angry"), ("hunger", "hungry"), ("beauty", "beautiful"), ("famous", "fame"), ("danger", "dangerous"),
        ("adventure", "adventurous"), ("difference", "different"), ("importance", "important"), ("silence", "silent"),
        ("confidence", "confident"), ("patience", "patient"), ("absence", "absent"), ("presence", "present")]

UNLU = "aeiou"


def kokler(w):
    """w'den ek atılarak çıkabilecek kök adayları: [(kök, ek), …]"""
    adaylar = []
    for ek, _ in EKLER:
        if not w.endswith(ek) or len(w) - len(ek) < 3: continue
        b = w[: -len(ek)]
        c = [b, b + "e"]
        if len(b) >= 4 and b[-1] == b[-2] and b[-1] not in UNLU + "ls": c.append(b[:-1])   # running → run, swimmer → swim
        if b.endswith("i"): c.append(b[:-1] + "y")                                     # happiness → happy, easily → easy
        if ek in ("ly", "ily") and b.endswith("l"): c.append(b + "e")                   # gently → gentle
        if ek == "ation": c += [b + "e", b]                                              # preparation → prepare
        if ek in ("ance", "ence"): c += [b + "ant", b + "ent"]
        if ek == "y" and b.endswith("y") is False: pass
        for k in c: adaylar.append((k, ek))
    for on in ONEKLER:
        if w.startswith(on) and len(w) - len(on) >= 3: adaylar.append((w[len(on):], on + "-"))
    return adaylar


def tur_uyar(tur, izin):
    return not tur or not izin or tur in izin.split("|")


def hesapla(M):
    tek = {}
    for m in M:
        k = m["k"].lower()
        if re.fullmatch(r"[a-z]+", k): tek.setdefault(k, m)
    sayfali = {m["k"] for m in M if m["kitap"] or m.get("ornek")}
    ebeveyn = {}

    def bul(x):
        while ebeveyn.get(x, x) != x: x = ebeveyn[x]
        return x

    def birlestir(a, b):
        ra, rb = bul(a), bul(b)
        if ra != rb: ebeveyn[ra] = rb

    izinler = dict(EKLER)
    for w, m in tek.items():
        for kok, ek in kokler(w):
            if kok == w or kok not in tek or (w, kok) in AYIRMA: continue
            km = tek[kok]
            if ek.endswith("-"):   # önek: tür aynı kalır (kind → unkind)
                if m["tur"] and km["tur"] and m["tur"] != km["tur"]: continue
            else:
                if not tur_uyar(m["tur"], izinler.get(ek, "")): continue
                if ek in FIIL_EKI and km["tur"] and km["tur"] != "fiil": continue
                if len(kok) < 3: continue
            birlestir(w, kok)
    for a, b in EKLE:
        if a in tek and b in tek: birlestir(a, b)
    gruplar = {}
    for w in tek: gruplar.setdefault(bul(w), []).append(w)
    sonuc = {}
    for g in gruplar.values():
        if len(g) < 2: continue
        g = sorted(g, key=lambda x: (len(x), x))
        for w in g:
            diger = [x for x in g if x != w and tek[x]["k"] in sayfali]
            if diger and tek[w]["k"] in sayfali: sonuc.setdefault(tek[w]["k"], {})["aile"] = [tek[x]["k"] for x in diger][:10]
    # 🔗 birlikte kullanılır: kelimeyle başlayan (öncelikli) ya da kelimeyi içeren çok kelimelik maddeler
    # yalnız kısa kalıplar (en çok 4 kelime); cümle ve soru biçimindekiler (I need some help…) kalıp sayılmaz
    ZAMIR = {"i", "you", "he", "she", "we", "they", "me", "my", "your", "his", "her", "our", "their", "it's", "i'm", "don't", "can", "do", "does"}
    cok = [m["k"] for m in M if " " in m["k"] and m["k"] in sayfali and len(m["k"].split()) <= 4 and "?" not in m["k"]
           and not (set(m["k"].lower().split()) & ZAMIR)]
    for w, m in tek.items():
        if m["k"] not in sayfali or len(w) < 2 or w in ("a", "an", "the", "to", "of", "in", "on", "at", "is", "it", "be", "and", "or", "for", "my", "your"): continue
        bas = [p for p in cok if p.lower().startswith(w + " ")]
        ic = [p for p in cok if re.search(rf"(?<![a-z']){re.escape(w)}(?:s|es)?(?![a-z'])", p.lower()) and p not in bas]
        liste = []
        for p in bas + ic:   # tekil-çoğul tekrarı yok: school club / school clubs, take a risk / take risks
            t = re.sub(r"(es|s)\b", "", re.sub(r"\b(a|an|the) ", "", p.lower()))
            if t not in {re.sub(r"(es|s)\b", "", re.sub(r"\b(a|an|the) ", "", x.lower())) for x in liste}: liste.append(p)
        liste = liste[:12]
        if liste: sonuc.setdefault(m["k"], {})["birlikte"] = liste
    return sonuc


def main():
    M = json.load(open(VERI, encoding="utf-8"))
    S = hesapla(M)
    if "--ornek" in sys.argv:
        gor = set()
        for k, v in sorted(S.items()):
            if "aile" in v:
                g = tuple(sorted([k] + v["aile"]))
                if g not in gor: gor.add(g); print(" · ".join(g))
        print("aile grubu:", len(gor), "| birlikte kutusu olan madde:", sum(1 for v in S.values() if "birlikte" in v))
        return
    json.dump(S, open(CIKTI, "w", encoding="utf-8", newline="\n"), ensure_ascii=False, indent=0, sort_keys=True)
    print(f"sozluk_aile.json: {sum(1 for v in S.values() if 'aile' in v)} maddede aile, {sum(1 for v in S.values() if 'birlikte' in v)} maddede birlikte kutusu")


if __name__ == "__main__":
    main()
