"""📘 MEB "Yazılıya Hazırlanıyorum" soruları (23.12.2026): /yazili/meb-hazirlik-1-donem-2/ ve /<s>-sinif/

Kaynak: Temel Eğitim Genel Müdürlüğünün yayımladığı 4 PDF (5-8). PDF'ler değiştirilmeden ortak/yazili-meb/ içinde durur; sorular burada
gerçek metin (telefonda okunur), resimler PDF'ten kesilmiş (resim/), cevaplar <details> ile açılır. Cevaplar MEB çözümlerinden,
soru soru denetlendi (yalnız yazım hataları düzeltildi). seo_sayfalar.py yazililari_yaz() çağırır.

  python araclar/meb_hazirlik.py --resim     PDF'lerden resimleri yeniden kes (pymupdf + Pillow ister)
"""
import html, json, os

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
YOL = "/yazili/meb-hazirlik-1-donem-2/"
DOSYA = "/ortak/yazili-meb/"
SURUM = "1"   # resim, PDF ya da meb.css değişince artır
DONEM = (1, 2)
TEMA_AD = {5: "School Life, Classroom Life, Personal Life", 6: "School Life, Classroom Life, Personal Life",
           7: "Appearance and Personality, Sports, Biographies, Wild Animals, Television", 8: "Friendship, Teen Life, In the Kitchen, On the Phone, The Internet"}

# ad: (sınıf, sayfa, x0, y0, x1, y1) — 100 dpi sayfa görüntüsündeki (768x1083) piksel
KES = {
    "5-2-1": (5, 1, 80, 519, 276, 721), "5-2-2": (5, 1, 388, 519, 584, 721), "5-2-3": (5, 1, 80, 761, 276, 961), "5-2-4": (5, 1, 388, 761, 584, 961),
    "5-5-1": (5, 3, 76, 147, 293, 364), "5-5-2": (5, 3, 414, 147, 634, 367), "5-5-3": (5, 3, 77, 422, 293, 639), "5-5-4": (5, 3, 414, 430, 630, 646),
    "5-7": (5, 4, 76, 382, 705, 733), "5-9": (5, 5, 81, 312, 688, 654), "5-10": (5, 6, 78, 92, 414, 428),
    **{f"6-2-{i + 1}": (6, 2, (89, 423)[i % 2], (116, 395, 674)[i // 2], (372, 705)[i % 2], (326, 605, 885)[i // 2]) for i in range(6)},
    "6-5": (6, 5, 174, 108, 596, 532), "6-8-1": (6, 6, 98, 622, 174, 698), "6-8-2": (6, 6, 96, 704, 172, 790), "6-8-3": (6, 6, 100, 802, 178, 882), "6-8-4": (6, 6, 94, 888, 180, 958),
    "6-9": (6, 7, 89, 99, 553, 377),
    **{f"7-1-{i + 1}": (7, 1, a, 281, b, 374) for i, (a, b) in enumerate([(80, 177), (206, 303), (332, 430), (463, 560), (593, 690)])},
    "7-2-1": (7, 2, 83, 91, 204, 216), "7-2-2": (7, 2, 421, 91, 550, 216), "7-5": (7, 3, 83, 703, 212, 827), "7-9": (7, 5, 473, 703, 657, 890),
    "8-4-1": (8, 3, 112, 118, 319, 239), "8-4-2": (8, 3, 412, 117, 619, 239), "8-4-3": (8, 3, 260, 318, 466, 440),
    **{f"8-6-{i + 1}": (8, 4, a, 307, b, 424) for i, (a, b) in enumerate([(78, 195), (204, 322), (330, 449), (459, 578), (587, 706)])},
}


def e(s):
    return html.escape(str(s), quote=True)


def r(ad, alt, sinif=""):
    try:
        from_ = OLCU[ad]
    except KeyError:
        raise SystemExit(f"resim yok: {ad} (önce --resim)")
    return f'<img class="{sinif}" src="{DOSYA}resim/{ad}.webp?v={SURUM}" width="{from_[0]}" height="{from_[1]}" loading="lazy" decoding="async" alt="{e(alt)}">'


_olcu = os.path.join(KOK, "ortak", "yazili-meb", "resim", "olcu.json")
OLCU = json.load(open(_olcu, encoding="utf-8")) if os.path.exists(_olcu) else {}
B = '<i class="mb-bos" role="img" aria-label="boşluk"></i>'      # boşluk
K = '<i class="mb-bos kisa" role="img" aria-label="boşluk"></i>'
CIZ = '<i class="mb-satir" aria-hidden="true"></i>'


def ol(l, tur="1"):
    return f'<ol type="{tur}">' + "".join(f"<li>{x}</li>" for x in l) + "</ol>"


def soru_ol(l, tur="1"):
    return ol([x + CIZ for x in l], tur)


def tablo(bas, satirlar, yan=False):
    t = "<thead><tr>" + "".join(f'<th scope="col">{x}</th>' if x else "<td></td>" for x in bas) + "</tr></thead>" if bas else ""
    g = "".join("<tr>" + "".join(f'<th scope="row">{x}</th>' if yan and i == 0 else f"<td>{x}</td>" for i, x in enumerate(s)) + "</tr>" for s in satirlar)
    return f'<div class="mb-tablo"><table>{t}<tbody>{g}</tbody></table></div>'


def metin(*p):
    return '<div class="mb-metin">' + "".join(f"<p>{x}</p>" for x in p) + "</div>"


def resimler(l, sinif=""):
    """[(ad, alt, altyazı)]"""
    return f'<div class="mb-resimler {sinif}">' + "".join(f"<figure>{r(a, alt)}<figcaption>{y}</figcaption></figure>" for a, alt, y in l) + "</div>"


def p(*x):
    return "".join(f"<p>{y}</p>" for y in x)


def grafik():
    v = [("Shopping Online", 30, "#47aee0"), ("Doing Homework", 40, "#f2a983"), ("Playing Games", 50, "#3fbf55"), ("Using Social Media", 80, "#d56bcb")]
    x0, k = 112, 2.55
    s = "".join(f'<line x1="{x0 + i * 10 * k:.1f}" x2="{x0 + i * 10 * k:.1f}" y1="34" y2="190" stroke="#c9dbe6"/><text x="{x0 + i * 10 * k:.1f}" y="206" text-anchor="middle" font-size="10">{i * 10}%</text>' for i in range(9))
    s += "".join(f'<text x="{x0 - 7}" y="{57 + i * 38}" text-anchor="end" font-size="11.5">{a}</text><rect x="{x0}" y="{42 + i * 38}" width="{d * k:.1f}" height="23" fill="{c}"/>' for i, (a, d, c) in enumerate(v))
    return ('<svg class="mb-grafik" viewBox="0 0 340 214" role="img" aria-label="Çubuk grafik: Shopping Online yüzde 30, Doing Homework yüzde 40, Playing Games yüzde 50, Using Social Media yüzde 80">'
            f'<g fill="#1c3563" font-family="Segoe UI, system-ui, sans-serif"><text x="170" y="18" text-anchor="middle" font-size="14" font-weight="700">What do teenagers use the Internet for?</text>{s}</g></svg>')


def program():
    G = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
    S = [("🏊", "yüzme", "0101011"), ("🏹", "okçuluk", "1000100"), ("🚴", "bisiklet", "1111111"), ("🎾", "tenis", "0010001")]
    return tablo([""] + G, [[f'<span class="mb-im" role="img" aria-label="{a}">{i}</span>'] + ['<b aria-label="var">✓</b>' if c == "1" else "" for c in d] for i, a, d in S], True).replace("mb-tablo", "mb-tablo mb-program")


def sorular():
    """{sınıf: [(kazanım, yönerge, soru, cevap)]}"""
    ornek = '<p class="mb-ornek">Örnek cevap; kendi cümlelerin farklı olabilir.</p>'
    S = {}
    S[5] = [
        ("ENG.5.1.R2", "Read the text below and find examples for each category.",
         metin("Hello! I’m Mark. I study at Green Hill Lower Secondary School. Our school is modern and big. We have a computer lab and a sports hall. We have a friendly headmaster, Mr Lopez. At our school, we mustn’t run in the corridors. I’m in the sports club. I love playing basketball.")
         + p(f"<b>People at school:</b> {B}", f"<b>School rules:</b> {B}", f"<b>Places at school:</b> {B} {B}", f"<b>School clubs:</b> {B}"),
         p("<b>People at school:</b> headmaster (Mr Lopez)", "<b>School rules:</b> We mustn’t run in the corridors.", "<b>Places at school:</b> computer lab, sports hall", "<b>School clubs:</b> sports club")),
        ("ENG.5.1.V1", "Look at the pictures and complete the sentences with the correct country names.",
         resimler([("5-2-1", "Birleşik Krallık bayrağı tutan erkek çocuk", f"1. He is from {K}."), ("5-2-2", "Azerbaycan bayrağı tutan kız çocuk", f"2. She is from {K}."),
                   ("5-2-3", "Almanya bayrağı tutan erkek çocuk", f"3. He is from {K}."), ("5-2-4", "İtalya bayrağı tutan kız çocuk", f"4. She is from {K}.")]),
         ol(["the United Kingdom", "Azerbaijan", "Germany", "Italy"])),
        ("ENG.5.2.R2", "Read the text and complete the table.",
         metin("Emma’s favourite school subject is Maths. It is at quarter past nine on Monday. She uses a ruler and a pencil in this lesson.")
         + tablo(None, [["Name", "Emma"], ["Favourite School Subject", ""], ["Time", ""], ["Day", ""], ["Classroom Objects", ""]], True),
         tablo(None, [["Name", "Emma"], ["Favourite School Subject", "Maths"], ["Time", "9:15 a.m. (quarter past nine)"], ["Day", "Monday"], ["Classroom Objects", "ruler, pencil"]], True)),
        ("ENG.5.2.R3", "Read the text and answer the questions.",
         metin("Jane is a student. She does different activities in a week: On Mondays, she plays basketball with her friends at 3:00 p.m. On Wednesdays, she goes to swimming class with her sister at 5:00 p.m. On Saturdays, she visits her grandparents at 11:00 in the morning.")
         + soru_ol(["What time does Jane play basketball?", "Which activity does Jane do on Wednesdays?", "What time does Jane go to the swimming class?", "What does Jane do on Saturdays?", "When does Jane visit her grandparents?"]),
         ol(["She plays basketball at 3:00 p.m.", "She goes to swimming class.", "She goes to swimming class at 5:00 p.m.", "She visits her grandparents.", "On Saturdays, she visits her grandparents."])),
        ("ENG.5.2.V1", "Read the text and tick the classroom objects Tom puts in his school bag.",
         metin("Tom is getting ready for school. He puts his book, eraser and pencil into his school bag. He forgets his pencil case on the desk.")
         + resimler([("5-5-1", "kitap", "1. ☐"), ("5-5-2", "silgi", "2. ☐"), ("5-5-3", "kalem kutusu", "3. ☐"), ("5-5-4", "kurşun kalem", "4. ☐")]),
         ol(["✓ book", "✓ eraser", "✗ pencil case (He forgets it on the desk.)", "✓ pencil"])),
        ("ENG.5.3.R2", "Read the sentences and fill in the table.",
         metin("Elizabeth is short. She has got curly red hair. She usually wears a dress.", "Gerald is tall. He has got short straight dark brown hair. He often wears a jacket.", "Emily is of medium height. She has got long wavy brown hair. She sometimes wears a skirt.")
         + tablo(["", "Height", "Hair", "Clothes"], [["Elizabeth", "", "", ""], ["Gerald", "", "", ""], ["Emily", "", "", ""]], True),
         tablo(["", "Height", "Hair", "Clothes"], [["Elizabeth", "short", "curly red hair", "a dress"], ["Gerald", "tall", "short straight dark brown hair", "a jacket"], ["Emily", "of medium height", "long wavy brown hair", "a skirt"]], True)),
        ("ENG.5.3.R3", "Read the descriptions and write the names of people.",
         r("5-7", "Yan yana beş kişi, adları üstlerinde: Alex, Emma, Jack, Sophie, Oliver", "mb-tam")
         + ol([f"{K} is a tall girl with wavy brown hair. She usually wears a dress and comfortable shoes.", f"{K} is a short girl with long straight black hair. She usually wears a skirt, a blouse, and flat shoes.",
               f"{K} is an adult man. He is of average height and has got short grey hair. He usually wears glasses, a shirt, a jacket, and trousers.",
               f"{K} has got short curly blond hair. He usually wears a sweater, trousers, and boots.", f"{K} is a tall boy with short brown hair. He usually wears a T-shirt and trainers."]),
         ol(["Sophie", "Emma", "Oliver", "Jack", "Alex"])),
        ("ENG.5.3.G1", "Complete the text with the correct forms of the verbs given below. One is extra.",
         '<p class="mb-kutu">play · have got · go · wear · get up · do</p>'
         + metin(f"Tom is 10 years old. He {K} short brown hair and blue eyes. He usually {K} a T-shirt and jeans. He {K} at seven o’clock every morning. Then he {K} to school. After school, he {K} football with his friends."),
         p("Tom is 10 years old. He <b>has got</b> short brown hair and blue eyes. He usually <b>wears</b> a T-shirt and jeans. He <b>gets up</b> at seven o’clock every morning. Then he <b>goes</b> to school. After school, he <b>plays</b> football with his friends.", "<b>Extra:</b> do")),
        ("ENG.5.3.W3", "Look at the pictures below and write a paragraph about Paul’s after school routine.",
         r("5-9", "Dört resim: 3:00 p.m. ders çalışan çocuk; 4:30 p.m. futbol oynayan çocuk; 6:00 p.m. ailesiyle yemek yiyen çocuk; 9:30 p.m. uyuyan çocuk", "mb-tam") + soru_ol(["", "", "", ""]),
         ol(["Paul does his homework at 3:00 p.m.", "He plays football at 4:30 p.m.", "He has dinner with his family at 6:00 p.m.", "He goes to bed at 9:30 p.m."]) + ornek),
        ("ENG.5.3.W3", "Look at the picture and write two sentences about the physical appearance of the boy.",
         r("5-10", "Okul bahçesinde üniformalı, kıvırcık koyu saçlı bir erkek öğrenci", "mb-orta") + soru_ol(["", ""]),
         p("Şunlardan ikisi:") + "<ul><li>He has got curly hair. / He has got dark, curly hair.</li><li>He is slim / thin.</li><li>He is a young boy.</li><li>He is of medium height.</li></ul>" + ornek),
    ]
    S[6] = [
        ("ENG.6.2.R3", "Read the text and write True (T) or False (F) for the statements.",
         metin("<b>My School Day</b>", "Hello! My name is Emily. I am in Year 6 at Greenfield Lower Secondary School. There are 365 students in my school. Today is 15 October and I want to tell you about my school day.",
               "I get up at seven o’clock every weekday. I have breakfast with my family and then I walk to school. The school starts at half past eight. My classroom is on the second floor. Our first lesson on Mondays is Maths. On Tuesdays, we work in groups in our English lesson and make posters. My favourite day is Thursday because we do experiments in the science lab.",
               "At lunchtime, I eat in the school canteen with my friends. After school, I go to the library on the ground floor. There are 480 books there! I do my homework and read a story. I get back home at five o’clock.")
         + ol([f"{x} {K}" for x in ("Emily’s classroom is on the second floor.", "There are three hundred and fifty-six students in Emily’s school.", "Emily goes to school by bus.", "Students make posters in groups in English lessons on Tuesdays.", "Emily’s favourite day is Friday.", "There are four hundred and eighty books in the school library.")]),
         ol(["<b>T</b>", "<b>F</b> – There are 365 students.", "<b>F</b> – Emily walks to school.", "<b>T</b>", "<b>F</b> – Her favourite day is Thursday.", "<b>T</b>"])),
        ("ENG.6.2.V1", "Look at the pictures and write the classroom activities.",
         resimler([("6-2-1", "İki öğrenci aynı deftere bakarak birlikte çalışıyor", "1. w____ i__ p____"), ("6-2-2", "Bir öğrenci tahtanın önünde sınıfa sunum yapıyor", "2. g____ a p____"),
                   ("6-2-3", "Öğrenciler laboratuvarda deney yapıyor", "3. d__ an e____"), ("6-2-4", "Öğrenciler birlikte afiş hazırlıyor", "4. m____ a p____"),
                   ("6-2-5", "Öğrenciler öğretmenin sorusuna el kaldırıyor", "5. r____ y____ h____"), ("6-2-6", "Bir öğrenci defterine not alıyor", "6. t____ n____")]),
         ol(["work in pairs", "give a presentation", "do an experiment", "make a poster", "raise your hand", "take notes"])),
        ("ENG.6.2.R2", "Read the texts and write the best title for each text.",
         metin(f"<b>Text 1:</b> {B}", "Hi, I’m Oliver. I get up at seven o’clock every morning. I wash my face, have breakfast, and go to school by bus. After school, I do my homework and revise my lessons. In the evening, I watch TV with my family. I go to bed at ten o’clock.")
         + metin(f"<b>Text 2:</b> {B}", "Our school library is on the first floor. It is big and quiet. There are three hundred and twenty books in it. Three hundred of them are storybooks, and twenty of them are dictionaries. There are also thirty computers. Students study, read, and do research there after school.")
         + metin(f"<b>Text 3:</b> {B}", "Today is “The Race Day” at our school. The results of the running race are on the board. Ayşe is first, Jack is second, and Lily is third. My best friend Ali is twelfth. I am twenty-fifth on the list, but I am happy because it is my first race.")
         + p("<b>Titles</b>") + ol(["A Day in My Life", "The Big Race", "A Room Full of Books", "Our New Science Lab"], "A"),
         p("<b>Text 1:</b> A) A Day in My Life", "<b>Text 2:</b> C) A Room Full of Books", "<b>Text 3:</b> B) The Big Race", "<b>Extra:</b> D) Our New Science Lab")),
        ("ENG.6.1.R2", "Read the text quickly and answer the question.",
         metin("Hi, I’m Ömer. I am in Year 6 at Cumhuriyet Lower Secondary School in Bursa. Our school is big and has different clubs and activities. My favourite subject is English, so I join the creative writing club in the morning.",
               "At school, we always follow the rules and listen to our teachers carefully. I am also responsible for school celebrations. We organize the celebrations at ten o’clock.",
               "After school, I visit the school library on Tuesdays to borrow exciting storybooks. I love spending time at school because every day is interesting.")
         + soru_ol(["Where does he study?", "What is his favourite school subject?", "When does he visit the school library?", "What time do they organize the celebrations?"]),
         ol(["He studies at Cumhuriyet Lower Secondary School in Bursa.", "His favourite school subject is English.", "He visits the school library on Tuesdays after school.", "They organize the school celebrations at ten o’clock."])),
        ("ENG.6.1.V1", "Look at the pictures (1-5) and complete the sentences with the correct words.",
         r("6-5", "Numaralı beş resim: 1 sınavdan 100 almayı hayal ederek çalışan kız; 2 sınıf kurallarını anlatan öğretmen; 3 müdürle röportaj yapan öğrenci; 4 Türk bayrağı taşıyan öğrenci; 5 spor sahasında futbol oynayan çocuklar", "mb-orta")
         + ol([f"I study hard every day because I want to p{K} my English test.", f"We must always f{K} the school rules in the classroom.", f"The school newspaper reporter has an i{K} with our headmaster.",
               f"Selim is responsible for carrying the Turkish f{K} at the front of the group.", f"We play football and basketball on the s{K} f{K}."]),
         ol(["pass", "follow", "interview", "flag", "sports field"])),
        ("ENG.6.1.G1", "Read and circle the correct pronouns.",
         metin("Hello! I’m Metin. I always get up early and walk to school. I see Sarah every morning and I usually greet <b>(1) she / her</b> cheerfully. <b>(2) I / We</b> often go to school together. At school, we must listen to <b>(3) our / us</b> teachers carefully. In English classes, our teacher, Mr Black, gives <b>(4) him / us</b> projects and <b>(5) we / he</b> work in groups. When we need help, he always supports <b>(6) me / us</b>. After school, I sometimes visit the school library and do <b>(7) me / my</b> homework there. In the afternoon, I come back home and watch TV. In the evening, my parents cook for dinner and I usually help <b>(8) them / her</b> in the kitchen. After dinner, I read a book and go to bed early."),
         ol(["her", "We", "our", "us", "we", "us", "my", "them"])),
        ("ENG.6.3.R2", "Read the text and complete the sentence below.",
         metin("Oscar has got curly brown hair and green eyes. He is tall and slim. He has got a blue jacket and white trainers.") + p(f"<b>The text is mainly about</b> {B}"),
         p("Şunlardan biri:") + "<ul><li>Oscar’s appearance</li><li>Oscar’s physical appearance</li><li>Oscar’s appearance and clothes</li><li>what Oscar looks like</li></ul>" + ornek),
        ("ENG.6.3.V1", "Look at the pictures and complete the dialogue.",
         p("Tom and Lucy are packing their bags for a day at the sports centre.") + '<div class="mb-diyalog">'
         + "".join(f"<div>{r(a, alt)}<div>{p(*s)}</div></div>" for a, alt, s in [
             ("6-8-1", "forma, şort, çorap ve ayakkabı", [f"<b>Lucy:</b> We have football first. Have you got your (1) {K}?", "<b>Tom:</b> Yes. My shirt, shorts, and socks are in my bag."]),
             ("6-8-2", "mayo", [f"<b>Tom:</b> We can swim after football. Don’t forget your (2) {K}.", "<b>Lucy:</b> It’s already in my bag."]),
             ("6-8-3", "cüzdan", ["<b>Tom:</b> What about lunch?", "<b>Lucy:</b> We can buy sandwiches there.", f"<b>Tom:</b> Good idea! I’ve got some money in my (3) {K}."]),
             ("6-8-4", "bileklik", [f"<b>Lucy:</b> Great! Can you help me take off my (4) {K} before we leave? I never wear it when I play sports.", "<b>Tom:</b> Of course!"])]) + "</div>",
         ol(["kit / football kit", "swimsuit", "wallet", "bracelet"])),
        ("ENG.6.3.G1", "Look at the picture and complete the text with suitable words.",
         r("6-9", "Lily'nin aile fotoğrafı: anne, baba, erkek kardeşi, Lily ve ablası", "mb-tam")
         + metin(f"Hi! I’m Lily. I am eleven. This is a photo of my family. I <b>(1)</b> {K} got a brother and a sister. My brother, Jack, is 9 years old, so he is the <b>(2)</b> {K} member in our family. He <b>(3)</b> {K} got short curly hair and brown eyes. He is cheerful and always makes us smile. My sister, Emma, is 15 years old and <b>(4)</b> {K} than Jack and me. She is caring and helps us with our homework. My mum <b>(5)</b> {K} got a great voice and she often sings songs for us. My dad is the tallest and funniest person in our family. We <b>(6)</b> {K} got a great family and enjoy spending time together."),
         ol(["have", "youngest", "has", "older", "has", "have"])),
        ("ENG.6.3.W4", "Write four sentences about your best friend’s appearance and personality.",
         soru_ol(["", "", "", ""]),
         "<ul><li>My best friend / He / She has got short brown hair and green eyes.</li><li>He / She is tall and slim.</li><li>He / She is polite and friendly.</li><li>He / She always helps his / her friends.</li></ul>" + ornek),
    ]
    S[7] = [
        ("E7.1.R1", "Read the information below and answer the questions.",
         '<div class="mb-diyalog">' + "".join(f"<div>{r(f'7-1-{i}', a)}<div>{p('<b>' + a + '</b>', t)}</div></div>" for i, (a, t) in enumerate([
             ("Lina", "She is always on time for school. She never arrives late."), ("Tom", "He likes talking to people and makes friends easily."), ("Sally", "She always tells the truth. She never tells lies."),
             ("John", "He always thinks he is right. He doesn’t want to change his mind."), ("Emma", "She learns fast and understands the school subjects easily.")], 1)) + "</div>"
         + ol([f"Who is {x}? {K}" for x in ("smart", "outgoing", "punctual", "stubborn", "honest")]),
         ol(["Emma", "Tom", "Lina", "John", "Sally"])),
        ("E7.1.W1", "Look at the pictures, read the information below and complete the sentences.",
         resimler([("7-2-1", "Ada, okul koridorunda", "<b>Ada</b><br>Ada is a 14-year-old student. She is 1.60 meters tall and weighs 50 kilograms."), ("7-2-2", "Brian, okul bahçesinde", "<b>Brian</b><br>Brian is a 15-year-old student. He is 1.75 meters tall and weighs 65 kilograms.")])
         + ol([f"Brian is {B} Ada. (age)", f"Ada is {B} Brian. (height)", f"Brian is {B} Ada. (height)", f"Ada is {B} Brian. (weight)"]),
         ol(["older than", "shorter than", "taller than", "thinner than / slimmer than / lighter than"])),
        ("E7.2.R1", "Fill in the blanks with the correct names of the sports.",
         ol([f"It’s a team sport. Players hit a ball over a net with their hands. It is {K}.", f"It’s an outdoor sport. You need a bike and a helmet. It is {K}.", f"It’s both an individual and a team sport. You need a small ball, a table, and a racket. It is {K}.",
             f"It’s an individual sport. You need a bow and arrows. It is {K}.", f"It’s a water sport. You need a swimsuit and goggles. It is {K}."]),
         ol(["volleyball", "cycling", "table tennis", "archery", "swimming"])),
        ("E7.2.W1", "Look at John’s timetable and correct the sentences.",
         program() + soru_ol(["He goes swimming three times a week.", "He does archery on Tuesdays and Thursdays.", "He never goes cycling.", "He plays tennis three times a week.", "He goes swimming only at weekends."]),
         ol(["He goes swimming <b>four times</b> a week.", "He does archery on <b>Mondays and Fridays</b>.", "He <b>always</b> goes cycling.", "He plays tennis <b>twice</b> a week.", "He goes swimming on <b>Tuesdays, Thursdays, Saturdays and Sundays</b>."])),
        ("E7.3.W1", "Look at the timeline and write sentences about James.",
         '<div class="mb-diyalog tek"><div>' + r("7-5", "James: gözlüklü, gülümseyen bir adam") + "<div>"
         + tablo(None, [["1968", "Be born"], ["1991", "Graduate from the university"], ["1992", "Get married"], ["1994", "Buy a house"], ["1995", "Have a child"], ["2023", "Get retired"]], True) + "</div></div></div>" + soru_ol([""] * 6),
         ol(["He was born in 1968.", "He graduated from university in 1991.", "He got married in 1992.", "He bought a house in 1994.", "He had a child in 1995.", "He got retired in 2023."])),
        ("E7.3.R1", "Read the text and answer the questions.",
         metin("Barış Manço was a musician and a TV programme producer. He was born on 2<sup>nd</sup> January 1943 in İstanbul. He graduated from Şişli Terakki High School. Then, he moved to Belgium to study at the Royal Academy of Fine Arts. He came back to Türkiye in 1970. He got married to Lale Manço in 1978. They had two children. He produced a TV programme called ‘From 7 to 77 with Barış Manço’. He received awards in Japan in 1991 and 1995. He died on 1<sup>st</sup> February 1999.")
         + soru_ol(["<b>Where</b> was Barış Manço born?", "<b>Which</b> school did he graduate from?", "<b>When</b> did he get married?", "<b>How many</b> children did he have?", "<b>Did</b> he get any awards?", "<b>When</b> did he die?"]),
         ol(["He was born in İstanbul.", "He graduated from Şişli Terakki High School.", "He got married in 1978.", "He had two children.", "Yes, he did.", "He died on 1<sup>st</sup> February 1999."])),
        ("E7.3.R1", "Read the text and complete the table.",
         metin("Albert Einstein was born in Germany in 1879. He studied at the Swiss Federal Polytechnic in Zurich. He worked as a physicist and professor. He got married to Mileva Maric in 1903. He won the Nobel Prize in Physics. He died in 1955.")
         + tablo(None, [[x, ""] for x in ("Date of birth", "Place of birth", "Education", "Marriage", "Awards", "Death")], True),
         tablo(None, [["Date of birth", "1879"], ["Place of birth", "Germany"], ["Education", "Swiss Federal Polytechnic"], ["Marriage", "Mileva Maric (1903)"], ["Awards", "Nobel Prize (in Physics)"], ["Death", "1955"]], True)),
        ("E7.4.W1", "Read the text and complete the table.",
         metin("Giant pandas are mammals. They live in bamboo forests in China. They have got black and white fur. Giant pandas are about 1.5 meters tall. They weigh between 100 and 115 kg. They like eating bamboo very much. Pandas can climb and swim well. They usually live between 15 and 30 years.")
         + tablo(None, [[x, ""] for x in ("Kind/species", "Habitat", "Height", "Weight", "Food", "Lifespan")], True),
         tablo(None, [["Kind/species", "Giant panda (mammal)"], ["Habitat", "Bamboo forests, China"], ["Height", "About 1.5 meters tall"], ["Weight", "Between 100 and 115 kg"], ["Food", "Bamboo"], ["Lifespan", "Between 15 and 30 years"]], True)),
        ("E7.4.R1", "Read the text and answer the questions.",
         r("7-9", "Dağların önünde yürüyen tüylü bir mamut", "mb-orta kucuk")
         + metin("Woolly mammoths lived during the Ice Age. The last ones became extinct about 4,000 years ago. They were herbivores. They lived mainly in cold grasslands. Adults were about 3 to 3.5 metres tall. They weighed about 4 to 6 tonnes. Some scientists think they became extinct because of hunting and climate change.")
         + soru_ol(["When did they live?", "Were they carnivores?", "Where did they live?", "How much did they weigh?", "Why did mammoths become extinct?"]),
         ol(["They lived during the Ice Age.", "No, they weren’t.", "They lived mainly in cold grasslands.", "They weighed about 4 to 6 tonnes.", "Some scientists think they became extinct because of hunting and climate change."])),
        ("E7.4.R2", "Complete the sentences with the correct animal names.",
         ol([f"It is a mammal. It has got enormous ears and a trunk. It’s a/an {K}.", f"It is a wild cat. It has got spots on its fur. It is the fastest land animal. It’s a/an {K}.", f"It is an enormous sea mammal. It has got one or two holes on its head to breathe. It’s a/an {K}.",
             f"It is a very long reptile. It hasn’t got legs and it is a carnivore. It’s a/an {K}.", f"It is a large bird. It lives on high mountains and it is a carnivore. It’s a/an {K}.", f"It is very tall and has got a long neck. It lives in Africa and it is a herbivore. It’s a/an {K}."]),
         ol(["elephant", "cheetah", "whale", "snake", "eagle", "giraffe"])),
        ("E7.5.R1", "Answer the questions according to the sentences below.",
         metin("<b>Jack:</b> I am crazy about quiz shows because I think they are educational. I never watch commercials because they are annoying.", "<b>Mia:</b> I prefer watching sitcoms in the evenings because they are amusing and make me laugh. I can’t stand soap operas because they are ridiculous.",
               "<b>Leo:</b> I am fond of watching documentaries because they are informative. I think news is too depressing.")
         + soru_ol(["Why does Leo like watching documentaries?", "Does Mia prefer watching soap operas?", "What kind of TV programs does Jack prefer watching?", "Who prefers watching sitcoms?"]),
         ol(["Because he thinks they are informative.", "No, she doesn’t.", "He prefers watching quiz shows.", "Mia prefers watching sitcoms."])),
        ("E7.5.R2", "Read the sentences and complete the table below.",
         metin("<b>Oliver:</b> I watched a documentary about sea animals two days ago. It was very informative.", "<b>Clara:</b> I watched a soap opera yesterday. In my opinion, it was quite dull.", "<b>Ethan:</b> Last weekend, I watched a quiz show. I think it was really exciting.")
         + tablo(["", "TV Programme", "Time", "Opinion"], [["Oliver", "documentary", "…", "…"], ["Clara", "…", "yesterday", "…"], ["Ethan", "…", "…", "exciting"]], True),
         tablo(["", "TV Programme", "Time", "Opinion"], [["Oliver", "documentary", "<b>two days ago</b>", "<b>informative</b>"], ["Clara", "<b>soap opera</b>", "yesterday", "<b>dull</b>"], ["Ethan", "<b>quiz show</b>", "<b>last weekend</b>", "exciting"]], True)),
    ]
    S[8] = [
        ("E8.1.W1", "Read the invitation below. Complete the reply. Say you cannot come and give a reason.",
         metin("Dear Friend,", "I am organizing a birthday party at my house at 5 p.m. on Saturday, 25th October. There will be delicious food, music, and games. I would love to see you there! Please let me know by Thursday if you can join us.", "Love,<br>Arthur")
         + metin("Dear Arthur,", f"Thank you for {B}", f"I’m sorry, but {B} because {B}", f"Hope you have {B}", f"Love,<br>{K}"),
         p("Dear Arthur,", "Thank you for <b>inviting me to your birthday party</b>.", "I’m sorry, but <b>I can’t join you on Saturday</b> because <b>I have to visit my grandparents in another city</b>.", "Hope you have <b>a great party</b>!", "Love,<br>… (your name)") + ornek),
        ("E8.1.R1", "Read Clara’s blog post about her close friends. Write “T” for true or “F” for false.",
         metin("Hi, I’m Clara. I have three close friends, and we always back each other up. Emma is my best buddy because we have a lot in common. She always keeps my secrets, so I can always count on her. Grace is a bit stubborn, but she is honest and never tells lies. Lily is a laid-back person; she never gets worried about anything. Next Saturday, I am organising a slumber party at my house. Emma and Grace accepted my invitation immediately, but Lily refused it because she has to finish her science project.")
         + ol([f"{x} {K}" for x in ("Clara and her friends support each other all the time.", "Lily is laid-back, so she never gets anxious easily.", "Grace is an unreliable person because she often tells lies.", "All of Clara’s friends accepted her invitation to the slumber party.")], "a"),
         ol(["<b>T</b>", "<b>T</b>", "<b>F</b>", "<b>F</b>"], "a")),
        ("E8.2.R1", "Read the text about Harry’s daily routines and answer the questions.",
         metin("Hi! My name is Harry. I am a 14-year-old secondary school student. On weekdays, I always wake up early at 7.00 a.m. and have a healthy breakfast with my family. I usually go to school by bus. After school, I attend a chess club on Tuesdays and Thursdays because I am fond of board games. In the evenings, I usually do my homework first. Then, I listen to pop music or read detective books. I rarely watch TV because I think it is unbearable. At weekends, I love camping with my close friends. We pitch our tents and sit around the campfire.")
         + soru_ol(["How does Harry go to school?", "Why does Harry attend the chess club after school?", "What does Harry think about watching TV?", "What do Harry and his friends do at weekends?"], "a"),
         ol(["He goes to school by bus. / By bus.", "Because he is fond of board games.", "He thinks watching TV is unbearable. / He thinks it is unbearable.", "They go camping, pitch their tents, and sit around the campfire. / They go camping."], "a")),
        ("E8.2.W1", "Look at the pictures and write a short paragraph about Jack’s after school activities.",
         resimler([("8-4-1", "Jack parkta bisiklet sürüyor", "On Mondays and Thursdays"), ("8-4-2", "Jack arkadaşlarıyla futbol oynuyor", "On Wednesdays"), ("8-4-3", "Jack odasında kulaklıkla müzik dinliyor", "In his free time")]) + CIZ * 4,
         p("<b>Sample paragraph 1:</b> After school, Jack rides his bike in the park twice a week. On Wednesdays, Jack and his friends usually play football together. Finally, he listens to music in his free time.",
           "<b>Sample paragraph 2:</b> After school, Jack cycles in the park on Mondays and Thursdays. He usually plays soccer with his friends once a week. Finally, he enjoys listening to music in his free time.") + ornek),
        ("E8.3.R1", "Read the recipe for vegetable soup. Complete each answer with one word from the text.",
         metin("<b>Vegetable Soup</b>", "First, peel two carrots and one onion and cut them into small pieces. Next, heat some olive oil in a pot and fry the vegetables for five minutes. Then, pour four glasses of hot water into the pot and boil the soup. After that, add some salt and stir the soup with a spoon for ten minutes. Finally, serve the hot soup in bowls with fresh parsley on top.")
         + ol([f"How should we prepare the vegetables before cooking them?<br>→ We should peel and {K} them into small pieces.", f"What kind of liquid do we add after frying the vegetables?<br>→ We add hot {K} to the pot.",
               f"How long do we stir the soup after adding salt?<br>→ We stir it for {K} minutes.", f"What kitchen tool do we use while mixing the ingredients?<br>→ We use a {K}.", f"What do we put on top of the soup before serving it?<br>→ We put fresh {K} on it."], "a"),
         ol(["cut", "water", "ten / 10", "spoon", "parsley"], "a")),
        ("E8.3.W1", "Part A. Complete the recipe with the correct linkers. Part B. Order the pictures from 1 to 5 according to the recipe steps.",
         p("<b>Part A</b>") + ol([f"{K}, cut two slices from a loaf of bread.", f"{K}, spread some butter or cream cheese on one slice.", f"{K}, put some cheese slices and tomato pieces on it.", f"{K}, cover it with the second slice of bread.", f"{K}, cut the sandwich into two halves and serve it on a plate."], "a")
         + p("<b>Part B</b>") + resimler([("8-6-1", "üstü ikinci dilimle kapatılmış sandviç", K), ("8-6-2", "ikiye kesilip tabağa konmuş sandviç", K), ("8-6-3", "üstünde peynir ve domates olan ekmek dilimi", K), ("8-6-4", "dilimlenen ekmek", K), ("8-6-5", "üstüne krem peynir sürülen ekmek dilimi", K)], "bes"),
         p("<b>Part A</b>") + ol(["First", "Second / Next / Then / After that", "Next / Then / After that", "Next / Then / After that", "Finally"], "a") + p("<b>Part B</b> (soldan sağa): 4, 5, 3, 1, 2")),
        ("E8.3.R2", "Read the texts and write the correct word or phrase for each definition from the texts.",
         "".join(metin(f"<b>{n}.</b> {t}") + ol([f"{a}: {K}", f"{b}: {K}"], "a") for n, t, a, b in [
             ("I", "I am making a birthday cake for my sister today. First, I whisk the eggs and sugar in a bowl. Second, I add the flour and mix them well. Next, I pour the mixture into a baking tray. After that, I bake it in the preheated oven for 30 minutes until it rises. Finally, I serve it.", "A cake made to celebrate someone’s birthday", "To cook something (like cakes, bread, or biscuits) in an oven"),
             ("II", "We are preparing dinner for the family. We put olive oil and spices on a whole chicken. Then, we roast it in a hot oven for an hour until it turns brown.", "The meal you eat in the evening", "To cook something (like meat) in an oven"),
             ("III", "I want to make a healthy vegetable soup. First, I fill a big pot with water and put it on the stove. Then, I wait until the water boils. Finally, I put the chopped vegetables into the boiling water and boil them.", "Good for your health", "To cook food in very hot water (with bubbles) in a pot"),
             ("IV", "My brother loves french fries. I put some oil in a pan. When the oil gets very hot, I fry the potatoes until they turn golden brown.", "Long, thin pieces of potato that are cooked in hot oil", "To cook something in hot oil in a pan")]),
         p("<b>I.</b> a. birthday cake · b. bake", "<b>II.</b> a. dinner · b. roast", "<b>III.</b> a. healthy · b. boil", "<b>IV.</b> a. french fries · b. fry")),
        ("E8.4.R1", "Put the telephone conversation into the correct order. Write 1–6 in the boxes.",
         ol([f"{x} {K}" for x in ("I’m sorry, she is out at the moment. Would you like to leave a message?", "Hello, this is Julia speaking. Could I speak to Sarah, please?", "Thank you. Have a good day!", "Yes, please. Could you ask her to call me back when she is available?", "Good morning, TRS&amp;LKR Company. How can I help you?", "Sure, I’ll take a note and give her your message.")], "A"),
         p("<b>1</b> – E · <b>2</b> – B · <b>3</b> – A · <b>4</b> – D · <b>5</b> – F · <b>6</b> – C", "Kutulara sırayla: A 3, B 2, C 6, D 4, E 1, F 5")),
        ("E8.4.W1", "Complete the missing parts of the telephone conversations using the prompts in brackets.",
         metin("<b>Dialogue 1</b>", "<b>Secretary:</b> MHMT Technology, good morning. How can I help you?", f"<b>You:</b> Hello, this is Clara. <b>1)</b> {B}<br><small>(Ask to speak to Mr Brown.)</small>", "<b>Secretary:</b> I’m sorry, Mr Brown is in a meeting right now. Would you like to leave a message?", f"<b>You:</b> <b>2)</b> {B}<br><small>(Ask the secretary to tell Mr Brown to call you back.)</small>")
         + metin("<b>Dialogue 2</b>", "<b>You:</b> Hello, may I speak to David, please?", "<b>David’s mum:</b> Hang on a minute, I’ll get him... Oh, I’m sorry, he is taking a shower at the moment. Can I take your message?", f"<b>You:</b> <b>3)</b> {B}<br><small>(Say “No, thank you.” and tell her you will call back later.)</small>"),
         ol(["May I speak to Mr Brown, please? / Could I talk to Mr Brown, please? / Can you put me through to Mr Brown?", "Yes, please. Could you ask him to call me back? / Yes, please. Can you tell him to return my call?", "No, thank you. I will call back later. Goodbye. / No, thanks. I’ll try again later. Have a nice day. / No, that’s fine. I’ll call him later. Thanks."]) + ornek),
        ("E8.5.R1", "Read the short texts about teenagers’ Internet habits. Match each paragraph with the correct main idea from the list. Two ideas are extra.",
         p("<b>Main Ideas</b>") + ol(["Booking tickets and planning travel online", "Using the Internet for entertainment and social media", "Online shopping and looking for good prices", "Using the Internet for educational purposes and research", "Keeping in touch with family and making video calls", "Playing multiplayer online games with a team"], "A")
         + metin(f"<b>1. Tim</b> {K}", "I spend about two hours online every day. I usually log on to my favourite video platforms to watch funny clips and listen to music. I also check my friends’ photos and share comments on social media.")
         + metin(f"<b>2. Zeynep</b> {K}", "The Internet helps me with my schoolwork. Whenever I have a science project, I use search engines to look for information. I also download e-books and watch videos to improve my English.")
         + metin(f"<b>3. Arthur</b> {K}", "I am crazy about computer games. After I finish my homework, I connect to the Net to play online games with my team members. We put on our headsets and communicate while playing.")
         + metin(f"<b>4. Sophie</b> {K}", "I rarely visit physical stores nowadays. I prefer browsing online shopping websites because I can compare prices easily. I always search for special discounts before buying clothes or books."),
         ol(["Tim: <b>B</b>", "Zeynep: <b>D</b>", "Arthur: <b>F</b>", "Sophie: <b>C</b>"]) + p("<b>Extra:</b> A and E")),
        ("E8.5.R2", "Look at the chart about teenagers’ Internet habits and answer the questions.",
         grafik() + soru_ol(["What is the least popular online activity among teenagers?", "Do more teenagers use the Internet to play games or to do homework?", "What percentage of teenagers use the web for online shopping?", "Which activity is more popular than playing games?"], "a"),
         ol(["Shopping online. / Shopping online is the least popular online activity among teenagers.", "More teenagers use the Internet to play games.", "30%. / 30% of teenagers use the web for online shopping.", "Using social media. / Using social media is more popular than playing games."], "a")),
    ]
    return S


def pdf(s):
    return f"{DOSYA}{s}-sinif-ingilizce-1-donem-2-yazili-meb.pdf"


STIL = f'<link rel="stylesheet" href="{DOSYA}meb.css?v={SURUM}">'
BETIK = ("<script>(function(){var b=document.getElementById('mb-hepsi'),d=[].slice.call(document.querySelectorAll('.mb-cevap'));if(!b)return;"
         "function y(){var a=d.every(function(x){return x.open});b.textContent=a?'🙈 Bütün cevapları kapat':'👀 Bütün cevapları aç';b.dataset.a=a?1:''}"
         "b.addEventListener('click',function(){var a=!b.dataset.a;d.forEach(function(x){x.open=a})});d.forEach(function(x){x.addEventListener('toggle',y)});y()})()</script>")


def sinif_govde(S, s, liste, sen):
    """sen: kazanım → hangi senaryolarda (yazili_listesi'nden)"""
    from_ = S.yazili_yol(s, *DONEM)
    g = [STIL, f'<div class="ig-bas eh-cam yz-bas"><span class="gr-kucuk">{s}. Sınıf İngilizce · 1. Dönem 2. Yazılı · MEB</span><h1>{s}. Sınıf MEB Yazılıya Hazırlık Soruları ve Cevapları</h1>'
         f'<p>Millî Eğitim Bakanlığının yayımladığı <b>{len(liste)} soru</b>. Önce soruyu kendin çöz, sonra altındaki <b>“Cevabı göster”</b> satırına dokun.</p>'
         '<p class="yz-not">ℹ️ MEB bu soruları yazılı öncesi çalışma için hazırladı; sınavın örnek soruları değildir. Etiketlerde, sorunun kazanımının hangi senaryolarda olduğu yazıyor.</p>'
         f'<div class="cl-dugmeler"><a class="cl-dugme" href="{pdf(s)}?v={SURUM}" target="_blank" rel="noopener">📄 MEB’in PDF’ini aç</a><button type="button" class="cl-dugme ikincil" id="mb-hepsi">👀 Bütün cevapları aç</button></div>'
         '<nav class="mb-git" aria-label="Sorular">' + "".join(f'<a href="#soru-{i}" aria-label="{i}. soru">{i}</a>' for i in range(1, len(liste) + 1)) + "</nav></div>"]
    for i, (kz, yon, soru, cevap) in enumerate(liste, 1):
        assert kz in sen, f"{s}. sınıf {i}. soru: {kz} senaryolarda yok"
        n = sen[kz]
        g.append(f'<section class="eh-cam mb-soru" id="soru-{i}"><header><b class="mb-no">{i}</b><a class="mb-etiket" href="{from_}#dagilim">{S.BECERI_IKON.get(kz.split(".")[-1][0], "")} {kz} · '
                 + ("Bütün senaryolarda" if len(n) == 5 else "Senaryo " + ", ".join(map(str, n))) + f'</a></header><h2 lang="en">{yon}</h2><div class="mb-govde" lang="en">{soru}</div>'
                 f'<details class="mb-cevap"><summary><span class="mb-ac">Cevabı göster</span><span class="mb-kapa">Cevabı gizle</span></summary><div lang="en">{cevap.replace(chr(60) + "p class=" + chr(34) + "mb-ornek" + chr(34), chr(60) + "p lang=" + chr(34) + "tr" + chr(34) + " class=" + chr(34) + "mb-ornek" + chr(34))}</div></details></section>')
    g.append('<section class="ig-bolum"><h2>Sırada ne var?</h2><nav class="ig-arac" aria-label="Sonraki adım">'
             f'<a class="ig-arac-k bronz" href="{from_}"><span class="i" aria-hidden="true">🎯</span><span class="m"><b>{s}. sınıf yazılısında neler çıkar?</b><small>Senaryo senaryo kazanımlar ve hazırlık sınavları</small></span><span class="o" aria-hidden="true">→</span></a>'
             f'<a class="ig-arac-k petrol" href="{YOL}"><span class="i" aria-hidden="true">📘</span><span class="m"><b>Öteki sınıflar</b><small>5, 6, 7 ve 8. sınıf MEB soruları</small></span><span class="o" aria-hidden="true">→</span></a></nav>'
             '<p class="yz-not">Kaynak: MEB Temel Eğitim Genel Müdürlüğü, “Yazılıya Hazırlanıyorum”, 1. Dönem 2. Yazılı. Sorular MEB’in <a href="https://mebi.eba.gov.tr/" target="_blank" rel="noopener">mebi.eba.gov.tr</a> sitesinde de yayımlandı.</p></section>' + BETIK)
    return "\n".join(g)


def tanit(s=None):
    """/yazili/ (s yok) ve sınıfın yazılı sayfasındaki bağlantı kartı"""
    y, a = (f"{YOL}{s}-sinif/", f"{s}. sınıf MEB hazırlık soruları") if s else (YOL, "MEB’in hazırlık soruları yayımlandı")
    return (f'<a class="ig-arac-k bronz yz-tanit" href="{y}"><span class="i" aria-hidden="true">📘</span><span class="m"><b>{a}</b>'
            '<small>Soruları çöz, cevabı dokununca gör; PDF’i de burada</small></span><span class="yz-tanit-git">Soruları aç →</span></a>')


def yaz(S, senaryolar, adresler, arama):
    """S: seo_sayfalar modülü; senaryolar: yazili_listesi()"""
    Q, kart = sorular(), []
    kok = [("Ana sayfa", "/"), ("Yazılıda neler çıkar?", S.YAZILI_YOL)]
    for s, liste in Q.items():
        sen = {}
        for x in senaryolar[(s, *DONEM)]:
            for z in x["kazanimlar"]:
                sen.setdefault(z["kod"], []).append(x["senaryo"])
        y = f"{YOL}{s}-sinif/"
        b = f"{s}. Sınıf İngilizce 1. Dönem 2. Yazılı MEB Hazırlık Soruları ve Cevapları"
        S.yaz(y, S.sayfa(y, b + " (PDF) — Eray Hocam", S.kisalt(f"MEB’in yayımladığı {s}. sınıf İngilizce 1. dönem 2. yazılıya hazırlık soruları: {len(liste)} soru, tıklayınca açılan cevaplar ve PDF. Temalar: {TEMA_AD[s]}."),
                         kok + [("MEB hazırlık soruları", YOL), (f"{s}. Sınıf", y)], sinif_govde(S, s, liste, sen), govde_sinif="yz-sayfa"))
        adresler.append((y, "0.8"))
        arama["S"].append([b, TEMA_AD[s] + " MEB yazılıya hazırlanıyorum", s, y])
        kart.append(f'<div class="cl-kart eh-cam ig-renkli mb-kart" style="{S.renk(S.SINIF_RENK[s], 0.2)}"><span class="gr-kucuk">{len(liste)} soru · cevaplı</span><h2>{s}. Sınıf</h2><p>{e(TEMA_AD[s])}</p>'
                    f'<div class="cl-dugmeler"><a class="cl-dugme" href="{y}">Soruları çöz</a><a class="cl-dugme ikincil" href="{pdf(s)}?v={SURUM}" target="_blank" rel="noopener">📄 PDF</a></div></div>')
    govde = (STIL + '<div class="ig-bas eh-cam yz-bas"><span class="gr-kucuk">1. Dönem 2. Yazılı · MEB</span><h1>MEB İngilizce Yazılıya Hazırlık Soruları</h1>'
             '<p>Millî Eğitim Bakanlığı 1. dönem 2. yazılı için hazırlık sorularını yayımladı. Sınıfını seç, soruları ekranda çöz; cevaplar soruya dokununca açılır. İstersen PDF’ini aç ya da yazdır.</p>'
             '<p class="yz-not">ℹ️ Bu sorular çalışma içindir; MEB’in notuna göre sınavın örnek soruları değildir.</p></div>'
             f'<div class="cl-izgara ig-iki">{"".join(kart)}</div>'
             f'<section class="ig-bolum"><nav class="ig-arac" aria-label="Yazılı"><a class="ig-arac-k bronz" href="{S.YAZILI_YOL}"><span class="i" aria-hidden="true">🎯</span><span class="m"><b>Yazılıda neler çıkar?</b><small>Senaryolar, kazanımlar, hazırlık sınavları ve sınav tarihleri</small></span><span class="o" aria-hidden="true">→</span></a></nav>'
             '<p class="yz-not">Kaynak: MEB Temel Eğitim Genel Müdürlüğü, “Yazılıya Hazırlanıyorum”. Sorular MEB’in <a href="https://mebi.eba.gov.tr/" target="_blank" rel="noopener">mebi.eba.gov.tr</a> sitesinde de yayımlandı.</p></section>')
    S.yaz(YOL, S.sayfa(YOL, "MEB İngilizce 1. Dönem 2. Yazılı Hazırlık Soruları ve Cevapları (5–8. Sınıf, PDF) — Eray Hocam",
                       "MEB’in yayımladığı 5, 6, 7 ve 8. sınıf İngilizce 1. dönem 2. yazılıya hazırlık soruları: ekranda çöz, cevapları dokununca gör, PDF’ini indir.",
                       kok + [("MEB hazırlık soruları", YOL)], govde, govde_sinif="yz-sayfa"))
    adresler.append((YOL, "0.8"))


def resimleri_kes():
    import pymupdf
    from PIL import Image
    klasor = os.path.join(KOK, "ortak", "yazili-meb", "resim")
    os.makedirs(klasor, exist_ok=True)
    belge = {s: pymupdf.open(os.path.join(KOK, *pdf(s).strip("/").split("/"))) for s in (5, 6, 7, 8)}
    o = {}
    for ad, (s, no, *k) in KES.items():
        q = belge[s][no - 1].get_pixmap(dpi=200, clip=pymupdf.Rect([v * .72 for v in k]))
        im = Image.frombytes("RGB", (q.width, q.height), q.samples)
        im.save(os.path.join(klasor, ad + ".webp"), quality=82, method=6)
        o[ad] = im.size
    json.dump(o, open(os.path.join(klasor, "olcu.json"), "w", encoding="utf-8"))
    print(len(o), "resim")


if __name__ == "__main__":
    import sys
    if "--resim" in sys.argv:
        resimleri_kes()
