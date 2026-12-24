/* 📺 Tahta Modu (22.12.2026): akıllı tahta için öğretmen ekranı. Üyelik odev.erayhocam.com (/api/teacher/ben).
   Ekranlar: kapı → sınıf → tema → içerik menüsü → (konu listesi) → çerçeve. İçerik aynı sitenin sayfalarıdır; çerçeveye
   STIL eklenip site menüsü, giriş, ödev, veli, PDF bağlantıları gizlenir, izin verilmeyen adreslere gidilmez.
   Tahta oturumu (girişte "Bu bir akıllı tahta") 45 dk; son 5 dk uyarı + uzatma, dolunca kapanır. ES5. */
(function () {
  'use strict';
  if (window.top !== window.self) return;   // çerçevede kendisi açılmasın
  var yerel = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  var API = (yerel ? 'http://localhost:3000' : 'https://odev.erayhocam.com') + '/api/teacher';
  var VERI = '/calisma/veri/';
  var $ = function (id) { return document.getElementById(id); };
  function kac(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  if (!Element.prototype.closest) Element.prototype.closest = function (s) { var e = this; while (e && e.nodeType === 1) { if ((e.matches || e.msMatchesSelector || e.webkitMatchesSelector).call(e, s)) return e; e = e.parentNode; } return null; };
  function secimBagla(kap, fn) {
    kap.addEventListener('click', function (e) { var b = e.target.closest('.sec'); if (b && kap.contains(b)) fn(b); });
  }
  function isaretle(kap, sec) { var d = kap.querySelectorAll('.sec'); for (var i = 0; i < d.length; i++) d[i].classList.toggle('acik', sec(d[i])); }
  function al(yol, tamam, hata, gonder) {   // gonder: üyelik sunucusuna POST gövdesi
    var x = new XMLHttpRequest(), dis = yol.indexOf('http') === 0;
    x.open(gonder ? 'POST' : 'GET', yol, true); x.timeout = 15000;
    if (dis) x.withCredentials = true;
    if (gonder) x.setRequestHeader('Content-Type', 'application/json');
    x.onreadystatechange = function () {
      if (x.readyState !== 4) return;
      var j = null; try { j = JSON.parse(x.responseText); } catch (e) {}
      if (x.status >= 200 && x.status < 300 && j) tamam(j); else hata(x.status);
    };
    x.send(gonder ? JSON.stringify(gonder) : null);
  }

  // ---------- Üyelik ve oturum süresi ----------
  var tahtaOturumu = false, bitis = 0, acildi = false, canliYuklu = false;
  function sureKur(kalan) { bitis = Date.now() + kalan; uyariBak(); }
  function uyariBak() {
    if (!tahtaOturumu) return;
    var k = bitis - Date.now();
    if (k <= 0) { cikis(); return; }
    $('uyari').hidden = k > 5 * 60000;
    $('uyariYazi').textContent = 'Oturum ' + Math.ceil(k / 60000) + ' dakika sonra kapanacak.';
    boyutla();
  }
  setInterval(uyariBak, 5000);
  document.addEventListener('visibilitychange', uyariBak);
  $('dUzat').addEventListener('click', function () { al(API + '/tahta-uzat', function (j) { sureKur(j.kalan); }, function (s) { if (s === 401) kapiGoster(''); }, {}); });
  function kapiGoster(durum) {   // '' giriş · 'bekle' · 'hata'
    acildi = false; tahtaOturumu = false; $('uyari').hidden = true; cerceveKapat();
    var P = document.querySelectorAll('.pencere'); for (var i = 0; i < P.length; i++) P[i].hidden = true;
    ekran('kapi'); $('araclar').hidden = true;
    $('kapiGiris').hidden = durum !== ''; $('kapiBekle').hidden = durum !== 'bekle'; $('kapiHata').hidden = durum !== 'hata';
  }
  function cikis() {   // oturumu kapatır (süre dolunca ya da düğmeyle)
    kapiGoster('bekle'); var bit = function () { kapiGoster(''); };
    al(API + '/cikis', bit, bit, {});
  }
  function denetle() {
    kapiGoster('bekle');
    al(API + '/ben', function (j) {
      tahtaOturumu = !!j.tahta; acildi = true; $('araclar').hidden = false;
      if (tahtaOturumu) sureKur(j.kalan || 0);
      if (acildi) temalariAl();
      if (!canliYuklu) { canliYuklu = true; var c = document.createElement('script'); c.src = '/teacher/canli.js?v=1'; document.head.appendChild(c); }   // 🟢 Online Öğretmenler
    }, function (s) { kapiGoster(s === 401 ? '' : 'hata'); });
  }
  $('dYine').addEventListener('click', denetle);
  $('dCik').addEventListener('click', function () { if (tahtaOturumu) cikis(); else $('cikP').hidden = false; });
  $('dCikOturum').addEventListener('click', cikis);
  $('dCikMod').addEventListener('click', function () { location.href = '/teacher/'; });

  // ---------- Ekranlar ----------
  var EKRANLAR = ['kapi', 'eSinif', 'eTema', 'eMenu', 'eKonu'], simdi = 'kapi';
  var AY = { sinif: 0, tema: '' }, TEMALAR = null, YOLLAR = {}, DINLE = [];
  try { var k = JSON.parse(localStorage.getItem('eh-tahta-son') || 'null'); if (k) { AY.sinif = +k.sinif || 0; AY.tema = String(k.tema || ''); } } catch (e) {}
  function sakla() { try { localStorage.setItem('eh-tahta-son', JSON.stringify(AY)); } catch (e) {} }
  function tema(kod) { for (var i = 0; TEMALAR && i < TEMALAR.length; i++) if (TEMALAR[i].kod === kod) return TEMALAR[i]; return null; }
  function bas(t) { return t.title.toLowerCase().replace(/(^|[\s&-])([a-z])/g, function (m, b, c) { return b + c.toUpperCase(); }).replace(/ (And|In|The|Of|On|At)(?= )/g, function (w) { return w.toLowerCase(); }); }
  function turAd(t) { return (t.sinif < 7 ? 'Theme ' : 'Unit ') + t.no; }
  function ekran(ad) {
    simdi = ad;
    for (var i = 0; i < EKRANLAR.length; i++) $(EKRANLAR[i]).hidden = EKRANLAR[i] !== ad;
    document.documentElement.classList.toggle('cerceveli', ad === 'cerceve');
    $('ekran').hidden = ad === 'cerceve'; $('cerceve').hidden = ad !== 'cerceve';
    $('dGeri').hidden = ad === 'kapi' || ad === 'eSinif';
    var t = tema(AY.tema), gor = !!t && (ad === 'cerceve' || ad === 'eKonu');
    $('dTema').hidden = !gor; if (gor) $('dTemaAd').textContent = t.sinif + '. Sınıf · ' + bas(t);
    window.scrollTo(0, 0);
  }
  function temalariAl() {
    if (TEMALAR) { sinifGoster(); return; }
    var kalan = 3, bitti = function () { if (--kalan) return; if (!acildi) return; if (TEMALAR) sinifGoster(); else kapiGoster('hata'); };
    al(VERI + 'temalar.json?v=7', function (d) { TEMALAR = d.slice().sort(function (a, b) { return a.sinif - b.sinif || a.no - b.no; }); bitti(); }, bitti);
    al(VERI + 'ingilizce_yollar.json?v=7', function (d) { YOLLAR = d; bitti(); }, bitti);
    al(VERI + 'dinleme_temalar.json?v=7', function (d) { DINLE = d; bitti(); }, bitti);
  }
  function foto(t) { return '<span class="foto" style="background-image:url(/tahta/gorsel/' + t.kod + '.jpg)"></span>'; }
  function sinifGoster() {
    var h = ''; for (var s = 5; s <= 8; s++) {
      for (var n = 0, i = 0; i < TEMALAR.length; i++) if (TEMALAR[i].sinif === s) n++;
      h += '<button type="button" class="sec cam parlak s' + s + '" data-s="' + s + '"><span class="rakam">' + s + '</span><span>' + s + '. Sınıf</span><small>' + n + (s < 7 ? ' tema' : ' ünite') + '</small></button>';
    }
    $('sSinif').innerHTML = h;
    var t = tema(AY.tema); $('dSon').hidden = !t;
    if (t) $('dSon').innerHTML = foto(t) + '<span class="son-y"><small>Kaldığınız yer</small>' + kac(bas(t)) + '<i>' + t.sinif + '. Sınıf · ' + turAd(t) + '</i></span><span class="son-g">Devam et ›</span>';
    ekran('eSinif');
  }
  function temaGoster() {
    var h = '', n = 0;
    for (var i = 0; i < TEMALAR.length; i++) {
      var t = TEMALAR[i]; if (t.sinif !== AY.sinif) continue; n++;
      h += '<button type="button" class="sec cam" data-k="' + t.kod + '">' + foto(t) + '<span class="tno">' + t.no + '</span><span class="tad">' + kac(bas(t)) + '<small>' + kac(t.titleTr) + '</small></span></button>';
    }
    $('a2Sinif').textContent = AY.sinif + '. Sınıf'; $('sTema').innerHTML = h; $('sTema').className = n > 8 ? 'on' : ''; ekran('eTema');
  }
  function icerikler(t) {   // [ikon, ad, açıklama, adres] — adres '' ise konu listesi
    var Y = YOLLAR[t.kod] || {}, C = '/calisma/?ogretmen=1#/t/' + t.kod, L = [], dk = DINLE.indexOf(t.kod) >= 0;
    if (Y.g && Y.g.length) L.push(['sbook', 'Konu Anlatımı', Y.g.length + ' konu', '']);
    L.push(['exams', 'Çalışma Kâğıtları', t.kagitlar.length + ' kâğıt, dokunarak çözülür', C + '/kagit']);
    if (Y.k) L.push(['dict', 'Kelime Listesi', 'Sesli, Türkçe anlamlı', Y.k]);
    L.push(['cards', 'Kelime Alıştırmaları', 'Kart, test, yazma', C]);
    if (dk) { L.push(['listening', 'Dinleme', 'Metinler ve sorular', C + '/dinleme']); L.push(['speaking', 'Konuşma', 'Cümle ve diyaloglar', C + '/konusma']); }
    L.push(['games', 'Oyunlar', 'Temanın kelimeleriyle', C + '/oyun']);
    L.push(['team', 'Takım Yarışması', '2–4 takım, soru kutuları', '/tahta/yarisma/?tema=' + t.kod]);
    if (Y.oz) L.push(['list', 'Tema Özeti', 'Tekrar için tek sayfa', Y.oz]);
    return L;
  }
  var LISTE = [];
  function menuGoster() {
    var t = tema(AY.tema); if (!t) { sinifGoster(); return; }
    cerceveKapat(); LISTE = icerikler(t);
    $('ozet').innerHTML = foto(t) + '<span class="oz-y"><small>' + t.sinif + '. Sınıf · ' + turAd(t) + '</small><b>' + kac(bas(t)) + '</b>' + kac(t.titleTr) + '</span>';
    var h = '';
    for (var i = 0; i < LISTE.length; i++) { var x = LISTE[i];
      h += '<button type="button" class="sec cam parlak" data-i="' + i + '"><img src="/tahta/gorsel/ikon/' + x[0] + '.png" alt=""><span>' + x[1] + '<small>' + x[2] + '</small></span></button>'; }
    $('sIcerik').innerHTML = h; ekran('eMenu');
  }
  function konuGoster() {
    var t = tema(AY.tema), g = (YOLLAR[t.kod] || {}).g || [], h = ''; cerceveKapat();
    for (var i = 0; i < g.length; i++) { var x = t.gramer[i] || {};
      h += '<button type="button" class="sec cam" data-y="' + kac(g[i]) + '"><span class="tno">' + (i + 1) + '</span><span class="tad">' + kac(x.tr || '') + '<small lang="en">' + kac(x.en || '') + '</small></span></button>'; }
    $('sKonu').innerHTML = h; $('sKonu').className = g.length > 8 ? 'cok' : ''; ekran('eKonu');
  }
  $('dSon').addEventListener('click', function () { var t = tema(AY.tema); AY.sinif = t.sinif; menuGoster(); });
  secimBagla($('sSinif'), function (b) { AY.sinif = +b.getAttribute('data-s'); temaGoster(); });
  secimBagla($('sTema'), function (b) { AY.tema = b.getAttribute('data-k'); sakla(); menuGoster(); });
  secimBagla($('sIcerik'), function (b) { var x = LISTE[+b.getAttribute('data-i')]; if (!x[3]) konuGoster(); else cerceveAc(x[3], menuGoster); });
  secimBagla($('sKonu'), function (b) { cerceveAc(b.getAttribute('data-y') + '#tahta1', konuGoster); });
  $('dTema').addEventListener('click', menuGoster);
  $('dGeri').addEventListener('click', function () {
    if (simdi === 'eTema') sinifGoster(); else if (simdi === 'eMenu') { AY.sinif = tema(AY.tema).sinif; temaGoster(); } else if (simdi === 'eKonu') menuGoster();
    else if (simdi === 'cerceve') {
      if (IZ.length > 1) { IZ.pop(); git(IZ[IZ.length - 1]); } else donus();
    }
  });

  // ---------- Çerçeve ----------
  var IZINLI = /^\/(ingilizce|kelimeler|calisma|videolar|sarkilar|hikaye-kitaplari|sozluk|sozluk-ses|tahta\/yarisma)(\/|$)/;
  var STIL = 'html.eh-yanli body{padding-left:0!important;padding-bottom:0!important}' +
    '.eh-yan,.eh-altbar,.eh-perde,.eh-ust-sar,header.eh-ust,footer,.eh-alt,nav.cl-yol,.eh-paylas,.eh-qr,.eh-serit,.eh-gozlem,.eh-mp,#cl-hakkinda,#hakkinda,#ks-pdf,a[download],a[href*="wa.me"],a[href*=".pdf"],a[href^="http"]:not([href*="//' + location.host + '/"]),' +
    'a[href="/"],a[href^="/veli"],a[href^="/lgs"],a[href^="/sinav"],a[href^="/takip"],a[href^="/teacher"],a[href^="/ogretmen"],a[href^="/tatil"],a[href^="/yazili"],a[href^="/rehber"],a[href^="/kvkk"],[data-yazdir],a[href="#/ilerleme"],a[href="#/tekrar"],[data-ka="yaz"]{display:none!important}' +
    'html.th-oyun main{padding-top:0!important;padding-bottom:0!important}.th-oyun .cl-oyun-sar{margin-top:6px}.th-oyun .cl-oyun-cerceve{height:calc(100vh - 26px)!important}';
  var CR = null, IZ = [], donus = menuGoster, sonDoc = null, bekle = 0;
  function cerceveAc(adres, geri) {
    cerceveKapat(); donus = geri; IZ = [adres]; ekran('cerceve');
    CR = document.createElement('iframe'); CR.title = 'Ders içeriği'; CR.setAttribute('allow', 'autoplay; fullscreen; microphone'); CR.setAttribute('allowfullscreen', '');
    CR.style.opacity = 0; CR.src = adres; $('cerceve').appendChild(CR); boyutla();
    sonDoc = null; bekle = setInterval(bak, 40);
  }
  function cerceveKapat() {   // çerçeve silinince içindeki ses ve oyun da durur
    if (bekle) { clearInterval(bekle); bekle = 0; }
    if (CR && CR.parentNode) CR.parentNode.removeChild(CR);
    CR = null; IZ = []; sonDoc = null;
  }
  function yer(w) { return w.location.pathname + w.location.search + w.location.hash; }
  function git(adres) {   // geri: aynı belgede yalnız # değişiyorsa sayfa yenilenmez
    try { CR.contentWindow.location.replace(adres); } catch (e) { CR.src = adres; }
  }
  function izle(w) {
    w.document.documentElement.classList.toggle('th-oyun', /\/oyun\/[a-z]/.test(w.location.hash));   // oyun: büyütme yok, ekranı kaplar
    var y = yer(w), n = IZ.length;
    if (n && IZ[n - 1] === y) return;
    if (n > 1 && IZ[n - 2] === y) IZ.pop(); else IZ.push(y);
  }
  function bak() {   // çerçevede yeni belge açıldıysa hazırla (sayfanın bitmesini beklemeden: menü hiç görünmesin)
    var w, d; try { w = CR.contentWindow; d = w.document; if (!d || w.location.href === 'about:blank') return; } catch (e) { CR.style.opacity = 1; return; }
    if (d === sonDoc || !d.head || !d.body) return;
    sonDoc = d;
    var p = w.location.pathname;
    if (/^\/teacher\/hesap/.test(p)) { denetle(); return; }   // üyelik oturumu bitmiş
    if (!IZINLI.test(p)) { donus(); return; }
    var s = d.createElement('style');
    s.textContent = STIL + (window.innerWidth >= 1500 && p.indexOf('/tahta/') !== 0 ? 'html:not(.ka-kilit):not(.th-oyun) main{zoom:1.25}' : '');
    d.head.appendChild(s);
    izle(w);
    w.addEventListener('hashchange', function () { izle(w); });
    w.addEventListener('pagehide', function () { if (CR) CR.style.opacity = 0; });
    d.addEventListener('click', function (e) {
      var a = e.target && e.target.closest ? e.target.closest('a[href]') : null; if (!a) return;
      var h = a.getAttribute('href'); if (h.charAt(0) === '#') return;
      if (a.host !== location.host || !IZINLI.test(a.pathname) || /\.pdf$/i.test(a.pathname)) { e.preventDefault(); e.stopPropagation(); return; }
      a.removeAttribute('target');
      if (a.pathname.indexOf('/calisma/') === 0 && !/ogretmen=1/.test(a.search)) a.search = '?ogretmen=1';
    }, true);
    CR.style.opacity = 1;
  }
  function boyutla() {
    if (!CR) return;
    var u = document.querySelector('.tu').offsetHeight + ($('uyari').hidden ? 0 : $('uyari').offsetHeight);
    $('cerceve').style.height = (window.innerHeight - u) + 'px';
  }
  window.addEventListener('resize', boyutla);

  // ---------- Öğrenci seç (sınıf listesindeki sıra; okul numaraları ardışık değil) ----------
  var CEK = { ust: 30, havuz: null, gecmis: [], don: null };
  try { CEK.ust = Math.max(2, Math.min(60, parseInt(localStorage.getItem('eh-tahta-mevcut'), 10) || 30)); } catch (e) {}
  $('cekUst').value = CEK.ust;
  function cekDur() { if (CEK.don) { clearInterval(CEK.don); CEK.don = null; } $('cekSayi').classList.remove('donuyor'); }
  function cekBosalt() { $('cekSayi').textContent = '?'; $('cekYazi').textContent = 'Sınıf listesindeki sıraya göre seçer.'; $('cekGecmis').innerHTML = ''; }
  function cekSifirla() {
    cekDur(); CEK.havuz = []; CEK.gecmis = [];
    for (var i = 1; i <= CEK.ust; i++) CEK.havuz.push(i);
    cekBosalt();
  }
  function cekMevcut(n) {
    CEK.ust = Math.max(2, Math.min(60, n || 30)); $('cekUst').value = CEK.ust;
    try { localStorage.setItem('eh-tahta-mevcut', CEK.ust); } catch (e) {}
    cekSifirla();
  }
  $('cekUst').addEventListener('change', function () { cekMevcut(parseInt(this.value, 10)); });
  $('dCekAz').addEventListener('click', function () { cekMevcut(CEK.ust - 1); });
  $('dCekCok').addEventListener('click', function () { cekMevcut(CEK.ust + 1); });
  $('dCekSifir').addEventListener('click', cekSifirla);
  $('dCekBas').addEventListener('click', function () {
    if (CEK.don) return;
    if (!CEK.havuz.length) { $('cekSayi').textContent = '✓'; $('cekYazi').textContent = 'Herkes seçildi. “Baştan”a basın.'; return; }
    var el = $('cekSayi'), adim = 0;
    el.classList.add('donuyor'); $('cekYazi').textContent = '';
    CEK.don = setInterval(function () {
      el.textContent = 1 + Math.floor(Math.random() * CEK.ust);
      if (++adim >= 18) {
        cekDur();
        var s = CEK.havuz.splice(Math.floor(Math.random() * CEK.havuz.length), 1)[0];
        el.textContent = s; $('cekYazi').textContent = 'Listede ' + s + '. sıradaki öğrenci'; CEK.gecmis.push(s); zil(1);
        $('cekGecmis').innerHTML = CEK.gecmis.map(function (n) { return '<span>' + n + '</span>'; }).join('');
      }
    }, 65);
  });
  cekSifirla();

  // ---------- Zamanlayıcı ----------
  var Z = { top: 60, kalan: 60, bitis: 0, ar: null };
  function mmss(s) { s = Math.max(0, Math.ceil(s)); var m = Math.floor(s / 60), r = s % 60; return m + ':' + (r < 10 ? '0' : '') + r; }
  function sureCiz() {
    var el = $('sureSayi'), k = Z.ar ? (Z.bitis - Date.now()) / 1000 : Z.kalan;
    el.textContent = mmss(k);
    el.classList.toggle('az', k <= 10 && k > 0);
    $('dSureBas').textContent = Z.ar ? '⏸ Durdur' : (Z.kalan > 0 && Z.kalan < Z.top ? '▶ Sürdür' : '▶ Başlat');
    var cip = $('sureCip');
    cip.hidden = !Z.ar && !(Z.kalan <= 0);
    cip.textContent = '⏱ ' + mmss(k); cip.classList.toggle('bitti', k <= 0);
    isaretle($('sureHazir'), function (b) { return +b.getAttribute('data-s') === Z.top; });
  }
  function sureDur() { if (Z.ar) { Z.kalan = Math.max(0, (Z.bitis - Date.now()) / 1000); clearInterval(Z.ar); Z.ar = null; } }
  function sureAyarla(s) { sureDur(); Z.top = s; Z.kalan = s; $('sureSayi').classList.remove('bitti'); sureCiz(); }
  secimBagla($('sureHazir'), function (b) { sureAyarla(+b.getAttribute('data-s')); });
  $('dSureBas').addEventListener('click', function () {
    if (Z.ar) { sureDur(); sureCiz(); return; }
    if (Z.kalan <= 0) Z.kalan = Z.top;
    $('sureSayi').classList.remove('bitti');
    Z.bitis = Date.now() + Z.kalan * 1000;
    Z.ar = setInterval(function () {
      if (Date.now() >= Z.bitis) { clearInterval(Z.ar); Z.ar = null; Z.kalan = 0; sureCiz(); $('sureSayi').classList.add('bitti'); zil(3); return; }
      sureCiz();
    }, 250);
    sureCiz();
  });
  function sureEkle(d) {
    if (Z.ar) { Z.bitis = Math.max(Date.now() + 1000, Z.bitis + d * 1000); }
    else { Z.kalan = Math.max(0, Z.kalan + d); if (Z.kalan > Z.top) Z.top = Z.kalan; if (Z.kalan === 0) Z.kalan = 30; }
    sureCiz();
  }
  $('dSureAz').addEventListener('click', function () { sureEkle(-30); });
  $('dSureCok').addEventListener('click', function () { sureEkle(30); });
  $('dSureSifir').addEventListener('click', function () { sureAyarla(Z.top); });
  $('sureCip').addEventListener('click', function () { $('sureP').hidden = false; });

  var SK = null;
  function zil(kez) {
    try {
      var C = window.AudioContext || window.webkitAudioContext; if (!C) return;
      SK = SK || new C();
      if (SK.resume) SK.resume();
      for (var i = 0; i < kez; i++) {
        var o = SK.createOscillator(), g = SK.createGain(), t = SK.currentTime + i * 0.45;
        o.type = 'sine'; o.frequency.value = kez > 1 ? 880 : 660;
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.35, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.38);
        o.connect(g); g.connect(SK.destination); o.start(t); o.stop(t + 0.4);
      }
    } catch (e) {}
  }

  // ---------- Pencereler, tam ekran ----------
  $('dCek').addEventListener('click', function () { $('cekP').hidden = false; });
  $('dSure').addEventListener('click', function () { sureCiz(); $('sureP').hidden = false; });
  document.addEventListener('click', function (e) {
    var k = e.target.getAttribute && e.target.getAttribute('data-kapat'); if (k) { $(k).hidden = true; return; }
    if ((e.target.id === 'cekP' || e.target.id === 'sureP')) e.target.hidden = true;   // dışına basınca kapanır (soru penceresi kapanmaz)
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' || e.keyCode === 27) { $('cekP').hidden = true; $('sureP').hidden = true; $('cikP').hidden = true; }
  });
  $('dTam').addEventListener('click', function () {
    var d = document, h = d.documentElement;
    if (d.fullscreenElement || d.webkitFullscreenElement) { (d.exitFullscreen || d.webkitExitFullscreen).call(d); return; }
    var f = h.requestFullscreen || h.webkitRequestFullscreen; if (f) f.call(h);
  });

  sureCiz();
  denetle();
})();
