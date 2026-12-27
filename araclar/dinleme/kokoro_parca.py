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
# "ad": 1 → Türkçe adlar ve sözcükler fonetikle okunur (27.12.2026): Kokoro "Ece"yi "es", "Türkiye"yi "tu-kiay" okuyordu
ADLAR = {'Ece': 'ˈɛdʒɛ', 'Ceren': 'dʒˈɛɹɛn', 'Türkiye': 'tˈʊɹkijɛ', 'Mehmed': 'mˈɛhmɛd', 'Mehmet': 'mˈɛhmɛt', 'Elif': 'ˈɛlɪf', 'Mert': 'mˈɛɹt', 'Mimar': 'mˈimɑɹ', 'Sinan': 'sˈinɑn', 'Fethiye': 'fˈɛthijɛ',
         'Atatürk': 'ˌɑtɑtˈʊɹk', 'Kızılırmak': 'kˌɪzɪlˈɪɹmɑk', 'Naim': 'nɑˈim', 'Süleymanoğlu': 'sˌuleɪmˈɑnoʊlu', 'Evliya': 'ˈɛvlijɑ', 'Çelebi': 'tʃˈɛlɛbi', 'Ağrı': 'ˈɑɹɪ', 'Emre': 'ˈɛmɹɛ', 'lahmacun': 'lˌɑhmɑdʒˈun',
         'pide': 'pˈidɛ', 'menemen': 'mˈɛnɛmɛn', 'Anıtkabir': 'ɑnˈɪtkɑbiɹ', 'Topkapı': 'tˈɑpkɑpɪ', 'Akyaka': 'ˈɑkjɑkɑ', 'kelaynak': 'kˈɛlaɪnɑk', 'Kaya': 'kˈɑjɑ', 'Ayşe': 'ˈaɪʃɛ', 'ayran': 'ˈaɪɹɑn', 'Sancar': 'sˈɑndʒɑɹ', 'Can': 'dʒˈɑn'}
import re
def okunus(m, dil):
    m = re.sub(r'\bMehmed II\b', 'Mehmed the Second', m); C = r"\bCan(?='s\b| never\b| is more\b)|(?<=than )Can\b|(?<=, )Can(?=\?)"   # Can adı; soru sözcüğü "Can" değil
    P = re.split(r"(" + "|".join(rf"\b{x}\b" for x in ADLAR if x != 'Can') + "|" + C + r")('s\b)?", m); s = ''
    for i in range(0, len(P), 3):
        if P[i].strip(): s += (' ' if P[i][0] == ' ' else '') + K.tokenizer.phonemize(P[i], dil).strip() + (' ' if P[i][-1] == ' ' else '')
        if i + 1 < len(P): s += ADLAR[P[i + 1]] + ('z' if P[i + 2] else '')
    return s
for i in json.load(open(sys.argv[1], encoding='utf-8')):
    f = i.get('ad')
    a, sr = K.create(okunus(i['t'], i['l']) if f else i['t'], voice=i['v'], speed=i['hiz'], lang=i['l'], **({'is_phonemes': True} if f else {}))
    sf.write(i['yol'], a, sr)
    print('    + ' + i['v'] + ': ' + i['t'][:60], flush=True)
