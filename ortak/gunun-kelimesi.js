/* 📅 Günün kelimesi (19.12.2026) — ana sayfadaki #gunun-kelimesi kutusunu doldurur.
   Veri: /sozluk/gunluk-<sınıf>.json (araclar/seo_sayfalar.py üretir): [kelime, anlam, sözlük adresi, IPA, tür, örnek, örnek Türkçesi, kitap yeri].
   Giriş yapan öğrenci kendi sınıfının kelimesini görür; diğerlerine sınıf her gün sırayla değişir (5→6→7→8). Gün İstanbul saatine göre.
   Ses: /sozluk-ses/<adres>.mp3 (yoksa tarayıcının kendi sesi). Eski Safari için ES5. */
(function () {
  'use strict';
  var yer = document.getElementById('gunun-kelimesi');
  if (!yer || !window.fetch) return;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var gun = Math.floor((Date.now() + 3 * 3600 * 1000) / 86400000);   // İstanbul (UTC+3) günü
  var sinif = 0;
  try { var o = JSON.parse(localStorage.getItem('eh-cl-oturum') || 'null'); if (o && o.tur === 'ogrenci' && o.token) sinif = parseInt(o.sinif, 10) || 0; } catch (e) {}
  var kendi = sinif >= 5 && sinif <= 8;
  if (!kendi) sinif = 5 + gun % 4;
  fetch('/sozluk/gunluk-' + sinif + '.json').then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (L) {
    if (!L || !L.length) return;
    var k = L[gun % L.length], yol = '/sozluk/' + k[2] + '/';
    yer.innerHTML =
      '<div class="gk-ust"><span class="gk-etiket">📅 Günün kelimesi</span><span class="gk-sinif">' + sinif + '. sınıf' + (kendi ? ' · senin sınıfın' : '') + '</span></div>' +
      '<div class="gk-kelime"><button type="button" class="gk-ses" aria-label="' + esc(k[0]) + ': dinle">🔊</button>' +
      '<a href="' + esc(yol) + '" lang="en">' + esc(k[0]) + '</a>' + (k[3] ? '<span class="gk-ipa" title="Yazılı okunuş: İngiliz İngilizcesi; 🔊 ses: Amerikan okunuşu">/' + esc(k[3]) + '/</span>' : '') + '</div>' +
      '<p class="gk-anlam">' + esc(k[1]) + (k[4] ? ' <small>(' + esc(k[4]) + ')</small>' : '') + '</p>' +
      '<p class="gk-ornek"><span lang="en">' + esc(k[5]) + '</span>' + (k[6] ? '<small>' + esc(k[6]) + '</small>' : '') + '</p>' +
      '<p class="gk-alt">📕 Ders kitabında: ' + esc(k[7]) + ' <a class="gk-git" href="' + esc(yol) + '">Sözlükte Aç →</a></p>';
    yer.hidden = false;
    var ses = null;
    function konus(t) {
      if (!window.speechSynthesis) return;
      var v = speechSynthesis.getVoices().filter(function (x) { return /^en/i.test(x.lang); })[0]; if (!v) return;   // İngilizce ses yoksa susar, Türkçe okumaz (27.12.2026)
      var u = new SpeechSynthesisUtterance(t); u.voice = v; u.lang = v.lang; u.rate = 0.9; speechSynthesis.cancel(); speechSynthesis.speak(u);
    }
    yer.querySelector('.gk-ses').onclick = function () {
      if (ses === false) return konus(k[0]);
      if (!ses) { ses = new Audio('/sozluk-ses/' + k[2] + '.mp3'); ses.onerror = function () { ses = false; konus(k[0]); }; }
      ses.currentTime = 0; var p = ses.play(); if (p && p.catch) p.catch(function () { ses = false; konus(k[0]); });
    };
  }).catch(function () {});
})();
