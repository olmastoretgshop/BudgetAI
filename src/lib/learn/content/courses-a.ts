import type { Course } from '../types';

/**
 * Courses A: the first month with Puldon, first savings, getting out of debt.
 * Follows the WRITING RULES in ../types.ts. Example amounts are labelled as examples and don't go out of date.
 */
export const COURSES_A: Course[] = [
  // ───────────────────────────── 1. Your first month with Puldon ─────────────────────────────
  {
    key: "first-month",
    icon: "target",
    title: {
      uz: "Puldon bilan birinchi oyingiz",
      ru: "Ваш первый месяц с Puldon",
      en: "Your first month with Puldon",
    },
    intro: {
      uz: "Boshlash uchun uchta qisqa dars: pulni yozib boring, kunlik bitta raqamga qarang va oʻzingizga mos usulni tanlang.",
      ru: "Три коротких урока для старта: записывайте деньги, следите за одним числом в день и выберите подходящий метод.",
      en: "Three short lessons to start: record your money, follow one number a day and pick a method that fits you.",
    },
    badge: {
      uz: "Yaxshi boshlanish",
      ru: "Хороший старт",
      en: "Good start",
    },
    lessons: [
      {
        key: "first-why-record",
        minutes: 2,
        title: {
          uz: "Nega har bir soʻmni yozish kerak",
          ru: "Зачем записывать каждый сум",
          en: "Why record every so‘m",
        },
        cards: [
          {
            uz: "Koʻpchiligimiz oyligimizni soʻmigacha bilamiz, lekin u qayerga ketishini bilmaymiz. Kofe, taksi, bozordan non va gazak — har biri kichik, shuning uchun esda qolmaydi. Oy oxirida pul tugaydi, qayerga ketgani esa nomaʼlum. Har bir [[expense|xarajatni]] yozib borish — oyingizni boricha koʻrishning eng oddiy yoʻli.",
            ru: "Зарплату мы обычно знаем до последнего сума, а вот куда она уходит — нет. Кофе, такси, хлеб и перекус с базара: каждая трата маленькая, и память её не держит. К концу месяца денег нет, и никто не может сказать, куда они делись. Записывать каждый [[expense|расход]] — самый простой способ увидеть свой месяц таким, какой он есть.",
            en: "Most of us know our salary to the last so‘m, but not where it goes. A coffee here, a taxi there, bread and a snack from the bazaar — each one is small, so the mind doesn't keep it. At the end of the month the money is gone and nobody can say where. Writing down every [[expense|expense]] is the simplest way to see your month as it really is.",
          },
          {
            uz: "Yozish bir necha soniya oladi: summa, toifa — tamom. Buni toʻlovdan keyin darhol, kassa oldida qiling — keyin yarmi esdan chiqadi. [[income|Daromadlarni]] ham yozing: oylik, qoʻshimcha ish, qarindoshlardan kelgan pul. Eng muhimi — mayda xarajatlar, chunki aynan ularni kam baholaymiz. Bir haftalik halol yozuv odatda kutilmagan narsani koʻrsatadi: masalan, gazak va taksi birgalikda elektr va gaz toʻlovidan koʻp chiqishi mumkin.",
            ru: "Запись занимает пару секунд: сумма, категория, готово. Делайте это сразу после оплаты, пока стоите у кассы, — потом половина забудется. Записывайте и [[income|доходы]]: зарплату, подработку, деньги от родных. Важнее всего мелочи: именно их мы недооцениваем. Неделя честных записей обычно приносит сюрприз — например, перекусы и такси вместе могут стоить больше, чем свет и газ.",
            en: "Recording takes a few seconds: amount, category, done. Do it right after paying, while you're still at the till — later you'll forget half. Record your [[income|income]] too: salary, a side job, money from family. Small amounts matter most, because they are the ones we underestimate. One honest week of records usually brings a surprise — for example, snacks and taxis together may cost more than electricity and gas.",
          },
          {
            uz: "Yozuvlar oʻzingizni ayblash uchun emas. Siz shunchaki faktlarni yigʻasiz. Faktlar bilan esa orzuga emas, haqiqiy hayotingizga mos [[budget|byudjet]] tuzish mumkin. Puldon yozuvlaringiz asosida har kuni qancha sarflash mumkinligini hisoblaydi — yozuvlar qanchalik toʻliq boʻlsa, bu raqam shunchalik aniq boʻladi.",
            ru: "Записи — не повод себя ругать. Вы просто собираете факты. А с фактами можно составить [[budget|бюджет]], который подходит вашей настоящей жизни, а не мечтам. По вашим записям Puldon считает, сколько можно тратить каждый день, — чем полнее записи, тем точнее это число.",
            en: "Records are not about guilt. You are not writing them to scold yourself — you are simply collecting facts. With facts you can make a [[budget|budget]] that fits your real life, not a wish. Puldon also uses your records to work out how much you can spend each day, so the more complete they are, the more accurate that number becomes.",
          },
          {
            uz: "Oddiy odat yordam beradi: kechqurun bir marta yozuvlarni koʻzdan kechiring. Marshrutka yoki qoʻshniga olingan sovgʻani unutdingizmi? Hozir qoʻshing. Oilada pul umumiy boʻlsa, kim nimani yozishini kelishib oling — shunda hech narsa ikki marta hisoblanmaydi. Bir oydan keyin haqiqiy xarajatlaringizni bilasiz — qolgan barcha darslar shundan boshlanadi.",
            ru: "Помогает простая привычка: вечером один раз загляните в записи. Забыли маршрутку или подарок соседке? Добавьте сейчас. Если деньги в семье общие, договоритесь, кто что записывает, чтобы ничего не посчитать дважды. Через месяц вы будете знать свои настоящие траты — с этого начинаются все остальные уроки.",
            en: "A simple habit helps: look through your records once in the evening. Forgot the marshrutka or the gift for a neighbour? Add it now. If your family shares money, agree who records what, so nothing is counted twice. After a month you'll know your real spending — the starting point for every other lesson here.",
          },
        ],
        quiz: [
          {
            q: {
              uz: "Xaridni qachon yozgan maʼqul?",
              ru: "Когда лучше всего записать покупку?",
              en: "When is the best moment to record a purchase?",
            },
            options: [
              { uz: "Oy oxirida", ru: "В конце месяца", en: "At the end of the month" },
              { uz: "Toʻlovdan keyin darhol", ru: "Сразу после оплаты", en: "Right after paying" },
              { uz: "Faqat katta xarid boʻlsa", ru: "Только если покупка крупная", en: "Only if it's a big purchase" },
            ],
            answer: 1,
            why: {
              uz: "Toʻlovdan keyin darhol summa esda turadi, mayda xaridlar esa keyin tez unutiladi.",
              ru: "Сразу после оплаты сумма ещё в памяти, а мелкие покупки потом легко забываются.",
              en: "Right after paying you still remember the amount, while small purchases are easily forgotten later.",
            },
          },
          {
            q: {
              uz: "Odamlar odatda qaysi xarajatlarni kam baholaydi?",
              ru: "Какие траты люди обычно недооценивают?",
              en: "Which spending do people usually underestimate?",
            },
            options: [
              { uz: "Mayda kundalik xaridlar", ru: "Мелкие ежедневные покупки", en: "Small everyday purchases" },
              { uz: "Uy ijarasi", ru: "Аренду жилья", en: "Rent" },
              { uz: "Muzlatgich xaridi", ru: "Покупку холодильника", en: "Buying a fridge" },
            ],
            answer: 0,
            why: {
              uz: "Har biri arzimasdek tuyuladi, lekin birgalikda oyning katta qismini olishi mumkin.",
              ru: "Каждая кажется слишком мелкой, но вместе они могут съедать заметную часть месяца.",
              en: "Each one feels too small to matter, but together they can take a big part of the month.",
            },
          },
          {
            q: {
              uz: "Nega daromadni ham yozish kerak?",
              ru: "Зачем записывать и доходы?",
              en: "Why should you record income too?",
            },
            options: [
              { uz: "Doʻstlarga koʻrsatish uchun", ru: "Чтобы показать друзьям", en: "To show it to friends" },
              { uz: "Muhim emas, faqat xarajatlar hisoblanadi", ru: "Это не важно, считаются только расходы", en: "It doesn't matter, only expenses count" },
              { uz: "Toʻliq manzarani koʻrish uchun: nima keladi va nima ketadi", ru: "Чтобы видеть всю картину: что приходит и что уходит", en: "To see the whole picture: what comes in and what goes out" },
            ],
            answer: 2,
            why: {
              uz: "Byudjetga ikkala tomon kerak: daromadsiz oy tengmi yoki yoʻqmi, bilib boʻlmaydi.",
              ru: "Бюджету нужны обе стороны: без доходов не понять, сходится ли месяц.",
              en: "A budget needs both sides; without income you can't tell whether the month balances.",
            },
          },
        ],
        tip: {
          uz: "Xaridni kassa oldidayoq yozing — besh soniya ketadi va esdan chiqmaydi.",
          ru: "Записывайте покупку прямо у кассы — это пять секунд, и она не забудется.",
          en: "Record each purchase while you're still at the till — it takes five seconds and you won't forget it.",
        },
        tryIt: {
          action: "add",
          label: { uz: "Xarajat yozish", ru: "Записать расход", en: "Record an expense" },
        },
      },
      {
        key: "first-safe-to-spend",
        minutes: 3,
        title: {
          uz: "Bugun sarflash mumkin: kuniga bitta raqam",
          ru: "«Можно потратить»: одно число в день",
          en: "Safe to spend: one number a day",
        },
        cards: [
          {
            uz: "Oʻnlab limitlar oʻrniga Puldon har tongda bitta raqam koʻrsatadi: oyni buzmasdan [[safe-to-spend|bugun qancha sarflash mumkin]]. Shu raqam doirasida qolsangiz, oy yaxshi yakunlanadi. Hech qanday qoida yoki toifani bilish shart emas — xarid oldidan raqamga bir qarab qoʻying. Puldon aynan shu usul bilan ishlay boshlaydi.",
            ru: "Вместо дюжины лимитов Puldon каждое утро показывает одно число: сколько [[safe-to-spend|можно потратить сегодня]], не сорвав месяц. Держитесь в его пределах — и месяц сойдётся. Никаких правил и категорий знать не нужно: просто взгляните на число перед покупками. С этого метода Puldon и начинает.",
            en: "Instead of a dozen limits, Puldon gives you one number each morning: how much is [[safe-to-spend|safe to spend today]] without breaking the month. Stay within it, and the month works out. You don't need to know any rules or categories — just glance at the number before you shop. It's the method Puldon starts with.",
          },
          {
            uz: "Avval Puldon oylik reja tuzadi. U kutilayotgan oylik [[income|daromadingizni]] oladi va jamgʻarma ulushini chetga qoʻyadi — oʻzgartirmasangiz, 10%. Rejadan shu oy hali toʻlanishi kerak boʻlgan doimiy toʻlovlar ayiriladi: ijara, internet, kredit toʻlovi. Masalan: daromad 5 000 000 soʻm, 10% jamgʻarma ayirilsa, toʻlovlardan oldin 4 500 000 soʻm reja qoladi.",
            ru: "Сначала Puldon составляет план на месяц. Он берёт ваш ожидаемый месячный [[income|доход]] и откладывает долю сбережений — 10%, если вы её не меняли. Из плана вычитаются регулярные платежи, которые ещё предстоят в этом месяце: аренда, интернет, взнос по кредиту. Например: доход 5 000 000 сумов минус 10% сбережений — план 4 500 000 сумов до платежей.",
            en: "First, Puldon makes a month plan. It takes your expected monthly [[income|income]] and keeps aside your savings share — 10% unless you change it. From the plan it subtracts regular payments still due this month, such as rent, the internet or a loan payment. For example: an income of 5 000 000 so‘m minus 10% savings leaves a plan of 4 500 000 so‘m before bills.",
          },
          {
            uz: "Soʻng Puldon bu oy bugungacha sarflaganingizni ayiradi. Qolgan pul qolgan kunlarga, bugunni ham qoʻshib, boʻlinadi. Misol: 2 400 000 soʻm va 12 kun qolgan boʻlsa, bugunga 200 000 soʻm. Raqam butun kun davomida oʻzgarmaydi: tushlik uni oʻzgartirmaydi, faqat bugungi summadan qancha qolganini koʻrsatadi.",
            ru: "Дальше Puldon вычитает то, что вы уже потратили в этом месяце до сегодняшнего дня. Остаток делится на оставшиеся дни, включая сегодня. Пример: осталось 2 400 000 сумов и 12 дней — значит, на сегодня 200 000 сумов. Число фиксируется на весь день: обед его не меняет, а лишь показывает, сколько от сегодняшней суммы осталось.",
            en: "Next, Puldon subtracts what you have already spent this month before today. What remains is divided by the days left, today included. Example: 2 400 000 so‘m left with 12 days to go gives 200 000 so‘m for today. The number is fixed for the whole day: buying lunch doesn't change it, it only shows how much of today's amount is left.",
          },
          {
            uz: "Endi yoqimli tomoni. Bugun kamroq sarflasangiz, ortib qolgan pul qolgan kunlarga taqsimlanadi va ertangi raqam biroz oshadi. Koʻproq sarflasangiz, biroz kamayadi — fojia emas, oy oʻzi moslashadi. Uyda tinch oʻtgan kun dam olish kunidagi oilaviy kechki ovqatga pul boʻladi. Har bir qaroringiz natijasini ertasi tongdayoq koʻrasiz.",
            ru: "А теперь приятное. Потратили сегодня меньше — неистраченные деньги распределятся по оставшимся дням, и завтрашнее число чуть вырастет. Потратили больше — оно чуть снизится, без драмы: месяц просто подстроится. Спокойный день дома оплачивает семейный ужин в выходные. Результат каждого решения видно уже на следующее утро.",
            en: "Here is the nice part. Spend less today, and the unspent money is shared across the remaining days, so tomorrow's number rises a little. Overspend, and it falls a little — no drama, the month simply adjusts. A quiet day at home pays for a family dinner at the weekend. You see the effect of each choice the very next morning.",
          },
          {
            uz: "Raqam siz bergan maʼlumotlar qanchalik aniq boʻlsa, shunchalik aniq boʻladi. Sozlamalarda kutilayotgan oylik daromad va [[savings-rate|jamgʻarma foizini]] kiriting, doimiy toʻlovlarni qoʻshing — ular oldindan band qilinadi. Daromad kiritilmagan boʻlsa, Puldon oʻtgan oydagi daromad yoki oʻrtacha xarajatlaringizdan foydalanadi. Oylik oʻzgarsa, uni yangilang — reja ham moslashadi.",
            ru: "Число точно настолько, насколько точны ваши данные. Укажите в Настройках ожидаемый месячный доход и [[savings-rate|процент накоплений]], добавьте регулярные платежи — они будут резервироваться заранее. Если доход не указан, Puldon возьмёт доход прошлого месяца или ваши средние траты. Изменилась зарплата — обновите её, и план подстроится.",
            en: "The number is only as good as what you tell Puldon. Set your expected monthly income and your [[savings-rate|savings %]] in Settings, and add regular payments so they're reserved in advance. If no income is set, Puldon uses last month's income or your average spending. When your salary changes, update it — the plan follows.",
          },
        ],
        quiz: [
          {
            q: {
              uz: "Bugun kamroq sarflasangiz, ertangi raqam nima boʻladi?",
              ru: "Что будет с завтрашним числом, если сегодня потратить меньше?",
              en: "What happens to tomorrow's number if you spend less today?",
            },
            options: [
              { uz: "Oʻzgarmaydi", ru: "Останется прежним", en: "It stays the same" },
              { uz: "Nolga tushadi", ru: "Обнулится", en: "It drops to zero" },
              { uz: "Biroz oshadi", ru: "Немного вырастет", en: "It rises a little" },
            ],
            answer: 2,
            why: {
              uz: "Sarflanmagan pul qolgan kunlarga taqsimlanadi.",
              ru: "Неистраченные деньги распределяются по оставшимся дням.",
              en: "The money you didn't spend is shared across the days that are left.",
            },
          },
          {
            q: {
              uz: "Oʻzgartirmasangiz, Puldon reja tuzishdan oldin daromadning qancha qismini chetga qoʻyadi?",
              ru: "Какую долю дохода Puldon по умолчанию откладывает, прежде чем считать план?",
              en: "Unless you change it, how much of your income does Puldon keep aside before planning?",
            },
            options: [
              { uz: "10% jamgʻarmaga", ru: "10% на сбережения", en: "10% for savings" },
              { uz: "Yarmini", ru: "Половину", en: "Half of it" },
              { uz: "Hech narsa", ru: "Ничего", en: "Nothing" },
            ],
            answer: 0,
            why: {
              uz: "Odatiy holatda 10% jamgʻarmaga ketadi, foizni Sozlamalarda oʻzgartirish mumkin.",
              ru: "По умолчанию это 10% на сбережения, а процент можно изменить в Настройках.",
              en: "By default 10% goes to savings, and you can change the percent in Settings.",
            },
          },
          {
            q: {
              uz: "Tushlik uchun pul toʻladingiz. Bugungi raqam bilan nima boʻladi?",
              ru: "Вы заплатили за обед. Что происходит с сегодняшним числом?",
              en: "You paid for lunch. What happens to today's number?",
            },
            options: [
              { uz: "Bugungi raqam qayta hisoblanadi", ru: "Сегодняшнее число пересчитывается", en: "Today's number is recalculated" },
              { uz: "Oʻzgarmaydi, Puldon undan qancha qolganini koʻrsatadi", ru: "Оно не меняется, Puldon показывает, сколько от него осталось", en: "It stays fixed; Puldon shows how much of it is left" },
              { uz: "Oshib ketadi", ru: "Оно растёт", en: "It goes up" },
            ],
            answer: 1,
            why: {
              uz: "Kunlik summa butun kunga belgilanadi, xarajat faqat uning qoldigʻini kamaytiradi.",
              ru: "Дневная сумма фиксирована на весь день, траты лишь уменьшают её остаток.",
              en: "The daily amount is fixed for the whole day; spending only reduces what's left of it.",
            },
          },
        ],
        tip: {
          uz: "«Bugun sarflash mumkin» raqamiga doʻkonga borishdan oldin qarang, keyin emas.",
          ru: "Смотрите на «Можно потратить» до похода в магазин, а не после.",
          en: "Check your safe-to-spend number before you go shopping, not after.",
        },
        tryIt: {
          action: "settings",
          label: { uz: "Daromad va jamgʻarma foizi", ru: "Указать доход и % накоплений", en: "Set income and savings %" },
        },
      },
      {
        key: "first-method",
        minutes: 3,
        title: {
          uz: "Byudjet usulini tanlash",
          ru: "Как выбрать метод бюджета",
          en: "Choosing your budgeting method",
        },
        cards: [
          {
            uz: "Pulni rejalashtirishning yagona toʻgʻri yoʻli yoʻq. Yaxshi usul — siz haqiqatan foydalanadigan usul. Puldonda bir nechta usul bor va qaysini tanlasangiz ham yozuvlar oʻzgarmaydi — faqat reja va Bosh sahifa oʻzgaradi. Istalgan vaqtda almashtirish mumkin: bitta usulni bir oy sinab koʻring va sizga qanchalik qulayligini his qiling.",
            ru: "Единственно правильного способа планировать деньги нет. Хороший метод — тот, которым вы действительно будете пользоваться. В Puldon их несколько, и при любом выборе записи остаются прежними — меняются только план и Главная. Переключиться можно в любой момент: попробуйте один метод месяц и посмотрите, насколько он вам удобен.",
            en: "There's no single right way to plan money. A good method is one you'll actually keep using. Puldon offers several, and your records stay the same whichever you choose — only the plan and the Home screen change. You can switch at any time, so try one for a month and see how it feels.",
          },
          {
            uz: "Odatiy usul — [[safe-to-spend|«Bugun sarflash mumkin»]]: kuniga bitta raqam, boshqa hech narsani kuzatish shart emas. Yangi boshlovchilar va band odamlarga mos. **50/30/20** usuli daromadni [[needs-wants|zarur ehtiyojlar, xohishlar]] va jamgʻarmaga boʻladi. Boshqa nisbatlar ham bor: 60/30/10, 70/20/10, 80/20 yoki oʻzingizniki. Aniq ulushlarni yoqtiradigan va oyligi muntazam keladiganlarga mos.",
            ru: "По умолчанию работает [[safe-to-spend|«Можно потратить»]]: одно число в день, и больше ничего вести не нужно. Подходит новичкам и занятым людям. Метод **50/30/20** делит доход на [[needs-wants|необходимое, желания]] и сбережения. Есть и другие пропорции: 60/30/10, 70/20/10, 80/20 или своя. Подходит тем, кто любит ясные доли и получает зарплату регулярно.",
            en: "The default is [[safe-to-spend|safe to spend]]: one number a day and nothing else to manage. It suits beginners and busy people. The **50/30/20** method splits income into [[needs-wants|needs, wants]] and savings. Puldon also offers 60/30/10, 70/20/10, 80/20 or your own split. It suits people who like clear proportions and get a regular salary.",
          },
          {
            uz: "**Kakeibo** — yaponcha pul kundaligi: xarajatlarning toʻrt guruhi, oy boshida ikki savol va oy oxirida ikki savol. Faqat hisoblashni emas, oʻylab koʻrishni ham yoqtiradiganlarga mos. [[pay-first|«Avval oʻzingizga toʻlang»]]: daromad kelishi bilan birinchi boʻlib jamgʻarma ajratiladi, qolgani toifa limitlarisiz erkin sarflanadi. Mayda-chuydani kuzatmasdan pul yigʻmoqchi boʻlganlarga mos.",
            ru: "**Какейбо** — японский денежный дневник: четыре группы трат, два вопроса в начале месяца и два в конце. Подходит тем, кто любит не только считать, но и размышлять. [[pay-first|«Сначала заплати себе»]]: как только приходит доход, первыми откладываются сбережения, а остальное тратится свободно, без лимитов по категориям. Подходит тем, кто хочет копить, не вникая в мелочи.",
            en: "**Kakeibo** is a Japanese money diary: four groups of spending, two questions at the start of the month and two at the end. It suits people who like to reflect, not just count. [[pay-first|Pay yourself first]] takes savings off the top as soon as income arrives; the rest is free to spend with no category limits. It suits anyone who wants to save without tracking details.",
          },
          {
            uz: "**Konvertlar** — [[zero-based|har bir soʻmga vazifa beriladigan]] usul: oziq-ovqat, transport, sovgʻalar uchun alohida konvert ochiladi va har biridagi pul faqat oʻz maqsadiga sarflanadi, qolgani keyingi oyga oʻtadi. Byudjeti tor yoki xarajatlari notekis boʻlganlarga mos. **Kozalar** har bir daromadni foiz boʻyicha boʻladi: «Olti koza» yoki zaxirali Barefoot savatlari. Pul oʻzi turli maqsadlarga taqsimlanishini yoqtiradiganlarga mos.",
            ru: "**Конверты** — это [[zero-based|бюджет «каждый сум при деле»]]: у еды, транспорта, подарков свои конверты, деньги из каждого идут только на его цель, а остаток переходит на следующий месяц. Подходит при тесном бюджете или неровных расходах. **Кувшины** делят каждый доход в процентах: «Шесть кувшинов» или корзины Barefoot с подушкой. Подходит тем, кто любит, когда деньги сами раскладываются по целям.",
            en: "**Envelopes** are [[zero-based|zero-based]]: you give every so‘m a job — food, transport, gifts — and each envelope is spent only on its purpose; what's left rolls over to next month. It suits people with tight budgets or uneven costs. **Jars** split each income by percent: Six Jars, or Barefoot buckets with a cushion. They suit people who like money divided automatically between goals.",
          },
          {
            uz: "Ikkilanyapsizmi? Birinchi oy «Bugun sarflash mumkin»dan boshlang — unga faqat daromad kerak. Haqiqiy xarajatlaringizni bilganingizdan soʻng, koʻproq nazorat istasangiz, boshqa usulni sinab koʻring. Majburiy xarajatlari koʻp oilaga konvertlar, toʻyga pul yigʻayotgan odamga «Avval oʻzingizga toʻlang» mos kelishi mumkin. Eng yaxshi usul — uch oydan keyin ham foydalanayotgan usulingiz.",
            ru: "Сомневаетесь? Начните первый месяц с «Можно потратить» — ему нужен только доход. Когда узнаете свои настоящие траты и захотите больше контроля, попробуйте другой метод. Семье с большим количеством обязательных расходов могут подойти конверты, а тому, кто копит на той, — «Сначала заплати себе». Лучший метод — тот, которым вы пользуетесь и через три месяца.",
            en: "Not sure? Start with safe to spend for the first month — it needs only your income. Once you know your real spending and want more control, try another method. A family with many fixed costs may like envelopes; someone saving for a to‘y may like pay yourself first. The best method is the one you're still using three months later.",
          },
        ],
        quiz: [
          {
            q: {
              uz: "Qaysi usulni boshlash uchun faqat daromad kerak?",
              ru: "Какому методу для старта нужен только доход?",
              en: "Which method needs only your income to start?",
            },
            options: [
              { uz: "«Bugun sarflash mumkin»", ru: "«Можно потратить»", en: "Safe to spend" },
              { uz: "Konvertlar", ru: "Конверты", en: "Envelopes" },
              { uz: "Kakeibo", ru: "Какейбо", en: "Kakeibo" },
            ],
            answer: 0,
            why: {
              uz: "«Bugun sarflash mumkin» toifalarni sozlamasdan, daromaddan kunlik raqamni hisoblaydi.",
              ru: "«Можно потратить» считает дневное число из дохода, без настройки категорий.",
              en: "Safe to spend works out a daily number from your income, with no categories to set up.",
            },
          },
          {
            q: {
              uz: "Usulni almashtirsangiz, yozuvlaringiz nima boʻladi?",
              ru: "Что происходит с записями, когда вы меняете метод?",
              en: "What happens to your records when you switch method?",
            },
            options: [
              { uz: "Oʻchib ketadi", ru: "Удаляются", en: "They are deleted" },
              { uz: "Yangi hisobga koʻchadi", ru: "Переносятся на новый счёт", en: "They move to a new account" },
              { uz: "Oʻzgarmaydi, faqat reja oʻzgaradi", ru: "Остаются прежними, меняется только план", en: "They stay the same; only the plan changes" },
            ],
            answer: 2,
            why: {
              uz: "Yozuvlar usulga bogʻliq emas, shuning uchun bemalol almashtirish mumkin.",
              ru: "Записи не зависят от метода, поэтому переключаться можно свободно.",
              en: "Records don't depend on the method, so you can switch freely.",
            },
          },
          {
            q: {
              uz: "Konvertlar usulida «har bir soʻmga vazifa» nimani anglatadi?",
              ru: "Что в методе конвертов значит «у каждого сума своя задача»?",
              en: "In envelope budgeting, what does “every so‘m gets a job” mean?",
            },
            options: [
              { uz: "Hamma pul birdan sarflanadi", ru: "Все деньги тратятся сразу", en: "You spend everything at once" },
              { uz: "Daromadning har bir soʻmi oʻz maqsadiga ajratiladi", ru: "Каждый сум дохода получает своё назначение", en: "Each so‘m of income is given a purpose" },
              { uz: "Hamma pul naqd saqlanadi", ru: "Все деньги хранятся наличными", en: "All money is kept in cash" },
            ],
            answer: 1,
            why: {
              uz: "Daromadning har bir soʻmi rejasiz pul qolmaguncha maqsadlarga taqsimlanadi.",
              ru: "Каждый сум дохода распределяется по целям, пока не останется денег без плана.",
              en: "All income is assigned to purposes until no so‘m is left without a plan.",
            },
          },
        ],
        tip: {
          uz: "Bitta usulni tanlang va baho berishdan oldin unga toʻliq bir oy bering.",
          ru: "Выберите один метод и дайте ему целый месяц, прежде чем оценивать.",
          en: "Pick one method and give it a full month before you judge it.",
        },
        tryIt: {
          action: "method",
          label: { uz: "Usulni tanlash", ru: "Выбрать метод", en: "Choose a method" },
        },
      },
    ],
  },

  // ───────────────────────────── 2. Your first savings ─────────────────────────────
  {
    key: "savings",
    icon: "piggy",
    title: {
      uz: "Ilk jamgʻarmangiz",
      ru: "Ваши первые сбережения",
      en: "Your first savings",
    },
    intro: {
      uz: "Pul ajratish haqida toʻrtta dars: avval oʻzingizga toʻlash, xavfsizlik yostigʻi, oldindan maʼlum katta xarajatlar va xariddan oldin kutish.",
      ru: "Четыре урока о том, как откладывать: сначала себе, подушка безопасности, крупные известные расходы и пауза перед покупкой.",
      en: "Four lessons on putting money aside: paying yourself first, a cushion, big known costs and waiting before you buy.",
    },
    badge: {
      uz: "Jamgʻarma ustasi",
      ru: "Мастер накоплений",
      en: "Steady saver",
    },
    lessons: [
      {
        key: "save-pay-first",
        minutes: 2,
        title: {
          uz: "Avval oʻzingizga toʻlang",
          ru: "Сначала заплатите себе",
          en: "Pay yourself first",
        },
        cards: [
          {
            uz: "Koʻpchilik oy oxirida qolgan pulni yigʻmoqchi boʻladi. Muammo shundaki, odatda hech narsa qolmaydi. [[pay-first|«Avval oʻzingizga toʻlang»]] tartibni teskari qiladi: [[income|daromad]] kelishi bilan jamgʻarmani ajratasiz, qolgani bilan yashaysiz. Shunda jamgʻarish umid boʻlmay qoladi va kelajakdagi oʻzingizga toʻlanadigan oddiy toʻlovga aylanadi.",
            ru: "Обычно копят то, что осталось в конце месяца. Беда в том, что чаще всего не остаётся ничего. [[pay-first|«Сначала заплати себе»]] переворачивает порядок: как только приходит [[income|доход]], вы сначала откладываете сбережения и живёте на остальное. Накопления перестают быть надеждой и становятся обычным платежом — вашему будущему себе.",
            en: "Most people try to save whatever is left at the end of the month. The trouble is that usually nothing is left. [[pay-first|Pay yourself first]] turns this around: the moment your [[income|income]] arrives, you put your savings aside and live on the rest. Saving stops being a hope and becomes an ordinary bill you pay to your future self.",
          },
          {
            uz: "Unchalik sezilmaydigan ulushdan boshlang — masalan, har bir daromadning 5% yoki 10%. 4 000 000 soʻm oylikda 10% — oyiga 400 000 soʻm. Kam koʻrinadi, lekin bir yilda 4 800 000 soʻm yigʻiladi — aks holda bu pul sezdirmay sarflanib ketardi. Daromad oshsa, ulushni ham asta-sekin oshiring.",
            ru: "Начните с доли, которую почти не заметите, — например, 5% или 10% от каждого дохода. При зарплате 4 000 000 сумов 10% — это 400 000 сумов в месяц. Кажется немного, но за год набирается 4 800 000 сумов, которые иначе ушли бы незаметно. Растёт доход — понемногу повышайте долю.",
            en: "Start with a share you won't notice much — for example 5% or 10% of each income. With a salary of 4 000 000 so‘m, 10% is 400 000 so‘m a month. That seems small, but in a year it's 4 800 000 so‘m you would otherwise have spent without noticing. As your income grows, raise the share a little.",
          },
          {
            uz: "Buni avtomatik yoki shunga yaqin qiling. Jamgʻarmani alohida hisob yoki kartada saqlang — kundalik pul bilan aralashmasin. Uni oylik kelgan kuniyoq, Korzinka yoki bozorga birinchi borishdan oldin oʻtkazing. Puldon daromad kelganda eslatadi va oʻtkazmani yozib qoʻyadi, haqiqiy pulni esa bank ilovasida oʻzingiz oʻtkazasiz.",
            ru: "Сделайте это автоматическим или почти автоматическим. Держите сбережения на отдельном счёте или карте, чтобы они не смешивались с деньгами на каждый день. Переводите их в день зарплаты, до первого похода в «Корзинку» или на базар. Puldon напомнит, когда придёт доход, и запишет перевод, а сами деньги вы переводите в приложении банка.",
            en: "Make it automatic, or as close as you can. Keep savings in a separate account or card, so they don't mix with daily money. Move them on payday, before your first trip to Korzinka or the bazaar. Puldon can remind you when income arrives and record the transfer — the real money you move yourself in your bank app.",
          },
          {
            uz: "Ajratadigan ulushingiz — bu [[savings-rate|jamgʻarma ulushingiz]]. Har oy 5% ajratish bir marta 30% ajratishdan yaxshiroq. Oy ogʻir kelib, bir qismini olishga toʻgʻri kelsa — hechqisi yoʻq, keyingi oylikdan yana boshlang. Odat summadan muhimroq. Vaqt oʻtib, ajratilgan pul xavfsizlik yostigʻingiz, maqsadlaringiz va xotirjamligingizga aylanadi.",
            ru: "Доля, которую вы откладываете, — это ваша [[savings-rate|норма сбережений]]. Даже 5% каждый месяц лучше, чем 30% один раз. Если месяц выдался трудным и часть пришлось забрать — ничего страшного, просто начните снова со следующей зарплаты. Привычка важнее суммы. Со временем отложенное станет вашей подушкой, вашими целями и спокойствием.",
            en: "The share you keep is your [[savings-rate|savings rate]]. Even 5% kept every month beats 30% kept once. If a month is hard and you must take some back, that's fine — just start again on the next payday. The habit matters more than the amount. Over time the money you set aside becomes your cushion, your goals and your calm.",
          },
        ],
        quiz: [
          {
            q: {
              uz: "«Avval oʻzingizga toʻlang» usulida jamgʻarma qachon ajratiladi?",
              ru: "Когда откладывать деньги по методу «Сначала заплати себе»?",
              en: "When do you put savings aside with pay yourself first?",
            },
            options: [
              { uz: "Oy oxirida, qolgan puldan", ru: "В конце месяца, из остатка", en: "At the end of the month, from what's left" },
              { uz: "Daromad kelishi bilan", ru: "Сразу, как пришёл доход", en: "As soon as income arrives" },
              { uz: "Faqat mukofot puli kelganda", ru: "Только с премии", en: "Only when you get a bonus" },
            ],
            answer: 1,
            why: {
              uz: "Avval ajratilsa, kundalik xarajatlar bu pulni yeb qoʻyishga ulgurmaydi.",
              ru: "Если откладывать первым делом, ежедневные траты не успеют съесть эти деньги.",
              en: "Saving first means it happens before daily spending can use the money up.",
            },
          },
          {
            q: {
              uz: "Oylik 4 000 000 soʻm. Uning 10% i bir yilda qancha boʻladi?",
              ru: "Зарплата 4 000 000 сумов. Сколько составят 10% от неё за год?",
              en: "Your salary is 4 000 000 so‘m. How much is 10% of it over a year?",
            },
            options: [
              { uz: "400 000 soʻm", ru: "400 000 сумов", en: "400 000 so‘m" },
              { uz: "1 200 000 soʻm", ru: "1 200 000 сумов", en: "1 200 000 so‘m" },
              { uz: "4 800 000 soʻm", ru: "4 800 000 сумов", en: "4 800 000 so‘m" },
            ],
            answer: 2,
            why: {
              uz: "Oyiga 400 000 soʻm × 12 oy = 4 800 000 soʻm.",
              ru: "400 000 сумов в месяц × 12 месяцев = 4 800 000 сумов.",
              en: "400 000 so‘m a month × 12 months = 4 800 000 so‘m.",
            },
          },
          {
            q: {
              uz: "Jamgʻarmani qayerda saqlagan maʼqul?",
              ru: "Где лучше держать сбережения?",
              en: "Where is it better to keep your savings?",
            },
            options: [
              { uz: "Alohida hisob yoki kartada", ru: "На отдельном счёте или карте", en: "In a separate account or card" },
              { uz: "Har kuni ishlatadigan kartada", ru: "На той же карте, что и на каждый день", en: "On the card you use every day" },
              { uz: "Hamyonda", ru: "В кошельке", en: "In your wallet" },
            ],
            answer: 0,
            why: {
              uz: "Alohida turgan pulni bilmasdan sarflab qoʻyish qiyinroq.",
              ru: "Отдельные деньги сложнее потратить случайно.",
              en: "Money kept apart is harder to spend by accident.",
            },
          },
        ],
        tip: {
          uz: "Oylik kelgan kuni jamgʻarmani birinchi xariddan oldin ajrating.",
          ru: "В день зарплаты переведите сбережения до первого похода в магазин.",
          en: "On payday, move your savings before your first shopping trip.",
        },
        tryIt: {
          action: "payfirst",
          label: { uz: "«Avval oʻzingizga»ni sozlash", ru: "Настроить «Сначала себе»", en: "Set up pay yourself first" },
        },
      },
      {
        key: "save-buffer",
        minutes: 3,
        title: {
          uz: "3 oylik xavfsizlik yostigʻi",
          ru: "Подушка на 3 месяца",
          en: "The 3-month cushion",
        },
        cards: [
          {
            uz: "Hayotda kutilmagan voqealar koʻp: telefon buziladi, shifokorga borish kerak boʻladi, ish tugaydi, qarindosh yordam soʻraydi. Jamgʻarma boʻlmasa, har biri [[loan|kredit]] yoki doʻstlardan olingan qarzga aylanadi. [[buffer|Xavfsizlik yostigʻi]] — faqat shunday paytlar uchun saqlanadigan pul. U falokatni shunchaki noqulaylikka aylantiradi. Hatto kichik yostiq ham yordam beradi.",
            ru: "Жизнь подкидывает сюрпризы: сломался телефон, нужен врач, закончилась работа, родственник просит помощи. Без сбережений каждый такой случай превращается в [[loan|кредит]] или долг у друзей. [[buffer|Подушка безопасности]] — это деньги только для таких моментов. Она превращает беду в простое неудобство. Даже небольшая подушка уже помогает.",
            en: "Life brings surprises: a broken phone, a visit to the doctor, a job that ends, a relative who needs help. Without savings, each one turns into a [[loan|loan]] or a debt to friends. An emergency [[buffer|cushion]] is money kept only for such moments. It turns a crisis into an inconvenience. Even a small cushion already helps.",
          },
          {
            uz: "Qancha boʻlishi kerak? Odatiy moʻljal — 3–6 oylik xarajatingiz: daromad emas, aynan xarajat. Masalan, oilangiz oyiga taxminan 6 000 000 soʻm sarflasa, maqsad 18 000 000 dan 36 000 000 soʻmgacha. Uch oy — yaxshi birinchi maqsad. Daromadi notekis yoki oilada bitta ishlovchi boʻlsa, olti oy maʼqulroq.",
            ru: "Какого размера? Обычный ориентир — траты за три–шесть месяцев: не доход, а именно траты. Например, если семья тратит около 6 000 000 сумов в месяц, цель — от 18 000 000 до 36 000 000 сумов. Три месяца — хорошая первая цель. Шесть подойдут тем, у кого неровный доход или в семье один кормилец.",
            en: "How big should it be? A common guide is three to six months of your spending — not your income, your spending. For example, if your family spends about 6 000 000 so‘m a month, the target is 18 000 000 to 36 000 000 so‘m. Three months is a good first goal. Six suits people with uneven income or one earner in the family.",
          },
          {
            uz: "Yostiqni qadamma-qadam yigʻing. Katta maqsad qoʻrqitishi mumkin, shuning uchun uni boʻlaklang: avval bir haftalik xarajat, keyin bir oylik, keyin uch oylik. Har oylikdan oz boʻlsa ham belgilangan summani qoʻying. Kutilmagan pul — mukofot, sovgʻa, biror narsani sotishdan tushgan pul — toʻgʻridan-toʻgʻri yostiqqa ketishi mumkin. Puldondagi maqsad qancha yoʻl bosganingizni koʻrsatadi.",
            ru: "Собирайте шаг за шагом. Большая цель пугает, поэтому разбейте её: сначала траты на неделю, потом на месяц, потом на три. С каждой зарплаты кладите фиксированную сумму, пусть небольшую. Неожиданные деньги — премию, подарок, выручку от продажи — можно сразу отправлять в подушку. Цель в Puldon покажет, сколько уже пройдено.",
            en: "Build it step by step. A big target can scare you, so break it down: first one week of spending, then one month, then three. Put in a fixed amount each payday, even a small one. Extra money — a bonus, a gift, cash from selling something — can go straight to the cushion. A goal in Puldon shows how far you've come.",
          },
          {
            uz: "Yostiqni kundalik puldan alohida saqlang — boshqa hisobda, kartada yoki konvertda — shunda u chegirma yoki kafedagi kechki ovqatga ketib qolmaydi. Favqulodda paytda olish oson boʻlsin, lekin juda oson emas. Yangi koʻylak favqulodda holat emas, iyulda buzilgan muzlatgich esa boʻlishi mumkin. Yostiqdan olsangiz, boshqa maqsadlardan oldin uni qayta toʻldiring.",
            ru: "Держите подушку отдельно от денег на каждый день — на другом счёте, карте или в конверте, — чтобы она не ушла на распродажу или ужин в кафе. Достать её в беде должно быть легко, но не слишком. Новое платье — не беда, а сломанный холодильник в июле — вполне. Если взяли из подушки, сначала пополните её, а уже потом другие цели.",
            en: "Keep the cushion apart from daily money — another account, card or envelope — so it isn't spent on a sale or a dinner out. It should be easy to reach in an emergency, but not too easy. A new dress is not an emergency; a broken fridge in July might be. If you use the cushion, refill it before any other goal.",
          },
        ],
        quiz: [
          {
            q: {
              uz: "3 oylik yostiq uch oylik nimangiz asosida hisoblanadi?",
              ru: "Подушка на 3 месяца считается от трёх месяцев ваших…",
              en: "A 3-month cushion is based on three months of your…",
            },
            options: [
              { uz: "Oylik maoshingiz", ru: "Зарплат", en: "Salary" },
              { uz: "Jamgʻarmangiz", ru: "Сбережений", en: "Savings" },
              { uz: "Xarajatingiz", ru: "Трат", en: "Spending" },
            ],
            answer: 2,
            why: {
              uz: "Yostiq daromad yoʻq paytda haqiqiy xarajatlaringizni qoplashi kerak.",
              ru: "Подушка должна покрыть то, что вы реально тратите, пока нет дохода.",
              en: "The cushion must cover what you actually spend while income is missing.",
            },
          },
          {
            q: {
              uz: "Qaysi biri yostiqdan olish uchun haqiqiy sabab?",
              ru: "Что из этого — настоящий повод взять деньги из подушки?",
              en: "Which of these is a real reason to use the cushion?",
            },
            options: [
              { uz: "Kutilmagan davolanish xarajati", ru: "Внезапные расходы на лечение", en: "A sudden medical bill" },
              { uz: "Kiyimlarga katta chegirma", ru: "Большая распродажа одежды", en: "A big sale on clothes" },
              { uz: "Telefonning yangi modeli", ru: "Новая модель телефона", en: "A new phone model" },
            ],
            answer: 0,
            why: {
              uz: "Yostiq haqiqiy favqulodda holatlar uchun, kutsa boʻladigan xohishlar uchun emas.",
              ru: "Подушка — для настоящих бед, а не для желаний, которые могут подождать.",
              en: "The cushion is for real emergencies, not for wants that can wait.",
            },
          },
          {
            q: {
              uz: "Yostiqning bir qismini ishlatdingiz. Endi nima qilasiz?",
              ru: "Вы взяли часть подушки. Что дальше?",
              en: "You used part of your cushion. What next?",
            },
            options: [
              { uz: "Unutib, yangi maqsad boshlayman", ru: "Забыть и начать новую цель", en: "Forget it and start a new goal" },
              { uz: "Boshqa maqsadlardan oldin uni toʻldiraman", ru: "Пополнить её раньше других целей", en: "Refill it before other goals" },
              { uz: "Toʻldirish uchun kredit olaman", ru: "Взять кредит, чтобы её пополнить", en: "Take a loan to refill it" },
            ],
            answer: 1,
            why: {
              uz: "Yostiq toʻla boʻlgandagina himoya qiladi, shuning uchun avval uni toʻldirish kerak.",
              ru: "Подушка защищает, только пока она полная, поэтому сначала пополняют её.",
              en: "A cushion only protects you while it's full, so refilling it comes first.",
            },
          },
        ],
        tip: {
          uz: "Yostiqni bir haftalik xarajatdan boshlang, keyin bir oy, keyin uch oy.",
          ru: "Начните подушку с трат на одну неделю, потом — месяц, потом — три.",
          en: "Start your cushion with one week of spending, then aim for one month, then three.",
        },
        tryIt: {
          action: "goal",
          label: { uz: "«Yostiq» maqsadini ochish", ru: "Создать цель «Подушка»", en: "Start a cushion goal" },
        },
      },
      {
        key: "save-big-costs",
        minutes: 3,
        title: {
          uz: "Katta xarajatlar — kutilmagan holatlarsiz",
          ru: "Крупные расходы без сюрпризов",
          en: "Big known costs: no more surprises",
        },
        cards: [
          {
            uz: "Baʼzi xarajatlar kutilmagandek tuyuladi, lekin har yili keladi: Navroʻz, Ramazon va hayit, sentabrda maktab, qishki isitish. Boshqalarini oylar oldin bilamiz: oilaviy toʻy, Umra. Ular kutilmagani uchun emas, biz tayyorlanmaganimiz uchun oyni buzadi. Yechim oddiy: har birini kichik oylik toʻlovga aylantiring.",
            ru: "Некоторые расходы кажутся неожиданными, хотя приходят каждый год: Навруз, Рамадан и Ид, школа в сентябре, отопление зимой. О других мы знаем за много месяцев: семейный той, Умра. Они ломают месяц не потому, что внезапны, а потому, что мы не подготовились. Решение простое: превратите каждый в небольшой ежемесячный платёж.",
            en: "Some costs feel like surprises but come every year: Navruz, Ramadan and Eid, school in September, winter heating. Others we know about months ahead: a family to‘y, Umrah. They break the month not because they're unexpected, but because we didn't prepare. The fix is simple: turn each one into a small monthly payment.",
          },
          {
            uz: "Buni qanday qilish kerak? Xarajatni taxmin qiling, qolgan oylarni sanang va boʻling. Masalan, ikki farzandni maktabga tayyorlash — forma, sumka, kitoblar — taxminan 3 000 000 soʻm, sentabrgacha olti oy qolgan: oyiga 500 000 soʻm. Har oy shuni ajrating — sentabr kelganda pul tayyor turadi. Bunday pul [[sinking-fund|maqsadli jamgʻarma]] deyiladi.",
            ru: "Как это сделать? Оцените сумму, посчитайте, сколько месяцев осталось, и разделите. Например, сборы двоих детей в школу — форма, рюкзаки, книги — около 3 000 000 сумов, до сентября шесть месяцев: 500 000 сумов в месяц. Откладывайте их каждый месяц, и к сентябрю деньги уже будут. Такие накопления называют [[sinking-fund|целевым фондом]].",
            en: "Here's how. Estimate the cost, count the months left and divide. For example, getting two children ready for school — uniforms, bags, books — might cost about 3 000 000 so‘m, with six months to go: 500 000 so‘m a month. Put that aside every month, and when September comes, the money is already there. This is called a [[sinking-fund|sinking fund]].",
          },
          {
            uz: "Katta tadbirlar ham xuddi shunday. Toʻyga bir-ikki yil boʻlishi mumkin, lekin uning [[expense|xarajatlari]] katta: zal, dasturxon, sovgʻalar, kiyim-kechak. Taxminiy summani qolgan oylarga boʻling va hozirdan boshlang — qancha erta boshlasangiz, har oylik ulush shuncha kichik. Ramazon va hayit uchun avvalgisi tugashi bilan boshlang; Navroʻz har yili martda, shuning uchun oʻn ikki kichik qadam yetadi.",
            ru: "Крупные события — так же. До тоя может быть год-два, но [[expense|расходы]] на него большие: зал, дастархан, подарки, одежда. Разделите примерную сумму на оставшиеся месяцы и начните сейчас — чем раньше начнёте, тем меньше каждый взнос. На Рамадан и Ид начинайте копить сразу после прошлых; Навруз каждый год в марте, так что хватит двенадцати маленьких шагов.",
            en: "Big events work the same way. A to‘y may be a year or two away, but its [[expense|expenses]] are large: the hall, the dastarkhan, gifts, clothes. Divide your estimate by the months left and start now — the earlier you start, the smaller each payment. For Ramadan and Eid, start right after the last ones end; Navruz comes every March, so twelve small steps are enough.",
          },
          {
            uz: "Puldondagi «Katta xarajatlar» roʻyxati Navroʻz, Ramazon, maktab va isitishning odatiy sanalarini biladi va har oy qancha ajratishni oʻzi hisoblaydi. Bu summani «Bugun sarflash mumkin»da ham hisobga olish mumkin — shunda u toʻlov kabi band qilinadi. Kun kelganda allaqachon ajratilgan puldan xotirjam toʻlaysiz — kreditsiz, [[nasiya|nasiyasiz]], tashvishsiz.",
            ru: "Список «Крупные расходы» в Puldon знает обычные даты Навруза, Рамадана, школы и отопления и сам считает, сколько откладывать в месяц. Эту сумму можно учитывать в «Можно потратить» — тогда она резервируется как платёж. Когда наступает день, вы спокойно платите из уже отложенных денег — без кредитов, без [[nasiya|покупок в рассрочку]] и без стресса.",
            en: "Puldon's Big costs list knows the usual dates for Navruz, Ramadan, school and heating, and works out how much to set aside each month. You can also count that amount in your safe-to-spend number, so it's reserved like a bill. When the day comes, you pay calmly from money you already have — no loans, no [[nasiya|nasiya]], no stress.",
          },
        ],
        quiz: [
          {
            q: {
              uz: "10 oydan keyingi toʻy taxminan 20 000 000 soʻmga tushadi. Har oy qancha ajratish kerak?",
              ru: "Той через 10 месяцев обойдётся примерно в 20 000 000 сумов. Сколько откладывать в месяц?",
              en: "A to‘y in 10 months will cost about 20 000 000 so‘m. How much should you set aside each month?",
            },
            options: [
              { uz: "1 000 000 soʻm", ru: "1 000 000 сумов", en: "1 000 000 so‘m" },
              { uz: "2 000 000 soʻm", ru: "2 000 000 сумов", en: "2 000 000 so‘m" },
              { uz: "200 000 soʻm", ru: "200 000 сумов", en: "200 000 so‘m" },
            ],
            answer: 1,
            why: {
              uz: "20 000 000 soʻm ÷ 10 oy = oyiga 2 000 000 soʻm.",
              ru: "20 000 000 сумов ÷ 10 месяцев = 2 000 000 сумов в месяц.",
              en: "20 000 000 so‘m ÷ 10 months = 2 000 000 so‘m a month.",
            },
          },
          {
            q: {
              uz: "Nega maktab yoki isitish kabi yillik xarajatlar koʻpincha oyni buzadi?",
              ru: "Почему ежегодные расходы вроде школы или отопления часто ломают месяц?",
              en: "Why do yearly costs like school or heating often break the month?",
            },
            options: [
              { uz: "Ularga oldindan tayyorlanmaymiz", ru: "Мы не готовимся к ним заранее", en: "We don't prepare for them in advance" },
              { uz: "Ular har doim butunlay kutilmagan", ru: "Они всегда совершенно внезапны", en: "They are always a total surprise" },
              { uz: "Ularni rejalashtirib boʻlmaydi", ru: "Их невозможно запланировать", en: "They can't be planned" },
            ],
            answer: 0,
            why: {
              uz: "Ular har yili keladi: muammo kutilmaganlikda emas, oldindan pul ajratmaslikda.",
              ru: "Они приходят каждый год: проблема не во внезапности, а в том, что мы не откладываем заранее.",
              en: "They come every year, so the problem isn't surprise — it's not saving ahead.",
            },
          },
          {
            q: {
              uz: "Katta xarajatga erta pul yigʻishni boshlashning foydasi nimada?",
              ru: "В чём польза начать копить на крупный расход пораньше?",
              en: "What is the benefit of starting early for a big cost?",
            },
            options: [
              { uz: "Tadbir narxi tushadi", ru: "Цена события снижается", en: "The price of the event goes down" },
              { uz: "Uni yozib borish shart boʻlmaydi", ru: "Его не нужно будет записывать", en: "You won't need to record it" },
              { uz: "Har oylik ulush kichikroq boʻladi", ru: "Каждый ежемесячный взнос меньше", en: "Each monthly amount is smaller" },
            ],
            answer: 2,
            why: {
              uz: "Bir xil summa koʻproq oylarga boʻlinadi, shuning uchun har bir qadam yengilroq.",
              ru: "Та же сумма делится на большее число месяцев, и каждый шаг легче.",
              en: "The same total is split over more months, so each step is lighter.",
            },
          },
        ],
        tip: {
          uz: "Bugun kelgusi yilning katta xarajatlarini yozing va har birini qolgan oylarga boʻling.",
          ru: "Выпишите сегодня крупные расходы на год вперёд и разделите каждый на оставшиеся месяцы.",
          en: "List the coming year's big costs today and divide each one by the months left.",
        },
        tryIt: {
          action: "bigcosts",
          label: { uz: "Katta xarajatlarni rejalashtirish", ru: "Запланировать крупные расходы", en: "Plan big costs" },
        },
      },
      {
        key: "save-30-days",
        minutes: 2,
        title: {
          uz: "30 kun qoidasi",
          ru: "Правило 30 дней",
          en: "The 30-day rule",
        },
        cards: [
          {
            uz: "Koʻp xaridlar bir daqiqada boʻladi: vitrinadagi chiroyli kurtka, reklamadagi gadjet, bugun tugaydigan chegirma. Bunday [[impulse|oʻylamasdan qilingan xaridlar]] bir kun quvontiradi, keyin javonda yotadi. 30 kun qoidasi shoshilmasdan oʻylab olishga vaqt beradi: kerak boʻlmagan narsani xohlab qolsangiz — uni yozib qoʻying va kuting.",
            ru: "Многие покупки случаются за минуту: красивая куртка на витрине, гаджет в рекламе, скидка, которая заканчивается сегодня. Такие [[impulse|импульсивные покупки]] радуют день, а потом лежат в шкафу. Правило 30 дней даёт голове время догнать кошелёк: захотелось того, без чего можно жить, — запишите и подождите.",
            en: "Many purchases happen in a minute: a nice jacket in a shop window, a gadget in an ad, a deal that ends tonight. These [[impulse|impulse buys]] feel good for a day and then sit in a drawer. The 30-day rule gives your mind time to catch up with your wallet: when you want something you don't need, write it down and wait.",
          },
          {
            uz: "Qoida xohishlar uchun, ehtiyojlar uchun emas. Dori, oziq-ovqat va bolaga qishki kurtka — [[needs-wants|zarur narsalar]], ularni oling. Uchinchi juft krossovka yoki eng yangi telefon — xohish. Uni narxi bilan istaklar roʻyxatiga qoʻshing. 30 kundan keyin ham xohlasangiz va byudjetga sigʻsa, bemalol, aybdorlik hissisiz oling.",
            ru: "Правило — для желаний, а не для нужд. Лекарства, еда и зимняя куртка ребёнку — это [[needs-wants|необходимое]], их покупайте. Третья пара кроссовок или новейший телефон — желание. Внесите его в список желаний вместе с ценой. Если через 30 дней всё ещё хочется и покупка помещается в бюджет, берите спокойно и без чувства вины.",
            en: "The rule is for wants, not needs. Medicine, food and a winter coat for a child are [[needs-wants|needs]] — buy them. A third pair of trainers or the newest phone is a want. Put it on your wish list with its price. If after 30 days you still want it and it fits your budget, buy it calmly, without guilt.",
          },
          {
            uz: "Koʻpincha xohish oʻz-oʻzidan oʻtib ketadi: uni unutasiz yoki keraksiz ekanini tushunasiz. Olinmagan har bir narsa — saqlab qolingan pul. Puldon uni hisoblaydi va bu yil qancha sarflamaganingizni koʻrasiz. Bu summani yostiqqa yoki maqsadga yoʻnaltirish mumkin. Kutish keyin oylab toʻlab afsuslanadigan narsani [[nasiya|nasiyaga]] olishdan ham saqlaydi.",
            ru: "Часто желание просто проходит: вы о нём забываете или понимаете, что вещь не нужна. Каждая несостоявшаяся покупка — сохранённые деньги. Puldon их считает, и видно, сколько вы не потратили за год. Эту сумму можно отправить в подушку или на цель. Пауза ещё и защищает от покупки в [[nasiya|рассрочку]] того, за что потом месяцами жалко платить.",
            en: "Often the wish simply passes: you forget it, or realise you don't need it. Every skipped item is money kept — Puldon counts it, so you can see how much you didn't spend this year. That sum can go to your cushion or a goal. Waiting also protects you from buying on [[nasiya|nasiya]] something you'd regret paying for over months.",
          },
        ],
        quiz: [
          {
            q: {
              uz: "30 kun qoidasi qaysi xarid uchun moʻljallangan?",
              ru: "Для какой покупки придумано правило 30 дней?",
              en: "Which purchase is the 30-day rule meant for?",
            },
            options: [
              { uz: "Aslida kerak boʻlmagan yangi telefon", ru: "Новый телефон, без которого можно обойтись", en: "A new phone you don't really need" },
              { uz: "Bolaga dori", ru: "Лекарство для ребёнка", en: "Medicine for a child" },
              { uz: "Non va sut", ru: "Хлеб и молоко", en: "Bread and milk" },
            ],
            answer: 0,
            why: {
              uz: "Qoida xohishlar uchun, haqiqiy ehtiyojlar kutmasligi kerak.",
              ru: "Правило — для желаний, настоящие нужды ждать не должны.",
              en: "The rule is for wants; real needs shouldn't wait.",
            },
          },
          {
            q: {
              uz: "30 kundan keyin ham xohlayapsiz va narsa byudjetga sigʻadi. Endi nima?",
              ru: "Прошло 30 дней, вам всё ещё хочется, и покупка помещается в бюджет. Что теперь?",
              en: "After 30 days you still want it and it fits your budget. What now?",
            },
            options: [
              { uz: "Yana bir yil kutish", ru: "Ждать ещё год", en: "Wait another year" },
              { uz: "Buning uchun kredit olish", ru: "Взять на неё кредит", en: "Take a loan for it" },
              { uz: "Xotirjam sotib olish", ru: "Спокойно купить", en: "Buy it calmly" },
            ],
            answer: 2,
            why: {
              uz: "Qoida abadiy «yoʻq» deyish haqida emas, ongli tanlov haqida.",
              ru: "Правило не про вечное «нет», а про осознанный выбор.",
              en: "The rule isn't about saying no forever — it's about choosing on purpose.",
            },
          },
          {
            q: {
              uz: "Voz kechilgan istaklarning puli nima boʻladi?",
              ru: "Что происходит с деньгами от желаний, от которых вы отказались?",
              en: "What happens to the money from wishes you skipped?",
            },
            options: [
              { uz: "Yoʻqolib ketadi", ru: "Пропадают", en: "It disappears" },
              { uz: "Sizda qoladi va maqsadga yoʻnaltirilishi mumkin", ru: "Остаются у вас и могут пойти на цель", en: "It stays yours and can go to a goal" },
              { uz: "Boshqa istakka sarflanishi shart", ru: "Их нужно потратить на другое желание", en: "It must be spent on another wish" },
            ],
            answer: 1,
            why: {
              uz: "Sarflanmagan pul sizda qoladi va jamgʻarmani koʻpaytirishi mumkin.",
              ru: "Неистраченные деньги остаются у вас и могут пополнить сбережения.",
              en: "Money you didn't spend is still yours and can grow your savings.",
            },
          },
        ],
        tip: {
          uz: "Zarur boʻlmagan xariddan oldin uni istaklar roʻyxatiga qoʻshing va 30 kundan keyin qayta qarang.",
          ru: "Перед необязательной покупкой внесите её в список желаний и вернитесь к ней через 30 дней.",
          en: "Before a non-essential purchase, add it to your wish list and look again in 30 days.",
        },
        tryIt: {
          action: "wishes",
          label: { uz: "Istaklar roʻyxatini ochish", ru: "Открыть список желаний", en: "Open my wish list" },
        },
      },
    ],
  },

  // ───────────────────────────── 3. Out of debt ─────────────────────────────
  {
    key: "debt",
    icon: "trend",
    title: {
      uz: "Qarzdan chiqish",
      ru: "Выход из долгов",
      en: "Out of debt",
    },
    intro: {
      uz: "Foiz qanday oʻsishi, qaysi qarzni birinchi toʻlash va qarzsiz qanday yashash haqida uchta dars.",
      ru: "Три урока о том, как растут проценты, какой долг гасить первым и как больше не влезать в долги.",
      en: "Three lessons on how interest grows, which debt to pay first and how to stay out of debt.",
    },
    badge: {
      uz: "Qarzsiz reja",
      ru: "План без долгов",
      en: "Debt-free planner",
    },
    lessons: [
      {
        key: "debt-interest-grows",
        minutes: 3,
        title: {
          uz: "Foiz qanday oʻsadi",
          ru: "Как растут проценты",
          en: "How interest grows",
        },
        cards: [
          {
            uz: "Qarz olganingizda ikki narsani qaytarasiz: [[principal|asosiy qarzni]] — olgan summangizni — va [[interest|foizni]], yaʼni birovning pulidan foydalanish narxini. Doʻkonlarda nasiya koʻpincha foizsizdek koʻrinadi, lekin qoʻshimcha pul narxga [[markup|ustama]] sifatida qoʻshilgan boʻladi. Qanday boʻlmasin, savol bitta: jami qancha toʻlayman?",
            ru: "Когда вы занимаете, возвращать приходится две вещи: [[principal|основной долг]] — сумму, которую взяли, — и [[interest|проценты]], то есть цену за пользование чужими деньгами. В магазинах рассрочка часто выглядит беспроцентной, но доплата спрятана в цене как [[markup|наценка]]. В любом случае вопрос один: сколько я заплачу всего?",
            en: "When you borrow, you pay back two things: the [[principal|principal]] — the amount you took — and [[interest|interest]], the price of using someone else's money. In shops, instalments often show no interest at all, but the extra is built into the price as a [[markup|markup]]. Either way, the question is the same: how much will I pay in total?",
          },
          {
            uz: "Oylik toʻlovdan nariga qarang. Masalan, 6 000 000 soʻmlik telefonni 12 oyga oyiga 650 000 soʻmdan taklif qilishlari mumkin. Arzondek tuyuladi, lekin 650 000 × 12 = 7 800 000 soʻm — narxdan 1 800 000 soʻm koʻp. Kichik oylik toʻlov katta jami summani yashirishi mumkin, shuning uchun toʻlovni har doim oylar soniga koʻpaytiring.",
            ru: "Смотрите дальше ежемесячного платежа. Например, телефон за 6 000 000 сумов могут предложить за 650 000 сумов в месяц на 12 месяцев. Звучит посильно, но 650 000 × 12 = 7 800 000 сумов — на 1 800 000 сумов больше цены. Маленький платёж может скрывать большую сумму, поэтому всегда умножайте платёж на число месяцев.",
            en: "Look past the monthly payment. For example, a phone priced at 6 000 000 so‘m might be offered at 650 000 so‘m a month for 12 months. That sounds affordable, but 650 000 × 12 = 7 800 000 so‘m — 1 800 000 so‘m more than the price. A small monthly figure can hide a large total, so always multiply the payment by the number of months.",
          },
          {
            uz: "Foiz vaqt bilan oʻsadi. Koʻp kreditlarda foiz qolgan qarzga hisoblanadi, shuning uchun qarz qancha uzoq tursa, shuncha koʻp toʻlaysiz. Xuddi shu xaridni 12 oydan 24 oyga choʻzsangiz, oylik toʻlov kamayadi, lekin jami summa oshadi. Qisqa muddat arzonroq — agar oylik toʻlov byudjetingizga sigʻsa.",
            ru: "Проценты растут со временем. По большинству кредитов они начисляются на остаток долга, поэтому чем дольше живёт долг, тем больше вы платите. Растянете ту же покупку с 12 на 24 месяца — платёж станет меньше, но итог больше. Короче — дешевле, если ежемесячный платёж по-прежнему помещается в бюджет.",
            en: "Interest grows with time. On most loans, interest is charged on what you still owe, so the longer the debt lives, the more you pay. Stretching the same purchase from 12 to 24 months makes each payment smaller but the total bigger. Shorter is cheaper — as long as the monthly payment still fits your budget.",
          },
          {
            uz: "Kartalar va baʼzi kreditlarda har oy faqat [[min-payment|eng kam toʻlovni]] toʻlash mumkin. Bu yengillikdek tuyuladi, lekin uning katta qismi foizga ketadi, qarzning oʻzi esa juda sekin kamayadi. Faqat eng kam toʻlov bilan yillar davomida qarzdor qolish mumkin. Imkon boʻlsa, eng kam toʻlovdan koʻproq toʻlang — har bir ortiqcha soʻm asosiy qarzni kamaytiradi.",
            ru: "По картам и некоторым кредитам можно каждый месяц вносить только [[min-payment|минимальный платёж]]. Это кажется облегчением, но большая его часть уходит на проценты, а сам долг тает очень медленно. Платя только минимум, можно оставаться в долгах годами. Когда получается, платите больше минимума — каждый лишний сум уменьшает основной долг.",
            en: "Cards and some loans let you pay only a [[min-payment|minimum payment]] each month. It feels like relief, but a large part of it goes to interest, and the debt itself shrinks very slowly. Paying only the minimum can keep you in debt for years. Whenever you can, pay more than the minimum — every extra so‘m reduces the principal.",
          },
          {
            uz: "Imzolashdan oldin kredit kalkulyatorini oching: narx, boshlangʻich toʻlov, oylik toʻlov va oylar sonini kiriting. U jami qancha toʻlashingizni, narxdan ortiqcha toʻlovni va haqiqiy yillik foizni koʻrsatadi. Buni bir necha oy kutib, pul yigʻish varianti bilan solishtiring — koʻpincha sabrli yoʻl arzonroq boʻladi.",
            ru: "Перед подписанием откройте калькулятор кредита: введите цену, первый взнос, ежемесячный платёж и число месяцев. Он покажет, сколько вы заплатите всего, переплату сверх цены и настоящую годовую ставку. Сравните это с вариантом подождать и накопить несколько месяцев — часто терпеливый путь оказывается дешевле.",
            en: "Before you sign, open the loan calculator: enter the price, the down payment, the monthly payment and the months. It shows the total you'll pay, the extra over the price and the real yearly rate. Compare that with waiting a few months and saving up — often the patient way turns out cheaper.",
          },
        ],
        quiz: [
          {
            q: {
              uz: "Muzlatgich 5 000 000 soʻm turadi. Nasiyaga — 12 oy davomida oyiga 500 000 soʻm. Ortiqcha qancha toʻlaysiz?",
              ru: "Холодильник стоит 5 000 000 сумов. В рассрочку — 500 000 сумов в месяц на 12 месяцев. Какая переплата?",
              en: "A fridge costs 5 000 000 so‘m. On instalments it's 500 000 so‘m a month for 12 months. How much extra do you pay?",
            },
            options: [
              { uz: "500 000 soʻm", ru: "500 000 сумов", en: "500 000 so‘m" },
              { uz: "Hech qancha", ru: "Никакой", en: "Nothing" },
              { uz: "1 000 000 soʻm", ru: "1 000 000 сумов", en: "1 000 000 so‘m" },
            ],
            answer: 2,
            why: {
              uz: "500 000 × 12 = 6 000 000 soʻm — narxdan 1 000 000 soʻm koʻp.",
              ru: "500 000 × 12 = 6 000 000 сумов — на 1 000 000 сумов больше цены.",
              en: "500 000 × 12 = 6 000 000 so‘m, which is 1 000 000 so‘m above the price.",
            },
          },
          {
            q: {
              uz: "Nega faqat eng kam toʻlovni toʻlash qarzni choʻzib yuboradi?",
              ru: "Почему, платя только минимум, вы дольше остаётесь в долгах?",
              en: "Why does paying only the minimum keep you in debt longer?",
            },
            options: [
              { uz: "Katta qismi foizga ketadi va qarz sekin kamayadi", ru: "Большая часть уходит на проценты, и долг тает медленно", en: "A large part goes to interest, so the debt shrinks slowly" },
              { uz: "Bank toʻlovni hisobga olmaydi", ru: "Банк не учитывает платёж", en: "The bank ignores the payment" },
              { uz: "Eng kam toʻlov har oy oshib boradi", ru: "Минимальный платёж растёт каждый месяц", en: "The minimum payment grows every month" },
            ],
            answer: 0,
            why: {
              uz: "Toʻlov asosan foizni qoplasa, qarzning oʻzini kamaytirishga deyarli hech narsa qolmaydi.",
              ru: "Когда платёж в основном покрывает проценты, на сам долг почти ничего не остаётся.",
              en: "When most of a payment covers interest, little is left to reduce what you owe.",
            },
          },
          {
            q: {
              uz: "Xarid ham, foiz ham bir xil: 12 oy yoki 24 oy. Qaysi biri jami qimmatroq?",
              ru: "Та же покупка, та же ставка: 12 месяцев или 24. Что в итоге дороже?",
              en: "Same purchase, same rate: 12 months or 24 months. Which costs more in total?",
            },
            options: [
              { uz: "12 oy", ru: "12 месяцев", en: "12 months" },
              { uz: "24 oy", ru: "24 месяца", en: "24 months" },
              { uz: "Bir xil", ru: "Одинаково", en: "They cost the same" },
            ],
            answer: 1,
            why: {
              uz: "Qarz qancha uzoq tursa, unga shuncha koʻp foiz hisoblanadi.",
              ru: "Чем дольше живёт долг, тем больше на него начисляется процентов.",
              en: "The longer the debt lasts, the more interest is charged on it.",
            },
          },
        ],
        tip: {
          uz: "Kredit yoki nasiyadan oldin oylik toʻlovni oylar soniga koʻpaytiring va narx bilan solishtiring.",
          ru: "Перед кредитом или рассрочкой умножьте платёж на число месяцев и сравните с ценой.",
          en: "Before any loan or nasiya, multiply the monthly payment by the months and compare with the price.",
        },
        tryIt: {
          action: "calc-loan",
          label: { uz: "Haqiqiy narxni hisoblash", ru: "Узнать полную стоимость", en: "Check the true cost" },
        },
      },
      {
        key: "debt-which-first",
        minutes: 3,
        title: {
          uz: "Qaysi qarzni birinchi toʻlash kerak",
          ru: "Какой долг гасить первым",
          en: "Which debt first",
        },
        cards: [
          {
            uz: "Qarz bir nechta boʻlsa — bank krediti, nasiyaga olingan telefon, akadan olingan pul — qayerdan boshlashni bilish qiyin. Birinchi qoida: har bir qarz boʻyicha doim [[min-payment|eng kam toʻlovni]] toʻlang, shunda hech biri [[overdue|muddati oʻtgan]] boʻlmaydi va jarima qoʻshilmaydi. Ortiqcha har bir soʻmni esa bir vaqtda faqat bitta qarzga yoʻnaltiring. Qaysi biriga? Ikkita yaxshi usul bor.",
            ru: "Когда долгов несколько — кредит в банке, телефон в рассрочку, деньги, занятые у брата, — трудно понять, с чего начать. Первое правило: по каждому долгу всегда вносите [[min-payment|минимальный платёж]], чтобы ничего не стало [[overdue|просроченным]] и не набежали штрафы. А все лишние деньги направляйте только в один долг за раз. В какой? Есть два хороших способа.",
            en: "With several debts — a bank loan, a phone on nasiya, money borrowed from a brother — it's hard to know where to start. First rule: always pay the [[min-payment|minimum payment]] on every debt, so nothing becomes [[overdue|overdue]] and no fines are added. Then put every extra so‘m into one debt at a time. Which one? There are two good ways.",
          },
          {
            uz: "[[snowball|«Qor koptogi»]] usuli: foizidan qatʼi nazar, avval eng kichik qarzni yoping. U tugagach, uning toʻlovini keyingi eng kichik qarzga qoʻshing va hokazo — toʻlov dumalayotgan qor koptogidek kattalashib boradi. Qarz tez yoʻqolganini koʻrasiz, bu gʻalaba esa kuch beradi. Yoʻldan chiqmaslik uchun ruhlantirish kerak boʻlganlarga mos.",
            ru: "[[snowball|Снежный ком]]: сначала гасите самый маленький долг, какой бы ни была ставка. Закрыли — добавьте его платёж к следующему по величине, и так дальше: платёж растёт, как катящийся снежный ком. Вы быстро видите, как исчезает долг, и эта победа придаёт сил. Подходит тем, кому важна мотивация, чтобы не сойти с пути.",
            en: "The [[snowball|snowball]]: pay off the smallest debt first, whatever its interest. When it's gone, add its payment to the next smallest, and so on — the payment grows like a rolling snowball. You see a debt disappear quickly, and that win keeps you going. It suits people who need motivation to stay on track.",
          },
          {
            uz: "[[avalanche|«Koʻchki»]] usuli: avval foizi eng yuqori qarzni, keyin keyingi eng qimmatini yoping. Shunda jami eng kam foiz toʻlaysiz — bu eng arzon yoʻl. Birinchi gʻalaba kechroq kelishi mumkin, shuning uchun sabr kerak. Raqamlar ruhlantiradigan va eng koʻp pul tejashni xohlaydiganlarga mos.",
            ru: "[[avalanche|Лавина]]: сначала гасите долг с самой высокой ставкой, потом следующий по дороговизне. Так вы заплатите меньше всего процентов — это самый дешёвый путь. Первая победа может прийти позже, поэтому нужно терпение. Подходит тем, кого вдохновляют цифры и кто хочет сэкономить больше всего.",
            en: "The [[avalanche|avalanche]]: pay off the debt with the highest interest rate first, then the next most expensive. This way you pay the least interest overall, so it's the cheapest route. The first win may take longer, which needs patience. It suits people who are driven by numbers and want to save the most money.",
          },
          {
            uz: "Qaysi biri yaxshiroq? Siz amal qila oladigani. Foizlar oʻxshash boʻlsa, qor koptogi deyarli qimmatga tushmaydi va juda ruhlantiradi. Bitta qarz ancha qimmat boʻlsa, koʻchki haqiqiy pul tejaydi. Qarindoshlardan olingan qarz foizsiz, lekin unda ishonch bor — ular bilan ham aniq reja kelishib oling. Puldondagi qarzlarni yopish rejasi ikkala tartibni va qarzdan qutuladigan sanangizni koʻrsatadi.",
            ru: "Что лучше? То, чего вы будете держаться. Если ставки похожи, снежный ком почти не стоит дороже и сильно воодушевляет. Если один долг намного дороже, лавина сэкономит реальные деньги. Долг родным — без процентов, но в нём доверие: договоритесь и с ними о понятном плане. План погашения в Puldon покажет оба порядка и дату, когда вы освободитесь от долгов.",
            en: "Which is better? The one you'll stick with. If your debts have similar rates, the snowball costs little extra and feels great. If one debt is much more expensive, the avalanche saves real money. A debt to family has no interest, but it carries trust — agree on a clear plan with them too. Puldon's debt plan shows both orders and your debt-free date.",
          },
        ],
        quiz: [
          {
            q: {
              uz: "«Qor koptogi» usulida qaysi qarz birinchi yopiladi?",
              ru: "Какой долг гасится первым по методу снежного кома?",
              en: "With the snowball, which debt do you pay off first?",
            },
            options: [
              { uz: "Foizi eng yuqorisi", ru: "С самой высокой ставкой", en: "The one with the highest interest" },
              { uz: "Eng kichigi", ru: "Самый маленький", en: "The smallest one" },
              { uz: "Eng yangisi", ru: "Самый новый", en: "The newest one" },
            ],
            answer: 1,
            why: {
              uz: "Qor koptogi tez gʻalaba uchun eng kichik qarzdan boshlanadi.",
              ru: "Снежный ком начинает с самого маленького долга ради быстрой победы.",
              en: "The snowball starts with the smallest debt for a quick win.",
            },
          },
          {
            q: {
              uz: "Qaysi usulda jami eng kam foiz toʻlanadi?",
              ru: "Какой способ в итоге даёт меньше всего процентов?",
              en: "Which method costs the least interest overall?",
            },
            options: [
              { uz: "Koʻchki", ru: "Лавина", en: "Avalanche" },
              { uz: "Qor koptogi", ru: "Снежный ком", en: "Snowball" },
              { uz: "Faqat eng kam toʻlovlarni toʻlash", ru: "Платить только минимумы", en: "Paying only the minimums" },
            ],
            answer: 0,
            why: {
              uz: "Eng qimmat qarzni birinchi yopish foiz toʻlovlarini eng koʻp kamaytiradi.",
              ru: "Погашая самый дорогой долг первым, вы сильнее всего сокращаете проценты.",
              en: "Paying the most expensive debt first cuts the interest you pay the most.",
            },
          },
          {
            q: {
              uz: "Bitta qarzga eʼtibor qaratganingizda, qolganlari bilan nima qilasiz?",
              ru: "Пока вы сосредоточены на одном долге, что делать с остальными?",
              en: "While you focus on one debt, what do you do with the others?",
            },
            options: [
              { uz: "Hozircha toʻlamayman", ru: "Пока не платить", en: "Stop paying them for now" },
              { uz: "Pul qolsa toʻlayman", ru: "Платить, если что-то останется", en: "Pay them only if money is left" },
              { uz: "Kamida eng kam toʻlovni toʻlab boraman", ru: "Вносить хотя бы минимальный платёж", en: "Keep paying at least the minimum" },
            ],
            answer: 2,
            why: {
              uz: "Oʻtkazib yuborilgan toʻlovlar jarima keltiradi va kredit tarixini buzadi.",
              ru: "Пропущенные платежи приносят штрафы и портят кредитную историю.",
              en: "Missed payments bring fines and harm your credit history.",
            },
          },
        ],
        tip: {
          uz: "Har bir qarzga eng kam toʻlovni toʻlang, ortiqcha pulni esa faqat bittasiga yoʻnaltiring.",
          ru: "Платите минимум по всем долгам, а все лишние деньги — только в один.",
          en: "Pay the minimum on every debt, then put all extra money into just one.",
        },
        tryIt: {
          action: "debtplan",
          label: { uz: "Qarzni yopish rejasini tuzish", ru: "Составить план погашения", en: "Make a payoff plan" },
        },
      },
      {
        key: "debt-stay-out",
        minutes: 2,
        title: {
          uz: "Qarzga qayta botmaslik",
          ru: "Как не влезть в долги снова",
          en: "Staying out of debt",
        },
        cards: [
          {
            uz: "Qarzni yopish — katta gʻalaba. Qayta qarzga botmaslik — navbatdagisi. Odamlar koʻpincha hashamat tufayli emas, puli boʻlmagan kutilmagan holat tufayli yana qarzga kiradi. Shuning uchun birinchi himoya — [[buffer|xavfsizlik yostigʻi]]: zaxirada bir oylik xarajat boʻlsa ham, buzilgan kir yuvish mashinasi yangi [[loan|kreditga]] aylanmaydi.",
            ru: "Закрыть долг — большая победа. Не влезть в долги снова — следующая. Чаще всего люди возвращаются в долги не из-за роскоши, а из-за неожиданности, на которую не было денег. Поэтому первая защита — [[buffer|подушка безопасности]]: даже траты на один месяц в запасе означают, что сломанная стиральная машина не станет новым [[loan|кредитом]].",
            en: "Paying off a debt is a big win. Staying out is the next one. Most people fall back into debt not because of luxury, but because of a surprise they had no money for. That's why the first protection is a [[buffer|cushion]]: even one month of spending kept aside means a broken washing machine doesn't become a new [[loan|loan]].",
          },
          {
            uz: "Ikkinchi himoya — oddiy [[budget|byudjet]]. Nima kelib, nima ketishini bilsangiz, muammoni pul tugagan kuni emas, haftalar oldin koʻrasiz. Qarz toʻlash odatini saqlang: oxirgi qarz yopilgach, oʻsha summani jamgʻarmaga oʻtkazing — siz usiz yashashga allaqachon oʻrgangansiz. 52 haftalik tanlov yoki xarajatsiz kunlar esa pul yigʻishni oʻyinga aylantiradi.",
            ru: "Вторая защита — простой [[budget|бюджет]]. Когда вы знаете, что приходит и что уходит, проблему видно за недели, а не в день, когда деньги кончились. Сохраните привычку платить: закрыли последний долг — переводите ту же сумму в сбережения, вы ведь уже живёте без неё. А челлендж 52 недели или дни без трат превращают накопление в игру.",
            en: "The second protection is a simple [[budget|budget]]. When you know what comes in and what goes out, you see trouble weeks ahead, not on the day the money runs out. Keep the payment habit: when the last debt is closed, move that same amount into savings — you already live without it. A 52-week challenge or a few no-spend days can turn saving into a game.",
          },
          {
            uz: "Uchinchidan, xariddan oldin kuting. Nasiya takliflari har qanday narsani arzondek koʻrsatadi, lekin har biri yangi oylik toʻlov qoʻshadi. Biror narsani nasiyaga olishdan oldin uni 30 kunga istaklar roʻyxatiga qoʻshing va oʻzingizdan soʻrang: buning uchun pul yigʻa olamanmi? Koʻpincha ha — shunda nasiya narxini emas, doʻkon narxini toʻlaysiz.",
            ru: "Третье — подождите перед покупкой. Рассрочка делает доступным что угодно, но каждая добавляет новый ежемесячный платёж. Прежде чем брать вещь в рассрочку, добавьте её в список желаний на 30 дней и спросите себя: могу ли я на неё накопить? Часто да — и тогда вы заплатите цену магазина, а не цену рассрочки.",
            en: "Third, wait before you buy. Instalment offers make anything look affordable, but each one adds a monthly payment. Before taking something on nasiya, put it on your wish list for 30 days and ask: could I save for this instead? Often you can, and then you pay the shop price, not the instalment price.",
          },
          {
            uz: "Va nihoyat: eski qarzni toʻlash uchun hech qachon yangi kredit olmang. Toʻlovni yopish uchun olingan tezkor [[microloan|mikroqarz]] najotdek tuyuladi, lekin eski qarz ustiga yangi foiz qoʻshadi va chuqur yanada chuqurlashadi. Toʻlay olmasangiz, qarz bergan tomonga oldindan murojaat qiling va qanday imkoniyatlar borligini soʻrang. Qisqa, ochiq suhbat oʻsib borayotgan qarzdan yaxshiroq.",
            ru: "И наконец: никогда не берите новый кредит, чтобы погасить старый. Быстрый [[microloan|микрозайм]] на очередной платёж кажется спасением, но добавляет новые проценты к старому долгу, и яма становится глубже. Если не получается внести платёж, заранее обратитесь к кредитору и спросите о вариантах. Короткий честный разговор лучше растущего долга.",
            en: "Finally, never take a new loan to pay an old one. A quick [[microloan|microloan]] to cover a payment feels like a rescue, but it adds new interest on top of old debt, and the hole gets deeper. If you can't make a payment, contact the lender early and ask about your options. A short, honest call is better than a growing debt.",
          },
        ],
        quiz: [
          {
            q: {
              uz: "Odamlarni koʻpincha yana qarzga nima qaytaradi?",
              ru: "Что чаще всего возвращает людей в долги?",
              en: "What most often pulls people back into debt?",
            },
            options: [
              { uz: "Hashamatli buyumlar xaridi", ru: "Покупка предметов роскоши", en: "Buying luxury goods" },
              { uz: "Haddan tashqari koʻp jamgʻarish", ru: "Слишком большие накопления", en: "Saving too much" },
              { uz: "Zaxira yoʻq paytdagi kutilmagan xarajat", ru: "Неожиданный расход, на который нет запаса", en: "A surprise cost with no money set aside" },
            ],
            answer: 2,
            why: {
              uz: "Yostiq boʻlmasa, kutilmagan xarajat uchun qarz olishga toʻgʻri keladi.",
              ru: "Без подушки на неожиданный расход приходится занимать.",
              en: "Without a cushion, an unexpected cost has to be borrowed.",
            },
          },
          {
            q: {
              uz: "Oxirgi qarzni yopdingiz. Unga toʻlab kelgan pulni nima qilish kerak?",
              ru: "Вы закрыли последний долг. Куда направить сумму, которую на него платили?",
              en: "You've closed your last debt. What should happen to the money you paid on it?",
            },
            options: [
              { uz: "Har oy jamgʻarmaga oʻtkazish", ru: "Каждый месяц переводить в сбережения", en: "Move it into savings each month" },
              { uz: "Har oy oʻzimga sovgʻaga sarflash", ru: "Каждый месяц тратить на подарок себе", en: "Spend it on a treat every month" },
              { uz: "Uning hisobiga yangi kredit olish", ru: "Взять под неё новый кредит", en: "Take a new loan with it" },
            ],
            answer: 0,
            why: {
              uz: "Siz bu pulsiz yashashga allaqachon oʻrgangansiz, shuning uchun uni ajratish qiyin emas.",
              ru: "Вы уже живёте без этих денег, поэтому откладывать их не больно.",
              en: "You already live without that money, so saving it is painless.",
            },
          },
          {
            q: {
              uz: "Bu oy kredit toʻlovini toʻlay olmayapsiz. Oqilona qadam qaysi?",
              ru: "В этом месяце не получается внести платёж по кредиту. Что разумно сделать?",
              en: "You can't make this month's loan payment. What's the wise step?",
            },
            options: [
              { uz: "Uni yopish uchun mikroqarz olish", ru: "Взять микрозайм, чтобы его закрыть", en: "Take a microloan to cover it" },
              { uz: "Qarz bergan tomonga oldindan murojaat qilib, imkoniyatlarni soʻrash", ru: "Заранее обратиться к кредитору и спросить о вариантах", en: "Contact the lender early and ask about options" },
              { uz: "Eʼtibor bermay, umid qilib turish", ru: "Ничего не делать и надеяться", en: "Ignore it and hope" },
            ],
            answer: 1,
            why: {
              uz: "Erta gaplashish imkoniyatlar ochadi, yangi qarz esa faqat foiz qoʻshadi.",
              ru: "Ранний разговор открывает варианты, а новый заём лишь добавляет проценты.",
              en: "Talking early opens options; a new loan only adds interest on top.",
            },
          },
        ],
        tip: {
          uz: "Oxirgi qarz yopilgach, oʻsha summani toʻlashda davom eting — endi oʻz jamgʻarmangizga.",
          ru: "Закрыв последний долг, продолжайте платить ту же сумму — теперь в свои сбережения.",
          en: "When your last debt is closed, keep paying the same amount — into your own savings.",
        },
        tryIt: {
          action: "challenges",
          label: { uz: "Tanlovni boshlash", ru: "Начать челлендж", en: "Start a saving challenge" },
        },
      },
    ],
  },
];
