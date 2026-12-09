# Paylaşım görseli (og:image) — 09.12.2026
# Kaynak: araclar/paylasim_gorseli.png (1200x630; Antigravity ile üretildi, kullanıcı 3 aday arasından seçti)
# Çıktı:  ortak/paylasim.jpg (sayfalardaki og:image bunu gösterir)
# Görsel değişince: yeni PNG'yi araclar/paylasim_gorseli.png olarak koy, bu betiği çalıştır,
# sonra og:image adresindeki ?v= sürümünü artır (WhatsApp eski önizlemeyi önbellekte tutar):
#   araclar/seo_sayfalar.py PAYLASIM_GORSELI + index.html, calisma/index.html,
#   sinav-hazirlik index.html ve deneme sayfaları, veli-bilgilendirme-portal index.html
# Logo ve "Eray Hocam" ortadaki 630x630 karede kalmalı (WhatsApp bazen kare kırpar). Okul adı konmaz.
$ErrorActionPreference = 'Stop'
$kok = Split-Path -Parent $PSScriptRoot
$png = Join-Path $PSScriptRoot 'paylasim_gorseli.png'
$jpg = Join-Path $kok 'ortak\paylasim.jpg'
python -c "from PIL import Image; import sys; im=Image.open(sys.argv[1]).convert('RGB'); assert im.size==(1200,630), im.size; im.save(sys.argv[2], quality=88, optimize=True, progressive=True)" $png $jpg
Get-Item $jpg | Select-Object Name, Length
