/* erayhocam.com/ogretmen — öğrencilerin Alıştırmalar (/calisma) kayıtları (şifreli). Oturum yalnız bu sekmede (sessionStorage), 12 saat. */
(function () {
  'use strict';
  var API = '/veli/rest/v1/rpc/';
  var ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoiYW5vbiIsImlzcyI6ImVyYXlob2NhbSIsImlhdCI6MTc5NjA2NjU2MH0.zo8FpRf7swAfQ19V5SXvr9QWpNpVpmifSR4d9TmI5tM';   // herkese açık anahtar
  var $app = document.getElementById('uygulama'), $menu = document.getElementById('menu');
  var token = null; try { token = sessionStorage.getItem('eh-og-token'); } catch (e) {}
  var TEMA = {}, OGRENCI = [], sinifFiltre = 'hepsi', siralama = 'son';
  var ETK = { kart: 'Kelime kartları', 'en-tr': 'İngilizce → Türkçe', 'tr-en': 'Türkçe → İngilizce', dinle: 'Dinle ve seç', yaz: 'Yazarak öğren', kagit: 'Çalışma kâğıdı', gramer: 'Dil bilgisi (hızlı kontrol)', pdf: '📄 Kâğıdı PDF olarak kaydetti' };

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function rpc(fn, g) {
    return fetch(API + fn, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: ANON, Authorization: 'Bearer ' + ANON }, body: JSON.stringify(g || {}) })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); }).then(function (t) { return t ? JSON.parse(t) : null; });
  }
  function tarih(z) {
    if (!z) return '—';
    var d = new Date(z), simdi = new Date(), fark = (simdi - d) / 86400000;
    var saat = d.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
    if (fark < 1 && d.getDate() === simdi.getDate()) return 'Bugün ' + saat;
    if (fark < 2) return 'Dün ' + saat;
    return d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' }) + ' ' + saat;
  }
  function ogeAdi(k) {
    var t = TEMA[k.tema]; if (!t) return k.oge;
    if (k.etkinlik === 'kagit' || k.etkinlik === 'pdf') { var s = t.kagitlar.filter(function (x) { return x.id === k.oge; })[0]; return s ? s.baslik + (s.ad ? ' · ' + s.ad : '') : k.oge; }
    if (k.etkinlik === 'gramer') { var g = (t.gramer || [])[+String(k.oge).replace('g', '')]; return g ? g.tr : k.oge; }
    if (k.oge === 'hepsi') return 'Karışık tekrar';
    var c = t.kategoriler[+String(k.oge).replace('k', '')]; return c ? c.cat : k.oge;
  }
  function temaAdi(kod) { var t = TEMA[kod]; return t ? t.sinif + '. sınıf · T' + t.no + ' ' + t.title : kod; }
  function oturumBitti() { token = null; try { sessionStorage.removeItem('eh-og-token'); } catch (e) {} girisGoster('Oturum süresi doldu; yeniden giriş yap.'); }
  function menuCiz() {
    $menu.innerHTML = token ? '<a href="#" id="m-sifre" class="eh-gizle-dar">Şifre değiştir</a><a href="#" id="m-cik" class="eh-vurgu">Çıkış</a>' : '';
    if (!token) return;
    document.getElementById('m-cik').onclick = function (e) { e.preventDefault(); rpc('ogretmen_cikis', { p_token: token }).catch(function () {}); token = null; try { sessionStorage.removeItem('eh-og-token'); } catch (x) {} menuCiz(); girisGoster(); };
    document.getElementById('m-sifre').onclick = function (e) { e.preventDefault(); sifreGoster(); };
  }

  function girisGoster(mesaj) {
    menuCiz();
    $app.innerHTML = '<form class="cl-panel eh-cam" id="gf" style="max-width:420px;margin:40px auto 0" novalidate><h2>Öğretmen girişi</h2>' +
      '<p>Öğrencilerin alıştırma kayıtlarını görmek için şifreni gir.</p>' +
      '<label class="cl-alan"><span>Şifre</span><input id="gs" type="password" autocomplete="current-password"></label>' +
      '<div id="gh" class="cl-hata"' + (mesaj ? '' : ' hidden') + '>' + esc(mesaj || '') + '</div>' +
      '<div class="cl-dugmeler"><button class="cl-dugme" id="gb" type="submit">Giriş</button></div></form>';
    document.getElementById('gs').focus();
    document.getElementById('gf').onsubmit = function (e) {
      e.preventDefault();
      var s = document.getElementById('gs').value, h = document.getElementById('gh'), b = document.getElementById('gb');
      if (!s) return; b.disabled = true;
      rpc('ogretmen_giris', { p_sifre: s }).then(function (r) {
        if (r && r !== 'kilit') { token = r; try { sessionStorage.setItem('eh-og-token', r); localStorage.setItem('eh-sayma', '1'); } catch (x) {} menuCiz(); return ana(); }
        h.textContent = r === 'kilit' ? 'Çok fazla hatalı deneme. 15 dakika sonra yeniden dene.' : 'Şifre hatalı.'; h.hidden = false;
      }).catch(function () { h.textContent = 'Bağlantı kurulamadı.'; h.hidden = false; }).then(function () { b.disabled = false; });
    };
  }

  function sifreGoster() {
    $app.innerHTML = '<form class="cl-panel eh-cam" id="sf" style="max-width:420px;margin:30px auto 0" novalidate><h2>Şifre değiştir</h2>' +
      '<label class="cl-alan"><span>Şu anki şifre</span><input id="s1" type="password" autocomplete="current-password"></label>' +
      '<label class="cl-alan"><span>Yeni şifre (en az 12 karakter)</span><input id="s2" type="password" autocomplete="new-password"></label>' +
      '<label class="cl-alan"><span>Yeni şifre (tekrar)</span><input id="s3" type="password" autocomplete="new-password"></label>' +
      '<div id="sh" class="cl-hata" hidden></div><div class="cl-dugmeler"><button class="cl-dugme" type="submit">Kaydet</button><a class="cl-dugme ikincil" href="#" id="sg">Vazgeç</a></div></form>';
    document.getElementById('sg').onclick = function (e) { e.preventDefault(); ana(); };
    document.getElementById('sf').onsubmit = function (e) {
      e.preventDefault();
      var a = document.getElementById('s1').value, b = document.getElementById('s2').value, c = document.getElementById('s3').value, h = document.getElementById('sh');
      if (b.length < 12) { h.textContent = 'Yeni şifre en az 12 karakter olmalı.'; h.hidden = false; return; }
      if (b !== c) { h.textContent = 'Yeni şifreler aynı değil.'; h.hidden = false; return; }
      rpc('ogretmen_sifre_degistir', { p_token: token, p_eski: a, p_yeni: b }).then(function (ok) {
        if (ok) { $app.innerHTML = '<div class="cl-panel eh-cam" style="max-width:420px;margin:30px auto 0"><h2>Şifre değişti ✓</h2><div class="cl-dugmeler"><a class="cl-dugme" href="#" id="dn">Devam</a></div></div>'; document.getElementById('dn').onclick = function (x) { x.preventDefault(); ana(); }; }
        else { h.textContent = 'Şu anki şifre hatalı ya da oturum süresi doldu.'; h.hidden = false; }
      });
    };
  }

  function ana() {
    $app.innerHTML = '<p class="cl-yukleniyor">Yükleniyor…</p>';
    return Promise.all([fetch('/calisma/veri/temalar.json?v=2').then(function (r) { return r.json(); }), rpc('ogretmen_ozet', { p_token: token })]).then(function (r) {
      r[0].forEach(function (t) { TEMA[t.kod] = t; });
      if (r[1] === null) return oturumBitti();
      OGRENCI = r[1]; liste();
    }).catch(function () { $app.innerHTML = '<p class="cl-yukleniyor">Yüklenemedi. Sayfayı yenile.</p>'; });
  }

  function liste() {
    var siniflar = Array.from(new Set(OGRENCI.map(function (o) { return o.sinif; }).filter(Boolean))).sort();
    if (OGRENCI.some(function (o) { return !o.sinif; })) siniflar.push('diger');
    var l = OGRENCI.filter(function (o) { return sinifFiltre === 'hepsi' || (sinifFiltre === 'diger' ? !o.sinif : o.sinif === sinifFiltre); });
    l.sort(function (a, b) {
      if (siralama === 'ad') return String(a.ad).localeCompare(String(b.ad), 'tr');
      if (siralama === 'kayit') return (b.kayit || 0) - (a.kayit || 0);
      if (siralama === 'ort') return (b.ort || -1) - (a.ort || -1);
      if (siralama === 'pdf') return (b.pdf || 0) - (a.pdf || 0);
      return String(b.son || '').localeCompare(String(a.son || ''));
    });
    var calisan = l.filter(function (o) { return o.kayit > 0; }).length, hafta = l.filter(function (o) { return o.hafta > 0; }).length;
    var toplam = l.reduce(function (s, o) { return s + (o.kayit || 0); }, 0);
    $app.innerHTML = '<div class="cl-baslik"><h1>Alıştırma takibi</h1><p>Öğrencilerin kelime etkinlikleri ve çalışma kâğıtları. Bir öğrenciye dokun, ayrıntısını gör.</p></div>' +
      '<div class="og-ozet"><div class="eh-cam"><b>' + calisan + '</b><span>çalışmış öğrenci</span></div><div class="eh-cam"><b>' + hafta + '</b><span>bu hafta çalışan</span></div>' +
      '<div class="eh-cam"><b>' + toplam + '</b><span>toplam etkinlik</span></div><div class="eh-cam"><b>' + l.length + '</b><span>öğrenci</span></div></div>' +
      '<div class="og-filtre">' + ['hepsi'].concat(siniflar).map(function (s) { return '<button data-s="' + esc(s) + '" class="' + (s === sinifFiltre ? 'on' : '') + '">' + (s === 'hepsi' ? 'Bütün sınıflar' : s === 'diger' ? 'Sınıfı belirsiz' : esc(s)) + '</button>'; }).join('') +
      '<button id="son-btn">🕒 Son etkinlikler</button><button id="ziy-btn">📈 Ziyaretler</button><button id="ana-btn">📊 Sınav analizi</button></div>' +
      '<div class="og-kutu eh-cam"><table class="og-tablo"><thead><tr><th data-o="ad">Öğrenci</th><th>Sınıf</th><th data-o="son">Son çalışma</th><th>Bu hafta</th><th data-o="kayit">Toplam</th><th data-o="ort">Ort. başarı</th><th>Tema</th><th data-o="pdf" title="Kâğıt üzerinde çalışmak için PDF olarak kaydettiği çalışma kâğıdı sayısı">📄 PDF</th></tr></thead><tbody>' +
      l.map(function (o) {
        return '<tr class="tik" data-no="' + esc(o.no) + '"><td><b>' + esc(o.ad) + '</b> <span class="sol">' + esc(o.no) + '</span></td><td>' + (esc(o.sinif) || '<span class="sol">—</span>') + '</td><td>' + tarih(o.son) + '</td>' +
          '<td>' + (o.hafta || '') + '</td><td>' + (o.kayit || '') + '</td><td>' + (o.ort != null ? '%' + o.ort : '') + '</td><td>' + (o.tema_sayisi || '') + '</td><td>' + (o.pdf || '') + '</td></tr>';
      }).join('') + '</tbody></table></div>';
    $app.querySelectorAll('.og-filtre button[data-s]').forEach(function (b) { b.onclick = function () { sinifFiltre = b.dataset.s; liste(); }; });
    $app.querySelectorAll('th[data-o]').forEach(function (th) { th.onclick = function () { siralama = th.dataset.o; liste(); }; });
    $app.querySelectorAll('tr.tik').forEach(function (tr) { tr.onclick = function () { ogrenci(tr.dataset.no); }; });
    document.getElementById('son-btn').onclick = sonEtkinlikler;
    document.getElementById('ziy-btn').onclick = function () { ziyaretler(30); };
    document.getElementById('ana-btn').onclick = function () { analiz(); };
  }

  // ---------- 📊 sınav analizi (deneme + kazanım takip + yazılı; hesap sunucuda: ogretmen_sinav_analizi) ----------
  var ANALIZ = null, analizSube = 'hepsi';
  function sayi(n) { if (n == null || n === '') return '—'; var v = Math.round(Number(n) * 100) / 100; return String(v).replace('.', ','); }
  function analiz(sube) {
    if (sube) analizSube = sube;
    if (!ANALIZ) {
      $app.innerHTML = '<p class="cl-yukleniyor">Yükleniyor…</p>';
      return rpc('ogretmen_sinav_analizi', { p_token: token }).then(function (a) {
        if (a === null) return oturumBitti();
        ANALIZ = a; analiz();
      }).catch(function () { $app.innerHTML = '<p class="cl-yukleniyor">Yüklenemedi. Sayfayı yenile.</p>'; });
    }
    var A = ANALIZ, S = analizSube, hep = S === 'hepsi';
    var secili = function (x) { return hep || x.sube === S; };
    var kutu = function (baslik, alt, ic) { return '<div class="og-kutu eh-cam" style="padding:16px 18px"><h3 style="margin:0;color:var(--eh-lacivert)">' + baslik + '</h3>' +
      (alt ? '<p class="sol" style="margin:4px 0 10px;font-size:13px">' + alt + '</p>' : '') + ic + '</div>'; };
    var bos = '<p class="sol">Bu şube için veri yok.</p>';
    var renk = function (y) { return y >= 85 ? '#16a34a' : y >= 70 ? '#0d9488' : y >= 50 ? '#f59e0b' : '#e11d48'; };

    // 1) denemeler: şube ortalamaları (10 soru; okul ortalamasıyla)
    var D = A.denemeler.filter(secili), denHtml = bos;
    if (D.length) {
      var gruplar = {}; D.forEach(function (d) { (gruplar[d.id] = gruplar[d.id] || []).push(d); });
      denHtml = '<table class="og-tablo"><thead><tr><th>Deneme</th><th>Şube</th><th>Giren</th><th>Ort. net</th><th style="width:38%">10 net üzerinden</th><th>Okul ort.</th></tr></thead><tbody>' +
        Object.keys(gruplar).map(function (id) {
          return gruplar[id].map(function (d, i) {
            var ust = d.okul_ort != null && d.ort != null ? (Number(d.ort) >= Number(d.okul_ort) ? 'color:#16a34a' : 'color:#e11d48') : '';
            return '<tr><td>' + (i ? '' : '<b>' + esc(d.ad || id) + '</b>' + (d.tarih ? '<div class="sol" style="font-size:12px">' + esc(d.tarih) + '</div>' : '')) + '</td><td>' + esc(d.sube) + '</td>' +
              '<td class="sol">' + d.giren + '/' + d.mevcut + '</td><td><b style="' + ust + '">' + sayi(d.ort) + '</b></td><td>' + cubuk(Math.max(0, Number(d.ort) || 0), 10, 'var(--eh-petrol)') + '</td><td class="sol">' + sayi(d.okul_ort) + '</td></tr>';
          }).join('');
        }).join('') + '</tbody></table>';
    }

    // 2) en çok yanlış/boş bırakılan konular (tüm şubelerde aynı konu birleştirilir)
    var K = {}, KL;
    A.konular.filter(function (x) { return secili(x) && !/belirtilmemi/i.test(x.konu); }).forEach(function (x) {   // "Konusu karnede belirtilmemiş soru" konu değil
      var a = x.kaynak + '|' + x.sinav + '|' + x.konu, k = K[a] || (K[a] = { konu: x.konu, kaynak: x.kaynak, sinav: x.sinav, hatali: 0, ogrenci: 0, subeler: [] });
      k.hatali += x.hatali; k.ogrenci += x.ogrenci; if (k.subeler.indexOf(x.sube) < 0) k.subeler.push(x.sube);
    });
    KL = Object.keys(K).map(function (a) { return K[a]; }).filter(function (k) { return k.ogrenci >= 3; })
      .sort(function (a, b) { return b.hatali / b.ogrenci - a.hatali / a.ogrenci || b.hatali - a.hatali; }).slice(0, 20);
    var konuHtml = KL.length ? KL.map(function (k) {
      var y = Math.round(100 * k.hatali / k.ogrenci);
      return '<div style="margin:12px 0"><div style="display:flex;justify-content:space-between;gap:10px;font-size:14px"><span>' + esc(k.konu) +
        ' <span class="sol" style="font-size:12px">· ' + (k.kaynak === 'deneme' ? '🧪 ' : '📝 ') + esc(k.sinav) + (hep ? ' · ' + esc(k.subeler.join(', ')) : '') + '</span></span>' +
        '<b style="white-space:nowrap">%' + y + ' <span class="sol" style="font-weight:600;font-size:12px">(' + k.hatali + '/' + k.ogrenci + ')</span></b></div>' + cubuk(y, 100, renk(100 - y)) + '</div>';
    }).join('') : bos;

    // 3) yazılı kazanımları (dönem raporu): şube ortalaması, en zayıftan
    var R = {}, RL;
    A.rapor.filter(secili).forEach(function (x) { var a = x.kod + '|' + x.ad, r = R[a] || (R[a] = { ad: x.ad, kod: x.kod, top: 0, n: 0 }); r.top += Number(x.ort) * x.n; r.n += x.n; });
    RL = Object.keys(R).map(function (a) { var r = R[a]; r.ort = Math.round(r.top / r.n); return r; }).sort(function (a, b) { return a.ort - b.ort; });
    var raporHtml = RL.length ? RL.map(function (r) {
      return '<div style="margin:12px 0"><div style="display:flex;justify-content:space-between;gap:10px;font-size:14px"><span>' + esc(r.ad) + ' <span class="sol" style="font-size:12px">· ' + esc(r.kod || '') + ' · ' + r.n + ' öğrenci</span></span>' +
        '<b>%' + r.ort + '</b></div>' + cubuk(r.ort, 100, renk(r.ort)) + '</div>';
    }).join('') : bos;

    // 4) dikkat edilmesi gereken öğrenciler
    var DK = A.dikkat.filter(secili);
    var dikkatHtml = DK.length ? '<table class="og-tablo"><thead><tr><th>Öğrenci</th><th>Şube</th><th>Neden</th><th>Son netler</th></tr></thead><tbody>' + DK.map(function (o, i) {
      var n = [];
      if (o.son_katilmadi) n.push('<span class="cl-rozet">son denemeye katılmadı</span>');
      if (o.son_bos) n.push('<span class="cl-rozet">İngilizce bölümünü boş bıraktı</span>');
      if (o.son_net != null && o.onceki_net != null && o.son_net - o.onceki_net <= -2) n.push('<span class="cl-rozet">neti düştü: ' + sayi(o.onceki_net) + ' → ' + sayi(o.son_net) + '</span>');
      var netler = (o.liste || []).map(function (e) { return e.katildi ? sayi(e.net) : '<span class="sol">—</span>'; }).join(' · ');
      return '<tr class="tik" data-i="' + i + '"><td><b>' + esc(o.ad) + '</b> <span class="sol">' + esc(o.no) + '</span></td><td>' + esc(o.sube) + '</td><td>' + n.join(' ') + '</td><td style="white-space:nowrap">' + netler + '</td></tr>' +
        '<tr class="og-ac" data-i="' + i + '" hidden><td colspan="4" style="background:rgba(255,255,255,.55)">' + (o.liste || []).map(function (e) {
          return '<div style="display:flex;justify-content:space-between;gap:10px;padding:3px 0"><span>' + esc(e.ad) + '</span><b>' + (e.katildi ? sayi(e.net) + ' net' : '<span class="sol">girmedi</span>') + '</b></div>';
        }).join('') + '</td></tr>';
    }).join('') + '</tbody></table>' : '<p class="sol">Bu şubede dikkat gerektiren bir durum yok.</p>';

    var hz = A.hazirlanma ? new Date(A.hazirlanma) : null;
    $app.innerHTML = '<nav class="cl-yol"><a href="#" id="geri">‹ Bütün öğrenciler</a></nav>' +
      '<div class="cl-baslik"><h1>Sınav analizi</h1><p>Deneme sınavları, kazanım takip (optik) sınavları ve yazılı kazanımları. Yalnız siz görürsünüz' +
      (hz ? ' · ' + hz.toLocaleString('tr-TR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) + ' itibarıyla' : '') + '.</p></div>' +
      '<div class="og-filtre">' + ['hepsi'].concat(A.subeler || []).map(function (s) { return '<button data-a="' + esc(s) + '" class="' + (s === S ? 'on' : '') + '">' + (s === 'hepsi' ? 'Bütün şubeler' : esc(s)) + '</button>'; }).join('') +
      '<button id="yenile-btn">↻ Yenile</button></div>' +
      kutu('🧪 Denemelerde şubeler', 'İngilizce bölümü (10 soru) net ortalaması, denemeye girenlere göre. Yeşil: okul ortalamasının üstü, kırmızı: altı.', denHtml) +
      '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(340px,1fr));gap:16px">' +
      kutu('❗ En çok yanlış ya da boş bırakılan konular', 'O konudan soru gelen öğrencilerin yüzde kaçı en az bir soruda yanlış/boş bıraktı (en az 3 öğrenci). 🧪 deneme · 📝 kazanım takip sınavı.', konuHtml) +
      kutu('📘 Yazılı kazanımları', 'Dönem raporundaki kazanım başarısının şube ortalaması, en zayıftan.', raporHtml) + '</div>' +
      kutu('👀 Dikkat edilmesi gereken öğrenciler', 'Son denemeye katılmayanlar, son denemede İngilizce bölümünü boş bırakanlar ve katıldığı son iki denemede neti 2 ya da daha çok düşenler. Satıra dokununca bütün denemeleri açılır.', dikkatHtml);
    document.getElementById('geri').onclick = function (e) { e.preventDefault(); liste(); };
    document.getElementById('yenile-btn').onclick = function () { ANALIZ = null; analiz(); };
    $app.querySelectorAll('.og-filtre button[data-a]').forEach(function (b) { b.onclick = function () { analiz(b.dataset.a); }; });
    $app.querySelectorAll('tr.tik[data-i]').forEach(function (tr) { tr.onclick = function () { var x = $app.querySelector('tr.og-ac[data-i="' + tr.dataset.i + '"]'); if (x) x.hidden = !x.hidden; }; });
  }

  // Çalışma kâğıdı: puan ilk denemeye göre; ayrıca kaç soruyu bitirdiği ve kaç hatalı deneme yaptığı
  function kagitAyrinti(k) {
    if (k.etkinlik !== 'kagit') return '';
    var a = k.ayrinti || {}, tam = a.tamamlanan != null ? a.tamamlanan : k.dogru, hata = a.hatali != null ? a.hatali : k.yanlis;
    return '<div class="sol" style="font-size:12px;margin-top:2px">' + (tam >= k.toplam ? 'hepsi tamamlandı' : tam + '/' + k.toplam + ' tamamlandı') +
      (hata ? ' · <span style="color:#b91c1c">' + hata + ' hatalı deneme</span>' : ' · hatasız') +
      (a.cevap_goruldu ? ' · <span style="color:#b45309" title="Öğrenci bu kâğıdın cevaplarına daha önce bakmıştı; sonra temizleyip yeniden çözdü">👁 cevaplar önceden görülmüştü</span>' : '') + '</div>';
  }

  function satirlar(kayitlar, adli) {
    return '<div class="og-kutu eh-cam"><table class="og-tablo"><thead><tr><th>Zaman</th>' + (adli ? '<th>Öğrenci</th>' : '') + '<th>Tema</th><th>Etkinlik</th><th>Bölüm</th><th>Sonuç</th>' + (adli ? '' : '<th>Yanlış kelimeler</th>') + '</tr></thead><tbody>' +
      kayitlar.map(function (k) {
        var p = k.toplam ? Math.round(100 * k.dogru / k.toplam) : 0;
        return '<tr><td class="sol">' + tarih(k.zaman) + '</td>' + (adli ? '<td>' + esc(k.ad || k.no) + '</td>' : '') + '<td>' + esc(temaAdi(k.tema)) + '</td><td>' + esc(ETK[k.etkinlik] || k.etkinlik) + '</td>' +
          '<td>' + esc(ogeAdi(k)) + '</td><td>' + (k.etkinlik === 'pdf' ? '<span class="sol">indirdi (kâğıt üzerinde çalışmak için)</span>' :
          (k.etkinlik === 'kagit' ? '<span class="sol" style="font-size:12px">ilk denemede </span>' : '') +
          '<b>' + k.dogru + '/' + k.toplam + '</b> <span class="cl-rozet ' + (p >= 80 ? 'iyi' : p >= 50 ? 'orta' : '') + '">%' + p + '</span>' + kagitAyrinti(k)) + '</td>' +
          (adli ? '' : '<td class="og-kelimeler">' + esc(k.ayrinti && k.ayrinti.yanlis ? k.ayrinti.yanlis.join(', ') : '') + '</td>') + '</tr>';
      }).join('') + '</tbody></table></div>';
  }

  function ogrenci(no) {
    var o = OGRENCI.filter(function (x) { return x.no === no; })[0] || { ad: no };
    $app.innerHTML = '<p class="cl-yukleniyor">Yükleniyor…</p>';
    rpc('ogretmen_ogrenci', { p_token: token, p_no: no }).then(function (k) {
      if (k === null) return oturumBitti();
      $app.innerHTML = '<nav class="cl-yol"><a href="#" id="geri">‹ Bütün öğrenciler</a></nav>' +
        '<div class="cl-baslik"><h1>' + esc(o.ad) + '</h1><p>' + esc(o.sinif || '') + ' · Okul no ' + esc(no) + ' · ' + k.length + ' etkinlik</p></div>' +
        (k.length ? satirlar(k, false) : '<div class="cl-panel eh-cam" style="margin-top:16px">Bu öğrenci henüz giriş yapıp çalışmadı.</div>');
      document.getElementById('geri').onclick = function (e) { e.preventDefault(); liste(); };
    });
  }

  function sonEtkinlikler() {
    $app.innerHTML = '<p class="cl-yukleniyor">Yükleniyor…</p>';
    rpc('ogretmen_son', { p_token: token }).then(function (k) {
      if (k === null) return oturumBitti();
      $app.innerHTML = '<nav class="cl-yol"><a href="#" id="geri">‹ Bütün öğrenciler</a></nav><div class="cl-baslik"><h1>Son etkinlikler</h1><p>Bütün öğrencilerin en yeni 300 etkinliği.</p></div>' +
        (k.length ? satirlar(k, true) : '<div class="cl-panel eh-cam" style="margin-top:16px">Henüz kayıt yok.</div>');
      document.getElementById('geri').onclick = function (e) { e.preventDefault(); liste(); };
    });
  }

  // ---------- ziyaretler (görünmeyen sayaç) ----------
  var SAYFA_AD = [[/^\/$/, 'Ana sayfa'], [/^\/veli\/?$/, 'Veli Portalı'], [/^\/sinav\/odev/, 'Ödev Gönder'], [/^\/sinav\/?(#\/?)?$/, 'Sınava Hazırlık · giriş'],
    [/^\/sinav\/#\/sinav\//, 'Sınava Hazırlık · deneme'], [/^\/sinav\//, 'Sınava Hazırlık'], [/^\/ingilizce\/?$/, 'Konu Anlatımları · ana liste'], [/^\/ingilizce\/\d-sinif\/?$/, 'Konu Anlatımları · sınıf'], [/^\/ingilizce\/\d-sinif\/[^/]+\/?$/, 'Konu Anlatımları · tema (kelime listesi)'], [/^\/ingilizce\//, 'Konu Anlatımları · dil bilgisi konusu'], [/^\/calisma\/?(#\/?)?$/, 'Alıştırmalar · giriş'],
    [/^\/calisma\/#\/s/, 'Alıştırmalar · sınıf/tema seçimi'], [/^\/calisma\/#\/t\/[^/]+\/(oyun|kagit|gramer)$/, 'Alıştırmalar · tema sekmesi'],
    [/^\/calisma\/#\/t\/[^/]+\/ks\//, 'Çalışma kâğıdı'], [/^\/calisma\/#\/t\/[^/]+\/g\//, 'Dil bilgisi (eski bağlantı)'], [/^\/calisma\/#\/t\/[^/]+\/k\//, 'Kelime çalışması'],
    [/^\/calisma\/#\/t\//, 'Alıştırmalar · tema'], [/^\/calisma/, 'Alıştırmalar']];
  var KAYNAK_AD = { google: '🔎 Google', bing: '🔎 Bing', yandex: '🔎 Yandex', duckduckgo: '🔎 DuckDuckGo', whatsapp: '💬 WhatsApp', instagram: '📷 Instagram',
    facebook: '👥 Facebook', youtube: '▶️ YouTube', x: '𝕏 X (Twitter)', telegram: '✈️ Telegram', eba: '🏫 EBA', dogrudan: '🔗 Doğrudan (adres yazıldı / bağlantıya tıklandı)',
    'eski-veli-portali': '↪️ Eski veli portalı adresi', 'eski-sinav-sitesi': '↪️ Eski sınav sitesi adresi' };
  var OYUN_AD = { box: 'Kutu Patlatma', penalty: 'Penaltı Ligi', boss: 'Patron Savaşı', train: 'Cümle Treni', piece: 'Eksik Parça', detective: 'Hata Avcısı' };
  function sayfaAdi(yol) {
    var m = /\/oyun\/([a-z]+)$/.exec(yol); if (m) return '🎮 ' + (OYUN_AD[m[1]] || m[1]);
    for (var i = 0; i < SAYFA_AD.length; i++) if (SAYFA_AD[i][0].test(yol)) return SAYFA_AD[i][1];
    return yol;
  }
  function cubuk(deger, enCok, renk) {
    return '<div style="height:8px;border-radius:99px;background:rgba(28,53,99,.08);overflow:hidden;margin-top:4px"><i style="display:block;height:100%;width:' +
      (enCok ? Math.max(2, Math.round(100 * deger / enCok)) : 0) + '%;background:' + (renk || 'var(--eh-petrol)') + '"></i></div>';
  }
  function satirCubuk(ad, deger, enCok, renk, ek) {
    return '<div style="margin:10px 0"><div style="display:flex;justify-content:space-between;gap:10px;font-size:14px"><span>' + esc(ad) + '</span><b>' + (ek || deger) + '</b></div>' + cubuk(deger, enCok, renk) + '</div>';
  }
  function ziyaretler(gun) {
    gun = gun || 30;
    $app.innerHTML = '<p class="cl-yukleniyor">Yükleniyor…</p>';
    rpc('ogretmen_ziyaret', { p_token: token, p_gun: gun }).then(function (z) {
      if (z === null) return oturumBitti();
      var grup = {};
      (z.sayfalar || []).forEach(function (s) { var a = sayfaAdi(s.yol); grup[a] = (grup[a] || 0) + s.goruntuleme; });
      var sayfalar = Object.keys(grup).map(function (a) { return [a, grup[a]]; }).sort(function (a, b) { return b[1] - a[1]; });
      var gunler = z.gunler || [], enGun = Math.max.apply(null, [1].concat(gunler.map(function (g) { return g.ziyaretci; })));
      var kay = z.kaynaklar || [], enKay = Math.max.apply(null, [1].concat(kay.map(function (k) { return k.ziyaretci; })));
      var cih = z.cihazlar || [], topCih = cih.reduce(function (s, c) { return s + c.ziyaretci; }, 0) || 1;
      var saat = {}; (z.saatler || []).forEach(function (s) { saat[s.saat] = s.goruntuleme; });
      var enSaat = Math.max.apply(null, [1].concat(Object.keys(saat).map(function (k) { return saat[k]; })));
      var bos = '<p class="sol">Henüz veri yok.</p>';
      var kutu = function (baslik, ic) { return '<div class="og-kutu eh-cam" style="padding:16px 18px"><h3 style="margin:0 0 6px;color:var(--eh-lacivert)">' + baslik + '</h3>' + ic + '</div>'; };
      $app.innerHTML = '<nav class="cl-yol"><a href="#" id="geri">‹ Bütün öğrenciler</a></nav>' +
        '<div class="cl-baslik"><h1>Ziyaretler</h1><p>Sitede görünmez; kişi tanınmaz. Öğretmen girişi yapılan bu cihaz sayılmıyor.</p></div>' +
        '<div class="og-filtre">' + [7, 30, 90].map(function (g) { return '<button data-g="' + g + '" class="' + (g === gun ? 'on' : '') + '">Son ' + g + ' gün</button>'; }).join('') + '</div>' +
        '<div class="og-ozet"><div class="eh-cam"><b>' + z.bugun.ziyaretci + '</b><span>bugün ziyaretçi</span></div><div class="eh-cam"><b>' + z.bugun.goruntuleme + '</b><span>bugün sayfa görüntüleme</span></div>' +
        '<div class="eh-cam"><b>' + z.toplam.ziyaretci + '</b><span>' + gun + ' günde ziyaretçi*</span></div><div class="eh-cam"><b>' + z.toplam.goruntuleme + '</b><span>' + gun + ' günde görüntüleme</span></div></div>' +
        '<p class="cl-not" style="margin:8px 4px 0">* Aynı cihaz her gün yeniden sayılır (kişiyi tanımamak için).</p>' +
        kutu('Günlere göre ziyaretçi', gunler.length ? '<div style="display:flex;align-items:flex-end;gap:3px;height:140px;margin-top:10px">' + gunler.map(function (g) {
            return '<div title="' + esc(g.gun) + ': ' + g.ziyaretci + ' ziyaretçi, ' + g.goruntuleme + ' görüntüleme" style="flex:1;min-width:4px;height:' + Math.max(3, Math.round(130 * g.ziyaretci / enGun)) +
              'px;border-radius:5px 5px 2px 2px;background:linear-gradient(180deg,var(--eh-petrol),var(--eh-petrol-koyu))"></div>';
          }).join('') + '</div><div class="sol" style="display:flex;justify-content:space-between;font-size:12px;margin-top:6px"><span>' + esc(gunler[0].gun) + '</span><span>' + esc(gunler[gunler.length - 1].gun) + '</span></div>' : bos) +
        '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:16px">' +
        kutu('Nereden geldiler?', kay.length ? kay.map(function (k) {
          var ad = KAYNAK_AD[k.kaynak] || (k.kaynak.indexOf('diger:') === 0 ? '🌐 ' + k.kaynak.slice(6) : k.kaynak);
          return satirCubuk(ad, k.ziyaretci, enKay, 'var(--eh-bronz)');
        }).join('') : bos) +
        kutu('En çok açılan bölümler', sayfalar.length ? sayfalar.slice(0, 15).map(function (s) { return satirCubuk(s[0], s[1], sayfalar[0][1]); }).join('') : bos) +
        kutu('Cihaz', (cih.length ? cih.map(function (c) {
          var ad = { telefon: '📱 Telefon', tablet: '📟 Tablet', bilgisayar: '💻 Bilgisayar' }[c.cihaz] || c.cihaz || '—';
          return satirCubuk(ad, c.ziyaretci, topCih, 'var(--eh-mor)', '%' + Math.round(100 * c.ziyaretci / topCih));
        }).join('') : bos) +
          '<h3 style="margin:18px 0 8px;color:var(--eh-lacivert)">Saatlere göre</h3><div style="display:flex;align-items:flex-end;gap:2px;height:70px">' +
          Array.apply(null, Array(24)).map(function (_, s) { var v = saat[s] || 0;
            return '<div title="' + s + ':00 — ' + v + ' görüntüleme" style="flex:1;height:' + Math.max(2, Math.round(66 * v / enSaat)) + 'px;border-radius:3px;background:' + (v ? 'var(--eh-mor)' : 'rgba(28,53,99,.08)') + '"></div>'; }).join('') +
          '</div><div class="sol" style="display:flex;justify-content:space-between;font-size:11px;margin-top:4px"><span>00</span><span>06</span><span>12</span><span>18</span><span>23</span></div>') +
        '</div>';
      document.getElementById('geri').onclick = function (e) { e.preventDefault(); liste(); };
      $app.querySelectorAll('.og-filtre button[data-g]').forEach(function (b) { b.onclick = function () { ziyaretler(+b.dataset.g); }; });
    });
  }

  menuCiz();
  if (token) ana(); else girisGoster();
})();
