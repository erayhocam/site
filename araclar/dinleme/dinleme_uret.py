r"""🎧🗣️ Alıştırmalar → Dinleme ve Konuşma bölümleri (13.12.2026).

Kaynak: araclar/dinleme/kaynak/<kod>.json  (metinler kitap kuralıyla yazılır; telif için kitap kaydı/resmi YOK)
Çıktı : calisma/veri/<kod>/dinleme.json, konusma.json, ses/*.mp3, konusma/*.webp
        calisma/veri/dinleme_temalar.json  (bölümü hazır temalar; calisma.js sekmeleri buna göre gösterir)

Adımlar (her biri geçmeden dosya YAZILMAZ):
  1. 📕 kitap kapısı: bütün İngilizce metin (konuşmalar, sorular, seçenekler, örnek cevaplar) kitabın ünite
     sayfalarında mı? (İnteraktif Ders Kitapları/_araclar/kitap_denetimi.py; havuz: aynı sınıfın 1..t temaları)
  2. seçenek sırası: doğru cevaplar sıralara eşit ve düzensiz dağılır (kullanıcı kuralı 09.12.2026)
  3. ses, satır satır; parçalar D:/DevCache/dinleme-ses'te saklanır (aynı metin yeniden üretilmez):
     · ElevenLabs (Eray klonu + matilda/bella/jessica): yalnız pilot 5-2, 6-2, 7-3, 8-4 (kota harcar)
     · Kokoro (yerel, internetsiz, kotasız; ses adı af_/am_/bf_/bm_ ile başlar): YENİ temaların hepsi (kullanıcı kararı
       13.12.2026). Hız KOKORO_HIZ = 0.88: öğrenciler zorlanmasın diye biraz yavaş. Kaynakta "anlatici" konuşma bölümünün
       soru/örnek sesidir (varsayılan eray). Türkçe adlar yerine İngilizce adlar (Kokoro Türkçe adı bozar).
  4. 🎧 ses denetimi: Whisper ile dinlenir (İngilizce mi okunmuş, metin eksiksiz mi); geçmeyen yayına girmez

Kullanım:
  python -I araclar/dinleme/dinleme_uret.py 5-2 6-2 --denetle     (yalnız 1-2: kitap + seçenek; ses yok)
  python -I araclar/dinleme/dinleme_uret.py 5-2 --say              (harcanacak karakter)
  python -I araclar/dinleme/dinleme_uret.py 5-2 6-2                (hepsi)
"""
import hashlib, json, math, random, re, sys, urllib.request
from pathlib import Path

KOK = Path(__file__).resolve().parents[2]                 # erayhocam-site
KAYNAK = Path(__file__).resolve().parent / 'kaynak'
IDK = Path('D:/Projelerim/İnteraktif Ders Kitapları/_araclar')
PARCA = Path('D:/DevCache/dinleme-ses')                    # üretilen satır sesleri (önbellek)
VERI = KOK / 'calisma' / 'veri'
SESLER = {'eray': 'lOcuyCasgm9fR8DKNPMm', 'matilda': 'XrExE9yKIg1WjnnlVkGX', 'bella': 'hpp4J3VqNfWAUOO0d1Us', 'jessica': 'cgSgspJ2msm6clMCkdW9'}
RATE = 44100
KOKORO_HIZ = 0.88  # kullanıcı: "biraz daha yavaş okusun" (13.12.2026)
KOKORO_PY = Path('D:/DevCache/kokoro-venv/Scripts/python.exe')
ARA = 0.55        # konuşmacılar arası sessizlik (sn)

sys.path.insert(0, str(IDK))


# ------------------------------------------------------------------ 1. kitap kapısı
def ingilizce(K):
    """öğrencinin duyacağı / göreceği bütün İngilizce metinler"""
    o = []
    for d in K['dinleme']:
        o.append(d['yonerge'])
        o += [x[1] for x in d['metin']]
        o += d.get('kutu', [])
        for m in d.get('maddeler', []): o += [m[0].replace('___', ' '), m[1]] + list(m[2] if len(m) > 2 else [])
        for s in d.get('sorular', []): o += [s['s'], s['dogru']] + s['yanlis']
    k = K['konusma']
    for x in k['A']: o += [x['q'], x['frame'].replace('___', ' '), x['ex']]
    for b in k['B']:
        for x in [b['model']] + b['items']: o += [x['q'], x['a']]
        for e, v in b.get('kart', []): o += [e, v]
    for x in k['C']: o.append(x['s'])
    for x in k['D']['satirlar']: o.append(x.get('t') or x['ex'])
    return o


def kitap_kapisi(kod, K):
    import kitap_denetimi as KD
    metin = ingilizce(K)
    R = KD.denetle('lgs', kod, metin)          # 'lgs' kapsamı = aynı sınıfın 1..t temaları (izinli havuz)
    tema = KD.denetle('listening', kod, metin)  # yalnız bu tema: bilgi için (önceki temadan gelenler)
    once = sorted({w for w, _, _ in tema['sorun']} - {w for w, _, _ in R['sorun']})
    if once: print(f'  📕 {kod}: önceki temalardan (izinli, yan unsur): {", ".join(once)}')
    if R['sorun'] or R['kalip']:
        print(KD.rapor('dinleme', kod, R))
        return False
    print(f'  📕 {kod}: bütün kelimeler ve soru kalıpları kitapta ✓')
    return True


# ------------------------------------------------------------------ 2. seçenek sırası
def sira_iyi(s, k):
    n = len(s)
    if max(s.count(i) for i in range(k)) > math.ceil(n / k) + (1 if n > 2 * k else 0): return False
    en_uzun, c = 1, 1
    for a, b in zip(s, s[1:]):
        c = c + 1 if a == b else 1; en_uzun = max(en_uzun, c)
    if en_uzun > (3 if k == 2 else 2): return False
    if n >= 4 and all(s[i] == s[i % k] for i in range(n)) and len(set(s[:k])) == k: return False   # 0101 / 012012 düzeni
    if n >= 4 and k == 2 and all(s[i] != s[i + 1] for i in range(n - 1)): return False
    return True


def sira_sec(n, k, tohum):
    r = random.Random(tohum)
    for _ in range(5000):
        s = [r.randrange(k) for _ in range(n)]
        if sira_iyi(s, k): return s
    raise RuntimeError('seçenek sırası bulunamadı')


def secenekleri_diz(kod, K):
    for d in K['dinleme']:
        if d['tur'] != 'secim': continue
        S = d['sorular']; sira = sira_sec(len(S), 3, f'{kod}-{d["id"]}')
        r = random.Random(f'{kod}-{d["id"]}-y')
        for s, i in zip(S, sira):
            y = s['yanlis'][:]; r.shuffle(y); y.insert(i, s['dogru']); s['secenek'] = y; s['d'] = i
    C = K['konusma']['C']; sira = sira_sec(len(C), 2, f'{kod}-C')
    for x, i in zip(C, sira):
        m = re.search(r'\(([^()/]+?) / ([^()/]+?)\)', x['s'])
        a, b = m.group(1).strip(), m.group(2).strip()
        if x['a'] not in (a, b): raise ValueError(f'{kod} C: "{x["a"]}" seçeneklerde yok: {x["s"]}')
        diger = b if x['a'] == a else a
        ikili = [diger, x['a']] if i else [x['a'], diger]
        x['secenek'] = ikili; x['d'] = i
        x['cumle'] = x['s'][:m.start()] + x['a'] + x['s'][m.end():]
        x['cumle'] = re.sub(r'\ba\(n\) (?=(\w))', lambda y: 'an ' if y.group(1).lower() in 'aeiou' else 'a ', x['cumle'])   # a(n): "an" cevabı ele vermesin (8-7)
        x['s'] = x['s'][:m.start()] + '(' + ' / '.join(ikili) + ')' + x['s'][m.end():]
    return True


# ------------------------------------------------------------------ 3. ses
def anahtar():
    import winreg
    with winreg.OpenKey(winreg.HKEY_CURRENT_USER, 'Environment') as k: return winreg.QueryValueEx(k, 'ELEVENLABS_API_KEY')[0]


def kokoro_mu(ses): return re.match(r'^[ab][fm]_[a-z]+$', ses) is not None


def parca_yolu(ses, metin):
    if kokoro_mu(ses):
        return PARCA / f'k-{ses}-{hashlib.md5(f"{ses}|{KOKORO_HIZ}|{metin}".encode("utf-8")).hexdigest()[:16]}.wav'
    return PARCA / f'{ses}-{hashlib.md5((ses + "|" + metin).encode("utf-8")).hexdigest()[:16]}.mp3'


def kokoro_toplu(I):
    """eksik Kokoro parçalarını tek seferde üretir (model bir kez yüklenir)"""
    import subprocess, tempfile
    isler, gorulen = [], set()
    for _, P, _ in I:
        for ses, metin in P:
            y = parca_yolu(ses, metin)
            if kokoro_mu(ses) and not y.exists() and y not in gorulen:
                gorulen.add(y); isler.append({'v': ses, 'l': 'en-gb' if ses[0] == 'b' else 'en-us', 'hiz': KOKORO_HIZ, 't': metin, 'yol': str(y)})
    if not isler: return
    PARCA.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile('w', suffix='.json', delete=False, encoding='utf-8') as f: json.dump(isler, f, ensure_ascii=False)
    subprocess.run([str(KOKORO_PY), '-I', str(Path(__file__).with_name('kokoro_parca.py')), f.name], check=True)
    Path(f.name).unlink()


def parca(ses, metin, say):
    y = parca_yolu(ses, metin)
    if y.exists(): return y, 0
    if kokoro_mu(ses):
        if say: return y, 0
        raise RuntimeError(f'Kokoro parçası üretilmemiş: {metin[:40]}')
    if say: return y, len(metin)
    g = {'text': metin, 'model_id': 'eleven_v4', 'language_code': 'en', 'voice_settings': {'stability': .5, 'similarity_boost': .83}}
    rq = urllib.request.Request(f'https://api.elevenlabs.io/v1/text-to-speech/{SESLER[ses]}?output_format=mp3_44100_128',
                                json.dumps(g).encode('utf-8'), {'xi-api-key': anahtar(), 'Content-Type': 'application/json'})
    y.parent.mkdir(parents=True, exist_ok=True); y.write_bytes(urllib.request.urlopen(rq, timeout=180).read())
    print(f'    + {ses}: {metin[:60]}', flush=True)
    return y, len(metin)


def oku(yol):
    import av, numpy as np
    c = av.open(str(yol)); rs = av.AudioResampler(format='flt', layout='mono', rate=RATE)
    a = np.concatenate([x.to_ndarray().reshape(-1) for fr in c.decode(audio=0) for x in rs.resample(fr)]).astype(np.float32); c.close()
    return a


def kirp(a):
    import numpy as np
    env = np.convolve(np.abs(a), np.ones(441) / 441, 'same'); i = np.nonzero(env > .01 * np.abs(a).max())[0]
    return a[max(0, i[0] - int(.03 * RATE)): min(len(a), i[-1] + int(.12 * RATE))] if len(i) else a


def yaz_mp3(a, yol):
    import av, numpy as np
    yol.parent.mkdir(parents=True, exist_ok=True)
    o = av.open(str(yol), 'w'); st = o.add_stream('libmp3lame', rate=RATE); st.layout = 'mono'; st.bit_rate = 64000
    a = np.clip(a, -1, 1).astype(np.float32)
    for n in range(0, len(a), 1152):
        f = av.AudioFrame.from_ndarray(np.ascontiguousarray(a[n:n + 1152].reshape(1, -1)), format='flt', layout='mono'); f.sample_rate = RATE
        for pk in st.encode(f): o.mux(pk)
    for pk in st.encode(None): o.mux(pk)
    o.close()


def birlestir(parcalar, yol):
    """[(ses, metin)] → tek dosya; satır başına zaman (sn) döndürür"""
    import numpy as np
    bos = np.zeros(int(ARA * RATE), np.float32); tum, zaman, t = [np.zeros(int(.3 * RATE), np.float32)], [], .3
    for ses, metin in parcalar:
        a = kirp(oku(parca_yolu(ses, metin)))
        zaman.append(round(t, 2)); tum += [a, bos]; t += (len(a) + len(bos)) / RATE
    yaz_mp3(np.concatenate(tum), yol)
    return zaman


def isler(kod, K):
    """→ [(çıktı adı, [(ses, metin)], denetlenecek cümleler)]"""
    S = K['sesler']; o = []
    for d in K['dinleme']:
        o.append((f'{d["id"]}.mp3', [(S[k], t) for k, t, _ in d['metin']], [t for _, t, _ in d['metin']]))
    k = K['konusma']; E = K.get('anlatici', 'eray')
    for i, x in enumerate(k['A']):
        o.append((f'a{i + 1}q.mp3', [(E, x['q'])], [x['q']])); o.append((f'a{i + 1}x.mp3', [(E, x['ex'])], [x['ex']]))
    for b in k['B']:
        for j, x in enumerate([b['model']] + b['items']):
            o.append((f'{b["resim"]}-{j}q.mp3', [(E, x['q'])], [x['q']])); o.append((f'{b["resim"]}-{j}a.mp3', [(E, x['a'])], [x['a']]))
    for i, x in enumerate(k['C']):
        o.append((f'c{i + 1}.mp3', [(E, x['cumle'])], [x['cumle']]))
    ks = k['D']['satirlar']; partner = next(x['k'] for x in ks if x['k'] != 'Sen')
    for i, x in enumerate(ks):
        if x['k'] == 'Sen': o.append((f'r{i + 1}x.mp3', [(E, x['ex'])], [x['ex']]))
        else: o.append((f'r{i + 1}.mp3', [(S.get(x['k'], E), x['t'])], [x['t']]))
    return o


# ------------------------------------------------------------------ 4. ses denetimi (Whisper)
ONBELLEK = PARCA / '_denetim.json'


HOSGORU = PARCA / '_hosgoru.txt'   # Kokoro'da hoş görülen Whisper farkları: fonemleri ayrıca gözden geçirilir


def kokoro_hosgor(yol, cumleler, so):
    """Kokoro yalnız kendi fonemlerini okur: kelime atlayamaz, ekleyemez, başka dilde okuyamaz (dil sabit en-gb/en-us).
    Whisper small kısa İngiliz aksanlı parçalarda kelime uyduruyor ("Yes, she is her", "Is he a cock?"; 13.12.2026, fonemler doğru: kˈʊk).
    Hoş görülür: eklenen kelime, benzer uzunlukta değişen kelime (en çok kelimelerin üçte biri).
    HATA kalır: atlanan kelime (duyulan boş), dil sorunu, çok sayıda fark."""
    kalan, hos, n = [], [], 0
    top = sum(len(c.split()) for c in cumleler)
    for x in so:
        m = re.match(r'metin "(.*)" ↔ duyulan "(.*)"$', x)
        if not m: kalan.append(x); continue
        h, d = m.group(1).split(), m.group(2).split()
        if not d or (h and abs(len(h) - len(d)) > 1): kalan.append(x); continue
        hos.append(x); n += max(len(h), 1)
    if n * 3 > max(top, 3): return so
    if hos:
        with open(HOSGORU, 'a', encoding='utf-8') as f: f.write(f'{yol.parent.parent.name}/{yol.name}\t' + ' | '.join(hos) + '\n')
    return kalan


def ses_denetle(yol, cumleler, kokoro=False):
    import ses_denetim as SD
    ob = json.loads(ONBELLEK.read_text(encoding='utf-8')) if ONBELLEK.exists() else {}
    h = hashlib.md5(yol.read_bytes() + json.dumps(cumleler, ensure_ascii=False).encode('utf-8')).hexdigest()
    if ob.get(h): return []
    tek = len(cumleler) == 1 and len(cumleler[0].split()) <= 2 and not kokoro
    so = SD.kelime_denetle(yol, cumleler[0].strip('.!?')) if tek else SD.metin_denetle(yol, cumleler)
    if so and kokoro: so = kokoro_hosgor(yol, cumleler, so)
    if not so: ob[h] = 1; ONBELLEK.write_text(json.dumps(ob), encoding='utf-8')
    return so


# ------------------------------------------------------------------ çıktı
def istemci(K, zamanlar):
    """sitenin okuyacağı JSON'lar (ses dosya adları ve satır zamanlarıyla)"""
    din = []
    for d in K['dinleme']:
        x = {k: v for k, v in d.items() if k not in ('metin',)}
        x['ses'] = d['id'] + '.mp3'
        x['metin'] = [{'k': k, 't': t, 'tr': tr, 'z': z} for (k, t, tr), z in zip(d['metin'], zamanlar.get(d['id'], [None] * len(d['metin'])))]
        if d['tur'] == 'kutu':
            r = random.Random(K['kod'] + d['id'] + 'kutu'); kutu = d['kutu'][:]
            while True:
                r.shuffle(kutu)
                if all(kutu[i] != m[1] for i, m in enumerate(d['maddeler'])): break
            x['kutu'] = kutu
        if d['tur'] == 'secim':
            x['sorular'] = [{'s': s['s'], 'tr': s['tr'], 'secenek': s['secenek'], 'd': s['d']} for s in d['sorular']]
        din.append(x)
    return din, K['konusma']


def main(a):
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    kodlar = [x for x in a if not x.startswith('--')]
    yalniz_denetim, say = '--denetle' in a, '--say' in a
    toplam, hata = 0, 0
    for kod in kodlar:
        K = json.loads((KAYNAK / f'{kod}.json').read_text(encoding='utf-8'))
        print(f'— {kod}')
        if not kitap_kapisi(kod, K): print(f'  ⛔ {kod} ÜRETİLMEDİ (kitap dışı kelime)'); hata += 1; continue
        secenekleri_diz(kod, K)
        if yalniz_denetim: continue
        I = isler(kod, K)
        if not say: kokoro_toplu(I)
        for _, P, _ in I:
            for ses, metin in P: toplam += parca(ses, metin, say)[1]
        if say: continue
        cik = VERI / kod; zaman, sorun = {}, 0
        for ad, P, cum in I:
            yol = cik / 'ses' / ad
            z = birlestir(P, yol)
            if ad.startswith('d'): zaman[ad[:-4]] = z
            so = ses_denetle(yol, cum, all(kokoro_mu(v) for v, _ in P))
            if so:
                sorun += 1; print(f'  ✗ {ad}:'); [print('      ' + s) for s in so]
        if sorun:
            print(f'  ⛔ {kod}: {sorun} ses sorunlu; JSON yazılmadı. Sorunlu parçayı {PARCA} içinden silip yeniden çalıştır.'); hata += 1; continue
        din, kon = istemci(K, zaman)
        (cik / 'dinleme.json').write_text(json.dumps(din, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
        (cik / 'konusma.json').write_text(json.dumps(kon, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
        print(f'  ✓ {kod}: dinleme.json + konusma.json + {len(I)} ses')
    if say: print('harcanacak karakter:', toplam)
    if not say and not yalniz_denetim:
        hazir = sorted(p.parent.name for p in VERI.glob('*/dinleme.json'))
        (VERI / 'dinleme_temalar.json').write_text(json.dumps(hazir), encoding='utf-8'); print('dinleme_temalar.json:', hazir)
    return 1 if hata else 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
