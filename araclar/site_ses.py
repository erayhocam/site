"""🔊 Sitede okunan İngilizce metinlerin kayıtları (27.12.2026). Oyunlarınki ayrı: oyun_ses.py. Çalan: ortak/ses.js
Kaynak: sayfalardaki data-ses'siz data-soyle="…" + calisma/veri/*/kelime.json. Sözlükte kaydı olan atlanır.
Yeni sayfa / kelime eklenince (seo_sayfalar.py'den SONRA) çalıştır:
  python -I -X utf8 araclar/site_ses.py             eksikleri Kokoro ile üretir, ses/liste.json'u yazar
  <whisper venv>/python.exe -I -X utf8 araclar/site_ses.py --denetle     yeni kayıtları dinleyip metinle karşılaştırır (tek süreç)
  <whisper venv>/python.exe -I -X utf8 araclar/site_ses.py --onar        yanlış duyulanları ve Türkçe adlıları tur tur başka sesle dener; yalnız doğru duyulan yerine geçer
  python -I -X utf8 araclar/site_ses.py --sina      yalnız sayar: kaydı eksik metin var mı"""
import glob, html, json, os, re, shutil, sys
from concurrent.futures import ThreadPoolExecutor
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import oyun_ses as O
KOK = O.KOK; SOZ = O.SOZ; CIKTI = os.path.join(KOK, "ses"); O.GECICI = GECICI = r"D:\DevCache\site-ses-wav"; ESKI = O.CIKTI; O.CIKTI = CIKTI
METIN = os.path.join(KOK, "araclar", "site_ses.json")   # {özet: metin}
ATLA = {"calisma", "araclar", "sozluk-ses", "ses", ".git", "node_modules"}
TR = str.maketrans("çğıöşüâîûé", "cgiosuaiue")


def sade(m): m = re.sub(r"\s+", " ", re.sub("[’‘]", "'", m)).strip(); return re.sub(r"\s+", " ", re.sub(r"\(.*?\)", " ", m)).strip() or m
def adres(m): return re.sub(r"[^a-z0-9]+", "-", m.lower().translate(TR).replace("&", " and ").replace("'", "")).strip("-")
def ozet(m):
    h, b, s = 2166136261, m.encode("utf-16-le"), ""
    for i in range(0, len(b), 2): h = ((h ^ (b[i] | b[i + 1] << 8)) * 16777619) & 0xFFFFFFFF
    while h: h, r = divmod(h, 36); s = "0123456789abcdefghijklmnopqrstuvwxyz"[r] + s
    return s or "0"
def okunan(m):
    """Seslendirilecek metin: ok, tire, eğik çizgi ve boşluk noktaları virgül olur"""
    m = re.sub(r"[^\w\s.,?!'\"“”:;&%+€$£°()/…→·–—-]", " ", m)   # ↘ ⭐ gibi işaretler okunmaz
    m = re.sub(r"\.{3}|…", ",", m); m = re.sub(r"\s*(?:→|·|/|\s[–—-]\s)\s*", ", ", m)
    m = re.sub(r"\s*,(?:\s*,)*", ",", m); m = re.sub(r"([.?!]),", r"\1", m); m = re.sub(r",\s*([.?!])", r"\1", m)
    return re.sub(r",(?=\S)", ", ", re.sub(r"\s+", " ", m)).strip(" ,")


def metinler():
    U = set()
    def oku(f): return re.findall(r'data-soyle="([^"]*)"(?! data-ses=)', open(f, encoding="utf-8", errors="replace").read())
    D = [f for a in os.listdir(KOK) if a not in ATLA for f in (glob.glob(os.path.join(KOK, a, "**", "*.html"), recursive=True) if os.path.isdir(os.path.join(KOK, a)) else [os.path.join(KOK, a)] if a.endswith(".html") else [])]
    with ThreadPoolExecutor(16) as p:
        for L in p.map(oku, D): U |= {html.unescape(x) for x in L}
    for f in glob.glob(os.path.join(KOK, "calisma", "veri", "*", "kelime.json")):
        U |= {w[0] for g in json.load(open(f, encoding="utf-8")) for w in g["words"]}
    M = {}; S = {x[:-4] for x in os.listdir(SOZ)}
    for m in {sade(x) for x in U} - {""}:
        if adres(m) in S: continue
        k = ozet(m); assert M.get(k, m) == m, ("özet çakıştı", m, M[k]); M[k] = m
    return M


def main():
    M = metinler(); os.makedirs(CIKTI, exist_ok=True); os.makedirs(GECICI, exist_ok=True)
    var = {x[:-4] for x in os.listdir(CIKTI) if x.endswith(".mp3")}
    E = [k for k in M if k not in var]; print(f"metin {len(M)} · eksik {len(E)}", flush=True)
    if "--sina" in sys.argv: print([M[k] for k in E[:30]]); sys.exit(bool(E))
    G = {sade(v): k for k, v in json.load(open(os.path.join(KOK, "araclar", "oyun_ses.json"), encoding="utf-8")).items()}   # oyunlarda denetlenmiş kayıt varsa o
    for k in E[:]:
        if M[k] in G: shutil.copy2(os.path.join(ESKI, G[M[k]] + ".mp3"), os.path.join(CIKTI, k + ".mp3")); E.remove(k)
    print("üretilecek", len(E), flush=True)
    # kısa parçada af_bella: bf_emma başına / sonuna ek ses katıyor ("a car" → "le car"); üretimden sonra --denetle ve --onar şart
    L = sorted(((k, (okunan(M[k]), len(M[k].split()) > 3)) for k in E), key=lambda x: len(x[1][0])); G = [L[i::60] for i in range(60)]
    with ThreadPoolExecutor(6) as p:
        for n, _ in enumerate(p.map(O.uret, [g for g in G if g]), 1):
            if n % 10 == 0: print(f"{n}/60", flush=True)
    json.dump(dict(sorted(M.items())), open(METIN, "w", encoding="utf-8", newline="\n"), ensure_ascii=False, indent=0)
    json.dump(sorted(M), open(os.path.join(CIKTI, "liste.json"), "w", newline="\n"), separators=(",", ":"))
    print("bitti", sum(os.path.getsize(x) for x in glob.glob(os.path.join(CIKTI, "*.mp3"))) // 1024, "KB", flush=True)



AD = r"\b(Ece|Ceren|Türkiye|Mehmed II|Mehmed|Mehmet|Elif|Ali|Mert|Mimar Sinan|Fethiye|Atatürk|Kızılırmak|Naim Süleymanoğlu|Evliya Çelebi|Ağrı|Emre|lahmacun|pide|menemen|Anıtkabir|Topkapı|Akyaka|kelaynak|Kaya|Ayşe|Can(?='s\b| never\b| is more\b)|(?<=than )Can\b|(?<=, )Can(?=\?))\b"
BIR = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(); ON = "twenty thirty forty fifty sixty seventy eighty ninety".split()
SAYI = {**{w: i for i, w in enumerate(BIR)}, **{w: 20 + 10 * i for i, w in enumerate(ON)}, "first": 1, "second": 2, "third": 3, "fourth": 4, "fifth": 5}
AYNI = {"sarah": "sara", "grey": "gray", "yoghurt": "yogurt", "theatre": "theater", "centre": "center", "savannah": "savanna", "flour": "flower", "ate": "8", "to": "2", "too": "2", "wright": "right", "write": "right", "bye": "buy", "by": "buy", "red": "read",
        "feat": "feet", "blue": "blew", "new": "knew", "rode": "road", "through": "threw", "metre": "meter", "steel": "steal", "won": "1", "one": "1", "draw": "draw", "taller": "taller", "meat": "meet", "guerrilla": "gorilla", "sea": "see", "seen": "scene", "hour": "our", "wear": "where", "sun": "son", "bored": "board", "maths": "math", "weather": "whether", "plane": "plain", "fare": "fair", "sail": "sale", "dye": "die", "heard": "herd"}


def duy(s):
    """Yazım farkı sayılmasın: rakam / sözcük, İngiliz / Amerikan yazımı, eş sesliler"""
    s = re.sub(r"(\d+)(st|nd|rd|th)\b", r"\1", s.lower().replace("-", " ").replace("’", "'")); s = re.sub(r"\bo'?clock|:00", "", s)
    s = re.sub(rf"\b({'|'.join(ON)})\s+({'|'.join(BIR[1:10] + ['first', 'second', 'third', 'fourth', 'fifth'])})\b", lambda m: str(SAYI[m[1]] + SAYI[m[2]]), s)
    s = re.sub(r"\b([a-z]+) hundred\b", lambda m: str(SAYI[m[1]] * 100) if m[1] in SAYI else m[0], s)
    s = re.sub(r"\b[a-z]+\b", lambda m: str(AYNI.get(m[0], SAYI.get(m[0], m[0]))), s)
    s = re.sub(r"(?<=[a-z])our(?=(?:ful|ed|s|ite|ites|ing)?\b)", "or", s); s = re.sub(r"is(e|ed|es|ing|er)\b", r"iz\1", s); s = re.sub(r"ll(ed|ing|er)\b", r"l\1", s)
    return O.sade(s)


def dogru(metin, duyulan):   # adların yerinde ne duyulduğuna bakılmaz, gerisi birebir
    P = re.split(AD, metin)[::2]
    return duy(metin) == duy(duyulan) if len(P) == 1 else bool(re.fullmatch(".{1,18}?".join(re.escape(duy(x)) for x in P), duy(duyulan)))


TUR = [("af_bella", "en-us", .9), ("af_heart", "en-us", .9), ("bf_isabella", "en-gb", .88), ("am_michael", "en-us", .9), ("bf_emma", "en-gb", .8), ("af_sarah", "en-us", .85), ("af_nicole", "en-us", 1.0), ("bm_george", "en-gb", .9)]


def denetle():
    M = {k: okunan(v) for k, v in json.load(open(METIN, encoding="utf-8")).items()}; L = list(M); dinle, kotu = O.dinleyici(), {}
    for b in range(0, len(L), 16):
        for k, r in zip(L[b:b + 16], dinle([os.path.join(CIKTI, k + ".mp3") for k in L[b:b + 16]])):
            if not dogru(M[k], r): kotu[k] = M[k]; print(f"  {k} | {M[k]} → {r}")
    json.dump(kotu, open(os.path.join(GECICI, "kotu-0.json"), "w", encoding="utf-8"), ensure_ascii=False); print(f"dinlenen {len(L)} · farklı duyulan {len(kotu)}")


def onar():
    import librosa, numpy, subprocess
    M = {k: okunan(v) for k, v in json.load(open(METIN, encoding="utf-8")).items()}; f = os.path.join(GECICI, "kotu-0.json"); son = {}
    K = [k for k in M if k in json.load(open(f, encoding="utf-8")) or (re.search(AD, M[k]) and "--adsiz" not in sys.argv and re.sub(r"\bAli\b", "", M[k]) and re.search(AD.replace("|Ali", ""), M[k]))]
    dinle = O.dinleyici()
    for n, (v, l, h) in enumerate(TUR):
        if not K: break
        J = [{"v": v, "l": l, "hiz": h, "t": M[k], "ad": 1, "yol": os.path.join(GECICI, f"tur{n}-{k}.wav").replace("\\", "/")} for k in K]
        def uret(x):
            if not J[x::6]: return
            yol = os.path.join(GECICI, f"tur{x}.json"); json.dump(J[x::6], open(yol, "w", encoding="utf-8"), ensure_ascii=False)
            subprocess.run([O.KOKORO_PY, "-I", "-X", "utf8", O.PARCA, yol], check=True, stdout=subprocess.DEVNULL, env={**os.environ, "KOKORO_IS": "3"})
        kirp = "silenceremove=start_periods=1:start_threshold=-50dB"
        def mp3(x): subprocess.run([O.FFMPEG, "-v", "error", "-y", "-i", x["yol"], "-af", f"{kirp},areverse,{kirp},areverse,apad=pad_dur=0.12", "-ac", "1", "-ar", "24000", "-b:a", "32k", x["yol"][:-4] + ".mp3"], check=True)
        with ThreadPoolExecutor(6) as p: list(p.map(uret, range(6))); list(p.map(mp3, J))
        R = [r for b in range(0, len(J), 16) for r in dinle([x["yol"][:-4] + ".mp3" for x in J[b:b + 16]])]; kal = []
        for k, x, r in zip(K, J, R):
            if dogru(M[k], r): shutil.copy2(x["yol"][:-4] + ".mp3", os.path.join(CIKTI, k + ".mp3"))
            else: kal.append(k); son.setdefault(k, []).append(r)
        print(f"tur {n + 1} {v}: {len(K)} → kalan {len(kal)}", flush=True); K = kal
    for k in K: print(f"  KALDI {k} | {M[k]} → {son[k]}")
    json.dump({k: M[k] for k in K}, open(os.path.join(GECICI, "kaldi.json"), "w", encoding="utf-8"), ensure_ascii=False)

if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    denetle() if "--denetle" in sys.argv else onar() if "--onar" in sys.argv else main()
