/* /ingilizce/ sayfaları: 🔊 sesli okuma ve "Hızlı kontrol" soruları (sonuç kaydedilmez). */
// Ortak giriş (/ortak/oturum.js: ad düğmesi + görünüm şeridi). Giriş yapmış öğrenci /ingilizce/ ana sayfasından doğrudan
// kendi sınıfına gider (başka sınıfları görmez; kullanıcı kararı 03.12.2026). Sınıf ve konu sayfaları herkese açık kalır (Google).
(function () {
  try {
    var o = JSON.parse(localStorage.getItem('eh-cl-oturum') || 'null');
    var n = o && o.tur === 'ogrenci' && o.token ? parseInt(o.sinif, 10) : 0;
    if (n >= 5 && n <= 8 && /^\/ingilizce\/(index\.html)?$/.test(location.pathname)) { location.replace('/ingilizce/' + n + '-sinif/'); return; }
    if (o && o.tur === 'ogrenci' && o.token && !window.EHOturum) {
      var sc = document.createElement('script'); sc.src = '/ortak/oturum.js?v=3'; document.head.appendChild(sc);
    }
  } catch (e) {}
})();
(function () {
  'use strict';
  var ses = null;
  function sesSec() {
    if (!window.speechSynthesis) return null;
    var v = speechSynthesis.getVoices().filter(function (x) { return /^en[-_](GB|US)/i.test(x.lang); });
    return v.filter(function (x) { return /google|natural|online/i.test(x.name); })[0] || v[0] || null;
  }
  if (window.speechSynthesis) { ses = sesSec(); speechSynthesis.onvoiceschanged = function () { ses = sesSec(); }; }
  function soyle(metin) {
    if (!window.speechSynthesis) return;
    try {
      speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(metin);
      u.lang = ses ? ses.lang : 'en-GB'; if (ses) u.voice = ses; u.rate = 0.9;
      speechSynthesis.speak(u);
    } catch (e) {}
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-soyle]');
    if (b) { soyle(b.getAttribute('data-soyle')); return; }
    var s = e.target.closest('.gr-soru .cl-secenek');
    if (!s || s.disabled) return;
    var sd = s.closest('.gr-soru'), ok = s.hasAttribute('data-d'), neden = sd.querySelector('.gr-neden');
    sd.querySelectorAll('.cl-secenek').forEach(function (x) { x.classList.remove('dogru', 'yanlis'); });
    s.classList.add(ok ? 'dogru' : 'yanlis');
    if (ok) sd.querySelectorAll('.cl-secenek').forEach(function (x) { x.disabled = true; });
    if (neden) { neden.hidden = false; neden.className = 'gr-neden ' + (ok ? 'dogru' : 'yanlis'); neden.firstChild.textContent = ok ? '✓ ' : '✗ '; }
  });
})();
