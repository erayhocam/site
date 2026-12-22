"""Bütün 3B simgeleri saydam zeminli, kırpılmış PNG olarak simge/ klasörüne toplar."""
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as nd
K = Path(__file__).parent; E = K.parents[1]; C = K / 'simge'
def kes(im, ad, hepsi=False, esik=249):
    im = im.convert('RGB'); a = np.asarray(im).astype(int)
    p = np.pad(a.min(axis=2) >= esik, 1, constant_values=True)
    et, _ = nd.label(p); dolu = nd.binary_fill_holes(et != et[0, 0])[1:-1, 1:-1] if hepsi != 'delik' else ~np.isin(et, [i for i, b in enumerate(np.bincount(et.ravel())) if i and b > 40])[1:-1, 1:-1]
    dolu = nd.binary_opening(dolu, iterations=1)
    e, n = nd.label(dolu); boy = nd.sum(dolu, e, range(1, n + 1))
    dolu = np.isin(e, [i + 1 for i, b in enumerate(boy) if b > 60])
    m = Image.fromarray((nd.binary_erosion(dolu) * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(.8))
    im = im.copy(); im.putalpha(m); im = im.crop(m.getbbox()); im.save(C / f'{ad}.png'); print(ad, im.size)
for ad in 'ev grafik kalem kamera kitap liste pusula sinav video'.split():
    im = Image.open(E / f'ana-sayfa-ornekleri/ikonlar/{ad}.png').convert('RGBA'); im.crop(im.getchannel('A').getbbox()).save(C / f'{ad}.png')
for f in (E / 'instagram/senaryo/simge').glob('*.png'): kes(Image.open(f), 't-' + f.stem)
Y = E / 'ogretmen-ornek/yayin/ikon'
def izgara(f, sut, sat, adlar):
    im = Image.open(f); W, H = im.size
    for i, ad in enumerate(adlar):
        x, y = i % sut, i // sut
        kes(im.crop((x * W // sut, y * H // sat, (x + 1) * W // sut, (y + 1) * H // sat)), ad)
izgara(Y / 'kaynak-menu.jpg', 3, 1, ['o-materyal', 'o-tahta', 'o-giris'])
izgara(Y / 'kaynak-planlar.jpg', 2, 1, ['o-yillik', 'o-gunluk'])
izgara(Y / 'kaynak-dinleme.jpg', 1, 1, ['o-dinleme'])
izgara(Y / 'kaynak.jpg', 3, 2, ['o-akis', 'o-kelime', 'o-konusma', 'o-iki', 'o-anahtar', 'o-yazili'])
# 16'lı tablo: zeminde JPEG lekesi var (eşik düşük); nota, macera, gezegen, turizmdeki aralıklar saydam kalır
im = Image.open(K / 'kaynak-16.jpg'); W = im.width // 4
for i, ad in enumerate('aile sehir dunya doga uzay kutlama hayal bina cevre gezegen macera turizm evisi afet nota sozluk'.split()):
    kes(im.crop((i % 4 * W, i // 4 * W, (i % 4 + 1) * W, (i // 4 + 1) * W)), ad, 'delik' if ad in ('nota', 'macera', 'gezegen', 'turizm') else False, 240)
