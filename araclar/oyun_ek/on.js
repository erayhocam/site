/* erayhocam.com — Oyunlar, 1/2: oyunun ana betiğinden ÖNCE çalışır.
   oyun.html?t=<sınıf>-<tema>&g=<oyun>&ad=<oyuncu adı>  → o temanın verisi (/calisma/veri/<t>/oyunlar.js → window.THEME_GAMES) yüklenir.
   Öğretmen profili ve öğrenci listesi yoktur; hiçbir sonuç sunucuya gönderilmez. */
(function () {
  document.write('<link rel="stylesheet" href="/calisma/fonts/fonts.css"><link rel="stylesheet" href="skins.css?v=2"><script src="skins.js?v=2"><\/script>');
  var q = new URLSearchParams(location.search);
  var kod = (q.get('t') || '').replace(/[^0-9-]/g, '');
  var p = kod.split('-').map(Number);
  window.EG = { grade: p[0], no: p[1], tema: null, kod: kod };

  // oyunun localStorage anahtarları sitenin kendi anahtarlarıyla karışmasın
  var KEYS = /^(vocab_game_|penalty_)/;
  var P = Storage.prototype, gi = P.getItem, si = P.setItem, ri = P.removeItem;
  var map = function (s, k) { return s === window.localStorage && KEYS.test(k) ? 'eh-oyun:' + k : k; };
  P.getItem = function (k) { return gi.call(this, map(this, k)); };
  P.setItem = function (k, v) { return si.call(this, map(this, k), v); };
  P.removeItem = function (k) { return ri.call(this, map(this, k)); };

  window.ErayDepo = { yaz: function () {} };   // kura turu sitede tutulmaz (son.js)

  // oyuncu rozeti: adın baş harfi, renkli daire
  var cache = {};
  var COLORS = ['#3d8aa6', '#d39a55', '#5a63b0', '#2b6f88', '#a8722f', '#1c3563', '#26a69a', '#ec407a'];
  window.avatarOf = function (st) {
    if (!st) return 'maskot/dancing.svg';
    var ad = String(st.name || '?').trim() || '?';
    if (cache[ad]) return cache[ad];
    var parts = ad.split(/\s+/);
    var ini = (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toLocaleUpperCase('tr');
    var h = 0; for (var i = 0; i < ad.length; i++) h = (h * 31 + ad.charCodeAt(i)) >>> 0;
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="' + COLORS[h % COLORS.length] + '"/>' +
      '<text x="50" y="50" dy=".35em" text-anchor="middle" font-family="Segoe UI,Arial,sans-serif" font-size="' + (ini.length > 1 ? 40 : 50) + '" font-weight="700" fill="#fff">' + ini + '</text></svg>';
    return (cache[ad] = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg));
  };

  if (p[0] && p[1]) document.write('<script src="/calisma/veri/' + kod + '/oyunlar.js?v=2"><\/script><script src="/calisma/oyun-ses/' + kod + '.js?v=1"><\/script>');
})();
