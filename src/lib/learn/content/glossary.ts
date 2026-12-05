import type { Term } from '../types';

/**
 * The glossary: one entry for every key in GLOSSARY_KEYS, in the same order.
 * Islamic terms follow the usage of the Muslim Board of Uzbekistan (muslim.uz); amounts that change each year
 * (nisab, fitr, fidya) are never written here — the Board's Fatwa Center announces them.
 */
export const GLOSSARY: Term[] = [
  {
    key: 'budget',
    term: { uz: 'Byudjet', ru: 'Бюджет', en: 'Budget' },
    def: {
      uz: 'Pulni maʼlum davrga, odatda bir oyga rejalashtirish: qancha pul keladi, nimaga qancha ketadi va qanchasi jamgʻariladi. Reja oldindan tuziladi, keyin haqiqiy xarajatlar bilan solishtiriladi.',
      ru: 'План, как вы распорядитесь деньгами за период, обычно за месяц: сколько придёт, на что и сколько уйдёт, сколько отложите. План составляют заранее, а потом сверяют с реальными тратами.',
      en: 'A plan for how you’ll use money over a period, usually a month: how much comes in, what it goes on and how much you save. You make it in advance, then compare it with what you actually spent.',
    },
  },
  {
    key: 'safe-to-spend',
    term: { uz: 'Bugun sarflash mumkin', ru: 'Можно потратить', en: 'Safe to spend' },
    def: {
      uz: 'Har kuni bitta raqam: oyni buzmasdan bugun qancha sarflash mumkin. Puldon oylik rejadan shu oy sarflangan pulni va hali oldinda turgan muntazam toʻlovlarni ayiradi, qolganini oy oxirigacha qolgan kunlarga boʻladi. Bugun kamroq sarflasangiz, ertangi summa biroz oshadi.',
      ru: 'Одно число в день: сколько можно потратить сегодня, не сорвав месяц. Puldon берёт план на месяц, вычитает уже потраченное и регулярные платежи, которые ещё впереди, и делит остаток на оставшиеся дни. Потратили сегодня меньше — завтра сумма немного вырастет.',
      en: 'One number a day: how much you can spend today without breaking the month. Puldon takes your monthly plan, subtracts what you’ve already spent and the regular payments still due, and divides the rest by the days left. Spend less today and tomorrow’s amount goes up a little.',
    },
  },
  {
    key: 'income',
    term: { uz: 'Daromad', ru: 'Доход', en: 'Income' },
    def: {
      uz: 'Sizga keladigan pul: maosh, biznesdan tushum, pensiya, stipendiya, sovgʻa qilingan pul yoki omonat foizi. Byudjet daromaddan boshlanadi: avval qancha pul kelishini bilib oling, keyin xarajatlarni rejalang.',
      ru: 'Деньги, которые к вам приходят: зарплата, выручка от бизнеса, пенсия, стипендия, подаренные деньги или проценты по вкладу. Бюджет начинается с дохода: сначала узнайте, сколько приходит, потом планируйте траты.',
      en: 'Money that comes to you: salary, business takings, a pension, a stipend, money given as a gift or interest on a deposit. A budget starts with income: first find out how much comes in, then plan your spending.',
    },
  },
  {
    key: 'expense',
    term: { uz: 'Xarajat', ru: 'Расход', en: 'Expense' },
    def: {
      uz: 'Sizdan chiqib ketadigan pul: oziq-ovqat, yoʻl, kommunal toʻlovlar, kredit toʻlovi, sovgʻalar. Xarajatlar doimiy (ijara, internet) va oʻzgaruvchan (kafe, kiyim) boʻladi; har birini yozib borsangiz, pul qayerga ketayotgani koʻrinadi.',
      ru: 'Деньги, которые от вас уходят: продукты, проезд, коммунальные платежи, платёж по кредиту, подарки. Расходы бывают постоянные (аренда, интернет) и переменные (кафе, одежда); если записывать каждый, видно, куда уходят деньги.',
      en: 'Money that goes out: food, transport, utility bills, loan payments, gifts. Some expenses are fixed (rent, internet) and some vary (cafés, clothes); writing each one down shows where your money really goes.',
    },
  },
  {
    key: 'savings-rate',
    term: { uz: 'Jamgʻarish ulushi', ru: 'Норма сбережений', en: 'Savings rate' },
    def: {
      uz: 'Daromadning sarflanmay qolgan qismi, foizda. Masalan, 5 mln soʻm daromaddan 1 mln soʻm qolsa, jamgʻarish ulushi 20% boʻladi. Ulushni kuzatish qulay: daromad oʻzgarsa ham, u qanchalik yaxshi jamgʻarayotganingizni koʻrsatadi.',
      ru: 'Какая доля дохода остаётся, а не тратится, в процентах. Например, если из дохода 5 млн сумов остался 1 млн, норма сбережений — 20%. Долю удобно отслеживать: даже когда доход меняется, она показывает, насколько хорошо вы сберегаете.',
      en: 'The share of your income you keep rather than spend, as a percentage. For example, if 1 million so‘m is left from an income of 5 million, your savings rate is 20%. The share is handy to track: even when income changes, it shows how well you’re saving.',
    },
  },
  {
    key: 'buffer',
    term: { uz: 'Xavfsizlik yostigʻi', ru: 'Финансовая подушка', en: 'Emergency cushion' },
    def: {
      uz: 'Kutilmagan holatlar uchun alohida saqlanadigan pul: ishsiz qolish, kasallik, buzilgan texnika. Odatda 3–6 oylik xarajatga teng zaxira tavsiya qilinadi. Uni tez olsa boʻladigan joyda saqlang va faqat haqiqiy favqulodda holatda ishlating.',
      ru: 'Деньги, отложенные на непредвиденные случаи: потеря работы, болезнь, сломанная техника. Обычно советуют запас на 3–6 месяцев расходов. Держите его там, откуда деньги можно быстро снять, и тратьте только в настоящей беде.',
      en: 'Money kept aside for surprises: losing a job, illness, a broken appliance. The usual advice is 3–6 months of spending. Keep it somewhere you can reach quickly, and use it only for real emergencies.',
    },
  },
  {
    key: 'sinking-fund',
    term: { uz: 'Katta xarajat uchun jamgʻarma', ru: 'Копилка на крупный расход', en: 'Sinking fund' },
    def: {
      uz: 'Oldindan maʼlum katta xarajat uchun har oy ozgina pul ajratish: Navroʻz, maktabga tayyorgarlik, qishki isitish, toʻy. Shunda vaqti kelganda pul tayyor turadi. Puldonning «Katta xarajatlar» boʻlimida summa va sanani kiritasiz, u har oy qancha ajratish kerakligini hisoblab beradi.',
      ru: 'Небольшая сумма каждый месяц на заранее известный крупный расход: Навруз, сборы в школу, отопление зимой, той. Когда придёт время, деньги уже будут. В разделе «Крупные расходы» в Puldon вы указываете сумму и дату, и он считает, сколько откладывать в месяц.',
      en: 'Putting a little aside every month for a big cost you know is coming: Navruz, getting ready for school, winter heating, a to‘y. When the day comes, the money is ready. In Puldon’s “Big known costs” you enter the amount and the date, and it works out how much to set aside each month.',
    },
  },
  {
    key: 'envelope',
    term: { uz: 'Konvert', ru: 'Конверт', en: 'Envelope' },
    def: {
      uz: 'Bitta maqsad uchun ajratilgan summa, masalan «Oziq-ovqat» yoki «Yoʻl». Shu maqsaddagi xarajat oʻz konvertidan chiqadi; konvert boʻshasa, boshqasidan pul oʻtkazmaguningizcha bu maqsadga pul yoʻq. Puldonda konvertlar usulida xarajat oʻz konvertidan ayriladi, qolgan pul esa keyingi oyga oʻtadi.',
      ru: 'Сумма, выделенная на одну цель, например «Продукты» или «Проезд». Траты на эту цель идут из её конверта; если он пуст, денег на неё нет, пока не переложите из другого. В Puldon при методе конвертов траты списываются из своего конверта, а остаток переходит на следующий месяц.',
      en: 'A set amount for one purpose, such as “Food” or “Transport”. Spending on it comes out of that envelope; when it’s empty, there’s no more for that purpose until you move money from another one. With the envelope method in Puldon, spending comes out of its envelope and what’s left rolls over to next month.',
    },
  },
  {
    key: 'zero-based',
    term: { uz: 'Nol asosli byudjet', ru: 'Бюджет с нуля', en: 'Zero-based budget' },
    def: {
      uz: 'Daromadning har bir soʻmiga vazifa berish — xarajat, jamgʻarma yoki qarz toʻlovi — toki taqsimlanmagan pul qolmaguncha. Masalan, 6 mln soʻm daromadning hammasi maqsadlarga boʻlinadi va «ortiqcha» pul qolmaydi. Bu hammasini sarflash degani emas: jamgʻarish ham vazifa.',
      ru: 'Каждый сум дохода получает задачу — расходы, сбережения или погашение долга, — пока не останется ни одного нераспределённого. Например, весь доход в 6 млн сумов делится по целям, и «лишних» денег не остаётся. Это не значит всё потратить: сбережения — тоже задача.',
      en: 'Giving every so‘m of income a job, such as spending, savings or debt repayment, until nothing is left unassigned. For example, an income of 6 million so‘m is split across purposes so no money is left “floating”. It doesn’t mean spending everything: saving is a job too.',
    },
  },
  {
    key: 'kakeibo',
    term: { uz: 'Kakeibo', ru: 'Какейбо', en: 'Kakeibo' },
    def: {
      uz: 'Yaponcha pul kundaligi usuli. Xarajatlar toʻrt guruhga yoziladi: zarur, ixtiyoriy, madaniyat va kutilmagan. Oy boshida «Qancha pulim bor?» va «Qancha tejamoqchiman?», oy oxirida «Qancha sarfladim?» va «Nimani yaxshiroq qilaman?» deb soʻraysiz. Puldonda xarajatlar shu guruhlarga ajratiladi, javoblar esa oyma-oy kundalikda saqlanadi.',
      ru: 'Японский метод денежного дневника. Расходы записывают в четыре группы: необходимое, желания, культура и непредвиденное. В начале месяца вы отвечаете на вопросы «Сколько у меня денег?» и «Сколько хочу сберечь?», в конце — «Сколько потратил?» и «Что сделать лучше?». В Puldon траты сами раскладываются по группам, а ответы хранятся в дневнике по месяцам.',
      en: 'The Japanese money diary method. Spending is written down in four groups: survival, optional, culture and unexpected. At the start of the month you ask “How much do I have?” and “How much do I want to save?”, and at the end “How much did I spend?” and “How can I do better?”. Puldon sorts your spending into the groups and keeps your answers in a month-by-month diary.',
    },
  },
  {
    key: 'pay-first',
    term: { uz: 'Avval oʻzingizga toʻlang', ru: 'Сначала заплати себе', en: 'Pay yourself first' },
    def: {
      uz: 'Daromad kelishi bilan avval jamgʻarmani ajratib, qolganini sarflash. Masalan, maosh kelgan kuni uning 20 foizini darhol jamgʻarma hisobiga oʻtkazasiz. Puldonda daromad kelganda bot siz tanlagan ulushni ajratishni taklif qiladi, qolgani esa toifa limitlarisiz erkin sarflanadi.',
      ru: 'Как только приходит доход, сначала откладываете сбережения, а тратите то, что осталось. Например, в день зарплаты сразу переводите 20% на сберегательный счёт. В Puldon, когда приходит доход, бот предлагает отложить выбранную долю, а остальное можно тратить свободно, без лимитов по категориям.',
      en: 'Putting savings aside as soon as income arrives and spending what’s left. For example, on payday you move 20% to your savings account straight away. In Puldon, when income arrives the bot offers to put your chosen share aside, and the rest is free to spend with no category limits.',
    },
  },
  {
    key: 'needs-wants',
    term: { uz: 'Ehtiyoj va istak', ru: 'Потребности и желания', en: 'Needs and wants' },
    def: {
      uz: 'Ehtiyoj — busiz yashab boʻlmaydigan narsa: oziq-ovqat, uy-joy, yoʻl, dori. Istak — yoqimli, lekin busiz ham boʻladigan narsa: kafe, yangi telefon, brend kiyim. Pul kam boʻlganda avval ehtiyojlarni yoping, istaklar esa kutib tursin.',
      ru: 'Потребность — то, без чего не обойтись: еда, жильё, проезд, лекарства. Желание — приятно, но можно и без него: кафе, новый телефон, брендовая одежда. Когда денег мало, сначала закройте потребности, а желания пусть подождут.',
      en: 'A need is something you can’t do without: food, housing, transport, medicine. A want is nice to have, but you’d manage without it: cafés, a new phone, brand-name clothes. When money is tight, cover needs first and let wants wait.',
    },
  },
  {
    key: 'impulse',
    term: { uz: 'Oʻylamay qilingan xarid', ru: 'Импульсивная покупка', en: 'Impulse purchase' },
    def: {
      uz: 'Rejasiz, oʻsha zahoti qilingan xarid: chegirma yoki chiroyli reklamani koʻrib, olib qoʻyilgan narsa. Bunday xaridlar sezdirmasdan byudjetni yeydi. Oddiy qoida: biror narsa olgingiz kelsa, bir necha kun kuting — koʻp istaklar oʻtib ketadi.',
      ru: 'Покупка на месте, без плана: увидели скидку или красивую рекламу — и купили. Такие покупки незаметно съедают бюджет. Простое правило: захотелось что-то купить — подождите несколько дней, многие желания проходят.',
      en: 'Something bought on the spot, without a plan: you saw a discount or a slick ad and bought it. These purchases quietly eat into a budget. A simple rule: when you want something, wait a few days — many wants pass.',
    },
  },
  {
    key: 'inflation',
    term: { uz: 'Inflyatsiya', ru: 'Инфляция', en: 'Inflation' },
    def: {
      uz: 'Vaqt oʻtishi bilan narxlarning umumiy oshishi, natijada bir xil pulga kamroq narsa olinadi. Masalan, inflyatsiya yiliga 10% boʻlsa, bugun 100 ming soʻm turgan narsalar bir yildan keyin taxminan 110 ming soʻm turadi. Shu sababli uyda yotgan naqd pul asta-sekin qadrsizlanadi.',
      ru: 'Общий рост цен со временем, из-за которого на те же деньги можно купить меньше. Например, при инфляции 10% в год то, что сегодня стоит 100 тысяч сумов, через год будет стоить около 110 тысяч. Поэтому наличные, лежащие дома, постепенно теряют ценность.',
      en: 'Prices rising across the board over time, so the same money buys less. For example, with inflation of 10% a year, things that cost 100,000 so‘m today cost about 110,000 a year later. That’s why cash kept at home slowly loses value.',
    },
  },
  {
    key: 'exchange-rate',
    term: { uz: 'Valyuta kursi', ru: 'Курс валюты', en: 'Exchange rate' },
    def: {
      uz: 'Bir valyutaning boshqa valyutadagi narxi. Masalan, dollar kursi — bir dollar uchun necha soʻm toʻlashingiz. Kurs har kuni oʻzgaradi, banklarda esa valyutani sotib olish va sotish kurslari farq qiladi.',
      ru: 'Цена одной валюты в другой. Например, курс доллара — это сколько сумов нужно отдать за один доллар. Курс меняется каждый день, а в банках курсы покупки и продажи различаются.',
      en: 'The price of one currency in another. For example, the dollar rate is how many so‘m you pay for one dollar. Rates change every day, and banks buy and sell at different rates.',
    },
  },
  {
    key: 'cbu-rate',
    term: { uz: 'Markaziy bank kursi', ru: 'Курс ЦБ', en: 'CBU rate' },
    def: {
      uz: 'Oʻzbekiston Respublikasi Markaziy banki har kuni belgilaydigan rasmiy valyuta kursi. U soliq, bojxona va buxgalteriya hisoblarida ishlatiladi. Bankda pul almashtirganingizda esa bankning oʻz kursi qoʻllanadi va u rasmiy kursdan biroz farq qiladi; rasmiy kursni cbu.uz saytida koʻrish mumkin.',
      ru: 'Официальный курс, который Центральный банк Узбекистана устанавливает каждый день. Он используется для налогов, таможни и бухгалтерии. Когда вы меняете деньги в банке, действует курс самого банка — он немного отличается от официального; официальный курс можно посмотреть на cbu.uz.',
      en: 'The official exchange rate the Central Bank of Uzbekistan sets every day. It’s used for taxes, customs and accounting. When you exchange money at a bank, the bank’s own rate applies, which differs a little from the official one; you can check the official rate on cbu.uz.',
    },
  },
  {
    key: 'spread',
    term: { uz: 'Kurs farqi (spred)', ru: 'Спред', en: 'Spread' },
    def: {
      uz: 'Bankning valyutani sotib olish va sotish kurslari orasidagi farq. Bank dollarni sizdan arzonroq oladi, sizga esa qimmatroq sotadi — shu farq bankning daromadi. Dollar olib, darhol qayta sotsangiz, aynan shu farq miqdorida yutqazasiz.',
      ru: 'Разница между курсом, по которому банк покупает валюту, и курсом, по которому продаёт. Банк берёт у вас доллары дешевле, а продаёт дороже — эта разница и есть его заработок. Если купить доллары и сразу продать обратно, вы потеряете как раз размер спреда.',
      en: 'The difference between the rate a bank buys a currency at and the rate it sells at. The bank buys your dollars cheaper and sells them dearer; the gap is its earnings. If you buy dollars and sell them straight back, you lose exactly the spread.',
    },
  },
  {
    key: 'deposit',
    term: { uz: 'Omonat (depozit)', ru: 'Вклад (депозит)', en: 'Deposit' },
    def: {
      uz: 'Bankka maʼlum muddatga qoʻyilgan pul, buning uchun bank foiz toʻlaydi. Muddatli omonatni muddatidan oldin olsangiz, foizning bir qismidan yoki hammasidan ayrilishingiz mumkin. Shartlarni solishtiring: yillik stavka, muddat, pul qoʻshish va yechib olish imkoniyati.',
      ru: 'Деньги, размещённые в банке на определённый срок, за которые банк платит проценты. Если забрать срочный вклад досрочно, можно потерять часть процентов или все проценты. Сравнивайте условия: годовую ставку, срок, возможность пополнять вклад и снимать деньги.',
      en: 'Money placed in a bank for a set period, on which the bank pays interest. If you take a term deposit out early, you may lose some or all of the interest. Compare the terms: the yearly rate, the period, and whether you can top up or withdraw.',
    },
  },
  {
    key: 'interest',
    term: { uz: 'Foiz', ru: 'Проценты', en: 'Interest' },
    def: {
      uz: 'Pulning narxi. Kredit olsangiz, bankka qarz summasidan tashqari foiz toʻlaysiz; omonat qoʻysangiz, bank sizga foiz toʻlaydi. Foiz odatda yillik stavka bilan koʻrsatiladi.',
      ru: 'Цена денег. Берёте кредит — платите банку проценты сверх суммы долга; кладёте деньги на вклад — банк платит проценты вам. Обычно проценты указывают как годовую ставку.',
      en: 'The price of money. When you borrow, you pay the bank interest on top of the amount owed; when you deposit, the bank pays interest to you. It’s usually given as a yearly rate.',
    },
  },
  {
    key: 'yearly-rate',
    term: { uz: 'Yillik foiz stavkasi', ru: 'Годовая ставка', en: 'Yearly rate' },
    def: {
      uz: 'Bir yilga hisoblangan foiz. Masalan, 1 mln soʻmga yillik 20% — bir yilda 200 ming soʻm foiz, yarim yilda esa taxminan yarmi. Takliflarni yillik stavka boʻyicha solishtiring: «oyiga atigi 2%» oz tuyuladi, lekin bu yiliga taxminan 24% degani.',
      ru: 'Проценты, посчитанные за год. Например, 20% годовых на 1 млн сумов — это 200 тысяч процентов за год, а за полгода примерно половина. Сравнивайте предложения по годовой ставке: «всего 2% в месяц» звучит скромно, но это около 24% в год.',
      en: 'Interest counted for one year. For example, 20% a year on 1 million so‘m is 200,000 so‘m of interest in a year, and roughly half that in six months. Compare offers by the yearly rate: “just 2% a month” sounds small, but it’s about 24% a year.',
    },
  },
  {
    key: 'compound',
    term: { uz: 'Murakkab foiz', ru: 'Сложный процент', en: 'Compound interest' },
    def: {
      uz: 'Foizga ham foiz hisoblanishi: topilgan foiz asosiy summaga qoʻshiladi va keyingi safar foiz kattaroq summaga hisoblanadi. Masalan, yiliga 20% boʻlsa, 1 mln soʻm bir yilda 1,2 mln, ikki yilda 1,44 mln boʻladi. Omonatda bu sizning foydangizga, qarzda esa zararingizga ishlaydi.',
      ru: 'Проценты на проценты: начисленные проценты прибавляются к сумме, и в следующий раз проценты считаются уже на большую сумму. Например, при 20% в год 1 млн сумов за год станет 1,2 млн, а за два — 1,44 млн. На вкладе это работает на вас, в долгах — против вас.',
      en: 'Interest earned on interest: the interest is added to the amount, so next time interest is counted on a bigger sum. For example, at 20% a year, 1 million so‘m becomes 1.2 million in a year and 1.44 million in two. On savings it works for you; on debts it works against you.',
    },
  },
  {
    key: 'principal',
    term: { uz: 'Asosiy qarz', ru: 'Основной долг', en: 'Principal' },
    def: {
      uz: 'Foizlarsiz, qarzga olingan yoki omonatga qoʻyilgan summaning oʻzi. Masalan, 10 mln soʻm kredit olsangiz, asosiy qarz 10 mln soʻm, foizlar esa uning ustiga hisoblanadi. Muddatidan oldin toʻlov asosiy qarzni kamaytiradi, u bilan birga keyingi foizlar ham kamayadi.',
      ru: 'Сама сумма, взятая в долг или положенная на вклад, без процентов. Например, если вы взяли кредит 10 млн сумов, основной долг — 10 млн, а проценты начисляются сверху. Досрочный платёж уменьшает основной долг, а с ним и будущие проценты.',
      en: 'The amount borrowed or deposited, without interest. For example, if you take a loan of 10 million so‘m, the principal is 10 million and interest is added on top. Paying early reduces the principal, and with it the interest still to come.',
    },
  },
  {
    key: 'loan',
    term: { uz: 'Kredit', ru: 'Кредит', en: 'Loan' },
    def: {
      uz: 'Bankdan yoki boshqa tashkilotdan olingan, foizi bilan qaytarilishi kerak boʻlgan pul. Kredit olishdan oldin jami qancha qaytarishingizni (asosiy qarz va barcha foizlar) hisoblang va oylik toʻlov daromadingizga sigʻishini tekshiring.',
      ru: 'Деньги, взятые у банка или другой организации, которые нужно вернуть с процентами. Прежде чем брать кредит, посчитайте, сколько вернёте всего (основной долг и все проценты), и проверьте, помещается ли ежемесячный платёж в ваш доход.',
      en: 'Money borrowed from a bank or another lender that must be paid back with interest. Before borrowing, work out how much you’ll repay in total (principal plus all interest) and check that the monthly payment fits your income.',
    },
  },
  {
    key: 'microloan',
    term: { uz: 'Mikroqarz', ru: 'Микрозайм', en: 'Microloan' },
    def: {
      uz: 'Kichik summadagi qisqa muddatli qarz: koʻpincha ilovada bir necha daqiqada beriladi, lekin foizi yuqori. Uning xavfi aynan tez va osonligida: eski qarzni yopish uchun yangisini olish qarz girdobiga tortadi. Olishdan oldin yillik stavkani va jami qaytariladigan summani tekshiring.',
      ru: 'Небольшой заём на короткий срок: его часто выдают в приложении за несколько минут, но под высокий процент. Опасен он как раз тем, что это быстро и легко: новый заём, чтобы закрыть старый, — путь в долговую яму. Прежде чем брать, проверьте годовую ставку и сумму к возврату.',
      en: 'A small, short-term loan, often given in an app within minutes but at a high interest rate. Its danger is how quick and easy it is: taking a new loan to close an old one leads into a debt trap. Before borrowing, check the yearly rate and the total you’ll pay back.',
    },
  },
  {
    key: 'nasiya',
    term: { uz: 'Nasiya', ru: 'Насия (рассрочка)', en: 'Nasiya (instalments)' },
    def: {
      uz: 'Narsani hozir olib, pulini keyin boʻlib-boʻlib toʻlash. Koʻpincha «foizsiz» deb reklama qilinadi, lekin ustama narxning ichiga qoʻshilgan boʻlishi mumkin. Imzolashdan oldin naqd narxni nasiyadagi jami summa bilan solishtiring va kechiksangiz qanday jarima borligini bilib oling.',
      ru: 'Покупка сейчас с оплатой потом, частями. Её часто рекламируют как «без процентов», но наценка может быть уже заложена в цену. Прежде чем подписывать, сравните цену за наличные с общей суммой в рассрочку и узнайте, какие штрафы за просрочку.',
      en: 'Buying now and paying later in parts. It’s often advertised as “interest-free”, but a markup may already be built into the price. Before signing, compare the cash price with the total you’ll pay in instalments and find out the penalties for paying late.',
    },
  },
  {
    key: 'markup',
    term: { uz: 'Ustama', ru: 'Наценка', en: 'Markup' },
    def: {
      uz: 'Nasiyaga olganda narxga qoʻshiladigan qoʻshimcha summa. Masalan, telefon naqd 3 mln soʻm, nasiyaga esa jami 3,6 mln soʻm boʻlsa, ustama 600 ming soʻm, yaʼni 20%. Muddat qanchalik qisqa boʻlsa, yillik hisobda bu ustama shunchalik qimmat chiqadi.',
      ru: 'Сумма, которую добавляют к цене при покупке в рассрочку. Например, телефон стоит 3 млн сумов наличными, а в рассрочку — 3,6 млн: наценка 600 тысяч, то есть 20%. Чем короче срок, тем дороже такая наценка в пересчёте на год.',
      en: 'The extra added to the price when you pay in instalments. For example, a phone costs 3 million so‘m in cash but 3.6 million in instalments: the markup is 600,000 so‘m, or 20%. The shorter the term, the more expensive that markup is per year.',
    },
  },
  {
    key: 'credit-history',
    term: { uz: 'Kredit tarixi', ru: 'Кредитная история', en: 'Credit history' },
    def: {
      uz: 'Kreditlarni qanday qaytarganingiz haqidagi maʼlumotlar: qachon olgansiz, oʻz vaqtida toʻlaganmisiz, kechikishlar boʻlganmi. Banklar yangi kredit berishdan oldin uni tekshiradi. Kechikishlar kredit tarixini buzadi; oʻz kredit tarixingizni kredit byurosidan soʻrab olishingiz mumkin.',
      ru: 'Сведения о том, как вы возвращали кредиты: когда брали, платили ли вовремя, были ли просрочки. Банки смотрят её, прежде чем дать новый кредит. Просрочки её портят; свою кредитную историю можно запросить в кредитном бюро.',
      en: 'The record of how you’ve repaid loans: when you borrowed, whether you paid on time, any late payments. Banks check it before giving a new loan. Late payments damage it; you can request your own credit history from the credit bureau.',
    },
  },
  {
    key: 'overdue',
    term: { uz: 'Muddati oʻtgan toʻlov', ru: 'Просрочка', en: 'Overdue payment' },
    def: {
      uz: 'Oʻz vaqtida toʻlanmagan toʻlov. Kechikish uchun odatda penya yoki jarima hisoblanadi va u kredit tarixingizga yoziladi. Toʻlay olmasligingizni sezsangiz, muddatidan oldin bankka murojaat qiling — kechikkandan keyingiga qaraganda yechimlar koʻproq boʻladi.',
      ru: 'Платёж, не внесённый вовремя. За просрочку обычно начисляют пеню или штраф, и она попадает в кредитную историю. Если понимаете, что не успеваете заплатить, обратитесь в банк до срока — вариантов будет больше, чем после просрочки.',
      en: 'A payment not made on time. Lenders usually charge a penalty for it, and it goes on your credit history. If you see you can’t pay, contact the bank before the due date — you’ll have more options than after you’ve missed it.',
    },
  },
  {
    key: 'min-payment',
    term: { uz: 'Minimal toʻlov', ru: 'Минимальный платёж', en: 'Minimum payment' },
    def: {
      uz: 'Qarz boʻyicha har oy toʻlashingiz shart boʻlgan eng kichik summa. Faqat minimalni toʻlasangiz, kechikish boʻlmaydi, lekin qarz sekin kamayadi va jami foiz koʻpayadi. Imkon boʻlsa, minimaldan koʻproq toʻlang.',
      ru: 'Самая маленькая сумма, которую нужно платить по долгу каждый месяц. Если платить только минимум, просрочки не будет, но долг уменьшается медленно, а процентов в итоге набегает больше. Если можете, платите больше минимума.',
      en: 'The smallest amount you must pay on a debt each month. Paying only the minimum keeps you from being overdue, but the debt shrinks slowly and you pay more interest overall. If you can, pay more than the minimum.',
    },
  },
  {
    key: 'snowball',
    term: { uz: 'Qor koptogi usuli', ru: 'Метод снежного кома', en: 'Snowball method' },
    def: {
      uz: 'Qarzlarni yopish usuli: hamma qarzlarga minimal toʻlov qilinadi, ortiqcha pul esa eng kichik qarzga yoʻnaltiriladi. U yopilgach, uning toʻlovi keyingi eng kichik qarzga qoʻshiladi. Tez gʻalabalar ruhlantiradi, lekin bu usulda foizga odatda koʻchki usulidan koʻproq ketadi.',
      ru: 'Способ гасить долги: по всем долгам вносите минимальный платёж, а все свободные деньги — в самый маленький. Когда он закрыт, его платёж добавляется к следующему по размеру. Быстрые победы мотивируют, но по процентам этот способ обычно обходится дороже лавины.',
      en: 'A way to pay off debts: pay the minimum on all of them and put any extra money towards the smallest. Once it’s closed, its payment goes to the next smallest. Quick wins keep you motivated, though it usually costs more interest than the avalanche method.',
    },
  },
  {
    key: 'avalanche',
    term: { uz: 'Koʻchki usuli', ru: 'Метод лавины', en: 'Avalanche method' },
    def: {
      uz: 'Qarzlarni yopish usuli: hamma qarzlarga minimal toʻlov qilinadi, ortiqcha pul esa eng yuqori foizli qarzga yoʻnaltiriladi. U yopilgach, keyingi eng qimmat qarzga oʻtiladi. Bu usulda jami foiz eng kam boʻladi, lekin birinchi gʻalabani uzoqroq kutasiz.',
      ru: 'Способ гасить долги: по всем долгам вносите минимум, а свободные деньги — в долг с самой высокой ставкой. Когда он закрыт, переходите к следующему самому дорогому. Так в сумме вы заплатите меньше всего процентов, но первой победы придётся ждать дольше.',
      en: 'A way to pay off debts: pay the minimum on all of them and put any extra towards the one with the highest interest rate. Once it’s closed, move on to the next most expensive. You pay the least interest overall, though the first win takes longer.',
    },
  },
  {
    key: 'otp',
    term: { uz: 'SMS-kod (bir martalik kod)', ru: 'SMS-код (одноразовый код)', en: 'SMS code (one-time code)' },
    def: {
      uz: 'Bank amalni tasdiqlash uchun SMS orqali yuboradigan bir martalik kod. Uni hech kimga aytmang — «bank xodimi»ga ham, «xavfsizlik xizmati»ga ham: haqiqiy bank bu kodni hech qachon soʻramaydi. Kodni soʻrashsa, bu firibgarlar — qoʻngʻiroqni tugating.',
      ru: 'Одноразовый код, который банк присылает в SMS, чтобы подтвердить операцию. Никому его не говорите — ни «сотруднику банка», ни «службе безопасности»: настоящий банк никогда его не спрашивает. Если код просят — это мошенники, положите трубку.',
      en: 'A one-time code a bank sends by SMS to confirm an action. Never tell it to anyone, including a “bank employee” or the “security service”: a real bank never asks for it. If someone asks for the code, it’s a scam — hang up.',
    },
  },
  {
    key: 'fake-link',
    term: { uz: 'Soxta havola (fishing)', ru: 'Фишинговая ссылка', en: 'Fake link (phishing)' },
    def: {
      uz: 'Bank, doʻkon yoki davlat xizmatiga oʻxshatib yasalgan sayt yoki havola: u karta raqami, amal qilish muddati va SMS-kodni oʻgʻirlash uchun kerak. Koʻpincha Telegramda «yutuq», «chegirma» yoki «pulni qaytarish» niqobi ostida keladi. Karta maʼlumotlarini kiritishdan oldin manzilni tekshiring, shubha boʻlsa, bankning rasmiy ilovasidan foydalaning.',
      ru: 'Сайт или ссылка под видом банка, магазина или госуслуги, чтобы украсть номер карты, срок её действия и SMS-код. Часто приходит в Telegram как «выигрыш», «скидка» или «возврат денег». Прежде чем вводить данные карты, проверьте адрес сайта, а если сомневаетесь, пользуйтесь официальным приложением банка.',
      en: 'A website or link made to look like a bank, shop or government service, used to steal your card number, expiry date and SMS code. It often arrives on Telegram as a “prize”, “discount” or “refund”. Check the address before entering card details, and when in doubt, use your bank’s official app.',
    },
  },
  {
    key: 'card-block',
    term: { uz: 'Kartani bloklash', ru: 'Блокировка карты', en: 'Card block' },
    def: {
      uz: 'Hech kim kartadan pul yecha olmasligi uchun uni vaqtincha yoki butunlay toʻxtatish. Karta yoʻqolsa yoki maʼlumotlari begonalarga tushgan deb oʻylasangiz, darhol bank ilovasida bloklang yoki bankning rasmiy raqamiga qoʻngʻiroq qiling. Ilovadagi vaqtinchalik blokni odatda keyin oʻzingiz olib tashlashingiz mumkin.',
      ru: 'Временная или полная остановка карты, чтобы с неё никто не мог списать деньги. Если карта потерялась или вы думаете, что её данные попали к чужим, сразу заблокируйте её в приложении банка или позвоните на официальный номер банка. Временную блокировку в приложении обычно можно потом снять самостоятельно.',
      en: 'Stopping a card, for a while or for good, so no one can take money from it. If your card is lost or you think its details reached a stranger, block it at once in your bank’s app or by calling the bank’s official number. A temporary block in the app can usually be lifted by you later.',
    },
  },
  {
    key: 'deposit-guarantee',
    term: { uz: 'Omonatlar kafolati', ru: 'Гарантия вкладов', en: 'Deposit guarantee' },
    def: {
      uz: 'Banklardagi omonatlarni kafolatlash haqidagi qonunga koʻra, davlat litsenziyaga ega banklardagi fuqarolar omonatlarini kafolatlaydi: bank litsenziyasidan mahrum boʻlsa, omonatchilarga pul qonunda belgilangan tartibda qaytariladi. Qaysi omonatlar va qanday shartlarda himoyalanganini Markaziy bankning rasmiy saytida tekshiring.',
      ru: 'По закону о гарантиях вкладов государство гарантирует вклады граждан в лицензированных банках: если банк лишится лицензии, вкладчикам вернут деньги в порядке, установленном законом. Какие вклады защищены и на каких условиях, проверяйте на официальном сайте Центрального банка.',
      en: 'Under the law on deposit guarantees, the state guarantees people’s deposits in licensed banks: if a bank loses its licence, depositors are paid back as the law sets out. Check which deposits are covered and on what terms on the Central Bank’s official website.',
    },
  },
  {
    key: 'riba',
    term: { uz: 'Ribo', ru: 'Риба', en: 'Riba' },
    def: {
      uz: 'Islom huquqida qarz yoki ayirboshlashda oldindan shart qilingan ortiqcha foyda, eng avvalo qarz ustiga olinadigan foiz. Islomda ribo harom qilingan. Oʻz holatingiz boʻyicha imomga yoki Oʻzbekiston musulmonlari idorasi mutaxassislariga murojaat qiling.',
      ru: 'В исламском праве — заранее оговорённая выгода сверх суммы при займе или обмене, прежде всего проценты по долгу. В исламе риба запрещена (харам). По своему случаю обращайтесь к имаму или к специалистам Духовного управления мусульман Узбекистана.',
      en: 'In Islamic law, a pre-agreed gain over the amount in a loan or exchange — above all, interest on a debt. Riba is forbidden (haram) in Islam. For your own case, ask an imam or the specialists of the Muslim Board of Uzbekistan.',
    },
  },
  {
    key: 'zakat',
    term: { uz: 'Zakot', ru: 'Закят', en: 'Zakat' },
    def: {
      uz: 'Islomning besh rukunidan biri. Zakotga tortiladigan mol-mulk (naqd pul, hisobdagi mablagʻ, oltin, kumush, savdo mollari) nisobga yetsa va unga bir qamariy yil egalik qilinsa, uning 2,5 foizi zakot olishga haqli kishilarga beriladi. Nisob miqdorini har yili Oʻzbekiston musulmonlari idorasi Fatvo markazi eʼlon qiladi.',
      ru: 'Один из пяти столпов ислама. Если имущество, облагаемое закятом (наличные, деньги на счетах, золото, серебро, товары для торговли), достигает нисаба и находится во владении лунный год, 2,5% от него отдают тем, кому положен закят. Размер нисаба каждый год объявляет Центр фетв Духовного управления мусульман Узбекистана.',
      en: 'One of the five pillars of Islam. When zakatable wealth (cash, money in accounts, gold, silver, goods for trade) reaches the nisab and has been held for a lunar year, 2.5% of it is given to those entitled to receive zakat. The Fatwa Center of the Muslim Board of Uzbekistan announces the nisab each year.',
    },
  },
  {
    key: 'nisab',
    term: { uz: 'Nisob', ru: 'Нисаб', en: 'Nisab' },
    def: {
      uz: 'Zakot farz boʻlishi uchun zarur boʻlgan eng kam boylik miqdori. Oʻzbekistonda u 585 probali 85 gramm oltin qiymatidan hisoblanadi, shuning uchun soʻmdagi miqdori oltin narxi bilan oʻzgarib turadi. Joriy yil uchun nisobni Oʻzbekiston musulmonlari idorasi Fatvo markazi eʼlon qiladi.',
      ru: 'Минимальный размер имущества, с которого закят становится обязательным. В Узбекистане его считают по стоимости 85 г золота 585 пробы, поэтому в сумах он меняется вместе с ценой золота. Нисаб на текущий год объявляет Центр фетв Духовного управления мусульман Узбекистана.',
      en: 'The minimum amount of wealth on which zakat becomes due. In Uzbekistan it’s worked out from the value of 85 g of 585-proof gold, so in so‘m it changes with the price of gold. The Fatwa Center of the Muslim Board of Uzbekistan announces the nisab for the current year.',
    },
  },
  {
    key: 'hawl',
    term: { uz: 'Havl', ru: 'Хауль', en: 'Hawl' },
    def: {
      uz: 'Zakot farz boʻlishi uchun nisobga yetgan mol-mulk egalikda turishi kerak boʻlgan bir qamariy (hijriy) yil. Qamariy yil quyosh yilidan taxminan 11 kun qisqa, shuning uchun zakot sanasi milodiy kalendarda har yili oldinroq keladi. Puldon zakot sanangizni hijriy kalendar boʻyicha eslatadi.',
      ru: 'Лунный (хиджра) год, в течение которого имущество не меньше нисаба должно быть во владении, чтобы закят стал обязательным. Лунный год примерно на 11 дней короче солнечного, поэтому по обычному календарю дата закята каждый год наступает раньше. Puldon напоминает о вашей дате закята по календарю хиджры.',
      en: 'The lunar (Hijri) year a person must hold wealth at or above the nisab for zakat to become due. A lunar year is about 11 days shorter than a solar one, so the zakat date comes earlier in the Gregorian calendar each year. Puldon reminds you of your zakat date by the Hijri calendar.',
    },
  },
  {
    key: 'fitr',
    term: { uz: 'Fitr sadaqasi', ru: 'Садака-фитр', en: 'Zakat al-Fitr' },
    def: {
      uz: 'Ramazon hayiti namozidan oldin beriladigan vojib sadaqa. Imkoni bor musulmon uni oʻzi va voyaga yetmagan farzandlari uchun beradi. Bir kishi uchun miqdorini har yili Oʻzbekiston musulmonlari idorasi Fatvo markazi eʼlon qiladi.',
      ru: 'Обязательная (ваджиб) милостыня, которую отдают до праздничной молитвы Ураза-байрама. Мусульманин, у которого есть такая возможность, отдаёт её за себя и за несовершеннолетних детей. Сумму на одного человека каждый год объявляет Центр фетв Духовного управления мусульман Узбекистана.',
      en: 'An obligatory (wajib) charity given before the Eid al-Fitr prayer. A Muslim who can afford it gives it for themselves and their young children. The Fatwa Center of the Muslim Board of Uzbekistan announces the amount per person each year.',
    },
  },
  {
    key: 'fidya',
    term: { uz: 'Fidya', ru: 'Фидья', en: 'Fidya' },
    def: {
      uz: 'Roʻzani tuta olmaydigan va keyin qazosini ham tuta olmaydigan kishi (masalan, keksalik yoki tuzalmas kasallik sababli) har bir kun uchun beradigan tovon. Bir kunlik fidya miqdorini har yili Oʻzbekiston musulmonlari idorasi Fatvo markazi eʼlon qiladi.',
      ru: 'Возмещение за каждый день поста, который человек не может держать и не сможет восполнить позже, например из-за старости или неизлечимой болезни. Сумму за один день каждый год объявляет Центр фетв Духовного управления мусульман Узбекистана.',
      en: 'Compensation for each day of fasting a person can’t keep and won’t be able to make up later, for example because of old age or an incurable illness. The Fatwa Center of the Muslim Board of Uzbekistan announces the amount for one day each year.',
    },
  },
  {
    key: 'sadaqa',
    term: { uz: 'Sadaqa', ru: 'Садака', en: 'Sadaqa' },
    def: {
      uz: 'Alloh roziligi uchun ixtiyoriy beriladigan xayriya: pul, oziq-ovqat, yordam, hatto yaxshi soʻz. Zakotdan farqli oʻlaroq, uning miqdori va vaqti belgilanmagan. Puldonda islomiy moliya boʻlimini yoqsangiz, sadaqani alohida toifada yozib borishingiz mumkin.',
      ru: 'Добровольная милостыня ради Аллаха: деньги, еда, помощь или даже доброе слово. В отличие от закята, у неё нет установленного размера и срока. Если включить в Puldon раздел исламских финансов, садаку можно записывать отдельной категорией.',
      en: 'Voluntary charity given for the sake of Allah: money, food, help or even a kind word. Unlike zakat, it has no set amount or time. If you turn on Puldon’s Islamic finance section, you can record sadaqa as its own category.',
    },
  },
  {
    key: 'pocket-money',
    term: { uz: 'Choʻntak puli', ru: 'Карманные деньги', en: 'Pocket money' },
    def: {
      uz: 'Bolaga muntazam, masalan har hafta beriladigan va u oʻzi boshqaradigan pul. U pul bilan muomala qilishni amalda oʻrgatadi: tanlash, kutish, jamgʻarish. Puldonda choʻntak pulini «Sarflash», «Jamgʻarish» va «Ehson» qutilariga boʻlish mumkin.',
      ru: 'Деньги, которые ребёнок регулярно получает, например раз в неделю, и которыми распоряжается сам. Они учат обращаться с деньгами на практике: выбирать, ждать, копить. В Puldon карманные деньги можно делить на копилки «Тратить», «Копить» и «Помогать».',
      en: 'Money a child gets regularly, say once a week, to manage on their own. It teaches money skills in practice: choosing, waiting, saving. In Puldon, pocket money can be split into Spend, Save and Give jars.',
    },
  },
];
