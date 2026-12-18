/* 🎵 Şarkılarla Öğren (18.12.2026): karaoke oynatıcı. Veri sayfadaki <script type="application/json" id="sr-veri">:
   {ses, sure, ad, altbaslik, satirlar: [{b: bölüm, w: [[kelime, başla, bitir], ...], tr}]}. Sayfadaki .sr-soz[data-i] sözlere
   tıklayınca o satırdan çalar. Kısayollar (oynatıcı görünürken): boşluk çal/duraklat, ← → önceki/sonraki satır. */
(function () {
  var kutu = document.querySelector('.sr-oyn'), vy = document.getElementById('sr-veri');
  if (!kutu || !vy) return;
  var V = JSON.parse(vy.textContent), S = V.satirlar;
  var $ = function (s) { return kutu.querySelector(s); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var dk = function (t) { t = Math.max(0, t || 0); return Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0'); };
  var ses = new Audio(); ses.preload = 'metadata'; ses.src = V.ses;
  var satirlar = $('.sr-satirlar'), ekran = $('.sr-ekran'), cal = $('.sr-cal-d'), dolu = $('.sr-cubuk i');
  var sozler = document.querySelectorAll('.sr-soz');
  var simdi = -2, kare = 0, olcek = 1;

  satirlar.innerHTML = S.map(function (l, i) {
    return '<div class="sr-s" data-i="' + i + '" lang="en">' + l.w.map(function (w) { return '<span class="w">' + esc(w[0]) + '</span>'; }).join(' ') +
      (l.tr ? '<span class="sr-tr" lang="tr">' + esc(l.tr) + '</span>' : '') + '</div>';
  }).join('');
  var els = satirlar.children;

  function satirBul(t) { var i = -1; for (var k = 0; k < S.length; k++) { if (S[k].w[0][1] - 0.25 <= t) i = k; else break; } return i; }
  function yerlestir() {
    var i = simdi, h = ekran.clientHeight;
    if (i < 0) { satirlar.style.transform = 'translateY(' + h + 'px)'; return; }
    var el = els[i];
    satirlar.style.transform = 'translateY(' + (h / 2 - el.offsetTop - el.offsetHeight / 2) + 'px)';
  }
  function sec(i) {
    if (i === simdi) return;
    simdi = i;
    for (var k = 0; k < els.length; k++) {
      els[k].classList.toggle('simdi', k === i);
      els[k].classList.toggle('yakin', Math.abs(k - i) === 1);
      els[k].classList.toggle('gecti', k < i);
    }
    for (var j = 0; j < sozler.length; j++) sozler[j].classList.toggle('simdi', +sozler[j].dataset.i === i);
    $('.sr-giris').classList.toggle('kapali', i >= 0);
    var b = ''; for (var m = Math.max(i, 0); m >= 0; m--) if (S[m].b) { b = S[m].b; break; }
    $('.sr-bolum').textContent = i >= 0 ? b : '';
    yerlestir();
  }
  function ciz() {
    var t = ses.currentTime, i = satirBul(t);
    sec(i);
    if (i >= 0) {
      var ws = els[i].querySelectorAll('.w'), wd = S[i].w;
      for (var k = 0; k < ws.length; k++) {
        var a = wd[k][1], b = wd[k][2];
        ws[k].style.setProperty('--p', t <= a ? 0 : t >= b ? 1 : (t - a) / (b - a));
      }
    }
    var d = ses.duration || V.sure;
    dolu.style.width = Math.min(100, t / d * 100) + '%';
    $('.sr-zaman').textContent = dk(t) + ' / ' + dk(d);
    $('.sr-cubuk').setAttribute('aria-valuenow', Math.round(t));
    if (!ses.paused) kare = requestAnimationFrame(ciz);
  }
  function durum() {
    var c = !ses.paused;
    cal.textContent = c ? '❚❚' : '▶';
    cal.setAttribute('aria-label', c ? 'Duraklat' : 'Çal');
    cancelAnimationFrame(kare); ciz();
  }
  function cevir() { if (ses.paused) ses.play().catch(function () {}); else ses.pause(); }
  function git(i) {
    i = Math.max(0, Math.min(S.length - 1, i));
    ses.currentTime = Math.max(0, S[i].w[0][1] - 0.4);
    ciz();
  }
  ['play', 'pause', 'ended', 'loadedmetadata', 'seeked'].forEach(function (o) { ses.addEventListener(o, durum); });
  ses.addEventListener('timeupdate', function () { if (ses.paused) ciz(); });
  cal.addEventListener('click', cevir);
  $('.sr-onceki').addEventListener('click', function () { git((simdi < 0 ? 0 : simdi) - 1); });
  $('.sr-sonraki').addEventListener('click', function () { git(simdi + 1); });
  var trd = $('.sr-trd');
  trd.addEventListener('click', function () {
    var acik = kutu.classList.toggle('trsiz') === false;
    trd.setAttribute('aria-pressed', acik ? 'true' : 'false');
    try { localStorage.setItem('eh-sarki-tr', acik ? '1' : '0'); } catch (e) {}
    simdi = -2; ciz();
  });
  try { if (localStorage.getItem('eh-sarki-tr') === '0') { kutu.classList.add('trsiz'); trd.setAttribute('aria-pressed', 'false'); } } catch (e) {}
  function boyut(f) {
    olcek = Math.max(0.7, Math.min(1.5, olcek + f));
    for (var k = 0; k < els.length; k++) els[k].style.fontSize = 'calc(var(--fs) * ' + olcek + ')';
    simdi = -2; ciz();
  }
  $('.sr-kucult').addEventListener('click', function () { boyut(-0.1); });
  $('.sr-buyut').addEventListener('click', function () { boyut(0.1); });
  var tam = $('.sr-tam');
  if (!kutu.requestFullscreen) tam.hidden = true;
  tam.addEventListener('click', function () {
    if (document.fullscreenElement) document.exitFullscreen(); else kutu.requestFullscreen().catch(function () {});
  });
  document.addEventListener('fullscreenchange', function () { setTimeout(function () { simdi = -2; ciz(); }, 60); });
  // ilerleme çubuğu: tıkla ya da sürükle; klavyeyle ← → 5 sn
  var cubuk = $('.sr-cubuk');
  function cubukGit(x) { var r = cubuk.getBoundingClientRect(); ses.currentTime = Math.max(0, Math.min(1, (x - r.left) / r.width)) * (ses.duration || V.sure); ciz(); }
  cubuk.addEventListener('pointerdown', function (e) {
    cubukGit(e.clientX); cubuk.setPointerCapture(e.pointerId);
    var hareket = function (m) { cubukGit(m.clientX); };
    cubuk.addEventListener('pointermove', hareket);
    cubuk.addEventListener('pointerup', function bitir() { cubuk.removeEventListener('pointermove', hareket); cubuk.removeEventListener('pointerup', bitir); });
  });
  cubuk.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); e.stopPropagation(); ses.currentTime = Math.max(0, ses.currentTime + (e.key === 'ArrowLeft' ? -5 : 5)); ciz(); }
  });
  satirlar.addEventListener('click', function (e) { var l = e.target.closest('.sr-s'); if (l) { git(+l.dataset.i); ses.play().catch(function () {}); } });
  for (var j = 0; j < sozler.length; j++) sozler[j].addEventListener('click', function () {
    git(+this.dataset.i); ses.play().catch(function () {});
    kutu.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
  // kısayollar: yalnız oynatıcı ekrandayken ve bir yazı alanında değilken
  var gorunur = true;
  if (window.IntersectionObserver) new IntersectionObserver(function (g) { gorunur = g[0].isIntersecting; }).observe(kutu);
  document.addEventListener('keydown', function (e) {
    if (!gorunur || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test((e.target.tagName || ''))) return;
    if (e.key === ' ' && (e.target === document.body || kutu.contains(e.target)) && e.target.tagName !== 'BUTTON') { e.preventDefault(); cevir(); }
    else if (e.key === 'ArrowLeft' && e.target === document.body) git((simdi < 0 ? 0 : simdi) - 1);
    else if (e.key === 'ArrowRight' && e.target === document.body) git(simdi + 1);
  });
  window.addEventListener('resize', function () { simdi = -2; ciz(); });
  ciz();
})();
