"""Kokoro (yerel, internetsiz) ile toplu satır sesi üretir. D:/DevCache/kokoro-venv içindeki Python ile çalışır;
dinleme_uret.py kendisi çağırır:  kokoro-venv/Scripts/python.exe -I kokoro_parca.py <isler.json>
isler.json: [{"v": "bf_emma", "l": "en-gb", "hiz": 0.88, "t": "metin", "yol": "D:/DevCache/dinleme-ses/....wav"}]
Model: kokoro-v1.0 (Apache 2.0), D:/DevCache/kokoro-model."""
import json, sys
import soundfile as sf
from kokoro_onnx import Kokoro

M = 'D:/DevCache/kokoro-model/'
K = Kokoro(M + 'kokoro-v1.0.onnx', M + 'voices-v1.0.bin')
for i in json.load(open(sys.argv[1], encoding='utf-8')):
    a, sr = K.create(i['t'], voice=i['v'], speed=i['hiz'], lang=i['l'])
    sf.write(i['yol'], a, sr)
    print('    + ' + i['v'] + ': ' + i['t'][:60], flush=True)
