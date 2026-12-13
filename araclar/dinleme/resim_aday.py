"""Konuşma B bölümü resim adayları: kaynaktaki 'istem'den yerel motorla 3 aday + yan yana bakış sayfası.
python -I araclar/dinleme/resim_aday.py 5-1 5-3 ...     → D:/DevCache/gorsel-konusma/<kod>-<b>_<n>.png, <kod>-<b>_hepsi.jpg
Seçilen aday:  python -I araclar/dinleme/resim_aday.py --sec 5-1 b1 2   → calisma/veri/<kod>/konusma/b1.webp (768x576)"""
import json, subprocess, sys
from pathlib import Path

KOK = Path(__file__).resolve().parents[2]
KAYNAK = Path(__file__).resolve().parent / 'kaynak'
O = Path('D:/DevCache/gorsel-konusma')
G = 'D:/Projelerim/Görsel Sistemi/gorsel.py'
EK = " Children's book illustration style, warm and friendly, clean simple background."
# "simple headscarf" bandana gibi çiziliyor (13.12.2026, reddedildi): açık tarif
BASORTU = 'a hijab headscarf wrapped around her head that covers all of her hair, her ears and her neck'


def duzelt(t):
    t = t.replace('wears a simple headscarf', 'wears ' + BASORTU).replace('wearing a simple headscarf', 'wearing ' + BASORTU)
    t = t.replace('a simple headscarf', BASORTU)
    return t.replace('long skirts', 'long skirts down to the ankles').replace('long skirt.', 'long skirt down to the ankles.') \
            .replace('long skirt,', 'long skirt down to the ankles,').replace('long skirt and', 'long skirt down to the ankles and')


def uret(kod):
    from PIL import Image
    K = json.loads((KAYNAK / f'{kod}.json').read_text(encoding='utf-8'))
    for b in K['konusma']['B']:
        ad = f'{kod}-{b["resim"]}'
        if not (O / f'{ad}_3.png').exists():
            subprocess.run([sys.executable, G, duzelt(b['istem']) + EK, '--cikti', str(O / f'{ad}.png'), '--boyut', 'yatay', '--stil', 'cizim',
                            '--mod', 'genel', '--adet', '3'], check=True, stdout=subprocess.DEVNULL)
        ims = [Image.open(O / f'{ad}_{i}.png').resize((512, 384)) for i in (1, 2, 3)]
        c = Image.new('RGB', (1536, 384), 'white')
        for i, im in enumerate(ims): c.paste(im, (512 * i, 0))
        c.save(O / f'{ad}_hepsi.jpg', quality=82); print('hazır:', ad, flush=True)


def sec(kod, b, n):
    from PIL import Image
    d = KOK / 'calisma' / 'veri' / kod / 'konusma'; d.mkdir(parents=True, exist_ok=True)
    Image.open(O / f'{kod}-{b}_{n}.png').convert('RGB').resize((768, 576), Image.LANCZOS).save(d / f'{b}.webp', quality=80, method=6)
    print('seçildi:', kod, b, n)


if __name__ == '__main__':
    O.mkdir(parents=True, exist_ok=True)
    if sys.argv[1] == '--sec': sec(*sys.argv[2:5])
    else:
        for kod in sys.argv[1:]: uret(kod)
