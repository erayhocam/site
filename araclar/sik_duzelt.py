"""Hızlı kontrol: yapay / var olmayan seçenekleri ("cans", "gooder", "should to"...) ve iki doğrusu olan soruları
gerçek karşıtlıklarla düzeltir (19.12.2026). Aynı düzeltmeler kitabın kaynağına (_kaynak_metin/gramer) de uygulandı; calisma_aktar.py
yine de her aktarımdan sonra bunu çalıştırır. Zaten düzeltilmiş veride bir şey yapmaz.
Kullanım: python -I -X utf8 araclar/sik_duzelt.py [veri klasörü] [--yaz]
Her satır: (anahtar "kod:konu:soru", eski, yeni). eski == "Q" ise soru metni değişir.
"""
import json, os, sys

D = [
    ("5-1:2:0", "mustn't to", "should"),
    ("5-1:4:2", "Kerems", "Kerem is"),
    ("5-1:5:0", "You open", "Opening"),
    ("5-1:5:1", "Not", "Aren't"),
    ("5-1:5:2", "Lets to", "Are"),
    ("5-1:7:0", "Q", "My sister ___ sing. She is in the music club."),
    ("5-1:7:0", "cans", "can't"),
    ("5-1:7:0", "can to", "isn't"),
    ("5-1:8:1", "is want", "wanting"),
    ("5-2:0:1", "haves", "are"),
    ("5-2:1:0", "half to", "quarter past"),
    ("5-2:1:0", "thirty to", "quarter to"),
    ("5-2:5:1", "Not", "Aren't"),
    ("5-2:7:2", "goodly", "best"),
    ("5-3:0:1", "gos", "going"),
    ("5-3:1:3", "doesn't never", "is always"),
    ("5-3:3:2", "his", "it"),
    ("5-3:5:0", "should to", "are"),
    ("5-3:5:1", "shoulds", "doesn't"),
    ("5-4:0:1", "are swiming", "swimming"),
    ("5-4:4:0", "Mehmets'", "Mehmet is"),
    ("5-4:4:1", "grandparents's", "grandparents"),
    ("5-4:6:0", "Lets to", "Are"),
    ("5-5:0:1", "biger", "big"),
    ("5-5:0:1", "more big", "the biggest"),
    ("5-5:0:2", "busyer", "busy"),
    ("5-5:1:0", "comfortabler", "comfortable"),
    ("5-5:1:0", "more comfortabler", "the most comfortable"),
    ("5-5:1:1", "gooder", "good"),
    ("5-5:1:1", "more good", "the best"),
    ("5-5:1:2", "crowdeder", "crowded"),
    ("5-5:1:2", "more crowdeder", "the most crowded"),
    ("5-5:3:0", "opposite of", "on"),
    ("5-5:3:2", "next", "between"),
    ("5-5:3:2", "near to of", "in front"),
    ("5-5:6:0", "is got", "are"),
    ("5-6:0:2", "tomatos", "a tomato"),
    ("5-6:4:0", "is got", "are"),
    ("5-6:7:0", "should to", "are"),
    ("5-6:7:1", "shoulds", "doesn't"),
    ("5-7:0:0", "cans", "isn't"),
    ("5-7:1:0", "musts", "is"),
    ("5-7:1:0", "must to", "does"),
    ("5-7:2:2", "Q", "Fish live ___ water."),
    ("5-7:3:1", "dangerouser", "dangerous"),
    ("5-7:3:1", "more dangerouser", "the most dangerous"),
    ("5-7:3:2", "heavyer", "heavy"),
    ("5-7:4:1", "the bigest", "bigger"),
    ("5-7:4:2", "the dangerousest", "dangerous"),
    ("5-7:4:3", "the goodest", "good"),
    ("5-7:6:0", "is got", "are"),
    ("5-7:6:1", "don't got", "aren't"),
    ("5-8:0:3", "is go to", "are going to"),
    ("5-8:3:0", "wills", "is"),
    ("5-8:3:0", "is will", "does"),
    ("5-8:3:2", "willn't", "am not"),
    ("5-8:3:2", "don't will", "doesn't"),
    ("5-8:5:1", "is want", "wanting"),
    ("5-8:6:1", "the famousest", "famous"),
    ("6-1:2:2", "Kaans", "Kaan is"),
    ("6-1:4:0", "You not run", "Runs"),
    ("6-1:4:1", "Lets to", "Are"),
    ("6-1:5:0", "the", "many"),
    ("6-1:8:2", "willn't", "aren't"),
    ("6-1:9:0", "should to", "are"),
    ("6-1:9:0", "shoulds", "does"),
    ("6-1:10:1", "to sings", "sings"),
    ("6-2:0:1", "work now", "works"),
    ("6-2:3:3", "two times once", "second"),
    ("6-2:5:0", "Q", "3rd → ___"),
    ("6-2:5:0", "threeth", "three"),
    ("6-2:5:0", "thirth", "thirteenth"),
    ("6-2:5:1", "Q", "22nd → twenty-___"),
    ("6-2:5:1", "twoth", "two"),
    ("6-2:5:1", "secondth", "twentieth"),
    ("6-2:5:3", "Q", "12th → ___"),
    ("6-2:5:3", "twelveth", "twelve"),
    ("6-2:5:3", "twelvth", "twentieth"),
    ("6-2:6:0", "haves to", "is"),
    ("6-3:0:0", "is got", "are"),
    ("6-3:2:1", "tidyer", "tidy"),
    ("6-3:2:2", "patienter", "patient"),
    ("6-3:3:1", "the politest most", "polite"),
    ("6-3:3:2", "lazyest", "lazier"),
    ("6-3:3:2", "most lazy", "the laziest"),
    ("6-3:4:0", "badder", "badly"),
    ("6-3:4:0", "the worst", "worst"),
    ("6-3:4:1", "the goodest", "good"),
    ("6-3:4:2", "gooder", "good"),
    ("6-3:4:2", "more good", "best"),
    ("6-3:5:0", "must is", "must"),
    ("6-3:5:0", "musts be", "mustn't"),
    ("6-3:5:1", "is must", "mustn't"),
    ("6-3:6:0", "should to", "am"),
    ("6-3:6:0", "shoulds", "does"),
    ("6-3:6:1", "very", "enough"),
    ("6-4:4:1", "ourself", "our"),
    ("6-4:4:3", "hisself", "his"),
    ("6-4:4:3", "him self", "he"),
    ("6-4:6:1", "is want", "wanting"),
    ("6-5:1:3", "goed", "goes"),
    ("6-5:5:2", "in front", "between"),
    ("6-5:6:2", "on the", "with"),
    ("6-6:0:1", "Q", "study → ___ (geçmiş hâli)"),
    ("6-6:0:1", "studyed", "studies"),
    ("6-6:0:1", "studdied", "studying"),
    ("6-6:0:2", "Q", "Yesterday I ___ many kinds of cheese in the market."),
    ("6-6:0:2", "seed", "sees"),
    ("6-6:0:3", "Q", "travel → ___ (geçmiş hâli)"),
    ("6-6:0:3", "traveled", "travels"),
    ("6-6:0:3", "travelld", "travelling"),
    ("6-6:3:0", "a German", "Spanish"),
    ("6-6:3:0", "Germany", "Germany"),
    ("6-6:3:1", "Japanish", "Chinese"),
    ("6-6:3:2", "Frenchish", "Spanish"),
    ("6-6:4:0", "cans", "was"),
    ("6-6:4:0", "coulded", "is"),
    ("6-7:0:0", "goed", "goes"),
    ("6-7:0:1", "Q", "Last week I ___ a horse for the first time."),
    ("6-7:0:1", "rided", "rides"),
    ("6-7:0:2", "catched", "catches"),
    ("6-7:0:3", "becomed", "becoming"),
    ("6-7:2:0", "must to", "mustn't"),
    ("6-7:2:0", "musts", "are"),
    ("6-7:2:1", "must to", "is"),
    ("6-7:4:0", "little than", "few"),
    ("6-8:0:1", "will to", "is"),
    ("6-8:1:0", "wills", "are"),
    ("6-8:1:0", "are will", "does"),
    ("6-8:4:0", "might to", "is"),
    ("6-8:4:0", "mights", "does"),
    ("7-1:1:2", "hair long curly", "curly hair long"),
    ("7-1:2:0", "slimer", "slim"),
    ("7-1:2:0", "more slim", "the slimmest"),
    ("7-1:2:1", "generouser", "generous"),
    ("7-1:2:2", "gooder", "good"),
    ("7-1:2:2", "more well", "best"),
    ("7-1:5:1", "aren't not", "am"),
    ("7-1:6:0", "Q", "As a child, Einstein ___ very curious."),
    ("7-1:6:1", "Q", "When he was old, he ___ white messy hair."),
    ("7-1:6:1", "haved", "having"),
    ("7-2:0:2", "doesn't never", "never does"),
    ("7-2:4:1", "winned", "wins"),
    ("7-3:1:1", "establishd", "establishing"),
    ("7-3:1:2", "becomed", "becoming"),
    ("7-4:1:0", "should to", "are"),
    ("7-4:1:1", "don't should", "doesn't"),
    ("7-4:1:2", "do should", "does"),
    ("7-4:2:0", "Q", "Dodo birds ___ extinct about 350 years ago."),
    ("7-4:2:0", "becomed", "becoming"),
    ("7-5:2:1", "am agree", "agrees"),
    ("7-5:3:2", "meeted", "meeting"),
    ("7-6:2:1", "organizing to", "organizes"),
    ("7-7:0:0", "wills", "are"),
    ("7-7:0:0", "are will", "does"),
    ("7-7:1:1", "won't definitely", "definitely won't"),
    ("7-7:3:0", "will to", "would like"),
    ("7-7:3:1", "am going", "would"),
    ("7-7:4:1", "get", "getting"),
    ("7-8:0:0", "for buy", "buys"),
    ("7-8:0:0", "to buying", "bought"),
    ("7-8:1:0", "do I can", "I do"),
    ("7-8:3:0", "goed", "goes"),
    ("7-9:0:1", "Not", "Aren't"),
    ("7-9:0:1", "No", "Doesn't"),
    ("7-9:1:2", "must to", "is"),
    ("7-9:2:2", "do should", "are"),
    ("7-9:3:0", "to using", "used"),
    ("7-10:0:1", "farer", "far"),
    ("7-10:0:1", "more far", "the farthest"),
    ("7-10:4:0", "launched", "is launched"),
    ("8-1:2:1", "no calling", "not call"),
    ("8-1:3:0", "will visiting", "visit"),
    ("8-2:3:1", "don't never", "never do"),
    ("8-2:4:0", "very", "enough"),
    ("8-3:2:2", "do should", "does"),
    ("8-4:4:1", "me to back", "I back"),
    ("8-5:4:0", "enough much", "a little"),
    ("8-7:3:0", "expensiver", "expensive"),
    ("8-7:3:1", "more quiet", "quiet"),
    ("8-8:0:0", "must to", "is"),
    ("8-8:4:0", "for wash", "washes"),
    ("8-8:5:1", "shoulds", "does"),
    ("8-8:5:1", "should to", "is"),
    ("8-9:2:1", "develop yesterday", "were developing"),
    ("8-9:4:1", "can", "were"),
    ("8-9:4:1", "could to", "have"),
    ("8-10:0:1", "be will", "are"),
    ("8-10:0:2", "isn't will", "aren't"),
    ("8-10:5:0", "mays", "is"),
    ("8-10:5:0", "may to", "does"),
]

arg = [a for a in sys.argv[1:] if not a.startswith("--")]
kok = arg[0] if arg else os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "calisma", "veri")
yaz = "--yaz" in sys.argv
dosyalar, hata, say = {}, [], 0
for anahtar, eski, yeni in D:
    kod, i, j = anahtar.split(":")
    if kod not in dosyalar:
        dosyalar[kod] = json.load(open(os.path.join(kok, kod, "gramer.json"), encoding="utf-8"))
    q = dosyalar[kod]["topics"][int(i)]["quick"][int(j)]
    if eski == "Q":
        if q["q"] != yeni:
            q["q"] = yeni; say += 1
        continue
    if eski == yeni:
        continue
    if eski not in q["ops"] and yeni in q["ops"]:
        continue  # zaten düzeltilmiş
    if eski not in q["ops"]:
        hata.append(f"{anahtar}: '{eski}' yok {q['ops']}"); continue
    k = q["ops"].index(eski)
    if k == q["a"]:
        hata.append(f"{anahtar}: '{eski}' DOĞRU şık, değiştirilmez"); continue
    if yeni in q["ops"]:
        hata.append(f"{anahtar}: '{yeni}' zaten var"); continue
    q["ops"][k] = yeni; say += 1
if hata:
    sys.exit("HATA:\n" + "\n".join(hata))
print(say, "değişiklik,", len(dosyalar), "tema")
if yaz:
    for kod, G in dosyalar.items():
        yol = os.path.join(kok, kod, "gramer.json")
        ham = open(yol, encoding="utf-8").read()
        girinti = 1 if '\n "' in ham[:200] else (2 if '\n  "' in ham[:200] else None)
        with open(yol, "w", encoding="utf-8", newline="\n") as f:
            json.dump(G, f, ensure_ascii=False, indent=girinti, separators=None if girinti else (",", ":"))
    print("yazıldı")
