/* 🔊 İngilizce okuma (27.12.2026): kelime ve cümleler hazır kayıttan çalar → window.ehSoyle(metin), window.ehSus()
   Neden: cihazda İngilizce ses yoksa tarayıcı İngilizceyi TÜRKÇE sesle okuyordu ("invitation card").
   Kayıt: /ses/<özet>.mp3 (araclar/site_ses.py üretir, /ses/liste.json) → yoksa sözlüğünki /sozluk-ses/<ad>.mp3
   → o da yoksa yalnız İngilizce tarayıcı sesi; cihazda o da yoksa susar, Türkçe sese hiç düşmez. */
(function () {
  'use strict';
  var SS = window.speechSynthesis, liste = null, el = null, sira = 0, acildi = false;
  var TRH = { 'ç': 'c', 'ğ': 'g', 'ı': 'i', 'ö': 'o', 'ş': 's', 'ü': 'u', 'â': 'a', 'î': 'i', 'û': 'u', 'é': 'e' };
  // sade() ve ozet() site_ses.py'dekilerle aynı sonucu vermeli
  function sade(m) { m = String(m).replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim(); return m.replace(/\(.*?\)/g, ' ').replace(/\s+/g, ' ').trim() || m; }
  function ozet(m) { var h = 2166136261; for (var i = 0; i < m.length; i++) h = Math.imul(h ^ m.charCodeAt(i), 16777619); return (h >>> 0).toString(36); }
  function adres(m) {
    return m.toLowerCase().replace(/[çğıöşüâîûé]/g, function (c) { return TRH[c]; }).replace(/&/g, ' and ').replace(/'/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  }
  function ingSes() {
    var v = SS ? SS.getVoices().filter(function (x) { return /^en/i.test(x.lang); }) : [];
    return v.filter(function (x) { return /google|natural|online/i.test(x.name) && /^en[-_](GB|US)/i.test(x.lang); })[0] || v.filter(function (x) { return /^en[-_](GB|US)/i.test(x.lang); })[0] || v[0] || null;
  }
  function tarayici(m) {
    var v = ingSes(); if (!v) return;
    try { var u = new SpeechSynthesisUtterance(m); u.voice = v; u.lang = v.lang; u.rate = .9; SS.speak(u); } catch (e) {}
  }
  function sus() { sira++; if (el) { el.onerror = null; try { el.pause(); } catch (e) {} } try { if (SS) SS.cancel(); } catch (e) {} }
  function cal(D, m) {   // D: denenecek dosyalar, sırayla
    sus(); var no = sira, a = el = el || new Audio(), i = 0;
    (function dene() {
      if (no !== sira) return;
      if (i >= D.length) { tarayici(m); return; }
      a.onerror = function () { if (no === sira) dene(); };
      a.src = D[i++]; var p = a.play(); if (p && p.catch) p.catch(function () {});   // çalma izni yoksa sessiz kalır; dosya yoksa onerror gelir
    })();
  }
  window.ehSoyle = function (metin, dosya) {
    var m = sade(metin); if (!m) return;
    var k = ozet(m), kayit = '/ses/' + k + '.mp3', s = '/sozluk-ses/' + adres(m) + '.mp3';
    cal(dosya ? [dosya] : liste ? (liste[k] ? [kayit] : [s]) : [kayit, s], m);
  };
  window.ehSus = sus;
  if (SS) ingSes();   // ses listesini şimdiden iste (Chrome sonradan dolduruyor)
  // iPhone: sayfaya ilk dokunuşta ses açılır; sonra sorunun kendiliğinden okunması da çalışır
  document.addEventListener('click', function () {
    if (acildi) return; acildi = true; if (el) return;
    el = new Audio('data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA='); var p = el.play(); if (p && p.catch) p.catch(function () {});
  }, true);
  fetch('/ses/liste.json').then(function (r) { return r.ok ? r.json() : null; }).then(function (d) { if (d) { liste = {}; d.forEach(function (k) { liste[k] = 1; }); } }).catch(function () {});
})();
