"""🔊 Oyunların İngilizce sesleri (27.12.2026): oyunlarda okunan her kelime ve cümle kayıttan çalar; tarayıcının sesi yalnız yedektir.
Neden: cihazda İngilizce ses yoksa tarayıcı İngilizce kelimeyi TÜRKÇE sesle okuyor ("invitation card").
Kelime sözlükte kayıtlıysa o kayıt (sozluk-ses/), değilse aynı ayarla Kokoro'dan (yerel, ücretsiz) yeni kayıt: calisma/oyun-ses/*.mp3
Liste: calisma/oyun-ses/<tema>.js → window.OYUN_SES = {anahtar: dosya}; '/' ile başlayan sozluk-ses'tedir. Çalan: oyun_ek/kok.js
  python -I -X utf8 araclar/oyun_ses.py            eksikleri üretir (6 süreç), listeleri yazar; oyun_aktar.py'den SONRA çalıştırılır
  <whisper venv>/python.exe -I -X utf8 araclar/oyun_ses.py --denetle i/n    (tek süreç: ikisi birden ekran kartını dolduruyor) kayıtları dinleyip metinle karşılaştırır
  <whisper venv>/python.exe -I -X utf8 araclar/oyun_ses.py --onar            yanlış duyulanları başka sesle yeniden dener"""
import glob, hashlib, json, os, re, shutil, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SOZ, CIKTI, VERI = os.path.join(KOK, "sozluk-ses"), os.path.join(KOK, "calisma", "oyun-ses"), os.path.join(KOK, "calisma", "veri")
KOKORO_PY, FFMPEG = r"D:\DevCache\kokoro-venv\Scripts\python.exe", r"D:\DevCache\ffmpeg\bin\ffmpeg.exe"
PARCA, GECICI = os.path.join(KOK, "araclar", "dinleme", "kokoro_parca.py"), r"D:\DevCache\oyun-ses-wav"


def anahtar(s): return re.sub(r"[^a-z0-9]+", " ", s.lower()).strip()   # kok.js'teki sesAnahtar ile aynı
def slug(s): return re.sub(r"[^a-z0-9]+", "-", re.sub(r"['’]", "", s.lower().replace("&", " and "))).strip("-")
def parcala(s): return [x.strip() for x in re.split(r"\s*/\s*", re.sub(r"\(.*?\)", "", s)) if x.strip()]


def temalar():
    """{tema: {anahtar: (metin, cümle mi)}}"""
    T = {}
    for f in sorted(glob.glob(os.path.join(VERI, "*", "oyunlar.js"))):
        t = open(f, encoding="utf-8").read(); d = json.JSONDecoder().raw_decode(t[t.index("{"):])[0]; M = {}
        for w in [x[0] for x in d.get("words", [])] + [x[0] for g in d.get("groups", []) for x in g["w"]]:
            for p in parcala(w): M.setdefault(anahtar(p), (p, False))
        for s in [x["full"] for x in d.get("sentences", [])] + [re.sub("_{2,}", r["a"], r["s"]) for r in d.get("riddles", [])]:
            M.setdefault(anahtar(s), (s, True))
        T[os.path.basename(os.path.dirname(f))] = M
    return T


def dosya(metin, cumle):
    if not cumle and os.path.exists(os.path.join(SOZ, slug(metin) + ".mp3")): return "/" + slug(metin)
    return ("c-" + hashlib.md5(metin.encode()).hexdigest()[:10]) if cumle else "k-" + slug(metin)


def uret(L):
    j = [{"v": "bf_emma" if c else "af_bella", "l": "en-gb" if c else "en-us", "hiz": .88 if c else .9, "t": t, "yol": os.path.join(GECICI, ad + ".wav").replace("\\", "/")} for ad, (t, c) in L]
    yol = os.path.join(GECICI, L[0][0] + ".json"); json.dump(j, open(yol, "w", encoding="utf-8"), ensure_ascii=False)
    subprocess.run([KOKORO_PY, "-I", PARCA, yol], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, env={**os.environ, "KOKORO_IS": "3"})
    kirp = "silenceremove=start_periods=1:start_threshold=-50dB"
    for ad, _ in L:
        subprocess.run([FFMPEG, "-v", "error", "-y", "-i", os.path.join(GECICI, ad + ".wav"), "-af", f"{kirp},areverse,{kirp},areverse,apad=pad_dur=0.12", "-ac", "1", "-ar", "24000", "-b:a", "32k", os.path.join(CIKTI, ad + ".mp3")], check=True)


def main():
    os.makedirs(CIKTI, exist_ok=True); os.makedirs(GECICI, exist_ok=True)
    T = temalar(); H = {dosya(*v): v for M in T.values() for v in M.values()}
    yeni = {a: v for a, v in H.items() if a[0] != "/"}
    E = [(a, v) for a, v in yeni.items() if not os.path.exists(os.path.join(CIKTI, a + ".mp3"))]
    print(f"sözlükten {len(H) - len(yeni)} · oyunlara özel {len(yeni)} · üretilecek {len(E)}", flush=True)
    G = [E[i::24] for i in range(24)]
    with ThreadPoolExecutor(6) as p: list(p.map(uret, [g for g in G if g]))
    for k, M in T.items():
        with open(os.path.join(CIKTI, k + ".js"), "w", encoding="utf-8", newline="\n") as f:
            f.write("window.OYUN_SES = " + json.dumps({a: dosya(*v) for a, v in sorted(M.items())}, ensure_ascii=False, separators=(",", ":")) + ";\n")
    json.dump({a: v[0] for a, v in yeni.items()}, open(os.path.join(KOK, "araclar", "oyun_ses.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    print("bitti", sum(os.path.getsize(x) for x in glob.glob(os.path.join(CIKTI, "*.mp3"))) // 1024, "KB")


# yazımı farklı ama okunuşu aynı olanlar (Whisper Amerikan yazar)
ES = {"colourful": "colorful", "organised": "organized", "practises": "practices", "programmes": "programs", "programme": "program", "jewellery": "jewelry", "moustache": "mustache", "café": "cafe", "cosy": "cozy", "okay": "ok",
      "nine": "9", "six": "6", "eight": "8", "twelfth": "12th", "türkiye": "turkey", "ayşe": "aisha", "aish": "aisha", "ayse": "aisha", "aishe": "aisha", "ayshe": "aisha", "sancar": "sanjar", "write": "right", "pe": "p e"}
# Kokoro'nun İngilizce okurken bozduğu adlar: okunuşuyla yazılır
OKUNUS = {"Ayşe": "Eye-sheh", "ayran": "eye-rahn", "Sancar": "Sanjar", "than Can.": "than John.", "PE": "P. E."}
DENE = [("bf_emma", "en-gb", .8), ("af_heart", "en-us", .88), ("bf_isabella", "en-gb", .88), ("af_bella", "en-us", .85), ("af_nicole", "en-us", .95), ("bm_george", "en-gb", .9), ("am_michael", "en-us", .9), ("af_sarah", "en-us", .85)]


def sade(s):
    s = " ".join(ES.get(w, w) for w in re.sub(r"[^a-z0-9ğüşıöçé ]+", "", s.lower().replace("-", " ").replace("'", "")).split())
    return re.sub(r"[^a-z0-9]+", "", s)


def dinleyici():
    os.environ.setdefault("HF_HOME", r"D:\DevCache\huggingface")
    import torch, librosa
    from transformers import pipeline
    P = pipeline("automatic-speech-recognition", "openai/whisper-large-v3-turbo", torch_dtype=torch.float16, device="cuda:0")
    return lambda Y: [r["text"].strip() for r in P([{"raw": librosa.load(y, sr=16000)[0], "sampling_rate": 16000} for y in Y], batch_size=8, generate_kwargs={"language": "en"})]


def liste(): return sorted(json.load(open(os.path.join(KOK, "araclar", "oyun_ses.json"), encoding="utf-8")).items())


def denetle(i, n):
    dinle, L, kotu = dinleyici(), liste()[i::n], {}
    for b in range(0, len(L), 16):
        g = L[b:b + 16]
        for (a, m), r in zip(g, dinle([os.path.join(CIKTI, a + ".mp3") for a, _ in g])):
            if sade(r) != sade(m): kotu[a] = m; print(f"  {a} | {m} → {r}")
    json.dump(kotu, open(os.path.join(GECICI, f"kotu-{i}.json"), "w", encoding="utf-8"), ensure_ascii=False)
    print(f"dinlenen {len(L)} · farklı duyulan {len(kotu)}")


def onar():
    """kotu-*.json'dakileri başka ses / hızla üretir; Whisper'ın doğru duyduğu İLK deneme yerine geçer."""
    K = {a: m for f in glob.glob(os.path.join(GECICI, "kotu-*.json")) for a, m in json.load(open(f, encoding="utf-8")).items()}
    def yaz(m):
        for x, y in OKUNUS.items(): m = m.replace(x, y) if m != "PE" or x == "PE" else m
        return m
    J = [{"v": v, "l": l, "hiz": h, "t": yaz(m), "yol": os.path.join(GECICI, f"onar-{a}-{n}.wav").replace("\\", "/")} for a, m in K.items() for n, (v, l, h) in enumerate(DENE)]
    def uret2(x):
        yol = os.path.join(GECICI, f"onar{x}.json"); json.dump(J[x::8], open(yol, "w", encoding="utf-8"), ensure_ascii=False)
        subprocess.run([KOKORO_PY, "-I", PARCA, yol], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, env={**os.environ, "KOKORO_IS": "3"})
    with ThreadPoolExecutor(8) as p: list(p.map(uret2, range(8)))
    kirp = "silenceremove=start_periods=1:start_threshold=-50dB"
    def mp3(x): subprocess.run([FFMPEG, "-v", "error", "-y", "-i", x["yol"], "-af", f"{kirp},areverse,{kirp},areverse,apad=pad_dur=0.12", "-ac", "1", "-ar", "24000", "-b:a", "32k", x["yol"][:-4] + ".mp3"], check=True)
    with ThreadPoolExecutor(12) as p: list(p.map(mp3, J))
    dinle, kalan = dinleyici(), 0
    for a, m in K.items():
        Y = [os.path.join(GECICI, f"onar-{a}-{n}.mp3") for n in range(len(DENE))]; R = dinle(Y)
        n = next((n for n, r in enumerate(R) if sade(r) in (sade(m), sade(yaz(m)))), None)
        if n is None: kalan += 1; print(f"  KALDI {a} | {m} → {R}")
        else: shutil.copy2(Y[n], os.path.join(CIKTI, a + ".mp3")); print(f"  {m} ← {DENE[n][0]}")
    print(f"onarılan {len(K) - kalan} · kalan {kalan}")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    denetle(*map(int, sys.argv[2].split("/"))) if "--denetle" in sys.argv else onar() if "--onar" in sys.argv else main()
