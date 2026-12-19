"""Kokoro (yerel, internetsiz) ile toplu satır sesi üretir. D:/DevCache/kokoro-venv içindeki Python ile çalışır;
dinleme_uret.py kendisi çağırır:  kokoro-venv/Scripts/python.exe -I kokoro_parca.py <isler.json>
isler.json: [{"v": "bf_emma", "l": "en-gb", "hiz": 0.88, "t": "metin", "yol": "D:/DevCache/dinleme-ses/....wav"}]
Model: kokoro-v1.0 (Apache 2.0), D:/DevCache/kokoro-model."""
import json, sys
import soundfile as sf
from kokoro_onnx import Kokoro

M = 'D:/DevCache/kokoro-model/'
import os
if os.environ.get('KOKORO_IS'):   # paralel üretimde (sozluk_ses.py --parca) her süreç az iş parçacığı kullanır, yoksa işlemci boğulur
    import onnxruntime as ort
    so = ort.SessionOptions(); so.intra_op_num_threads = int(os.environ['KOKORO_IS']); so.inter_op_num_threads = 1; so.add_session_config_entry('session.intra_op.allow_spinning', '0')
    K = Kokoro.from_session(ort.InferenceSession(M + 'kokoro-v1.0.onnx', so, providers=['CPUExecutionProvider']), M + 'voices-v1.0.bin')
else:
    K = Kokoro(M + 'kokoro-v1.0.onnx', M + 'voices-v1.0.bin')
for i in json.load(open(sys.argv[1], encoding='utf-8')):
    a, sr = K.create(i['t'], voice=i['v'], speed=i['hiz'], lang=i['l'])
    sf.write(i['yol'], a, sr)
    print('    + ' + i['v'] + ': ' + i['t'][:60], flush=True)
