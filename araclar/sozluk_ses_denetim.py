"""🔊 Sözlük seslerinin okunuş denetimi (19.12.2026): her mp3 fonem tanıyıcıyla (Ders Videolari/araclar/okunus.py) dinlenir.
Anlaşılmayan ya da yanlış okunan ses sozluk-ses-red/ klasörüne taşınır; sayfa o kelimede tarayıcının kendi sesine döner.
  D:/DevCache/voicestudio-deneme/venv/Scripts/python.exe -I -X utf8 araclar/sozluk_ses_denetim.py
Rapor: araclar/sozluk_ses_denetim.json (yalnız sorunlular). Yeniden çalıştırınca yalnız denetlenmemiş dosyalara bakar."""
import json, os, shutil, sys
KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, r"D:\Projelerim\Ders Videolari\araclar")
import librosa
import okunus as O
SES, RED = os.path.join(KOK, "sozluk-ses"), os.path.join(KOK, "sozluk-ses-red")
RAPOR = os.path.join(KOK, "araclar", "sozluk_ses_denetim.json")
sys.path.insert(0, os.path.join(KOK, "araclar"))
import re
import subprocess
# dosya adı → okunan metin (üretimdeki listenin aynısı); seo_sayfalar yeni Python ister, ana Python'la alınır
METIN = json.loads(subprocess.run([r"D:\Programs\Python312\python.exe", "-I", "-X", "utf8", "-c",
    "import sys,json; sys.path.insert(0, 'araclar'); import sozluk_ses; print(json.dumps({x[0]: x[1] for x in sozluk_ses.isler()}))"],
    cwd=KOK, capture_output=True, encoding="utf-8", check=True).stdout.strip().splitlines()[-1])
R = json.load(open(RAPOR, encoding="utf-8")) if os.path.exists(RAPOR) else {"bakilan": [], "sorunlu": {}}
bakilan = set(R["bakilan"])
os.makedirs(RED, exist_ok=True)
dosyalar = sorted(f[:-4] for f in os.listdir(SES) if f.endswith(".mp3") and f[:-4] not in bakilan)
if "--sinir" in sys.argv: dosyalar = dosyalar[:int(sys.argv[sys.argv.index("--sinir") + 1])]
print(len(dosyalar), "dosya denetlenecek", flush=True)
for i, ad in enumerate(dosyalar):
    metin = METIN.get(ad)
    if not metin: bakilan.add(ad); continue
    y, sr = librosa.load(os.path.join(SES, ad + ".mp3"), sr=16000)
    r = O.denetle(y, sr, metin)
    # Kokoro yalnız fonem okur: Türkçe okunuş olmaz (İngiliz ɒ/ɔ "Türkçe" sanılıyordu, adopt); yalnız "anlaşılmıyor" sayılır
    kotu = [k for k in r["kelimeler"] if k["hata"] == "anlasilmiyor"]
    if kotu:
        R["sorunlu"][ad] = {"metin": metin, "taninan": r["taninan"], "sorun": O.ozet({"kelimeler": kotu})}
    bakilan.add(ad)
    if i % 250 == 0:
        print(i, len(R["sorunlu"]), flush=True)
        R["bakilan"] = sorted(bakilan); json.dump(R, open(RAPOR, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
R["bakilan"] = sorted(bakilan); json.dump(R, open(RAPOR, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print("bitti:", len(bakilan), "dosya,", len(R["sorunlu"]), "sorunlu")
for ad in R["sorunlu"]:   # sorunlu ses yayına girmez (sayfa tarayıcının sesine döner); sozluk-ses-red/ git'e girmez
    if os.path.exists(os.path.join(SES, ad + ".mp3")): shutil.move(os.path.join(SES, ad + ".mp3"), os.path.join(RED, ad + ".mp3"))
