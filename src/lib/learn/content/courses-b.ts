import type { Course } from '../types';

/**
 * Courses 4–6: nasiya and loans, so'm / dollars / inflation, and card safety.
 * Facts about Uzbekistan are checked against the sources listed on each lesson (checked 2026-11-17).
 * Example numbers are always marked as examples; no current rates or prices.
 */

const CHECKED = '2026-11-17';

const SRC = {
  bankLaw: {
    title: 'Law of Uzbekistan “On banks and banking activity” (ZRU-580): Art. 66 disclosure, Art. 68 client appeals (lex.uz)',
    url: 'https://lex.uz/ru/docs/4581969',
    date: CHECKED,
  },
  mfoLaw: {
    title: 'Law of Uzbekistan No. ZRU-765 of 20.04.2022 “On non-bank credit organisations and microfinance activity” (lex.uz)',
    url: 'https://lex.uz/ru/docs/5972413',
    date: CHECKED,
  },
  selfBan: {
    title: 'Law of Uzbekistan No. ZRU-1043 of 04.03.2025 amending the law on credit information exchange: ban on loans in one’s name (lex.uz)',
    url: 'https://lex.uz/uz/docs/7417668',
    date: CHECKED,
  },
  nasiyaRules: {
    title: 'Resolution of the President of Uzbekistan No. PP-294 of 14.08.2026 on instalment payment services (lex.uz)',
    url: 'https://lex.uz/ru/docs/8407553',
    date: CHECKED,
  },
  depositLaw: {
    title: 'Law of Uzbekistan No. ZRU-1031 of 18.02.2025 “On guarantees of protection of deposits in banks” (lex.uz)',
    url: 'https://lex.uz/ru/docs/7389439',
    date: CHECKED,
  },
  kunFakeLoans: {
    title: 'Kun.uz — Scammers target Telegram users with fake loan offers, Central Bank warns (17.04.2025)',
    url: 'https://kun.uz/en/news/2025/04/17/scammers-target-telegram-users-with-fake-loan-offers-central-bank-warns',
    date: CHECKED,
  },
  kunFakeCbu: {
    title: 'Kun.uz — Central Bank alerts public to fraudulent calls and fake Telegram accounts (20.08.2024)',
    url: 'https://kun.uz/en/news/2024/08/20/central-bank-alerts-public-to-fraudulent-calls-and-fake-telegram-accounts',
    date: CHECKED,
  },
  cbuSms: {
    title: 'Central Bank of Uzbekistan — Beware of bank card fraud! (02.11.2021)',
    url: 'https://cbu.uz/ru/press_center/news/562943/',
    date: CHECKED,
  },
  cbuFakeProfiles: {
    title: 'Central Bank of Uzbekistan — Beware of fraudsters spreading false information! (08.05.2025)',
    url: 'https://cbu.uz/uz/press_center/news/2416025/',
    date: CHECKED,
  },
};

export const COURSES_B: Course[] = [
  // ───────────────────────────── 4. Nasiya and loans ─────────────────────────────
  {
    key: 'loans',
    icon: 'percent',
    title: {
      uz: 'Nasiya va kreditlar: haqiqiy narx',
      ru: 'Насия и кредиты: настоящая цена',
      en: 'Nasiya and loans: the real cost',
    },
    intro: {
      uz: 'Imzo chekishdan oldin kredit yoki nasiya aslida qanchaga tushishini koʻrishni oʻrganing.',
      ru: 'Научитесь видеть, сколько на самом деле стоит кредит или насия, ещё до подписи.',
      en: 'Learn to see what a loan or nasiya really costs before you sign.',
    },
    badge: { uz: 'Hushyor qarz oluvchi', ru: 'Разумный заёмщик', en: 'Smart borrower' },
    lessons: [
      {
        key: 'loan-nasiya-cost',
        minutes: 3,
        title: { uz: 'Nasiya aslida qanchaga tushadi', ru: 'Сколько на самом деле стоит насия', en: 'What nasiya really costs' },
        cards: [
          {
            uz: '[[nasiya|Nasiyaga]] olish qulay tuyuladi: telefon bugun qoʻlingizda, pulini esa har oy ozdan toʻlaysiz. Lekin sotuvchi sizga bepul qarz bermaydi. Odatda bu xarajat narxning ichiga yashiringan boʻladi: boʻlib toʻlash narxi naqd narxdan yuqori. Ana shu farq [[markup|ustama]] deyiladi. Reklamada «0% foiz» deb yozilgan boʻlsa ham, u koʻpincha bor — foiz shunchaki narxga qoʻshib qoʻyilgan.',
            ru: 'Покупать в [[nasiya|насию]] удобно: телефон у вас сегодня, а платите понемногу каждый месяц. Но продавец не даёт вам в долг бесплатно. Обычно плата спрятана в цене: цена в рассрочку выше, чем при оплате сразу. Эта разница и есть [[markup|наценка]]. Она часто есть, даже когда в рекламе написано «без процентов», — проценты просто уже внутри цены.',
            en: 'Buying on [[nasiya|nasiya]] feels easy: take the phone today, pay a little each month. But the seller isn’t lending to you for free. Usually the cost is built into the price: the instalment price is higher than the cash price. That difference is the [[markup|markup]]. It’s often there even when the advert says “0% interest” — the interest simply sits inside the price.',
          },
          {
            uz: 'Bitta oddiy tekshiruv qiling. Naqd narxni soʻrang. Keyin oylik toʻlovni oylar soniga koʻpaytiring, unga boshlangʻich toʻlov va barcha komissiyalarni qoʻshing. Masalan: telefon naqd 6 mln soʻm yoki 12 oy davomida oyiga 600 ming soʻmdan. Jami 7,2 mln soʻm boʻladi — naqd narxdan 1,2 mln soʻm, yaʼni 20% koʻp.',
            ru: 'Сделайте простую проверку. Спросите цену при оплате сразу. Затем умножьте ежемесячный платёж на число месяцев и прибавьте первый взнос и все комиссии. Пример: телефон стоит 6 млн сумов сразу или 12 платежей по 600 тыс. сумов. Всего это 7,2 млн сумов — на 1,2 млн, или на 20%, больше цены при оплате сразу.',
            en: 'Do one simple check. Ask for the cash price. Then multiply the monthly payment by the number of months and add the down payment and any fees. Example: a phone costs 6 million so‘m in cash, or 12 payments of 600,000 so‘m. That’s 7.2 million so‘m in total — 1.2 million, or 20%, more than the cash price.',
          },
          {
            uz: '20% unchalik koʻp emasdek tuyuladi. Lekin siz 6 mln soʻmni butun yil davomida ishlatmaysiz: har oy uning bir qismini qaytarib borasiz. Shunday hisoblansa, bu misoldagi haqiqiy [[yearly-rate|yillik foiz stavkasi]] taxminan 35% chiqadi. Xuddi shu 20% olti oyga sigʻdirilsa, yiliga taxminan 66% boʻladi. Muddat qanchalik qisqa boʻlsa, ustamaning har bir soʻmi shunchalik qimmatga tushadi.',
            ru: '20% кажутся небольшими. Но вы не пользуетесь всеми 6 млн целый год: каждый месяц часть долга уже возвращается. Если посчитать честно, реальная [[yearly-rate|годовая ставка]] в этом примере — около 35%. Те же 20% за 6 месяцев — это уже около 66% годовых. Чем короче срок, тем дороже обходится каждый сум наценки.',
            en: '20% may not sound like much. But you don’t keep the whole 6 million for a full year: you pay part of it back every month. Counted that way, the real [[yearly-rate|yearly rate]] in this example is about 35%. Squeeze the same 20% into 6 months, and it’s about 66% a year. The shorter the term, the more each so‘m of markup costs you.',
          },
          {
            uz: 'Boshqa xarajatlarni ham qidiring: rasmiylashtirish haqi, pullik sugʻurta, kechikkan toʻlov uchun jarima. 2026-yilda qabul qilingan qoidalarga koʻra, 2027-yildan nasiya komissiyalari alohida koʻrsatiladi, muddatidan oldin jarimasiz toʻlash mumkin, nasiya shartnomalari esa kredit byurolariga yuboriladi. Demak, qanday toʻlashingiz [[credit-history|kredit tarixingizda]] koʻrinadi. Har qanday holatda ham shartnomani oxirigacha oʻqing.',
            ru: 'Ищите и другие расходы: плату за оформление, платную страховку, штрафы за просрочку. По правилам, принятым в 2026 году, с 2027 года комиссии по насии указываются отдельно, досрочно погасить можно без штрафов, а договоры насии передаются в кредитные бюро. Значит, то, как вы платите, попадёт в вашу [[credit-history|кредитную историю]]. В любом случае читайте договор целиком.',
            en: 'Look for other costs too: a set-up fee, paid insurance, penalties for paying late. Under rules adopted in 2026, from 2027 nasiya fees must be shown separately, you may repay early without penalties, and nasiya contracts are reported to credit bureaus. So how you pay will show in your [[credit-history|credit history]]. Whatever the rules, read the contract line by line.',
          },
        ],
        quiz: [
          {
            q: {
              uz: 'Televizor naqd 4 mln soʻm yoki 10 oy davomida oyiga 480 ming soʻmdan. Nasiyada qancha ortiqcha toʻlaysiz?',
              ru: 'Телевизор стоит 4 млн сумов сразу или 10 платежей по 480 тыс. сумов. Сколько вы переплатите в насию?',
              en: 'A TV costs 4 million so‘m in cash, or 10 payments of 480,000 so‘m. How much extra do you pay on nasiya?',
            },
            options: [
              { uz: '80 ming soʻm', ru: '80 тыс. сумов', en: '80,000 so‘m' },
              { uz: '400 ming soʻm', ru: '400 тыс. сумов', en: '400,000 so‘m' },
              { uz: '800 ming soʻm', ru: '800 тыс. сумов', en: '800,000 so‘m' },
            ],
            answer: 2,
            why: {
              uz: '10 × 480 ming = 4,8 mln soʻm, bu naqd narxdan 800 ming soʻm koʻp.',
              ru: '10 × 480 тыс. = 4,8 млн сумов — это на 800 тыс. больше цены при оплате сразу.',
              en: '10 × 480,000 = 4.8 million so‘m, which is 800,000 so‘m above the cash price.',
            },
          },
          {
            q: {
              uz: 'Reklamada «0% foiz» deb yozilgan. Nimani solishtirish kerak?',
              ru: 'В рекламе написано «без процентов». Что нужно сравнить?',
              en: 'The advert says “0% interest”. What should you compare?',
            },
            options: [
              { uz: 'Naqd narxni barcha toʻlovlar yigʻindisi bilan', ru: 'Цену при оплате сразу и сумму всех платежей', en: 'The cash price with the total of all payments' },
              { uz: 'Faqat oylik toʻlov miqdorini', ru: 'Только размер ежемесячного платежа', en: 'Only the size of the monthly payment' },
              { uz: 'Faqat oylar sonini', ru: 'Только количество месяцев', en: 'Only the number of months' },
            ],
            answer: 0,
            why: {
              uz: 'Ustama koʻpincha narx ichida boʻladi, shuning uchun haqiqiy narxni faqat jami summa koʻrsatadi.',
              ru: 'Наценка часто спрятана в цене, поэтому настоящую стоимость показывает только итоговая сумма.',
              en: 'The markup is often hidden inside the price, so only the total shows the real cost.',
            },
          },
          {
            q: {
              uz: 'Bir xil 20% ustama 12 oyga yoki 6 oyga. Yillik hisobda qaysi biri qimmatroq?',
              ru: 'Одна и та же наценка 20% — на 12 месяцев или на 6. Что дороже в пересчёте на год?',
              en: 'The same 20% markup is spread over 12 months or squeezed into 6. Which costs more per year?',
            },
            options: [
              { uz: '12 oy', ru: '12 месяцев', en: '12 months' },
              { uz: '6 oy', ru: '6 месяцев', en: '6 months' },
              { uz: 'Ikkalasi bir xil', ru: 'Одинаково', en: 'They cost the same per year' },
            ],
            answer: 1,
            why: {
              uz: 'Bir xil ustamani ikki baravar qisqa muddatda toʻlash yillik stavkani ancha oshiradi.',
              ru: 'Та же наценка за вдвое меньший срок означает гораздо более высокую годовую ставку.',
              en: 'Paying the same markup in half the time makes the yearly rate much higher.',
            },
          },
        ],
        tip: {
          uz: 'Nasiyadan oldin naqd narxni soʻrang va barcha toʻlovlarni qoʻshing — farq boʻlib toʻlashning narxidir.',
          ru: 'Перед насией узнайте цену при оплате сразу и сложите все платежи — разница и есть цена рассрочки.',
          en: 'Before nasiya, ask the cash price and add up every payment — the difference is what instalments cost you.',
        },
        tryIt: { action: 'calc-loan', label: { uz: 'Haqiqiy narxni hisoblash', ru: 'Посчитать реальную цену', en: 'Count the real cost' } },
        sources: [
          SRC.nasiyaRules,
          {
            title: 'Spot.uz — Instalments will be regulated from 2027: what changes for businesses and consumers (27.08.2026)',
            url: 'https://www.spot.uz/ru/2026/08/27/installment-plan/',
            date: CHECKED,
          },
        ],
      },
      {
        key: 'loan-microloans',
        minutes: 3,
        title: { uz: 'Mikroqarzlar va onlayn kreditlar', ru: 'Микрозаймы и онлайн-кредиты', en: 'Microloans and online loans' },
        cards: [
          {
            uz: '[[microloan|Mikroqarz]] — kichik va qisqa muddatli qarz, koʻpincha ilovada bir necha daqiqada tasdiqlanadi. Tezligi — uning asosiy jozibasi va asosiy xavfi. Kichik kunlik stavka tez yigʻiladi: kuniga 0,1% arzimasdek tuyuladi, lekin bu oyiga taxminan 3%, yiliga esa 36% dan ortiq. Kunlik raqamga emas, yillik stavkaga va qaytaradigan jami summaga qarang.',
            ru: '[[microloan|Микрозайм]] — небольшой короткий заём, который часто одобряют в приложении за несколько минут. Скорость — его главный плюс и главная опасность. Маленькая дневная ставка быстро растёт: 0,1% в день звучит как пустяк, но это около 3% в месяц и больше 36% в год. Смотрите на годовую ставку и на сумму, которую вернёте, а не на дневную цифру.',
            en: 'A [[microloan|microloan]] is a small, short loan, often approved in an app within minutes. Speed is its selling point — and its danger. A small daily rate adds up fast: 0.1% a day sounds like nothing, but it’s about 3% a month and over 36% a year. Always look at the yearly rate and the total you’ll pay back, not at the daily figure.',
          },
          {
            uz: 'Kechiktirish yanada qimmatga tushadi. [[overdue|Muddati oʻtgan toʻlov]] uchun jarima hisoblanadi va u [[credit-history|kredit tarixingizga]] yoziladi — banklar kredit, karta limiti yoki nasiya berishdan oldin aynan shuni tekshiradi. Bitta oʻtkazib yuborilgan toʻlov keyingi qarzlarni qiyinroq yoki qimmatroq qilishi mumkin. Vaqtida toʻlay olmasligingizni sezsangiz, toʻlov sanasidan oldin qarz beruvchiga murojaat qiling.',
            ru: 'Просрочка обходится ещё дороже. За [[overdue|просроченный платёж]] начисляют штрафы, и он попадает в вашу [[credit-history|кредитную историю]] — её смотрят банки, прежде чем дать кредит, лимит по карте или насию. Один пропущенный платёж может сделать следующие займы труднее или дороже. Если видите, что не успеваете заплатить, свяжитесь с кредитором до даты платежа, а не после.',
            en: 'Late payments cost even more. An [[overdue|overdue]] payment brings penalties, and it goes into your [[credit-history|credit history]] — the record banks check before giving you a loan, a card limit or nasiya. A missed payment can make future borrowing harder or more expensive. If you see you can’t pay on time, contact the lender before the due date, not after.',
          },
          {
            uz: 'Eng xavfli qadam — eski qarzni yopish uchun yangi qarz olish. Qarz kamaymaydi, aksincha oʻsadi: ustiga yangi foiz va komissiyalar qoʻshiladi. Qarz botqogʻi shunday boshlanadi. Qonunga koʻra, mikromoliya tashkiloti muddati oʻtgan qarzi bor odamga qarz bera olmaydi. Qiyin ahvolda qolsangiz, barcha qarzlaringizni yozib chiqing va ularni uzish rejasini tuzing.',
            ru: 'Самый опасный шаг — взять новый заём, чтобы погасить старый. Долг не уменьшается, а растёт: сверху добавляются новые проценты и комиссии. Так начинается долговая яма. По закону микрофинансовая организация не может выдать заём человеку, у которого уже есть просроченный долг. Если вы застряли, выпишите все долги и составьте план погашения.',
            en: 'The most dangerous step is taking a new loan to pay off an old one. The debt doesn’t shrink — it grows, with fresh interest and fees on top. That’s how a debt trap starts. By law, a microfinance organisation may not lend to someone who already has overdue debt. If you’re stuck, list all your debts and make a repayment plan instead.',
          },
          {
            uz: 'Faqat Markaziy bank saytidagi (cbu.uz) roʻyxatlarda bor banklar va mikromoliya tashkilotlaridan qarz oling. Qonunga koʻra, mikromoliya tashkiloti shartnomadan oldin qarzning toʻliq qiymati va yillik foiz stavkasini aytishi shart, qarzni esa muddatidan oldin jarimasiz qaytarish mumkin. 2025-yildan oʻz nomingizga kredit berilishini bepul taqiqlab qoʻyish ham mumkin — my.gov.uz, davlat xizmatlari markazi yoki kredit byurosi orqali.',
            ru: 'Берите в долг только у банков и микрофинансовых организаций из списков на сайте Центрального банка, cbu.uz. По закону микрофинансовая организация должна до подписания назвать полную стоимость займа и годовую ставку, а досрочно вернуть заём можно без штрафов. С 2025 года можно и бесплатно запретить выдачу кредитов на своё имя — через my.gov.uz, центр госуслуг или кредитное бюро.',
            en: 'Borrow only from banks and microfinance organisations listed on the Central Bank’s website, cbu.uz. By law, a microfinance organisation must tell you the full cost and the yearly rate before you sign, and you may repay early without fines. Since 2025 you can also set a free ban on loans in your name — via my.gov.uz, a public services centre or a credit bureau.',
          },
        ],
        quiz: [
          {
            q: {
              uz: 'Ilova «kuniga atigi 0,1%» deydi. Bu yiliga taxminan qancha?',
              ru: 'Приложение обещает «всего 0,1% в день». Сколько это примерно в год?',
              en: 'A loan app says “only 0.1% a day”. About how much is that a year?',
            },
            options: [
              { uz: 'Taxminan 1%', ru: 'Около 1%', en: 'About 1%' },
              { uz: '36% dan ortiq', ru: 'Больше 36%', en: 'Over 36%' },
              { uz: 'Taxminan 10%', ru: 'Около 10%', en: 'About 10%' },
            ],
            answer: 1,
            why: {
              uz: '0,1% × 365 kun — yiliga taxminan 36,5%, bu hali komissiyalarsiz.',
              ru: '0,1% × 365 дней — это около 36,5% в год, и это ещё без комиссий.',
              en: '0.1% × 365 days is about 36.5% a year — before any fees.',
            },
          },
          {
            q: {
              uz: 'Keyingi haftadagi toʻlovni qila olmaysiz. Eng toʻgʻri birinchi qadam qaysi?',
              ru: 'Вы не успеваете внести платёж на следующей неделе. Каков лучший первый шаг?',
              en: 'You can’t make next week’s payment. What’s the best first step?',
            },
            options: [
              { uz: 'Toʻlov sanasidan oldin qarz beruvchiga murojaat qilish', ru: 'Связаться с кредитором до даты платежа', en: 'Contact the lender before the due date' },
              { uz: 'Uni yopish uchun yangi mikroqarz olish', ru: 'Взять новый микрозайм, чтобы закрыть этот', en: 'Take a new microloan to cover it' },
              { uz: 'Eʼtibor bermay, imkon boʻlganda toʻlash', ru: 'Не обращать внимания и заплатить, когда сможете', en: 'Ignore it and pay when you can' },
            ],
            answer: 0,
            why: {
              uz: 'Erta gaplashish koʻproq imkoniyat beradi, yangi qarz esa faqat foiz va komissiya qoʻshadi.',
              ru: 'Ранний разговор даёт больше вариантов, а новый заём только добавит проценты и комиссии.',
              en: 'Talking early gives you more options; a new loan only adds interest and fees.',
            },
          },
          {
            q: {
              uz: 'Kimdan xavfsiz qarz olish mumkin?',
              ru: 'У кого можно безопасно взять заём?',
              en: 'Who can you safely borrow from?',
            },
            options: [
              { uz: '«Tezkor qarz» taklif qiladigan Telegram kanalidan', ru: 'У Telegram-канала с «мгновенными займами»', en: 'A Telegram channel offering instant loans' },
              { uz: 'Avval oldindan toʻlov soʻraydigan odamdan', ru: 'У того, кто сначала просит предоплату', en: 'Someone who asks for a prepayment first' },
              { uz: 'Markaziy bank roʻyxatidagi bank yoki mikromoliya tashkilotidan', ru: 'У банка или МФО из списков Центрального банка', en: 'A bank or microfinance organisation on the Central Bank’s lists' },
            ],
            answer: 2,
            why: {
              uz: 'Rasmiy qarzni faqat Markaziy bankdan litsenziya olgan yoki roʻyxatdan oʻtgan banklar va mikromoliya tashkilotlari beradi.',
              ru: 'Официальные займы выдают только банки и микрофинансовые организации с лицензией или регистрацией Центрального банка.',
              en: 'Official loans come only from banks and microfinance organisations licensed or registered by the Central Bank.',
            },
          },
        ],
        tip: {
          uz: 'Eski qarzni yopish uchun yangi qarz olmang — qarzlaringizni yozib, ularni uzish rejasini tuzing.',
          ru: 'Не берите новый заём, чтобы закрыть старый, — выпишите долги и составьте план погашения.',
          en: 'Never take a new loan to pay off an old one — list your debts and make a repayment plan instead.',
        },
        tryIt: { action: 'calc-loan', label: { uz: 'Qarz narxini tekshirish', ru: 'Проверить цену займа', en: 'Check a loan’s real cost' } },
        sources: [
          SRC.mfoLaw,
          SRC.selfBan,
          SRC.kunFakeLoans,
          { title: 'Central Bank of Uzbekistan — Microfinance organisations', url: 'https://cbu.uz/en/credit-organizations/microcredit/', date: CHECKED },
        ],
      },
      {
        key: 'loan-five-questions',
        minutes: 3,
        title: { uz: 'Imzodan oldin 5 ta savol', ru: '5 вопросов перед подписью', en: '5 questions before you sign' },
        cards: [
          {
            uz: 'Har qanday [[loan|kredit]] yoki nasiyaga imzo chekishdan oldin beshta savol bering. **1. Jami qancha toʻlayman?** Barcha toʻlovlar, boshlangʻich toʻlov, komissiya va sugʻurtani qoʻshing. Buni olayotgan summangiz yoki naqd narx bilan solishtiring. Farq — qarzning haqiqiy narxi, chiroyli foizlarda emas, soʻmda.',
            ru: 'Прежде чем подписать любой [[loan|кредит]] или насию, задайте пять вопросов. **1. Сколько я заплачу всего?** Сложите все платежи, первый взнос, комиссии и страховку. Сравните с суммой, которую получаете, или с ценой при оплате сразу. Разница — настоящая цена займа, в сумах, а не в красивых процентах.',
            en: 'Before you sign any [[loan|loan]] or nasiya, ask five questions. **1. How much will I pay in total?** Add up every payment, the down payment, fees and insurance. Compare that with the amount you receive or the cash price. The difference is the real price of borrowing — in so‘m, not in nice-sounding percentages.',
          },
          {
            uz: '**2. Haqiqiy yillik stavka qancha?** Qonunga koʻra, bank kreditning toʻliq qiymatini aytishi shart — bu kreditni olish bilan bogʻliq toʻlovlar, masalan, komissiyalar ham kiritilgan [[yearly-rate|yillik foiz stavkasi]]. Uni yozma ravishda soʻrang va takliflarni oylik toʻlov boʻyicha emas, shu raqam boʻyicha solishtiring. «Oyiga atigi 2%» — yiliga taxminan 24%.',
            ru: '**2. Какая реальная годовая ставка?** По закону банк обязан сообщить полную стоимость кредита — [[yearly-rate|годовую ставку]], в которую включены ваши платежи за его получение, например комиссии. Попросите её письменно и сравнивайте предложения по ней, а не по ежемесячному платежу. «Всего 2% в месяц» — это около 24% в год.',
            en: '**2. What is the real yearly rate?** By law, a bank must tell you the full cost of the loan: a [[yearly-rate|yearly rate]] that includes the payments you make to get it, such as fees. Ask for it in writing and compare offers by this number, not by the monthly payment. “Only 2% a month” is about 24% a year.',
          },
          {
            uz: '**3. Kechiksam nima boʻladi?** Jarimalar haqida va [[overdue|muddati oʻtgan toʻlov]] kredit tarixingizga qanday taʼsir qilishini soʻrang. **4. Muddatidan oldin toʻlasam boʻladimi?** Bunga ruxsat borligini va komissiya olinishini aniqlang: oldinroq toʻlash kelgusi foizlarni kamaytiradi. Ikkala javob ham shartnomada boʻlishi kerak — uni imzodan keyin emas, oldin oʻqing.',
            ru: '**3. Что будет, если я опоздаю?** Узнайте о штрафах и о том, как [[overdue|просрочка]] отразится на кредитной истории. **4. Можно ли погасить досрочно?** Уточните, разрешено ли это и есть ли комиссия: досрочный платёж уменьшает будущие проценты. Оба ответа должны быть в договоре — прочитайте его до подписи, а не после.',
            en: '**3. What happens if I’m late?** Ask about penalties and how an [[overdue|overdue]] payment affects your credit history. **4. Can I repay early?** Check whether early repayment is allowed and whether there’s a fee: paying early cuts the interest still to come. Both answers should be in the contract — read it before signing, not after.',
          },
          {
            uz: '**5. Daromadim kamaysa ham toʻlay olamanmi?** Ish kamaygan yoki kasal boʻlgan bir oyni tasavvur qiling. Markaziy bankning moliyaviy savodxonlik sayti kredit toʻlovlari oylik daromadning yarmidan oshmasligini maslahat beradi — undan ham kam boʻlsa, yanada xavfsiz. Agar toʻlovni faqat hammasi joyida boʻlganda toʻlay olsangiz, kredit juda katta. Kutib, jamgʻarib olish ham javob boʻla oladi.',
            ru: '**5. Смогу ли я платить, если доход упадёт?** Представьте месяц, когда работы меньше или вы заболели. Сайт Центрального банка по финансовой грамотности советует, чтобы платежи по кредитам не превышали половины месячного дохода, — а меньше ещё надёжнее. Если платёж посилен, только когда всё идёт идеально, кредит слишком большой. Подождать и накопить — тоже ответ.',
            en: '**5. Can I still pay if my income drops?** Imagine a month with less work or an illness. The Central Bank’s financial literacy website advises keeping loan payments below half of your monthly income — and lower is safer. If the payment only works when everything goes perfectly, the loan is too big. Waiting and saving up is also an answer.',
          },
        ],
        quiz: [
          {
            q: {
              uz: 'Ikki kredit taklifini qaysi raqam boʻyicha solishtirgan maʼqul?',
              ru: 'По какому числу лучше сравнивать два предложения кредита?',
              en: 'Which number is best for comparing two loan offers?',
            },
            options: [
              { uz: 'Oylik toʻlov boʻyicha', ru: 'По ежемесячному платежу', en: 'The monthly payment' },
              { uz: 'Yillik foizdagi toʻliq qiymat boʻyicha', ru: 'По полной стоимости в процентах годовых', en: 'The full cost as a yearly rate' },
              { uz: 'Oylar soni boʻyicha', ru: 'По количеству месяцев', en: 'The number of months' },
            ],
            answer: 1,
            why: {
              uz: 'Toʻliq qiymatga foiz ham, komissiya ham kiradi, shuning uchun u qaysi taklif arzonroq ekanini koʻrsatadi.',
              ru: 'Полная стоимость включает и проценты, и комиссии, поэтому показывает, что на самом деле дешевле.',
              en: 'The full cost includes interest and fees, so it shows which offer is really cheaper.',
            },
          },
          {
            q: {
              uz: '«Oyiga atigi 2%» bu taxminan…',
              ru: '«Всего 2% в месяц» — это примерно…',
              en: '“Only 2% a month” is about…',
            },
            options: [
              { uz: 'Yiliga 2%', ru: '2% в год', en: '2% a year' },
              { uz: 'Yiliga 12%', ru: '12% в год', en: '12% a year' },
              { uz: 'Yiliga 24%', ru: '24% в год', en: '24% a year' },
            ],
            answer: 2,
            why: {
              uz: '2% × 12 oy — yiliga taxminan 24%, bu hali komissiyalarsiz.',
              ru: '2% × 12 месяцев — около 24% в год, и это без комиссий.',
              en: '2% × 12 months is about 24% a year, before fees.',
            },
          },
          {
            q: {
              uz: 'Kredit toʻlovi oylik daromadingizning 60 foizini olsa, bu nimani bildiradi?',
              ru: 'Платёж по кредиту составит 60% месячного дохода. О чём это говорит?',
              en: 'The loan payment would take 60% of your monthly income. What does that tell you?',
            },
            options: [
              { uz: 'Kredit siz uchun, ehtimol, juda katta', ru: 'Кредит, скорее всего, для вас слишком большой', en: 'The loan is probably too big for you' },
              { uz: 'Hech narsa boʻlmasa, hammasi joyida', ru: 'Всё в порядке, если ничего не случится', en: 'It’s fine if nothing goes wrong' },
              { uz: 'Biroz oldinroq toʻlasangiz, hammasi joyida', ru: 'Всё в порядке, если платить чуть раньше', en: 'It’s fine if you pay a little early' },
            ],
            answer: 0,
            why: {
              uz: 'Toʻlovlar daromadning yarmidan oshsa, daromad biroz kamaysa ham muddati oʻtgan qarz paydo boʻlishi mumkin.',
              ru: 'Когда платежи больше половины дохода, любое его снижение может привести к просрочке.',
              en: 'With payments above half your income, any drop in income can lead to overdue debt.',
            },
          },
        ],
        tip: {
          uz: 'Kreditning toʻliq qiymatini yillik foizda yozma soʻrang va takliflarni shu raqam boʻyicha solishtiring.',
          ru: 'Просите полную стоимость кредита в процентах годовых письменно и сравнивайте предложения по ней.',
          en: 'Ask for the full cost as a yearly rate in writing, and compare offers by that number.',
        },
        tryIt: { action: 'debt', label: { uz: 'Qarzni yozib qoʻyish', ru: 'Записать долг', en: 'Record a debt' } },
        sources: [
          SRC.bankLaw,
          {
            title: 'Central Bank of Uzbekistan, finlit.uz — Credit: guide to banking products',
            url: 'https://finlit.uz/upload/medialibrary/623/ip0n8pexulizxlr6kzqvuebhfv3baa4u/Kredit.pdf',
            date: CHECKED,
          },
        ],
      },
    ],
  },

  // ───────────────────────────── 5. So'm, dollars and inflation ─────────────────────────────
  {
    key: 'money',
    icon: 'globe',
    title: { uz: 'Soʻm, dollar va inflyatsiya', ru: 'Сум, доллары и инфляция', en: 'So‘m, dollars and inflation' },
    intro: {
      uz: 'Narxlar, valyuta kurslari va omonatlar pulingiz qadrini qanday oʻzgartirishini bilib oling.',
      ru: 'Узнайте, как цены, курсы валют и вклады меняют ценность ваших денег.',
      en: 'See how prices, exchange rates and deposits change what your money is worth.',
    },
    badge: { uz: 'Pul qadri posboni', ru: 'Хранитель ценности', en: 'Value keeper' },
    lessons: [
      {
        key: 'money-inflation',
        minutes: 2,
        title: { uz: 'Inflyatsiya: sezilmas yoʻqotish', ru: 'Инфляция: тихая потеря', en: 'Inflation: the quiet loss' },
        cards: [
          {
            uz: '[[inflation|Inflyatsiya]] — vaqt oʻtishi bilan narxlarning oshishi, shu sababli bir xil soʻmga kamroq narsa olinadi. Pul hamyondan yoʻqolmaydi — u shunchaki jimgina qadrsizlanadi. Non, ijara va taksi asta-sekin qimmatlashadi, bir xil maosh esa har yili biroz kamroq narsaga yetadi. Shuning uchun uni sezilmas yoʻqotish deyishadi: orqaga qaraganingizdagina sezasiz.',
            ru: '[[inflation|Инфляция]] — это рост цен со временем, из-за которого на тот же сум можно купить меньше. Деньги не исчезают из кошелька — они просто тихо покупают всё меньше. Хлеб, аренда и такси понемногу дорожают, и та же зарплата каждый год покрывает чуть меньше. Поэтому её и называют тихой потерей: её замечаешь, только оглянувшись назад.',
            en: '[[inflation|Inflation]] means prices rise over time, so the same so‘m buys less. Money doesn’t vanish from your wallet — it just quietly buys fewer things. Bread, rent and taxi fares creep up, and the same salary covers a little less each year. That’s why it’s called the quiet loss: you only notice it when you look back.',
          },
          {
            uz: 'Uyda «yostiq ostida» saqlangan pul xavfsizdek tuyuladi, lekin qadrini yoʻqotadi. Masalan: yillik inflyatsiya 10% boʻlsa, uyda uch yil turgan 10 mln soʻmga bugungi taxminan 7,5 mln soʻmlik narsa olinadi. Hech kim hech narsa oʻgʻirlamadi — shunchaki narxlar oshdi. Uyda saqlangan naqd dollar ham hech narsa topib bermaydi.',
            ru: 'Деньги «под матрасом» кажутся надёжными, но теряют ценность. Пример: при инфляции 10% в год 10 млн сумов, пролежавшие дома три года, купят примерно столько же, сколько сегодня 7,5 млн. Никто ничего не украл — просто выросли цены. Наличные доллары дома тоже ничего не зарабатывают.',
            en: 'Money kept under the mattress feels safe, but it loses value. Example: with inflation of 10% a year, 10 million so‘m kept at home for three years will buy about what 7.5 million buys today. Nothing was stolen — prices simply went up. Cash dollars kept at home don’t earn anything either.',
          },
          {
            uz: 'Oʻzbekistonda Milliy statistika qoʻmitasi har oy oziq-ovqat, boshqa tovarlar va xizmatlar narxini kuzatib, inflyatsiyani oʻlchaydi. Markaziy bankning asosiy maqsadi — narxlar barqarorligi. Jamgʻarmani rejalashdan oldin eng soʻnggi raqamni ularning rasmiy saytlarida yoki ishonchli yangiliklarda tekshiring — inflyatsiya oʻzgarib turadi, eski raqamlarga tayanmang.',
            ru: 'В Узбекистане Национальный комитет по статистике каждый месяц измеряет инфляцию, отслеживая цены на продукты, другие товары и услуги. Главная цель Центрального банка — стабильные цены. Прежде чем планировать сбережения, проверьте свежую цифру на их официальных сайтах или в надёжных новостях — инфляция меняется, на старые числа не опирайтесь.',
            en: 'In Uzbekistan, the National Statistics Committee measures inflation every month by tracking the prices of food, other goods and services. The Central Bank’s main goal is stable prices. Check the latest figure on their official websites or in reputable news before you plan your savings — inflation changes, so don’t rely on old numbers.',
          },
          {
            uz: 'Inflyatsiyani jamgʻarmangiz keltirayotgan daromad bilan solishtiring. Agar [[deposit|omonat]] inflyatsiyadan koʻp foiz bersa, pulingiz haqiqatan oʻsadi; kam bersa, baribir yoʻqotasiz — faqat sekinroq. Masalan: inflyatsiya 10% boʻlganda yillik 20% li omonat taxminan 9% real oʻsish beradi. Shuning uchun [[yearly-rate|yillik foiz stavkasi]] va inflyatsiyaga doim birga qarang.',
            ru: 'Сравнивайте инфляцию с тем, что приносят сбережения. Если [[deposit|вклад]] даёт больше инфляции, деньги действительно растут; если меньше — вы всё равно теряете, только медленнее. Пример: вклад под 20% годовых при инфляции 10% даёт реальный прирост около 9%. Поэтому всегда смотрите на [[yearly-rate|годовую ставку]] и инфляцию вместе.',
            en: 'Compare inflation with what your savings earn. If a [[deposit|deposit]] pays more than inflation, your money really grows; if it pays less, you’re still losing — just more slowly. Example: a deposit at 20% a year with inflation at 10% gives a real gain of about 9%. So always look at the [[yearly-rate|yearly rate]] and inflation side by side.',
          },
        ],
        quiz: [
          {
            q: {
              uz: 'Inflyatsiya yiliga 10%. Uyda bir yil turgan 1 mln soʻm bilan nima boʻladi?',
              ru: 'Инфляция — 10% в год. Что будет с 1 млн сумов, которые год пролежали дома?',
              en: 'Inflation is 10% a year. What happens to 1 million so‘m kept at home for a year?',
            },
            options: [
              { uz: 'Unga bir yil oldingidan kamroq narsa olinadi', ru: 'На них можно купить меньше, чем год назад', en: 'It buys less than it did a year ago' },
              { uz: 'U 10% ga koʻpayadi', ru: 'Они вырастут на 10%', en: 'It grows by 10%' },
              { uz: 'Hech narsa oʻzgarmaydi', ru: 'Ничего не изменится', en: 'Nothing changes' },
            ],
            answer: 0,
            why: {
              uz: 'Summa oʻsha-oʻsha, lekin narxlar oshgan, shuning uchun kamroq narsa olinadi.',
              ru: 'Сумма та же, но цены выше, поэтому купить можно меньше.',
              en: 'The amount stays the same, but prices are higher, so it buys less.',
            },
          },
          {
            q: {
              uz: 'Omonat inflyatsiyadan kam foiz beradi. Bu nimani anglatadi?',
              ru: 'Вклад приносит меньше инфляции. Что это значит?',
              en: 'A deposit pays less than inflation. What does that mean?',
            },
            options: [
              { uz: 'Pulingiz real oʻsadi', ru: 'Деньги растут в реальном выражении', en: 'Your money grows in real terms' },
              { uz: 'Pulingiz baribir qadrsizlanadi, faqat sekinroq', ru: 'Деньги всё равно теряют ценность, только медленнее', en: 'Your money still loses value, just more slowly' },
              { uz: 'Siz uchun inflyatsiya toʻxtaydi', ru: 'Для вас инфляция останавливается', en: 'Inflation stops for you' },
            ],
            answer: 1,
            why: {
              uz: 'Narxlar foizdan tezroq oshsa, jamgʻarmangizga har yili kamroq narsa olinadi.',
              ru: 'Если цены растут быстрее процентов, на сбережения каждый год можно купить меньше.',
              en: 'If prices rise faster than your interest, your savings buy less each year.',
            },
          },
          {
            q: {
              uz: 'Inflyatsiyaning eng soʻnggi raqamini qayerdan tekshirish kerak?',
              ru: 'Где проверить свежую цифру инфляции?',
              en: 'Where should you check the latest inflation figure?',
            },
            options: [
              { uz: 'Tanishning taxminidan', ru: 'Спросить у знакомого', en: 'A friend’s guess' },
              { uz: 'Eski skrinshotdan', ru: 'На старом скриншоте', en: 'An old screenshot' },
              { uz: 'Rasmiy saytlar yoki ishonchli yangiliklardan', ru: 'На официальных сайтах или в надёжных новостях', en: 'Official websites or reputable news' },
            ],
            answer: 2,
            why: {
              uz: 'Inflyatsiya oʻzgarib turadi, shuning uchun statistika idorasi yoki Markaziy bankning yangi rasmiy maʼlumotiga tayaning.',
              ru: 'Инфляция меняется, поэтому опирайтесь на свежие официальные данные статистики или Центрального банка.',
              en: 'Inflation changes, so use the latest official data from the statistics body or the Central Bank.',
            },
          },
        ],
        tip: {
          uz: 'Jamgʻarmangizning yillik foizini inflyatsiya bilan solishtiring — faqat undan yuqori qismi haqiqiy oʻsish.',
          ru: 'Сравнивайте годовую ставку сбережений с инфляцией — настоящий рост только то, что выше неё.',
          en: 'Compare your savings’ yearly rate with inflation — only the part above inflation is real growth.',
        },
        tryIt: { action: 'calc-inflation', label: { uz: 'Inflyatsiya taʼsirini koʻrish', ru: 'Посмотреть влияние инфляции', en: 'See what inflation does' } },
        sources: [
          {
            title: 'Kun.uz — Annual inflation in Uzbekistan, National Statistics Committee data (07.04.2026)',
            url: 'https://kun.uz/en/news/2026/04/07/annual-inflation-in-uzbekistan-hits-multi-year-low-of-71-in-march',
            date: CHECKED,
          },
          {
            title: 'Central Bank of Uzbekistan — Monetary Policy Guidelines for 2026–2028',
            url: 'https://cbu.uz/upload/iblock/68c/mz65rdz0nfo8kh6mw3cozgg0cj6zej11/Monetary-Policy-Guidelines-for-2026_2028_EN.pdf',
            date: CHECKED,
          },
        ],
      },
      {
        key: 'money-exchange',
        minutes: 3,
        title: {
          uz: 'Valyuta kurslari: Markaziy bank kursi, sotib olish va sotish',
          ru: 'Курсы валют: курс ЦБ, покупка и продажа',
          en: 'Exchange rates: Central Bank vs buy and sell',
        },
        cards: [
          {
            uz: 'Oʻzbekiston Markaziy banki cbu.uz saytida rasmiy [[cbu-rate|valyuta kursini]] eʼlon qiladi. U buxgalteriya hisobi va statistika uchun ishlatiladi. Lekin Markaziy bankning oʻzi aholiga shu kursda valyuta sotmaydi ham, sotib olmaydi ham — bu saytda aniq yozilgan. Pul almashtirganda bankingizning oʻz kursi qoʻllanadi va u rasmiy kursdan farq qiladi.',
            ru: 'Центральный банк Узбекистана публикует официальный [[cbu-rate|курс валют]] на сайте cbu.uz. Он нужен для бухгалтерии и статистики. Но сам Центральный банк не покупает и не продаёт валюту людям по этому курсу — он прямо это указывает. Когда вы меняете деньги, действует собственный курс вашего банка, и он отличается от официального.',
            en: 'The Central Bank of Uzbekistan publishes an official [[cbu-rate|exchange rate]] on cbu.uz. It’s used for accounting and statistics. But the Central Bank doesn’t buy or sell currency to people at that rate — it says so itself. When you exchange money, you get your bank’s own rate, which differs from the official one.',
          },
          {
            uz: 'Har bir bankda ikkita kurs bor. Sotib olish kursi — bank sizning dollaringiz uchun qancha toʻlashi; sotish kursi — siz bankning dollari uchun qancha toʻlashingiz. Sotish kursi doim yuqoriroq. Ular orasidagi farq — [[spread|spred]]: bankning daromadi va sizning xarajatingiz. Masalan: bank dollarni 9 950 soʻmdan sotib oladi va 10 050 soʻmdan sotadi. 100 dollar olib, darhol qayta sotsangiz, 10 000 soʻm yoʻqotasiz.',
            ru: 'У каждого банка два курса. Курс покупки — сколько банк платит вам за ваши доллары; курс продажи — сколько вы платите за его доллары. Продажа всегда выше. Разница — это [[spread|спред]]: заработок банка и ваш расход. Пример: банк покупает доллар по 9 950 и продаёт по 10 050 сумов. Купите 100 долларов и сразу продайте обратно — потеряете 10 000 сумов.',
            en: 'Every bank has two rates. The buying rate is what it pays you for your dollars; the selling rate is what you pay for its dollars. Selling is always higher. The gap is the [[spread|spread]] — the bank’s earnings and your cost. Example: a bank buys at 9,950 and sells at 10,050 so‘m. Buy 100 dollars and sell them straight back, and you lose 10,000 so‘m.',
          },
          {
            uz: 'Kurslar banklarda turlicha va kun davomida oʻzgarishi mumkin. Qonunga koʻra, banklar kurs oʻzgarishini oʻsha kuniyoq eʼlon qilishi shart. Shuning uchun katta summani almashtirishdan oldin bir nechta bankni ularning rasmiy ilovalari yoki saytlarida solishtiring. Faqat rasmiy kursga emas, aslida almashtiradigan kursingizga va komissiyaga qarang.',
            ru: 'Курсы в разных банках разные и могут меняться в течение дня. По закону банки обязаны публиковать изменения своих курсов в тот же день. Поэтому перед крупным обменом сравните несколько банков в их официальных приложениях или на сайтах. Смотрите на курс, по которому поменяете на самом деле, и на комиссию, а не только на официальный курс.',
            en: 'Rates differ between banks and can change during the day. By law, banks must publish changes to their exchange rates on the day they change. So before a big exchange, compare a few banks in their official apps or on their websites. Look at the rate you’ll actually get and at any fee — not only at the official rate.',
          },
          {
            uz: 'Puldon odatda Markaziy bank kursini koʻrsatadi. «Mening kursim»ga oʻtish mumkin: soʻm hisobi va valyuta hisobi oʻrtasidagi almashtirishni yozsangiz, Puldon aslida qaysi [[exchange-rate|kursda]] almashtirganingizni eslab qoladi. Shunda jami summalar rasmiy jadvalga emas, real hayotingizga mos keladi. Kursni qoʻlda ham kiritish mumkin.',
            ru: 'По умолчанию Puldon показывает курс ЦБ. Можно переключиться на «Мой курс»: когда вы записываете обмен между сумовым и валютным счётом, Puldon запоминает [[exchange-rate|курс]], по которому вы поменяли на самом деле. Тогда итоги совпадают с вашей жизнью, а не с официальной таблицей. Курс можно ввести и вручную.',
            en: 'Puldon shows the Central Bank rate by default. You can switch to “My rate”: when you record an exchange between a so‘m account and a currency account, Puldon learns the [[exchange-rate|rate]] you really got. Then your totals match your real life, not the official table. You can also type your rate in by hand.',
          },
        ],
        quiz: [
          {
            q: {
              uz: 'Bankda pulni Markaziy bankning rasmiy kursida almashtirsa boʻladimi?',
              ru: 'Можно ли поменять деньги в банке по официальному курсу ЦБ?',
              en: 'Can you exchange money at the Central Bank’s official rate in a bank?',
            },
            options: [
              { uz: 'Ha, har doim', ru: 'Да, всегда', en: 'Yes, always' },
              { uz: 'Yoʻq — banklarning oʻz sotib olish va sotish kurslari bor', ru: 'Нет — у банков свои курсы покупки и продажи', en: 'No — banks use their own buying and selling rates' },
              { uz: 'Faqat dam olish kunlari', ru: 'Только в выходные', en: 'Only at weekends' },
            ],
            answer: 1,
            why: {
              uz: 'Rasmiy kurs hisob va statistika uchun, banklar esa oʻz kurslarini belgilaydi.',
              ru: 'Официальный курс нужен для учёта и статистики, а банки устанавливают свои курсы.',
              en: 'The official rate is for accounting and statistics; banks set their own rates.',
            },
          },
          {
            q: {
              uz: 'Bank dollarni 9 900 soʻmdan sotib oladi va 10 100 soʻmdan sotadi. Spred qancha?',
              ru: 'Банк покупает доллар по 9 900, а продаёт по 10 100 сумов. Каков спред?',
              en: 'A bank buys dollars at 9,900 and sells at 10,100 so‘m. What’s the spread?',
            },
            options: [
              { uz: '200 soʻm', ru: '200 сумов', en: '200 so‘m' },
              { uz: '100 soʻm', ru: '100 сумов', en: '100 so‘m' },
              { uz: '10 000 soʻm', ru: '10 000 сумов', en: '10,000 so‘m' },
            ],
            answer: 0,
            why: {
              uz: '10 100 − 9 900 = har bir dollarga 200 soʻm: sotib olib, darhol qayta sotsangiz, shuncha yoʻqotasiz.',
              ru: '10 100 − 9 900 = 200 сумов на каждом долларе — столько вы теряете, если купите и сразу продадите.',
              en: '10,100 − 9,900 = 200 so‘m per dollar: your cost if you buy and sell straight back.',
            },
          },
          {
            q: {
              uz: 'Puldondagi «Mening kursim» nima qiladi?',
              ru: 'Что делает «Мой курс» в Puldon?',
              en: 'What does “My rate” in Puldon do?',
            },
            options: [
              { uz: 'Barcha banklar uchun kursni belgilaydi', ru: 'Устанавливает курс для всех банков', en: 'Sets the rate for all banks' },
              { uz: 'Faqat rasmiy kursni koʻrsatadi', ru: 'Показывает только официальный курс', en: 'Shows only the official rate' },
              { uz: 'Aslida qaysi kursda almashtirganingizni eslab qoladi', ru: 'Запоминает курс, по которому вы действительно поменяли', en: 'Remembers the rate you actually got' },
            ],
            answer: 2,
            why: {
              uz: 'U oʻz almashtirishlaringizdan oʻrganadi, shuning uchun jami summalar haqiqatda toʻlaganingizga mos keladi.',
              ru: 'Он учится на ваших обменах, поэтому итоги совпадают с тем, что вы реально заплатили.',
              en: 'It learns from your own exchanges, so your totals match what you really paid.',
            },
          },
        ],
        tip: {
          uz: 'Katta summani almashtirishdan oldin bir nechta bankning rasmiy ilovasida kurslarni solishtiring.',
          ru: 'Перед крупным обменом сравните курсы покупки и продажи в официальных приложениях нескольких банков.',
          en: 'Before a big exchange, compare buying and selling rates in a few banks’ official apps.',
        },
        tryIt: { action: 'rates', label: { uz: 'Valyuta kurslarini ochish', ru: 'Открыть курсы валют', en: 'Open exchange rates' } },
        sources: [
          {
            title: 'Central Bank of Uzbekistan — Archive of exchange rates (official rates are fixed without an obligation to buy or sell)',
            url: 'https://cbu.uz/en/arkhiv-kursov-valyut/',
            date: CHECKED,
          },
          SRC.bankLaw,
        ],
      },
      {
        key: 'money-deposits',
        minutes: 3,
        title: { uz: 'Omonatlar va murakkab foiz', ru: 'Вклады и сложный процент', en: 'Deposits and compound interest' },
        cards: [
          {
            uz: '[[deposit|Omonat]] — bankka maʼlum muddatga qoʻyilgan pul, bank esa undan foydalangani uchun sizga foiz toʻlaydi. Toʻrt narsa muhim: [[principal|asosiy summa]] — qancha qoʻyganingiz; yillik foiz stavkasi; muddat — pul qancha vaqt turadi; va foiz bilan nima boʻladi: u sizga toʻlab beriladimi yoki omonatga qoʻshiladimi?',
            ru: '[[deposit|Вклад]] — это деньги, которые вы размещаете в банке на срок, а банк платит вам за них проценты. Важны четыре вещи: [[principal|основная сумма]] — сколько вы положили; годовая ставка; срок — как долго лежат деньги; и что происходит с процентами: их выплачивают вам или прибавляют к вкладу?',
            en: 'A [[deposit|deposit]] is money you place in a bank for a period, and the bank pays you interest for using it. Four things matter: the [[principal|principal]] — the amount you put in; the yearly rate; the term — how long the money stays; and what happens to the interest: is it paid out to you, or added to the deposit?',
          },
          {
            uz: 'Foiz omonatga qoʻshilsa, keyingi safar foiz kattaroq summaga hisoblanadi. Bu [[compound|murakkab foiz]] — foiz ustiga foiz. Masalan: yillik 20% bilan 10 mln soʻm, foiz yiliga bir marta qoʻshilsa, bir yildan keyin 12 mln, ikki yildan keyin 14,4 mln, uch yildan keyin esa 17,28 mln soʻm boʻladi.',
            ru: 'Когда проценты прибавляются к вкладу, в следующий раз они начисляются на большую сумму. Это и есть [[compound|сложный процент]]: проценты на проценты. Пример: 10 млн сумов под 20% годовых, если проценты добавляются раз в год, через год станут 12 млн, через два — 14,4 млн, через три — 17,28 млн.',
            en: 'When interest is added to the deposit, next time interest is counted on a bigger sum. That’s [[compound|compound interest]]: interest on interest. Example: 10 million so‘m at 20% a year, with interest added once a year, becomes 12 million after one year, 14.4 million after two and 17.28 million after three.',
          },
          {
            uz: 'Agar oʻsha foiz qoʻshilmay, toʻlab berilsa, uch yilda 6 mln soʻm foiz olasiz — jami 16 mln. Murakkab foiz yana 1,28 mln qoʻshdi. Foiz har oy qoʻshilsa, yanada biroz koʻproq — taxminan 18,1 mln boʻladi. Muddat qancha uzoq boʻlsa, farq shuncha katta. Bu yerdagi barcha raqamlar bugungi stavkalar emas, faqat misol.',
            ru: 'Если те же проценты выплачивать, а не прибавлять, за три года вы получите 6 млн сумов процентов — всего 16 млн. Сложный процент добавил ещё 1,28 млн. Если проценты прибавляются каждый месяц, выйдет ещё немного больше — около 18,1 млн. Чем дольше срок, тем больше разница. Все числа здесь — примеры, а не сегодняшние ставки.',
            en: 'If the same interest is paid out instead, after three years you’ll have received 6 million so‘m of interest — 16 million in total. Compounding added 1.28 million more. Interest added every month gives a little more still: about 18.1 million. The longer the term, the bigger the difference. All numbers here are examples, not today’s rates.',
          },
          {
            uz: 'Banklar shartlar va stavkalarni oʻz rasmiy saytlarida eʼlon qilishi shart — omonat ochishdan oldin ularni va shartnomani oʻqing. Omonatni toʻldirish yoki bir qismini yechib olish mumkinmi? Muddatidan oldin yopsangiz nima boʻladi? Koʻp muddatli omonatlarda bunda foiz ancha kam toʻlanadi yoki umuman toʻlanmaydi. Muddatni pul qachon kerak boʻlishiga qarab tanlang va stavkani inflyatsiya bilan solishtiring.',
            ru: 'Банки обязаны публиковать условия и ставки на своих официальных сайтах — прочитайте их и договор, прежде чем открывать вклад. Можно ли пополнять вклад или снимать часть? Что будет, если закрыть его досрочно? По многим срочным вкладам тогда платят гораздо меньше процентов или не платят совсем. Выбирайте срок под то, когда понадобятся деньги, и сравнивайте ставку с инфляцией.',
            en: 'Banks must publish their terms and rates on their official websites — read them and the contract before you open a deposit. Can you top it up or take part of it out? What happens if you close it early? Many term deposits then pay much less interest, or none. Choose a term that matches when you’ll need the money, and compare the rate with inflation.',
          },
        ],
        quiz: [
          {
            q: { uz: 'Murakkab foiz nima?', ru: 'Что такое сложный процент?', en: 'What is compound interest?' },
            options: [
              { uz: 'Omonatga qoʻshilgan foizga ham foiz hisoblanishi', ru: 'Проценты на проценты, когда они прибавляются к вкладу', en: 'Interest on interest, when it’s added to the deposit' },
              { uz: 'Omonat ochish uchun toʻlov', ru: 'Плата за открытие вклада', en: 'A fee for opening a deposit' },
              { uz: 'Faqat bir marta toʻlanadigan foiz', ru: 'Проценты, которые платят только один раз', en: 'Interest that is paid only once' },
            ],
            answer: 0,
            why: {
              uz: 'Qoʻshilgan foiz omonatning bir qismiga aylanadi va u ham foiz keltiradi.',
              ru: 'Прибавленные проценты становятся частью вклада и тоже приносят проценты.',
              en: 'Added interest becomes part of the deposit and earns interest too.',
            },
          },
          {
            q: {
              uz: '10 mln soʻm misol uchun yillik 10% bilan, foiz yiliga bir marta qoʻshiladi. Ikki yildan keyin qancha boʻladi?',
              ru: '10 млн сумов под условные 10% годовых, проценты прибавляются раз в год. Сколько будет через два года?',
              en: '10 million so‘m at an example 10% a year, interest added yearly. How much after two years?',
            },
            options: [
              { uz: '12 mln soʻm', ru: '12 млн сумов', en: '12 million so‘m' },
              { uz: '12,1 mln soʻm', ru: '12,1 млн сумов', en: '12.1 million so‘m' },
              { uz: '11 mln soʻm', ru: '11 млн сумов', en: '11 million so‘m' },
            ],
            answer: 1,
            why: {
              uz: 'Bir yildan keyin 11 mln, keyin unga yana 10%: 12,1 mln soʻm.',
              ru: 'Через год — 11 млн, затем ещё 10% от них: 12,1 млн сумов.',
              en: '11 million after the first year, then 10% more on that: 12.1 million so‘m.',
            },
          },
          {
            q: {
              uz: 'Muddatli omonat ochishdan oldin nimani tekshirish kerak?',
              ru: 'Что проверить перед открытием срочного вклада?',
              en: 'What should you check before opening a term deposit?',
            },
            options: [
              { uz: 'Faqat bank logotipini', ru: 'Только логотип банка', en: 'Only the bank’s logo' },
              { uz: 'Faqat reklamadagi stavkani', ru: 'Только ставку из рекламы', en: 'Only the rate in the advert' },
              { uz: 'Pulni muddatidan oldin olsangiz nima boʻlishini', ru: 'Что будет, если забрать деньги досрочно', en: 'What happens if you take the money out early' },
            ],
            answer: 2,
            why: {
              uz: 'Muddatidan oldin yopish foizni kamaytirishi mumkin, shuning uchun rejalaringizga mos muddat tanlang.',
              ru: 'Досрочное закрытие может урезать проценты, поэтому выбирайте срок под свои планы.',
              en: 'Closing early can cut your interest, so pick a term that fits your plans.',
            },
          },
        ],
        tip: {
          uz: 'Omonat muddatini pul kerak boʻladigan vaqtga moslang — shunda muddatidan oldin yopib, foizni yoʻqotmaysiz.',
          ru: 'Выбирайте срок вклада под то, когда понадобятся деньги, чтобы не терять проценты при досрочном закрытии.',
          en: 'Pick a deposit term that fits when you’ll need the money, so you don’t lose interest by closing early.',
        },
        tryIt: { action: 'calc-deposit', label: { uz: 'Omonatni hisoblash', ru: 'Рассчитать вклад', en: 'Calculate a deposit' } },
        sources: [SRC.bankLaw],
      },
      {
        key: 'money-bank-safe',
        minutes: 3,
        title: { uz: 'Bankdagi pulim xavfsizmi?', ru: 'Надёжно ли хранить деньги в банке?', en: 'Is my money safe in a bank?' },
        cards: [
          {
            uz: 'Oʻzbekistonda banklar Markaziy bank litsenziyasi asosida ishlaydi va Markaziy bank ularni nazorat qiladi. Banklar roʻyxati Markaziy bankning cbu.uz saytida bor. [[deposit|Omonat]] ochishdan oldin bank shu roʻyxatda borligiga va uning rasmiy ilovasi, sayti yoki filialidan foydalanayotganingizga ishonch hosil qiling — oʻxshatib yasalgan havola yoki Telegramdagi begona akkauntdan emas.',
            ru: 'В Узбекистане банки работают по лицензии Центрального банка, и он за ними надзирает. Список банков есть на сайте Центрального банка, cbu.uz. Прежде чем открыть [[deposit|вклад]], убедитесь, что банк есть в этом списке и что вы пользуетесь его официальным приложением, сайтом или отделением, а не похожей ссылкой или чужим аккаунтом в Telegram.',
            en: 'In Uzbekistan, banks work under a licence from the Central Bank, which supervises them. The list of banks is on the Central Bank’s website, cbu.uz. Before you open a [[deposit|deposit]], make sure the bank is on that list and that you’re using its official app, website or branch — not a look-alike link or a stranger’s Telegram account.',
          },
          {
            uz: 'Omonatlar 2025-yil 18-fevraldagi «Banklardagi omonatlarni himoya qilish kafolatlari toʻgʻrisida»gi qonun bilan himoyalangan. Agar Markaziy bank bankning litsenziyasini chaqirib olsa, Omonatlarni kafolatlash agentligi omonatchilarga kompensatsiya toʻlaydi — bu davlat [[deposit-guarantee|omonatlar kafolati]]. U jismoniy shaxslar, yakka tartibdagi tadbirkorlar va kompaniyalarning soʻm va xorijiy valyutadagi omonatlariga tegishli.',
            ru: 'Вклады защищает закон «О гарантиях защиты вкладов в банках» от 18 февраля 2025 года. Если Центральный банк отзывает у банка лицензию, Агентство по гарантированию вкладов выплачивает вкладчикам компенсацию — это государственная [[deposit-guarantee|гарантия вкладов]]. Она распространяется на вклады физических лиц, индивидуальных предпринимателей и компаний, в сумах и в иностранной валюте.',
            en: 'Deposits are protected by the law “On guarantees of protection of deposits in banks” of 18 February 2025. If the Central Bank revokes a bank’s licence, the Deposit Guarantee Agency pays depositors compensation — this is the state [[deposit-guarantee|deposit guarantee]]. It covers deposits of individuals, individual entrepreneurs and companies, in so‘m and in foreign currency.',
          },
          {
            uz: 'Kafolat har bir bankda bitta omonatchiga 200 mln soʻmgacha, jumladan hisoblangan foizlarni ham qoplaydi. Valyutadagi omonatlar litsenziya chaqirib olingan kundagi [[cbu-rate|Markaziy bank kursi]] boʻyicha soʻmda toʻlanadi. 2025-yil 19-fevralgacha qoʻyilgan omonatlar, baʼzi istisnolar bilan, summasidan qatʼi nazar toʻliq kafolatlangan. Amaldagi qoidalarni fgd.uz saytida tekshiring.',
            ru: 'Гарантия покрывает до 200 млн сумов на одного вкладчика в каждом банке, включая уже начисленные проценты. Вклады в валюте выплачиваются в сумах по [[cbu-rate|курсу ЦБ]] на день отзыва лицензии. Вклады, внесённые до 19 февраля 2025 года, гарантированы полностью, независимо от суммы, с некоторыми исключениями. Актуальные правила проверяйте на fgd.uz.',
            en: 'The guarantee covers up to 200 million so‘m per depositor in each bank, including interest already earned. Foreign-currency deposits are paid out in so‘m at the [[cbu-rate|Central Bank rate]] on the day the licence is revoked. Deposits made before 19 February 2025 remain fully guaranteed whatever the amount, with some exceptions. Check the current rules on fgd.uz.',
          },
          {
            uz: 'Limit har bir bank uchun alohida hisoblangani sababli, katta jamgʻarma bir nechta bankka boʻlinsa, yaxshiroq himoyalanadi. Baʼzi mablagʻlar umuman qoplanmaydi — masalan, davlat organlarining omonatlari — shuning uchun qonunni oʻqing yoki bankdan soʻrang. Omonat shartnomasi va kvitansiyalarni saqlang, shartlarni biling: stavka, muddat va muddatidan oldin yopilsa nima boʻlishi.',
            ru: 'Так как лимит считается по каждому банку, крупные сбережения лучше защищены, если разделить их между несколькими банками. Некоторые деньги не покрываются вовсе — например, вклады государственных органов, — поэтому читайте закон или спрашивайте в банке. Храните договор вклада и квитанции и знайте условия: ставку, срок и что будет при досрочном закрытии.',
            en: 'Because the limit counts per bank, large savings are better protected when they’re spread across several banks. Some money isn’t covered at all — for example, deposits of state bodies — so read the law or ask the bank. Keep your deposit contract and receipts, and know the terms: the rate, the term and what happens if you close early.',
          },
        ],
        quiz: [
          {
            q: {
              uz: 'Davlat omonatlar kafolati qachon amal qiladi?',
              ru: 'Когда действует государственная гарантия вкладов?',
              en: 'When does the state deposit guarantee apply?',
            },
            options: [
              { uz: 'Dollar kursi oshganda', ru: 'Когда растёт курс доллара', en: 'When the dollar rate rises' },
              { uz: 'Markaziy bank bankning litsenziyasini chaqirib olganda', ru: 'Когда Центральный банк отзывает у банка лицензию', en: 'When the Central Bank revokes the bank’s licence' },
              { uz: 'Kartangizni yoʻqotganingizda', ru: 'Когда вы теряете карту', en: 'When you lose your card' },
            ],
            answer: 1,
            why: {
              uz: '2025-yilgi qonunga koʻra, kompensatsiya bank litsenziyadan mahrum boʻlganda toʻlanadi.',
              ru: 'Компенсацию выплачивают, если банк лишился лицензии, — так устанавливает закон 2025 года.',
              en: 'Compensation is paid when a bank loses its licence, as the 2025 law sets out.',
            },
          },
          {
            q: {
              uz: 'Kafolat limiti qanday hisoblanadi?',
              ru: 'Как считается лимит гарантии?',
              en: 'How is the guarantee limit counted?',
            },
            options: [
              { uz: 'Barcha banklaringiz uchun birgalikda bir marta', ru: 'Один раз на все ваши банки вместе', en: 'Once for all your banks together' },
              { uz: 'Oila uchun bir marta', ru: 'Один раз на семью', en: 'Once per family' },
              { uz: 'Har bir bankda har bir omonatchiga', ru: 'На каждого вкладчика в каждом банке', en: 'Per depositor in each bank' },
            ],
            answer: 2,
            why: {
              uz: 'Limit har bir bankda har bir omonatchi uchun alohida amal qiladi.',
              ru: 'Лимит действует для каждого вкладчика в каждом банке отдельно.',
              en: 'The limit applies to each depositor in each bank separately.',
            },
          },
          {
            q: {
              uz: 'Bank haqiqiy va litsenziyaga ega ekanini qayerdan tekshirish mumkin?',
              ru: 'Где проверить, что банк настоящий и с лицензией?',
              en: 'Where can you check that a bank is real and licensed?',
            },
            options: [
              { uz: 'Markaziy bankning cbu.uz saytida', ru: 'На сайте Центрального банка, cbu.uz', en: 'On the Central Bank’s website, cbu.uz' },
              { uz: 'Bank logotipi qoʻyilgan Telegram kanalida', ru: 'В Telegram-канале с логотипом банка', en: 'In a Telegram channel with the bank’s logo' },
              { uz: 'Oʻzini bank xodimi deb tanishtirgan qoʻngʻiroqchidan', ru: 'У звонящего, который называет себя сотрудником банка', en: 'From a caller who says he’s from the bank' },
            ],
            answer: 0,
            why: {
              uz: 'Faqat rasmiy manbalar ishonchli: logotip va qoʻngʻiroqni soxtalashtirish oson.',
              ru: 'Надёжны только официальные источники: логотип и звонок легко подделать.',
              en: 'Only official sources are reliable: logos and calls can be faked.',
            },
          },
        ],
        tip: {
          uz: 'Omonat shartnomasini saqlang va kafolatning amaldagi qoidalarini fgd.uz saytida tekshiring.',
          ru: 'Храните договор вклада и проверяйте актуальные правила гарантии на fgd.uz.',
          en: 'Keep your deposit contract and check fgd.uz for the current guarantee rules.',
        },
        tryIt: { action: 'goal', label: { uz: 'Jamgʻarma maqsadini yaratish', ru: 'Создать цель накоплений', en: 'Create a savings goal' } },
        sources: [
          SRC.depositLaw,
          {
            title: 'Central Bank of Uzbekistan — The law “On guarantees of protection of deposits in banks” is adopted (19.02.2025)',
            url: 'https://cbu.uz/ru/press_center/news/2173374/',
            date: CHECKED,
          },
          { title: 'Deposit Guarantee Agency of Uzbekistan', url: 'https://fgd.uz/en', date: CHECKED },
          { title: 'Central Bank of Uzbekistan — Commercial banks', url: 'https://cbu.uz/en/credit-organizations/banks/', date: CHECKED },
        ],
      },
    ],
  },

  // ───────────────────────────── 6. Safe with cards ─────────────────────────────
  {
    key: 'cards',
    icon: 'shield',
    title: { uz: 'Karta bilan xavfsiz', ru: 'Безопасно с картами', en: 'Safe with cards' },
    intro: {
      uz: 'Firibgarlarni kartangiz va pulingizdan uzoq tutadigan oddiy odatlar.',
      ru: 'Простые привычки, которые не подпустят мошенников к вашей карте и деньгам.',
      en: 'Simple habits that keep fraudsters away from your card and your money.',
    },
    badge: { uz: 'Hushyor karta egasi', ru: 'Бдительный держатель карты', en: 'Alert cardholder' },
    lessons: [
      {
        key: 'cards-otp',
        minutes: 2,
        title: { uz: 'SMS-kodni hech kimga aytmang', ru: 'Никому не сообщайте SMS-код', en: 'Never share an SMS code' },
        cards: [
          {
            uz: 'Bank yuboradigan [[otp|SMS-kod]] — pulingizning kaliti. U bilan kimdir kartangizni oʻz ilovasiga ulashi, toʻlov yoki oʻtkazmani tasdiqlashi, hatto sizning nomingizga onlayn kredit rasmiylashtirishi mumkin. Kod faqat siz uchun va faqat oʻzingiz boshlagan amal uchun moʻljallangan. Shuning uchun uni hech kimga aytmang.',
            ru: '[[otp|SMS-код]] от банка — это ключ к вашим деньгам. С ним можно привязать вашу карту к чужому приложению, подтвердить платёж или перевод и даже оформить онлайн-кредит на ваше имя. Код предназначен только вам и только для действия, которое вы начали сами. Поэтому никому его не сообщайте.',
            en: 'The [[otp|SMS code]] your bank sends is a key to your money. With it, someone can link your card to their own app, confirm a payment or a transfer, or even apply for an online loan in your name. The code is meant only for you, and only for an action you started yourself. That’s why you never tell it to anyone.',
          },
          {
            uz: 'Haqiqiy bank xodimi sizdan hech qachon kodni soʻramaydi. Markaziy bank ogohlantiradi: bir martalik SMS-kodni hech kimga aytmang. U jismoniy shaxslarga kredit bermasligini va moliyaviy xizmat koʻrsatmasligini ham eslatadi — demak, kartangiz haqida yozgan «Markaziy bank xodimi» firibgardir. Ichki ishlar vazirligi vakili aytganidek, SMS-kodni faqat firibgarlar soʻraydi.',
            ru: 'Настоящий сотрудник банка никогда не попросит у вас код. Центральный банк предупреждает: никому не сообщайте одноразовый SMS-код. Он также напоминает, что не выдаёт кредиты и не оказывает финансовые услуги физическим лицам, — значит, «сотрудник ЦБ», который пишет вам о вашей карте, мошенник. Как сказал представитель МВД, SMS-коды спрашивают только мошенники.',
            en: 'No real bank employee will ask you for the code. The Central Bank warns: never tell anyone a one-time SMS code. It also reminds people that it doesn’t give loans or financial services to individuals — so a “Central Bank employee” who contacts you about your card is a fraudster. As the Interior Ministry’s spokesman put it: only fraudsters ask for SMS codes.',
          },
          {
            uz: 'Firibgarlar bosim oʻtkazishni yaxshi biladi. Ular kartangizga hujum boʻlayotganini, nomingizga kredit olinayotganini yoki huquq-tartibot organlariga yordamingiz kerakligini aytadi — va kod «hozirning oʻzida» kerak. Shoshiltirish — xavf belgisi. Goʻshakni qoʻying va bankka oʻzingiz karta orqasidagi raqam yoki rasmiy ilovadagi raqam orqali qoʻngʻiroq qiling.',
            ru: 'Мошенники умеют давить. Они говорят, что вашу карту взламывают, на вас оформляют кредит или полиции нужна ваша помощь, — и код нужен «прямо сейчас». Спешка — главный сигнал опасности. Положите трубку и сами позвоните в банк по номеру на обратной стороне карты или из его официального приложения.',
            en: 'Fraudsters are good at pressure. They say your card is being hacked, a loan is being taken in your name, or the police need your help — and they need the code “right now”. Hurry is the warning sign. Hang up and call your bank yourself on the number on the back of your card or in its official app.',
          },
          {
            uz: 'Har bir SMSni oxirigacha oʻqing: unda kod nima uchunligi yozilgan — toʻlov, kartani ulash yoki kirish. Agar bu amalni siz boshlamagan boʻlsangiz, kodni kiritmang, hech kimga aytmang va bankka xabar bering. Agar aytib qoʻygan boʻlsangiz, darhol ilovada [[card-block|kartani bloklang]]. Puldonda esa Face ID yoki barmoq izi bilan qulflashni yoqing.',
            ru: 'Читайте каждое SMS до конца: в нём сказано, для чего код, — платёж, привязка карты, вход. Если вы этого не начинали, не вводите и не сообщайте код и сообщите в банк. Если уже сообщили — сразу [[card-block|заблокируйте карту]] в приложении. А в Puldon включите блокировку по Face ID или отпечатку пальца.',
            en: 'Read every SMS to the end: it says what the code is for — a payment, linking a card, logging in. If you didn’t start that action, don’t enter or share the code, and tell your bank. If you already shared it, [[card-block|block your card]] in the app at once. And in Puldon, turn on the app lock with Face ID or a fingerprint.',
          },
        ],
        quiz: [
          {
            q: {
              uz: 'Bankingizning «xavfsizlik xizmati»dan qoʻngʻiroq qilib, kartani himoya qilish uchun SMS-kodni soʻrashyapti. Nima qilasiz?',
              ru: 'Звонит «служба безопасности» вашего банка и просит SMS-код, чтобы защитить карту. Что делать?',
              en: 'A caller from your bank’s “security service” asks for the SMS code to protect your card. What do you do?',
            },
            options: [
              { uz: 'Kodni tezda aytib beraman', ru: 'Быстро продиктовать код', en: 'Read him the code quickly' },
              { uz: 'Goʻshakni qoʻyib, bankka rasmiy raqam orqali oʻzim qoʻngʻiroq qilaman', ru: 'Положить трубку и самим позвонить в банк по официальному номеру', en: 'Hang up and call the bank yourself on the official number' },
              { uz: 'Kodni Telegramda yuboraman', ru: 'Отправить код в Telegram', en: 'Send the code by Telegram instead' },
            ],
            answer: 1,
            why: {
              uz: 'Haqiqiy bank xodimlari SMS-kodni hech qachon soʻramaydi — buni faqat firibgarlar qiladi.',
              ru: 'Настоящие сотрудники банка никогда не просят SMS-код — это делают только мошенники.',
              en: 'Real bank staff never ask for SMS codes — only fraudsters do.',
            },
          },
          {
            q: {
              uz: '«Markaziy bank xodimi» nomingizga olingan kreditni bekor qilishni taklif qilyapti. Bu nima?',
              ru: '«Сотрудник ЦБ» предлагает отменить кредит, оформленный на ваше имя. Что это?',
              en: 'A “Central Bank employee” offers to cancel a loan taken in your name. What is it?',
            },
            options: [
              { uz: 'Firibgarlik: Markaziy bank jismoniy shaxslarga xizmat koʻrsatmaydi', ru: 'Мошенничество: ЦБ не обслуживает физических лиц', en: 'Fraud: the Central Bank doesn’t serve individuals' },
              { uz: 'Markaziy bankning oddiy xizmati', ru: 'Обычная услуга Центрального банка', en: 'A normal Central Bank service' },
              { uz: 'Huquq-tartibot organlarining rejali tekshiruvi', ru: 'Плановая проверка полиции', en: 'A routine police check' },
            ],
            answer: 0,
            why: {
              uz: 'Markaziy bank jismoniy shaxslarga kredit bermaydi va xizmat koʻrsatmaydi, shuning uchun bunday takliflar yolgʻon.',
              ru: 'Центральный банк не выдаёт кредиты и не оказывает услуги физическим лицам, поэтому такие предложения — обман.',
              en: 'The Central Bank doesn’t give loans or services to individuals, so such offers are fake.',
            },
          },
          {
            q: {
              uz: 'Siz soʻramagan SMS-kod keldi. Bu nimani anglatadi?',
              ru: 'Вам пришёл SMS-код, который вы не запрашивали. Что это значит?',
              en: 'You get an SMS code you didn’t ask for. What does it mean?',
            },
            options: [
              { uz: 'Bankdan sovgʻa', ru: 'Подарок от банка', en: 'A gift from the bank' },
              { uz: 'Hech narsa — eʼtibor bermang', ru: 'Ничего — просто не обращайте внимания', en: 'Nothing — just ignore it' },
              { uz: 'Kimdir maʼlumotlaringizdan foydalanayotgan boʻlishi mumkin — kodni aytmang, bankka xabar bering', ru: 'Кто-то, возможно, использует ваши данные — не сообщайте код и предупредите банк', en: 'Someone may be using your details — don’t share it, tell your bank' },
            ],
            answer: 2,
            why: {
              uz: 'Kutilmagan kod kimdir kartangiz yoki hisobingiz bilan amal boshlaganini bildiradi.',
              ru: 'Неожиданный код значит, что кто-то начал действие с вашей картой или счётом.',
              en: 'An unexpected code means someone started an action with your card or account.',
            },
          },
        ],
        tip: {
          uz: 'SMS-kod faqat siz uchun: uni kim soʻramasin, u firibgar.',
          ru: 'SMS-код — только для вас: кто бы его ни просил, это мошенник.',
          en: 'An SMS code is only for you: anyone who asks for it is a fraudster, whoever they say they are.',
        },
        tryIt: { action: 'settings', label: { uz: 'Ilova qulfini yoqish', ru: 'Включить блокировку', en: 'Turn on the app lock' } },
        sources: [
          SRC.cbuSms,
          SRC.kunFakeCbu,
          {
            title: 'Spot.uz — Interior Ministry spokesman: only fraudsters ask for SMS codes (08.02.2022)',
            url: 'https://www.spot.uz/oz/2022/02/08/card-fraud/',
            date: CHECKED,
          },
        ],
      },
      {
        key: 'cards-fake',
        minutes: 3,
        title: { uz: 'Soxta kanallar, soxta qoʻngʻiroqlar', ru: 'Фейковые каналы, фейковые звонки', en: 'Fake channels, fake calls' },
        cards: [
          {
            uz: 'Firibgarlar rasmiy nom va logotiplarni koʻchirib oladi. Ular bankka, hatto Markaziy bankka oʻxshash Telegram kanallari, chatlar va botlar yaratib, uning ramzlari va rahbarlar suratlaridan foydalanadi. Markaziy bank bunday akkauntlarga hech qanday aloqasi yoʻqligini koʻp marta ogohlantirgan. Tanish logotip hech narsani isbotlamaydi: rasmni har kim koʻchira oladi.',
            ru: 'Мошенники копируют официальные названия и логотипы. Они создают Telegram-каналы, чаты и боты, похожие на банковские или даже на аккаунты Центрального банка, с его символикой и фотографиями руководителей. Центральный банк не раз предупреждал, что не имеет к таким аккаунтам никакого отношения. Знакомый логотип ничего не доказывает: картинку может скопировать кто угодно.',
            en: 'Fraudsters copy official names and logos. They create Telegram channels, chats and bots that look like a bank’s — or even the Central Bank’s — using its symbols and photos of officials. The Central Bank has warned many times that such accounts have nothing to do with it. A familiar logo proves nothing: anyone can copy a picture.',
          },
          {
            uz: 'Keng tarqalgan sxema: avval qoʻngʻiroq, keyin messenjer. Kimdir oʻzini mobil operator yoki bank xodimi deb tanishtirib qoʻngʻiroq qiladi. Koʻp oʻtmay Telegramda «Markaziy bank» profili begonalar bank ilovangizga kirib olgani yoki nomingizga kredit olinayotgani haqida yozadi. Rasmiy koʻrinishdagi hujjatlar yuborib, «hamkorlik» qilmasangiz, jinoiy javobgarlik bilan qoʻrqitadi.',
            ru: 'Частая схема: сначала звонок, потом мессенджер. Звонит якобы сотрудник мобильного оператора или банка. Вскоре в Telegram пишет профиль «Центрального банка»: посторонние получили доступ к вашему банковскому приложению или на вас оформляют кредит. Присылают документы, похожие на официальные, и угрожают уголовной ответственностью, если вы не будете «сотрудничать».',
            en: 'A common pattern: first a call, then a messenger. Someone phones pretending to be from your mobile operator or bank. Soon a “Central Bank” profile on Telegram writes that strangers got into your bank app or that a loan is being taken in your name. They send official-looking documents and threaten criminal charges if you don’t “cooperate”.',
          },
          {
            uz: 'Keyin iltimoslar boshlanadi: «kreditni bekor qilish», pulni «xavfsiz hisob»ga oʻtkazish, ilova oʻrnatish (koʻpincha APK fayl), [[otp|SMS-kodni]] aytib berish yoki hatto «jinoyatchilarni tutish uchun» yangi kredit olish. Bularning hammasi — firibgarlik. Javob bermang, bunday akkauntlardan kelgan [[fake-link|havolalar]] va fayllarni ochmang, ularni bloklang.',
            ru: 'Дальше идут просьбы: «отменить кредит», перевести деньги на «безопасный счёт», установить приложение (часто APK-файл), продиктовать [[otp|SMS-код]] или даже взять новый кредит, «чтобы поймать преступников». Всё это — мошенничество. Не отвечайте, не открывайте [[fake-link|ссылки]] и файлы от таких аккаунтов и блокируйте их.',
            en: 'Then come the requests: “cancel the loan”, move money to a “safe account”, install an app (often an APK file), read out an [[otp|SMS code]], or even take a new loan “to catch the criminals”. Every one of these is fraud. Don’t reply, don’t open [[fake-link|links]] or files from such accounts, and block them.',
          },
          {
            uz: 'Faqat oʻzingiz topgan kanallar orqali tekshiring: bankning rasmiy ilovasi, karta orqasidagi raqam yoki oʻzingiz terib kirgan sayt manzili. Xabardagi raqamga hech qachon qayta qoʻngʻiroq qilmang. Skrinshotlarni saqlang va akkaunt haqida bankka hamda huquq-tartibot organlariga xabar bering. Maʼlumotlaringiz begonalarga tushgan boʻlishi mumkin boʻlsa, my.gov.uz orqali nomingizga kredit berilishini bepul taqiqlab qoʻying.',
            ru: 'Проверяйте только через каналы, которые нашли сами: официальное приложение банка, номер на обратной стороне карты или адрес сайта, который вы сами набрали. Не перезванивайте по номеру из сообщения. Сохраните скриншоты и сообщите об аккаунте в банк и в органы внутренних дел. Если ваши данные могли попасть к чужим, бесплатно запретите выдачу кредитов на своё имя через my.gov.uz.',
            en: 'Check only through channels you find yourself: your bank’s official app, the number on the back of your card, or a website address you type in yourself. Never call back a number from the message. Keep screenshots and report the account to your bank and the police. If someone may have your data, set a free ban on loans in your name via my.gov.uz.',
          },
        ],
        quiz: [
          {
            q: {
              uz: 'Markaziy bank logotipi qoʻyilgan Telegram profili nomingizga kredit olinayotganini yozdi. Nima qilasiz?',
              ru: 'Профиль с логотипом Центрального банка пишет в Telegram, что на вас оформляют кредит. Что делать?',
              en: 'A Telegram profile with the Central Bank’s logo writes that a loan is being taken in your name. What do you do?',
            },
            options: [
              { uz: 'Kreditni bekor qilish uchun uning koʻrsatmalariga amal qilaman', ru: 'Выполнить его инструкции, чтобы отменить кредит', en: 'Follow its steps to cancel the loan' },
              { uz: 'Javob bermay, bloklayman va bankdan oʻzim tekshiraman', ru: 'Не отвечать, заблокировать и самим проверить в банке', en: 'Don’t reply, block it and check with your bank yourself' },
              { uz: 'Tekshirish uchun karta maʼlumotlarini yuboraman', ru: 'Отправить данные карты для проверки', en: 'Send your card details so they can check' },
            ],
            answer: 1,
            why: {
              uz: 'Markaziy bankning bunday akkauntlarga aloqasi yoʻq; faqat bankingizning rasmiy kanallari orqali tekshiring.',
              ru: 'Центральный банк не связан с такими аккаунтами; проверяйте только через официальные каналы своего банка.',
              en: 'The Central Bank has no link to such accounts; check only through your bank’s official channels.',
            },
          },
          {
            q: {
              uz: '«Kartangiz bloklandi» degan xabarni qanday xavfsiz tekshirish mumkin?',
              ru: 'Как безопасно проверить сообщение «ваша карта заблокирована»?',
              en: 'What’s the safe way to check a “your card is blocked” message?',
            },
            options: [
              { uz: 'Karta orqasidagi raqamga qoʻngʻiroq qilish yoki bankning rasmiy ilovasini ochish', ru: 'Позвонить по номеру на обороте карты или открыть официальное приложение банка', en: 'Call the number on the back of your card or open the bank’s official app' },
              { uz: 'Xabardagi raqamga qayta qoʻngʻiroq qilish', ru: 'Перезвонить по номеру из сообщения', en: 'Call back the number from the message' },
              { uz: 'Xabardagi havolani bosish', ru: 'Перейти по ссылке из сообщения', en: 'Tap the link in the message' },
            ],
            answer: 0,
            why: {
              uz: 'Oʻzingiz topgan aloqa vositalaridan foydalaning — xabardagi raqam va havolalar firibgarlarga olib borishi mumkin.',
              ru: 'Пользуйтесь контактами, которые нашли сами: номера и ссылки из сообщения могут вести к мошенникам.',
              en: 'Use contacts you found yourself — numbers and links in the message may lead to fraudsters.',
            },
          },
          {
            q: {
              uz: 'Chatdagi «bank xodimi» hisobingizni himoya qilish uchun ilova oʻrnatishni soʻrayapti. Bu…',
              ru: '«Сотрудник банка» в чате просит установить приложение для защиты счёта. Это…',
              en: 'A “bank employee” in a chat asks you to install an app to protect your account. This is…',
            },
            options: [
              { uz: 'Bankning oddiy tartibi', ru: 'Обычная процедура банка', en: 'A normal bank procedure' },
              { uz: 'Ilovada bank logotipi boʻlsa, xavfsiz', ru: 'Безопасно, если у приложения логотип банка', en: 'Safe if the app has the bank’s logo' },
              { uz: 'Firibgarlik: chat yoki qoʻngʻiroq orqali yuborilgan ilovani oʻrnatmang', ru: 'Мошенничество: не устанавливайте приложения из чата или по звонку', en: 'Fraud: never install apps sent in a chat or call' },
            ],
            answer: 2,
            why: {
              uz: 'Zararli ilova firibgarlarga telefoningiz va pulingizni boshqarish imkonini berishi mumkin.',
              ru: 'Вредоносное приложение может дать мошенникам доступ к вашему телефону и деньгам.',
              en: 'Malicious apps can give fraudsters control over your phone and your money.',
            },
          },
        ],
        tip: {
          uz: 'Har qanday «shoshilinch» qoʻngʻiroq yoki xabarni bankning rasmiy ilovasi yoki karta orqasidagi raqam orqali tekshiring.',
          ru: 'Любой «срочный» звонок или сообщение проверяйте через официальное приложение банка или номер на карте, а не по их ссылке.',
          en: 'Check any “urgent” call or message through your bank’s official app or the number on your card — never via their link.',
        },
        sources: [
          SRC.kunFakeCbu,
          SRC.cbuFakeProfiles,
          {
            title: 'Spot.uz — Central Bank warns of a new fraud scheme in the regulator’s name (17.06.2025)',
            url: 'https://www.spot.uz/ru/2025/06/17/fakes-cbu/',
            date: CHECKED,
          },
          {
            title: 'Spot.uz — Telegram fraud scheme posing as anti-corruption investigations (10.07.2026)',
            url: 'https://www.spot.uz/ru/2026/07/10/anticorruption-fake/',
            date: CHECKED,
          },
          SRC.selfBan,
        ],
      },
      {
        key: 'cards-too-good',
        minutes: 2,
        title: { uz: 'Haddan tashqari yaxshi taklif', ru: 'Слишком хорошо, чтобы быть правдой', en: 'Too good to be true' },
        cards: [
          {
            uz: 'Taklif haddan tashqari yaxshi koʻrinsa, odatda u yolgʻon boʻladi. «Siz sovrin yutdingiz — faqat yetkazib berish uchun toʻlang». «Pulingizni bir haftada ikki baravar qilamiz, kafolat bilan». «Hammaga kredit, tekshiruvsiz». Bunday xabarlar ikki narsadan birini xohlaydi: karta maʼlumotlari va [[otp|SMS-kod]] yoki oldindan toʻlov. Haqiqiy sovrin ularning birortasini ham talab qilmaydi.',
            ru: 'Если предложение кажется слишком хорошим, чтобы быть правдой, скорее всего, так и есть. «Вы выиграли приз — оплатите только доставку». «Удвоим ваши деньги за неделю, гарантированно». «Кредит всем, без проверок». Такие сообщения хотят одного из двух: данные карты и [[otp|SMS-код]] или предоплату. Настоящие призы не требуют ни того, ни другого.',
            en: 'If an offer sounds too good to be true, it usually is. “You’ve won a prize — just pay for delivery.” “Double your money in a week, guaranteed.” “A loan for anyone, no checks.” Such messages want one of two things: your card details and [[otp|SMS code]], or a payment up front. Real prizes don’t ask for either.',
          },
          {
            uz: '«Kafolatlangan yuqori daromad» — moliyaviy piramidaning klassik belgisi. Dastlabki ishtirokchilarga haqiqatan ham pul toʻlanishi mumkin — yangi ishtirokchilarning pulidan — toki sxema qulab, koʻpchilik hamma narsasidan ayrilguncha. Markaziy bank kam mehnat evaziga katta daromad vaʼda qiladigan takliflardan ehtiyot boʻlishni maslahat beradi. Hech bir halol sarmoya katta foydani kafolatlay olmaydi.',
            ru: '«Гарантированный высокий доход» — классический признак финансовой пирамиды. Первым участникам могут и правда платить — деньгами новых участников, — пока схема не рухнет и большинство не потеряет всё. Центральный банк советует осторожно относиться к предложениям большого дохода за малые усилия. Ни одно честное вложение не гарантирует высокую прибыль.',
            en: '“Guaranteed high returns” are a classic sign of a financial pyramid. The first members may really get paid — with money from newer members — until the scheme collapses and most people lose everything. The Central Bank advises caution with offers that promise big income for little effort. No honest investment can guarantee large profits.',
          },
          {
            uz: 'Telegram kanallaridagi onlayn qarz reklamalari koʻpincha soxta botga va karta maʼlumotlari, kodlar yoki «sugʻurta uchun», «kartani tekshirish uchun» oldindan toʻlov soʻraydigan «menejer»ga olib boradi. Markaziy bank eslatadi: rasmiy qarzni faqat litsenziyaga ega banklar va mikromoliya tashkilotlari beradi. [[loan|Kredit]] olishdan oldin pul toʻlashni talab qilish — xavf belgisi.',
            ru: 'Реклама онлайн-займов в Telegram-каналах часто ведёт к фейковому боту и «менеджеру», который просит данные карты, коды или предоплату «за страховку» или «для проверки карты». Центральный банк напоминает: официальные займы выдают только лицензированные банки и микрофинансовые организации. Требование заплатить до получения [[loan|кредита]] — тревожный знак.',
            en: 'Online loan ads in Telegram channels often lead to a fake bot and a “manager” who asks for your card details, codes, or a prepayment “for insurance” or “to check your card”. The Central Bank reminds people that official loans come only from licensed banks and microfinance organisations. A demand to pay before you get a [[loan|loan]] is a warning sign.',
          },
          {
            uz: 'Soxta doʻkonlar va [[fake-link|soxta havolalar]] deyarli haqiqiysiga oʻxshaydi: mashhur brend, katta chegirma, bankning toʻlov sahifasidan koʻchirilgan sahifa. Karta maʼlumotlarini kiritishdan oldin sayt manzilini harfma-harf tekshiring. Yaxshisi, bankning rasmiy ilovasi ichida toʻlang — internetdagi xaridlar uchun esa qoldigʻi kam boʻlgan alohida karta tuting.',
            ru: 'Фейковые магазины и [[fake-link|фишинговые ссылки]] выглядят почти как настоящие: известный бренд, огромная скидка, страница, скопированная с платёжной формы банка. Прежде чем вводить данные карты, проверьте адрес сайта буква за буквой. А лучше платите внутри официального приложения банка — и держите для покупок в интернете отдельную карту с небольшим остатком.',
            en: 'Fake shops and [[fake-link|fake links]] look almost like the real thing: a famous brand, a huge discount, a page that copies a bank’s payment form. Before entering card details, check the website address letter by letter. Better still, pay inside your bank’s official app — and keep a separate card with a small balance for online shopping.',
          },
        ],
        quiz: [
          {
            q: {
              uz: 'Telefon yutib olganingiz va yetkazib berish uchun 50 ming soʻm toʻlashingiz kerakligi yozilgan. Bu, ehtimol, nima?',
              ru: 'Пишут, что вы выиграли телефон и нужно оплатить доставку — 50 тыс. сумов. Что это, скорее всего?',
              en: 'A message says you won a phone and must pay 50,000 so‘m for delivery. What is it most likely?',
            },
            options: [
              { uz: 'Omadli yutuq', ru: 'Удачный выигрыш', en: 'A lucky win' },
              { uz: 'Bankingizdan bonus', ru: 'Бонус от вашего банка', en: 'A bonus from your bank' },
              { uz: 'Oldindan toʻlov soʻrayotgan firibgarlik', ru: 'Мошенничество с предоплатой', en: 'A scam asking for a prepayment' },
            ],
            answer: 2,
            why: {
              uz: 'Haqiqiy sovrin uchun oldindan toʻlash yoki karta maʼlumotlarini berish talab qilinmaydi.',
              ru: 'Настоящие призы не требуют платить заранее или сообщать данные карты.',
              en: 'Real prizes don’t require you to pay first or share card details.',
            },
          },
          {
            q: {
              uz: 'Sarmoya «oyiga kafolatlangan 30%» vaʼda qilyapti. Bu nimadan dalolat beradi?',
              ru: 'Вложение обещает «гарантированные 30% в месяц». О чём это говорит?',
              en: 'An investment promises “guaranteed 30% a month”. What does that suggest?',
            },
            options: [
              { uz: 'Ishonchli omonatdan', ru: 'О надёжном вкладе', en: 'A safe deposit' },
              { uz: 'Moliyaviy piramidadan', ru: 'О финансовой пирамиде', en: 'A financial pyramid' },
              { uz: 'Davlat dasturidan', ru: 'О государственной программе', en: 'A government programme' },
            ],
            answer: 1,
            why: {
              uz: 'Hech bir halol sarmoya bunday daromadni kafolatlamaydi; piramidalar dastlabki ishtirokchilarga yangilarning pulidan toʻlaydi.',
              ru: 'Ни одно честное вложение не гарантирует такой доход; пирамиды платят первым участникам деньгами новых.',
              en: 'No honest investment can guarantee such returns; pyramids pay early members with newcomers’ money.',
            },
          },
          {
            q: {
              uz: 'Internetda qanday toʻlash eng xavfsiz?',
              ru: 'Как безопаснее всего платить в интернете?',
              en: 'What’s the safest way to pay online?',
            },
            options: [
              { uz: 'Sotuvchini tekshirib, bankning rasmiy ilovasi ichida', ru: 'В официальном приложении банка, проверив продавца', en: 'Inside your bank’s official app, after checking the seller' },
              { uz: 'Chatda yuborilgan istalgan havola orqali', ru: 'По любой ссылке из чата', en: 'Through any link sent in a chat' },
              { uz: 'Sotuvchiga karta suratini yuborib', ru: 'Отправив продавцу фото карты', en: 'By sending a photo of your card to the seller' },
            ],
            answer: 0,
            why: {
              uz: 'Bank ilovasida toʻlash sizni soxta toʻlov sahifalaridan asraydi.',
              ru: 'Оплата в приложении банка уберегает от поддельных платёжных страниц.',
              en: 'Paying in your bank’s app keeps you away from fake payment pages.',
            },
          },
        ],
        tip: {
          uz: 'Pul «olish» uchun avval toʻlash yoki kod aytish kerak boʻlsa — bu firibgarlik.',
          ru: 'Если, чтобы «получить» деньги, нужно сначала заплатить или назвать код, — это мошенничество.',
          en: 'If you must pay first or share a code to “receive” money, it’s a scam.',
        },
        sources: [
          {
            title: 'Kun.uz — Central Bank warns about bank card fraud (02.11.2021)',
            url: 'https://kun.uz/news/2021/11/02/mb-bank-kartalari-bilan-bogliq-firibgarliklar-haqida-ogohlantirdi',
            date: CHECKED,
          },
          SRC.kunFakeLoans,
          {
            title: 'Kun.uz — New financial scam promises to multiply investments tenfold in an hour (23.07.2024)',
            url: 'https://kun.uz/en/news/2024/07/23/new-financial-scam-in-uzbekistan-uzbekiston-investuz-promises-to-multiply-investments-by-10-times-in-one-hour',
            date: CHECKED,
          },
          SRC.cbuSms,
        ],
      },
      {
        key: 'cards-first-hour',
        minutes: 3,
        title: { uz: 'Agar shunday boʻlsa: birinchi soat', ru: 'Если это случилось: первый час', en: 'If it happened: the first hour' },
        cards: [
          {
            uz: 'Agar [[otp|SMS-kodni]] aytib qoʻygan, karta maʼlumotlarini [[fake-link|soxta saytga]] kiritgan boʻlsangiz yoki oʻzingiz qilmagan toʻlovni koʻrsangiz — darhol harakat qiling. Avval bank ilovasida [[card-block|kartani bloklang]]. Iloji boʻlmasa, karta orqasidagi yoki bank saytidagi rasmiy raqamga qoʻngʻiroq qiling. Har daqiqa muhim: qancha tez bloklasangiz, shuncha koʻp pulni saqlab qolishingiz mumkin.',
            ru: 'Если вы сообщили [[otp|SMS-код]], ввели данные карты на [[fake-link|фальшивом сайте]] или видите платёж, которого не делали, — действуйте сразу. Сначала [[card-block|заблокируйте карту]] в приложении банка. Если не получается, позвоните в банк по официальному номеру с обратной стороны карты или с его сайта. Минуты важны: чем раньше блокировка, тем больше можно спасти.',
            en: 'If you shared an [[otp|SMS code]], entered card details on a [[fake-link|fake site]] or see a payment you didn’t make — act at once. First, [[card-block|block your card]] in your bank’s app. If you can’t, call the bank on the official number on the back of your card or on its website. Minutes matter: the sooner you block, the more you may save.',
          },
          {
            uz: 'Keyin firibgar bilan har qanday aloqani toʻxtating va uning koʻrsatmalarini boshqa bajarmang. Bank ilovasi parolini va PIN-kodni almashtiring, telefoningizda notanish ilovalar bor-yoʻqligini tekshirib, ularni oʻchiring. Firibgarlarda pasport maʼlumotlaringiz boʻlishi mumkin boʻlsa, my.gov.uz, davlat xizmatlari markazi yoki kredit byurosi orqali nomingizga kredit berilishini bepul taqiqlab qoʻying.',
            ru: 'Затем прекратите любое общение с мошенником и больше не выполняйте его указаний. Смените пароль банковского приложения и PIN-код, проверьте телефон на незнакомые приложения и удалите их. Если у мошенников могут быть ваши паспортные данные, установите бесплатный запрет на выдачу кредитов на своё имя через my.gov.uz, центр госуслуг или кредитное бюро.',
            en: 'Next, stop all contact with the fraudster and don’t follow any more instructions. Change your bank app password and PIN, and check your phone for unfamiliar apps — remove them. If fraudsters may have your passport data, set the free ban on loans in your name via my.gov.uz, a public services centre or a credit bureau.',
          },
          {
            uz: 'Hammasini saqlang: yozishmalar skrinshotlari, telefon raqamlari, havolalar, bankdan kelgan SMSlar, kvitansiyalar. Keyin bankka — ilovada yoki qogʻozda — nima boʻlganini yozing va toʻlovni toʻxtatish yoki unga eʼtiroz bildirishni soʻrang. Qonunga koʻra, bank mijoz murojaatiga 15 kun ichida, qoʻshimcha tekshiruv kerak boʻlsa, bir oygacha javob berishi shart.',
            ru: 'Сохраните всё: скриншоты переписки, номера телефонов, ссылки, SMS от банка, квитанции. Затем напишите в банк — в приложении или на бумаге: что случилось, и просьбу остановить или оспорить платёж. По закону банк обязан ответить на обращение клиента в течение 15 дней, а если нужна дополнительная проверка, — до месяца.',
            en: 'Keep everything: screenshots of chats, phone numbers, links, SMS messages from the bank, receipts. Then write to your bank — in the app or on paper — describing what happened and asking it to stop or dispute the payment. By law, a bank must answer a client’s appeal within 15 days, or within a month if extra checks are needed.',
          },
          {
            uz: 'Jinoyat haqida ichki ishlar organlariga xabar bering: 102 raqamiga qoʻngʻiroq qiling yoki rasmiy davlat kanallari orqali murojaat qiling va dalillarni ilova qiling. Ichki ishlar vazirligi, Markaziy bank va Bosh prokuraturaning shubhali kartalarni 24 soat ichida bloklash imkonini beradigan umumiy platformasi bor, shuning uchun tez murojaat qilish yordam beradi. Soʻng yaqinlaringizni ham ogohlantiring.',
            ru: 'Сообщите о преступлении в органы внутренних дел: позвоните по номеру 102 или обратитесь через официальные государственные каналы и приложите доказательства. У МВД, Центрального банка и Генеральной прокуратуры есть общая платформа, которая позволяет блокировать подозрительные карты в течение 24 часов, поэтому быстрое заявление помогает. Затем предупредите родных, чтобы тот же трюк не сработал с ними.',
            en: 'Report the crime to the police: call 102 or use official government channels, and bring your evidence. The Interior Ministry, the Central Bank and the Prosecutor General’s Office run a joint platform that can block suspicious cards within 24 hours, so reporting quickly helps. Then warn your family, so the same trick doesn’t work on them.',
          },
        ],
        quiz: [
          {
            q: {
              uz: 'Oʻzingiz qilmagan toʻlovni koʻrib qoldingiz. Birinchi qadam qaysi?',
              ru: 'Вы заметили платёж, которого не совершали. Каков первый шаг?',
              en: 'You notice a payment you didn’t make. What’s the first step?',
            },
            options: [
              { uz: 'Kartani bank ilovasida yoki rasmiy raqam orqali bloklash', ru: 'Заблокировать карту в приложении банка или по официальному номеру', en: 'Block the card in the bank app or via the official number' },
              { uz: 'Yana takrorlanarmikan, deb kutish', ru: 'Подождать, не повторится ли', en: 'Wait to see if it happens again' },
              { uz: 'Bu haqda ijtimoiy tarmoqda yozish', ru: 'Написать об этом в соцсетях', en: 'Post about it on social media' },
            ],
            answer: 0,
            why: {
              uz: 'Darhol bloklash keyingi yoʻqotishlarning oldini oladi.',
              ru: 'Немедленная блокировка останавливает дальнейшие потери.',
              en: 'Blocking right away stops further losses.',
            },
          },
          {
            q: {
              uz: 'Bank va ichki ishlar organlari uchun nimani saqlash kerak?',
              ru: 'Что сохранить для банка и органов внутренних дел?',
              en: 'What should you keep for the bank and the police?',
            },
            options: [
              { uz: 'Hech narsani — yozishmani oʻchirib tashlash kerak', ru: 'Ничего — переписку лучше удалить', en: 'Nothing — delete the chat' },
              { uz: 'Faqat qoʻngʻiroqdan esda qolganini', ru: 'Только то, что запомнили из звонка', en: 'Only your memory of the call' },
              { uz: 'Skrinshotlar, raqamlar, havolalar va bankdan kelgan SMSlarni', ru: 'Скриншоты, номера, ссылки и SMS от банка', en: 'Screenshots, numbers, links and bank SMS messages' },
            ],
            answer: 2,
            why: {
              uz: 'Dalillar bank va huquq-tartibot organlariga ishingiz boʻyicha choralar koʻrishga yordam beradi.',
              ru: 'Доказательства помогают банку и правоохранительным органам заняться вашим делом.',
              en: 'Evidence helps the bank and the police act on your case.',
            },
          },
          {
            q: {
              uz: 'Firibgarlarda pasport maʼlumotlaringiz boʻlishi mumkin. Nomingizga kredit olinishidan nima himoya qiladi?',
              ru: 'У мошенников могут быть ваши паспортные данные. Что защитит от кредитов на ваше имя?',
              en: 'Fraudsters may have your passport data. What protects you from loans in your name?',
            },
            options: [
              { uz: 'Telefon fon rasmini almashtirish', ru: 'Смена обоев на телефоне', en: 'Changing your phone’s wallpaper' },
              { uz: 'my.gov.uz yoki kredit byurosi orqali kreditga bepul taqiq', ru: 'Бесплатный запрет на кредиты через my.gov.uz или кредитное бюро', en: 'A free ban on loans via my.gov.uz or a credit bureau' },
              { uz: 'Firibgardan toʻxtashni soʻrash', ru: 'Просьба к мошеннику остановиться', en: 'Asking the fraudster to stop' },
            ],
            answer: 1,
            why: {
              uz: 'Taqiq amal qilib turganda banklar va boshqa kreditorlar nomingizga kredit bermasligi kerak.',
              ru: 'Пока запрет действует, банки и другие кредиторы не должны выдавать кредиты на ваше имя.',
              en: 'While the ban is on, banks and other lenders must not issue loans in your name.',
            },
          },
        ],
        tip: {
          uz: 'Firibgarlikka uchradingizmi? Avval kartani bloklang, keyin skrinshotlarni saqlang, bankka yozing va 102 ga qoʻngʻiroq qiling.',
          ru: 'Пострадали от мошенников? Сначала заблокируйте карту, потом сохраните скриншоты, напишите в банк и позвоните 102.',
          en: 'Lost money to fraud? Block the card first, then save screenshots, write to the bank and call 102.',
        },
        sources: [
          {
            title: 'Anhor.uz — SMS codes, suspicious links, unknown apps: how to protect yourself from cyber fraud (police advice, 26.08.2026)',
            url: 'https://anhor.uz/ru/banki/zaschita-ot-kibermoshennichestva-sovety',
            date: CHECKED,
          },
          {
            title: 'Spot.uz — Joint platform of the Interior Ministry, Central Bank and Prosecutor General’s Office blocks suspicious cards (15.06.2026)',
            url: 'https://www.spot.uz/ru/2026/06/15/cybersecurity/',
            date: CHECKED,
          },
          SRC.bankLaw,
          SRC.selfBan,
        ],
      },
    ],
  },
];
