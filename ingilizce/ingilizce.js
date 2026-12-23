/* /ingilizce/, /kelimeler/ ve /videolar/ sayfaları: 🔊 sesli okuma, 🖨 yazdır, "Hızlı kontrol" soruları (sonuç kaydedilmez) ve video bölümleri. */
// Ortak giriş (/ortak/oturum.js: ad düğmesi, görünüm şeridi, sayfa ve süre kaydı, online sinyali) yalnız giriş yapmışta yüklenir.
// SİLME: 04.12 ve 17.12.2026'da yanlışlıkla kalktı (bu dosyanın eski kopyası üstüne yazıldı); 23.12.2026'da geri geldi.
// Asıl dosya araclar/seo_ek/ingilizce.js; ikisi aynı kalmalı.
(function () {
  try {
    var o = JSON.parse(localStorage.getItem('eh-cl-oturum') || 'null');
    if (o && o.tur === 'ogrenci' && o.token && !window.EHOturum && !document.querySelector('script[src*="/ortak/oturum.js"]')) {
      var sc = document.createElement('script'); sc.src = '/ortak/oturum.js?v=10'; document.head.appendChild(sc);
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
  // 📊 izleme ölçümü (yalnız giriş yapmış öğrenci/veli; gönderimi ortak/oturum.js EHOturum.videoKaydet yapar → video_izleme).
  // Oynatıcının infoDelivery iletilerindeki currentTime ile izlenen saniyeler işaretlenir: ileri sarma (3 sn'den büyük sıçrama)
  // izlenmiş sayılmaz, tekrar izlenen saniye bir kez sayılır. İşaretler bu cihazda saklanır ('eh-vi-<video>': [[baş, son], …]),
  // böylece sonraki izlemeler birleşir. Duraklatınca, bitince, sayfadan çıkınca ve oynarken dakikada bir gönderilir.
  var VI = { video: (yt && /\/embed\/([A-Za-z0-9_-]{11})/.exec(yt.src) || [])[1] || null, sure: 0, bit: null, oyn: 0, son: null,
             sonT: null, sonDuvar: 0, durum: -1, degisti: false };
  function viBit(sure) {
    VI.sure = Math.round(sure); VI.bit = new Uint8Array(VI.sure + 1);
    try {
      (JSON.parse(localStorage.getItem('eh-vi-' + VI.video) || '[]') || []).forEach(function (r) {
        for (var i = Math.max(0, r[0] | 0); i <= Math.min(VI.sure, r[1] | 0); i++) VI.bit[i] = 1;
      });
    } catch (x) {}
  }
  function viSay() { var n = 0; if (VI.bit) for (var i = 0; i < VI.bit.length; i++) n += VI.bit[i]; return n; }
  function viSakla() {
    if (!VI.bit) return;
    var R = [], b = -1;
    for (var i = 0; i <= VI.bit.length; i++) {
      if (i < VI.bit.length && VI.bit[i]) { if (b < 0) b = i; } else if (b >= 0) { R.push([b, i - 1]); b = -1; }
    }
    try { localStorage.setItem('eh-vi-' + VI.video, JSON.stringify(R)); } catch (x) {}
  }
  function viGonder() {
    if (!VI.video || !VI.bit || (VI.oyn < 1 && !VI.degisti)) return;
    viSakla();
    if (window.EHOturum && EHOturum.videoKaydet) {
      EHOturum.videoKaydet({ video: VI.video, sure: VI.sure, izlenen: viSay(), oynatma: Math.round(VI.oyn), son: VI.son == null ? null : Math.floor(VI.son) });
    }
    VI.oyn = 0; VI.degisti = false;
  }
  function viBilgi(info) {
    if (!VI.video || !info) return;
    if (info.duration > 0 && !VI.bit) viBit(info.duration);
    if (typeof info.playerState === 'number') {
      var once = VI.durum; VI.durum = info.playerState;
      if (VI.durum !== 1) VI.sonDuvar = 0;
      if (once === 1 && (VI.durum === 2 || VI.durum === 0)) viGonder();   // duraklattı / bitti
    }
    if (VI.durum !== 1) { if (typeof info.currentTime === 'number') VI.sonT = info.currentTime; return; }
    var s = Date.now();
    if (VI.sonDuvar && s - VI.sonDuvar <= 3000) VI.oyn += (s - VI.sonDuvar) / 1000;
    VI.sonDuvar = s;
    if (window.EHOturum && EHOturum.etkin) EHOturum.etkin();   // video oynarken sayfa "etkin" sayılır
    if (typeof info.currentTime === 'number') {
      var t = info.currentTime;
      if (VI.bit && VI.sonT != null && t >= VI.sonT && t - VI.sonT <= 3) {
        for (var i = Math.floor(VI.sonT); i <= Math.min(Math.floor(t), VI.sure); i++) if (!VI.bit[i]) { VI.bit[i] = 1; VI.degisti = true; }
      }
      VI.sonT = t; VI.son = t;
    }
    if (VI.oyn >= 60) viGonder();
  }
  if (yt && VI.video) {
    window.addEventListener('pagehide', viGonder);
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') viGonder(); });
  }
  function ytKomut(f, a) { try { yt.contentWindow.postMessage(JSON.stringify({ event: 'command', func: f, args: a || [] }), '*'); } catch (x) {} }
  function altyaziKapat() { ytKomut('unloadModule', ['captions']); ytKomut('unloadModule', ['cc']); }
  if (yt) {
    yt.addEventListener('load', function () {
      ytOynadi = false; VI.sonT = null; VI.durum = -1; VI.sonDuvar = 0;   // bölüm bağlantısı oynatıcıyı yeniden yükler
      try { yt.contentWindow.postMessage(JSON.stringify({ event: 'listening', id: 'vd-yt', channel: 'widget' }), '*'); } catch (x) {}
      altyaziKapat(); setTimeout(altyaziKapat, 1200);
    });
    window.addEventListener('message', function (m) {
      if (m.source !== yt.contentWindow || typeof m.data !== 'string') return;
      var d; try { d = JSON.parse(m.data); } catch (x) { return; }
      var durum = d.event === 'onStateChange' ? d.info : (d.event === 'infoDelivery' && d.info ? d.info.playerState : null);
      if (d.event === 'onReady') altyaziKapat();
      if (d.event === 'infoDelivery') viBilgi(d.info);
      else if (d.event === 'onStateChange') viBilgi({ playerState: d.info });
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
    if (b) {   // 🔊 data-ses: sözlükteki Kokoro kaydı (19.12.2026); çalmazsa tarayıcının sesi
      var mp3 = b.getAttribute('data-ses'), metin = b.getAttribute('data-soyle');
      if (!mp3) { soyle(metin); return; }
      try { if (window.speechSynthesis) speechSynthesis.cancel(); if (window._ehSes) window._ehSes.pause(); } catch (x) {}
      var au = window._ehSes = new Audio(mp3), dustu = false;
      var yedek = function () { if (!dustu) { dustu = true; soyle(metin); } };
      au.onerror = yedek; var pr = au.play(); if (pr && pr.catch) pr.catch(yedek);
      return;
    }
    var s = e.target.closest('.gr-soru .cl-secenek');
    if (!s || s.disabled) return;
    // 🧠 Y6 (20.12.2026): ilk yanlışta gerekçe açılmaz ("Bir daha dene"); soru tekrar kutusuna girer, ertesi gün
    // /calisma/#/tekrar'da yeniden sorulur. İkinci denemede ya da doğru bilince doğrunun gerekçesi açılır.
    var sd = s.closest('.gr-soru'), ok = s.hasAttribute('data-d'), neden = sd.querySelector('.gr-neden');
    var deneme = (+sd.getAttribute('data-deneme') || 0) + 1, dene = sd.querySelector('.gr-dene');
    sd.setAttribute('data-deneme', deneme);
    s.classList.add(ok ? 'dogru' : 'yanlis');
    if (!ok && deneme === 1) {
      s.disabled = true;
      var kip = grKutuyaEkle(sd);
      if (!dene) { dene = document.createElement('div'); dene.className = 'gr-dene'; sd.appendChild(dene); }
      dene.innerHTML = '✗ Olmadı, bir daha dene.' + (kip ? ' <small>🧠 Bu soru <a href="/calisma/#/tekrar">tekrar kutuna</a> eklendi; yarın yeniden sorulacak.</small>' : '');
      return;
    }
    if (dene) dene.remove();
    sd.querySelectorAll('.cl-secenek').forEach(function (x) { x.disabled = true; if (!ok && x.hasAttribute('data-d')) x.classList.add('dogru'); });
    if (neden) { neden.hidden = false; neden.className = 'gr-neden ' + (ok ? 'dogru' : 'yanlis'); neden.firstChild.textContent = ok ? '✓ ' : '✗ Doğrusu yeşil olan. '; }
  });
  // kip: 'ogrenci' (sunucuda, araclar/dilbilgisi_tekrar_sema.sql) | 'misafir' (bu cihazda) | null (giriş yok ya da veli görünümü: kaydedilmez)
  function grKip() {
    var E = window.EHOturum, o = E && E.oku && E.oku();
    if (o) return E.gorunumu && E.gorunumu() === 'veli' ? null : 'ogrenci';
    var m = false; try { m = (JSON.parse(localStorage.getItem('eh-cl-oturum') || 'null') || {}).tur === 'misafir'; } catch (x) {}
    return m || (E && E.misafirMi && E.misafirMi()) ? 'misafir' : null;
  }
  function grKutuyaEkle(sd) {
    var kip = grKip(), tema = sd.getAttribute('data-t'), soru = sd.getAttribute('data-q');
    if (!kip || !tema || !soru) return null;
    if (kip === 'ogrenci') {
      var o = window.EHOturum.oku();
      window.EHOturum.rpc('dilbilgisi_tekrar_ekle', { p_token: o.token, p_tema: tema, p_soru: soru }).catch(function () {});
      return kip;
    }
    try {
      var d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + 1);
      var yarin = d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
      var m = JSON.parse(localStorage.getItem('eh-cl-gtekrar') || '{}');
      m[tema + '|' + soru] = { tema: tema, soru: soru, kutu: 1, sonraki: yarin };
      localStorage.setItem('eh-cl-gtekrar', JSON.stringify(m));
    } catch (x) { return null; }
    return kip;
  }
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
/* 🏖️ Yarıyıl tatili planı: işaretler cihazda (eh-tatil-2027) + girişliyse sunucuda (tatil_isaretle / tatil_benim) */
(function () {
  var plan = document.querySelector('.tt-plan'), hub = document.querySelector('.tt-siniflar');
  var K = 'eh-tatil-2027';
  function oturum() { try { var o = JSON.parse(localStorage.getItem('eh-cl-oturum') || 'null'); return o && o.tur === 'ogrenci' && o.token ? o : null; } catch (e) { return null; } }
  if (hub) {   // girişli öğrenci doğrudan kendi sınıfının planına
    var o0 = oturum(), n0 = o0 && parseInt(o0.sinif, 10);
    if (n0 >= 5 && n0 <= 8 && !/[?&]hepsi/.test(location.search)) location.replace('/tatil/' + n0 + '-sinif/');
    return;
  }
  if (!plan) return;
  var sinif = plan.getAttribute('data-sinif');
  function oku() { try { return JSON.parse(localStorage.getItem(K) || '{}') || {}; } catch (e) { return {}; } }
  var D = oku(); D[sinif] = D[sinif] || {};
  function sakla() { try { localStorage.setItem(K, JSON.stringify(D)); } catch (e) {} }
  var gunler = [].slice.call(plan.querySelectorAll('.tt-gun'));
  var bugun = new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10);   // Türkiye saati
  function rpc(fn, govde) {
    if (window.EHOturum && EHOturum.rpc) return EHOturum.rpc(fn, govde);
    return fetch('/veli/rest/v1/rpc/' + fn, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(govde) })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.status === 204 ? null : r.json(); });
  }
  function gorunum(o) { return o && o.gorunum === 'veli' ? 'veli' : 'ogrenci'; }
  function ciz() {
    var tam = 0;
    gunler.forEach(function (g) {
      var n = g.getAttribute('data-gun'), isler = [].slice.call(g.querySelectorAll('.tt-is')), y = 0;
      isler.forEach(function (li) {
        var on = !!D[sinif][n + '-' + li.getAttribute('data-is')];
        li.classList.toggle('yapildi', on); li.querySelector('.tt-tik').setAttribute('aria-pressed', on ? 'true' : 'false'); if (on) y++;
      });
      var bitti = y === isler.length; if (bitti) tam++;
      g.classList.toggle('tamam', bitti);
      g.classList.toggle('bugun', g.getAttribute('data-tarih') === bugun);
      g.querySelector('.tt-durum').textContent = bitti ? '✓ Tamamlandı' : y ? y + ' / ' + isler.length : '';
    });
    plan.parentNode.querySelector('.tt-cubuk span').style.width = (tam * 10) + '%';
    plan.parentNode.querySelector('.tt-sayi').textContent = tam + ' / 10 gün';
    plan.parentNode.querySelector('.tt-rozet').hidden = tam < gunler.length;
    var o = oturum(), k = plan.parentNode.querySelector('.tt-kayit');
    k.textContent = o ? (o.gozlem ? '👁 Gözlem kipi: işaretler kaydedilmez.' : '✓ Giriş yaptın: işaretlerin Eray Hoca\'ya da görünür.')
                      : 'İşaretlerin yalnız bu cihazda saklanır. Öğrenci girişi yaparsan Eray Hoca da görür.';
  }
  plan.addEventListener('click', function (ev) {
    var b = ev.target.closest('.tt-tik'); if (!b) return;
    var li = b.closest('.tt-is'), n = li.closest('.tt-gun').getAttribute('data-gun'), id = li.getAttribute('data-is'), anahtar = n + '-' + id;
    var on = !D[sinif][anahtar];
    if (on) D[sinif][anahtar] = Date.now(); else delete D[sinif][anahtar];
    sakla(); ciz();
    var o = oturum();
    if (o && !o.gozlem) rpc('tatil_isaretle', { p_token: o.token, p_sinif: +sinif, p_gun: +n, p_is: id, p_yapildi: on, p_gorunum: gorunum(o) }).catch(function () {});
  });
  var yz = document.querySelector('.tt-yazdir'); if (yz) yz.onclick = function () { window.print(); };
  ciz();
  // girişliyse: sunucudaki işaretleri al; cihazda olup sunucuda olmayanları gönder
  var o = oturum();
  if (o && !o.gozlem) rpc('tatil_benim', { p_token: o.token }).then(function (L) {
    if (!L) return;
    var sunucu = {};
    L.forEach(function (x) { if (String(x.sinif) === sinif) sunucu[x.gun + '-' + x.is] = 1; });
    Object.keys(D[sinif]).forEach(function (a) {
      if (!sunucu[a]) { var p = a.split('-'); rpc('tatil_isaretle', { p_token: o.token, p_sinif: +sinif, p_gun: +p[0], p_is: p[1], p_yapildi: true, p_gorunum: gorunum(o) }).catch(function () {}); }
    });
    Object.keys(sunucu).forEach(function (a) { if (!D[sinif][a]) D[sinif][a] = 1; });
    sakla(); ciz();
  }).catch(function () {});
})();

// 💬 Sınıfına gönder (Y14, 20.12.2026): yazılan not WhatsApp mesajının sonuna eklenir
(function () {
  document.querySelectorAll('.eh-paylas').forEach(function (k) {
    var g = k.querySelector('input'), a = k.querySelector('a[data-metin]');
    if (!g || !a) return;
    function guncelle() { var n = g.value.trim(); a.href = 'https://wa.me/?text=' + encodeURIComponent(a.dataset.metin + (n ? '\n' + n : '')); }
    g.addEventListener('input', guncelle);
  });
})();
