/* 🚀 Denemeye göre kişiye özel görev (31.12.2026). Sitede: /gorev/, içerik + deneme cevapları + ilerleme veritabanından (araclar/gorev_sema.sql).
   window.GOREV varsa yerel örnek kipi: giriş ve öğrenciler uydurma (Erayhocam/deneme-gorev/index.html). Kaynak orası; buraya kopyalanır. */
(function () {
'use strict';
var G = window.GOREV, SUNUCULU = !G, EH = window.EHOturum, ekran = document.getElementById('ekran');
var SAKIN = matchMedia('(prefers-reduced-motion:reduce)').matches;
var ORNEK = !SUNUCULU && (window.GOREV_ORNEK || {})[G.sinif] || [];
function notu(o) { return !o.y ? 'Denemeye girmedi' : 'Denemede ' + G.soru_sayisi + ' soruda ' + (G.soru_sayisi - Object.keys(o.y).length) + ' doğru'; }

function e(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
function z(s) { return e(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/-{4}/g, '<span class="bos" role="img" aria-label="boşluk"></span>'); }
function kr(L) { L = L.slice(); for (var i = L.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = L[i]; L[i] = L[j]; L[j] = t; } return L; }
function rsm(o) { return '<img class="px" src="sahne/' + o.r + (SAKIN ? '-dur' : '') + '.webp" alt="' + e(o.alt || '') + '" width="504" height="312">'; }
function yolcuR(ne) { return 'sahne/' + S.arkadas + '-' + ne + '.webp'; }
var EK = { 1: 'ini', 2: 'sini', 3: 'ünü', 4: 'ünü', 5: 'ini', 6: 'sını', 7: 'sini', 8: 'ini', 9: 'unu', 10: 'unu' };

/* ---- plan: hangi durak, ne kadar ayrıntılı ---- */
function planla(y) {
  var L = G.duraklar.map(function (d, i) {
    var q = Object.keys(d.soru), eks = y ? q.filter(function (k) { return k in y; }) : [];
    return { i: i, d: d, eks: eks, tur: eks.length ? 'guc' : 'tek' };
  });
  return L.filter(function (p) { return p.tur === 'guc'; }).concat(L.filter(function (p) { return p.tur === 'tek'; }));
}
function adimlar(p, y) {
  var d = p.d;
  if (p.tur === 'guc') return [{ t: 'anlat' }].concat(d.etkinlik, [Object.assign({ son: 1 }, d.test)]);
  return [{ t: 'anlat' }, d.etkinlik[d.hizli], Object.assign({ son: 1 }, y ? d.usta : d.test)];
}
window.GOREV_PLAN = { planla: planla, adimlar: adimlar };

/* ---- kayıt ---- */
var S = null, P = null, O = null;
function anahtar(id) { return 'eh-gorev-' + G.kod + '-' + id; }
function oku(id) { if (SUNUCULU && EH.gozlemde()) return {}; try { return JSON.parse(localStorage.getItem(anahtar(id))) || {}; } catch (_) { return {}; } }
function yaz() { if (SUNUCULU && EH.gozlemde()) return; try { localStorage.setItem(anahtar(O.id), JSON.stringify(S)); } catch (_) {} }
function koy(h) { [].forEach.call(document.querySelectorAll('.konf'), function (k) { k.remove(); }); ekran.innerHTML = h; window.scrollTo(0, 0); }
function $(s) { return ekran.querySelector(s); }
function $$(s) { return [].slice.call(ekran.querySelectorAll(s)); }

/* ---- sunucu ---- */
var KIM = '';   // sayfa açılırken girişli olan: öğrenci ya da görünüm değişirse sayfa yeniden kurulur
function kim() { var o = EH.oku(); return o ? o.token + '|' + EH.gorunumu() : ''; }
function bilgi(simge, bas, yazi, dugme) {
  koy('<div class="kart bit"><div class="yld" aria-hidden="true">' + simge + '</div><h1>' + bas + '</h1><p>' + yazi + '</p><div class="alt" style="justify-content:center">' + dugme + '</div></div>');
}
var EV = '<a class="dg beyaz" href="/">🏠 Ana Sayfa</a>';
function cagir(ek) { var o = EH.oku(); return EH.rpc('gorev_kaydet', Object.assign({ p_token: o && o.token, p_kod: G.kod, p_arkadas: S.arkadas }, ek)); }
function gonder(id) {   // durak sonucu; gitmezse "bekle" işareti kalır, sonraki açılışta yeniden gönderilir
  var b = S.bitti[id]; b.bekle = 1; yaz();
  return cagir({ p_durak: id, p_yildiz: b.y, p_ilk: b.ilk, p_hata: b.hata }).then(function (r) { return b.son && !b.ilk ? cagir({ p_durak: id, p_yildiz: b.y, p_ilk: true, p_hata: b.hata }) : r; })
    .then(function (r) { if (r && !r.hata) { delete b.bekle; yaz(); } }).catch(function () {});
}
function sunucudan() {
  var o = EH.oku(); KIM = kim();
  if (!o) return bilgi('🔑', 'Önce Giriş Yap', 'Bu çalışma her öğrenciye özel. Okul numaran ve PIN’inle girince seninki açılır.', '<a class="dg turuncu" href="/">🔑 Giriş Yap</a>');
  if (EH.gorunumu() === 'veli') { bilgi('🎒', 'Bu Çalışma Öğrenci İçin', 'Son denemeye göre ' + e(EH.ilgi(o.ad || 'Öğrenci')) + ' kendisine özel hazırlandı. Çocuğunuz öğrenci görünümünde açıp çözebilir.', '<button class="dg turuncu" id="ogr">🎒 Öğrenci Görünümüne Geç</button>' + EV); $('#ogr').onclick = function () { EH.gorunum('ogrenci'); }; return; }
  koy('<p class="yuk">Görevin hazırlanıyor…</p>');
  var benim = KIM;
  EH.rpc('gorev_getir', { p_token: o.token }).then(function (d) {
    if (benim !== kim()) return;
    if (d === null) { EH.cikis(false); return; }
    if (d.hata) return bilgi('🌟', 'Şu An Yeni Görevin Yok', 'Yeni bir görev hazırlandığında ana sayfanda göreceksin.', EV);
    G = d.veri; O = { id: d.no, ad: String(o.ad || '').split(' ')[0] || 'Öğrencim', y: d.y || null };
    var c = oku(O.id), b = Object.assign({}, d.duraklar || {});
    Object.keys(c.bitti || {}).forEach(function (id) { if (c.bitti[id].bekle || !b[id]) b[id] = c.bitti[id]; });
    S = { arkadas: d.arkadas || c.arkadas || 'kiz', basladi: d.basladi || c.basladi ? 1 : 0, bitti: b }; P = planla(O.y); yaz();
    P.reduce(function (s, p) { var x = c.bitti && c.bitti[p.d.id]; return x && (x.bekle || !(d.duraklar || {})[p.d.id]) ? s.then(function () { return gonder(p.d.id); }) : s; }, Promise.resolve());
    S.basladi ? harita() : karsila();
  }).catch(function () { if (benim === kim()) { bilgi('📶', 'Görev Yüklenemedi', 'İnternet bağlantını kontrol et, sonra yeniden dene.', '<button class="dg turuncu" id="yd">🔄 Yeniden Dene</button>' + EV); $('#yd').onclick = sunucudan; } });
}
function cik() { if (SUNUCULU) location.href = '/'; else giris(); }

/* ---- örnek giriş ---- */
function giris() {
  koy('<div class="not"><b>Örnek:</b> Aşağıdaki öğrenciler uydurma. Gerçekte öğrenci kendi hesabıyla girer ve doğrudan görevine gelir.</div>' +
    '<div class="kart"><h1 style="color:var(--eh-lacivert);font-size:26px;line-height:1.2">Hangi Öğrenci Giriş Yapsın?</h1><div class="snf">' + [5, 6, 7, 8].map(function (s) { return '<a class="dg ' + (s === G.sinif ? 'turuncu' : 'beyaz') + '" href="?s=' + s + '">' + s + '. Sınıf</a>'; }).join('') + '</div><div class="prof">' +
    ORNEK.map(function (o, i) { var k = oku(o.id), n = Object.keys(k.bitti || {}).length; return '<button data-i="' + i + '"><b>' + o.ad + '</b><span>' + notu(o) + '</span>' + (k.basladi ? '<span class="du">' + n + ' / ' + G.duraklar.length + ' durak bitti</span>' : '') + '</button>'; }).join('') +
    '</div><div class="alt"><button class="dg beyaz" id="sil">🔄 Örneği Baştan Başlat</button></div></div>');
  $$('.prof button').forEach(function (b) { b.onclick = function () { gir(ORNEK[+b.dataset.i]); }; });
  $('#sil').onclick = function () { ORNEK.forEach(function (o) { try { localStorage.removeItem(anahtar(o.id)); } catch (_) {} }); giris(); };
}
function gir(o) { O = o; S = Object.assign({ arkadas: 'kiz', bitti: {}, basladi: 0 }, oku(o.id)); P = planla(o.y); S.basladi ? harita() : karsila(); }

/* ---- karşılama ---- */
function karsila() {
  var N = G.soru_sayisi, y = O.y, e_ = y ? Object.keys(y).length : 0, n = N - e_, eks = P.filter(function (p) { return p.tur === 'guc'; }), tam = P.filter(function (p) { return p.tur === 'tek'; });
  var m;
  if (!y) m = '<p>Son denemede yoktun, hiç sorun değil. Denemede çıkan konuları senin için kısa bir yolculuğa çevirdim. Bitirdiğinde denemeye giren arkadaşlarınla aynı konuları çalışmış olacaksın.</p>';
  else if (!e_) m = '<p>Son denemedeki ' + N + ' İngilizce sorusunun hepsini doğru yaptın. Tebrik ederim!</p><p>Bu yolculuk, bildiklerin aklında kalsın ve bir adım ileri gidesin diye hazırlandı. Sorular senin için biraz daha zor.</p>';
  else {
    m = n >= 7 ? '<p>Son denemede ' + N + ' İngilizce sorusundan ' + n + '’' + EK[n] + ' doğru yaptın. Eline sağlık!</p>'
      : n >= 1 ? '<p>Son denemede ' + N + ' İngilizce sorusundan ' + n + '’' + EK[n] + ' doğru yaptın. Onlar artık senin!</p>'
      : '<p>Son deneme bize çok işe yarayan bir şey gösterdi: nereden başlayacağımızı.</p>';
    m += '<p>Eksik kalanlar için endişelenme. Her yanlış, sana neyi öğreneceğini gösteren bir ipucu. Bu çalışma, denemede verdiğin cevaplara göre sana özel hazırlandı.</p>';
  }
  var dk = P.reduce(function (t, p) { return t + (p.tur === 'guc' ? 4 : 2); }, 0);
  function L(A, bas, c) { return A.length ? '<div class="liste"><h2>' + bas + '</h2><div class="ku ' + c + '">' + A.map(function (p) { var q = (p.eks.length ? p.eks : Object.keys(p.d.soru)).map(function (k) { return p.d.soru[k].ad; }).join(', '); return '<div><i>' + p.d.simge + '</i><p><b>' + p.d.ad + '</b><span>' + q.charAt(0).toLocaleUpperCase('tr') + q.slice(1) + '</span></p></div>'; }).join('') + '</div></div>' : ''; }
  koy('<div class="kars"><img class="px cocuk" id="ck" alt="" src="' + yolcuR('dur') + '"><div class="balon"><h1>Merhaba ' + e(O.ad) + '!</h1>' + m + '<p class="imza">Eray Öğretmenin</p></div></div>' +
    '<div class="ist"><i>📌</i><span>Öğretmenin bu ' + P.length + ' durağı tamamlamanı istiyor.</span></div>' +
    '<div class="kart" style="margin-top:20px">' +
    (y ? L(eks, 'Son Denemede Eksik Kalanlar', '') + L(tam, eks.length ? 'Doğru Yaptıkların: Kısa Bir Tekrar' : 'Ustalık Turu', 'iyi') : L(tam, 'Denemede Çıkan Konular', '')) +
    '<div class="sec-k"><b style="color:var(--eh-lacivert)">Yol arkadaşını seç:</b><button data-a="kiz" aria-label="Kız karakter"><img class="px" alt="" src="sahne/kiz-dur.webp"></button><button data-a="oglan" aria-label="Erkek karakter"><img class="px" alt="" src="sahne/oglan-dur.webp"></button></div>' +
    '<div class="alt"><button class="dg turuncu" id="bas">🚀 Yolculuğa Başla</button><small>Yaklaşık ' + dk + ' dakika. İstediğin yerde bırak, kaldığın yerden devam et.</small></div></div>');
  function sec() { $$('.sec-k button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.a === S.arkadas); }); $('#ck').src = yolcuR('dur'); }
  $$('.sec-k button').forEach(function (b) { b.onclick = function () { S.arkadas = b.dataset.a; sec(); }; }); sec();
  $('#bas').onclick = function () { S.basladi = 1; yaz(); if (SUNUCULU) cagir().catch(function () {}); harita(); };
}

/* ---- harita ---- */
function yildiz(n) { return '⭐'.repeat(n); }
function harita(gelis) {
  var bit = P.filter(function (p) { return S.bitti[p.d.id]; }).length, son = bit === P.length, sira = son ? P.length - 1 : P.findIndex(function (p) { return !S.bitti[p.d.id]; });
  koy('<div class="hbas"><div><h1>' + e(O.ad) + (son ? ', Bütün Durakları Bitirdin!' : ', Sıradaki Durak Seni Bekliyor') + '</h1><p>' + bit + ' / ' + P.length + ' durak bitti' + (gelis && bit % 3 === 0 && !son ? ' · Bugünlük bu kadarı yeter, istersen devam et!' : '') + '</p></div><button class="dg beyaz" id="cik">⏸️ Sonra Devam Et</button></div><div class="harita" id="hr"></div><div class="alt"><button class="dg turuncu" id="git">' + (son ? '🏁 Sonucunu Gör' : '▶️ ' + (sira + 1) + '. Durağa Git') + '</button></div>');
  var H = $('#hr'), W = H.clientWidth, dar = W < 560, A = [], h;
  if (dar) { h = P.length * 122 + 40; P.forEach(function (_, i) { A.push([W * [.26, .7][i % 2], 90 + i * 122]); }); }
  else { h = Math.ceil(P.length / 3) * 176 + 34; P.forEach(function (_, i) { var r = Math.floor(i / 3), c = i % 3; if (r % 2) c = 2 - c; A.push([W * (.2 + .3 * c), 122 + r * 176]); }); }
  H.style.height = h + 'px';
  var yol = 'M' + A.map(function (a) { return a[0] + ' ' + (a[1] - 12); }).join('L');
  H.innerHTML = '<svg aria-hidden="true"><path d="' + yol + '" fill="none" stroke="#e8cf9a" stroke-width="30" stroke-linejoin="round" stroke-linecap="round"/><path d="' + yol + '" fill="none" stroke="#fff" stroke-width="4" stroke-dasharray="3 15" stroke-linecap="round"/></svg>' +
    P.map(function (p, i) { var b = S.bitti[p.d.id], c = b ? 'bitti' : i === sira ? 'simdi' : 'kapali'; return '<button class="dur ' + c + '" data-i="' + i + '" style="left:' + A[i][0] + 'px;top:' + A[i][1] + 'px"' + (c === 'kapali' ? ' disabled' : '') + '><i>' + (c === 'kapali' ? '🔒' : p.d.simge) + '</i><span>' + (i + 1) + '. ' + p.d.ad + '</span><em>' + (b ? yildiz(b.y) : '') + '</em></button>'; }).join('') +
    '<div class="yolcu"><img class="px" alt="" src="' + yolcuR('dur') + '" style="width:62px"></div>';
  var Y = $('.yolcu'), im = Y.firstChild;
  function yer(i) { Y.style.left = (A[i][0] + (dar ? (i % 2 ? -62 : 62) : 58)) + 'px'; Y.style.top = (A[i][1] + 14) + 'px'; }
  if (gelis && sira > 0 && !son && !SAKIN) {
    Y.style.transition = 'none'; yer(sira - 1); void Y.offsetWidth; Y.style.transition = '';
    im.src = yolcuR('yuru'); Y.classList.toggle('sol', A[sira][0] < A[sira - 1][0]); yer(sira);
    setTimeout(function () { im.src = yolcuR('dur'); Y.classList.remove('sol'); }, 1500);
  } else yer(sira);
  $$('.dur').forEach(function (b) { b.onclick = function () { durak(+b.dataset.i); }; });
  $('#cik').onclick = cik; $('#git').onclick = function () { son ? sonuc() : durak(sira); };
}

/* ---- durak ---- */
function malzeme(m, tablo) {
  if (tablo) m = { tablo: tablo }; if (!m) return '';
  if (Array.isArray(m)) m = { metin: [m.join(' ')] };
  if (m.metin) return '<div class="mlz" lang="en">' + m.metin.map(function (s) { return '<p>' + z(s) + '</p>'; }).join('') + '</div>';
  if (m.siir) return '<div class="mlz siir" lang="en">' + m.siir.map(function (s) { return '<p>' + z(s) + '</p>'; }).join('') + '</div>';
  if (m.konus) return '<div class="mlz kon" lang="en">' + m.konus.map(function (k) { return '<div><b>' + e(k[0]) + ':</b><span>' + z(k[1]) + '</span></div>'; }).join('') + '</div>';
  if (m.tablo) return '<div class="mlz" lang="en"><table>' + m.tablo.map(function (r, i) { var t = i ? 'td' : 'th'; return '<tr>' + r.map(function (c) { return '<' + t + '>' + e(c) + '</' + t + '>'; }).join('') + '</tr>'; }).join('') + '</table></div>';
  if (m.kart) return '<div class="dort">' + m.kart.map(function (k) { return '<figure>' + rsm(k[1]) + '<b>' + k[0] + '</b><figcaption lang="en">' + e(k[2]) + '</figcaption></figure>'; }).join('') + '</div>';
  return '';
}
function durak(pi) {
  var p = P[pi], L = adimlar(p, O.y), i = 0, hata = 0, ilk = true;
  function adim() {
    var a = L[i];
    koy('<div class="ust"><button class="dg beyaz" id="hr">🗺️ Harita</button><div class="cubuk" role="progressbar" aria-valuemin="0" aria-valuemax="' + L.length + '" aria-valuenow="' + i + '"><b style="width:' + (100 * i / L.length) + '%"></b></div></div>' +
      '<div class="dbas"><span>' + p.d.simge + ' ' + p.d.ad + '</span>' + (p.tur === 'guc' ? '<small>Güçlendir</small>' : '<small class="t">' + (O.y ? 'Pekiştir' : 'Çalış') + '</small>') + '</div><div class="gov"><div id="ic"></div><div id="gr" role="status"></div><div class="ileri" id="il"></div></div>');
    $('#hr').onclick = function () { harita(); };
    TUR[a.t](a, $('#ic'));
  }
  function geri(iyi, s) { $('#gr').innerHTML = '<div class="geri ' + (iyi ? 'd' : 'y') + '"><i>' + (iyi ? '✅' : '💡') + '</i><span>' + z(s) + '</span></div>'; }
  function ileri(yazi) { $('#il').innerHTML = '<button class="dg">' + (yazi || (i === L.length - 1 ? 'Durağı Bitir 🏁' : 'Devam Et ➜')) + '</button>'; var b = $('#il button'); b.onclick = function () { i++; i < L.length ? adim() : bitir(); }; b.scrollIntoView({ block: 'nearest', behavior: SAKIN ? 'auto' : 'smooth' }); }
  function yanlis(a) { if (a.son) ilk = false; else hata++; }
  function bas(a) { return '<p class="yon">' + e(a.yon) + '</p>'; }
  var TUR = {
    anlat: function (_, k) {
      var h = '', d = p.d, y = O.y;
      if (p.tur === 'guc') h = '<div class="kisi"><b class="h">Son Denemede Ne Oldu?</b>' + p.eks.map(function (q) {
        var c = y[q], s = d.soru[q]; return '<p>' + e(s.yanlis[c] || (c ? 'Bu soruda doğru cevaba ulaşamamıştın.' : 'Bu konudaki soruyu boş bırakmıştın (' + s.ad + ').')) + '</p>'; }).join('') + '<p><b>Şimdi birlikte güçlendirelim.</b></p></div>';
      else if (y) h = '<div class="kisi iyi"><b class="h">Bunu Denemede Doğru Yaptın!</b><p>Kısa bir hatırlatma, bir alıştırma ve biraz daha zor bir soru seni bekliyor.</p></div>';
      k.innerHTML = h + '<div class="anl"><div class="sahne">' + rsm(d.sahne) + '</div><div><p class="en" lang="en">' + z(d.sahne.en) + '</p><p class="tr">' + e(d.sahne.tr) + '</p></div></div><div class="ipc">' + d.ipucu.map(function (s, n) { return '<p><span>' + (n ? '🎯' : '🔑') + '</span><span>' + z(s) + '</span></p>'; }).join('') + '</div>';
      ileri('Anladım, Başla ➜');
    },
    sec: function (a, k) {
      var gor = typeof a.s[0] === 'object', kisa = a.s.every(function (s) { return gor || s.length < 26; });
      k.innerHTML = bas(a) + malzeme(a.m) + (a.r ? '<div class="sahne tek">' + rsm(a) + '</div>' : '') + (a.q ? '<p class="sk" lang="en">' + z(a.q) + '</p>' : '') + (a.c ? '<p class="sk" lang="en">' + z(a.c) + '</p>' : '') +
        '<div class="op ' + (gor ? 'res' + (a.s.length === 3 ? ' uc' : '') : kisa && a.s.length === 4 ? 'iki' + (a.s.every(function (s) { return s.length < 8; }) ? ' kisa' : '') : '') + '">' + a.s.map(function (s, n) { return gor ? '<button class="o r" data-n="' + n + '">' + rsm(s) + '</button>' : '<button class="o" data-n="' + n + '"><i>' + 'ABCD'[n] + '</i><span lang="en">' + e(s) + '</span></button>'; }).join('') + '</div>';
      $$('#ic .o').forEach(function (b) { b.onclick = function () {
        if (+b.dataset.n === a.d) { b.classList.add('dogru'); $$('#ic .o').forEach(function (x) { x.disabled = true; }); geri(1, a.ac); ileri(); }
        else { b.classList.add('yanlis'); b.disabled = true; yanlis(a); geri(0, a.ip); } }; });
    },
    esle: function (a, k) {
      var gor = typeof a.c[0][0] === 'object', sol = kr(a.c.map(function (_, n) { return n; })), sag = kr(sol), sec = {}, kalan = a.c.length;
      function o(n, y) { var v = a.c[n][y]; return typeof v === 'object' ? '<button class="o r" data-n="' + n + '" data-y="' + y + '">' + rsm(v) + '</button>' : '<button class="o" data-n="' + n + '" data-y="' + y + '"><span>' + e(v) + '</span></button>'; }
      k.innerHTML = bas(a) + '<div class="esl' + (gor ? ' rs' : '') + '"><div class="kol">' + sol.map(function (n) { return o(n, 0); }).join('') + '</div><div class="kol">' + sag.map(function (n) { return o(n, 1); }).join('') + '</div></div>';
      $$('#ic .o').forEach(function (b) { b.onclick = function () {
        var y = b.dataset.y; if (sec[y]) sec[y].classList.remove('on'); sec[y] = b; b.classList.remove('yanlis'); b.classList.add('on');
        if (!sec[0] || !sec[1]) return;
        var A = sec[0], B = sec[1]; sec = {}; A.classList.remove('on'); B.classList.remove('on');
        if (A.dataset.n === B.dataset.n) { [A, B].forEach(function (x) { x.classList.add('dogru'); x.disabled = true; }); $('#gr').innerHTML = ''; if (!--kalan) { geri(1, a.ac); ileri(); } }
        else { yanlis(a); [A, B].forEach(function (x) { x.classList.add('yanlis'); setTimeout(function () { x.classList.remove('yanlis'); }, 700); }); geri(0, 'Bu ikisi eş değil. Bir daha bak, bulacaksın.'); } }; });
    },
    ayir: function (a, k) {
      var L2 = kr(a.c), n = 0; k.innerHTML = bas(a) + '<div id="by"></div><div class="sepet">' + a.k.map(function (s, j) { return '<button data-j="' + j + '">' + e(s) + '<span></span></button>'; }).join('') + '</div>';
      function g() { $('#by').innerHTML = n < L2.length ? '<div class="buyuk" lang="en">' + e(L2[n][0]) + '</div><p class="sayac">' + (n + 1) + ' / ' + L2.length + '</p>' : ''; } g();
      $$('.sepet button').forEach(function (b) { b.onclick = function () { if (n >= L2.length) return;
        if (+b.dataset.j === L2[n][1]) { b.querySelector('span').insertAdjacentHTML('beforeend', '<em lang="en">' + e(L2[n][0]) + '</em>'); $('#gr').innerHTML = ''; n++; g(); if (n === L2.length) { $$('.sepet button').forEach(function (x) { x.disabled = true; }); geri(1, a.ac); ileri(); } }
        else { yanlis(a); b.classList.remove('sal'); void b.offsetWidth; b.classList.add('sal'); geri(0, 'Bu söz öteki kutuya daha çok yakışıyor. Sence neden?'); } }; });
    },
    dy: function (a, k) {
      var n = 0; function g() {
        var c = a.c[n]; k.innerHTML = bas(a) + malzeme(a.m, a.tablo) + (c[3] ? '<div class="sahne tek">' + rsm(c[3]) + '</div>' : '') + '<div class="buyuk" lang="en">' + e(c[0]) + '</div><p class="sayac">' + (n + 1) + ' / ' + a.c.length + '</p><div class="op iki">' + a.k.map(function (s, j) { return '<button class="o" data-j="' + j + '"><i>' + (j ? '✗' : '✓') + '</i><span>' + e(s) + '</span></button>'; }).join('') + '</div>'; $('#gr').innerHTML = ''; $('#il').innerHTML = '';
        $$('#ic .o').forEach(function (b) { b.onclick = function () { var iyi = +b.dataset.j === c[1]; if (!iyi) { yanlis(a); b.classList.add('yanlis'); }
          $$('#ic .o').forEach(function (x) { x.disabled = true; if (+x.dataset.j === c[1]) x.classList.add('dogru'); }); geri(iyi, c[2]);
          if (++n < a.c.length) { $('#il').innerHTML = '<button class="dg">Sıradaki ➜</button>'; $('#il button').onclick = g; $('#il button').scrollIntoView({ block: 'nearest' }); } else ileri(); }; }); } g();
    },
    kanit: function (a, k) {
      var n = 0; function g() {
        var q = a.L[n], m = q.m || a.m; k.innerHTML = bas(a) + '<p class="sk" lang="en">' + z(q.q) + '</p><p class="sayac" style="text-align:left">' + (n + 1) + ' / ' + a.L.length + '</p><div class="' + (q.m ? 'satir' : 'stn') + '" lang="en">' + m.map(function (s, j) { return '<button class="o" data-j="' + j + '"><span>' + e(s) + '</span></button>'; }).join('') + '</div>'; $('#gr').innerHTML = ''; $('#il').innerHTML = '';
        $$('#ic .o').forEach(function (b) { b.onclick = function () {
          if (+b.dataset.j === q.d) { b.classList.add('dogru'); $$('#ic .o').forEach(function (x) { x.disabled = true; }); geri(1, q.ac); if (++n < a.L.length) { $('#il').innerHTML = '<button class="dg">Sıradaki ➜</button>'; $('#il button').onclick = g; $('#il button').scrollIntoView({ block: 'nearest' }); } else ileri(); }
          else { yanlis(a); b.classList.add('yanlis'); b.disabled = true; geri(0, 'Kanıt burada değil. Soruda ne sorulduğuna bir daha bak.'); } }; }); } g();
    },
    coklu: function (a, k) {
      var kalan = a.d.length; k.innerHTML = bas(a) + '<div class="mlz" lang="en"><p>' + e(a.m) + '</p></div><div class="op res">' + a.s.map(function (s, n) { return '<button class="o r" data-n="' + n + '">' + rsm(s) + '</button>'; }).join('') + '</div>';
      $$('#ic .o').forEach(function (b) { b.onclick = function () { b.disabled = true;
        if (a.d.indexOf(+b.dataset.n) >= 0) { b.classList.add('dogru'); if (--kalan) geri(1, 'Birini buldun. Şimdi ötekini bul.'); else { $$('#ic .o').forEach(function (x) { x.disabled = true; }); geri(1, a.ac); ileri(); } }
        else { b.classList.add('yanlis'); yanlis(a); geri(0, 'Metindeki iki ihtiyacı bir daha oku. Bu seçim ikisine de uymuyor.'); } }; });
    }
  };
  function bitir() {
    var y = 1 + (ilk ? 1 : 0) + (hata <= 1 ? 1 : 0), es = S.bitti[p.d.id], yeni = !es;
    if (!es) S.bitti[p.d.id] = { y: y, ilk: ilk, son: ilk, hata: hata }; else { es.y = Math.max(es.y, y); es.son = es.son || ilk; } yaz(); if (SUNUCULU) gonder(p.d.id);
    koy('<div class="kart bit"><img class="px cocuk" alt="" src="' + yolcuR('dur') + '"><div class="yld" role="img" aria-label="3 yıldızdan ' + y + '">' + '⭐'.repeat(y) + '<s>' + '⭐'.repeat(3 - y) + '</s></div><h1>' + (ilk ? (p.tur === 'guc' ? 'Bu Eksiği Kapattın!' : 'Harika, Bildiğini Kanıtladın!') : 'Durağı Tamamladın!') + '</h1><p>' +
      (ilk ? (p.tur === 'guc' ? 'Denemede takıldığın türden yeni bir soruyu ilk seferde bildin.' : 'Son soruyu ilk seferde bildin.') : 'Son soruda biraz düşünmen gerekti ama doğruyu buldun. Öğrenmek tam olarak böyle olur.') + '</p><div class="alt" style="justify-content:center"><button class="dg turuncu" id="dv">🗺️ Haritaya Dön</button></div></div>');
    konfeti(); $('#dv').onclick = function () { harita(yeni); };
  }
  adim();
}
function konfeti() { if (SAKIN) return; for (var i = 0; i < 46; i++) { var k = document.createElement('i'); k.className = 'konf'; k.style.cssText = 'left:' + Math.random() * 100 + 'vw;background:' + ['#f2b632', '#d6344a', '#4896d8', '#5cb26e', '#7662ac'][i % 5] + ';animation-duration:' + (1.6 + Math.random() * 1.8) + 's;animation-delay:' + Math.random() * .5 + 's'; document.body.appendChild(k); setTimeout(k.remove.bind(k), 4200); } }

/* ---- sonuç ---- */
function sonuc() {
  var G1 = P.filter(function (p) { return p.tur === 'guc'; }), kap = G1.filter(function (p) { return S.bitti[p.d.id].son; }).length, ilk = P.filter(function (p) { return S.bitti[p.d.id].son; }).length, yl = P.reduce(function (t, p) { return t + S.bitti[p.d.id].y; }, 0);
  koy('<div class="kart bit"><img class="px cocuk" alt="" src="' + yolcuR('dur') + '"><h1>Tebrikler ' + e(O.ad) + ', Yolculuk Bitti!</h1><p>' + P.length + ' durağın hepsini tamamladın ve ' + yl + ' yıldız topladın.</p>' +
    (G1.length ? '<div class="iki-s"><div>Denemede eksik kalan<b>' + G1.length + ' konu</b></div><div>' + (kap ? 'Şimdi ilk seferde bildiğin<b>' + kap : 'Üzerinde çalıştığın<b>' + G1.length) + ' konu</b></div></div>' : '<div class="iki-s" style="grid-template-columns:1fr"><div>Son soruyu ilk seferde bildiğin<b>' + ilk + ' / ' + P.length + ' durak</b></div></div>') +
    '<p>' + (kap < G1.length ? 'Kalanlar için duraklara yeniden girebilirsin. Her tekrar seni biraz daha güçlendirir.' : 'Emeğine sağlık. Bir sonraki denemede bu farkı sen de göreceksin.') + '</p><div class="alt" style="justify-content:center"><button class="dg turuncu" id="dv">🗺️ Durakları Tekrar Gez</button><button class="dg beyaz" id="ck">🏠 Çıkış</button></div></div>');
  konfeti(); $('#dv').onclick = function () { harita(); }; $('#ck').onclick = cik;
}
if (SUNUCULU) { document.addEventListener('eh-oturum', function () { if (kim() !== KIM) sunucudan(); }); sunucudan(); } else giris();
})();
