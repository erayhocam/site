/* 📺 Tahta modu (20.12.2026): takım yarışması + numara çek + zamanlayıcı.
   Giriş yok, sunucuya hiçbir şey gönderilmez; yalnız ayarlar cihazda (localStorage 'eh-tahta').
   Sorular: /calisma/veri/temalar.json, /calisma/veri/<kod>/kelime.json (İngilizcesi / Türkçesi ne?) ve
   gramer.json "quick" soruları (boşluk doldur, 3 seçenek; doğru şık sırası verideki gibi).
   Ses: /sozluk-ses/<adres>.mp3, yoksa tarayıcının kendi sesi. Eski tahta tarayıcıları için ES5. */
(function () {
  'use strict';
  var VERI = '/calisma/veri/';
  var PUAN = 10;
  var $ = function (id) { return document.getElementById(id); };
  var AY = { sinif: 5, tema: '', turler: { tr: 1, en: 1, gr: 1 }, takimSay: 2, adlar: ['A Takımı', 'B Takımı', 'C Takımı', 'D Takımı'], kutu: 16, surpriz: 1 };
  try { var k = JSON.parse(localStorage.getItem('eh-tahta') || 'null'); if (k) for (var a in k) if (AY.hasOwnProperty(a)) AY[a] = k[a]; } catch (e) {}
  function sakla() { try { localStorage.setItem('eh-tahta', JSON.stringify(AY)); } catch (e) {} }

  function al(yol, tamam, hata) {
    var x = new XMLHttpRequest();
    x.open('GET', yol, true);
    x.onreadystatechange = function () {
      if (x.readyState !== 4) return;
      if (x.status >= 200 && x.status < 300) { try { tamam(JSON.parse(x.responseText)); } catch (e) { hata && hata(); } }
      else if (hata) hata();
    };
    x.send();
  }
  function karistir(d) { for (var i = d.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = d[i]; d[i] = d[j]; d[j] = t; } return d; }
  function kac(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function kalin(s) { return kac(s).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>'); }

  // ---------- Ses ----------
  var TRH = { 'ç': 'c', 'ğ': 'g', 'ı': 'i', 'ö': 'o', 'ş': 's', 'ü': 'u', 'â': 'a', 'î': 'i', 'û': 'u', 'é': 'e' };
  function adres(s) {
    s = String(s).toLowerCase().replace(/[çğıöşüâîûé]/g, function (c) { return TRH[c]; }).replace(/&/g, ' and ').replace(/['’]/g, '');
    return s.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  }
  var calan = null;
  function sesCal(en) {
    try { if (calan) calan.pause(); } catch (e) {}
    var ses = new Audio('/sozluk-ses/' + adres(en) + '.mp3');
    ses.onerror = function () { konus(en); };
    calan = ses;
    var p = ses.play(); if (p && p.catch) p.catch(function () {});
  }
  function konus(en) {
    if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) return;
    var u = new SpeechSynthesisUtterance(en); u.lang = 'en-US'; u.rate = 0.9;
    speechSynthesis.cancel(); speechSynthesis.speak(u);
  }

  // ---------- Kurulum ----------
  var TEMALAR = [], VERILER = {};
  function secimBagla(kap, fn) {
    kap.addEventListener('click', function (e) { var b = e.target.closest ? e.target.closest('.sec') : null; if (b && kap.contains(b)) fn(b); });
  }
  function isaretle(kap, sec) { var d = kap.querySelectorAll('.sec'); for (var i = 0; i < d.length; i++) d[i].classList.toggle('acik', sec(d[i])); }

  function adim(n) { for (var i = 1; i <= 3; i++) $('adim' + i).hidden = i !== n; window.scrollTo(0, 0); if (n === 3) ozetCiz(); }
  function tema(kod) { for (var i = 0; i < TEMALAR.length; i++) if (TEMALAR[i].kod === kod) return TEMALAR[i]; return null; }
  function bas(t) { return t.title.charAt(0) + t.title.slice(1).toLowerCase(); }
  function sinifCiz() {
    var h = ''; for (var s = 5; s <= 8; s++) h += '<button type="button" class="sec" data-s="' + s + '">' + s + '.<small>sınıf</small></button>';
    $('sSinif').innerHTML = h;
  }
  function temaCiz() {
    var h = '';
    for (var i = 0; i < TEMALAR.length; i++) {
      var t = TEMALAR[i]; if (t.sinif !== AY.sinif) continue;
      h += '<button type="button" class="sec" data-k="' + t.kod + '"><span class="tno">' + t.no + '</span><span class="tad">' + kac(bas(t)) + '<small>' + kac(t.titleTr) + '</small></span></button>';
    }
    $('a2Sinif').textContent = AY.sinif + '. sınıf';
    $('sTema').innerHTML = h || '<span class="soluk">Temalar yüklenemedi; sayfayı yenileyin.</span>';
  }
  function ozetCiz() {
    var t = tema(AY.tema); if (!t) return;
    $('ozet').innerHTML = '<small>' + t.sinif + '. sınıf · ' + t.no + '. tema</small><b>' + kac(bas(t)) + '</b><span>' + kac(t.titleTr) + '</span>';
  }
  function takimCiz() {
    isaretle($('sTakimSay'), function (b) { return +b.getAttribute('data-n') === AY.takimSay; });
    var h = ''; for (var i = 0; i < AY.takimSay; i++) h += '<input type="text" maxlength="18" data-i="' + i + '" class="t' + i + '" value="' + kac(AY.adlar[i]) + '" aria-label="' + (i + 1) + '. takımın adı">';
    $('takimAdlar').innerHTML = h;
  }
  function kurulumCiz() {
    sinifCiz(); takimCiz();
    var k = $('sTur').querySelectorAll('input'); for (var i = 0; i < k.length; i++) k[i].checked = !!AY.turler[k[i].getAttribute('data-tur')];
    isaretle($('sKutu'), function (b) { return +b.getAttribute('data-n') === AY.kutu; });
    $('sSurpriz').checked = !!AY.surpriz;
  }
  secimBagla($('sSinif'), function (b) { AY.sinif = +b.getAttribute('data-s'); sakla(); temaCiz(); adim(2); });
  secimBagla($('sTema'), function (b) { AY.tema = b.getAttribute('data-k'); sakla(); veriYukle(AY.tema); hata(''); adim(3); });
  document.addEventListener('click', function (e) { var a = e.target.getAttribute && e.target.getAttribute('data-adim'); if (a) { if (a === '2') temaCiz(); adim(+a); } });
  $('sTur').addEventListener('change', function (e) {
    var t = e.target.getAttribute('data-tur'); AY.turler[t] = e.target.checked ? 1 : 0;
    if (!AY.turler.tr && !AY.turler.en && !AY.turler.gr) { AY.turler[t] = 1; e.target.checked = true; }   // en az bir tür kalsın
    sakla();
  });
  secimBagla($('sTakimSay'), function (b) { AY.takimSay = +b.getAttribute('data-n'); takimCiz(); sakla(); });
  secimBagla($('sKutu'), function (b) { AY.kutu = +b.getAttribute('data-n'); isaretle($('sKutu'), function (x) { return x === b; }); sakla(); });
  $('sSurpriz').addEventListener('change', function () { AY.surpriz = this.checked ? 1 : 0; sakla(); });
  $('takimAdlar').addEventListener('input', function (e) { var i = e.target.getAttribute('data-i'); if (i !== null) { AY.adlar[+i] = e.target.value; sakla(); } });

  function veriYukle(kod, sonra) {
    if (VERILER[kod]) { sonra && sonra(); return; }
    var v = { kelime: null, gramer: null }, kalan = 2;
    function bitti() { if (--kalan === 0) { VERILER[kod] = v; sonra && sonra(); } }
    al(VERI + kod + '/kelime.json', function (d) { v.kelime = d; bitti(); }, function () { v.kelime = []; bitti(); });
    al(VERI + kod + '/gramer.json', function (d) { v.gramer = d; bitti(); }, function () { v.gramer = { topics: [] }; bitti(); });
  }

  function hata(m) { var h = $('kurHata'); h.textContent = m; h.hidden = !m; }

  // ---------- Soru hazırlama ----------
  function sorulariKur(v, n) {
    var kel = [], gr = [];
    for (var i = 0; i < v.kelime.length; i++) {
      var w = v.kelime[i].words;
      for (var j = 0; j < w.length; j++) {
        var en = w[j][0], tr = w[j][1];
        if (en.length > 24 || tr.length > 42 || en.split(' ').length > 3 || /[()\/…]/.test(en)) continue;
        kel.push([en, tr]);
      }
    }
    var tp = (v.gramer && v.gramer.topics) || [];
    for (i = 0; i < tp.length; i++) { var q = tp[i].quick || []; for (j = 0; j < q.length; j++) if (q[j].ops && q[j].ops.length >= 2) gr.push(q[j]); }
    karistir(kel); karistir(gr); SIRA = [];
    var turler = []; if (AY.turler.tr) turler.push('tr'); if (AY.turler.en) turler.push('en'); if (AY.turler.gr && gr.length) turler.push('gr');
    if (!turler.length) turler = ['tr', 'en'];
    // türleri eşit paya böl, sonra karıştır (aynı tür art arda yığılmasın diye sıra rastgele)
    var dizi = [];
    for (i = 0; i < n; i++) dizi.push(turler[i % turler.length]);
    karistir(dizi);
    var ki = 0, gi = 0, s = [];
    for (i = 0; i < n; i++) {
      var t = dizi[i];
      if (t === 'gr' && gi >= gr.length) t = (i % 2 ? 'tr' : 'en');
      if (t === 'gr') s.push({ tur: 'gr', q: sikDiz(gr[gi++]) });
      else { var kk = kel[ki++ % Math.max(kel.length, 1)]; s.push({ tur: t, en: kk ? kk[0] : '', tr: kk ? kk[1] : '' }); }
    }
    return s;
  }
  // Verideki doğru şık çoğunlukla A ya da B (C neredeyse hiç); tahtada desen oluşmasın diye her oyunda doğru şıkkın yeri
  // A/B/C arasında eşit ve karışık dağıtılır (SIRA destesi), yanlış şıklar kendi aralarında karışır.
  var SIRA = [];
  function sikDiz(q) {
    var n = q.ops.length;
    if (!SIRA.length) { var sn = SIRA.son; for (var i = 0; i < 3 * n; i++) SIRA.push(i % n); karistir(SIRA); SIRA.son = sn; }
    // aynı şık üç kez üst üste gelmesin: destede farklı bir yer varsa onu al
    var son = SIRA.son || [], j = SIRA.length - 1;
    if (son.length >= 2 && son[0] === son[1]) while (j > 0 && SIRA[j] % n === son[0]) j--;
    var yer = SIRA.splice(j, 1)[0] % n, yanlis = [];
    SIRA.son = [yer, son[0]];
    for (i = 0; i < n; i++) if (i !== q.a) yanlis.push(q.ops[i]);
    karistir(yanlis);
    var ops = []; for (i = 0; i < n; i++) ops.push(i === yer ? q.ops[q.a] : yanlis.shift());
    return { q: q.q, ops: ops, a: yer, why: q.why };
  }
  function surprizKur(n) {
    var s = []; for (var i = 0; i < n; i++) s.push('');
    if (!AY.surpriz) return s;
    var tur = n >= 16 ? ['cift', 'cift', 'hediye', 'degis'] : ['cift', 'hediye', 'degis'];
    if (AY.takimSay < 2) tur.pop();
    var yer = karistir(s.map(function (_, i) { return i; }));
    for (i = 0; i < tur.length; i++) s[yer[i]] = tur[i];
    return s;
  }

  // ---------- Oyun ----------
  var O = null;
  $('dBasla').addEventListener('click', function () {
    if (!AY.tema) { hata('Bir tema seçin.'); return; }
    hata('');
    var b = this; b.disabled = true; b.textContent = 'Hazırlanıyor…';
    veriYukle(AY.tema, function () {
      b.disabled = false; b.textContent = '▶ Başla';
      var v = VERILER[AY.tema];
      if (!v.kelime.length && !(v.gramer.topics || []).length) { hata('Bu temanın soruları yüklenemedi. İnternet bağlantısını denetleyip yeniden deneyin.'); return; }
      oyunBaslat();
    });
  });
  function oyunBaslat() {
    var n = AY.kutu, adlar = [];
    for (var i = 0; i < AY.takimSay; i++) adlar.push((AY.adlar[i] || '').replace(/^\s+|\s+$/g, '') || String.fromCharCode(65 + i) + ' Takımı');
    O = { sorular: sorulariKur(VERILER[AY.tema], n), surpriz: surprizKur(n), acik: [], puan: [], adlar: adlar, sira: 0, kalan: n };
    for (i = 0; i < n; i++) O.acik.push(null);
    for (i = 0; i < adlar.length; i++) O.puan.push(0);
    $('kurulum').hidden = true; $('oyun').hidden = false; $('bitisP').hidden = true;
    var t = null; for (i = 0; i < TEMALAR.length; i++) if (TEMALAR[i].kod === AY.tema) t = TEMALAR[i];
    $('oyunBilgi').textContent = t ? (t.sinif + '. sınıf · ' + t.no + '. tema: ' + t.titleTr) : '';
    puanCiz(); kutuCiz();
  }
  function puanCiz() {
    var h = '';
    for (var i = 0; i < O.adlar.length; i++) {
      var sr = i === O.sira && O.kalan > 0;
      h += '<div class="takim t' + i + (sr ? ' sira' : '') + '">' + (sr ? '<span class="takim-sira tb' + i + '">Sıra sizde</span>' : '') +
        '<div class="takim-ad">' + kac(O.adlar[i]) + '</div><div class="takim-puan">' + O.puan[i] + '</div>' +
        '<button type="button" class="duz eksi" data-t="' + i + '" data-d="-' + PUAN + '" aria-label="' + kac(O.adlar[i]) + ' puanından ' + PUAN + ' düş">−</button>' +
        '<button type="button" class="duz arti" data-t="' + i + '" data-d="' + PUAN + '" aria-label="' + kac(O.adlar[i]) + ' puanına ' + PUAN + ' ekle">+</button></div>';
    }
    $('puanlar').innerHTML = h;
  }
  $('puanlar').addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('.duz') : null; if (!b) return;
    O.puan[+b.getAttribute('data-t')] += +b.getAttribute('data-d'); puanCiz();
  });
  function kutuCiz() {
    var n = O.sorular.length, h = '';
    for (var i = 0; i < n; i++) {
      var a = O.acik[i];
      if (a) h += '<button type="button" class="kutu acildi" disabled><span class="t' + a.t + '">' + a.isaret + '</span></button>';
      else h += '<button type="button" class="kutu" data-i="' + i + '">' + (i + 1) + '</button>';
    }
    var kk = $('kutular'); kk.innerHTML = h;
    kk.className = 'kutular' + (n <= 16 ? ' k4' : n === 20 ? ' k5' : '');
    boyutla();
  }
  // Kutular ekrana sığsın (sayfa kaymasın): satır sayısına göre yükseklik
  function boyutla() {
    var kk = $('kutular'); if (!O || $('oyun').hidden) return;
    var n = O.sorular.length, sut = n <= 16 ? 4 : n === 20 ? 5 : 6, sat = Math.ceil(n / sut);
    if (window.innerWidth <= 900) { sut = 4; sat = Math.ceil(n / 4); }
    var bos = window.innerHeight - kk.getBoundingClientRect().top - (window.pageYOffset || 0) - 96 - (sat - 1) * 14;
    var h = window.innerWidth <= 900 ? 74 : Math.max(64, Math.min(Math.floor(bos / sat), 190));
    var d = kk.children; for (var i = 0; i < d.length; i++) { d[i].style.height = h + 'px'; d[i].style.fontSize = Math.round(h * (d[i].className.indexOf('acildi') >= 0 ? .5 : .42)) + 'px'; }
  }
  window.addEventListener('resize', boyutla);
  $('kutular').addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('.kutu') : null; if (!b || b.disabled) return;
    soruAc(+b.getAttribute('data-i'));
  });

  var S = null;   // açık soru
  var TURAD = { tr: '🔤 İngilizcesi ne?', en: '💬 Türkçesi ne?', gr: '✍️ Boşluğu doldur' };
  function soruAc(i) {
    var s = O.sorular[i], sp = O.surpriz[i];
    S = { i: i, s: s, sp: sp, t: O.sira };
    $('soruTur').textContent = 'Kutu ' + (i + 1) + (sp === 'hediye' || sp === 'degis' ? '' : ' · ' + TURAD[s.tur]);
    $('soruSira').innerHTML = '<span class="t' + O.sira + '">Sıra: ' + kac(O.adlar[O.sira]) + '</span>';
    var spk = $('soruSurpriz'); spk.hidden = true;
    $('soruCevap').hidden = true; $('soruSec').innerHTML = '';
    var m = $('soruMetin'); m.className = 'soru-metin';
    if (sp === 'hediye') {
      m.innerHTML = '🎁 Hediye kutusu!<br>+' + PUAN + ' puan';
      dugmeler('<button type="button" class="d-tamam" data-is="hediye">Tamam</button>');
    } else if (sp === 'degis') {
      var on = -1, en = -1;
      for (var k = 0; k < O.puan.length; k++) if (k !== O.sira && O.puan[k] > en) { en = O.puan[k]; on = k; }
      if (on < 0 || en <= O.puan[O.sira]) { m.innerHTML = '🔄 Puan değiştirme kutusu!<br><span style="font-size:.6em">Zaten öndesiniz; bir şey değişmedi.</span>'; S.on = -1; }
      else { m.innerHTML = '🔄 Puan değiştirme kutusu!<br><span style="font-size:.6em">' + kac(O.adlar[O.sira]) + ' ile ' + kac(O.adlar[on]) + ' puanlarını değiştiriyor.</span>'; S.on = on; }
      dugmeler('<button type="button" class="d-tamam" data-is="degis">Tamam</button>');
    } else {
      if (sp === 'cift') { spk.textContent = '⭐ Çift puan: ' + (PUAN * 2); spk.hidden = false; }
      if (s.tur === 'gr') {
        m.innerHTML = kalin(s.q.q).replace(/_{2,}/g, '<span style="color:#a8722f">_____</span>');
        if (s.q.q.length > 34) m.className += ' uzun';
        var h = ''; for (k = 0; k < s.q.ops.length; k++) h += '<button type="button" class="sk" tabindex="-1"><b>' + 'ABCD'.charAt(k) + ')</b>' + kac(s.q.ops[k]) + '</button>';
        $('soruSec').innerHTML = h;
      } else if (s.tur === 'en') {
        m.innerHTML = kac(s.en) + '<button type="button" class="ses" data-ses="' + kac(s.en) + '" aria-label="Dinle">🔊</button>';
        if (s.en.length > 18) m.className += ' uzun';
        sesCal(s.en);
      } else {
        m.innerHTML = kac(s.tr);
        if (s.tr.length > 22) m.className += ' uzun';
      }
      dugmeler('<button type="button" class="d-goster" data-is="goster">👁 Cevabı göster</button>');
    }
    $('soruP').hidden = false;
  }
  function dugmeler(h) { $('soruDugmeler').innerHTML = h; }
  function cevapGoster() {
    var s = S.s, c = $('soruCevap');
    if (s.tur === 'gr') {
      var d = $('soruSec').children; if (d[s.q.a]) d[s.q.a].classList.add('dogru');
      if (s.q.why) { c.innerHTML = '<small style="margin:0">' + kalin(s.q.why) + '</small>'; c.hidden = false; }
    } else if (s.tur === 'en') {
      c.innerHTML = kac(s.tr); c.hidden = false;
    } else {
      c.innerHTML = kac(s.en) + '<button type="button" class="ses" data-ses="' + kac(s.en) + '" aria-label="Dinle">🔊</button>'; c.hidden = false;
      sesCal(s.en);
    }
    var p = S.sp === 'cift' ? PUAN * 2 : PUAN;
    dugmeler('<button type="button" class="d-dogru" data-is="dogru">✓ Doğru +' + p + '</button><button type="button" class="d-yanlis" data-is="yanlis">✗ Yanlış</button>');
  }
  function kapat(isaret, puan) {
    O.puan[S.t] += puan;
    O.acik[S.i] = { t: S.t, isaret: isaret };
    O.kalan--; O.sira = (O.sira + 1) % O.adlar.length;
    $('soruP').hidden = true; S = null;
    puanCiz(); kutuCiz();
    if (O.kalan <= 0) setTimeout(bitis, 400);
  }
  $('soruP').addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('button') : null; if (!b) return;
    var ses = b.getAttribute('data-ses'); if (ses) { sesCal(ses); return; }
    var is = b.getAttribute('data-is');
    if (is === 'goster') cevapGoster();
    else if (is === 'dogru') kapat('✓', S.sp === 'cift' ? PUAN * 2 : PUAN);
    else if (is === 'yanlis') kapat('✗', 0);
    else if (is === 'hediye') kapat('🎁', PUAN);
    else if (is === 'degis') {
      if (S.on >= 0) { var x = O.puan[S.t]; O.puan[S.t] = O.puan[S.on]; O.puan[S.on] = x; }
      kapat('🔄', 0);
    }
  });
  function bitis() {
    var sira = O.adlar.map(function (a, i) { return i; }).sort(function (a, b) { return O.puan[b] - O.puan[a]; });
    var en = O.puan[sira[0]], bir = sira.filter(function (i) { return O.puan[i] === en; });
    $('bitisBaslik').innerHTML = bir.length > 1 ? 'Berabere! 🤝' : '<span class="t' + bir[0] + '">' + kac(O.adlar[bir[0]]) + '</span> kazandı!';
    var h = '', md = ['🥇', '🥈', '🥉', '🎖'];
    for (var i = 0; i < sira.length; i++) h += '<div class="t' + sira[i] + '">' + md[i] + ' ' + kac(O.adlar[sira[i]]) + ': ' + O.puan[sira[i]] + '</div>';
    $('bitisListe').innerHTML = h;
    $('bitisP').hidden = false;
  }
  $('dTekrar').addEventListener('click', oyunBaslat);
  function ayaraDon() { $('bitisP').hidden = true; $('oyun').hidden = true; $('kurulum').hidden = false; takimCiz(); adim(3); }
  $('dAyar').addEventListener('click', ayaraDon);
  $('dYeni').addEventListener('click', function () {
    if (O && O.kalan > 0 && O.kalan < O.sorular.length && !confirm('Oyun bitmedi. Ayarlara dönülsün mü? Puanlar silinir.')) return;
    ayaraDon();
  });

  // ---------- Numara çek ----------
  var CEK = { alt: 1, ust: 30, havuz: null, gecmis: [], don: null };
  function cekSifirla() {
    var a = parseInt($('cekAlt').value, 10) || 1, u = parseInt($('cekUst').value, 10) || 30;
    if (u < a) { var x = a; a = u; u = x; }
    if (u - a > 998) u = a + 998;
    CEK.alt = a; CEK.ust = u; CEK.havuz = []; CEK.gecmis = [];
    for (var i = a; i <= u; i++) CEK.havuz.push(i);
    $('cekSayi').textContent = '?'; $('cekGecmis').innerHTML = '';
  }
  $('cekAlt').addEventListener('change', cekSifirla); $('cekUst').addEventListener('change', cekSifirla);
  $('dCekSifir').addEventListener('click', cekSifirla);
  $('dCekBas').addEventListener('click', function () {
    if (CEK.don) return;
    if (!CEK.havuz) cekSifirla();
    if (!CEK.havuz.length) { $('cekSayi').textContent = '✓'; $('cekGecmis').innerHTML = '<span>Bütün numaralar çekildi. “Baştan”a basın.</span>'; return; }
    var el = $('cekSayi'), adim = 0;
    el.classList.add('donuyor');
    CEK.don = setInterval(function () {
      el.textContent = CEK.alt + Math.floor(Math.random() * (CEK.ust - CEK.alt + 1));
      if (++adim >= 18) {
        clearInterval(CEK.don); CEK.don = null; el.classList.remove('donuyor');
        var s = CEK.havuz.splice(Math.floor(Math.random() * CEK.havuz.length), 1)[0];
        el.textContent = s; CEK.gecmis.push(s); zil(1);
        $('cekGecmis').innerHTML = CEK.gecmis.map(function (n) { return '<span>' + n + '</span>'; }).join('');
      }
    }, 65);
  });

  // ---------- Zamanlayıcı ----------
  var Z = { top: 60, kalan: 60, bitis: 0, ar: null };
  function mmss(s) { s = Math.max(0, Math.ceil(s)); var m = Math.floor(s / 60), r = s % 60; return m + ':' + (r < 10 ? '0' : '') + r; }
  function sureCiz() {
    var el = $('sureSayi'), k = Z.ar ? (Z.bitis - Date.now()) / 1000 : Z.kalan;
    el.textContent = mmss(k);
    el.classList.toggle('az', k <= 10 && k > 0);
    $('dSureBas').textContent = Z.ar ? '⏸ Durdur' : (Z.kalan > 0 && Z.kalan < Z.top ? '▶ Sürdür' : '▶ Başlat');
    var cip = $('sureCip');
    cip.hidden = !Z.ar && !(Z.kalan <= 0);
    cip.textContent = '⏱ ' + mmss(k); cip.classList.toggle('bitti', k <= 0);
    isaretle($('sureHazir'), function (b) { return +b.getAttribute('data-s') === Z.top; });
  }
  function sureDur() { if (Z.ar) { Z.kalan = Math.max(0, (Z.bitis - Date.now()) / 1000); clearInterval(Z.ar); Z.ar = null; } }
  function sureAyarla(s) { sureDur(); Z.top = s; Z.kalan = s; $('sureSayi').classList.remove('bitti'); sureCiz(); }
  secimBagla($('sureHazir'), function (b) { sureAyarla(+b.getAttribute('data-s')); });
  $('dSureBas').addEventListener('click', function () {
    if (Z.ar) { sureDur(); sureCiz(); return; }
    if (Z.kalan <= 0) Z.kalan = Z.top;
    $('sureSayi').classList.remove('bitti');
    Z.bitis = Date.now() + Z.kalan * 1000;
    Z.ar = setInterval(function () {
      if (Date.now() >= Z.bitis) { clearInterval(Z.ar); Z.ar = null; Z.kalan = 0; sureCiz(); $('sureSayi').classList.add('bitti'); zil(3); return; }
      sureCiz();
    }, 250);
    sureCiz();
  });
  function sureEkle(d) {
    if (Z.ar) { Z.bitis = Math.max(Date.now() + 1000, Z.bitis + d * 1000); }
    else { Z.kalan = Math.max(0, Z.kalan + d); if (Z.kalan > Z.top) Z.top = Z.kalan; if (Z.kalan === 0) Z.kalan = 30; }
    sureCiz();
  }
  $('dSureAz').addEventListener('click', function () { sureEkle(-30); });
  $('dSureCok').addEventListener('click', function () { sureEkle(30); });
  $('dSureSifir').addEventListener('click', function () { sureAyarla(Z.top); });
  $('sureCip').addEventListener('click', function () { $('sureP').hidden = false; });

  var SK = null;
  function zil(kez) {
    try {
      var C = window.AudioContext || window.webkitAudioContext; if (!C) return;
      SK = SK || new C();
      if (SK.resume) SK.resume();
      for (var i = 0; i < kez; i++) {
        var o = SK.createOscillator(), g = SK.createGain(), t = SK.currentTime + i * 0.45;
        o.type = 'sine'; o.frequency.value = kez > 1 ? 880 : 660;
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.35, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.38);
        o.connect(g); g.connect(SK.destination); o.start(t); o.stop(t + 0.4);
      }
    } catch (e) {}
  }

  // ---------- Pencereler, tam ekran ----------
  $('dCek').addEventListener('click', function () { $('cekP').hidden = false; });
  $('dSure').addEventListener('click', function () { sureCiz(); $('sureP').hidden = false; });
  document.addEventListener('click', function (e) {
    var k = e.target.getAttribute && e.target.getAttribute('data-kapat'); if (k) { $(k).hidden = true; return; }
    if ((e.target.id === 'cekP' || e.target.id === 'sureP')) e.target.hidden = true;   // dışına basınca kapanır (soru penceresi kapanmaz)
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' || e.keyCode === 27) { $('cekP').hidden = true; $('sureP').hidden = true; }
  });
  $('dTam').addEventListener('click', function () {
    var d = document, h = d.documentElement;
    if (d.fullscreenElement || d.webkitFullscreenElement) { (d.exitFullscreen || d.webkitExitFullscreen).call(d); return; }
    var f = h.requestFullscreen || h.webkitRequestFullscreen; if (f) f.call(h);
  });

  // Element.closest yoksa (çok eski tarayıcı) basit yedek
  if (!Element.prototype.closest) Element.prototype.closest = function (s) { var e = this; while (e && e.nodeType === 1) { if ((e.matches || e.msMatchesSelector || e.webkitMatchesSelector).call(e, s)) return e; e = e.parentNode; } return null; };

  kurulumCiz(); sureCiz();
  al(VERI + 'temalar.json', function (d) {
    TEMALAR = d.slice().sort(function (a, b) { return a.sinif - b.sinif || a.no - b.no; });
    temaCiz();
    if (tema(AY.tema)) { veriYukle(AY.tema); adim(3); } else { AY.tema = ''; adim(1); }
  }, function () { temaCiz(); });
})();
