"""📖🔊 Sözlük sesleri (19.12.2026): her kelime ve örnek cümle için Kokoro (yerel, kotasız) mp3'ü.
Kelime: af_bella (en-us). Kokoro'nun İngiliz sesleri TEK KELİMEDE bozuk (bf_emma 12 kelimede 2 doğru: eat→"Late", arm→"Dumped");
af_bella 12'de 9. Örnek cümle: bf_emma (en-gb), cümlelerde sorun yok.
Çıktı: sozluk-ses/<kelime-adresi>.mp3 ve sozluk-ses/o<tatoeba no>.mp3 (git'te; ~32 kbps mono). Yalnız eksikleri üretir.
  python -I -X utf8 araclar/sozluk_ses.py [--sinir N]
Sözlük sayfası (seo_sayfalar.py) dosya varsa 🔊 düğmesine data-ses ekler; yoksa tarayıcının kendi sesi okur."""
import json, os, subprocess, sys, tempfile
KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(KOK, "araclar"))
CIKTI = os.path.join(KOK, "sozluk-ses")
KOKORO_PY = r"D:\DevCache\kokoro-venv\Scripts\python.exe"
PARCA = os.path.join(KOK, "araclar", "dinleme", "kokoro_parca.py")
FFMPEG = r"D:\DevCache\ffmpeg\bin\ffmpeg.exe"
GECICI = r"D:\DevCache\sozluk-ses-wav"


def isler():
    sys.argv = sys.argv[:1]
    import seo_sayfalar as S
    M = S.sozluk_hazirla()
    L = []
    for m in M:
        if not m["sayfa_var"]: continue
        L.append((m["yol"].strip("/").split("/")[-1], m["en"], 0.9, "af_bella", "en-us"))
        if m.get("ornek"): L.append((f"o{m['ornek']['id']}" + ("b" if m["ornek"].get("duz") else ""), m["ornek"]["en"], 0.88, "bf_emma", "en-gb"))
    goruldu, T = set(), []
    for x in L:
        if x[0] in goruldu: continue
        goruldu.add(x[0]); T.append(x)
    return T


def main():
    sinir = int(sys.argv[sys.argv.index("--sinir") + 1]) if "--sinir" in sys.argv else None
    os.makedirs(CIKTI, exist_ok=True); os.makedirs(GECICI, exist_ok=True)
    RED = os.path.join(KOK, "sozluk-ses-red")   # okunuş denetiminden geçemeyenler (sozluk_ses_denetim.py) yeniden üretilmez
    T = [x for x in isler() if not os.path.exists(os.path.join(CIKTI, x[0] + ".mp3")) and not os.path.exists(os.path.join(RED, x[0] + ".mp3"))]
    if sinir: T = T[:sinir]
    if "--parca" in sys.argv:   # --parca i/n: n ayrı süreçle paralel üretim (Kokoro yalnız işlemcide çalışıyor)
        i, n = map(int, sys.argv[sys.argv.index("--parca") + 1].split("/")); T = T[i::n]
    print(len(T), "ses üretilecek", flush=True)
    for i in range(0, len(T), 200):
        parca = T[i:i + 200]
        j = [{"v": v, "l": l, "hiz": h, "t": t, "yol": os.path.join(GECICI, ad + ".wav").replace("\\", "/")} for ad, t, h, v, l in parca]
        # yarım kalmış (önceki durdurulan) wav'lar üzerine yazılır
        with tempfile.NamedTemporaryFile("w", suffix=".json", delete=False, encoding="utf-8", dir=GECICI) as f:
            json.dump(j, f, ensure_ascii=False); yol = f.name
        subprocess.run([KOKORO_PY, "-I", PARCA, yol], check=True, stdout=subprocess.DEVNULL)
        os.remove(yol)
        for ad, *_ in parca:
            w = os.path.join(GECICI, ad + ".wav")
            subprocess.run([FFMPEG, "-v", "error", "-y", "-i", w, "-af", "silenceremove=start_periods=1:start_threshold=-50dB,areverse,silenceremove=start_periods=1:start_threshold=-50dB,areverse,apad=pad_dur=0.08",
                            "-ac", "1", "-ar", "24000", "-b:a", "32k", os.path.join(CIKTI, ad + ".mp3")], check=True)
            os.remove(w)
        print(f"  {min(i + 200, len(T))}/{len(T)}", flush=True)


if __name__ == "__main__":
    main()
