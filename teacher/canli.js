/* 🟢 Üye öğretmen "buradayım" sinyali (24.12.2026) → Eray'ın paneli /ogretmen/#/online-ogretmen (odev-kutu src/teacher.mjs, ogr_canli).
   Yalnız üyelik oturumu varken yüklenir: teacher.js, tahta/merkez.js, calisma.js (öğretmen kipi) ve odev.erayhocam.com/teacher/yazili/.
   Sayfa ekrandayken dakikada bir "buradayım", gizlenince / kapanınca "ayrıldım"; 15 dk hiç hareket yoksa susar (Tahta Modu'nda 45 dk).
   Çerçeve içindeki sayfa göndermez, dıştaki Tahta Modu gönderir. İstek ön sorgusuz olsun diye gövde düz metin. ES5 (akıllı tahtalar). */
(function () {
  'use strict';
  if (window.TCCanli || window.top !== window.self || navigator.webdriver) return;
  window.TCCanli = true;
  try { localStorage.setItem('eh-tc-uye', '1'); } catch (e) {}   // sayac.js: bu cihaz üye öğretmen, Online Ziyaretçiler'de sayılmasın
  if (window.EHZiyaretci) window.EHZiyaretci();
  var yerel = /^(localhost|127\.0\.0\.1)$/.test(location.hostname), arac = /^odev\./.test(location.hostname) || (yerel && location.port === '3000');
  var URL_ = (yerel ? 'http://' + location.hostname + ':3000' : 'https://odev.erayhocam.com') + '/api/teacher/canli';
  var tahta = location.pathname.indexOf('/tahta/') === 0, SUS = (tahta ? 45 : 15) * 60e3;
  var sayfa = Math.random().toString(36).slice(2, 14), son = Date.now(), acik = false, bitti = false;

  function cihaz() {
    var u = navigator.userAgent || '';
    if (/iPad|Tablet/i.test(u) || (/Android/i.test(u) && !/Mobile/i.test(u))) return 'tablet';
    return /Mobi|iPhone|Android/i.test(u) ? 'telefon' : 'bilgisayar';
  }
  function etkin() { son = Date.now(); }
  function dinle(w) {
    var O = ['mousedown', 'touchstart', 'keydown', 'wheel', 'scroll', 'mousemove'];
    for (var i = 0; i < O.length; i++) w.addEventListener(O[i], etkin, true);
  }
  function cerceve() {   // Tahta Modu'nda açık içerik; dokunuşlar çerçevede kaldığı için orası da dinlenir
    if (!tahta) return '';
    try {
      var f = document.querySelector('#cerceve iframe'), w = f && f.contentWindow;
      if (!w || w.location.href === 'about:blank') return '';
      if (!w.__tcCanli) { w.__tcCanli = 1; dinle(w); }
      return w.location.pathname + w.location.hash;
    } catch (e) { return ''; }
  }
  function yol() { return arac ? '/teacher/yazili/#arac' : tahta ? '/tahta/#' + cerceve() : location.pathname + location.hash.replace(/[?=].*$/, ''); }   // jeton / dosya adresi taşıyan # gitmez
  function gonder(ayrildi) {
    if (bitti || (ayrildi && !acik)) return;
    var y = yol(), bosta = Date.now() - son;
    if (!ayrildi && (document.visibilityState === 'hidden' || bosta > SUS)) return;
    acik = !ayrildi;
    var haric = false; try { haric = localStorage.getItem('eh-sayma') === '1'; } catch (e) {}   // Eray'ın kendi cihazı
    var g = JSON.stringify({ sayfa: sayfa, yol: y.slice(0, 160), cihaz: cihaz(), bosta: Math.round(bosta / 1000), ayrildi: !!ayrildi, haric: haric });
    try {
      if (ayrildi && navigator.sendBeacon && navigator.sendBeacon(URL_, g)) return;
      var x = new XMLHttpRequest(); x.open('POST', URL_, true); x.withCredentials = true; x.setRequestHeader('Content-Type', 'text/plain;charset=UTF-8');
      x.onload = function () { if (x.status === 401) { bitti = true; try { localStorage.removeItem('eh-tc-uye'); } catch (e) {} } };   // oturum kapanmış
      x.send(g);
    } catch (e) {}
  }
  dinle(window);
  setInterval(function () { cerceve(); }, 5000);
  setInterval(function () { gonder(false); }, 60e3);
  document.addEventListener('visibilitychange', function () { if (document.visibilityState !== 'hidden') etkin(); gonder(document.visibilityState === 'hidden'); });
  window.addEventListener('pagehide', function () { gonder(true); });
  window.addEventListener('pageshow', function (e) { if (e.persisted) { etkin(); gonder(false); } });
  gonder(false);
})();
