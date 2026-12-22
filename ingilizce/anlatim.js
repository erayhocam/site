/* Yeni konu anlatımı: tahta görünümü, yazdırma, mini alıştırma. Otomatik üretildi: Erayhocam/konu-anlatimi-ornek/ortak.py */
(function () {
  'use strict';
  if (window.KonuAnlatim) return;
  var kutu = null, n = 0;
  function adimlar() { return kutu ? [].slice.call(kutu.querySelectorAll('.ka-adim')) : []; }
  function haber() { try { document.dispatchEvent(new CustomEvent('ka-adim', { detail: { acik: !!kutu } })); } catch (e) {} }
  function git(i) {
    var A = adimlar(); n = Math.max(0, Math.min(A.length - 1, i));
    A.forEach(function (a, j) { a.classList.toggle('ka-simdi', j === n); });
    kutu.querySelector('.ka-say').textContent = (n + 1) + ' / ' + A.length;
    kutu.querySelector('[data-ka="geri"]').disabled = !n; kutu.querySelector('[data-ka="ileri"]').disabled = n === A.length - 1;
    haber();
  }
  function ac(k, i, tamEkran) {
    kutu = k; k.classList.add('ka-tahta'); document.documentElement.classList.add('ka-kilit'); git(i || 0);
    if (tamEkran && k.requestFullscreen) { var s = k.requestFullscreen(); if (s && s.catch) s.catch(function () {}); }
  }
  function kapat() {
    if (!kutu) return; var k = kutu, a = adimlar()[n];
    k.classList.remove('ka-tahta'); document.documentElement.classList.remove('ka-kilit'); kutu = null;
    if (document.fullscreenElement === k) document.exitFullscreen();
    haber(); if (a && a.isConnected) a.scrollIntoView({ block: 'center' });
  }
  document.addEventListener('click', function (e) {
    if (!e.target.closest) return;
    var d = e.target.closest('[data-ka]');
    if (d) {
      var i = d.getAttribute('data-ka');
      if (i === 'ac') { var k = document.querySelector('.ka'); if (k) ac(k, 0, d.getAttribute('data-tam') !== '0'); }
      else if (i === 'yaz') window.print();
      else if (i === 'geri') git(n - 1); else if (i === 'ileri') git(n + 1); else if (i === 'kapat') kapat();
      return;
    }
    var b = e.target.closest('.ka-sk button');
    if (b) { b.className = b.hasAttribute('data-d') ? 'ka-ok' : 'ka-yan'; return; }
    var c = e.target.closest('.ka-gos');
    if (c) { c.nextElementSibling.hidden = false; c.hidden = true; }
  });
  document.addEventListener('keydown', function (e) {
    if (!kutu) return;
    if (e.key === 'ArrowRight' || e.key === 'PageDown') git(n + 1);
    else if (e.key === 'ArrowLeft' || e.key === 'PageUp') git(n - 1);
    else if (e.key === 'Escape') kapat(); else return;
    e.preventDefault(); e.stopPropagation();
  }, true);
  document.addEventListener('fullscreenchange', function () { if (!document.fullscreenElement && kutu) kapat(); });
  window.KonuAnlatim = { ac: ac, kapat: kapat, acik: function () { return !!kutu; } };
  if (location.hash.indexOf('#tahta') === 0) { var k = document.querySelector('.ka'); if (k) ac(k, (+location.hash.slice(6) || 1) - 1); }
})();
