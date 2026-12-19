"""🔊 Okunuş denetiminden geçemeyen sözlük seslerini (sozluk-ses-red/) ElevenLabs ile yeniden üretir (19.12.2026, kullanıcı "yap bitsin").
Kelime: bella, cümle: matilda (eleven_v4). Çıktı önce D:/DevCache/sozluk-ses-el/; sozluk_ses_whisper.py --el denetler ve geçeni sozluk-ses/'e taşır.
  python -I -X utf8 araclar/sozluk_ses_eleven.py"""
import json, os, re, subprocess, sys, urllib.request
KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(KOK, "araclar", "dinleme"))
from dinleme_uret import SESLER, anahtar
R = json.load(open(os.path.join(KOK, "araclar", "sozluk_ses_denetim.json"), encoding="utf-8"))
CIK = r"D:\DevCache\sozluk-ses-el"; os.makedirs(CIK, exist_ok=True)
FF = r"D:\DevCache\ffmpeg\bin\ffmpeg.exe"
for ad, v in R["sorunlu"].items():
    hedef = os.path.join(CIK, ad + ".mp3")
    if os.path.exists(hedef): continue
    ses = "matilda" if re.fullmatch(r"o\d+", ad) else "bella"
    g = {"text": v["metin"], "model_id": "eleven_v4", "language_code": "en", "voice_settings": {"stability": .6, "similarity_boost": .8}}
    rq = urllib.request.Request(f"https://api.elevenlabs.io/v1/text-to-speech/{SESLER[ses]}?output_format=mp3_44100_128",
                                json.dumps(g).encode("utf-8"), {"xi-api-key": anahtar(), "Content-Type": "application/json"})
    ham = hedef + ".ham.mp3"
    open(ham, "wb").write(urllib.request.urlopen(rq, timeout=60).read())
    subprocess.run([FF, "-v", "error", "-y", "-i", ham, "-af", "silenceremove=start_periods=1:start_threshold=-55dB,areverse,silenceremove=start_periods=1:start_threshold=-55dB,areverse,adelay=60:all=1,apad=pad_dur=0.1",
                    "-ac", "1", "-ar", "24000", "-b:a", "32k", hedef], check=True)
    os.remove(ham); print(" +", ses, v["metin"], flush=True)
