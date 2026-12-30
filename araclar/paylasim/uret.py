"""Paylaşım (og:image) görselleri, 1200x630. python -X utf8 araclar/paylasim/uret.py [genel|bolum|tema|kod]
→ ortak/paylasim.jpg (genel, C adayı) ve ortak/paylasim/<bölüm adı ya da tema kodu>.jpg. Simgeler simge/ (saydam PNG).
Görsel değişince ?v= artır: seo_sayfalar.py, elle yazılan sayfalar, sinav-hazirlik, veli portalı, ogretmen-ornek/yayin/vitrin_uret.py.
Kural: önemli her şey ortadaki 630x630 karede kalır (WhatsApp küçük önizlemede kare kırpar). Okul adı yok."""
import html, json, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from PIL import Image
K = Path(__file__).parent; SITE = K.parents[1]; O = SITE / 'ortak'; S = K / 'simge'
CHROME = r'C:\Program Files\Google\Chrome\Application\chrome.exe'
GEC = Path(tempfile.mkdtemp(dir=r'D:\DevCache\claude-tmp'))
u = lambda p: Path(p).resolve().as_uri()
e = html.escape
SR = {5: '#d39a55', 6: '#3d8aa6', 7: '#5a63b0', 8: '#1c3563'}
CSS = f"""
@font-face{{font-family:Marka;font-weight:800;src:url({u(SITE/'ortak/fonts/baloo2-800-latin.woff2')})}}
*{{box-sizing:border-box;margin:0;padding:0}}
html,body{{width:1200px;height:630px;overflow:hidden}}
body{{font-family:'Segoe UI';color:#1c3563;position:relative;background-color:#f4f7fa;background-image:
 radial-gradient(620px 460px at 96% -6%,color-mix(in srgb,var(--r) 42%,transparent),transparent 70%),
 radial-gradient(560px 460px at -4% 22%,rgba(211,154,85,.30),transparent 68%),
 radial-gradient(620px 420px at 78% 108%,rgba(90,99,176,.24),transparent 68%),
 radial-gradient(520px 400px at 6% 104%,rgba(61,138,166,.32),transparent 68%)}}
body:before{{content:'';position:absolute;inset:0 0 auto;height:9px;background:linear-gradient(90deg,#1c3563,#3d8aa6 50%,#d39a55)}}
.orta{{position:absolute;left:285px;width:630px;top:9px;bottom:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}}
.marka{{font-family:Marka,'Segoe UI';font-weight:800;line-height:1;background:linear-gradient(90deg,#1c3563 0,#1c3563 43%,#2b6f88 52%,#d39a55 100%);-webkit-background-clip:text;color:transparent;white-space:nowrap}}
.kart{{position:absolute;width:236px;background:rgba(255,255,255,.86);border:1.5px solid #fff;border-radius:26px;box-shadow:0 2px 4px rgba(20,38,74,.06),0 14px 32px rgba(20,38,74,.13);display:flex;align-items:center;gap:12px;padding:0 8px 0 14px;font-weight:800;font-size:23px;line-height:1.14}}
.kart .k{{flex:none;width:70px;height:74px;display:flex;align-items:center;justify-content:center}}
.kart .k img{{max-width:70px;max-height:74px;filter:drop-shadow(0 4px 5px rgba(20,38,74,.2))}}
.kart .n{{flex:none;width:66px;height:66px;border-radius:20px;color:#fff;font:800 40px/70px Marka;text-align:center}}
.sol{{left:34px}}.sag{{right:34px}}
.hap{{border-radius:99px;font-weight:700;white-space:nowrap}}
.adres{{background:#1c3563;color:#fff;font-size:27px;padding:8px 26px 11px}}
.buyuk{{filter:drop-shadow(0 14px 18px rgba(20,38,74,.24))}}
h1{{font-weight:900;letter-spacing:-.02em;line-height:1.06;text-wrap:balance}}
.ust{{display:flex;align-items:center;gap:12px}}
"""
img = lambda ad, st='', c='': f'<img src="{u(S/(ad+".png"))}" style="{st}" class="{c}">'
LOGO = u(SITE / 'ortak/logo/es-512.png')
def yan(liste):
    """liste: 4 ya da 6 öğe; (simge adı | sınıf no, etiket). Sol sütun önce."""
    y = len(liste) // 2; h = 122 if y == 3 else 138; ara = 26; bas = (639 - (y * h + (y - 1) * ara)) / 2; o = ''
    for i, (s, t) in enumerate(liste):
        ic = f'<span class="n" style="background:{SR[s]}">{s}.</span>' if isinstance(s, int) else f'<span class="k">{img(s)}</span>'
        o += f'<div class="kart {"sol" if i < y else "sag"}" style="top:{bas + (i % y) * (h + ara):.0f}px;height:{h}px">{ic}<span>{t}</span></div>'
    return o
# yan kartlı sayfada başlık 570 px'e sığana kadar küçülür (kartlara değmesin)
SIGDIR = '''<script>document.fonts.ready.then(()=>{const h=document.querySelector('h1');if(!h||!document.querySelector('.kart'))return;const r=document.createRange();r.selectNodeContents(h);let b=parseFloat(getComputedStyle(h).fontSize);while(b>36&&r.getBoundingClientRect().width>570)h.style.fontSize=(b-=1)+'px'})</script>'''
def sayfa(ic, renk='#3d8aa6'): return f'<!doctype html><meta charset=utf-8><style>:root{{--r:{renk}}}{CSS}</style><body>{ic}{SIGDIR}'
MARKA = f'<div class="ust"><img src="{LOGO}" height=62><span class="marka" style="font-size:46px;padding-top:7px">Eray Hocam</span></div>'
ADRES = '<div class="hap adres" style="margin-top:24px">erayhocam.com</div>'
SINIF4 = [(n, '<b style="font-size:30px">sınıf</b>') for n in (5, 6, 7, 8)]

GENEL = {
 'A': sayfa(f'''<div class="orta"><img src="{LOGO}" height=208 style="margin-bottom:18px"><div class="marka" style="font-size:112px">Eray Hocam</div>
   <div class="hap" style="background:#fff;border:2px solid #d5e6ec;color:#2b6f88;font-size:37px;padding:7px 34px 12px;margin-top:10px">5–8. sınıf İngilizce</div>{ADRES}</div>'''
   + yan([('kitap', 'Konu<br>Anlatımları'), ('video', 'Video<br>Dersler'), ('liste', 'Kelime<br>Listeleri'), ('kalem', 'Alıştırma,<br>Oyunlar'), ('sinav', 'Sınava<br>Hazırlık'), ('grafik', 'Veli<br>Portalı')])),
 'B': sayfa(f'''<div class="orta" style="left:200px;width:800px;padding-bottom:150px">{MARKA}
   <h1 style="font-size:67px;margin-top:20px">İngilizce dersine<br>dair her şey,<br><span class="marka" style="font-family:inherit;font-weight:900;line-height:1.2">tek bir yerde.</span></h1></div>'''
   + '<div style="position:absolute;left:34px;right:34px;bottom:34px;height:132px;border-radius:30px;background:rgba(255,255,255,.86);border:1.5px solid #fff;box-shadow:0 14px 32px rgba(20,38,74,.14);display:flex;justify-content:space-around;align-items:center;padding:0 14px">'
   + ''.join(f'<div style="text-align:center;font-weight:700;font-size:20px;width:134px">{img(a,"height:72px;max-width:84px;object-fit:contain;display:block;margin:0 auto 5px")}{t}</div>' for a, t in
     [('kitap','Konular'),('liste','Kelimeler'),('video','Videolar'),('kalem','Alıştırma'),('sinav','Sınav'),('pusula','LGS'),('kamera','Ödev'),('grafik','Veli')]) + '</div>'
   + '<div class="hap adres" style="position:absolute;right:34px;top:36px;font-size:23px;padding:6px 20px 9px">erayhocam.com</div><div class="hap" style="position:absolute;left:34px;top:36px;background:#fff;color:#2b6f88;font-size:23px;padding:6px 20px 9px">5–8. sınıf</div>'),
 'C': sayfa(f'''<div class="orta" style="padding-bottom:6px"><img src="{LOGO}" height=196 style="margin-bottom:16px"><div class="marka" style="font-size:112px">Eray Hocam</div>
   <h1 style="font-size:36px;margin-top:8px;font-weight:800">İngilizce dersine dair her şey</h1>
   <div style="display:flex;gap:12px;margin-top:22px">{''.join(f'<span class="hap" style="background:{SR[n]};color:#fff;font-size:27px;padding:6px 20px 9px">{n}. sınıf</span>' for n in SR)}</div></div>'''
   + ''.join(img(a, f'position:absolute;{p};transform:rotate({d}deg)', 'buyuk') for a, p, d in
     [('kitap','left:40px;top:52px;width:176px',-10),('video','left:112px;top:248px;width:158px',5),('liste','left:36px;top:432px;width:164px',-6),
      ('kalem','right:46px;top:48px;width:176px',8),('sinav','right:122px;top:236px;width:134px',-6),('pusula','right:42px;top:430px;width:152px',6)])),
}
# ad: (simge, başlık, alt satır, renk, yan kartlar)
BOLUM = {
 'konular': ('kitap', 'Konu Anlatımları', 'Kurallar, örnekler, sık yapılan hatalar', '#e0685a', SINIF4),
 'kelimeler': ('liste', 'Kelime Listeleri', 'Anlamı ve okunuşuyla, PDF olarak', '#1f9a96', SINIF4),
 'videolar': ('video', 'Video Dersler', 'Kısa dersler ve yazılı çözümleri', '#2b6f88', [('kitap', 'Dil<br>bilgisi'), ('t-hedef', 'Mini<br>sorular'), ('sinav', 'Yazılı<br>çözümleri'), ('kalem', 'Sonra<br>alıştırma')]),
 'sarkilar': ('nota', 'Şarkılarla Öğren', 'Dil bilgisi şarkıları, sözleri ve Türkçesi', '#8a4fb0', None),
 'calisma': ('kalem', 'Alıştırma ve Oyunlar', 'Ekranda çöz ya da PDF yazdır', '#2f9d62', SINIF4),
 'sinav': ('sinav', 'Yazılıya Hazırlık', 'Deneme sınavları ve cevap anahtarları', '#d39a55', SINIF4),
 'yazili': ('t-hedef', 'Yazılıda Neler Çıkar?', 'Senaryolar, kazanımlar, örnek sorular', '#d9483b', SINIF4),
 'lgs': ('pusula', 'LGS Yolculuğu', 'Her hafta 20 soruluk kişiye özel set', '#1c3563', None),
 'odev': ('kamera', 'Ödev ve Soru Gönder', 'Fotoğrafını çek, öğretmenine gönder', '#7a4fb5', None),
 'veli': ('grafik', 'Veli Portalı', 'Sınav sonucu, konu analizi, dönem raporu', '#2b6f88', None),
 'takip': ('grafik', 'Çocuğunuzun İngilizcesini Takip Edin', 'Ücretsiz başvuru · 5–8. sınıf', '#1b8a78', None),
 'veli-rehberi': ('ev', 'Veliler İçin Rehber', 'İngilizce bilmeseniz de destek olabilirsiniz', '#d39a55', None),
 'ogretmen': ('o-materyal', 'Öğretmenler İçin Materyaller', '5–8. sınıf İngilizce · ücretsiz', '#5a63b0', [('o-yillik', 'Planlar'), ('o-dinleme', 'Dinleme<br>sınavı'), ('o-yazili', 'Yazılı<br>hazırlayıcı'), ('o-konusma', 'Konuşma<br>kartları')]),
 'planlar': ('o-yillik', 'Yıllık ve Günlük Planlar', '2026-2027 · Word dosyası · ücretsiz', '#1f7f86', SINIF4),
 'dinleme': ('o-dinleme', 'Dinleme Sınavları', 'Ses kayıtlı, cevap anahtarlı', '#7a4fb5', SINIF4),
 'yazili-hazirlayici': ('o-yazili', 'Açık Uçlu Yazılı Hazırlayıcı', 'PDF ve Word, cevap anahtarıyla', '#3d8aa6', SINIF4),
 'tahta': ('o-tahta', 'Tahta Modu', 'Akıllı tahtada takım yarışması', '#1b9aaa', SINIF4),
 'saat': ('saat', 'Sayaç ve Sınav Saati', 'Akıllı tahtada tam ekran, ücretsiz', '#1f4f9e', None),
 'sozluk': ('sozluk', 'Okul Sözlüğü', 'Anlamı, okunuşu, kitaptaki sayfası', '#3d8aa6', SINIF4),
 'tatil': ('o-yillik', 'Yarıyıl Tatili Planı', '2 hafta, hafta içi günde 20 dakika', '#2b7bd6', SINIF4),
 'sifirdan': ('kitap', 'Sıfırdan İngilizce', 'Yetişkinler için ücretsiz videolu başlangıç', '#2f7d57', [('video', '64 kısa<br>video'), ('liste', 'Kolaydan<br>zora'), ('kalem', 'Kelime<br>oyunları'), ('ev', 'Evden,<br>üyeliksiz')]),
 'hikaye': ('t-ders-turkce', 'Hikâye Kitapları', '6. sınıf · özetler, kelimeler, sorular', '#3d8aa6', None),
}
TEMA_S = {'5-1':'t-school','6-1':'t-school','5-2':'t-classroom','6-2':'t-classroom','5-3':'t-personal','6-3':'t-personal','5-4':'aile','6-4':'aile','5-5':'sehir','6-5':'sehir',
 '5-6':'dunya','6-6':'dunya','5-7':'doga','6-7':'doga','5-8':'uzay','6-8':'uzay','7-1':'t-appearance','7-2':'t-sports','7-3':'t-biographies','7-4':'t-animals','7-5':'t-television',
 '7-6':'kutlama','7-7':'hayal','7-8':'bina','7-9':'cevre','7-10':'gezegen','8-1':'t-friendship','8-2':'t-teen','8-3':'t-kitchen','8-4':'t-phone','8-5':'t-internet','8-6':'macera','8-7':'turizm','8-8':'evisi','8-9':'t-ders-fen','8-10':'afet'}
TEMA_YAN = [('kitap', 'Konu<br>Anlatımı'), ('liste', 'Kelimeler'), ('sinav', 'Çalışma<br>Kâğıtları'), ('kalem', 'Oyunlar')]
def dev(ad):   # yan kart yoksa iki yanda büyük, hafif eğik aynı simge (kenardan taşar)
    return img(ad, 'position:absolute;left:-46px;top:170px;width:290px;transform:rotate(-12deg);opacity:.9', 'buyuk') + img(ad, 'position:absolute;right:-46px;top:170px;width:290px;transform:rotate(12deg);opacity:.9', 'buyuk')
def bolum(ad):
    s, b, a, r, y = BOLUM[ad]
    n = max(len(w) for w in b.split()); boy = 54 if len(b) > 30 else 66 if 16 <= len(b) <= 20 and n <= 11 else 74 if len(b) <= 22 and n <= 12 else 64
    return sayfa(f'<div class="orta">{MARKA}{img(s, "height:176px;max-width:260px;object-fit:contain;margin:18px 0 12px", "buyuk")}<h1 style="font-size:{boy}px;max-width:620px">{e(b)}</h1><div style="font-size:29px;font-weight:600;color:#45546b;margin-top:12px;max-width:610px">{e(a)}</div>{ADRES}</div>' + (yan(y) if y else dev(s)), r)
def tema(t):
    s = TEMA_S[t['kod']]; b = t['title'].upper(); n = max(len(w) for w in b.split()); boy = 74 if len(b) <= 16 else 60 if len(b) <= 28 else 50
    boy = min(boy, int(600 / (n * .68)), 68 if len(b) >= 14 else 99)
    return sayfa(f'''<div class="orta">{MARKA}{img(s, "height:170px;max-width:250px;object-fit:contain;margin:14px 0 12px", "buyuk")}
      <div style="display:flex;gap:10px;margin-bottom:10px"><span class="hap" style="background:{SR[t['sinif']]};color:#fff;font-size:27px;padding:4px 20px 8px">{t['sinif']}. Sınıf</span><span class="hap" style="background:#fff;border:2px solid {t['color']};font-size:27px;padding:2px 20px 6px">Tema {t['no']}</span></div>
      <h1 style="font-size:{boy}px;max-width:625px">{e(b)}</h1><div style="font-size:33px;font-weight:700;color:#45546b;margin-top:8px">{e(t['titleTr'])}</div></div>''' + yan(TEMA_YAN)
      + '<div class="hap adres" style="position:absolute;right:34px;bottom:30px;font-size:23px;padding:6px 20px 9px">erayhocam.com</div>', t['color'])
def ciz(is_):
    yol, h = is_; f = GEC / (yol.parent.name + yol.stem + '.html'); p = f.with_suffix('.png'); f.write_text(h, encoding='utf-8')
    subprocess.run([CHROME, '--headless=new', '--disable-gpu', '--hide-scrollbars', '--allow-file-access-from-files', f'--user-data-dir={GEC / ("p" + f.stem)}', '--window-size=1200,630', '--virtual-time-budget=3000', f'--screenshot={p}', f.as_uri()], capture_output=True, timeout=90)
    im = Image.open(p).convert('RGB'); assert im.size == (1200, 630), im.size
    im.save(yol, quality=88, optimize=True, progressive=True); assert yol.stat().st_size < 300 * 1024; return yol.name
if __name__ == '__main__':
    T = json.loads((SITE / 'calisma/veri/temalar.json').read_text(encoding='utf-8')); q = sys.argv[1:]; L = []; eksik = set()
    var = lambda s: (S / f'{s}.png').exists() or eksik.add(s)
    L += [('genel', O / 'paylasim.jpg', GENEL['C'])]
    L += [('bolum', O / f'paylasim/{a}.jpg', bolum(a)) for a in BOLUM if var(BOLUM[a][0])]
    L += [('tema', O / f'paylasim/{t["kod"]}.jpg', tema(t)) for t in T if var(TEMA_S[t['kod']])]
    L = [(y, h) for g, y, h in L if not q or g in q or y.stem in q]
    with ThreadPoolExecutor(6) as p: print(len(list(p.map(ciz, L))), 'görsel; eksik simge:', sorted(eksik))
