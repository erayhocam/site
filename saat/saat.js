/* ⏱️ Sayaç, Kronometre, Saat, Sınav (30.12.2026). Dört adres (/sayac/ /kronometre/ /saat/ /deneme-saati/) aynı uygulamadır; sekme sayfa yenilemeden
   değişir (tam ekran ve ses izni bozulmasın). Sayfaları araclar/saat/uret.py üretir: metni orada değiştir, bu dosya değişince oradaki SURUM'u artır.
   Saat: Türkiye saati (UTC+3), tahtanın saat dilimi yanlış olsa da doğru. Tahtanın saati bozuksa sunucunun Date başlığıyla düzeltilir; internet
   yoksa tahtanın kendi saati kullanılır. Ayarlar yalnız bu cihazda saklanır, sayfa yenilenince sayaç kaldığı yerden sürer. ES5. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); }, B = document.body, K = document.documentElement;
  var ADRES = { sayac: '/sayac/', krono: '/kronometre/', saat: '/saat/', sinav: '/deneme-saati/' }, SAYFA = B.getAttribute('data-kip'), KIP = SAYFA, BASLIK = {};
  var SEK = document.querySelectorAll('.sekme a'), i;
  function iki(n) { return (n < 10 ? '0' : '') + n; }
  function oku(ad, yoksa) { try { return JSON.parse(localStorage.getItem(ad) || 'null') || yoksa; } catch (e) { return yoksa; } }
  function yazK(ad, v) { try { localStorage.setItem(ad, JSON.stringify(v)); } catch (e) {} }
  function goster(id, a) { $(id).hidden = !a; }

  // ---------- Doğru saat ----------
  var fark = 0;
  function an() { return Date.now() + fark; }
  function simdi() { return new Date(an() + 3 * 3600000); }   // UTC alanları = Türkiye saati
  function gun() { return simdi().toISOString().slice(0, 10); }
  function gunSn() { var z = simdi(); return z.getUTCHours() * 3600 + z.getUTCMinutes() * 60 + z.getUTCSeconds(); }
  function esitle() {
    var x = new XMLHttpRequest(), t0 = Date.now();
    x.open('HEAD', '/robots.txt?saat=' + t0, true); x.timeout = 8000;
    x.onload = function () {
      var t1 = Date.now(), d = Date.parse(x.getResponseHeader('Date') || '');
      if (!d || x.status >= 400 || t1 - t0 > 3000 || +x.getResponseHeader('Age')) return;
      var f = d + 500 - (t0 + t1) / 2;            // başlık saniyeye yuvarlı: ortası alınır
      if (Math.abs(f - fark) > 1500) fark = Math.abs(f) > 1500 ? f : 0;   // küçük oynamada saat zıplamasın
      ciz();
    };
    x.send();
  }

  // ---------- Durum ----------
  var S = oku('eh-sayac', { sure: 300, d: 'dur' });                 // d: dur | git | ara | bitti
  var R = oku('eh-krono', { d: 'dur', top: 0 });                    // top: biriken ms, bas: başladığı an
  var L = oku('eh-alarm', null);                                    // { dk: günün dakikası, an: çalacağı an }
  var A = oku('eh-deneme-saati', null);
  if (!A || A.gun !== gun() || A.bas == null || A.bit == null || !A.acik && !A.elle) {   // elle: saatleri bugün kendisi seçti
    var dk0 = Math.ceil(gunSn() / 300) * 5, eski = A;
    A = { sinif: eski && eski.sinif || '', sube: eski && eski.sube || '', bas: dk0 % 1440, bit: (dk0 + 80) % 1440, acik: false, alarm: !eski || eski.alarm !== false };
  }
  if (S.d === 'git' && S.son < Date.now() - 60000) S.d = 'dur';      // sayfa kapalıyken bitmiş
  if (S.d === 'bitti') S.d = 'dur';
  if (L && L.an < an() - 60000) L = null;
  function sakla() { A.gun = gun(); yazK('eh-deneme-saati', A); yazK('eh-sayac', S); yazK('eh-krono', R); yazK('eh-alarm', L); }

  // ---------- Ses: yumuşak bip bip bip (kullanıcı çan sesi istemedi). Dosya yok, internetsiz de çalar ----------
  var SES = null, calan = null;
  function sesAc() {   // tarayıcı sesi ancak bir dokunuştan sonra açar
    var C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    if (!SES) { try { SES = new C(); } catch (e) { return; } SES.onstatechange = sesYaz; }
    if (SES.state !== 'running' && SES.resume) { var p = SES.resume(); if (p && p['catch']) p['catch'](function () {}); }
  }
  function cal(tekrar) {   // 1 tekrar = üç bip, 1,7 sn
    sesAc(); if (!SES) return; sus();
    var c = SES, ana = c.createGain(), t0 = c.currentTime + .08, KAT = [[1, 1], [2, .12], [3, .06]], t, v, i, j, k, o, g;
    ana.connect(c.destination);
    for (i = 0; i < tekrar; i++) for (j = 0; j < 3; j++) for (k = 0; k < 3; k++) {
      t = t0 + i * 1.7 + j * .24; v = (i ? .42 : .24) * KAT[k][1]; o = c.createOscillator(); g = c.createGain();   // ilk çalış daha hafif, irkiltmesin
      o.type = 'sine'; o.frequency.value = 698.46 * KAT[k][0];
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .015); g.gain.setValueAtTime(v, t + .105); g.gain.linearRampToValueAtTime(0, t + .155);
      o.connect(g); g.connect(ana); o.start(t); o.stop(t + .18);
    }
    calan = { g: ana, z: setTimeout(function () { ana.disconnect(); calan = null; sesYaz(); }, (tekrar * 1.7 - .9) * 1000) }; sesYaz();
  }
  function sus() {
    if (!calan) return; var g = calan.g; clearTimeout(calan.z); calan = null;
    g.gain.setTargetAtTime(0, SES.currentTime, .03); setTimeout(function () { g.disconnect(); }, 300); sesYaz();
  }
  function sesYaz() {
    var b = $('dAlarm'), a = A.alarm !== false, hazir = SES && SES.state === 'running', bekler = KIP === 'sinav' ? A.acik : KIP === 'saat' ? !!L : S.d === 'git';
    var dokun = !calan && !hazir && bekler && (a || KIP === 'saat');   // sayfa yenilendi: ses için bir dokunuş gerekir
    b.hidden = !calan && !dokun && (KIP === 'krono' || KIP === 'saat');
    b.className = 'd ' + (calan || dokun ? 'sari' : a ? 'yesil' : 'gri');
    b.lastElementChild.textContent = calan ? 'Sustur' : dokun ? 'Alarm İçin Dokunun' : a ? 'Alarm Açık' : 'Alarm Kapalı';
  }
  $('dAlarm').addEventListener('click', function (e) {
    e.stopPropagation(); var dokun = /Dokun/.test(this.textContent);
    if (calan) return sus();
    sesAc(); if (dokun) return;
    A.alarm = A.alarm === false; sakla(); sesYaz(); if (A.alarm) cal(1);   // açılınca sesi bir kez duyur
  });
  document.addEventListener('click', function () { if (A.acik || L || S.d === 'git') sesAc(); });
  $('sahne').addEventListener('click', sus);

  // ---------- Rakamlar ----------
  var kalip = '', sonYazi = '';
  function rakam(b, k) {   // b: büyük "12:34", k: yanındaki küçük rakamlar
    var y = b + '|' + k; if (y === sonYazi) return; sonYazi = y;
    var p = y.replace(/\d/g, '0'), ic = $('rakamIc'), h = '', i, c;
    if (p !== kalip) {
      kalip = p;
      for (i = 0; i < b.length; i++) h += b.charAt(i) === ':' ? '<span class="n">:</span>' : '<span class="r"></span>';
      if (k) { h += '<span class="k">'; for (i = 0; i < k.length; i++) h += '<span class="r"></span>'; h += '</span>'; }
      ic.innerHTML = h; sigdir();
    }
    c = ic.querySelectorAll('.r'); y = (b + k).replace(/:/g, '');
    for (i = 0; i < c.length; i++) if (c[i].textContent !== y.charAt(i)) c[i].textContent = y.charAt(i);
  }
  function sigdir() {   // rakamlar boş alanı doldurur
    var k = $('rakam'), ic = $('rakamIc'); if ($('sahne').hidden || !ic.firstChild) return;
    ic.style.fontSize = '100px';
    ic.style.fontSize = Math.floor(100 * Math.min(k.clientWidth * .94 / ic.offsetWidth, k.clientHeight * 1.2 / 100)) + 'px';
  }
  function sureYaz(sn) { var s = Math.floor(sn / 3600), d = Math.floor(sn / 60) % 60; return (s ? s + ':' : '') + iki(d) + ':' + iki(sn % 60); }
  function saatYaz(d) { return iki(Math.floor(d / 60)) + ':' + iki(d % 60); }
  function soz(t) { if ($('soz').textContent !== t) $('soz').textContent = t; }
  function dolgu(o, az) { $('dolgu').style.transform = 'scaleX(' + Math.max(0, Math.min(1, o)).toFixed(4) + ')'; $('dolgu').className = az ? 'az' : ''; }
  function baslik(t) { t = t || BASLIK[KIP]; if (document.title !== t) document.title = t; }

  // ---------- Çizim ----------
  var AY = 'Ocak Şubat Mart Nisan Mayıs Haziran Temmuz Ağustos Eylül Ekim Kasım Aralık'.split(' '), GUN = 'Pazar Pazartesi Salı Çarşamba Perşembe Cuma Cumartesi'.split(' ');
  function ciz() {
    denetle();
    var z, y, ms, sn, doldu = false;
    if (KIP === 'sayac') {
      ms = S.d === 'dur' ? S.sure * 1000 : S.d === 'ara' ? S.kalan : S.d === 'git' ? S.son - Date.now() : 0; sn = Math.max(0, Math.ceil(ms / 1000));
      rakam(sureYaz(sn), ''); doldu = S.d === 'bitti';
      dolgu(S.d === 'dur' ? 0 : ms / (S.top * 1000), ms <= Math.min(60000, S.top * 200));
      soz(doldu ? 'Süre Doldu' : S.d === 'ara' ? 'Duraklatıldı' : ''); baslik(S.d === 'dur' ? '' : doldu ? 'Süre Doldu' : sureYaz(sn) + ' · Sayaç');
    } else if (KIP === 'krono') {
      ms = R.top + (R.d === 'git' ? Date.now() - R.bas : 0); if (ms < 0) ms = 0; y = sureYaz(Math.floor(ms / 1000));
      rakam(y, '' + Math.floor(ms / 100) % 10); dolgu(0); soz(''); baslik(R.d === 'dur' ? '' : y + ' · Kronometre');
    } else {
      z = simdi(); rakam(iki(z.getUTCHours()) + ':' + iki(z.getUTCMinutes()), iki(z.getUTCSeconds()));
      if (KIP === 'saat') { dolgu(0); soz(z.getUTCDate() + ' ' + AY[z.getUTCMonth()] + ' ' + z.getUTCFullYear() + ', ' + GUN[z.getUTCDay()]); baslik(''); }
      else if (A.acik) {
        sn = gunSn(); var bas = A.bas * 60, bit = A.bit * 60, k = sn < bas ? bas - sn : Math.max(0, bit - sn); doldu = sn >= bit;
        $('kKalan').textContent = sn < bas ? 'Başlamasına' : 'Kalan'; $('bKalan').textContent = doldu ? 'Bitti' : k < 60 ? k + ' sn' : Math.ceil(k / 60) + ' dk';
        dolgu(sn < bas ? 1 : k / (bit - bas), sn >= bas && k <= 300); baslik('');
      } else { dolgu(0); baslik(''); }
    }
    if (B.classList.contains('doldu') !== doldu) B.classList.toggle('doldu', doldu);
  }
  function denetle() {   // hangi sekme açık olursa olsun süresi gelen çalar
    var g;
    if (S.d === 'git' && S.son <= Date.now()) { S.d = 'bitti'; sakla(); if (A.alarm !== false) cal(4); if (!A.acik) gec('sayac'); else duzen(); }
    if (L && L.an <= an()) { L = null; sakla(); cal(35); if (!A.acik && S.d !== 'git') gec('saat'); else duzen(); }
    if (A.acik) { g = gunSn() - A.bit * 60; if (g >= 0 && g <= 90 && A.caldi !== gun() + '/' + A.bit) { A.caldi = gun() + '/' + A.bit; sakla(); if (A.alarm !== false) cal(4); } }   // bitiş başına bir kez
  }
  function duzen() {   // düğmeler ve bölümler
    var kur = KIP === 'sinav' && !A.acik, s = KIP === 'sayac', k = KIP === 'krono', i, H;
    goster('sahne', !kur); goster('kur', kur); $('ilk').className = kur ? 'uzun' : '';
    goster('soz', s || KIP === 'saat');
    goster('sayacKur', s && S.d === 'dur'); goster('sayacGit', s && S.d !== 'dur'); goster('kronoAlt', k); goster('saatAlt', KIP === 'saat'); goster('bilgi', KIP === 'sinav' && A.acik);
    goster('bAra', s && S.d === 'git'); goster('bDevam', s && S.d === 'ara'); goster('bBastan', s && S.d === 'bitti');
    goster('bKBas', R.d !== 'git'); goster('bKDur', R.d === 'git'); goster('bKSil', R.d !== 'dur'); $('bKBas').lastElementChild.textContent = R.d === 'ara' ? 'Devam Et' : 'Başlat';
    goster('bAlarm', !L); goster('bAlarmSil', !!L); if (L) $('bAlarmSil').lastElementChild.textContent = saatYaz(L.dk) + ' Alarmını Kapat';
    goster('dDegis', KIP === 'sinav' && A.acik);
    H = $('sayacKur').querySelectorAll('[data-dk]'); for (i = 0; i < H.length; i++) H[i].classList.toggle('acik', H[i].getAttribute('data-dk') * 60 === S.sure);
    for (i = 0; i < SEK.length; i++) { var a = SEK[i].getAttribute('data-kip') === KIP; SEK[i].className = a ? 'acik' : ''; if (a) SEK[i].setAttribute('aria-current', 'page'); else SEK[i].removeAttribute('aria-current'); }
    if (KIP === 'sinav' && A.acik) { goster('kSinif', !!A.sinif); $('bSinif').textContent = A.sinif + (A.sube ? '-' + A.sube : ''); $('bBas').textContent = saatYaz(A.bas); $('bBit').textContent = saatYaz(A.bit); }
    B.classList.toggle('sinavda', KIP === 'sinav' && A.acik);
    B.classList.toggle('sade', !!tamMi() && (KIP === 'saat' || KIP === 'sinav' && A.acik || s && S.d !== 'dur' || k && R.d !== 'dur'));   // tam ekranda sekmeler kalkar
    goster('yazi', KIP === SAYFA); sesYaz(); ciz(); sigdir(); uyanik();
  }
  function gec(k) { KIP = k; try { if (location.pathname !== ADRES[k]) history.replaceState(null, '', ADRES[k]); } catch (e) {} window.scrollTo(0, 0); duzen(); }
  for (i = 0; i < SEK.length; i++) { BASLIK[SEK[i].getAttribute('data-kip')] = SEK[i].getAttribute('data-baslik'); SEK[i].addEventListener('click', function (e) { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); gec(this.getAttribute('data-kip')); }); }
  function bas(id, f) { $(id).addEventListener('click', function () { f(); sakla(); duzen(); }); }

  // ---------- Sayaç ----------
  function sayacBasla(sn) { sus(); if (A.alarm !== false) sesAc(); S.top = sn; S.son = Date.now() + sn * 1000; S.d = 'git'; }
  function ara() { S.kalan = S.son - Date.now(); S.d = 'ara'; }
  function devam() { S.son = Date.now() + S.kalan; S.d = 'git'; sesAc(); }
  $('sayacKur').addEventListener('click', function (e) { var d = e.target.getAttribute && e.target.getAttribute('data-dk'); if (d) { S.sure = d * 60; sakla(); duzen(); } });
  bas('bSayac', function () { sayacBasla(S.sure); });
  bas('bAra', ara); bas('bDevam', devam);
  bas('bArti', function () { if (S.d === 'bitti') return sayacBasla(60); S.top += 60; if (S.d === 'git') S.son += 60000; else S.kalan += 60000; });
  bas('bBastan', function () { sayacBasla(S.sure); });
  bas('bSifir', function () { sus(); S.d = 'dur'; });

  // ---------- Kronometre ----------
  function kronoBas() { if (R.d === 'git') { R.top += Date.now() - R.bas; R.d = 'ara'; } else { R.bas = Date.now(); R.d = 'git'; } }
  bas('bKBas', kronoBas); bas('bKDur', kronoBas); bas('bKSil', function () { R = { d: 'dur', top: 0 }; });

  // ---------- Saat / süre girişi: düğmeyle (basılı tutulunca hızlanır) ya da sayıya dokunup yazarak ----------
  function zaman(kap, ad, al, ver, ust, adim, y1, y2) {   // değer = birinci × 60 + ikinci
    function parca(k, y) {
      return '<div class="ayar"><button type="button" data-k="' + k + '" data-y="1" aria-label="' + ad + ' ' + y + ' artır">+</button><input data-k="' + k + '" inputmode="numeric" maxlength="3" autocomplete="off" aria-label="' + ad + ' ' + y + '"><button type="button" data-k="' + k + '" data-y="-1" aria-label="' + ad + ' ' + y + ' azalt">−</button><small>' + y + '</small></div>';
    }
    kap.innerHTML = parca(0, y1) + '<i>:</i>' + parca(1, y2);
    var g = kap.querySelectorAll('input'), b = kap.querySelectorAll('button'), i;
    function yaz() { g[0].value = iki(Math.floor(al() / 60)); g[1].value = iki(al() % 60); }
    function okuG() { var s = parseInt(g[0].value, 10), d = parseInt(g[1].value, 10); if (s >= 0 && s < ust && d >= 0 && d < 60) ver(s * 60 + d); yaz(); }
    function oyna(el) {
      var y = +el.getAttribute('data-y'), s = Math.floor(al() / 60), d = al() % 60;
      if (el.getAttribute('data-k') === '0') s = (s + y + ust) % ust; else d = ((y > 0 ? Math.floor(d / adim) + 1 : Math.ceil(d / adim) - 1) * adim + 60) % 60;
      ver(s * 60 + d); yaz();
    }
    for (i = 0; i < 2; i++) {
      g[i].addEventListener('focus', function () { this.select(); });
      g[i].addEventListener('change', okuG);
      g[i].addEventListener('keydown', function (e) { if (e.keyCode === 13) this.blur(); });
    }
    for (i = 0; i < b.length; i++) (function (el) {
      var z = 0, tuttu = false;
      function birak() { clearTimeout(z); clearInterval(z); z = 0; }
      el.addEventListener('pointerdown', function () { tuttu = false; birak(); z = setTimeout(function () { tuttu = true; z = setInterval(function () { oyna(el); }, 90); }, 450); });
      ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (o) { el.addEventListener(o, birak); });
      el.addEventListener('contextmenu', function (e) { e.preventDefault(); });
      el.addEventListener('click', function () { if (!tuttu) oyna(el); tuttu = false; });
    })(b[i]);
    yaz();
  }

  // ---------- Pencere: Başka Süre ve Alarm Kur ----------
  var pen = null, once = null;
  function penAc(tur) {
    once = document.activeElement; pen = { tur: tur, v: tur === 'sure' ? S.sure : (Math.floor(gunSn() / 300) * 5 + 5) % 1440 };
    $('penBas').textContent = tur === 'sure' ? 'Süreyi Seçin' : 'Alarm Saatini Seçin'; $('penOk').lastElementChild.textContent = tur === 'sure' ? 'Tamam' : 'Alarmı Kur';
    goster('penNot', tur === 'alarm'); goster('ort', true);
    zaman($('penZ'), tur === 'sure' ? 'Süre' : 'Alarm', function () { return pen.v; }, function (v) { pen.v = v; }, tur === 'sure' ? 300 : 24, tur === 'sure' ? 10 : 5, tur === 'sure' ? 'dakika' : 'saat', tur === 'sure' ? 'saniye' : 'dakika');
    $('penOk').focus();
  }
  function penKapat() { goster('ort', false); pen = null; if (once && once.focus) once.focus(); }
  $('bBaska').addEventListener('click', function () { penAc('sure'); });
  $('bAlarm').addEventListener('click', function () { sesAc(); penAc('alarm'); });
  $('penOk').addEventListener('click', function () {
    if (pen.tur === 'sure') { if (!pen.v) return; S.sure = pen.v; }   // 00:00 olmaz
    else { var kalan = pen.v * 60 - gunSn(); if (kalan <= 0) kalan += 86400; L = { dk: pen.v, an: Math.floor(an() / 1000) * 1000 + kalan * 1000 }; sesAc(); }
    penKapat(); sakla(); duzen();
  });
  $('penYok').addEventListener('click', penKapat);
  $('ort').addEventListener('click', function (e) { if (e.target === this) penKapat(); });
  bas('bAlarmSil', function () { sus(); L = null; });

  // ---------- Sınav ----------
  (function () {
    var h = '', i, S = 'ABCDEFGHIJ';
    for (i = 1; i <= 12; i++) h += '<button type="button" class="hz' + (i < 5 || i > 8 ? ' oteki' : '') + '" data-a="sinif" data-d="' + i + '">' + i + '</button>';
    h += '<button type="button" class="hz dar" id="bOteki" aria-label="Öteki sınıflar">Öteki</button><span class="ayrac"></span>';
    for (i = 0; i < S.length; i++) h += '<button type="button" class="hz" data-a="sube" data-d="' + S.charAt(i) + '">' + S.charAt(i) + '</button>';
    $('sSinif').innerHTML = h;
  })();
  var D = $('sSinif').querySelectorAll('[data-a]'), oteki = A.sinif && (A.sinif < 5 || A.sinif > 8);
  function kurYaz() {
    var i, s = A.bit - A.bas, sa = Math.floor(s / 60), O = $('sSinif').querySelectorAll('.oteki');
    for (i = 0; i < D.length; i++) { var a = A[D[i].getAttribute('data-a')] === D[i].getAttribute('data-d'); D[i].classList.toggle('acik', a); D[i].setAttribute('aria-pressed', a); }
    for (i = 0; i < O.length; i++) O[i].hidden = !oteki; $('bOteki').hidden = oteki;
    $('sure').className = s > 0 ? '' : 'hata';
    $('sure').textContent = s > 0 ? 'Süre: ' + s + ' dakika' + (sa && s % 60 ? ' (' + sa + ' saat ' + s % 60 + ' dakika)' : sa ? ' (' + sa + ' saat)' : '') : 'Bitiş saati başlangıçtan sonra olmalı.';
  }
  $('bOteki').addEventListener('click', function () { oteki = true; kurYaz(); });
  for (i = 0; i < D.length; i++) D[i].addEventListener('click', function () { var a = this.getAttribute('data-a'), d = this.getAttribute('data-d'); A[a] = A[a] === d ? '' : d; kurYaz(); });
  [['zBas', 'bas', 'Başlangıç'], ['zBit', 'bit', 'Bitiş']].forEach(function (x) { zaman($(x[0]), x[2], function () { return A[x[1]]; }, function (v) { A[x[1]] = v; A.elle = true; kurYaz(); }, 24, 5, 'saat', 'dakika'); });
  kurYaz();
  $('dGoster').addEventListener('click', function () {
    if (A.bit <= A.bas) return;
    if (gunSn() >= A.bit * 60) A.caldi = gun() + '/' + A.bit;   // bitiş zaten geçmişse çalmasın
    sus(); sesAc(); A.acik = true; sakla(); if (!tamMi()) tamAc(); duzen();
  });
  bas('dDegis', function () { sus(); A.acik = false; });

  // ---------- Tam ekran, ekranın kapanmaması, klavye ----------
  function tamMi() { return document.fullscreenElement || document.webkitFullscreenElement || document.msFullscreenElement; }
  function tamAc() { var f = K.requestFullscreen || K.webkitRequestFullscreen || K.msRequestFullscreen; if (f) { var p = f.call(K); if (p && p['catch']) p['catch'](function () {}); } }
  function tamKapat() { var f = document.exitFullscreen || document.webkitExitFullscreen || document.msExitFullscreen; if (f) f.call(document); }
  if (!(K.requestFullscreen || K.webkitRequestFullscreen || K.msRequestFullscreen)) $('dTam').hidden = true;
  $('dTam').addEventListener('click', function () { if (tamMi()) tamKapat(); else tamAc(); });
  function tamDegisti() { var t = !!tamMi(); $('dTam').lastElementChild.textContent = t ? 'Küçült' : 'Tam Ekran'; $('dTam').setAttribute('aria-label', t ? 'Küçült' : 'Tam Ekran'); B.classList.toggle('tam', t); duzen(); setTimeout(sigdir, 300); }
  document.addEventListener('fullscreenchange', tamDegisti); document.addEventListener('webkitfullscreenchange', tamDegisti);
  var kilit = null;
  function uyanik() {
    if (!navigator.wakeLock || kilit || document.hidden || !(A.acik || L || S.d === 'git' || R.d === 'git' || tamMi())) return;
    navigator.wakeLock.request('screen').then(function (k) { kilit = k; k.addEventListener('release', function () { kilit = null; }); })['catch'](function () {});
  }
  document.addEventListener('visibilitychange', function () { if (!document.hidden) { ciz(); esitle(); uyanik(); } });
  document.addEventListener('keydown', function (e) {
    if (pen) { if (e.keyCode === 27) penKapat(); return; }
    if (e.keyCode !== 32 || /^(BUTTON|INPUT|A)$/.test(document.activeElement.tagName)) return;   // boşluk: başlat / duraklat
    if (KIP === 'sayac') { e.preventDefault(); if (S.d === 'git') ara(); else if (S.d === 'ara') devam(); else sayacBasla(S.sure); sakla(); duzen(); }
    else if (KIP === 'krono') { e.preventDefault(); kronoBas(); sakla(); duzen(); }
  });

  window.addEventListener('resize', sigdir); window.addEventListener('load', sigdir);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(sigdir);
  if (A.acik && gunSn() > A.bit * 60 + 600) A.acik = false;            // eski sınav: giriş ekranı
  if (A.acik && KIP === 'saat') gec('sinav'); else duzen();            // sınav sürerken sayfa yenilenirse geri gelir
  try { new Worker(URL.createObjectURL(new Blob(['setInterval(function(){postMessage(0)},500)']))).onmessage = ciz; } catch (e) {}   // başka sekmeye geçilince de alarm gecikmesin
  setInterval(ciz, 100); esitle(); setInterval(esitle, 10 * 60000);
})();
