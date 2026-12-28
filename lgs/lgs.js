/* erayhocam.com/lgs — LGS Yolculuğu: haftalık kişiye özel beceri temelli set.
   Bütün kurallar sunucuda (araclar/lgs_sema.sql). Cevap anahtarı ve çözüm set bitmeden tarayıcıya gelmez; süreyi sunucu tutar.
   Oturum: Alıştırmalar ile ortak öğrenci girişi (localStorage eh-cl-oturum). Öğretmen oturumu (sessionStorage eh-og-token)
   ile "deneme öğrencisi" olarak girilir; o zaman saat ileri sarılabilir. */
(function () {
  'use strict';
  if (location.pathname === '/lgs') { location.replace('/lgs/' + location.hash); return; }   // soru resimleri göreli yolla gelir
  var API = '/veli/rest/v1/rpc/';
  var ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoiYW5vbiIsImlzcyI6ImVyYXlob2NhbSIsImlhdCI6MTc5NjA2NjU2MH0.zo8FpRf7swAfQ19V5SXvr9QWpNpVpmifSR4d9TmI5tM';
  var $app = document.getElementById('uygulama'), $menu = document.getElementById('menu');
  var NEDEN = { ilk: 'başlangıç sorusu', zayif: 'tekrar gereken kazanım', gormedi: 'yeni kazanım', yeni: 'yeni açılan tema', tekrar: 'unutma kontrolü', ek: 'ek soru' };
  var AY = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];

  // ---------- yardımcılar ----------
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function oku(k, v) { try { var x = localStorage.getItem(k); return x ? JSON.parse(x) : v; } catch (e) { return v; } }
  function yaz(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function sil(k) { try { localStorage.removeItem(k); } catch (e) {} }
  function sOku(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }
  function sYaz(k, v) { try { if (v == null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch (e) {} }
  function rpc(fn, govde) {
    return fetch(API + fn, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: ANON, Authorization: 'Bearer ' + ANON }, body: JSON.stringify(govde || {}) })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); })
      .then(function (t) { return t ? JSON.parse(t) : null; });
  }
  function ciz(html) { $app.innerHTML = html; window.scrollTo(0, 0); }
  function haftaAdi(h) {   // "2026-12-07" → "7–13 Aralık"
    var p = String(h).split('-'), b = new Date(+p[0], +p[1] - 1, +p[2]), s = new Date(b.getTime() + 6 * 864e5);
    return b.getMonth() === s.getMonth() ? b.getDate() + '–' + s.getDate() + ' ' + AY[s.getMonth()]
      : b.getDate() + ' ' + AY[b.getMonth()] + ' – ' + s.getDate() + ' ' + AY[s.getMonth()];
  }
  function dakika(sn) { sn = Math.max(0, Math.round(sn || 0)); return Math.floor(sn / 60) + ':' + ('0' + sn % 60).slice(-2); }
  function sureMetni(sn) { sn = Math.round(sn || 0); return sn < 60 ? sn + ' sn' : Math.floor(sn / 60) + ' dk ' + (sn % 60 ? sn % 60 + ' sn' : ''); }
  function beceri(ad) { var i = String(ad).indexOf('·'); return i < 0 ? ad : ad.slice(i + 1).trim(); }
  // sorunun HTML'indeki şık öğeleri (A–D sırasıyla): düz yazı, resim, uyaran ya da tablo satırı
  function siklar(kok) {
    var sec = kok.querySelector('.sec, .rsec, .usec, .ssec'); if (!sec) return [];
    if (sec.classList.contains('ssec')) { var tr = [].slice.call(sec.querySelectorAll('tr'), 1); tr.forEach(function (x) { x.classList.add('sat'); }); return tr; }
    return [].slice.call(sec.children);
  }
  function pencere(baslik, govde, dugmeler) {   // dugmeler: [[metin, sınıf, işlev]]
    var p = document.createElement('div'); p.className = 'lg-perde';
    p.innerHTML = '<div class="lg-pencere" role="dialog" aria-modal="true"><h2>' + esc(baslik) + '</h2>' + govde + '<div class="cl-dugmeler"></div></div>';
    var d = p.querySelector('.cl-dugmeler');
    dugmeler.forEach(function (x) {
      var b = document.createElement('button'); b.className = 'cl-dugme ' + (x[1] || ''); b.textContent = x[0];
      b.onclick = function () { p.remove(); if (x[2]) x[2](); }; d.appendChild(b);
    });
    document.body.appendChild(p); d.lastChild.focus();
  }

  // ---------- oturum ----------
  // öğrenci: Alıştırmalar ile ortak; deneme: öğretmen belirteci (yalnız bu sekmede)
  function oturum() {
    if (sOku('eh-lgs-deneme') && sOku('eh-og-token')) return { tur: 'deneme', token: sOku('eh-og-token') };
    var o = oku('eh-cl-oturum', null);
    return o && o.tur === 'ogrenci' && o.token ? o : null;
  }
  function ortakBildir() { if (window.EHOturum) window.EHOturum.yenile(); }   // /ortak/oturum.js: ad düğmesi + şerit
  function cikis() {
    var o = oturum();
    if (o && o.tur === 'deneme') { sYaz('eh-lgs-deneme', null); }
    else if (o) { rpc('ogrenci_cikis', { p_token: o.token }).catch(function () {}); sil('eh-cl-oturum'); }
    ortakBildir(); location.hash = '#/'; yonlendir();
  }
  function menuCiz() {
    var o = oturum();
    $menu.innerHTML = o ? '<a href="#/">🧭 Yolculuğum</a><a href="/calisma/" class="eh-gizle-dar">Alıştırmalar</a>' +
        (o.tur === 'deneme' || !window.EHOturum ? '<a href="#/cikis" class="eh-vurgu">Çıkış</a>' : '')   // öğrenci çıkışı ortak ad düğmesinde
      : '<a href="/calisma/">Alıştırmalar</a>';
  }

  function girisGoster(mesaj) {
    menuCiz();
    ciz('<div class="cl-baslik"><h1>🧭 LGS Yolculuğu</h1><p>Her hafta sana özel beceri temelli sorular. Bilmediğin kazanımlar tekrar gelir, öğrendiklerin ara ara yoklanır; hedef LGS\'de İngilizcede 10 doğru.</p></div>' +
      // Öğretmen kutusu yok (05.12.2026): deneme öğrencisi öğretmen sayfasındaki LGS bölümünden açılır.
      '<div class="cl-giris" style="grid-template-columns:1fr;max-width:520px">' +
      '<form class="cl-panel eh-cam" id="f" novalidate><h2>Öğrenci girişi</h2>' +
      '<p>Okul numaran ve PIN kodunla gir. (Alıştırmalar\'a girdiğin bilgilerle aynı.)</p>' +
      '<label class="cl-alan"><span>Okul numarası</span><input id="no" inputmode="numeric" autocomplete="off" maxlength="8" placeholder="Örn. 128"></label>' +
      '<label class="cl-alan"><span>PIN kodu</span><input id="pin" type="password" inputmode="numeric" autocomplete="off" maxlength="6" placeholder="6 haneli kod"></label>' +
      '<div id="h" class="cl-hata"' + (mesaj ? '' : ' hidden') + '>' + esc(mesaj || '') + '</div>' +
      '<div class="cl-dugmeler"><button class="cl-dugme" id="gir" type="submit">Giriş Yap</button></div>' +
      '<p class="cl-not">PIN kodu, Veli Portalı\'na girerken kullanılan koddur.</p></form>' +
      '</div>');
    var h = document.getElementById('h');
    ['no', 'pin'].forEach(function (id) { document.getElementById(id).addEventListener('input', function (e) { e.target.value = e.target.value.replace(/\D/g, ''); h.hidden = true; }); });
    document.getElementById('f').onsubmit = function (e) {
      e.preventDefault();
      var no = document.getElementById('no').value.trim().replace(/^0+(?=\d)/, ''), pin = document.getElementById('pin').value.trim();
      if (!no || !pin) { h.textContent = 'Okul numaranı ve PIN kodunu yaz.'; h.hidden = false; return; }
      var b = document.getElementById('gir'); b.disabled = true; b.textContent = 'Kontrol ediliyor…';
      rpc('ogrenci_giris', { p_no: no, p_pin: pin }).then(function (r) {
        if (r && r.token) { yaz('eh-cl-oturum', { tur: 'ogrenci', token: r.token, ad: r.ad, sinif: r.sinif }); sYaz('eh-lgs-deneme', null); ortakBildir(); yonlendir(); return; }
        h.textContent = r && r.hata === 'kilit' ? 'Çok fazla hatalı deneme. Biraz bekleyip yeniden dene.' : 'Okul numarası ya da PIN yanlış.'; h.hidden = false;
      }).catch(function () { h.textContent = 'Bağlantı kurulamadı.'; h.hidden = false; })
        .then(function () { b.disabled = false; b.textContent = 'Giriş Yap'; });
    };
  }

  // ---------- ana ekran ----------
  var D = null;   // son lgs_durum
  function durumGetir() {
    var o = oturum();
    return rpc('lgs_durum', { p_token: o.token }).then(function (d) {
      if (d === null) { if (o.tur === 'deneme') { sYaz('eh-og-token', null); sYaz('eh-lgs-deneme', null); } else { sil('eh-cl-oturum'); ortakBildir(); } throw new Error('oturum'); }
      D = d; return d;
    });
  }
  function ana() {
    menuCiz();
    ciz('<p class="cl-yukleniyor">Yolculuğun yükleniyor…</p>');
    durumGetir().then(anaCiz).catch(function (e) { if (e.message === 'oturum') girisGoster('Oturumun sona ermiş; yeniden giriş yap.'); else hataGoster(); });
  }
  function hataGoster() { ciz('<div class="cl-panel eh-cam lg-kart"><h2>Bağlantı kurulamadı</h2><p>İnternet bağlantını kontrol edip sayfayı yenile.</p><div class="cl-dugmeler"><button class="cl-dugme" onclick="location.reload()">Yenile</button></div></div>'); }

  function denemeSeridi() {
    if (!D || !D.deneme) return '';
    var t = new Date(D.simdi);
    return '<div class="lg-deneme"><b>🧪 Deneme öğrencisi · ' + D.sinif + '. sınıf · sistem tarihi ' + t.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', weekday: 'long' }) + '</b>' +
      [5, 6, 7, 8].filter(function (n) { return n !== D.sinif; }).map(function (n) { return '<button class="cl-dugme kucuk ikincil" data-sinif="' + n + '">' + n + '. Sınıfa Geç</button>'; }).join('') +
      '<button class="cl-dugme kucuk ikincil" data-gun="7">+1 Hafta</button><button class="cl-dugme kucuk ikincil" data-gun="0">Saati Bugüne Al</button>' +
      '<button class="cl-dugme kucuk ikincil" data-sil="1">Deneme Kayıtlarını Sil</button><a class="cl-dugme kucuk ikincil" href="/ogretmen/">‹ Öğretmen Sayfası</a></div>';
  }
  function denemeBagla() {
    [].forEach.call($app.querySelectorAll('.lg-deneme button'), function (b) {
      b.onclick = function () {
        var sil_ = !!b.dataset.sil;
        if (b.dataset.sinif) return pencere(b.dataset.sinif + '. sınıfa geçilsin mi?', '<p>Deneme öğrencisi ' + b.dataset.sinif + '. sınıf olur; şimdiki deneme kayıtları silinir. Gerçek öğrencilere dokunulmaz.</p>',
          [['Vazgeç', 'ikincil'], ['Geç', '', function () { rpc('lgs_deneme_sinif', { p_token: oturum().token, p_sinif: +b.dataset.sinif }).then(ana); }]]);
        var yap = function () { rpc('lgs_deneme_saat', { p_token: oturum().token, p_gun: +(b.dataset.gun || 0), p_sil: sil_ }).then(ana); };
        if (sil_) pencere('Deneme kayıtları silinsin mi?', '<p>Deneme öğrencisinin bütün haftaları ve cevapları silinir, saat bugüne döner. Gerçek öğrencilere dokunulmaz.</p>', [['Vazgeç', 'ikincil'], ['Sil', '', yap]]);
        else yap();
      };
    });
  }

  function anaCiz(d) {
    var ust = '<div class="cl-baslik"><h1>🧭 LGS Yolculuğu</h1><p>Merhaba ' + esc(d.ad || '') + '!' + (d.uygun ? ' Her hafta sana özel sorular; bilmediğin kazanımlar tekrar gelir, öğrendiklerin ara ara yoklanır.' : '') + '</p></div>' + denemeSeridi();
    if (!d.uygun) {
      ciz(ust + '<div class="cl-panel eh-cam lg-kart"><h2>Yakında</h2><p>' + ((d.temalar || []).length || d.sinif == null ? 'LGS Yolculuğu henüz başlamadı. Öğretmenin açtığında buradan katılabileceksin.'
        : 'LGS Yolculuğu senin sınıfın için henüz açılmadı.') + '</p></div>');
      return denemeBagla();
    }
    var k = d.katilim;
    if (!k || k.durum !== 'aktif') {
      ciz(ust + '<div class="cl-panel eh-cam lg-kart"><h2>' + (k && k.durum === 'durduruldu' ? 'Yolculuğun durduruldu' : 'Yolculuğa katıl') + '</h2>' +
        (k && k.durum === 'durduruldu' ? '<p>Öğretmenin yolculuğunu şimdilik durdurdu. Sorun varsa öğretmenine sor.</p>' :
        '<p>Katılırsan her hafta şunlar olacak:</p><ul class="lg-kurallar">' +
        '<li>Pazartesi sana özel <b>' + d.soru_sayisi + ' soru</b> hazırlanır; pazar gecesine kadar çözebilirsin.</li>' +
        '<li>"Başla" dedikten sonra <b>' + d.sure_dk + ' dakikan</b> var ve <b>tek hakkın</b> var. Sayfayı kapatsan da süre işler.</li>' +
        '<li>Bitirince puanını görürsün; yanlışlarını bir kez daha dener, sonra doğru cevapları ve açıklamaları okursun.</li>' +
        '<li>Sonraki hafta soruların, yanlış yaptığın kazanımlara göre seçilir. Bir kazanımı iki hafta üst üste doğru yaparsan öğrenmiş sayılırsın.</li>' +
        '<li>Velin de aynı bilgilerle girip sonuçlarını görebilir.</li></ul>' +
        '<div class="cl-dugmeler"><button class="cl-dugme" id="katil">' + (k ? 'Yolculuğa Geri Dön' : 'Yolculuğa Katıl') + ' →</button></div>') + '</div>' + haritaHtml(d));
      var b = document.getElementById('katil');
      if (b) b.onclick = function () {
        b.disabled = true;
        rpc('lgs_katil', { p_token: oturum().token }).then(function (r) {
          if (r && r.hata) { pencere('Katılamadın', '<p>' + (r.hata === 'durduruldu' ? 'Öğretmenin yolculuğunu durdurmuş.' : 'Katılım şu an kapalı.') + '</p>', [['Tamam']]); b.disabled = false; return; }
          D = r; anaCiz(r);
        }).catch(function () { b.disabled = false; hataGoster(); });
      };
      return denemeBagla();
    }
    var acik = d.harita.filter(function (x) { return x.acik; });
    var og = d.harita.filter(function (x) { return x.durum === 'ogrendi'; }).length, ca = d.harita.filter(function (x) { return x.durum === 'calisiyor'; }).length, top = d.harita.length;
    var html = ust +
      '<div class="lg-ozet"><div class="cl-panel eh-cam lg-hazir"><div class="sayi">' + og + '<small> / ' + top + '</small></div><div class="etk">kazanım öğrenildi · LGS\'ye hazırlık</div>' +
      '<div class="lg-cubuk" aria-hidden="true"><i class="o" style="width:' + (100 * og / Math.max(1, top)) + '%"></i><i class="c" style="width:' + (100 * ca / Math.max(1, top)) + '%"></i></div>' +
      '<div class="lg-lejant"><span><b style="background:#2e9b5b"></b>öğrenildi ' + og + '</span><span><b style="background:#e0a030"></b>çalışılıyor ' + ca + '</span><span><b style="background:#c4ccd6"></b>henüz görmedi ' + (top - og - ca) + '</span></div></div>' +
      '<div class="cl-panel eh-cam lg-seri"><div class="sayi">' + (d.seri ? '🔥 ' + d.seri : '—') + '</div><div class="etk">' + (d.seri ? 'hafta üst üste katıldın' : 'Bu haftayı çöz, serin başlasın!') + '</div></div></div>' +
      haftaHtml(d) + haritaHtml(d) + gecmisHtml(d) +
      '<p class="lg-alt-bag"><a href="#" id="birak">Yolculuğu bırak</a></p>';
    ciz(html);
    denemeBagla();
    var bb = document.getElementById('basla'); if (bb) bb.onclick = baslaSor;
    var dv = document.getElementById('devam'); if (dv) dv.onclick = function () { location.hash = '#/sinav'; };
    document.getElementById('birak').onclick = function (e) {
      e.preventDefault();
      pencere('Yolculuğu bırakmak istiyor musun?', '<p>Yeni haftalık soruların gelmez. Şimdiye kadarki sonuçların silinmez; istediğinde geri dönebilirsin.</p>',
        [['Vazgeç', ''], ['Bırak', 'ikincil', function () { rpc('lgs_birak', { p_token: oturum().token }).then(function (r) { D = r; anaCiz(r); }); }]]);
    };
  }

  function haftaHtml(d) {
    var s = d.bu_hafta;
    var bas = '<div class="cl-panel eh-cam lg-hafta"><span class="tarih">Bu hafta · ' + haftaAdi(d.hafta) + '</span>';
    if (!s) return bas + '<h2>Bu hafta için soru yok</h2><p>Öğretmenin henüz bir tema açmadı. Açtığında soruların burada olacak.</p></div>';
    var dag = Object.keys(s.dagilim || {}).sort(function (a, b) { return s.dagilim[b] - s.dagilim[a]; })
      .map(function (n) { return '<span>' + s.dagilim[n] + ' ' + (NEDEN[n] || n) + '</span>'; }).join('');
    if (s.durum === 'hazir')
      return bas + '<h2>Bu haftanın ' + d.soru_sayisi + ' sorusu hazır</h2>' + (s.ilk ? '<p>İlk haftan: açık temalardan dengeli sorular. Sonuçlarına göre gelecek hafta sana özel sorular gelecek.</p>' : '<p>Soruların, geçen haftalardaki sonuçlarına göre seçildi:</p>') +
        '<div class="lg-dagilim">' + dag + '</div><div class="cl-dugmeler"><button class="cl-dugme" id="basla">Başla (' + d.sure_dk + ' Dakika) →</button></div></div>';
    if (s.durum === 'basladi')
      return bas + '<h2>Sınavın devam ediyor</h2><p>Kalan süre: <b>' + dakika(s.kalan_sn) + '</b>. Süre işlemeye devam ediyor.</p><div class="cl-dugmeler"><button class="cl-dugme" id="devam">Devam Et →</button></div></div>';
    return bas + '<h2>Bu haftayı tamamladın ✓</h2><div class="lg-puan">' + s.dogru + ' / ' + d.soru_sayisi + '<small>doğru · ' + s.yanlis + ' yanlış · ' + s.bos + ' boş · ' + sureMetni(s.sure_sn) + '</small></div>' +
      '<div class="cl-dugmeler"><a class="cl-dugme" href="#/sonuc/' + s.id + '">' + (s.yeniden ? 'Yanlışlarını Yeniden Çöz →' : 'Cevapları ve Açıklamaları Gör →') + '</a>' +
      (window.LGEksik && !s.yeniden && s.yanlis + s.bos > 0 ? '<a class="cl-dugme ikincil" href="#/eksik/' + s.id + '"><span class="i" aria-hidden="true">🎯</span>Eksiğini Çalış</a>' : '') + '</div>' +
      '<p class="cl-not">Gelecek hafta pazartesi yeni soruların hazır olacak.</p></div>';
  }
  function haritaHtml(d) {
    var temalar = {};
    var SIRA = ['R1', 'R2', 'R3', 'SI1', 'SI2', 'V1', 'G1'], sira = function (k) { var i = SIRA.indexOf(k.kazanim.split('.').pop()); return i < 0 ? 9 : i; };
    d.harita.slice().sort(function (a, b) { return a.tema - b.tema || sira(a) - sira(b); }).forEach(function (k) { (temalar[k.tema] = temalar[k.tema] || []).push(k); });
    var adlar = {}; (d.temalar || []).forEach(function (t) { adlar[t.tema] = t; });
    var boy = Object.keys(temalar).map(function (t) { return temalar[t].length; }), enAz = Math.min.apply(null, boy), enCok = Math.max.apply(null, boy);
    var boyYazi = !boy.length ? '' : enAz === enCok ? 'Her tema ' + enAz + ' kazanımdan oluşuyor. ' : 'Temalar ' + enAz + '–' + enCok + ' kazanımdan oluşuyor. ';
    return '<div class="cl-panel eh-cam lg-kart"><h2>Yolculuk haritan</h2><p>' + boyYazi + 'Kilitli temalar sınıfta işlendikçe açılır.</p><div class="lg-harita">' +
      Object.keys(temalar).sort(function (a, b) { return a - b; }).map(function (t) {
        var acik = adlar[t] ? adlar[t].acik : temalar[t][0].acik;
        return '<div class="lg-tema' + (acik ? '' : ' kapali') + '"><h3>' + (acik ? '' : '🔒 ') + 'Tema ' + t + '<small>' + esc(adlar[t] ? adlar[t].ad : '') + '</small></h3>' +
          temalar[t].map(function (k) {
            var not = k.durum === 'ogrendi' ? 'öğrenildi' : k.durum === 'calisiyor' ? k.dogru + '/' + k.soru + ' doğru' : '';
            return '<div class="lg-kaz ' + k.durum + '"><b></b>' + esc(beceri(k.ad)) + (not ? '<em>' + not + '</em>' : '') + '</div>';
          }).join('') + '</div>';
      }).join('') + '</div></div>';
  }
  function gecmisHtml(d) {
    var l = (d.gecmis || []).filter(function (g) { return !d.bu_hafta || g.id !== d.bu_hafta.id; });
    if (!l.length) return '';
    return '<div class="cl-panel eh-cam lg-kart"><h2>Geçmiş haftalar</h2><table class="lg-gecmis"><tr><th>Hafta</th><th>Doğru</th><th>Süre</th><th></th></tr>' +
      l.map(function (g) { return '<tr><td>' + haftaAdi(g.hafta) + '</td><td><b>' + g.dogru + '</b> / ' + (g.dogru + g.yanlis + g.bos) + '</td><td>' + sureMetni(g.sure_sn) + '</td><td><a href="#/sonuc/' + g.id + '">Sonuçlar</a></td></tr>'; }).join('') +
      '</table></div>';
  }

  function baslaSor() {
    pencere('Sınav başlasın mı?',
      '<ul><li><b>' + D.sure_dk + ' dakika</b> süren başlayacak.</li><li><b>Tek hakkın var.</b> Sayfayı kapatsan da süre işlemeye devam eder.</li>' +
      '<li>Süre bitince sınav kendiliğinden teslim edilir.</li></ul><p><b>Şu an soruları çözecek olan öğrenci misin?</b> Velisen ve yalnız bakmak istiyorsan "Vazgeç"e bas.</p>',
      [['Vazgeç', 'ikincil'], ['Evet, Başla', '', function () { location.hash = '#/sinav'; }]]);
  }

  // ---------- sınav ----------
  var S = null;   // { id, sorular, kalan bitişi, simdi, sure: {sira: sn}, bekleyen: {sira: harf} }
  var saatZ = null, gonderZ = null;
  function sinav() {
    menuCiz();
    ciz('<p class="cl-yukleniyor">Sorular hazırlanıyor…</p>');
    rpc('lgs_basla', { p_token: oturum().token }).then(function (r) {
      if (!r) { girisGoster('Oturumun sona ermiş; yeniden giriş yap.'); return; }
      if (r.bitti) { location.hash = '#/sonuc/' + r.id; return; }
      if (r.hata) { location.hash = '#/'; return; }
      S = { id: r.id, sorular: r.sorular, bitis: Date.now() + r.kalan_sn * 1000, simdi: 0, sure: {}, bekleyen: {}, gosterim: Date.now(), bitiyor: false,
            cikis: {}, disari: {}, uzak: null };
      r.sorular.forEach(function (q) { S.sure[q.sira] = q.sure_sn || 0; S.cikis[q.sira] = q.cikis || 0; S.disari[q.sira] = q.disari_sn || 0; });
      if (document.hidden || !document.hasFocus()) uzaklas();
      var ilkBos = r.sorular.filter(function (q) { return !q.isaret; })[0];
      S.simdi = ilkBos ? r.sorular.indexOf(ilkBos) : 0;
      sinavCiz();
      clearInterval(saatZ); saatZ = setInterval(saatGuncelle, 500);
      clearInterval(gonderZ); gonderZ = setInterval(function () { gonder(null); }, 20000);
    }).catch(hataGoster);
  }
  function sureTopla() { if (!S) return; var q = S.sorular[S.simdi], t = Date.now(); S.sure[q.sira] = (S.sure[q.sira] || 0) + (t - S.gosterim) / 1000; S.gosterim = t; }
  function sureler() {
    var o = {};
    Object.keys(S.sure).forEach(function (k) { o[k] = Math.round(S.sure[k]); });
    Object.keys(S.cikis).forEach(function (k) { if (S.cikis[k]) o['c' + k] = S.cikis[k]; });
    Object.keys(S.disari).forEach(function (k) { var d = S.disari[k] + (S.uzak && S.uzak.sira == k ? (Date.now() - S.uzak.t) / 1000 : 0); if (d >= 1) o['d' + k] = Math.round(d); });
    return o;
  }
  // Sınav izi: soru ekrandayken sekmeden/uygulamadan çıkma (sayı ve süre). Öğrenciye gösterilmez; yalnız öğretmen görür.
  function uzaklas() {
    if (!S || S.bitiyor || S.uzak) return;
    var k = S.sorular[S.simdi].sira;
    S.uzak = { sira: k, t: Date.now() }; S.cikis[k] = (S.cikis[k] || 0) + 1;
    gonder(null);
  }
  function don() {
    if (!S || !S.uzak) return;
    S.disari[S.uzak.sira] = (S.disari[S.uzak.sira] || 0) + (Date.now() - S.uzak.t) / 1000; S.uzak = null;
  }
  document.addEventListener('visibilitychange', function () { if (document.hidden) uzaklas(); else if (document.hasFocus()) don(); });
  window.addEventListener('blur', uzaklas);
  window.addEventListener('focus', don);
  function gonder(sira) {   // işaret(ler)i ve süreleri sunucuya yazar; başarısızsa sonra yeniden dener
    if (!S || S.bitiyor) return Promise.resolve();
    sureTopla();
    var isler = Object.keys(S.bekleyen);
    var cagri = isler.length
      ? isler.reduce(function (p, k) { return p.then(function () { var h = S.bekleyen[k]; return rpc('lgs_isaretle', { p_token: oturum().token, p_sira: +k, p_harf: h, p_sureler: sureler() }).then(function (r) { if (S.bekleyen[k] === h) delete S.bekleyen[k]; return r; }); }); }, Promise.resolve())
      : rpc('lgs_isaretle', { p_token: oturum().token, p_sira: null, p_harf: null, p_sureler: sureler() });
    return cagri.then(function (r) {
      var u = document.getElementById('baglanti'); if (u) u.hidden = true;
      if (r && r.bitti) { bitti(); return; }
      if (r && r.kalan_sn != null) S.bitis = Date.now() + r.kalan_sn * 1000;
    }).catch(function () { var u = document.getElementById('baglanti'); if (u) u.hidden = false; });
  }
  function saatGuncelle() {
    if (!S) return;
    var kalan = (S.bitis - Date.now()) / 1000, el = document.getElementById('saat');
    if (el) { el.textContent = dakika(kalan); el.classList.toggle('az', kalan < 120); }
    if (kalan <= 0 && !S.bitiyor) bitir(true);
  }
  function sinavCiz() {
    var q = S.sorular[S.simdi], n = S.sorular.length;
    var dolu = S.sorular.filter(function (x) { return x.isaret; }).length;
    ciz('<div class="lg-sinav-ust eh-cam"><span class="lg-saat" id="saat">' + dakika((S.bitis - Date.now()) / 1000) + '</span><span class="bilgi">' + dolu + ' / ' + n + ' işaretli</span>' +
      '<button class="cl-dugme kucuk" id="bitir">Sınavı Bitir</button></div>' +
      '<div class="lg-uyari" id="baglanti" hidden>İnternet bağlantısı yok gibi; işaretlerin bağlantı gelince kaydedilecek. Sayfayı kapatma.</div>' +
      '<div class="lg-serit">' + S.sorular.map(function (x, i) { return '<button data-i="' + i + '" class="' + (x.isaret ? 'dolu' : '') + (i === S.simdi ? ' simdi' : '') + '" aria-label="Soru ' + (i + 1) + '">' + (i + 1) + '</button>'; }).join('') + '</div>' +
      '<div class="lg-soru-kart"><div class="lg-soru-ust"><b>Soru ' + (S.simdi + 1) + ' / ' + n + '</b><span>' + esc(q.kazanim_ad) + '</span></div><div class="lgs-soru">' + q.html + '</div></div>' +
      '<div class="lg-gezinti"><button class="cl-dugme ikincil" id="onceki"' + (S.simdi ? '' : ' disabled') + '>← Önceki</button>' +
      (S.simdi < n - 1 ? '<button class="cl-dugme" id="sonraki">Sonraki →</button>' : '<button class="cl-dugme petrol" id="son">Bitir ✓</button>') + '</div>');
    var kok = $app.querySelector('.lgs-soru'), sk = siklar(kok);
    sk.forEach(function (el, j) {
      var harf = 'ABCD'[j];
      if (q.isaret === harf) el.classList.add('isaret');
      el.setAttribute('role', 'button'); el.tabIndex = 0;
      el.onclick = function () {
        q.isaret = q.isaret === harf ? null : harf;   // aynı şıkka yeniden basınca işaret kalkar
        sk.forEach(function (x) { x.classList.remove('isaret'); });
        if (q.isaret) el.classList.add('isaret');
        S.bekleyen[q.sira] = q.isaret || '';
        var b = $app.querySelector('.lg-serit button[data-i="' + S.simdi + '"]'); if (b) b.classList.toggle('dolu', !!q.isaret);
        $app.querySelector('.lg-sinav-ust .bilgi').textContent = S.sorular.filter(function (x) { return x.isaret; }).length + ' / ' + n + ' işaretli';
        gonder(q.sira);
      };
      el.onkeydown = function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); el.onclick(); } };
    });
    var git = function (i) { sureTopla(); S.simdi = i; sinavCiz(); };
    [].forEach.call($app.querySelectorAll('.lg-serit button'), function (b) { b.onclick = function () { git(+b.dataset.i); }; });
    var o = document.getElementById('onceki'); if (o) o.onclick = function () { git(S.simdi - 1); };
    var s = document.getElementById('sonraki'); if (s) s.onclick = function () { git(S.simdi + 1); };
    var sb = document.getElementById('son'); if (sb) sb.onclick = function () { bitir(false); };
    document.getElementById('bitir').onclick = function () { bitir(false); };
  }
  function bitir(sureDoldu) {
    var bos = S.sorular.filter(function (x) { return !x.isaret; }).length;
    var yap = function () {
      S.bitiyor = true; clearInterval(saatZ); clearInterval(gonderZ); sureTopla();
      ciz('<p class="cl-yukleniyor">' + (sureDoldu ? 'Süre doldu; sınavın teslim ediliyor…' : 'Sınavın teslim ediliyor…') + '</p>');
      // önce bekleyen işaretler, sonra bitir
      var isler = Object.keys(S.bekleyen);
      isler.reduce(function (p, k) { return p.then(function () { var h = S.bekleyen[k]; if (h === undefined) return;   // bu arada başka gönderimle yazıldıysa
        return rpc('lgs_isaretle', { p_token: oturum().token, p_sira: +k, p_harf: h, p_sureler: null }).catch(function () {}); }); }, Promise.resolve())
        .then(function () { return rpc('lgs_bitir', { p_token: oturum().token, p_sureler: sureler() }); })
        .then(function (r) { S = null; sonucCiz(r); history.replaceState(null, '', '#/sonuc/' + r.id); })
        .catch(function () { S.bitiyor = false; ciz('<div class="cl-panel eh-cam lg-kart"><h2>Teslim edilemedi</h2><p>İnternet bağlantını kontrol et. Süre dolduysa sınavın sunucuda kendiliğinden teslim edilir; cevapların kaybolmaz.</p><div class="cl-dugmeler"><button class="cl-dugme" onclick="location.reload()">Yeniden Dene</button></div></div>'); });
    };
    if (sureDoldu) return yap();
    pencere('Sınavı bitirmek istiyor musun?', bos ? '<p><b>' + bos + ' soru boş.</b> Bitirirsen bu soruları değiştiremezsin.</p>' : '<p>Bütün soruları işaretledin. Teslim edince cevaplarını değiştiremezsin.</p>',
      [['Sorulara Dön', 'ikincil'], ['Bitir ve Teslim Et', '', yap]]);
  }
  function bitti() { clearInterval(saatZ); clearInterval(gonderZ); var id = S && S.id; S = null; location.hash = '#/sonuc/' + id; }

  // ---------- sonuç ----------
  function sonuc(id, eksik) {
    menuCiz();
    ciz('<p class="cl-yukleniyor">Sonuçların yükleniyor…</p>');
    rpc('lgs_sonuc', { p_token: oturum().token, p_set: +id }).then(function (r) {
      if (!r) { girisGoster('Oturumun sona ermiş; yeniden giriş yap.'); return; }
      if (r.hata) { location.hash = '#/'; return; }
      if (eksik && eksik.tur && !r.yeniden) return LGEksik.calis(r, eksik.tur, eksik.tema);
      sonucCiz(r);
      var k = eksik && !r.yeniden && document.getElementById('lg-eksik'); if (k) k.scrollIntoView({ block: 'center' });
    }).catch(hataGoster);
  }
  function sonucCiz(r) {
    if (r.yeniden) return yenidenCiz(r);
    var n = r.sorular.length, filtre = 'hepsi';
    var ust = '<div class="cl-baslik"><h1>Sonuçların · ' + haftaAdi(r.hafta) + '</h1></div>' +
      '<div class="cl-panel eh-cam lg-hafta"><div class="lg-puan">' + r.dogru + ' / ' + n + '<small>doğru · ' + r.yanlis + ' yanlış · ' + r.bos + ' boş · ' + sureMetni(r.sure_sn) + '</small></div>' +
      '<div class="lg-serit">' + r.sorular.map(function (q) { return '<button data-s="' + q.sira + '" class="' + (q.dogru_mu ? 'dogru' : q.isaret ? 'yanlis' : 'bos') + '">' + q.sira + '</button>'; }).join('') + '</div>' +
      '<div class="cl-dugmeler"><a class="cl-dugme ikincil" href="#/">← Yolculuğuma Dön</a></div></div>' +
      '<div class="lg-filtre"><button class="cl-dugme kucuk" data-f="hepsi">Bütün Sorular</button><button class="cl-dugme kucuk ikincil" data-f="yanlis">Yalnız Yanlış ve Boşlar</button></div>';
    var liste = function () {
      return r.sorular.filter(function (q) { return filtre === 'hepsi' || !q.dogru_mu; }).map(function (q) {
        var dr = q.dogru_mu ? '<span class="lg-durum d">✓ Doğru</span>' : q.isaret ? '<span class="lg-durum y">✗ Yanlış</span>' : '<span class="lg-durum b">Boş</span>';
        var ik = q.ikinci ? '<div class="lg-ikinci ' + (q.ikinci_dogru ? 'd' : 'y') + '">' + (q.ikinci_dogru ? '👏 İkinci denemede doğru buldun (' + q.ikinci + ').' : 'İkinci denemede de yanlış (' + q.ikinci + ').') + '</div>' : '';
        return '<div class="lg-soru-kart lg-sonuc-soru" id="s' + q.sira + '" data-sira="' + q.sira + '"><div class="lg-soru-ust"><b>Soru ' + q.sira + '</b><span>' + esc(q.kazanim_ad) + (q.sure_sn ? ' · ⏱ ' + sureMetni(q.sure_sn) : '') + '</span></div>' +
          dr + '<div class="lgs-soru">' + q.html + '</div>' + ik +
          '<div class="lg-cozum"><b>Doğru cevap: ' + esc(q.cevap) + '</b>' + (q.isaret && !q.dogru_mu ? ' · senin cevabın: ' + esc(q.isaret) : '') + '<br>' + esc(q.cozum) + '</div></div>';
      }).join('');
    };
    if (window.LGEksik) ust = ust.replace('<div class="lg-filtre">', '<div id="lg-eksik"></div><div class="lg-filtre">');
    var yenile = function () {
      ciz(ust + liste());
      if (window.LGEksik) LGEksik.kutu(document.getElementById('lg-eksik'), r);
      [].forEach.call($app.querySelectorAll('.lg-sonuc-soru'), function (k) {
        var q = r.sorular.filter(function (x) { return x.sira === +k.dataset.sira; })[0], sk = siklar(k.querySelector('.lgs-soru'));
        sk.forEach(function (el, j) { var h = 'ABCD'[j]; if (h === q.cevap) el.classList.add('dogru-sik'); else if (h === q.isaret) el.classList.add('yanlis-sik'); });
      });
      [].forEach.call($app.querySelectorAll('.lg-filtre button'), function (b) {
        b.classList.toggle('ikincil', b.dataset.f !== filtre);
        b.onclick = function () { filtre = b.dataset.f; yenile(); };
      });
      [].forEach.call($app.querySelectorAll('.lg-hafta .lg-serit button'), function (b) {
        b.onclick = function () { if (filtre !== 'hepsi' && b.classList.contains('dogru')) { filtre = 'hepsi'; yenile(); } var e = document.getElementById('s' + b.dataset.s); if (e) e.scrollIntoView({ behavior: 'smooth' }); };
      });
    };
    yenile();
  }
  function yenidenCiz(r) {
    var yl = r.sorular.filter(function (q) { return !q.dogru_mu; }), sec = {};
    ciz('<div class="cl-baslik"><h1>' + r.dogru + ' / ' + r.sorular.length + ' doğru</h1><p>Teslim edildi ✓ ' + r.yanlis + ' yanlış, ' + r.bos + ' boş.</p></div>' +
      '<div class="cl-panel eh-cam lg-hafta"><h2>Yanlışlarını bir kez daha dene</h2><p>Cevapları ve açıklamaları görmeden önce bu ' + yl.length + ' soruyu yeniden düşün. Puanın değişmez; ama ikinci denemede bulmak da öğrenmektir. 💪</p>' +
      '<div class="cl-dugmeler"><button class="cl-dugme ikincil" id="atla">Atla, Cevapları Göster</button></div></div>' +
      yl.map(function (q) {
        return '<div class="lg-soru-kart lg-sonuc-soru" data-sira="' + q.sira + '"><div class="lg-soru-ust"><b>Soru ' + q.sira + '</b><span>' + esc(q.kazanim_ad) + '</span></div>' +
          (q.isaret ? '<span class="lg-durum y">İlk cevabın yanlıştı (' + esc(q.isaret) + ')</span>' : '<span class="lg-durum b">Boş bırakmıştın</span>') + '<div class="lgs-soru">' + q.html + '</div></div>';
      }).join('') +
      '<div class="cl-dugmeler" style="justify-content:center;margin:22px 0"><button class="cl-dugme" id="kontrol">Kontrol Et ve Cevapları Gör →</button></div>');
    [].forEach.call($app.querySelectorAll('.lg-sonuc-soru'), function (k) {
      var sira = k.dataset.sira, q = yl.filter(function (x) { return String(x.sira) === sira; })[0], sk = siklar(k.querySelector('.lgs-soru'));
      sk.forEach(function (el, j) {
        var h = 'ABCD'[j];
        if (h === q.isaret) { el.style.opacity = '.45'; el.title = 'İlk cevabın'; }
        el.setAttribute('role', 'button'); el.tabIndex = 0;
        el.onclick = function () { sec[sira] = sec[sira] === h ? undefined : h; sk.forEach(function (x) { x.classList.remove('isaret'); }); if (sec[sira]) el.classList.add('isaret'); };
      });
    });
    var gonder_ = function (c) {
      ciz('<p class="cl-yukleniyor">Kontrol ediliyor…</p>');
      rpc('lgs_yeniden', { p_token: oturum().token, p_set: r.id, p_cevaplar: c }).then(sonucCiz).catch(hataGoster);
    };
    document.getElementById('atla').onclick = function () { gonder_({}); };
    document.getElementById('kontrol').onclick = function () {
      var c = {}; Object.keys(sec).forEach(function (k) { if (sec[k]) c[k] = sec[k]; });
      var eksik = yl.length - Object.keys(c).length;
      if (eksik) pencere('Emin misin?', '<p>' + eksik + ' soruda yeni bir şık seçmedin. Yine de cevapları görmek istiyor musun?</p>', [['Sorulara Dön', 'ikincil'], ['Cevapları Gör', '', function () { gonder_(c); }]]);
      else gonder_(c);
    };
  }

  // ---------- yönlendirme ----------
  function yonlendir() {
    if (S && !S.bitiyor && location.hash !== '#/sinav') { gonder(null); clearInterval(saatZ); clearInterval(gonderZ); S = null; }
    var h = location.hash || '#/';
    if (h === '#/cikis') return cikis();
    if (!oturum()) return girisGoster();
    var m = h.match(/^#\/sonuc\/(\d+)$/);
    if (m) return sonuc(m[1]);
    m = window.LGEksik && h.match(/^#\/eksik\/(\d+)(?:\/(dil|kel)\/([5-8]-\d{1,2}))?$/);   // 🎯 Eksiğini çalış (eksik.js)
    if (m) return sonuc(m[1], m[2] ? { tur: m[2], tema: m[3] } : 'kutu');
    if (h === '#/sinav') return sinav();
    return ana();
  }
  if (window.LGEksik) LGEksik.kur({ ciz: ciz, rpc: rpc, oturum: oturum, esc: esc, siklar: siklar });
  window.addEventListener('hashchange', yonlendir);
  window.addEventListener('pagehide', function () { if (S && !S.bitiyor) gonder(null); });
  yonlendir();
})();
