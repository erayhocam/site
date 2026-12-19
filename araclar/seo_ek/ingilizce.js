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
  var ytParam = yt ? (yt.src.split('?')[1] || 'rel=0') : '';   // hl=tr, cc_load_policy=0, enablejsapi=1 (seo_sayfalar.YT_PARAM)
  function videoGit(t, oynat) {
    if (!yt) return;
    yt.src = yt.src.split('?')[0] + '?' + ytParam + '&start=' + t + (oynat ? '&autoplay=1' : '');
  }
  // Altyazı varsayılan kapalı: oynatıcı hazır olunca ve videonun ilk oynatılışında altyazı modülü kaldırılır
  // (izleyici CC düğmesiyle yine açabilir; ilk oynatmadan sonra dokunulmaz).
  var ytOynadi = false;
  function ytKomut(f, a) { try { yt.contentWindow.postMessage(JSON.stringify({ event: 'command', func: f, args: a || [] }), '*'); } catch (x) {} }
  function altyaziKapat() { ytKomut('unloadModule', ['captions']); ytKomut('unloadModule', ['cc']); }
  if (yt) {
    yt.addEventListener('load', function () {
      ytOynadi = false;
      try { yt.contentWindow.postMessage(JSON.stringify({ event: 'listening', id: 'vd-yt', channel: 'widget' }), '*'); } catch (x) {}
      altyaziKapat(); setTimeout(altyaziKapat, 1200);
    });
    window.addEventListener('message', function (m) {
      if (m.source !== yt.contentWindow || typeof m.data !== 'string') return;
      var d; try { d = JSON.parse(m.data); } catch (x) { return; }
      var durum = d.event === 'onStateChange' ? d.info : (d.event === 'infoDelivery' && d.info ? d.info.playerState : null);
      if (d.event === 'onReady') altyaziKapat();
      if (durum === 1 && !ytOynadi) { ytOynadi = true; altyaziKapat(); setTimeout(altyaziKapat, 800); }
    });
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
/* 📋 Düzensiz fiiller: sınıf / en sık süzgeci ve arama (yalnız ekranda; yazdırınca hepsi basılır) */
(function () {
  var t = document.querySelector('.df-tablo'); if (!t) return;
  var satirlar = [].slice.call(t.querySelectorAll('tbody tr')), dug = [].slice.call(document.querySelectorAll('.df-sec')),
      ara = document.querySelector('.df-ara'), yok = document.querySelector('.df-yok'), s = '';
  function trk(x) { return x.toLocaleLowerCase('tr').replace(/[âî]/g, function (c) { return c === 'â' ? 'a' : 'i'; }); }
  function uygula() {
    var q = trk(ara.value.trim()), n = 0;
    satirlar.forEach(function (r) {
      var g = (!s || (' ' + r.getAttribute('data-s') + ' ').indexOf(' ' + s + ' ') >= 0) && (!q || trk(r.getAttribute('data-ara')).indexOf(q) >= 0);
      r.hidden = !g; if (g) n++;
    });
    yok.hidden = n > 0;
  }
  dug.forEach(function (b) {
    b.addEventListener('click', function () {
      s = b.getAttribute('data-s'); dug.forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); uygula();
    });
  });
  ara.addEventListener('input', uygula);
  window.addEventListener('beforeprint', function () { satirlar.forEach(function (r) { r.dataset.gizli = r.hidden ? '1' : ''; r.hidden = false; }); });
  window.addEventListener('afterprint', function () { satirlar.forEach(function (r) { r.hidden = r.dataset.gizli === '1'; }); });
})();
/* 📖 Sözlük dizini: İngilizce ya da Türkçe arama */
(function () {
  var ara = document.querySelector('.sz-ara'); if (!ara) return;
  var bolumler = [].slice.call(document.querySelectorAll('.sz-harf')), yok = document.querySelector('.sz-liste .df-yok'),
      harfler = document.querySelector('.sz-harfler');
  function trk(x) { return x.toLocaleLowerCase('tr').replace(/[âî]/g, function (c) { return c === 'â' ? 'a' : 'i'; }); }
  var satirlar = bolumler.map(function (b) { return [].slice.call(b.querySelectorAll('li')).map(function (li) { return [li, trk(li.getAttribute('data-ara'))]; }); });
  var secler = [].slice.call(document.querySelectorAll('.sz-sec')), sinif = '';
  secler.forEach(function (b) { b.addEventListener('click', function () {
    sinif = b.getAttribute('data-s'); secler.forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); }); uygula();
  }); });
  function uygula() {
    var q = trk(ara.value.trim()), n = 0;
    bolumler.forEach(function (b, i) {
      var k = 0;
      satirlar[i].forEach(function (x) {
        var g = (!q || (' ' + x[1]).indexOf(' ' + q) >= 0) && (!sinif || (' ' + x[0].getAttribute('data-s') + ' ').indexOf(' ' + sinif + ' ') >= 0);
        x[0].hidden = !g; if (g) k++;
      });
      b.hidden = !k; n += k;
    });
    yok.hidden = n > 0; harfler.hidden = !!q || !!sinif;
  }
  ara.addEventListener('input', uygula);
  var q0 = new URLSearchParams(location.search).get('q'); if (q0) { ara.value = q0; uygula(); }
})();
