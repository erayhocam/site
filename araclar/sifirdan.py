"""🌱 Sıfırdan İngilizce (/sifirdan-ingilizce/): okul öğrencisi olmayan yetişkinler için başlangıç yolu (25.12.2026).
Yeni içerik üretmez: "Video Dersler"deki 12 serinin 64 videosunu kolaydan zora 18 durağa dizer; her durakta konu anlatımı ve kelime grubu bağlantısı.
Sıra kuralı: bir videoda geçen zaman, o duraktan önce öğretilmiş olmalı (ör. did / will geçen soru videoları geçmiş ve gelecek zamandan sonra).
Hitap "siz". Sınıf adı yazılmaz (bağlanan sayfalarda yazar; SSS'de açıklanır). İşaretler yalnız cihazda: localStorage eh-sifirdan.

Önizleme: python -X utf8 araclar/sifirdan.py   → sifirdan-ingilizce/ yazar. seo_sayfalar.py main() yaz()'ı çağırır (site haritası)."""
import hashlib, json, os, shutil, sys

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
YOL = "/sifirdan-ingilizce/"
I = "/ingilizce/"

# (bölüm adı, alt satır, [duraklar]); durak: ad, İngilizce kalıp, örnekler, videolar [(seri, [no])], okuma [(ad, yol)], kelime [(tema, grup, ad)]
BOLUMLER = [
    ("İlk cümleler", "Kendinizi ve çevrenizdekileri anlatın", [
        dict(ad="Ben, sen, o: kendinizi tanıtın", en="I am · you are · she is",
             ornek=[("I am Ayşe. I am from Türkiye.", "Ben Ayşe. Türkiye'denim."), ("He is my friend.", "O benim arkadaşım.")],
             video=[("zamirler", [1])],
             oku=[("Olmak fiili: am / is / are", I + "5-sinif/school-life/olmak-fiili-am-is-are/")],
             kelime=[("6-6", "Countries & Nationalities", "Ülkeler ve milliyetler")]),
        dict(ad="Benim, senin, Ali'nin", en="my · your · Ali's · Whose?",
             ornek=[("This is my sister.", "Bu benim kız kardeşim."), ("Is this Ali's car?", "Bu Ali'nin arabası mı?")],
             video=[("zamirler", [3, 4])],
             oku=[("Sahiplik eki: 's", I + "5-sinif/family-life/sahiplik-eki-s/")],
             kelime=[("5-4", "Family Members", "Aile bireyleri")]),
        dict(ad="Var, yok, kaç tane?", en="There is · There are",
             ornek=[("There are two rooms in the house.", "Evde iki oda var."), ("Is there a bank near here?", "Buraya yakın bir banka var mı?")],
             video=[("miktar", [1, 2])],
             oku=[("Evde ve şehirde neler var?", I + "5-sinif/life-in-the-neighbourhood-and-city/evde-ve-sehirde-neler-var-there-is-are/")],
             kelime=[("5-5", "Parts of the House", "Evin bölümleri"), ("5-5", "Furniture & Objects", "Mobilya ve eşyalar")]),
        dict(ad="Yapabilirim, yapabilir misiniz?", en="can · can't",
             ornek=[("I can swim, but I can't ski.", "Yüzebilirim ama kayak yapamam."), ("Can you help me?", "Bana yardım edebilir misiniz?")],
             video=[("modallar", [1])],
             oku=[("Yapabilirim, yapamam: can", I + "5-sinif/school-life/yapabilirim-yapamam-can/")],
             kelime=[("5-1", "Activities", "Etkinlikler")]),
    ]),
    ("Günlük hayat", "Her gün yaptıklarınızı ve sevdiklerinizi söyleyin", [
        dict(ad="Her gün ne yaparsınız?", en="I work · she works",
             ornek=[("I get up at seven.", "Yedide kalkarım."), ("Do you drink coffee?", "Kahve içer misiniz?")],
             video=[("genis-zaman", [1, 2, 3, 4])],
             oku=[("Geniş zaman: günlük rutinler", I + "5-sinif/personal-life/genis-zaman-gunluk-rutinler/")],
             kelime=[("5-3", "Daily Routines & Activities", "Günlük rutinler"), ("5-2", "Telling the Time", "Saat söyleme")]),
        dict(ad="Ne sıklıkla?", en="always · sometimes · never",
             ornek=[("I usually walk to work.", "İşe genellikle yürüyerek giderim."), ("How often do you cook?", "Ne sıklıkla yemek yaparsınız?")],
             video=[("siklik-zarflari", [1, 2, 3, 4])],
             oku=[("Sıklık zarfları ve How often", I + "5-sinif/personal-life/siklik-zarflari-ve-how-often/")],
             kelime=[("5-2", "Days of the Week", "Haftanın günleri")]),
        dict(ad="Soru kelimeleri", en="What? · Where? · How old?",
             ornek=[("Where is the station?", "İstasyon nerede?"), ("What time is it?", "Saat kaç?")],
             video=[("soru-kelimeleri", [1, 3, 4, 5])],
             oku=[("Soru kelimeleri", I + "6-sinif/school-life/soru-kelimeleri/")],
             kelime=[("5-5", "Places in the City", "Şehirdeki yerler"), ("6-5", "Transportation", "Ulaşım")]),
        dict(ad="Sevdikleriniz, sevmedikleriniz", en="I like · I love · I hate",
             ornek=[("I love listening to music.", "Müzik dinlemeyi çok severim."), ("She is interested in history.", "O, tarihle ilgileniyor.")],
             video=[("tercihler", [1, 2, 3])],
             oku=[("Sevdiklerimiz: like + -ing", I + "5-sinif/school-life/sevdiklerimiz-like-ing/")],
             kelime=[("5-4", "Hobbies & Activities", "Hobiler"), ("7-2", "Sports", "Sporlar")]),
        dict(ad="Biraz, çok, ne kadar?", en="some · any · much · many",
             ornek=[("I need some milk.", "Biraz süte ihtiyacım var."), ("How much is it?", "Fiyatı ne kadar?")],
             video=[("miktar", [3, 4, 5])],
             oku=[("Ne kadar? Kaç tane?", I + "5-sinif/life-in-the-world/ne-kadar-kac-tane-how-much-how-many/")],
             kelime=[("5-6", "Food", "Yiyecekler"), ("5-6", "Drinks", "İçecekler")]),
        dict(ad="Beni, ona, benimki, kendim", en="me · him · mine · myself",
             ornek=[("Call me tomorrow.", "Beni yarın ara."), ("This bag is mine.", "Bu çanta benim.")],
             video=[("zamirler", [2, 5, 6, 7])],
             oku=[("Nesne zamirleri: me, him, her", I + "5-sinif/classroom-life/nesne-zamirleri-me-him-her-us-them/"),
                  ("Kimin? mine, yours, hers", I + "6-sinif/personal-life/kimin-whose-mine-yours-hers/")],
             kelime=[("5-3", "Clothes", "Kıyafetler"), ("5-3", "Accessories", "Aksesuarlar")]),
    ]),
    ("Şimdi, dün, yarın", "Zamanları kullanarak olup biteni anlatın", [
        dict(ad="Şu anda ne yapıyorsunuz?", en="I am working",
             ornek=[("I am waiting for the bus.", "Otobüsü bekliyorum."), ("What are you doing?", "Ne yapıyorsunuz?")],
             video=[("simdiki-zaman", [1, 2, 3, 4])],
             oku=[("Şimdiki zaman: am / is / are + -ing", I + "5-sinif/family-life/simdiki-zaman-am-is-are-ing/")],
             kelime=[("8-8", "Chores", "Ev işleri")]),
        dict(ad="Dün ne yaptınız?", en="I was · I went · I didn't go",
             ornek=[("I went to the cinema yesterday.", "Dün sinemaya gittim."), ("Did you sleep well?", "İyi uyudunuz mu?")],
             video=[("gecmis-zaman", [1, 2, 3, 4, 5, 6])],
             oku=[("Geçmiş zaman: was / were", I + "6-sinif/life-in-the-neighbourhood-and-city/gecmis-zaman-was-were/"),
                  ("Düzensiz fiiller listesi", I + "duzensiz-fiiller/")],
             kelime=[("6-7", "Irregular Past Verbs", "Düzensiz geçmiş fiiller")]),
        dict(ad="Yarın ne yapacaksınız?", en="will · be going to",
             ornek=[("I am going to visit my mother.", "Annemi ziyaret edeceğim."), ("It will rain tomorrow.", "Yarın yağmur yağacak.")],
             video=[("gelecek-zaman", [1, 2, 3, 4, 5])],
             oku=[("will mi, be going to mu?", I + "6-sinif/life-in-the-universe-and-future/will-mi-be-going-to-mu/")],
             kelime=[("5-8", "Holiday Activities", "Tatil etkinlikleri"), ("6-8", "Weather", "Hava durumu")]),
        dict(ad="Her zamanda soru sorun", en="Where do …? · When did …?",
             ornek=[("Where do you live?", "Nerede yaşıyorsunuz?"), ("When did you arrive?", "Ne zaman geldiniz?")],
             video=[("soru-kelimeleri", [2, 6])],
             oku=[("Geçmiş zamanda sorular: Did …?", I + "6-sinif/life-in-the-world-and-culture/gecmis-zaman-olumsuz-ve-soru-did-didnt/")],
             kelime=[("8-7", "Tourism", "Turizm")]),
    ]),
    ("Daha rahat konuşun", "Tavsiye verin, karşılaştırın, tercihinizi söyleyin", [
        dict(ad="Tavsiye, kural, kibar izin", en="should · must · have to · may",
             ornek=[("You should see a doctor.", "Doktora görünmelisiniz."), ("May I come in?", "Girebilir miyim?")],
             video=[("modallar", [2, 3, 4, 5, 6])],
             oku=[("Tavsiye: should", I + "5-sinif/personal-life/tavsiye-should/"),
                  ("Zorunluluk: have to / has to", I + "6-sinif/classroom-life/zorunluluk-have-to-has-to/")],
             kelime=[("5-6", "At the Restaurant", "Restoranda"), ("8-4", "On the Phone", "Telefonda")]),
        dict(ad="Daha büyük, en iyi", en="bigger than · the best",
             ornek=[("This phone is cheaper than that one.", "Bu telefon ondan daha ucuz."), ("It is the best restaurant in the city.", "Burası şehrin en iyi restoranı.")],
             video=[("karsilastirma", [1, 2, 3, 4, 5, 6])],
             oku=[("Karşılaştırma sıfatları", I + "6-sinif/personal-life/karsilastirma-sifatlari-comparatives/"),
                  ("En üstünlük sıfatları", I + "6-sinif/personal-life/en-ustunluk-sifatlari-superlatives/")],
             kelime=[("7-1", "Appearance and Personality", "Dış görünüş ve kişilik")]),
        dict(ad="Hangisini tercih edersiniz?", en="prefer · would rather",
             ornek=[("I prefer tea to coffee.", "Çayı kahveye tercih ederim."), ("I would rather stay at home.", "Evde kalmayı yeğlerim.")],
             video=[("tercihler", [4, 5, 6])],
             oku=[("Tercihler: prefer, would rather", I + "8-sinif/teen-life/tercihler-prefer-prefer-a-to-b-would-rather/")],
             kelime=[("8-3", "In the Kitchen", "Mutfakta")]),
        dict(ad="… değil mi?", en="isn't it? · don't you?",
             ornek=[("It is cold today, isn't it?", "Bugün hava soğuk, değil mi?"), ("You live here, don't you?", "Burada yaşıyorsunuz, değil mi?")],
             video=[("question-tags", [1, 2, 3, 4, 5])],
             oku=[("“Değil mi?” soruları", I + "6-sinif/classroom-life/onay-sorulari-question-tags/")],
             kelime=[("8-1", "Useful Expressions", "Kalıp ifadeler")]),
    ]),
]


def hazirla(S):
    """Videoları ve bağlantıları denetleyip durak listesini kurar: her video tam bir kez, her bağlantı gerçekten var."""
    V = {s["kod"]: s for s in json.load(open(S.VIDEO_VERI, encoding="utf-8"))}
    seriler = [k for k in V if k not in ("site-rehberi", "yazili-hazirlik")]
    kullanilan, n, B = [], 0, []
    for ad, alt, duraklar in BOLUMLER:
        L = []
        for d in duraklar:
            n += 1
            vs = [(V[s], i, V[s]["videolar"][i - 1]) for s, nolar in d["video"] for i in nolar]
            kullanilan += [(s["kod"], i) for s, i, _ in vs]
            for _, y in d["oku"]:
                assert os.path.isfile(os.path.join(KOK, y.strip("/"), "index.html")), f"konu sayfası yok: {y}"
            kel = []
            for kod, grup, kad in d["kelime"]:
                K = json.load(open(os.path.join(S.VERI, kod, "kelime.json"), encoding="utf-8"))
                i = next((i for i, c in enumerate(K) if c["cat"] == grup), None)
                assert i is not None, f"kelime grubu yok: {kod} {grup}"
                kel.append((kad, len(K[i]["words"]), f"/calisma/#/t/{kod}/k/{i}"))
            L.append({**d, "no": n, "v": vs, "kel": kel, "sn": sum(v["sure"] for _, _, v in vs)})
        B.append((ad, alt, L))
    beklenen = [(k, i + 1) for k in seriler for i in range(len(V[k]["videolar"]))]
    assert sorted(kullanilan) == sorted(beklenen), f"eksik/fazla video: {set(beklenen) ^ set(kullanilan)}"
    return B


def video_satiri(S, s, v):
    e = S.e
    return (f'<a class="sf-video" href="{e(S.video_yol(s, v))}"><span class="sf-kapak"><img src="{e(S.video_kapak(v))}" alt="" width="320" height="180" loading="lazy" decoding="async"></span>'
            f'<span class="sf-vad">{e(v["kisa"])}</span><span class="sf-vsure">{S.sure_yazi(v["sure"])}</span></a>')


def govde(B, S, surum):
    e = S.e
    duraklar = [d for _, _, L in B for d in L]
    video, sn = sum(len(d["v"]) for d in duraklar), sum(d["sn"] for d in duraklar)
    p = [f'<link rel="stylesheet" href="{YOL}sifirdan.css?v={surum}">'
         '<div class="ig-bas eh-cam sf-bas"><span class="gr-kucuk">Yetişkinler için · ücretsiz</span><h1>Sıfırdan İngilizce</h1>'
         '<p>Okulu bitireli yıllar oldu ya da İngilizceye yeni başlıyorsunuz: buradan başlayın. '
         f'{video} kısa video, kolaydan zora {len(duraklar)} durağa dizildi. Üye olmanız gerekmez.</p>'
         f'<div class="sf-ilerleme" aria-live="polite"><div class="sf-cubuk"><span></span></div><b class="sf-sayi">0 / {len(duraklar)} durak</b></div>'
         '<a class="cl-dugme sf-basla" href="#durak-1">▶ 1. duraktan başlayın</a>'
         '<ol class="sf-nasil"><li><b>İzleyin</b> Çoğu video 1-2 dakika.</li><li><b>Okuyun</b> Kuralı ve örnekleri görün.</li>'
         '<li><b>Kelime öğrenin</b> Kartlar ve kısa testlerle.</li></ol></div>']
    for bi, (ad, alt, L) in enumerate(B):
        p.append(f'<section class="sf-bolum"><h2><span>{bi + 1}. bölüm</span>{e(ad)}</h2><p class="sf-alt">{e(alt)}</p>')
        for d in L:
            dk = max(1, round(d["sn"] / 60))
            p.append(f'<details class="sf-durak eh-cam" id="durak-{d["no"]}" data-no="{d["no"]}"{" open" if d["no"] == 1 else ""}>'
                     f'<summary><span class="sf-no">{d["no"]}</span><span class="sf-ad"><strong>{e(d["ad"])}</strong><small lang="en">{e(d["en"])}</small></span>'
                     f'<span class="sf-dk"><span>{len(d["v"])} video</span> <span>{dk} dk</span></span></summary><div class="sf-ic">'
                     + "".join(S.ornek(a, b) for a, b in d["ornek"])
                     + '<h3>🎬 İzleyin</h3><div class="sf-videolar">' + "".join(video_satiri(S, s, v) for s, _, v in d["v"]) + '</div>'
                     + '<h3>📘 Okuyun</h3><div class="sf-bag">' + "".join(f'<a href="{e(y)}">{e(a)}</a>' for a, y in d["oku"]) + '</div>'
                     + '<h3>🧠 Kelime öğrenin</h3><div class="sf-bag">' + "".join(f'<a class="sf-kelime" href="{e(y)}">{e(a)} <small>{k} kelime</small></a>' for a, k, y in d["kel"]) + '</div>'
                     + '<button type="button" class="cl-dugme sf-bitti" aria-pressed="false">Bu durağı bitirdim</button></div></details>')
        p.append('</section>')
    p.append(f'<div class="sf-son eh-cam" hidden>🎉 <b>{len(duraklar)} durağın hepsini bitirdiniz!</b> <span>Şimdi <a href="/sarkilar/">şarkılarla</a> ya da <a href="/sozluk/">sözlükle</a> devam edebilirsiniz.</span></div>')
    p.append(S.hakkinda("ℹ️ Merak edilenler", [], "", [
        ("Bağlandığım sayfalarda neden “5. sınıf” yazıyor?",
         "Bu site ortaokul İngilizcesi için kuruldu; konu anlatımları ve kelimeler okul sırasına göre duruyor. Dil bilgisi yetişkinler için de aynı. Sınıf yazılarına bakmayın, buradaki durak sırasını izleyin."),
        ("Ne kadar zaman ayırmalıyım?",
         f"Videoların toplamı yaklaşık {round(sn / 60)} dakika. Haftada üç durak yaparsanız hepsi altı haftada biter. Acele etmeyin; bir durağı ertesi gün yeniden izlemek akılda kalmasına yardım eder."),
        ("Hangi düzeye kadar götürür?",
         "Temel düzeye. Kendinizi tanıtma, günlük işleri, geçmişi ve planları anlatma, soru sorma konularını kapsar. Konuşmanın gelişmesi için cümleleri sesli tekrar edin."),
        ("Biraz biliyorum, baştan mı başlamalıyım?",
         "Hayır. Durakların örnek cümlelerine bakın; rahatça söyleyebildiğiniz durağı “bitirdim” diye işaretleyip geçin."),
        ("İşaretlerim nerede saklanıyor?", "Yalnız kullandığınız telefonda ya da bilgisayarda. Başka bir cihazdan girerseniz işaretler orada görünmez."),
    ], kimlik="sifirdan-hakkinda"))
    p.append(f'<script src="{YOL}sifirdan.js?v={surum}" defer></script>')
    return "\n".join(p)


def yaz(S):
    B = hazirla(S)
    ek = [os.path.join(S.EK, f) for f in ("sifirdan.css", "sifirdan.js")]
    surum = hashlib.md5(b"".join(open(f, "rb").read() for f in ek)).hexdigest()[:8]
    video = sum(len(d["v"]) for _, _, L in B for d in L)
    resim = "/ortak/paylasim/sifirdan.jpg"
    S.TEMA_RESIM[YOL] = (resim + "?v=1", "Sıfırdan İngilizce: yetişkinler için ücretsiz videolu başlangıç")
    S.yaz(YOL, S.sayfa(YOL, "Sıfırdan İngilizce Öğrenin: Yetişkinler İçin Ücretsiz Videolu Başlangıç — Eray Hocam",
                       S.kisalt(f"İngilizceye sıfırdan başlayan yetişkinler için ücretsiz yol: {video} kısa Türkçe anlatımlı video, konu anlatımı ve kelimeler, kolaydan zora sıralı. Üyelik yok."),
                       [("Ana sayfa", "/"), ("Sıfırdan İngilizce", YOL)], govde(B, S, surum), govde_sinif="sf-sayfa"))
    for f in ek:
        shutil.copy(f, os.path.join(KOK, YOL.strip("/"), os.path.basename(f)))
    return YOL


if __name__ == "__main__":
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    import seo_sayfalar
    print(yaz(seo_sayfalar))
