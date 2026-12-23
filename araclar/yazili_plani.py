# -*- coding: utf-8 -*-
"""🗓️ Yazılıya gün gün plan (23.12.2026): /yazili/plan/ ve /yazili/plan/<n>-sinif/. seo_sayfalar.py yazililari_yaz'dan SONRA çağırır.
Her güne ~10 dakikalık TEK iş: kelime grubu, dil bilgisi konusu, hazırlık sınavı; son gün tema özetleri. Yalnız sitede var olan içerik; oyun yok.
İşaretler: araclar/yazili_plan_sema.sql (kelime ve sınav kendiliğinden, dil bilgisi öğrencinin ✓'i). Ekran: seo_ek/ingilizce.js "yp-". Ana sayfadaki Bugün kartı
ve öğretmen sayfası plan.json'u okur. Yeni yazılıda: PLAN, BAS, GUN_SAYISI, SINAV, YAZILI ve KG güncellenir."""
import datetime, json, os

YOL = "/yazili/plan/"
PLAN = "2027-1-2"                      # yıl - dönem - yazılı (yazili_plan_isaret.plan)
BAS = datetime.date(2026, 12, 24)      # 1. gün
SINAV = datetime.date(2027, 1, 11)
KAYIT_BAS = "2026-12-23"               # bu günden sonraki kelime alıştırmaları plana sayılır
YAZILI = (1, 2)
#        K = kelime, G = dil bilgisi, S = hazırlık sınavı, O = tema özetleri; 24 Aralık'tan 10 Ocak'a 18 gün
SIRA = "KGKGS" "KGKS" "GKS" "GKS" "GS" "O"
# sınıf → [(tema, kelime grubu sırası, [dil bilgisi konusu sıraları])] ×6; sıra numaraları temalar.json / gramer.json'daki sıradır
KG = {
    5: [(1, 1, [0, 1]), (1, 3, [2, 3]), (2, 0, [0, 1]), (2, 1, [2, 3]), (3, 2, [0, 1]), (3, 4, [2, 3])],
    6: [(1, 0, [0, 1]), (1, 7, [2]), (2, 0, [0, 1]), (2, 6, [2, 3]), (3, 1, [0, 1]), (3, 0, [2, 3])],
    7: [(1, 0, [0, 2]), (2, 0, [0, 1]), (3, 0, [0, 1]), (3, 5, [2, 3]), (4, 0, [0, 1]), (5, 0, [0, 1])],
    8: [(1, 0, [0, 1]), (2, 0, [0, 2]), (3, 0, [0, 1]), (3, 1, [2, 3]), (4, 0, [0, 1]), (5, 0, [0, 1])],
}
GUN = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"]
AY = {12: "Aralık", 1: "Ocak"}
TUR = {"kelime": "🔤 Kelime", "dil": "📘 Dil bilgisi", "sinav": "📝 Hazırlık sınavı", "ozet": "📄 Son tekrar"}


def plan(S, temalar, yollar):
    P = {}
    assert BAS + datetime.timedelta(days=len(SIRA)) == SINAV, "plan sınavdan bir gün önce bitmeli"
    for s, L in KG.items():
        T = {t["no"]: t for t in temalar if t["sinif"] == s}
        k = g = n = 0; gunler = []
        for i, h in enumerate(SIRA):
            tarih = BAS + datetime.timedelta(days=i)
            d = {"gun": i + 1, "tarih": tarih.isoformat(), "etiket": f"{tarih.day} {AY[tarih.month]}", "ad_gun": GUN[tarih.weekday()]}
            if h == "K":
                t = T[L[k][0]]; kat = next(x for x in t["kategoriler"] if x["i"] == L[k][1]); k += 1
                kad = f"{S.baslik_harf(t['title'])}: {kat['tr']}" if kat["tr"] == "Kelime Grupları" else kat["tr"]
                d.update(tur="kelime", dk=10, ad=kad, oge=f"{t['kod']}/k{kat['i']}", tema=S.baslik_harf(t["title"]),
                         alt=f"{t['no']}. Tema {S.baslik_harf(t['title'])}, {kat['n']} kelime. Önce kartlara bak, sonra bir alıştırma bitir.",
                         linkler=[[kad, f"/calisma/#/t/{t['kod']}/k/{kat['i']}"]])
            elif h == "G":
                t = T[L[g][0]]; no = L[g][2]; g += 1
                konu = json.load(open(os.path.join(S.VERI, t["kod"], "gramer.json"), encoding="utf-8"))["topics"]
                d.update(tur="dil", dk=10, ad=" + ".join(konu[x]["tr"] for x in no), oge="", tema=S.baslik_harf(t["title"]),
                         alt=f"{t['no']}. Tema {S.baslik_harf(t['title'])}. Konuyu oku, sayfanın sonundaki soruları çöz.",
                         linkler=[[konu[x]["tr"], yollar[t["kod"]]["g"][x]] for x in no])
            elif h == "S":
                n += 1; kod = f"{s}-y{YAZILI[1]}s{n}"
                assert S.sinav_sayfasi_var(kod), kod
                d.update(tur="sinav", dk=15, ad=f"Senaryo {n} hazırlık sınavı", oge=kod, tema="",
                         alt="Yazılıdaki gibi sorular. Cevabını ekrana yaz, sonunda sonucuna bak.", linkler=[[f"Senaryo {n} hazırlık sınavı", f"/sinav/{kod}/"]])
            else:
                d.update(tur="ozet", dk=10, ad="Tema özetleri", oge="", tema="", alt="Yarın yazılı var. Özetlere bir kez göz at, sonra dinlen.",
                         linkler=[[S.baslik_harf(T[x]["title"]), yollar[T[x]["kod"]]["tema"] + "ozet/"] for x in sorted({a[0] for a in L})])
            gunler.append(d)
        assert (k, g, n) == (6, 6, 5)
        P[s] = gunler
    return P


def govde(S, s, G):
    e = S.e
    not8 = " 8. sınıfta sınav gününü okulun açıklar; günü farklıysa plandaki sırayı izlemen yeter." if s == 8 else ""
    p = ['<section class="yp-bugun eh-cam" hidden></section>',   # en üstte: öğrenci aramasın
         f'<div class="ig-bas eh-cam tt-bas"><span class="gr-kucuk">1. Dönem 2. Yazılı · 11 Ocak 2027 Pazartesi</span>'
         f'<h1>{s}. Sınıf İngilizce Yazılısına Gün Gün Çalışma Planı</h1>'
         f'<p>24 Aralık’tan 10 Ocak’a kadar her güne tek iş, yaklaşık 10 dakika. Ne çalışacağını aramana gerek yok; o günün işini aç ve bitir.{not8}</p>'
         f'<div class="tt-ilerleme" aria-live="polite"><div class="tt-cubuk"><span style="width:0%"></span></div><b class="tt-sayi">0 / {len(G)} gün</b></div>'
         '<p class="tt-kayit sol"></p></div>',
         f'<ol class="yp-plan" data-sinif="{s}" data-plan="{PLAN}" data-bas="{KAYIT_BAS}" data-sinav="{SINAV.isoformat()}">']
    for d in G:
        bag = "".join(f'<a href="{e(y)}">{e(a)}</a>' for a, y in d["linkler"])
        p.append(f'<li class="yp-gun yp-{d["tur"]}" id="gun-{d["gun"]}" data-gun="{d["gun"]}" data-tarih="{d["tarih"]}" data-tur="{d["tur"]}" data-oge="{d["oge"]}">'
                 f'<button type="button" class="tt-tik" aria-pressed="false" aria-label="{d["gun"]}. gün: yaptım"></button>'
                 f'<div class="yp-ic"><span class="yp-ust"><b>{d["etiket"]}</b> {d["ad_gun"]}<i>{TUR[d["tur"]]} · {d["dk"]} dk</i></span>'
                 f'<span class="tt-bag">{bag}</span><span class="tt-alt">{e(d["alt"])}</span></div></li>')
    p.append('</ol><p class="yp-mesaj" role="status" aria-live="polite"></p>'
             '<div class="cl-dugmeler"><button type="button" class="cl-dugme ikincil kucuk tt-yazdir">🖨️ Planı yazdır</button>'
             f'<a class="cl-dugme ikincil kucuk" href="{S.yazili_yol(s, *YAZILI)}">🎯 Yazılıda neler çıkar?</a>'
             f'<a class="cl-dugme ikincil kucuk" href="{YOL}?hepsi">Öteki sınıflar</a></div>')
    p.append(S.hakkinda("ℹ️ Plan hakkında",
        ["Kelime alıştırmasını ya da hazırlık sınavını giriş yapıp bitirdiğinde o gün kendiliğinden işaretlenir. Dil bilgisi konusunu okuyunca ✓ kutusuna sen dokun.",
         "Giriş yaptıysan bitirdiğin günleri Eray Hoca da görür. Giriş yapmadan da kullanabilirsin; o zaman işaretler yalnız bu cihazda kalır."], "",
        [("Bir günü kaçırırsam ne olur?", "Bir şey olmaz. O günün işiyle devam et; vaktin kalırsa kaçırdığın güne dönersin."),
         ("Plana geç başladım, ne yapmalıyım?", "Bugünün işinden başla. Hazırlık sınavlarında zorlandığın bir konu çıkarsa listede o konunun gününü bul."),
         ("Hazırlık sınavını kâğıtta çözebilir miyim?", "Evet. Sınavın sayfasından yazdırıp çöz, sonra günün ✓ kutusuna dokun."),
         ("Okulumda hangi senaryo çıkacak?", "Bunu İngilizce öğretmenin söyler. Plan beş senaryoyu da içerir, hepsine hazır olursun.")], kimlik="plan-hakkinda"))
    return "\n".join(p)


def tanit(s=None):
    """Yazılı sayfalarına konan bağlantı kartı."""
    return (f'<a class="yp-tanit eh-cam" href="{YOL}{f"{s}-sinif/" if s else ""}"><span aria-hidden="true">🗓️</span><span><b>11 Ocak’a kadar gün gün çalışma planı</b>'
            '<small>Her güne tek iş, 10 dakika: bir gün kelime, bir gün dil bilgisi, bir gün hazırlık sınavı.</small></span><i aria-hidden="true">→</i></a>')


def yaz(S, temalar, yollar, adresler, arama):
    P = plan(S, temalar, yollar)
    for s, G in P.items():
        y = f"{YOL}{s}-sinif/"
        S.yaz(y, S.sayfa(y, f"{s}. Sınıf İngilizce 1. Dönem 2. Yazılı Çalışma Planı (Gün Gün) — Eray Hocam",
                         S.kisalt(f"{s}. sınıf İngilizce 1. dönem 2. yazılısına gün gün çalışma planı: her gün 10 dakikalık tek iş. Kelime, dil bilgisi ve hazırlık sınavları."),
                         [("Ana sayfa", "/"), ("Yazılıda neler çıkar?", "/yazili/"), ("Çalışma planı", YOL), (f"{s}. Sınıf", y)], govde(S, s, G), govde_sinif="tt-sayfa yp-sayfa"))
        adresler.append((y, "0.8"))
        arama["S"].append([f"{s}. Sınıf yazılı çalışma planı (gün gün)", "11 Ocak yazılısı · her gün 10 dakika", s, y])
    kart = "".join(f'<a class="cl-kart eh-cam ig-renkli" style="{S.renk(S.SINIF_RENK.get(s, "#1c3563"), 0.2)}" href="{YOL}{s}-sinif/"><span class="gr-kucuk">18 gün · günde ~10 dk</span><h2>{s}. Sınıf</h2>'
                   f'<p>{S.e(", ".join(dict.fromkeys(d["tema"] for d in G if d["tema"])))}</p></a>' for s, G in P.items())
    S.yaz(YOL, S.sayfa(YOL, "İngilizce Yazılısına Gün Gün Çalışma Planı (5–8. Sınıf) — Eray Hocam",
                       "5, 6, 7 ve 8. sınıf İngilizce 1. dönem 2. yazılısı için gün gün çalışma planı: her gün 10 dakikalık tek iş.",
                       [("Ana sayfa", "/"), ("Yazılıda neler çıkar?", "/yazili/"), ("Çalışma planı", YOL)],
                       '<div class="ig-bas eh-cam tt-bas"><span class="gr-kucuk">1. Dönem 2. Yazılı · 11 Ocak 2027</span><h1>Yazılıya Gün Gün Çalışma Planı</h1>'
                       '<p>24 Aralık’tan 10 Ocak’a kadar her güne tek iş, yaklaşık 10 dakika: bir gün kelime, bir gün dil bilgisi, bir gün hazırlık sınavı. Sınıfını seç.</p></div>'
                       f'<div class="cl-izgara ig-iki yp-siniflar">{kart}</div>', govde_sinif="tt-sayfa"))
    adresler.append((YOL, "0.8"))
    json.dump({"plan": PLAN, "bas": BAS.isoformat(), "kayit_bas": KAYIT_BAS, "sinav": SINAV.isoformat(),
               "siniflar": {str(s): [{k: d[k] for k in ("gun", "tarih", "tur", "ad", "oge", "dk")} for d in G] for s, G in P.items()}},
              open(os.path.join(S.KOK, "yazili", "plan", "plan.json"), "w", encoding="utf-8", newline="\n"), ensure_ascii=False, separators=(",", ":"))
    return P
