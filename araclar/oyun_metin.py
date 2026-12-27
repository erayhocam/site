"""oyun_aktar.py'nin metin / davranış değişiklikleri: sınıf oyunlarının tek kişilik hâli.

METIN[dosya] = [(kaynaktaki parça, sitedeki karşılığı), …]. Her parça kaynakta TAM BİR KEZ (üçüncü öğe varsa o kadar) geçmelidir;
İDK'de oyun değişirse aktarım durur ve hangi parçanın tutmadığını yazar. Oyunların "Bütün sınıf" türü tek öğrenciyle de aynı
işler (sıra hep aynı kişiye gelir); burada yalnız takım seçenekleri, kura/yoklama düğmeleri ve çoğul ifadeler çıkarılır.
"""
OYNAYAN = "${satir('👥 Oynayan öğrenci', Object.keys(o.kisi).length)}"

METIN = {
    "ortak.js": [
        # telefon / dik tablet mi (kok.css'teki koşulun aynısı)
        ("window.OY = (function () {", "window.OY = (function () {\n  const DAR = matchMedia('(max-width: 700px), (max-width: 1024px) and (orientation: portrait)');"),
        ("  return { sorulur,", "  return { dar: () => DAR.matches, sorulur,"),
        # seçim ekranı: "Kim oynasın?" yok, tek düğme; seçilecek bir şey yoksa ekran açılmaz
        ("""(secim.length + !!konular ? `${++n}. ` : '')""", """(secim.length + !!konular > 1 ? `${++n}. ` : '')"""),
        ("Konuyu seçin</h2>", "Konuyu seç</h2>"),
        ("""<h2>${no()}Kim oynasın?</h2><div class="tr-basla">${kimler.map(([k, t, a]) => `<button data-k="${k}">${esc(t)}<small>${esc(a)}</small></button>`).join('')}</div></div>`""",
         """<div class="tr-basla"><button data-k="${kimler[0][0]}">▶ Başla</button></div></div>`"""),
        ("selectedThemeIds = ['tema']; ac(); };", "selectedThemeIds = ['tema']; if (!konular && !secim.length) return basla({ kim: kimler[0][0] }); ac(); };"),
        # takım kurma, kura ve yoklama düğmeleri yok
        ("adlar: [cek, degis, baslat], geri, basla }) {", "adlar: [cek, degis, baslat], geri, basla }) {\n    return () => {};   // sitede takım yok"),
        ("""'<button data-a="yok" title="Bugün gelmeyenler">🚫 Yoklama</button><button data-a="pas" title="Sıradaki öğrenci">⏭️ Pas</button>'""", "''"),
        ("kural, dugme, renk, tek }, basla) {", "kural, dugme, renk }, basla) {\n    const tek = null;"),
        # iframe içinde: Geri tuşu siteye aittir, oyun menüsü de sitededir
        ("const ekle = () => { if (!kayit && !menude()) { kayit = true; history.pushState({ oyun: 1 }, ''); } };", "const ekle = () => {};"),
        ("${OYUNLAR.map(([baslik, L]) =>", "${[].map(([baslik, L]) =>"),
        ("'Oyun bitsin mi? Oyun menüsüne dönülecek.'", "'Oyun bitsin mi?'"),
    ],
    "kutu.js": [
        ("cubuk(o); showScreen('screen-box-game');",
         """cubuk(o); showScreen('screen-box-game'); o.dur = true;
    OY.perde(ekran, { baslik: 'Kutu Patlatma', renk: '#7e22ce', dugme: 'Başla', alt: `${o.toplam} kelime, ${zaman(o.kalan)} süre`,
      kural: [['👆', 'İngilizce kutuya, sonra Türkçesine dokun'], ['💥', 'Yan yana aynı renkler birlikte patlar'], ['⏱️', 'Süre bitmeden bütün kelimeleri bitir']] },
      () => { if (canli(o)) { o.dur = false; saat(o); playSound('select'); } });"""),
        ("'Oyunu şimdi bitirelim mi?'", "'Oyun şimdi bitsin mi?'"),
        ("""<div class="kb-toplam">${t.puan} puan</div></div>`;""", """<div class="kb-toplam">${t.puan} puan</div><button class="btn-primary" style="margin:16px 0 0" onclick="startBoxGame()">🔁 Yeniden oyna</button></div>`;"""),
        ("$('#screen-draw').append(takimBtn);", ""),
        ("'Kutu Patlatma oyunundan çıkıp kura ekranına dönmek istiyor musunuz?'", "'Oyun bitsin mi?'"),
    ],
    "patron.js": [
        ('title="Sınıfın canı"', 'title="Canın"'),
        ("""<button data-a="yok" title="Bugün gelmeyenler">🚫 Yoklama</button><button data-a="pas">⏭️ Pas</button>""", ""),
        ("'Savaşı şimdi bitirelim mi?'", "'Savaş şimdi bitsin mi?'"),
        ("zafer sınıfın!", "zafer senin!"),
        ("en az yarısını koruyun.", "en az yarısını koru."),
        ("${satir('👥 Savaşan öğrenci', `${o.katilan.size} / ${o.n}`)}", ""),
        ("""${enler ? `<div style="margin-top:12px;font-weight:900">En çok vuranlar</div>${enler}` : ''}""", ""),
    ],
    "tren.js": [
        ("<h2>1. Konuyu seçin</h2>", "<h2>Konuyu seç</h2>"),
        ("""<h2>2. Kim oynasın?</h2><div class="tr-basla"><button data-b="tek">👤 Tek makinist<small>Bütün cümleleri bir öğrenci kurar</small></button><button data-b="sinif">👥 Bütün sınıf<small>Her istasyonda sıradaki öğrenci gelir</small></button></div>""",
         """<div class="tr-basla"><button data-b="tek">▶ Başla</button></div>"""),
        ("'Seferi şimdi bitirelim mi?'", "'Sefer şimdi bitsin mi?'"),
        # telefonda vagonlar lokomotifin altında tam genişlikte durur (kok.css)
        ("const bos = tren.clientWidth - loko.offsetWidth - son.offsetWidth - 8 * (n + 1),", "const bos = tren.clientWidth - (OY.dar() ? 0 : loko.offsetWidth + son.offsetWidth) - 8 * (n + 1),"),
        ("Math.max(16, Math.min(Math.round(innerHeight * .06), Math.floor(bos / (top + n * 1.15))))", "Math.max(OY.dar() ? 11 : 16, Math.min(Math.round(innerHeight * (OY.dar() ? .032 : .06)), Math.floor(bos / (top + n * 1.15))))"),
        ("Math.round(innerHeight * .044), 14)", "Math.round(innerHeight * .044), OY.dar() ? 12 : 14)"),
        ("Son istasyona ulaştınız!", "Son istasyona ulaştın!"),
    ],
    "deste.js": [
        # öğretmen yok: önce kart çevrilir, sonra oyuncu kendisi "Bildim / Bilemedim" der
        ('data-a="yanlis">✗ Bilemedi</button>', 'data-a="yanlis">✗ Bilemedim</button>'),
        ('data-a="dogru">✓ Bildi</button>', 'data-a="dogru">✓ Bildim</button>'),
        ("<span>Bildi</span>", "<span>Bildim</span>"),
        ("if (!canli(o) || o.dur || !o.w) return; o.dur = true; isle(o);", "if (!canli(o) || o.dur || !o.w || !ekran.classList.contains('cevrik')) return; o.dur = true; isle(o);"),
        ("if (!ok || o.kim === 'sinif') { kart.classList.add('ters');", "if (o.kim === 'sinif') { kart.classList.add('ters');"),
        ("kart.classList.add('ani'); kart.classList.remove('ters');", "kart.classList.add('ani'); kart.classList.remove('ters'); ekran.classList.remove('cevrik');"),
        ("playSound('select'); kart.classList.toggle('ters');", "playSound('select'); kart.classList.toggle('ters'); if (!ekran.classList.contains('cevrik')) { ekran.classList.add('cevrik'); o.an = performance.now(); speakEnglish(o.w.en); }"),
        ("`🏆 Sınıf rekoru: ${r[1]} kart (${esc(ad(r[0]))})`", "`🏆 Rekorun: ${r[1]} kart`"),
        ("""[['🗣️', o.ters ? 'Kelimenin İngilizcesini söyle' : 'Kelimenin anlamını söyle'], ['⏱️', '60 saniyede bildiğin kadar kart topla'],""",
         """[['🗣️', o.ters ? 'İngilizcesini söyle, sonra kartı çevir' : 'Anlamını söyle, sonra kartı çevir'], ['⏱️', 'Bildiysen Bildim de: 60 saniyede kart topla'],"""),
        ("🏆 Yeni sınıf rekoru!", "🏆 Yeni rekor!"),
        ("` · Sınıf rekoru: ${once[1]} kart (${esc(ad(once[0]))})`", "` · Rekorun: ${once[1]} kart`"),
        ("'🔁 Bilemediği'", "'🔁 Bilemediğin'"),
        ("'▶️ Sıradaki öğrenci'", "'🔁 Yeniden oyna'"),
        ("'Kelime Kartı bitsin mi? Oyun menüsüne dönülecek.'", "'Oyun bitsin mi?'"),
    ],
    "parca.js": [
        ("""[k, n] = x.split(':'), [g, no] = k.split('-').map(Number), t = (window.TEMALAR || []).find(z => parseInt(z.grade) === g && z.no === no); if (!t) continue; const i = await resim(encodeURI(`../${t.path}/medya/ws/r-${n}.jpg`));""",
         """[k, n] = x.split(':'); const i = await resim(`gizli/${k}/r-${n}.jpg`);"""),
    ],
    "hata.js": [("Yeni rütbe kazandınız", "Yeni rütbe kazandın")],
    "hazine.js": [
        ("'Hedefi dolduran sınıf üç yıldız alır'", "'Hedefi doldurursan üç yıldız alırsın'"),
        ("🏆 Hazine sınıfın oldu!", "🏆 Hazine senin oldu!"),
        (OYNAYAN, ""),
    ],
    "balon.js": [
        # "Sıradaki öğrenci · Hazırım" bekleyişi tek kişide gereksiz: soru hemen gelir (balon yine 5 saniye sonra şişer)
        ("cubuk(o); balonCiz(o); const st = oynayan(o);\n", "cubuk(o); balonCiz(o); const st = oynayan(o); if (!o.T) return sor(o);\n"),
        ("patlamadan ${N} soruyu bitirin", "patlamadan ${N} soruyu bitir"),
        (OYNAYAN, ""),
    ],
    "merdiven.js": [
        # "Sınıfa sor" yerine "İkinci şans": ilk yanlış sayılmaz, şık silinir
        ("sor: ['🙋', 'Sınıfa sor']", "sor: ['🍀', 'İkinci şans']"),
        ("""`<p>${o.T ? 'Takım arkadaşları parmakla göstersin:' : 'Sınıf parmakla göstersin:'} <b>A 1 · B 2 · C 3 · D 4</b></p>`""", """'<p>🍀 Bu soruda ilk yanlışın sayılmaz</p>'"""),
        ("|| o.silinen.includes(i)) return; o.asama = 'cevap';",
         "|| o.silinen.includes(i)) return;\n    if (o.soruyor && o.sik[i] !== (o.s ? o.s.correct : o.w)) { o.soruyor = false; o.silinen.push(i); b.classList.add('silindi'); playSound('fail'); yardimCiz(o); ucanYazi(sahne, '🍀 Bir daha dene', 'arti'); return; }\n    o.asama = 'cevap';"),
        ("o.silinen = karistir([0, 1, 2, 3].filter(i => i !== d)).slice(0, 2);", "o.silinen = [...o.silinen, ...karistir([0, 1, 2, 3].filter(i => i !== d && !o.silinen.includes(i))).slice(0, 2 - o.silinen.length)];"),
        ("🏆 Sınıf zirveye çıktı!", "🏆 Zirveye çıktın!"),
        ("`🪜 Sınıf ${k}. basamakta`", "`🪜 ${k}. basamağa çıktın`"),
        ("'Merdivenin başındayız'", "'Merdivenin başındasın'"),
        (OYNAYAN, ""),
        ("""<button class="btn-success" style="margin:16px 0 0" onclick="chooseGameMode('merdiven')">🪜 Yeni oyun</button></div>`""", "</div>`"),
    ],
    "sifre.js": [
        ("'Her denemeyi sıradaki öğrenci yazar'", "'Kelimeyi yaz, Dene düğmesine bas'"),
        (OYNAYAN, ""),
    ],
    "kule.js": [
        ("const isimOf = (o) => OY.kisaAd(oynayan(o), o.T ? [...o.T[0].uye, ...o.T[1].uye] : students.filter(s => s.class === currentClass));", "const isimOf = (o) => o.w.en;   // katın üstünde bilinen kelime yazar"),
        ("Sınıfın kulesi ${K.kat} kat", "Kulen ${K.kat} kat oldu"),
        (OYNAYAN, ""),
    ],
    "grup.js": [
        ("OY.sigdir(s, tavan, 15)", "OY.sigdir(s, tavan, OY.dar() ? 10 : 15)"),
        ("'Zor: neyin grubu olduğunu da siz bulun'", "'Zor: neyin grubu olduğunu da sen bul'"),
        ("'Her denemeyi sıradaki öğrenci yapar'", "'Yanlış dörtlü bir hak götürür'"),
        (OYNAYAN, ""),
    ],
    "kacis.js": [
        ("'Acele etmeden çözün'", "'Acele etmeden çöz'"),
        ("'Süre bitmeden çıkın'", "'Süre bitmeden çık'"),
        ("🚪 Kapı açıldı, çıktınız!", "🚪 Kapı açıldı, çıktın!"),
        (OYNAYAN, ""),
    ],
}
ALINMAZ = ("halat", "fetih", "tellme", "tellme_ui")   # yalnız takım / sınıfla oynanan oyunlar
# Oynanan ekranda kalmaması gereken sözler (takım ve kura kodu sitede çalışmaz, o satırlar sayılmaz)
SINIFCA = r"[Ss]ınıf(ça|ın |a sor)|öğrenci|Öğrenci|öğretmen|Yoklama|parmakla|zirveye çıkın|bitirelim"
