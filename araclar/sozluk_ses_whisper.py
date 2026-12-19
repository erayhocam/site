"""🔊 sozluk_ses_denetim.py'nin ayırdığı sesleri (sozluk-ses-red/) Whisper large-v3-turbo ile ikinci kez dinler (19.12.2026).
Fonem tanıyıcı tek başına söylenen kısa kelimelerde başa ses ekleyip yanlış alarm veriyor; Whisper metni doğru duyarsa ses geri alınır.
  D:/DevCache/voicestudio-deneme/venv/Scripts/python.exe -I -X utf8 araclar/sozluk_ses_whisper.py"""
import json, os, re, shutil
os.environ.setdefault("HF_HOME", r"D:\DevCache\huggingface")
import torch, librosa
from transformers import pipeline
KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SES, RED = os.path.join(KOK, "sozluk-ses"), os.path.join(KOK, "sozluk-ses-red")
RAPOR = os.path.join(KOK, "araclar", "sozluk_ses_denetim.json")
R = json.load(open(RAPOR, encoding="utf-8"))
P = pipeline("automatic-speech-recognition", "openai/whisper-large-v3-turbo", torch_dtype=torch.float16, device="cuda:0")
def duz(s): return re.sub(r"[^a-z0-9 ]+", "", s.lower().replace("’", "'").replace("'", "").replace("-", " ")).split()
geri, kalan = [], {}
for ad, v in R["sorunlu"].items():
    yol = os.path.join(RED, ad + ".mp3")
    if not os.path.exists(yol): continue
    y, _ = librosa.load(yol, sr=16000)
    t = P({"raw": y, "sampling_rate": 16000}, generate_kwargs={"language": "en"})["text"]
    ok = duz(t) == duz(v["metin"])
    v["whisper"] = t.strip()
    if ok: shutil.move(yol, os.path.join(SES, ad + ".mp3")); geri.append(ad)
    else: kalan[ad] = v
R["sorunlu"] = kalan; R.setdefault("whisper_gecen", []).extend(geri)
json.dump(R, open(RAPOR, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print("geri alınan:", len(geri), "· ayrılan:", len(kalan))
for ad, v in kalan.items(): print(" ", v["metin"], "→", v["whisper"])
