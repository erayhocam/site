# -*- coding: utf-8 -*-
"""Gemini Notebook çizgi roman PDF'ini siteye aktarır (20.12.2026 pilot).

Kullanım:
  python -I araclar/cizgi/cizgi_aktar.py <kod> <pdf> --satir "0-1,2-4,5-6,7-9" [--kaynak d1] [--en 900]

--satir: her sayfanın altında gösterilecek replik sıraları (dinleme.json'daki d1 metninin 0'dan başlayan sırası),
         sayfa sayfa virgülle; "-" o sayfada replik yok demektir. Sayfa sayısı PDF'inkiyle aynı olmalı.
Çıktı: calisma/veri/<kod>/cizgi/<n>.webp, calisma/veri/<kod>/cizgi.json; calisma/veri/cizgi_temalar.json listesine ekler.
Metin ve ses çizgi romandan alınmaz: sayfadaki replikler dinlemenin (kitap kapısından ve Whisper'dan geçmiş) metnidir.
"""
import argparse, io, json, sys
from pathlib import Path

import pymupdf
from PIL import Image

KOK = Path(__file__).resolve().parents[2]
VERI = KOK / 'calisma' / 'veri'


def araliklar(s, n_sayfa, n_satir):
    parcalar = [p.strip() for p in s.split(',')]
    if len(parcalar) != n_sayfa:
        sys.exit(f'HATA: --satir {len(parcalar)} sayfa diyor, PDF {n_sayfa} sayfa')
    out, gorulen = [], []
    for p in parcalar:
        if p in ('', '-'):
            out.append([]); continue
        a, _, b = p.partition('-')
        r = list(range(int(a), int(b or a) + 1))
        out.append(r); gorulen += r
    if sorted(gorulen) != list(range(n_satir)) or gorulen != sorted(gorulen):
        sys.exit(f'HATA: replikler 0..{n_satir - 1} sırayla ve birer kez geçmeli; verilen: {gorulen}')
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('kod'); ap.add_argument('pdf')
    ap.add_argument('--satir', required=True)
    ap.add_argument('--kaynak', default='d1')
    ap.add_argument('--en', type=int, default=900)
    ap.add_argument('--kalite', type=int, default=80)
    ap.add_argument('--kirp', default='', help='sayfanın üstünden kırpılacak piksel (özgün boyutta), ör. "1:137,2:137" (başlık şeridi)')
    ap.add_argument('--degistir', action='append', default=[], help='sayfa yerine elle düzeltilmiş resim, ör. "1=D:/.../p1.png"')
    a = ap.parse_args()
    kirp = {int(k): int(v) for k, v in (p.split(':') for p in a.kirp.split(',') if p)}
    degistir = {int(k): v for k, v in (p.split('=', 1) for p in a.degistir)}

    dinleme = json.loads((VERI / a.kod / 'dinleme.json').read_text(encoding='utf-8'))
    d = next(x for x in dinleme if x['id'] == a.kaynak)
    doc = pymupdf.open(a.pdf)
    S = araliklar(a.satir, len(doc), len(d['metin']))

    hedef = VERI / a.kod / 'cizgi'
    hedef.mkdir(parents=True, exist_ok=True)
    for f in hedef.glob('*.webp'):
        f.unlink()
    sayfalar, toplam = [], 0
    for n, sayfa in enumerate(doc, 1):
        resimler = sayfa.get_images()
        if n in degistir:
            im = Image.open(degistir[n])
        elif len(resimler) == 1:          # Gemini PDF'i: sayfa başına tek tam boy resim, aynen alınır
            im = Image.open(io.BytesIO(doc.extract_image(resimler[0][0])['image']))
        else:
            pix = sayfa.get_pixmap(dpi=200)
            im = Image.frombytes('RGB', (pix.width, pix.height), pix.samples)
        im = im.convert('RGB')
        if kirp.get(n):
            im = im.crop((0, kirp[n], im.width, im.height))
        if im.width > a.en:
            im = im.resize((a.en, round(im.height * a.en / im.width)), Image.LANCZOS)
        yol = hedef / f'{n}.webp'
        im.save(yol, 'WEBP', quality=a.kalite, method=6)
        toplam += yol.stat().st_size
        sayfalar.append({'r': f'{n}.webp', 'w': im.width, 'h': im.height, 's': S[n - 1]})
        print(f'  {n}.webp {im.width}x{im.height} {yol.stat().st_size // 1024} KB  replik {S[n - 1]}')

    (VERI / a.kod / 'cizgi.json').write_text(json.dumps({'kaynak': a.kaynak, 'sayfalar': sayfalar}, ensure_ascii=False), encoding='utf-8')
    lp = VERI / 'cizgi_temalar.json'
    liste = json.loads(lp.read_text(encoding='utf-8')) if lp.exists() else []
    if a.kod not in liste:
        liste.append(a.kod)
    lp.write_text(json.dumps(sorted(liste), ensure_ascii=False), encoding='utf-8')
    print(f'{a.kod}: {len(sayfalar)} sayfa, toplam {toplam // 1024} KB')


if __name__ == '__main__':
    main()
