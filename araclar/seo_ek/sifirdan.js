/* 🌱 Sıfırdan İngilizce (araclar/sifirdan.py): biten duraklar yalnız bu cihazda (localStorage eh-sifirdan). */
(function () {
  'use strict';
  var K = 'eh-sifirdan', D = [].slice.call(document.querySelectorAll('.sf-durak'));
  if (!D.length) return;
  function oku() { try { var x = JSON.parse(localStorage.getItem(K) || '[]'); return Array.isArray(x) ? x : []; } catch (e) { return []; } }
  function yaz(x) { try { localStorage.setItem(K, JSON.stringify(x)); } catch (e) {} }
  var biten = oku();
  function siradaki() { return D.filter(function (d) { return biten.indexOf(+d.getAttribute('data-no')) < 0; })[0]; }
  function ciz() {
    var say = 0;
    D.forEach(function (d) {
      var on = biten.indexOf(+d.getAttribute('data-no')) >= 0, b = d.querySelector('.sf-bitti'); if (on) say++;
      d.classList.toggle('bitti', on);
      d.querySelector('.sf-no').textContent = on ? '✓' : d.getAttribute('data-no');
      b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.textContent = on ? '✓ Bitti (Geri Al)' : 'Bu Durağı Bitirdim';
    });
    document.querySelector('.sf-cubuk span').style.width = (100 * say / D.length) + '%';
    document.querySelector('.sf-sayi').textContent = say + ' / ' + D.length + ' durak';
    document.querySelector('.sf-son').hidden = say < D.length;
    var s = siradaki(), a = document.querySelector('.sf-basla');
    a.hidden = !s; a.style.display = s ? '' : 'none';
    if (s) { var n = s.getAttribute('data-no'); a.href = '#durak-' + n; a.lastElementChild.textContent = say ? n + '. Duraktan Devam Edin' : '1. Duraktan Başlayın'; }
  }
  function ac(d, kay) { D.forEach(function (x) { x.open = x === d; }); if (kay) d.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }
  document.addEventListener('click', function (ev) {
    var b = ev.target.closest('.sf-bitti'), a = ev.target.closest('.sf-basla'), k = ev.target.closest('.sf-kelime');
    if (b) {
      var d = b.closest('.sf-durak'), n = +d.getAttribute('data-no'), i = biten.indexOf(n);
      if (i < 0) biten.push(n); else biten.splice(i, 1);
      yaz(biten); ciz();
      if (i < 0) { var s = siradaki(); if (s) ac(s, true); else document.querySelector('.sf-son').scrollIntoView({ block: 'center' }); }
    } else if (a) {
      ev.preventDefault(); ac(document.querySelector(a.getAttribute('href')), true);
    } else if (k) {   // kelime alıştırmaları giriş ekranı sormadan açılsın: giriş yapmamış ziyaretçi misafir sayılır (oturum.js ile aynı anahtar)
      try { if (!localStorage.getItem('eh-cl-oturum')) sessionStorage.setItem('eh-misafir', '1'); } catch (e) {}
    }
  });
  ciz();
  var h = /^#durak-(\d+)$/.exec(location.hash), ilk = h ? document.getElementById('durak-' + h[1]) : siradaki();
  if (ilk) ac(ilk, !!h);
})();
