"""📱 Basılı kâğıtlara QR kod (20.12.2026, öneri Y13): tema özeti, kelime listesi ve çalışma kâğıdı PDF'lerinin başlığında.

Öğrenci kâğıdı telefonla okutunca sitedeki sayfası açılır (ses, cevaplar, video). Adrese ?k=qr eklenir:
ortak/sayac.js bu etiketi görünce kaynağı "kagit-qr" sayar (kişi tanınmaz), sonra etiketi adres çubuğundan siler.
QR SVG olarak sayfaya gömülür (keskin basılır). Ekranda gizli, yalnız yazdırmada / PDF'te görünür.
"""
import segno

SITE = "https://erayhocam.com"


def qr_adres(yol):
    """yol: '/kelimeler/5-sinif/x/' ya da '/calisma/#/t/5-1/ks/ws1' → etiketli tam adres (#'den önce ?k=qr)."""
    yol, _, kare = yol.partition("#")
    return SITE + yol + "?k=qr" + ("#" + kare if kare else "")


def qr_svg(yol):
    # M düzeyi: fotokopide %15'e kadar bozulmayı onarır. Kenar boşluğu 2 modül (beyaz kutu zaten çevreliyor).
    return segno.make(qr_adres(yol), error="m", micro=False, boost_error=False).svg_inline(
        scale=1, border=2, dark="#000", light="#fff", omitsize=True)


def qr_blok(yol, metin, sinif="eh-qr"):
    """Başlığa konan blok: kısa yazı + QR. metin: 'sesli dinle, kelime oyunları' gibi."""
    return (f'<span class="{sinif}" aria-hidden="true"><span class="eh-qr-y"><b>Telefonla okut</b>{metin}'
            f'<i>erayhocam.com</i></span><span class="eh-qr-k">{qr_svg(yol)}</span></span>')
