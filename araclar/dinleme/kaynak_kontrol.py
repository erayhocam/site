"""Dinleme/konuşma kaynak dosyalarının yapı denetimi (kitap kapısından ayrı; dinleme_uret.py --denetle onu yapar).
python -I araclar/dinleme/kaynak_kontrol.py 5-1 5-3 ...
Bakar: alanlar ve sayılar, Kokoro ses adları, kadın/erkek ses tutarlılığı, Türkçe harf/ad (konuşulan metinde), kutu/madde eşleşmesi,
C maddelerinde tek "(x / y)", d2 cevabının metinde geçmesi."""
import json, re, sys
from pathlib import Path

KAYNAK = Path(__file__).resolve().parent / 'kaynak'
KADIN = {'af_heart', 'af_bella', 'af_sarah', 'af_nicole', 'bf_emma', 'bf_isabella'}
ERKEK = {'am_michael', 'am_fenrir', 'am_puck', 'bm_george', 'bm_fable', 'bm_lewis'}
TR = re.compile(r'[çğıöşüÇĞİÖŞÜ]')
KADIN_AD = set('teacher mum mother grandmother grandma aunt sister girl woman mrs ms miss kate emma mary susan sarah lucy anna jane amy linda laura '
               'lisa helen alice elif zeynep sally jenny sophie nancy julia rose ella mia lily olivia'.split())
ERKEK_AD = set('dad father grandfather grandpa uncle brother boy man mr tom john jack david daniel kevin bill mike sam ben harry peter paul max '
               'james leo alex adam george larry atlas oliver jason mark nick ryan'.split())


def kontrol(kod):
    S = []
    K = json.loads((KAYNAK / f'{kod}.json').read_text(encoding='utf-8'))
    ses = K.get('sesler', {}); an = K.get('anlatici')
    if an not in KADIN | ERKEK: S.append(f'anlatici Kokoro sesi değil: {an}')
    for k, v in ses.items():
        if v not in KADIN | ERKEK: S.append(f'ses Kokoro değil: {k}={v}')
        ilk = k.lower().split()[0]
        if ilk in KADIN_AD and v in ERKEK: S.append(f'KADIN konuşmacı erkek sesiyle: {k}={v}')
        if ilk in ERKEK_AD and v in KADIN: S.append(f'ERKEK konuşmacı kadın sesiyle: {k}={v}')
    D = {d['id']: d for d in K['dinleme']}
    if sorted(D) != ['d1', 'd2', 'd3']: S.append(f'dinleme idleri: {sorted(D)}')
    for d in K['dinleme']:
        kisiler = {m[0] for m in d['metin']}
        eksik = kisiler - set(ses)
        if eksik: S.append(f'{d["id"]}: sesi olmayan konuşmacı {eksik}')
        if len(kisiler) > 1:
            sesler = [ses.get(k) for k in kisiler]
            if len(set(sesler)) < len(sesler): S.append(f'{d["id"]}: iki konuşmacı aynı seste {sorted(kisiler)}')
        for m in d['metin']:
            if TR.search(m[1]): S.append(f'{d["id"]}: konuşulan metinde Türkçe harf: {m[1][:50]}')
    d1, d2, d3 = D.get('d1'), D.get('d2'), D.get('d3')
    if d1:
        if d1.get('tur') != 'kutu' or len(d1.get('kutu', [])) != 7 or len(d1.get('maddeler', [])) != 6: S.append('d1: kutu 7 / madde 6 değil')
        cev = [m[1] for m in d1.get('maddeler', [])]
        if any(c not in d1['kutu'] for c in cev) or len(set(cev)) != 6: S.append(f'd1: cevaplar kutuda değil ya da tekrar: {cev}')
        for m in d1['maddeler']:
            if m[0].count('___') != 1: S.append(f'd1 madde boşluk sayısı: {m[0]}')
    if d2:
        if d2.get('tur') != 'yaz' or len(d2.get('maddeler', [])) != 5: S.append('d2: yaz / 5 madde değil')
        metin = ' '.join(m[1] for m in d2['metin']).lower()
        for m in d2['maddeler']:
            if m[0].count('___') != 1: S.append(f'd2 madde boşluk sayısı: {m[0]}')
            if m[1].lower() not in metin: S.append(f'd2 cevap metinde yok: {m[1]}')
    if d3:
        if d3.get('tur') != 'secim' or len(d3.get('sorular', [])) != 5: S.append('d3: secim / 5 soru değil')
        for q in d3.get('sorular', []):
            if len(q.get('yanlis', [])) != 2 or q['dogru'] in q['yanlis']: S.append(f'd3 seçenek: {q["s"]}')
    k = K['konusma']
    if len(k.get('A', [])) != 6: S.append('A: 6 soru değil')
    if len(k.get('B', [])) != 2 or any(len(b.get('items', [])) != 3 for b in k['B']): S.append('B: 2 resim × 3 madde değil')
    for b in k.get('B', []):
        if not b.get('istem'): S.append(f'B {b.get("resim")}: istem yok')
    if len(k.get('C', [])) != 8: S.append('C: 8 madde değil')
    for c in k.get('C', []):
        m = re.findall(r'\(([^()/]+?) / ([^()/]+?)\)', c['s'])
        if len(m) != 1 or c['a'] not in m[0]: S.append(f'C: {c["s"]} → {c["a"]}')
    sat = k.get('D', {}).get('satirlar', [])
    if not sat or sat[0]['k'] == 'Sen' or not (3 <= sum(s['k'] == 'Sen' for s in sat) <= 5): S.append('D: satır düzeni')
    for s in sat:
        if s['k'] != 'Sen' and s['k'] not in ses: S.append(f'D: sesi olmayan partner {s["k"]}')
        t = s.get('t') or s.get('ex') or ''
        if TR.search(t): S.append(f'D: konuşulan metinde Türkçe harf: {t[:50]}')
    for x in k.get('A', []) + [y for b in k.get('B', []) for y in [b['model']] + b['items']]:
        t = x.get('ex') or x.get('a') or ''
        if TR.search(t + x['q']): S.append(f'A/B: Türkçe harf: {x["q"]} / {t}')
    return S


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    for kod in sys.argv[1:]:
        try: S = kontrol(kod)
        except Exception as e: S = [f'OKUNAMADI: {e!r}']
        print(f'{kod}: ' + ('✓' if not S else '\n   ' + '\n   '.join(S)))
