/* erayhocam.com/deneme — Denemeye Hazırlık (29.12.2026, geçici): 20 soruluk test + kelime listesi.
   Öğrenci girişiyle ya da adını yazan misafire açılır; soruların, cevapların ve kelimelerin hepsi sunucudan gelir (araclar/deneme_hazirlik_sema.sql).
   Cevap ve çözümler teslimden önce tarayıcıya gelmez. Yarım kalan işaretler yalnız bu cihazda tutulur. */
(function () {
  'use strict';
  var O = window.EHOturum, $app = document.getElementById('uygulama'), S = null;   // S: süren test {kod, sorular, sec, simdi}
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function ciz(h) { $app.innerHTML = h; window.scrollTo(0, 0); }
  function her(sec, f) { Array.prototype.forEach.call($app.querySelectorAll(sec), f); }
  function siklar(kok) {   // şık öğeleri, A–D sırasıyla (lgs.js ile aynı)
    var sec = kok.querySelector('.sec, .rsec, .usec, .ssec'); if (!sec) return [];
    if (sec.classList.contains('ssec')) { var tr = [].slice.call(sec.querySelectorAll('tr'), 1); tr.forEach(function (x) { x.classList.add('sat'); }); return tr; }
    return [].slice.call(sec.children);
  }
  function kutu(baslik, yazi, dugme) {
    ciz('<div class="cl-panel eh-cam lg-kart"><h2>' + baslik + '</h2><p>' + yazi + '</p><div class="cl-dugmeler">' + dugme + '</div></div>');
  }
  var ANA = '<a class="cl-dugme" href="/"><span class="i" aria-hidden="true">🏠</span>Ana Sayfaya Git</a>';
  function veliKapali() { kutu('🎯 Denemeye Hazırlık', 'Bu bölüm öğrenci görünümünde açılır. Ana sayfadan <b>öğrenci görünümüne</b> geç, sonra buradan devam et.', ANA); }
  // ---------- 🙋 misafir: giriş yok, ad yazmak zorunlu (sunucu da denetler); kimlik bu cihazda rastgele üretilir ----------
  var MK = 'eh-deneme-misafir', MIS = { deneme_hazirlik_durum: 'durum', deneme_hazirlik_test: 'test', deneme_hazirlik_bitir: 'bitir', deneme_hazirlik_kelime: 'kelime' };
  function misafir() { try { var m = JSON.parse(localStorage.getItem(MK) || 'null'); return m && m.kimlik && m.ad ? m : null; } catch (e) { return null; } }
  function adSade(a) { return String(a || '').replace(/\s+/g, ' ').trim().slice(0, 40); }
  function girisIste() {
    ciz('<form class="cl-panel eh-cam lg-kart" id="dn-mis" novalidate><h2>🎯 Denemeye Hazırlık</h2><p>Başlamak için adını yaz.</p>' +
      '<label class="cl-alan"><span>Adın Soyadın</span><input id="dn-ad" maxlength="40" autocomplete="name" required aria-describedby="dn-uyari"></label>' +
      '<p id="dn-uyari" role="alert" class="dn-uyari" hidden>Devam etmek için adını yazmalısın.</p>' +
      '<div class="cl-dugmeler"><button class="cl-dugme petrol" type="submit"><span class="i" aria-hidden="true">🙋</span>Misafir Olarak Başla <span class="o" aria-hidden="true">→</span></button></div>' +
      '<p class="cl-not">Adını ve sonucunu öğretmen görür. Okul numaran ve PIN\'in varsa ana sayfadan <a href="/">Öğrenci Girişi</a> yap; sonucun kendi hesabına yazılır.</p></form>');
    $('dn-mis').onsubmit = function (e) {
      e.preventDefault(); var a = adSade($('dn-ad').value);
      if (a.replace(/[^A-Za-zÀ-žÇĞİÖŞÜçğıöşü]/g, '').length < 2) { $('dn-uyari').hidden = false; $('dn-ad').setAttribute('aria-invalid', 'true'); $('dn-ad').focus(); return; }
      var b = crypto.getRandomValues(new Uint8Array(12)), k = ''; for (var i = 0; i < b.length; i++) k += ('0' + b[i].toString(16)).slice(-2);
      try { localStorage.setItem(MK, JSON.stringify({ ad: a, kimlik: k })); } catch (x) {}
      if (!misafir()) return hata();
      yonlendir();
    };
  }
  function kapali() { kutu('🎯 Denemeye Hazırlık', 'Şu anda sınıfın için açık bir hazırlık testi yok.', ANA); }
  function hata() {
    kutu('Bağlantı kurulamadı', 'İnternet bağlantını kontrol edip yeniden dene.', '<button class="cl-dugme" id="yine"><span class="i" aria-hidden="true">🔄</span>Yeniden Dene</button>');
    $('yine').onclick = yonlendir;
  }
  // işlevi çağırır; oturum bitmişse ya da test kapalıysa ilgili ekranı gösterir
  function getir(fn, ek, tamam, olmadi) {
    var o = O.oku(), m = o ? null : misafir(), soz;
    if (!o && !m) { girisIste(); return Promise.resolve(); }
    if (m) soz = O.rpc('deneme_misafir', { p_kimlik: m.kimlik, p_ad: m.ad, p_is: MIS[fn], p_cevaplar: ek ? ek.p_cevaplar : null });
    else { var g = { p_token: o.token }; if (ek) Object.keys(ek).forEach(function (k) { g[k] = ek[k]; }); soz = O.rpc(fn, g); }
    return soz.then(function (r) {
      if (!r) { if (o) O.cikis(false); girisIste(); } else if (r.hata === 'ad') girisIste(); else if (r.hata === 'yogun') (olmadi || hata)(); else if (r.hata) kapali(); else tamam(r);
    }).catch(olmadi || hata);
  }

  // ---------- yarım kalan işaretler (bu cihazda, öğrenciye özel) ----------
  function anahtar(kod) { var o = O.oku(), m = o ? null : misafir(); return 'eh-deneme-' + kod + '|' + (m ? 'misafir|' + m.kimlik : ((o || {}).ad || '') + '|' + ((o || {}).sinif || '')); }
  function secOku(kod) { try { return JSON.parse(localStorage.getItem(anahtar(kod)) || '{}') || {}; } catch (e) { return {}; } }
  function secYaz() { try { localStorage.setItem(anahtar(S.kod), JSON.stringify(S.sec)); } catch (e) {} }

  // ---------- giriş ----------
  function ana() {
    ciz('<p class="cl-yukleniyor">Yükleniyor…</p>');
    getir('deneme_hazirlik_durum', null, function (d) {
      var s = d.sonuc, yarim = Object.keys(secOku(d.kod)).length;
      ciz('<div class="cl-baslik"><h1>🎯 ' + esc(d.baslik) + '</h1><p>Denemede çıkacak konulardan ' + d.soru + ' soru ve bu konuların kelimeleri.</p>' + (O.oku() ? '' : '<p class="dn-mis">🙋 Misafir: <b>' + esc((misafir() || {}).ad) + '</b> <button type="button" class="cl-dugme kucuk ikincil" id="dn-baska">Başka Biri Olarak Gir</button></p>') + '</div>' +
        '<div class="cl-panel eh-cam lg-hafta"><h2>📝 Test</h2>' +
        (s ? '<div class="lg-puan">' + s.dogru + ' / ' + d.soru + '<small>doğru · ' + s.yanlis + ' yanlış · ' + s.bos + ' boş</small></div>' +
            '<div class="cl-dugmeler"><a class="cl-dugme petrol" href="#/test"><span class="i" aria-hidden="true">🔎</span>Cevaplara ve Açıklamalara Bak <span class="o" aria-hidden="true">→</span></a></div>'
          : '<ul class="lg-kurallar"><li>' + d.soru + ' soru, süre sınırı yok.</li><li>Yarım bırakırsan işaretlerin bu cihazda durur, sonra devam edersin.</li><li>Teslim edince doğru cevapları ve açıklamaları görürsün; teslimden sonra cevap değişmez.</li></ul>' +
            '<div class="cl-dugmeler"><a class="cl-dugme petrol" href="#/test"><span class="i" aria-hidden="true">✏️</span>' + (yarim ? 'Teste Devam Et (' + yarim + ' / ' + d.soru + ')' : 'Testi Çöz') + ' <span class="o" aria-hidden="true">→</span></a></div>') + '</div>' +
        '<div class="cl-panel eh-cam lg-hafta"><h2>📖 Kelime Listesi</h2><p>Bu konuların ' + d.kelime + ' kelimesi, Türkçe anlamlarıyla.</p>' +
        '<div class="cl-dugmeler"><a class="cl-dugme ikincil d-bronz" href="#/kelime"><span class="i" aria-hidden="true">📖</span>Kelimelere Çalış <span class="o" aria-hidden="true">→</span></a></div></div>');
      if ($('dn-baska')) $('dn-baska').onclick = function () { try { localStorage.removeItem(MK); } catch (e) {} girisIste(); };
    });
  }

  // ---------- test ----------
  function test() {
    ciz('<p class="cl-yukleniyor">Sorular yükleniyor…</p>');
    getir('deneme_hazirlik_test', null, function (r) {
      if (r.bitti) return sonuc(r);
      S = { kod: r.kod, sorular: r.sorular, sec: secOku(r.kod), simdi: 0 };
      for (var i = 0; i < S.sorular.length; i++) if (!S.sec[S.sorular[i].sira]) { S.simdi = i; break; }   // ilk boş sorudan devam
      soru();
    });
  }
  function dolu() { return S.sorular.filter(function (q) { return S.sec[q.sira]; }).length; }
  function soru() {
    var q = S.sorular[S.simdi], n = S.sorular.length;
    ciz('<div class="lg-sinav-ust eh-cam"><span class="bilgi">' + dolu() + ' / ' + n + ' işaretli</span><button class="cl-dugme kucuk" id="bitir"><span class="i" aria-hidden="true">✅</span>Testi Bitir</button></div>' +
      '<div class="lg-serit">' + S.sorular.map(function (x, i) { return '<button data-i="' + i + '" class="' + (S.sec[x.sira] ? 'dolu' : '') + (i === S.simdi ? ' simdi' : '') + '" aria-label="Soru ' + (i + 1) + '">' + (i + 1) + '</button>'; }).join('') + '</div>' +
      '<div class="lg-soru-kart"><div class="lg-soru-ust"><b>Soru ' + (S.simdi + 1) + ' / ' + n + '</b><span>' + esc(q.konu) + '</span></div><div class="lgs-soru">' + q.html + '</div></div>' +
      '<div class="lg-gezinti"><button class="cl-dugme ikincil" id="onceki"' + (S.simdi ? '' : ' disabled') + '>← Önceki</button>' +
      (S.simdi < n - 1 ? '<button class="cl-dugme" id="sonraki">Sonraki →</button>' : '<button class="cl-dugme petrol" id="son">Bitir ✓</button>') + '</div>');
    var sk = siklar($app.querySelector('.lgs-soru'));
    sk.forEach(function (el, j) {
      var h = 'ABCD'[j];
      el.setAttribute('role', 'button'); el.tabIndex = 0; el.setAttribute('aria-pressed', S.sec[q.sira] === h);
      if (S.sec[q.sira] === h) el.classList.add('isaret');
      el.onclick = function () {
        if (S.sec[q.sira] === h) delete S.sec[q.sira]; else S.sec[q.sira] = h;   // aynı şıkka yeniden basınca işaret kalkar
        secYaz();
        sk.forEach(function (x, k) { var b = S.sec[q.sira] === 'ABCD'[k]; x.classList.toggle('isaret', b); x.setAttribute('aria-pressed', b); });
        $app.querySelector('.lg-serit button.simdi').classList.toggle('dolu', !!S.sec[q.sira]);
        $app.querySelector('.lg-sinav-ust .bilgi').textContent = dolu() + ' / ' + n + ' işaretli';
      };
      el.onkeydown = function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); el.onclick(); } };
    });
    function git(i) { S.simdi = i; soru(); }
    her('.lg-serit button', function (b) { b.onclick = function () { git(+b.getAttribute('data-i')); }; });
    $('onceki').onclick = function () { git(S.simdi - 1); };
    if ($('sonraki')) $('sonraki').onclick = function () { git(S.simdi + 1); };
    if ($('son')) $('son').onclick = bitir;
    $('bitir').onclick = bitir;
  }
  function bitir() {
    var bos = S.sorular.length - dolu(), p = document.createElement('div'); p.className = 'lg-perde';
    p.innerHTML = '<div class="lg-pencere" role="dialog" aria-modal="true" aria-labelledby="dn-soru"><h2 id="dn-soru">Testi bitirmek istiyor musun?</h2><p>' +
      (bos ? '<b>' + bos + ' soru boş.</b> ' : 'Bütün soruları işaretledin. ') + 'Teslim edince doğru cevapları görürsün; cevaplarını değiştiremezsin.</p>' +
      '<div class="cl-dugmeler"><button class="cl-dugme ikincil">Sorulara Dön</button><button class="cl-dugme petrol">Bitir ve Teslim Et</button></div></div>';
    var b = p.querySelectorAll('button');
    function kapat() { p.remove(); }
    p.onkeydown = function (e) { if (e.key === 'Escape') kapat(); };
    b[0].onclick = kapat;
    b[1].onclick = function () {
      kapat(); var s = S; ciz('<p class="cl-yukleniyor">Testin teslim ediliyor…</p>');
      getir('deneme_hazirlik_bitir', { p_cevaplar: s.sec }, function (r) {
        try { localStorage.removeItem(anahtar(s.kod)); } catch (e) {}
        S = null; sonuc(r);
      }, function () {
        kutu('Teslim edilemedi', 'İnternet bağlantını kontrol et. İşaretlerin bu cihazda duruyor, kaybolmaz.', '<button class="cl-dugme" id="yine"><span class="i" aria-hidden="true">🔄</span>Teste Dön</button>');
        $('yine').onclick = soru;
      });
    };
    document.body.appendChild(p); b[1].focus();
  }

  // ---------- sonuç: doğru cevaplar ve açıklamalar ----------
  function sonuc(r) {
    var n = r.sorular.length, filtre = 'hepsi', konu = {}, sira = [];
    r.sorular.forEach(function (q) { q.ok = q.isaret === q.cevap; if (!konu[q.konu]) { konu[q.konu] = [0, 0]; sira.push(q.konu); } konu[q.konu][1]++; if (q.ok) konu[q.konu][0]++; });
    var zayif = sira.filter(function (k) { return konu[k][0] < konu[k][1]; });
    function yenile() {
      var y = window.pageYOffset;
      ciz('<div class="cl-baslik"><h1>🎯 Test Sonucun</h1></div>' +
        '<div class="cl-panel eh-cam lg-hafta"><div class="lg-puan">' + r.dogru + ' / ' + n + '<small>doğru · ' + r.yanlis + ' yanlış · ' + r.bos + ' boş</small></div>' +
        '<div class="lg-serit">' + r.sorular.map(function (q) { return '<button data-s="' + q.sira + '" class="' + (q.ok ? 'dogru' : q.isaret ? 'yanlis' : 'bos') + '" aria-label="Soru ' + q.sira + (q.ok ? ', doğru' : q.isaret ? ', yanlış' : ', boş') + '">' + q.sira + '</button>'; }).join('') + '</div>' +
        (zayif.length ? '<p class="dn-konu"><b>Tekrar etmen gereken konular</b>' + zayif.map(function (k) { return esc(k) + ' (' + konu[k][0] + ' / ' + konu[k][1] + ')'; }).join(' · ') + '</p>' : '<p class="dn-konu"><b>Hepsi doğru, tebrikler! 🎉</b></p>') +
        '<div class="cl-dugmeler"><a class="cl-dugme ikincil d-bronz" href="#/kelime"><span class="i" aria-hidden="true">📖</span>Kelime Listesine Çalış <span class="o" aria-hidden="true">→</span></a><a class="cl-dugme ikincil" href="#/">← Denemeye Hazırlık</a></div></div>' +
        (zayif.length ? '<div class="lg-filtre"><button class="cl-dugme kucuk' + (filtre === 'hepsi' ? '' : ' ikincil') + '" data-f="hepsi">Bütün Sorular</button><button class="cl-dugme kucuk' + (filtre === 'yanlis' ? '' : ' ikincil') + '" data-f="yanlis">Yalnız Yanlış ve Boşlar</button></div>' : '') +
        r.sorular.filter(function (q) { return filtre === 'hepsi' || !q.ok; }).map(function (q) {
          return '<div class="lg-soru-kart lg-sonuc-soru" id="s' + q.sira + '" data-s="' + q.sira + '"><div class="lg-soru-ust"><b>Soru ' + q.sira + '</b><span>' + esc(q.konu) + '</span></div>' +
            (q.ok ? '<span class="lg-durum d">✓ Doğru</span>' : q.isaret ? '<span class="lg-durum y">✗ Yanlış</span>' : '<span class="lg-durum b">Boş</span>') +
            '<div class="lgs-soru">' + q.html + '</div><div class="lg-cozum"><b>Doğru cevap: ' + esc(q.cevap) + '</b>' + (q.isaret && !q.ok ? ' · senin cevabın: ' + esc(q.isaret) : '') + '<br>' + esc(q.cozum) + '</div></div>';
        }).join(''));
      her('.lg-sonuc-soru', function (k) {
        var q = r.sorular.filter(function (x) { return x.sira === +k.getAttribute('data-s'); })[0];
        siklar(k.querySelector('.lgs-soru')).forEach(function (el, j) { var h = 'ABCD'[j]; if (h === q.cevap) el.classList.add('dogru-sik'); else if (h === q.isaret) el.classList.add('yanlis-sik'); });
      });
      her('.lg-filtre button', function (b) { b.onclick = function () { filtre = b.getAttribute('data-f'); yenile(); window.scrollTo(0, y); }; });
      her('.lg-serit button', function (b) {
        b.onclick = function () { if (filtre !== 'hepsi' && b.classList.contains('dogru')) { filtre = 'hepsi'; yenile(); } var e = $('s' + b.getAttribute('data-s')); if (e) e.scrollIntoView({ behavior: 'smooth' }); };
      });
    }
    yenile();
  }

  // ---------- kelime listesi ----------
  function kelime() {
    ciz('<p class="cl-yukleniyor">Kelimeler yükleniyor…</p>');
    getir('deneme_hazirlik_kelime', null, function (r) {
      var ham = atob(r.pdf), d = new Uint8Array(ham.length); for (var i = 0; i < d.length; i++) d[i] = ham.charCodeAt(i);
      if (kelime.adres) URL.revokeObjectURL(kelime.adres);
      kelime.adres = URL.createObjectURL(new Blob([d], { type: 'application/pdf' }));
      ciz('<div class="cl-baslik"><h1>📖 Kelime Listesi</h1><p>Denemede çıkacak konuların kelimeleri.</p></div>' +
        '<div class="cl-dugmeler"><a class="cl-dugme petrol" id="dn-pdf" download="6. Sınıf Denemeye Hazırlık Kelime Listesi.pdf"><span class="i" aria-hidden="true">📄</span>PDF Olarak İndir</a><a class="cl-dugme ikincil" href="#/">← Denemeye Hazırlık</a></div>' +
        r.kelimeler.map(function (b) {
          return '<section class="dn-kel"><h2>' + esc(b.tr) + '<small lang="en">' + esc(b.en) + '</small></h2><ul>' + b.kelime.map(function (k) { return '<li><b lang="en">' + esc(k[0]) + '</b><span>' + esc(k[1]) + '</span></li>'; }).join('') + '</ul></section>';
        }).join(''));
      $('dn-pdf').href = kelime.adres;
    });
  }

  // ---------- yönlendirme ----------
  function yonlendir() {
    S = null;
    var o = O.oku(), h = location.hash || '#/';
    if (o && O.gorunumu() === 'veli') return veliKapali();
    if (!o && !misafir()) return girisIste();
    if (h === '#/test') return test();
    if (h === '#/kelime') return kelime();
    ana();
  }
  window.addEventListener('hashchange', yonlendir);
  var kim = JSON.stringify(O.oku() && [O.oku().token, O.gorunumu()]);
  document.addEventListener('eh-oturum', function () {   // çıkış / görünüm değişikliği; aynı oturumda süren testi bozma
    var y = JSON.stringify(O.oku() && [O.oku().token, O.gorunumu()]); if (y !== kim) { kim = y; yonlendir(); }
  });
  yonlendir();
})();
