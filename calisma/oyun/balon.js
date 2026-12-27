/* Eray Hocam · Games — 🎈 Patlayan Balon (2026-12-27, yeni oyun). Stil: balon.css
   · İki takım: balon sırayla iki takımın elindedir ve durmadan şişer. Kelimeyi bilen balonu karşıya gönderir, bilemeyende kalır ve daha çok şişer.
     Balon kimin elinde patlarsa sayıyı öteki takım alır; 3 sayı alan kazanır. Patlama anı her turda değişir ve görünen boydan tam anlaşılmaz.
   · Bütün sınıf: üç balon var. Her soruda kuranın sıradaki öğrencisi; bilince balonun havası iner, bilemeyince ve zaman geçtikçe şişer. Bütün sorular bitene kadar balonları koru.
     Her öğrenciye en az 12 saniye kalır: havası çok olan balon, sıra değişince o kadar iner. Yanlışın cezası büyüktür: okumadan basmak kâr getirmez (denendi).
   · Balon yalnız soru ekrandayken, okuma süresinden sonra şişer (takım 2,5 sn, sınıf 5 sn); cevap gösterilirken ve yoklama açıkken durur.
     Tur başında ve sınıfça oyunda "Hazırım" beklenir; turun içinde balon hızla el değiştirir, bu yüzden altı oyuncu da tahtanın önünde durur.
   · Resimler (yoksa çizim): balon/sahne.jpg */
(function () {
  if (!window.THEME_GAMES) return;
  const { $, esc, el, ad, bekle, yerTorbasi, temaKelimeleri, secenekler, ucanYazi, parcacik, yildiz, resim, orta, salla, satir, TAKIM, takimKart } = OY;
  const SAYI = 3, EN_AZ = 22, EN_COK = 45, CEZA = 5;             // takım: balon 22–45 saniyelik soru süresinde patlar, yanlış 5 saniye ekler
  const BALON = 3, SURE = 40, INER = 55, OKUMA = 5, OKUMA_T = 2.5, EN_COK_HAVA = 100 - 7 * 100 / SURE;   // sınıf: hava 100 olunca patlar, SURE saniyede dolar; yeni öğrenci en çok EN_COK_HAVA ile başlar (5 + 7 = 12 sn)
  const siser = (N) => (N <= 13 ? 50 : N <= 17 ? 45 : N <= 21 ? 35 : 32);                               // yanlışın eklediği hava: uzun oyunda daha az, yıldız her sınıfta aynı zorlukta
  const RENK = ['#16a34a', '#facc15', '#f97316', '#e11d48'];
  const ekran = OY.yeniEkran('screen-balon', `<div class="kb-ust"></div><div class="bl-sahne"><div class="bl-zemin"></div><div class="bl-taraf k"></div><div class="bl-taraf m"></div><div class="bl-olcek"><i></i></div>
    <div class="bl-balon"><svg viewBox="0 0 200 270"><path class="ip" d="M100 224q-16 16 0 28t0 18" fill="none" stroke="#5b6080" stroke-width="4"/><path class="gv" d="M100 8c50 0 84 38 84 92 0 56-46 102-84 116-38-14-84-60-84-116C16 46 50 8 100 8z"/><path class="gv" d="M88 226l12-14 12 14q-12 6-24 0z"/><path d="M58 46q-22 20-22 52" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="13" stroke-linecap="round"/></svg></div></div><div class="bl-alt"><div class="bl-hazir"></div><div class="pt-soru"></div></div>`);
  const ust = $('.kb-ust', ekran), sahne = $('.bl-sahne', ekran), balon = $('.bl-balon', ekran), taraf = [$('.bl-taraf.k', ekran), $('.bl-taraf.m', ekran)], olcek = $('.bl-olcek i', ekran), alt = $('.bl-alt', ekran), hazirEl = $('.bl-hazir', ekran), soruEl = $('.pt-soru', ekran);
  let O = null, saat = null; const canli = (o) => o === O && !o.bitti;
  resim('balon/sahne.jpg').then(i => { if (i) { $('.bl-zemin', ekran).replaceChildren(i); sahne.classList.add('resimli'); } });

  const takimAc = OY.takimKur({ id: 'screen-balon-kur2', baslik: 'Patlayan Balon: iki takım', acik: 'Kelimeyi bilen, şişen balonu karşı takıma gönderir. Altı oyuncu da tahtanın önünde dursun.',
    adlar: ['generateBalonTeamsAuto', 'replaceSingleBalonStudent', 'startBalonMatch'], geri: 'screen-balon-kur', basla: (k, m) => basla({ ...kur.secilen(), kim: 'takim', T: [k, m] }) });
  const kur = OY.kurulum({ mod: 'balon', baslik: 'Patlayan Balon', renk: '#be185d', secim: [{ ad: 'yon', baslik: 'Soru', L: [['en', 'İngilizce kelime', 'Türkçesi seçilir'], ['tr', 'Türkçe kelime', 'İngilizcesi seçilir']] }],
    kimler: [['sinif', '👥 Bütün sınıf', 'Üç balonu birlikte koruyun'], ['takim', '🔴🔵 İki takım', 'Balon elinde patlarsa sayı rakibin']], basla: (s) => (s.kim === 'takim' ? takimAc() : basla(s)) });

  const oynayan = (o) => (o.T ? o.T[o.sira].uye[o.T[o.sira].i % 3] : o.st);
  function cubuk(o) {
    if (o.T) {
      const kart = (t) => { const T = o.T[t]; return takimKart(t, T.sayi, { L: T.uye, hepsi: [...o.T[0].uye, ...o.T[1].uye], simdi: T.uye[T.i % 3] }, !o.bitti && o.sira === t, 'balon sende'); };
      ust.innerHTML = `<button data-a="cik">🎮 Oyunlar</button>${kart(0)}<div class="kb-say">${SAYI} sayı<small>alan kazanır</small></div>${kart(1)}<button class="kb-son" data-a="bitir">Bitir</button>`;
      taraf.forEach((d, t) => { const T = o.T[t]; d.innerHTML = T.uye.map((s, i) => `<div class="${o.sira === t && i === T.i % 3 ? 'simdi' : ''}"><img src="${avatarOf(s)}" alt=""><b>${esc(OY.kisaAd(s, [...o.T[0].uye, ...o.T[1].uye]))}</b></div>`).join(''); d.querySelectorAll('b').forEach(b => OY.sigdir(b, Math.round(Math.max(16, Math.min(26, innerHeight * .025))), 11)); });
    } else {
      ust.innerHTML = `<button data-a="cik">🎮 Oyunlar</button>${OY.kimKart(o.st)}<div class="kb-say bl-can">${'🎈'.repeat(o.can)}<s>${'🎈'.repeat(BALON - o.can)}</s></div><div class="kb-say">Soru ${Math.min(o.no, o.N)}<small>/ ${o.N}</small></div>${OY.YOK_PAS}<button class="kb-son" data-a="bitir">Bitir</button>`;
      taraf.forEach(d => { d.innerHTML = ''; });
    }
    sahne.dataset.sira = o.T ? TAKIM.k[o.sira] : '';
  }
  // görünen boy: takımda patlama anını ele vermez (en geç patlama süresine göre), sınıfta havanın kendisi
  const oran = (o) => (o.T ? Math.min(1, o.hava / EN_COK) : Math.min(1, o.hava / 100));
  function balonCiz(o) { const p = oran(o), k = p < .35 ? 0 : p < .6 ? 1 : p < .82 ? 2 : 3; balon.style.setProperty('--b', (.42 + p * .58).toFixed(3)); balon.style.setProperty('--rk', RENK[k]); balon.dataset.k = k; olcek.style.width = p * 100 + '%'; olcek.style.background = RENK[k]; }
  OY.ustDugme(ust, () => O, 'Patlayan Balon şimdi bitsin mi?', { bitir: (o) => bitir(o), pas: (o) => { if (o.asama !== 'hazir' && o.asama !== 'soru') return; playSound('select'); OY.siradaki(o); o.asama = 'hazir'; hazir(o); } });

  function basla({ kim, yon, T }) {
    const hepsi = temaKelimeleri(); if (!hepsi.length) return alert('Bu temada kelime bulunamadı!');
    if (!T && !OY.ogrenci()) return;
    lastGameMode = 'balon'; resetSessionHardWords(); if (O) O.bitti = true; clearInterval(saat);
    const N = Math.max(10, Math.min(26, EGKura.gelenler().length)), ilk = Math.random() < .5 ? 0 : 1;
    const o = O = { kim, yon, ters: yon === 'tr', hepsi, kaynak: OY.kelimeKaynagi(hepsi), yer: yerTorbasi(), kisi: {}, bitti: false, asama: 'perde', hava: 0, no: 0, N, can: BALON, dogru: 0, yanlis: 0, yetismeyen: 0, gecen: 0, seri: 0, enSeri: 0, w: null,
      T: T ? T.map(uye => ({ uye, i: 0, sayi: 0, dogru: 0, yanlis: 0 })) : null, ilk, sira: ilk, tur: 1, st: T ? null : currentStudent, katilan: new Set(T ? [] : [currentStudent.id]) };
    fitil(o); $('.bl-pat', ekran)?.remove(); ekran.classList.toggle('takim', !!T); alt.classList.remove('sor'); hazirEl.innerHTML = ''; soruEl.innerHTML = ''; balon.classList.remove('patladi'); cubuk(o); balonCiz(o); showScreen('screen-balon');
    OY.perde(ekran, { baslik: 'Patlayan Balon', renk: '#be185d', dugme: 'Başla', alt: T ? `🎲 Balon <span style="color:${TAKIM.koyu[ilk]}">${TAKIM.ad[ilk]}</span> tarafında başlıyor` : `${N} soru, ${BALON} balon`,
      kural: T ? [['🧍', 'Altı oyuncu da tahtanın önünde dursun'], ['✅', 'Bilen, balonu karşıya gönderir'], ['💥', `Elinde patlarsa rakip 1 sayı alır; ${SAYI} sayı alan kazanır`]] : [['🎈', `Balon, soru geldikten ${OKUMA} saniye sonra şişmeye başlar`], ['✅', 'Doğru cevap havasını indirir, yanlış şişirir'], ['💥', `Üç balon da patlamadan ${N} soruyu bitir`]] },
      () => { if (!canli(o)) return; if (!T) EGKura.basladi(); playSound('select'); yeniSoru(o); hazir(o); });
    let once = performance.now();
    saat = setInterval(() => {
      if (!canli(o)) return clearInterval(saat); const s = performance.now(), dt = Math.min(.3, (s - once) / 1000); once = s;
      if (o.asama !== 'soru' || $('#eg-yok')) return; o.gecen += dt; if (o.gecen > (o.T ? OKUMA_T : OKUMA)) o.hava += o.T ? dt : dt * 100 / SURE; balonCiz(o); if (o.hava >= o.sinir) patla(o);
    }, 100);
  }
  const fitil = (o) => { o.hava = 0; o.sinir = o.T ? EN_AZ + Math.random() * (EN_COK - EN_AZ) : 100; };
  function yeniSoru(o) { o.w = o.kaynak.al(); o.sik = secenekler(o.w, o.hepsi, o.yer()); if (!o.T) o.no++; }

  // öğrenci hazır olana kadar balon durur; soru "Hazırım"dan sonra görünür
  function hazir(o) {
    if (!canli(o)) return; o.asama = 'hazir'; if (!o.T) o.hava = Math.min(o.hava, EN_COK_HAVA); alt.classList.remove('sor'); cubuk(o); balonCiz(o); const st = oynayan(o); if (!o.T) return sor(o);
    hazirEl.className = 'bl-hazir ' + (o.T ? TAKIM.k[o.sira] : ''); hazirEl.innerHTML = `<img src="${avatarOf(st)}" alt=""><div><small>${o.T ? `Tur ${o.tur} · balon ${TAKIM.ad[o.sira]} tarafında` : 'Sıradaki öğrenci'}</small><b>${esc(ad(st))}</b></div><button>🎈 Hazırım</button>`;
    $('button', hazirEl).onclick = () => { if (canli(o) && o.asama === 'hazir') { playSound('select'); sor(o); } };
  }
  function sor(o) {
    if (!canli(o)) return; cubuk(o); alt.classList.add('sor'); OY.kelimeSor(soruEl, o, oynayan(o), { ters: o.ters, sinif: o.T ? 'ht-' + TAKIM.k[o.sira] : '' }, (b, i) => cevap(o, b, i)); OY.kilit(soruEl); o.gecen = 0; o.asama = 'soru';
  }
  async function cevap(o, b, i) {
    if (!canli(o) || o.asama !== 'soru') return; o.asama = 'cevap'; const ok = OY.kelimeCevap(soruEl, b, i, o, oynayan(o)); o[ok ? 'dogru' : 'yanlis']++; o.seri = ok ? o.seri + 1 : 0; o.enSeri = Math.max(o.enSeri, o.seri); playSound(ok ? 'success' : 'fail');
    if (o.T) {
      const T = o.T[o.sira]; T[ok ? 'dogru' : 'yanlis']++; T.i++;
      if (ok) { await bekle(500); if (!canli(o)) return; o.sira = 1 - o.sira; playSound('pop'); cubuk(o); await bekle(900); }   // balon karşıya geçer
      else { o.hava += CEZA; balonCiz(o); salla(balon, 14); ucanYazi(balon, 'Balon sende kaldı', 'eksi'); if (o.hava >= o.sinir) { await bekle(500); return canli(o) && patla(o); } await bekle(1900); }
      if (!canli(o)) return; yeniSoru(o); return sor(o);
    }
    o.hava = Math.max(0, o.hava + (ok ? -INER : siser(o.N))); balonCiz(o); ucanYazi(balon, ok ? '💨 Havası indi' : 'Balon şişti', ok ? 'arti' : 'eksi'); if (!ok) salla(balon, 14);
    if (o.hava >= 100) { await bekle(500); return canli(o) && patla(o); } await bekle(ok ? 1300 : 2100); ilerle(o);
  }
  function ilerle(o) { if (!canli(o)) return; if (o.no >= o.N) return bitir(o); OY.siradaki(o); yeniSoru(o); hazir(o); }
  async function patla(o) {
    const yarim = o.asama === 'soru'; o.asama = 'patladi'; playSound('blast'); parcacik(balon, balon.style.getPropertyValue('--rk'), 46); balon.classList.add('patladi'); salla(sahne, 16); const g = el('bl-pat', '<b>PAT!</b>'); sahne.append(g);
    if (yarim) { soruEl.classList.add('kapali'); soruEl.querySelectorAll('.pt-sik')[o.sik.indexOf(o.w)].classList.add('dogru'); o.yetismeyen++; o.oynadi = true; o.kisi[oynayan(o).id] ||= { d: 0, y: 0 }; o.kaynak.yanlis(o.w); }   // yetişmeyen soru yanlış sayılmaz: doğrusu görünür, kelime sonra yeniden gelir
    if (o.T) { o.T[1 - o.sira].sayi++; if (yarim) o.T[o.sira].i++; cubuk(o); } else { o.can--; cubuk(o); }
    await bekle(2300); g.remove(); if (!canli(o)) return;
    if (o.T ? o.T.some(t => t.sayi >= SAYI) : !o.can || o.no >= o.N) return bitir(o);
    fitil(o); balon.classList.remove('patladi');
    if (o.T) { o.tur++; o.sira = o.tur % 2 ? o.ilk : 1 - o.ilk; yeniSoru(o); hazir(o); } else ilerle(o);
  }

  function bitir(o) {
    if (o.bitti) return; o.bitti = true; clearInterval(saat); playSound('victory');
    if (o.T) {
      const [a, b] = o.T, g = a.sayi === b.sayi ? -1 : a.sayi > b.sayi ? 0 : 1;
      return OY.sonuc(OY.takimRapor({ T: o.T, g, kisi: o.kisi, alt: `Sayılar: ${a.sayi} – ${b.sayi}`, puan: o.T.map(x => `${x.sayi} sayı, ${x.dogru} doğru`),
        dugme: '<button class="btn-primary" style="margin:12px 8px 0 0" onclick="startBalonMatch()">🔁 Rövanş</button><button class="btn-success" style="margin:12px 0 0" onclick="chooseGameMode(\'balon\')">🎈 Yeni oyun</button>' }));
    }
    const say = o.dogru + o.yanlis + o.yetismeyen, tam = o.no >= o.N && o.can > 0 && o.asama !== 'hazir' && o.asama !== 'soru', y = tam ? o.can : 0;
    OY.sonuc(`<div class="kb-rapor">${tam || !o.can ? yildiz(y) : ''}<div style="font-size:1.7em;font-weight:900;color:${tam ? '#15803d' : '#1f2340'}">${tam ? (o.can === BALON ? '🏆 Hiç balon patlamadı!' : `🎈 ${o.can} balon kurtuldu!`) : o.can ? 'Oyun bitirildi' : '💥 Üç balon da patladı'}</div><div style="color:#5b6080;margin-bottom:10px">${tam ? 'Kalan her balon bir yıldız.' : o.can ? `${o.can} balon sağlam kaldı. Yıldız için bütün sorular bitmeli.` : `${say}. soruda son balon da patladı.`}</div>
      <table>${satir('✅ Doğru', o.dogru)}${satir('❌ Yanlış', o.yanlis)}${o.yetismeyen ? satir('⏰ Yetişmeyen', o.yetismeyen) : ''}${satir('🔥 En uzun seri', o.enSeri)}${satir('❓ Sorulan soru', `${say} / ${o.N}`)}</table><button class="btn-primary" style="margin:16px 8px 0 0" onclick="EGBalon.yine()">🔁 Yeni balonlar</button><button class="btn-success" style="margin:16px 0 0" onclick="chooseGameMode('balon')">⚙️ Seçimi değiştir</button></div>`);
  }
  window.confirmExitBalon = function () {
    if (O && !O.bitti && !confirm('Patlayan Balon bitsin mi? Oyun menüsüne dönülecek.')) return;
    if (O) O.bitti = true; clearInterval(saat); showScreen('screen-game-selection');
  };
  window.EGBalon = { durum: () => O, yine: () => basla({ kim: 'sinif', yon: O?.yon || 'en' }) };
})();
