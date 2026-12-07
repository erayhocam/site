/* /ingilizce/, /kelimeler/ ve /videolar/ sayfaları: 🔊 sesli okuma, 🖨 yazdır, "Hızlı kontrol" soruları (sonuç kaydedilmez) ve video bölümleri. */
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
  // 🎬 video izleme sayfası: bölüm bağlantıları (?t=saniye) oynatıcıyı o saniyeden başlatır; sayfa ?t= ile açılırsa da oradan başlar
  var yt = document.getElementById('vd-yt');
  function videoGit(t, oynat) {
    if (!yt) return;
    yt.src = yt.src.split('?')[0] + '?rel=0&start=' + t + (oynat ? '&autoplay=1' : '');
  }
  if (yt) {
    var t0 = parseInt((location.search.match(/[?&]t=(\d+)/) || [])[1], 10);
    if (t0 > 0) videoGit(t0, false);
  }
  document.addEventListener('click', function (e) {
    var vb = yt && e.target.closest('[data-t]');
    if (vb) {
      e.preventDefault();
      videoGit(parseInt(vb.getAttribute('data-t'), 10) || 0, true);
      try { history.replaceState(null, '', vb.getAttribute('href')); } catch (x) {}
      yt.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    if (e.target.closest('[data-yazdir]')) { window.print(); return; }   // 📖 kelime listesi: 🖨 Yazdır (sıkı düzen: ingilizce.css @media print)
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
