"""⏱️ /sayac/ /kronometre/ /saat/ /deneme-saati/ sayfalarını üretir (aynı uygulama, ayrı adres + başlık + tanıtım yazısı).
python -X utf8 araclar/saat/uret.py    Uygulama: saat/saat.js, saat/saat.css (değişince SURUM'u artır). Sayfaları elle değiştirme."""
# Başlık: aranan sözcük en başta, sonra 'Reklamsız' (02.01.2027; site adı başlığa eklenmez, Google zaten üstte gösterir). Açıklama 160 harfi geçmesin.
import html
from pathlib import Path
KOK = Path(__file__).resolve().parents[2]
SURUM = 2   # DİKKAT: adres /sinav ile BAŞLAMASIN; sunucu /sinav* isteklerini Sınava Hazırlık uygulamasına gönderir (404)
SM = {  # çizgi simgeler (24×24)
 'zil': '<circle cx="12" cy="13" r="7.5"/><path d="M12 9v4l2.6 1.8M2.8 6.2l3.4-3M21.2 6.2l-3.4-3"/><path class="cizgi" d="M3 3l18 18"/>',
 'tam': '<path d="M8.5 4H4v4.5M15.5 4H20v4.5M8.5 20H4v-4.5M15.5 20H20v-4.5"/>',
 'geri': '<path d="M4.5 12a7.5 7.5 0 1 0 2.4-5.5M4.5 4v4h4"/>',
 'arti': '<path d="M12 5v14M5 12h14"/>', 'kalem': '<path d="M4 20l1-4L16.5 4.5l3 3L8 19z"/>', 'tik': '<path d="M5 12.5l4.5 4.5L19 7.5"/>', 'kapat': '<path d="M6 6l12 12M18 6L6 18"/>',
 'bas': '<path d="M7 4.5v15l12.5-7.5z"/>', 'dur': '<path d="M7 5h3v14H7zM14 5h3v14h-3z"/>',
}
def sm(ad): return f'<svg class="sm{" dolu" if ad in ("bas", "dur") else ""}" viewBox="0 0 24 24" aria-hidden="true">{SM[ad]}</svg>'
def d(id, yazi, simge, sinif='b', ek=''): return f'<button type="button" class="d {sinif}" id="{id}"{ek}>{sm(simge)}<span>{yazi}</span></button>'

SEKME = [('sayac', 'sayac', 'Sayaç'), ('krono', 'kronometre', 'Kronometre'), ('saat', 'saat', 'Saat'), ('sinav', 'deneme-saati', 'Sınav')]
SAYFA = {
 'sayac': dict(baslik='Sayaç: Reklamsız, Tam Ekran Online Geri Sayım', tanim='Reklam yok, üyelik yok. Süreyi seçin, Başlat’a basın: kocaman rakamlar tam ekranda geri sayar, süre bitince alarm çalar. Telefon, bilgisayar ve akıllı tahtada.',
  yazi='''<h1>Online sayaç: reklamsız, tam ekran geri sayım</h1>
<p>Reklam yok, üyelik yok. Dakikayı seçin ve Başlat’a basın: rakamlar ekranı doldurur, sınıfın en arkasından da okunur. Zemindeki renk süreyle birlikte azalır; süre dolunca yumuşak bir alarm çalar.</p>
<h2>1, 3, 5, 10 dakika ya da istediğiniz süre</h2>
<p>Hazır sürelerden birine dokunun ya da Başka Süre ile dakikayı ve saniyeyi kendiniz girin. Süre işlerken duraklatabilir ya da bir dakika ekleyebilirsiniz.</p>
<h2>Akıllı tahtada nasıl kullanılır?</h2>
<p><span data-nosnippet>Tahtanın tarayıcısına <b>erayhocam.com/sayac</b> yazın ve Tam Ekran’a dokunun. Kurulum gerekmez.</span> Sayfa yanlışlıkla yenilense de sayaç kaldığı yerden sürer.</p>'''),
 'krono': dict(baslik='Kronometre: Reklamsız, Tam Ekran Online Süre Tutma', tanim='Reklam yok, üyelik yok. Başlat’a basın, kocaman rakamlarla tam ekranda süre tutun; durdurun, devam edin, sıfırlayın. Telefon, bilgisayar ve akıllı tahtada.',
  yazi='''<h1>Online kronometre: reklamsız, tam ekran</h1>
<p>Reklam yok, üyelik yok. Başlat’a basın, süre saniyenin onda biriyle birlikte işlesin. Durdurup kaldığı yerden devam edebilir ya da sıfırlayabilirsiniz.</p>
<h2>Klavyeyle kullanma</h2>
<p>Bilgisayarda boşluk tuşu kronometreyi başlatır ve durdurur.</p>
<h2>Sınıfta kullanma</h2>
<p><span data-nosnippet>Yarışma, okuma hızı ya da grup etkinliği için tahtada <b>erayhocam.com/kronometre</b> adresini açın ve Tam Ekran’a dokunun.</span></p>'''),
 'saat': dict(baslik='Online Saat: Saat Kaç? Reklamsız, Tam Ekran', tanim='Şu an saat kaç? Türkiye saati, saniyesi ve tarihiyle tam ekranda, kocaman rakamlarla. Reklam yok, üyelik yok. İsterseniz alarm da kurabilirsiniz.',
  yazi='''<h1>Online saat: reklamsız, tam ekran</h1>
<p>Şu an saatin kaç olduğunu, saniyesi ve bugünün tarihiyle kocaman gösterir. Reklam yok, üyelik yok. Türkiye saatini kullanır. Cihazınızın saati yanlışsa internet üzerinden düzeltilir.</p>
<h2>Online alarm nasıl kurulur?</h2>
<p>Alarm Kur’a dokunun, saati seçin. Saati gelince alarm bir dakika boyunca çalar; Sustur ile kapatabilirsiniz. Alarmın çalması için bu sayfanın açık ve cihazın uyanık kalması gerekir.</p>'''),
 'sinav': dict(baslik='Sınav Saati: Deneme ve Yazılı İçin, Reklamsız', tanim='Başlangıç ve bitiş saatini girin; saat, kalan süre ve bitiş akıllı tahtada tam ekran görünsün. Deneme, LGS provası ve yazılılar için. Reklam yok, üyelik yok.',
  yazi='''<h1>Akıllı tahta için sınav saati</h1>
<p>Reklam yok, üyelik yok. Başlangıç ve bitiş saatini girin, Saati Göster’e dokunun. Tahtada saat, kalan süre, başlangıç ve bitiş birlikte görünür. Sınıf yazmak isteğe bağlıdır.</p>
<h2>Süre dolunca ne olur?</h2>
<p>Ekranın rengi değişir ve yaklaşık altı saniyelik yumuşak bir alarm çalar. Yan sınıfta sınav sürüyorsa alarmı üstteki düğmeyle kapatabilirsiniz.</p>
<h2>Denemede ve yazılıda</h2>
<p>LGS provası, deneme sınavı ve yazılılar için uygundur. Tahtanın saati yanlış olsa bile sayfa doğru Türkiye saatini gösterir.</p>'''),
}
def sayfa(kip):
    s = SAYFA[kip]; yol = dict((k, y) for k, y, _ in SEKME)[kip]; e = html.escape; b = e(s['baslik']); t = e(s['tanim'])
    sekme = ''.join(f'<a href="/{y}/" data-kip="{k}" data-baslik="{e(SAYFA[k]["baslik"])}"{" class=acik" if k == kip else ""}>{a}</a>' for k, y, a in SEKME)
    git = ''.join(f'<a href="/{y}/">{ {"sayac": "Sayaç", "krono": "Kronometre", "saat": "Saat ve Alarm", "sinav": "Sınav Saati"}[k] }</a>' for k, y, a in SEKME if k != kip) + '<a href="/">İngilizce Dersleri</a>'
    hazir = ''.join(f'<button type="button" class="hz" data-dk="{n}" aria-label="{n} dakika">{n}</button>' for n in (1, 3, 5, 10, 15, 20, 30, 40, 60))
    return f'''<!doctype html>
<html lang="tr" translate="no">
<head>
<meta charset="utf-8"><meta name="google" content="notranslate">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{b}</title>
<meta name="description" content="{t}">
<meta name="theme-color" content="#eef5fa">
<link rel="icon" href="/ortak/logo/favicon.ico" sizes="any">
<link rel="icon" href="/ortak/logo/es-64.png" type="image/png">
<link rel="apple-touch-icon" href="/ortak/logo/apple-touch-icon.png">
<link rel="canonical" href="https://erayhocam.com/{yol}/">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Eray Hocam">
<meta property="og:locale" content="tr_TR">
<meta property="og:title" content="{b}">
<meta property="og:description" content="{t}">
<meta property="og:url" content="https://erayhocam.com/{yol}/">
<meta property="og:image" content="https://erayhocam.com/ortak/paylasim/saat.jpg?v=1">
<meta property="og:image:alt" content="Eray Hocam · Sayaç, kronometre, saat ve sınav saati">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">{{"@context":"https://schema.org","@type":"WebApplication","name":"{e(s['baslik'])}","url":"https://erayhocam.com/{yol}/","applicationCategory":"UtilitiesApplication","operatingSystem":"All","inLanguage":"tr","isAccessibleForFree":true,"offers":{{"@type":"Offer","price":"0","priceCurrency":"TRY"}}}}</script>
<link rel="preload" href="/ortak/fonts/baloo2-800-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/saat/saat.css?v={SURUM}">
<script>
(function () {{   // 1920×1000 = 16px; ekranla orantılı
  function o() {{ document.documentElement.style.fontSize = Math.max(8.5, 16 * Math.min(window.innerWidth / 1920 * (window.innerWidth < window.innerHeight ? 2 : 1), window.innerHeight / 1000)) + 'px'; }}
  o(); window.addEventListener('resize', o);
}})();
</script>
</head>
<body data-kip="{kip}">
<!-- Bu dosyayı araclar/saat/uret.py üretir; elle değiştirme. -->
<main id="ana">
<div id="ilk">
  <div id="dolgu"></div>
  <header class="ust">
    <a class="marka" href="/"><img src="/ortak/logo/es-128.png" alt=""><span>erayhocam.com</span></a>
    <nav class="sekme" aria-label="Araçlar">{sekme}</nav>
    <div class="sag">{d('dAlarm', 'Alarm Açık', 'zil', 'yesil')}{d('dDegis', 'Değiştir', 'kalem', 'dg', ' hidden aria-label="Değiştir"')}{d('dTam', 'Tam Ekran', 'tam', 'tamd', ' aria-label="Tam Ekran"')}</div>
  </header>

  <section id="sahne" aria-label="Saat">
    <div id="rakam"><div id="rakamIc" role="timer" aria-live="off"></div></div>
    <p id="soz" role="status"></p>
    <div class="alt" id="sayacKur" hidden>{hazir}<span class="dk">dakika</span><button type="button" class="hz dar" id="bBaska">Başka Süre</button>{d('bSayac', 'Başlat', 'bas', 'b yesil')}</div>
    <div class="alt" id="sayacGit" hidden>{d('bAra', 'Duraklat', 'dur', 'b sari')}{d('bDevam', 'Devam Et', 'bas', 'b yesil')}{d('bBastan', 'Baştan Başlat', 'geri', 'b yesil')}{d('bArti', '1 Dakika', 'arti')}{d('bSifir', 'Bitir', 'kapat')}</div>
    <div class="alt" id="kronoAlt" hidden>{d('bKBas', 'Başlat', 'bas', 'b yesil')}{d('bKDur', 'Durdur', 'dur', 'b sari')}{d('bKSil', 'Sıfırla', 'geri')}</div>
    <div class="alt" id="saatAlt" hidden>{d('bAlarm', 'Alarm Kur', 'zil', 'b')}{d('bAlarmSil', '', 'kapat', 'b yesil')}</div>
    <div id="bilgi" hidden>
      <div class="kutu" id="kSinif"><small>Sınıf</small><b id="bSinif"></b></div>
      <div class="kutu"><small>Başlangıç</small><b id="bBas"></b></div>
      <div class="kutu bitis"><small>Bitiş</small><b id="bBit"></b></div>
      <div class="kutu"><small id="kKalan">Kalan</small><b id="bKalan"></b></div>
    </div>
  </section>

  <section id="kur" aria-label="Sınav saati ayarı" hidden>
    <section class="satir"><h2>Sınıf <small>(isteğe bağlı)</small></h2><div class="sira" id="sSinif"></div></section>
    <div class="iki">
      <section class="satir"><h2>Başlangıç</h2><div class="zaman" id="zBas"></div></section>
      <section class="satir"><h2>Bitiş</h2><div class="zaman" id="zBit"></div></section>
    </div>
    <p id="sure" role="status"></p>
    {d('dGoster', 'Saati Göster', 'bas', 'b yesil')}
  </section>
</div>

<article id="yazi">
{s['yazi']}
<div class="git" data-nosnippet>{git}</div>
</article>
</main>

<div id="ort" hidden><div id="pen" role="dialog" aria-modal="true" aria-labelledby="penBas">
  <h2 id="penBas"></h2><div class="zaman" id="penZ"></div><p id="penNot">Alarmın çalması için bu sayfa açık kalmalı.</p>
  <div class="orta">{d('penYok', 'Vazgeç', 'kapat')}{d('penOk', 'Tamam', 'tik', 'b yesil')}</div>
</div></div>

<script src="/saat/saat.js?v={SURUM}"></script>
<script src="/ortak/sayac.js?v=1" defer></script>
</body>
</html>
'''
for k, y, _ in SEKME:
    (KOK / y).mkdir(exist_ok=True); (KOK / y / 'index.html').write_text(sayfa(k), encoding='utf-8', newline='\n'); print(y, len(SAYFA[k]['baslik']), len(SAYFA[k]['tanim']))
