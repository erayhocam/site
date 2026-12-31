/* E-Ray · Worksheets: kâğıttaki çalışma kâğıdını tahtada (ve sitede) dokunarak çözme.
   Veri: Kagitlar/<kod>/veri.js (üretici: _araclar/unite_kagidi.py <kod> --tahta; kâğıtla aynı kaynak).
   Dokunma: boşluk → kelime ya da kelime → boşluk; tahtada sürükleme de olur. Doğru / yanlış hemen belli olur, Check düğmesi yok.
   Eski tahta ve telefonlar için sade JS (var / function). Dil: window.KAGIT_AYAR = { dil:'tr', kok:'...', ev:'...', cevap:false } */
(function () {
  var A = window.KAGIT_AYAR || {}, TR = A.dil === 'tr', KOK = A.kok || 'Kagitlar/', HARF = 'abcdefghijklmnop';
  var L = TR ? { baslik: 'Çalışma Kâğıtları', sec: 'Sınıfını seç', goster: 'Cevapları Göster', gizle: 'Cevapları Gizle', yeni: 'Baştan Başla', kalem: 'Kalem', sil: 'Temizle', tam: 'Tam Ekran', kura: 'Kura', ev: 'Geri', sinif: '. Sınıf', oteki: 'Sonraki', onceki: 'Önceki', cevap: 'Cevabı Göster', harf: 'Harflere sırayla dokun', kelime: 'Boşluğa dokun, sonra kelimeyi seç', sayi: 'Kutuya dokun, sonra sayıyı seç', esle: 'Önce soldakine, sonra sağdaki eşine dokun', cumle: 'Boşluğa dokun, sonra cümleyi seç', kutu: 'Kelimeye dokun, sonra kutusunu seç', harfsec: 'Bir kelimeye dokun', bulmaca: 'Bir ipucuna dokun', sectir: 'Doğru cevaba dokun', bitti: 'Hepsi doğru!', etk: 'Etkinlik' }
    : { baslik: 'Worksheets', sec: 'Choose a grade', goster: 'Show Answers', gizle: 'Hide Answers', yeni: 'Start Again', kalem: 'Pen', sil: 'Clear', tam: 'Full Screen', kura: 'Random Student', ev: 'Home', sinif: 'Grade ', oteki: 'Next', onceki: 'Back', cevap: 'Show the answer', harf: 'Tap the letters in order', kelime: 'Tap a gap, then tap a word', sayi: 'Tap a box, then tap a number', esle: 'Tap one on the left, then its match', cumle: 'Tap a gap, then tap a sentence', kutu: 'Tap a word, then tap its box', harfsec: 'Tap a word to write it', bulmaca: 'Tap a clue', sectir: 'Tap the correct answer', bitti: 'All correct!', etk: 'Activity' };
  var RENK = { 5: ['#14806a', '#e4f4f0', '#0d5b4b'], 6: ['#2b67c9', '#e6eefb', '#1c4791'], 7: ['#7548bd', '#efe8fa', '#52308a'], 8: ['#c9522b', '#fcebe4', '#8f3517'] };
  var kok = document.getElementById('kagit'), LISTE = (window.KAGITLAR || []).slice().sort(function (a, b) { return a.sinif - b.sinif; });
  var K = null, t = 0, e = 0, S = {}, Y = [], aktif = -1, secili = null, goster = false, yazi = {}, kalem = false;
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var esit = function (a, b) { return String(a).toLowerCase() === String(b).toLowerCase(); };
  var genis = function () { return window.innerWidth >= 820; };
  var ikon = function (y) { return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + y + '"/></svg>'; };
  var IK = { ev: ikon('M3 11 12 4l9 7M6 9.5V20h12V9.5'), sol: ikon('M15 5l-7 7 7 7'), sag: ikon('M9 5l7 7-7 7'), goz: ikon('M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6'), yeni: ikon('M4 12a8 8 0 1 0 2.6-5.9M4 4v5h5'), kalem: ikon('M4 20l1-5L16 4l4 4L9 19z'), tam: ikon('M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5'), kura: ikon('M4 4h16v16H4zM8.5 8.5h.01M15.5 15.5h.01M12 12h.01M15.5 8.5h.01M8.5 15.5h.01') };
  function karistir(L, tohum) { L = L.slice(); var s = 7; for (var i = 0; i < tohum.length; i++) s = (s * 31 + tohum.charCodeAt(i)) % 99991; for (i = L.length - 1; i > 0; i--) { s = (s * 171 + 11213) % 53125; var j = s % (i + 1), x = L[i]; L[i] = L[j]; L[j] = x; } return L; }
  function oku() { try { S = JSON.parse(sessionStorage.getItem('kagit:' + K.kod)) || {}; } catch (x) { S = {}; } }
  function yaz() { try { sessionStorage.setItem('kagit:' + K.kod, JSON.stringify(S)); } catch (x) { } }
  var anah = function (a, b) { return (a == null ? t : a) + '.' + (b == null ? e : b); };
  function kayit() { var k = anah(); return S[k] || (S[k] = {}); }
  function etk() { return K.temalar[t].etkinlik[e]; }
  function govdeler(E) { var o = []; E.govde.forEach(function (b) { if (b.t === 'yan') { o.push(b.sol); o.push(b.sag); } else o.push(b); }); return o; }
  function toplam(E) {          // etkinlikteki cevap yeri sayısı
    var n = E.bos.length; govdeler(E).forEach(function (b) {
      if (b.t === 'resim') b.liste.forEach(function (x) { if (x[1].indexOf('[[') >= 0) n++; });
      if (b.t === 'dy' || b.t === 'sec' || b.t === 'kelime' || b.t === 'sira' || b.t === 'bulmaca' || b.t === 'sorular') n += b.liste.length;
      if (b.t === 'cumlelik') n += b.d.length; if (b.t === 'eslestir') n += b.sol.length;
      if (b.t === 'kutular') b.d.forEach(function (x) { n += x.length; });
    }); return n;
  }
  var dolu = function (a, b) { var k = S[anah(a, b)]; return k ? Object.keys(k).length : 0; };
  var bitmis = function (a, b) { return dolu(a, b) >= toplam(K.temalar[a].etkinlik[b]); };

  /* ---------- çizim ---------- */
  function yer(o) { o.i = Y.length; Y.push(o); return o.i; }
  function deger(y) { return goster ? y.cv : kayit()[y.i]; }
  function dugme(y, sinif) { var v = deger(y); return '<button type="button" class="y ' + sinif + (v != null ? ' tm' : '') + (aktif === y.i ? ' ak' : '') + '" data-y="' + y.i + '"' + (v == null ? ' aria-label="answer"' : '') + '>' + (v != null ? esc(v) : '') + '</button>'; }
  function metin(s, C) {
    return s.split(/(\{\}|\{#\}|\[\[.+?\]\])/).map(function (p) {
      if (p === '{}') { var d = C.bos.shift(); return dugme(Y[yer({ tip: 'k', d: d.d, cv: d.cv, grup: d.g })], 'bos'); }
      if (p === '{#}') { var x = C.cumle.shift(); return dugme(Y[yer({ tip: 'c', d: [x[0]], cv: x[1] })], 'cum'); }
      if (p.slice(0, 2) === '[[') return harfli(p.slice(2, -2));
      return esc(p);
    }).join('').replace(/(<button(?:(?!<\/button>)[\s\S])*<\/button>[.,?!]+)/g, '<span class="bitisik">$1</span>');   // boşluktan sonraki nokta tek başına alt satıra düşmesin
  }
  function harfli(w) {
    var bas = w[0] === 'I' ? 2 : 1, y = Y[yer({ tip: 'h', w: w, bas: bas, cv: w })], v = deger(y), n = v != null ? w.length : Math.max(bas, yazi[y.i] || 0), o = '';
    for (var i = 0; i < w.length; i++) o += '<i class="' + (i < bas ? 'ilk' : '') + '">' + (i < n ? esc(w[i]) : '') + '</i>';
    return '<button type="button" class="y harf' + (v != null ? ' tm' : '') + (aktif === y.i ? ' ak' : '') + '" data-y="' + y.i + '">' + o + '</button>';
  }
  function numara(i) { return '<b class="hf">' + HARF[i] + '</b>'; }
  function saat(z) {
    var p = z.split(':'), s = +p[0], d = +p[1], o = '', k; for (k = 1; k < 13; k++) o += '<text x="' + (50 + 34 * Math.sin(k * Math.PI / 6)).toFixed(1) + '" y="' + (54.3 - 34 * Math.cos(k * Math.PI / 6)).toFixed(1) + '">' + k + '</text>';
    var kol = function (a, r, w) { return '<line x1="50" y1="50" x2="' + (50 + r * Math.sin(a * Math.PI / 180)).toFixed(1) + '" y2="' + (50 - r * Math.cos(a * Math.PI / 180)).toFixed(1) + '" stroke-width="' + w + '"/>'; };
    return '<svg class="st" viewBox="0 0 100 100"><circle cx="50" cy="50" r="46"/>' + o + kol((s % 12) * 30 + d / 2, 20, 5) + kol(d * 6, 29, 3) + '<circle class="gb" cx="50" cy="50" r="3.4"/></svg>';
  }
  function blok(b, C) {
    var E = etk(), o = '';
    if (b.t === 'resim') return '<div class="rz s' + b.sutun + '">' + b.liste.map(function (x, i) { return '<figure><div>' + (x[0] ? '<img src="' + KOK + K.kod + '/' + x[0] + '" alt="" draggable="false">' : '') + numara(i) + '</div><figcaption>' + metin(x[1], C) + '</figcaption></figure>'; }).join('') + '</div>';
    if (b.t === 'cumle') return '<div class="iki">' + b.liste.map(function (s, i) { return '<p>' + numara(i) + '<span>' + metin(s, C) + '</span></p>'; }).join('') + '</div>';
    if (b.t === 'saat') return '<div class="saatler">' + b.liste.map(function (z, i) { return '<div>' + numara(i) + saat(z) + metin('{}', C) + '</div>'; }).join('') + '</div>';
    if (b.t === 'metin') return '<div class="mt ' + b.tur + '">' + (b.ad ? '<h3>' + esc(b.ad) + '</h3>' : '') + (b.tur === 'diyalog' ? b.yazi.split('\n').map(function (s) { var k = s.indexOf(':'); return '<p><b>' + esc(s.slice(0, k)) + '</b><span>' + metin(s.slice(k + 1).trim(), C) + '</span></p>'; }).join('') : '<p>' + metin(b.yazi, C) + '</p>') + '</div>';
    if (b.t === 'kartlar') return '<div class="kartlar">' + b.liste.map(function (x) { return '<div><h3>' + esc(x[0]) + '</h3><p>' + esc(x[1]) + '</p></div>'; }).join('') + '</div>';
    if (b.t === 'tablo') return '<div class="tb"><table><tr>' + b.bas.map(function (x) { return '<th>' + esc(x) + '</th>'; }).join('') + '</tr>' + b.sat.map(function (r) { return '<tr>' + r.map(function (x, i) { return i ? '<td>' + esc(x) + '</td>' : '<th>' + esc(x) + '</th>'; }).join('') + '</tr>'; }).join('') + '</table></div>';
    if (b.t === 'yan') return '<div class="yan" style="--or:' + b.oran + '"><div>' + blok(b.sol, C) + '</div><div>' + blok(b.sag, C) + '</div></div>';
    if (b.t === 'dy') return '<div class="iki dy">' + b.liste.map(function (s, i) { var y = Y[yer({ tip: 's', d: [b.d[i]], cv: b.d[i] })]; return '<p>' + numara(i) + '<span>' + esc(s) + '</span>' + b.sec.map(function (x) { return secenek(y, x, x); }).join('') + '</p>'; }).join('') + '</div>';
    if (b.t === 'sec') return '<div class="' + (b.iki ? 'iki' : 'tek') + ' sc">' + b.liste.map(function (x, i) { var y = Y[yer({ tip: 's', d: [x[1][x[3]]], cv: x[1][x[3]] })]; return '<p>' + numara(i) + '<span>' + esc(x[0]) + x[1].map(function (s) { return secenek(y, s, s); }).join('<u>/</u>') + esc(x[2]) + '</span></p>'; }).join('') + '</div>';
    if (b.t === 'kelime') return '<div class="kl">' + b.liste.map(function (x, i) { var y = Y[yer({ tip: 's', d: [x[1][x[2]]], cv: x[1][x[2]] })]; return '<div><b class="hf">' + (i + 1) + '</b><b class="kw">' + esc(x[0]) + '</b><span>' + x[1].map(function (s) { return secenek(y, s, s); }).join('') + '</span></div>'; }).join('') + '</div>';
    if (b.t === 'sira') return '<div class="mt not sr">' + (b.ad ? '<h3>' + esc(b.ad) + '</h3>' : '') + b.liste.map(function (s, i) { return '<p>' + dugme(Y[yer({ tip: 'n', d: [String(b.d[i])], cv: String(b.d[i]) })], 'kare') + '<span>' + esc(s) + '</span></p>'; }).join('') + '</div>';
    if (b.t === 'cumlelik') return '<div class="tek cl">' + b.liste.map(function (s, i) { return '<button type="button" class="tk cs' + (kullanildi(HARF[i], 'c') ? ' kl' : '') + sec('c', HARF[i]) + '" data-k="' + HARF[i] + '" data-g="c">' + numara(i) + '<span>' + esc(s) + '</span></button>'; }).join('') + '</div>';
    if (b.t === 'eslestir') {
      var no = 'e' + (C.es = (C.es || 0) + 1), ilk = Y.length;
      o = b.sol.map(function (s, i) { var h = HARF[b.d[i]], y = Y[yer({ tip: no, d: [h], cv: h })], v = deger(y); return '<button type="button" class="y es' + (v != null ? ' tm' : '') + (aktif === y.i ? ' ak' : '') + '" data-y="' + y.i + '"><b class="hf">' + (i + 1) + '</b><span>' + esc(s) + '</span><em>' + (v != null ? v : '') + '</em></button>'; }).join('');
      return '<div class="esl"><div>' + o + '</div><div>' + b.sag.map(function (s, i) { return '<button type="button" class="tk cs' + (kullanildi(HARF[i], no) ? ' kl' : '') + sec(no, HARF[i]) + '" data-k="' + HARF[i] + '" data-g="' + no + '">' + numara(i) + '<span>' + esc(s) + '</span></button>'; }).join('') + '</div></div>';
    }
    if (b.t === 'kutular') return '<div class="kts">' + b.ad.map(function (a, i) { var y = Y.length, o = ''; b.d[i].forEach(function (w, j) { var z = Y[yer({ tip: 'w', kutu: i, d: b.d[i], cv: w })], v = deger(z); if (v != null) o += '<span class="kd">' + esc(v) + '</span>'; }); return '<button type="button" class="y kt" data-y="' + y + '" data-kutu="' + i + '"><h3>' + esc(a) + '</h3><div>' + o + '</div></button>'; }).join('') + '</div>';
    if (b.t === 'sorular') return '<div class="tek so">' + b.liste.map(function (s, i) { var y = Y[yer({ tip: 'g', d: [], cv: b.d[i] })], v = deger(y); return '<div><p>' + numara(i) + '<span>' + esc(s) + '</span></p>' + (v != null ? '<p class="cvp">' + esc(b.d[i]) + '</p>' : '<button type="button" class="cg" data-ac="' + y.i + '">' + L.cevap + '</button>') + '</div>'; }).join('') + '</div>';
    if (b.t === 'bulmaca') return bulmaca(b, C);
    return '';
  }
  function secenek(y, s, d) { var v = deger(y); return '<button type="button" class="o' + (v != null ? (esit(v, d) ? ' tm' : ' yl') : '') + '" data-o="' + y.i + '" data-v="' + esc(d) + '">' + esc(s) + '</button>'; }
  function sec(g, k) { return secili && secili.g === g && secili.k === k ? ' se' : ''; }
  function kullanildi(k, g) { return Y_eski(g).indexOf(k) >= 0; }
  function Y_eski(g) { var o = [], v = kayit(); TIP.forEach(function (x, i) { if (x.tip === g) { var d = goster ? x.cv0 : (v[i] != null ? x.cv0 : null); if (d != null) o.push(d); } }); return o; }
  var TIP = [];          // yerlerin türü (çizimden önce bilinir: kullanılmış cümle / seçenek soluk çizilir)
  function bulmaca(b, C) {
    var ilk = Y.length, H = {}, no = {}, o = '', i, j;
    b.liste.forEach(function (x) { yer({ tip: 'b', w: x[0], r: x[1], c: x[2], dik: x[3], cv: x[0] }); no[x[1] + ',' + x[2]] = x[4]; });
    var acik = C.acik = {}; b.liste.forEach(function (x, k) {
      var y = Y[ilk + k], tam = deger(y) != null || b.ipucu.indexOf(x[0]) >= 0;
      for (var m = 0; m < x[0].length; m++) { var p = (x[1] + m * x[3]) + ',' + (x[2] + m * (1 - x[3])); H[p] = H[p] || { ch: x[0][m], y: [] }; H[p].y.push(y.i); if (deger(y) != null) acik[p] = 1; else if (b.ipucu.indexOf(x[0]) >= 0 && m === 0) acik[p] = 1; }
    });
    Object.keys(yazi).forEach(function (p) { if (p.indexOf(',') > 0) acik[p] = 1; });
    Object.keys(H).forEach(function (p) { var rc = p.split(','), h = H[p], a = h.y.indexOf(aktif) >= 0; o += '<button type="button" class="hc' + (acik[p] ? ' dl' : '') + (a ? ' ak' : '') + (h.y.some(function (i) { return deger(Y[i]) != null; }) ? ' tm' : '') + '" data-b="' + h.y.join(' ') + '" style="grid-row:' + (+rc[0] + 1) + ';grid-column:' + (+rc[1] + 1) + '">' + (no[p] ? '<sup>' + no[p] + '</sup>' : '') + (acik[p] ? h.ch : '') + '</button>'; });
    C.H = H; HUCRE = { H: H, acik: acik };
    var ip = function (d, ad) { return '<h3>' + ad + '</h3>' + b.liste.map(function (x, k) { if (x[3] !== d) return ''; var y = Y[ilk + k], v = deger(y), w = x[5].indexOf('{}') === 0 ? x[0].charAt(0) + x[0].slice(1).toLowerCase() : x[0].toLowerCase(); return '<button type="button" class="y ip' + (v != null ? ' tm' : '') + (aktif === y.i ? ' ak' : '') + '" data-y="' + y.i + '"><b class="hf">' + x[4] + '</b><span>' + esc(x[5]).replace('{}', v != null ? '<b class="cvb">' + w + '</b>' : '<s></s>') + ' <small>(' + x[0].length + ')</small></span></button>'; }).join(''); };
    return '<div class="bl"><div class="bg" style="--W:' + b.W + ';--H:' + b.H + '">' + o + '</div><div class="bi">' + ip(0, 'Across →') + ip(1, 'Down ↓') + '</div></div>';
  }
  var HUCRE = null;

  function tepsi() {          // alttaki dokunma şeridi: kelimeler, sayılar ya da harfler
    var E = etk(), y = Y[aktif], n = toplam(E), d = goster ? n : dolu(), o = '', tur = Y.length ? Y[0].tip : '', v = kayit();
    if (d >= n && !goster) return '<p class="ok">✓ ' + L.bitti + '</p>';
    if (y && (y.tip === 'h' || y.tip === 'b')) {
      var kalan = [], i; if (y.tip === 'h') kalan = y.w.slice(Math.max(y.bas, yazi[y.i] || 0)).split(''); else for (i = 0; i < y.w.length; i++) if (!HUCRE.acik[(y.r + i * y.dik) + ',' + (y.c + i * (1 - y.dik))]) kalan.push(y.w[i]);
      return '<span class="ipu">' + L.harf + '</span><div class="hr">' + karistir(kalan, y.w).map(function (c) { return '<button type="button" class="hd" data-h="' + esc(c) + '">' + esc(c) + '</button>'; }).join('') + '</div>';
    }
    var kelime = Y.some(function (x) { return x.tip === 'k'; }), kutu = Y.some(function (x) { return x.tip === 'w'; });
    if (kelime || kutu) {
      var kul = Y.filter(function (x) { return (x.tip === 'k' || x.tip === 'w') && deger(x) != null; }).map(function (x) { return String(deger(x)).toLowerCase(); });
      o = E.kutu.map(function (w) { var u = !E.tekrar && kul.indexOf(w.toLowerCase()) >= 0; return '<button type="button" class="tk' + (u ? ' kl' : '') + sec('k', w) + '" data-g="k" data-k="' + esc(w) + '">' + esc(w) + '</button>'; }).join('');
      return '<span class="ipu">' + (kutu ? L.kutu : L.kelime) + '</span><div class="kk">' + o + '</div>';
    }
    if (tur === 'n') { var S_ = Y.filter(function (x) { return x.tip === 'n'; }); return '<span class="ipu">' + L.sayi + '</span><div class="kk">' + S_.map(function (_, i) { var w = String(i + 1), u = S_.some(function (x) { return deger(x) === w; }); return '<button type="button" class="tk sy' + (u ? ' kl' : '') + sec('n', w) + '" data-g="n" data-k="' + w + '">' + w + '</button>'; }).join('') + '</div>'; }
    return '<span class="ipu">' + ({ h: L.harfsec, b: L.bulmaca, c: L.cumle, s: L.sectir }[tur] || (tur.charAt(0) === 'e' ? L.esle : '')) + '</span>';
  }

  function hazirla() {          // boşluk cevapları + diyalog cümleleri; TIP önceden hesaplanır
    var E = etk(), C = { bos: E.bos.map(function (d, i) { return { d: d, cv: d.length > 1 ? null : d[0], g: null }; }), cumle: [] }, i, j;
    for (i = 0; i < C.bos.length; i++) if (C.bos[i].cv == null) { var d = C.bos[i].d; for (j = 0; j < d.length; j++) { C.bos[i + j].cv = d[j]; C.bos[i + j].g = i; } i += d.length - 1; }
    govdeler(E).forEach(function (b) { if (b.t === 'cumlelik') b.d.forEach(function (k) { C.cumle.push([HARF[k], b.liste[k]]); }); });
    return C;
  }
  function ciz() {
    if (!K) return secim();
    var E = etk(), T = K.temalar, R = RENK[K.sinif], C;
    /* 1. geçiş yalnız yerlerin türünü çıkarır (kullanılmış cümleler soluk çizilsin), 2. geçiş gerçek çizim */
    TIP = []; Y = []; C = hazirla(); E.govde.forEach(function (b) { blok(b, C); }); TIP = Y.map(function (y) { return { tip: y.tip, cv0: y.d && y.d[0] }; });
    Y = []; C = hazirla();
    var ic = E.govde.map(function (b) { return blok(b, C); }).join(''), ikili = E.govde.length === 2 && E.govde[0].t === 'metin' && E.govde[1].t === 'dy';
    kok.style.setProperty('--r', R[0]); kok.style.setProperty('--ac', R[1]); kok.style.setProperty('--ko', R[2]);
    kok.innerHTML = '<header><button type="button" class="ar" data-a="ev" title="' + L.ev + '">' + IK.ev + '</button><b class="sn">' + (TR ? K.sinif + L.sinif : L.sinif + K.sinif) + '</b><nav>' +
      T.map(function (x, i) { var n = x.etkinlik.every(function (_, j) { return bitmis(i, j); }); return '<button type="button" data-t="' + i + '"' + (i === t ? ' class="on" aria-current="true"' : '') + '><b>' + esc(x.etiket) + (n ? ' ✓' : '') + '</b><small>' + esc(x.ad) + '</small></button>'; }).join('') + '</nav><div class="ar2">' +
      (window.HomeDraw ? arac('kura', L.kura) : '') + (A.cevap === false ? '' : arac('goz', goster ? L.gizle : L.goster, goster)) + arac('yeni', L.yeni) + (genis() ? arac('kalem', L.kalem, kalem) : '') + (document.documentElement.requestFullscreen && !TR ? arac('tam', L.tam) : '') + '</div></header>' +
      '<main><div class="yn"><b class="no">' + (e + 1) + '</b><h2>' + esc(E.yon) + '</h2><em>' + esc(E.kaz) + '</em></div><div class="gv' + (ikili ? ' ikili' : '') + '"><div class="gi">' + ic + '</div></div></main>' +
      '<div class="tp">' + tepsi() + '</div><footer><button type="button" class="ok2" data-a="onceki"' + (t + e === 0 ? ' disabled' : '') + '>' + IK.sol + '<span>' + L.onceki + '</span></button><div class="nm">' +
      T[t].etkinlik.map(function (_, j) { return '<button type="button" data-e="' + j + '" class="' + (j === e ? 'on' : '') + (bitmis(t, j) ? ' bt' : '') + '" aria-label="' + L.etk + ' ' + (j + 1) + '">' + (j + 1) + '</button>'; }).join('') + '</div><button type="button" class="ok2 il" data-a="oteki"' + (t === T.length - 1 && e === T[t].etkinlik.length - 1 ? ' disabled' : '') + '><span>' + L.oteki + '</span>' + IK.sag + '</button></footer>';
    sigdir(); if (kalem) tuval();
  }
  function arac(a, ad, on) { return '<button type="button" class="ar' + (on ? ' on' : '') + '" data-a="' + a + '" title="' + ad + '">' + IK[a] + '<span>' + ad + '</span></button>'; }
  function secim() {
    kok.innerHTML = '<div class="sm"><header>' + (A.ev !== '' ? '<button type="button" class="ar" data-a="ev" title="' + L.ev + '">' + IK.ev + '</button>' : '') + '<h1>' + L.baslik + '</h1></header><div class="sg">' + LISTE.map(function (k, i) { var R = RENK[k.sinif]; return '<button type="button" data-kagit="' + i + '" style="--r:' + R[0] + ';--ac:' + R[1] + ';--ko:' + R[2] + '"><b>' + k.sinif + '</b><span><strong>' + esc(k.ad) + '</strong>' + k.temalar.map(function (x) { return '<small>' + esc(x.etiket === 'Review' ? x.etiket : x.ad) + '</small>'; }).join('') + '</span></button>'; }).join('') + '</div></div>';
  }
  var sonF = {};
  function sigdir() {          // yazı boyu: etkinlik ekrana tam sığacak en büyük boy (tahtada kaydırma yok)
    var g = kok.querySelector('.gv'), i = kok.querySelector('.gi'); if (!g) return;
    if (!genis()) { i.style.fontSize = ''; return; }
    var a = 11, z = Math.min(46, window.innerWidth / 40), n = 9, bosluk = function () { var o = 0, u = 2.2, k = 6; while (k--) { var m = (o + u) / 2; i.style.setProperty('--ek', m + 'em'); if (i.scrollHeight <= g.clientHeight * .97 && i.scrollWidth <= g.clientWidth + 1) o = m; else u = m; } i.style.setProperty('--ek', o + 'em'); }; i.style.setProperty('--ek', '0em'); i.style.minHeight = '0';
    var sigar = function (f) { i.style.fontSize = f + 'px'; return i.scrollHeight <= g.clientHeight + 1 && i.scrollWidth <= g.clientWidth + 1 && [].every.call(i.querySelectorAll('.yan > div'), function (d) { return d.scrollWidth <= d.clientWidth + 2; }); };
    if (sigar(z)) return bosluk(); while (n--) { var m = (a + z) / 2; if (sigar(m)) a = m; else z = m; } i.style.fontSize = a + 'px'; bosluk(); kok.setAttribute('data-f', a.toFixed(1));
  }

  /* ---------- cevap ---------- */
  function bos(tip) { return Y.filter(function (y) { return y.tip === tip && kayit()[y.i] == null; }); }
  function salla(el) { if (!el) return; el.classList.remove('hy'); void el.offsetWidth; el.classList.add('hy'); setTimeout(function () { el.classList.remove('hy'); }, 520); }
  function dogru(y, v) {
    kayit()[y.i] = v; yaz(); secili = null; var S_ = Y.filter(function (x) { return x.tip === y.tip && x.i > y.i && kayit()[x.i] == null; })[0] || bos(y.tip)[0];
    if (aktif === y.i) aktif = S_ && y.tip !== 'b' ? S_.i : -1; ciz();
    var el = kok.querySelector('[data-y="' + y.i + '"],[data-o="' + y.i + '"].tm'); if (el) { el.classList.add('yn2'); }
  }
  function dene(y, k, el) {          // k: seçilen kelime / harf / sayı
    if (goster || !y || kayit()[y.i] != null) return;
    var kul = y.grup != null ? Y.filter(function (x) { return x.grup === y.grup && kayit()[x.i] != null; }).map(function (x) { return kayit()[x.i]; }) : [];
    var ok = y.d.some(function (d) { return esit(d, k); }) && kul.indexOf(k) < 0;
    if (!ok) { secili = null; aktif = y.i; [].forEach.call(kok.querySelectorAll('.se'), function (x) { x.classList.remove('se'); }); [].forEach.call(kok.querySelectorAll('.y.ak'), function (x) { x.classList.remove('ak'); }); var b = kok.querySelector('[data-y="' + y.i + '"]'); b.classList.add('ak'); salla(b); salla(el); return; }
    dogru(y, y.tip === 'c' ? y.cv : y.tip === 'k' && y.d.length === 1 ? y.d[0] : k);
  }
  function kutuya(i, w, el) { var ys = Y.filter(function (y) { return y.tip === 'w' && y.kutu === i; }), kb = kok.querySelector('[data-kutu="' + i + '"]'); if (goster) return; if (ys[0].d.indexOf(w) < 0) { secili = null; [].forEach.call(kok.querySelectorAll('.se'), function (x) { x.classList.remove('se'); }); salla(kb); salla(el); return; } var y = ys.filter(function (y) { return kayit()[y.i] == null; })[0]; if (y) dogru(y, w); }
  function harfe(c, el) {
    var y = Y[aktif]; if (!y || goster) return; var i, p;
    if (y.tip === 'h') { var n = Math.max(y.bas, yazi[y.i] || 0); if (!esit(y.w[n], c)) return salla(el || kok.querySelector('.y.ak')); yazi[y.i] = n + 1; if (n + 1 >= y.w.length) { delete yazi[y.i]; dogru(y, y.w); } else ciz(); return; }
    if (y.tip === 'b') { for (i = 0; i < y.w.length; i++) { p = (y.r + i * y.dik) + ',' + (y.c + i * (1 - y.dik)); if (!HUCRE.acik[p]) break; } if (!esit(y.w[i], c)) return salla(el || kok.querySelector('.y.ak')); yazi[p] = 1; HUCRE.acik[p] = 1; bulmacaBak(y); }
  }
  function bulmacaBak(son) {          // dolan bütün kelimeler (kesişen harflerle tamamlanan da) doğru sayılır
    var A_ = HUCRE.acik, v = kayit(); Y.forEach(function (y) { if (y.tip !== 'b' || v[y.i] != null) return; for (var i = 0; i < y.w.length; i++) if (!A_[(y.r + i * y.dik) + ',' + (y.c + i * (1 - y.dik))]) return; v[y.i] = y.w; }); yaz();
    if (v[son.i] != null) aktif = -1; ciz();
  }
  function jeton(b) {          // kelimeye / cümleye / sayıya dokunuldu
    if (goster || b.classList.contains('kl')) return; var g = b.getAttribute('data-g'), k = b.getAttribute('data-k'), y = Y[aktif];
    if (y && y.tip === g && kayit()[y.i] == null) return dene(y, k, b);
    secili = secili && secili.g === g && secili.k === k ? null : { g: g, k: k };
    [].forEach.call(kok.querySelectorAll('.tk'), function (x) { x.classList.toggle('se', !!secili && x.getAttribute('data-g') === g && x.getAttribute('data-k') === secili.k); });
  }
  function yereDokun(b) {
    var i = +b.getAttribute('data-y'), y = Y[i], kb = b.getAttribute('data-kutu'); if (goster) return;
    if (kb != null) { if (secili) kutuya(+kb, secili.k); return; }
    if (kayit()[i] != null) return;
    if (secili && secili.g === y.tip) return dene(y, secili.k);
    aktif = aktif === i ? -1 : i; secili = null; ciz();
  }
  function git(a, b) { t = a; e = b; aktif = -1; secili = null; goster = false; yazi = {}; adres(); ciz(); if (!genis()) window.scrollTo(0, 0); }
  function adres() { try { history.replaceState(null, '', '?k=' + K.kod + '&u=' + (t + 1) + '&e=' + (e + 1)); } catch (x) { } }
  function ac(k, a, b) { K = k; oku(); git(Math.min(Math.max(a || 0, 0), K.temalar.length - 1), 0); if (b && b < K.temalar[t].etkinlik.length) git(t, b); }
  var IS = {
    ev: function () { if (K && LISTE.length > 1) { K = null; history.replaceState(null, '', location.pathname); ciz(); } else location.href = A.ev || 'index.html'; },
    onceki: function () { if (e) git(t, e - 1); else if (t) git(t - 1, K.temalar[t - 1].etkinlik.length - 1); },
    oteki: function () { if (e < K.temalar[t].etkinlik.length - 1) git(t, e + 1); else if (t < K.temalar.length - 1) git(t + 1, 0); },
    goz: function () { goster = !goster; aktif = -1; secili = null; ciz(); },
    yeni: function () { delete S[anah()]; yaz(); yazi = {}; aktif = -1; secili = null; goster = false; ciz(); },
    kalem: function () { kalem = !kalem; ciz(); },
    tam: function () { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); },
    kura: function () { window.HomeDraw.open(); }
  };
  var surukle = null, yut = 0;
  kok.addEventListener('click', function (ev) {
    if (Date.now() - yut < 350) return; var b = ev.target.closest('button'); if (!b || b.disabled) return; var g = function (a) { return b.getAttribute(a); };
    if (g('data-kagit') != null) return ac(LISTE[+g('data-kagit')]);
    if (g('data-a')) return IS[g('data-a')]();
    if (g('data-t') != null) return git(+g('data-t'), 0);
    if (g('data-e') != null) return git(t, +g('data-e'));
    if (g('data-h')) return harfe(g('data-h'), b);
    if (g('data-k')) return jeton(b);
    if (g('data-ac')) { kayit()[+g('data-ac')] = 1; yaz(); return ciz(); }
    if (g('data-o') != null) { var y = Y[+g('data-o')]; if (goster || kayit()[y.i] != null) return; if (esit(y.d[0], g('data-v'))) dogru(y, y.d[0]); else salla(b); return; }
    if (g('data-b')) { if (goster) return; var L_ = g('data-b').split(' ').map(Number).filter(function (i) { return kayit()[i] == null; }); if (!L_.length) return; aktif = L_[(L_.indexOf(aktif) + 1) % L_.length]; return ciz(); }
    if (g('data-y') != null) return yereDokun(b);
  });
  /* sürükleme (tahta): kelime boşluğun üstüne bırakılır */
  kok.addEventListener('pointerdown', function (ev) { var b = ev.target.closest('.tk'); if (!b || !genis() || b.classList.contains('kl') || goster) return; surukle = { b: b, x: ev.clientX, y: ev.clientY, id: ev.pointerId, h: null }; });
  window.addEventListener('pointermove', function (ev) {
    var s = surukle; if (!s || s.id !== ev.pointerId) return; if (!s.h) { if (Math.abs(ev.clientX - s.x) + Math.abs(ev.clientY - s.y) < 14) return; s.h = s.b.cloneNode(true); s.h.className += ' hv'; s.h.style.width = s.b.offsetWidth + 'px'; s.h.style.fontSize = getComputedStyle(s.b).fontSize; kok.appendChild(s.h); s.b.classList.add('td'); }
    s.h.style.left = ev.clientX + 'px'; s.h.style.top = ev.clientY + 'px'; ev.preventDefault();
  });
  function birak(ev) {
    var s = surukle; surukle = null; if (!s || !s.h) return; s.h.parentNode && s.h.parentNode.removeChild(s.h); s.b.classList.remove('td'); yut = Date.now(); if (ev.type === 'pointercancel') return;
    var el = document.elementFromPoint(ev.clientX, ev.clientY), y = el && el.closest && el.closest('[data-y]'); if (!y) return; var kb = y.getAttribute('data-kutu'), k = s.b.getAttribute('data-k');
    if (kb != null) return kutuya(+kb, k, s.b); var yy = Y[+y.getAttribute('data-y')]; if (yy.tip === s.b.getAttribute('data-g')) { dene(yy, k, s.b); if (kayit()[yy.i] == null) aktif = -1; }
  }
  window.addEventListener('pointerup', birak); window.addEventListener('pointercancel', birak);
  window.addEventListener('keydown', function (ev) { if (!K) return; if (/^[a-z]$/i.test(ev.key) && aktif >= 0 && !ev.ctrlKey) return harfe(ev.key); if (aktif < 0 && ev.target === document.body) { if (ev.key === 'ArrowRight') IS.oteki(); if (ev.key === 'ArrowLeft') IS.onceki(); } });
  var zm, eskiEn = window.innerWidth; window.addEventListener('resize', function () { clearTimeout(zm); zm = setTimeout(function () { if (!K || (!genis() && window.innerWidth === eskiEn)) return; eskiEn = window.innerWidth; ciz(); }, 120); });   // telefonda adres çubuğu gizlenince yeniden çizilmez
  /* kalem: etkinliğin üstüne çizim; etkinlik değişince silinir */
  function tuval() {
    var m = kok.querySelector('main'), c = document.createElement('canvas'), a = document.createElement('div'), x, son = null, renk = '#e02424'; c.className = 'kt2'; c.width = m.clientWidth; c.height = m.clientHeight; m.appendChild(c); x = c.getContext('2d'); x.lineCap = x.lineJoin = 'round'; x.lineWidth = 5;
    a.className = 'kr'; a.innerHTML = ['#e02424', '#1d4ed8', '#111827'].map(function (r, i) { return '<button type="button" data-r="' + r + '" class="' + (i ? '' : 'on') + '" style="background:' + r + '" aria-label="' + (i + 1) + '"></button>'; }).join('') + '<button type="button" data-r="" class="tz">' + L.sil + '</button>'; m.appendChild(a);
    a.onclick = function (ev) { ev.stopPropagation(); var r = ev.target.getAttribute('data-r'); if (r === '') x.clearRect(0, 0, c.width, c.height); else if (r) { renk = r; [].forEach.call(a.children, function (b) { b.classList.toggle('on', b === ev.target); }); } };
    var n = function (ev) { var r = c.getBoundingClientRect(); return [ev.clientX - r.left, ev.clientY - r.top]; };
    c.onpointerdown = function (ev) { son = n(ev); c.setPointerCapture(ev.pointerId); }; c.onpointermove = function (ev) { if (!son) return; var p = n(ev); x.strokeStyle = renk; x.beginPath(); x.moveTo(son[0], son[1]); x.lineTo(p[0], p[1]); x.stroke(); son = p; }; c.onpointerup = c.onpointercancel = function () { son = null; };
  }
  var q = {}; location.search.slice(1).split('&').forEach(function (s) { var p = s.split('='); q[p[0]] = p[1]; });
  var ilk = LISTE.filter(function (k) { return k.kod === q.k; })[0]; if (ilk) ac(ilk, (+q.u || 1) - 1, (+q.e || 1) - 1); else ciz();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (K) sigdir(); });
  window.Kagit = { sigdir: sigdir, durum: function () { return { Y: Y, t: t, e: e, K: K, kayit: kayit(), toplam: toplam(etk()), dolu: dolu() }; } };
})();
