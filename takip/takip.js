/* 🌍 erayhocam.com/takip/ — dışarıdan velinin takip başvurusu (22.12.2026). Sunucu: odev-kutu/src/takip.mjs (/api/takip/…). */
(function () {
  'use strict';
  var TS_SITE = '';   // Cloudflare Turnstile site anahtarı: teacher/hesap ile aynı; boşsa kutu gösterilmez
  var yerel = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  var API = (yerel ? 'http://localhost:3000' : 'https://odev.erayhocam.com') + '/api/takip';
  var E = document.getElementById('basvuru'), $ = function (s) { return E.querySelector(s); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function istek(yol, govde) {
    return fetch(API + yol, { method: govde ? 'POST' : 'GET', headers: govde ? { 'Content-Type': 'application/json' } : {}, body: govde ? JSON.stringify(govde) : undefined })
      .then(function (r) { return r.json(); }).catch(function () { return { msg: 'Bağlantı kurulamadı. İnternetinizi denetleyip yeniden deneyin.' }; });
  }
  function tekEkran(html) { document.getElementById('tkTanitim').hidden = true; E.innerHTML = html; window.scrollTo(0, 0); }
  var tsKimlik = null;
  function tsKoy() {
    if (!TS_SITE) return;
    function ciz() { tsKimlik = window.turnstile.render($('.tc-ts'), { sitekey: TS_SITE, language: 'tr', appearance: 'interaction-only' }); }
    if (window.turnstile) return ciz();
    var s = document.createElement('script'); s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'; s.onload = ciz; document.head.appendChild(s);
  }

  function form() {
    E.innerHTML = '<h1>Başvuru formu</h1><form id="f" novalidate>' +
      '<label class="tc-alan" for="veli">Adınız ve soyadınız<input id="veli" maxlength="80" required autocomplete="name"></label>' +
      '<label class="tc-alan" for="eposta">E-posta adresiniz<input id="eposta" type="email" maxlength="200" required autocomplete="email"><small>Giriş bilgileri bu adrese gelir.</small></label>' +
      '<label class="tc-alan" for="cocuk">Çocuğunuzun adı<input id="cocuk" maxlength="40" required autocomplete="off"><small>Soyadı ve okulu gerekmez.</small></label>' +
      '<fieldset><legend>Çocuğunuzun sınıfı</legend><div class="tk-sinif">' + [5, 6, 7, 8].map(function (n) { return '<label><input type="radio" name="sinif" value="' + n + '">' + n + '. sınıf</label>'; }).join('') + '</div></fieldset>' +
      '<label class="tc-kutu"><input type="checkbox" id="veliyim"><span>Çocuğun velisiyim (annesi, babası ya da yasal temsilcisiyim).</span></label>' +
      '<label class="tc-kutu"><input type="checkbox" id="riza"><span><a href="/kvkk/#takip" target="_blank" rel="noopener">Aydınlatma metnini</a> okudum. Çocuğumun adının, sınıfının ve sitedeki çalışma kayıtlarının tutulmasına; giriş bilgilerinin e-postayla (Zoho Mail, AB) gönderilmesine açık rıza veriyorum.</span></label>' +
      '<div class="tc-ts"></div><button type="submit" class="tc-dugme">Başvur</button><p class="tc-hata" role="alert"></p>' +
      '<p class="tc-ac" style="font-size:.88em;margin-top:10px">Kaydın silinmesini istediğiniz zaman size gelen e-postayı yanıtlamanız yeterlidir.</p></form>';
    tsKoy();
    $('#f').addEventListener('submit', function (ev) {
      ev.preventDefault();
      var d = $('button[type=submit]'), h = $('.tc-hata'), s = $('[name=sinif]:checked'), eposta = $('#eposta').value.trim(); h.textContent = '';
      d.disabled = true;
      istek('/basvur', { veli: $('#veli').value, eposta: eposta, cocuk: $('#cocuk').value, sinif: s ? +s.value : 0, veliyim: $('#veliyim').checked, riza: $('#riza').checked,
        ts: TS_SITE && window.turnstile && tsKimlik != null ? window.turnstile.getResponse(tsKimlik) : '' }).then(function (j) {
        d.disabled = false;
        if (j.ok) return tekEkran('<h1>📬 Son bir adım kaldı</h1><p><b>' + esc(j.eposta) + '</b> adresine bir bağlantı gönderdik. Başvurunuzun Eray Hoca’ya ulaşması için o bağlantıya tıklayın.</p>' +
          '<p class="tc-ac">E-posta birkaç dakika içinde gelmezse istenmeyen (spam) klasörüne bakın. Bu adresle daha önce başvurduysanız yeni e-posta gelmez; eski e-postalarınıza bakın.</p>');
        if (j.error === 'dolu') return dolu();
        if (TS_SITE && window.turnstile && tsKimlik != null) window.turnstile.reset(tsKimlik);
        h.textContent = j.msg || 'Başvuru gönderilemedi.';
        var alan = $('#' + (j.error === 'sinif' ? 'f [name=sinif]' : j.error)); if (alan && alan.focus) alan.focus();
      });
    });
  }
  function dolu() { E.innerHTML = '<h1>Şu an yer yok</h1><p>Takip sistemindeki yerler doldu. Daha sonra yeniden bakabilirsiniz.</p><p>Dersler, kelimeler, alıştırmalar ve sınavlar başvurmadan da açık.</p><a class="tc-dugme" href="/">Siteye git</a>'; }

  var islem = new URLSearchParams(location.search).get('islem'), t = new URLSearchParams(location.hash.slice(1)).get('t');
  if (islem === 'dogrula' && t) {
    history.replaceState(null, '', location.pathname);   // bağlantıdaki anahtar adres çubuğunda kalmasın
    tekEkran('<p>Doğrulanıyor…</p>');
    istek('/dogrula', { t: t }).then(function (j) {
      if (!j.ok) return tekEkran('<h1>Bağlantı açılamadı</h1><p>' + esc(j.msg || 'Birazdan yeniden deneyin.') + '</p><a class="tc-dugme" href="/takip/">Başvuru sayfası</a>');
      if (j.onay) return tekEkran('<h1>✅ Başvurunuz onaylı</h1><p>Giriş bilgilerini e-postanıza gönderdik.</p><a class="tc-dugme" href="/">Ana sayfadan giriş yapın</a>');
      tekEkran('<h1>✅ Başvurunuz Eray Hoca’ya ulaştı</h1><p><b>' + esc(j.cocuk) + '</b> için başvurunuzu Eray Hoca inceleyecek. Onaylayınca öğrenci numarası ve PIN e-postanıza gelir; sizin yapmanız gereken başka bir şey yok.</p><a class="tc-dugme" href="/">Bu arada siteyi gezin</a>');
    });
  } else istek('/durum').then(function (j) { if (j.ok && !j.acik) dolu(); else form(); });
})();
