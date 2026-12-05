import type { L3 } from '../types';

/**
 * Stage I app texts: help for each screen (with first-time guides), tips at the right moment,
 * the monthly money check-up, and "What's new". Uzbek in the familiar alphabet (converted when loaded).
 */

export interface Help {
  title: L3;
  guide?: L3[]; // 2–3 first-time pointers (main screens only)
  body: L3; // the "?" article
}

export const HELP: Record<string, Help> = {
  home: {
    title: { uz: 'Bosh sahifa', ru: 'Главная', en: 'Home' },
    guide: [
      { uz: 'Tepada — jami pulingiz va bugun qancha sarflash mumkinligi.', ru: 'Вверху — все ваши деньги и сколько можно потратить сегодня.', en: 'At the top: all your money and what you can spend today.' },
      { uz: 'Pastdagi «Bosh sahifani sozlash» bilan kartalarni tanlang va tartiblang.', ru: 'Внизу «Настроить Главную» — выберите карточки и их порядок.', en: 'Use “Edit Home” at the bottom to choose and order the cards.' },
      { uz: 'Yozish uchun oʻrtadagi + tugmasini bosing yoki botga «kofe 25k» deb yozing.', ru: 'Чтобы записать, нажмите + в центре или напишите боту «кофе 25к».', en: 'To record, tap + in the middle or write “coffee 25k” to the bot.' },
    ],
    body: {
      uz: 'Bosh sahifa — pulingizning qisqa koʻrinishi. Kartalarni oʻzingiz tanlaysiz: balans, bugun sarflash mumkin, hisoblar, maqsadlar, tanlangan byudjet usuli va boshqalar. Valyuta tugmasi summalarni boshqa valyutada koʻrsatadi, koʻz belgisi summalarni yashiradi.',
      ru: 'Главная — короткий обзор ваших денег. Карточки выбираете вы: баланс, «можно потратить», счета, цели, выбранный метод бюджета и другое. Кнопка валюты показывает суммы в другой валюте, значок глаза скрывает суммы.',
      en: 'Home is a short view of your money. You choose the cards: balance, safe to spend, accounts, goals, your budgeting method and more. The currency button shows amounts in another currency; the eye hides amounts.',
    },
  },
  add: {
    title: { uz: 'Amal qoʻshish', ru: 'Новая запись', en: 'New record' },
    guide: [
      { uz: 'Matn maydoniga oddiy yozing: «taksi 20000 Uzcard» — Puldon summani, toifani va hisobni topadi.', ru: 'Пишите просто: «такси 20000 Uzcard» — Puldon найдёт сумму, категорию и счёт.', en: 'Just type “taxi 20000 Uzcard” — Puldon finds the amount, category and account.' },
      { uz: 'Tez-tez takrorlanadiganini ⭐ sevimlilarga saqlang — keyin bir bosishda yoziladi.', ru: 'Частые записи сохраните в ⭐ избранное — потом одно касание.', en: 'Save frequent ones as ⭐ favourites — then it’s one tap.' },
    ],
    body: {
      uz: 'Xarajat, daromad yoki oʻtkazmani yozing. Hisobni, toifani, sanani va izohni tanlash mumkin. Bank ilovasidagi komissiyani oʻtkazma bilan birga yozing. Notoʻgʻri yozsangiz — «Qaytarish» bor.',
      ru: 'Запишите расход, доход или перевод. Можно выбрать счёт, категорию, дату и заметку. Комиссию банковского приложения записывайте вместе с переводом. Ошиблись — есть «Отменить».',
      en: 'Record an expense, income or transfer. Choose the account, category, date and a note. A bank app’s commission is recorded together with the transfer. Made a mistake? There’s Undo.',
    },
  },
  history: {
    title: { uz: 'Tarix', ru: 'История', en: 'History' },
    guide: [
      { uz: 'Qidiruv va filtrlar bilan istalgan yozuvni toping.', ru: 'Поиск и фильтры помогут найти любую запись.', en: 'Search and filters find any record.' },
      { uz: 'Yozuvni bosib tahrirlang yoki oʻchiring.', ru: 'Нажмите на запись, чтобы изменить или удалить её.', en: 'Tap a record to edit or delete it.' },
    ],
    body: {
      uz: 'Barcha yozuvlaringiz kunlar boʻyicha. Hisob, toifa, tur yoki matn boʻyicha qidiring. Oʻchirilgan yozuvni bir necha kun ichida qaytarish mumkin.',
      ru: 'Все записи по дням. Ищите по счёту, категории, типу или тексту. Удалённую запись можно вернуть в течение нескольких дней.',
      en: 'All your records, by day. Search by account, category, type or text. A deleted record can be restored for a few days.',
    },
  },
  analytics: {
    title: { uz: 'Tahlil', ru: 'Аналитика', en: 'Analytics' },
    guide: [
      { uz: 'Kun, hafta, oy yoki yilni tanlang — Puldon oldingi davr bilan solishtiradi.', ru: 'Выберите день, неделю, месяц или год — Puldon сравнит с прошлым периодом.', en: 'Pick a day, week, month or year — Puldon compares it with the one before.' },
      { uz: '«Koʻproq tahlil» — salomatlik bahosi, zaxira va obunalar.', ru: '«Больше аналитики» — оценка здоровья, подушка и подписки.', en: '“More insights” has the health score, cushion and subscriptions.' },
    ],
    body: {
      uz: 'Qayerga qancha ketayotganini koʻring: toifalar, oy oxirigacha prognoz, oldingi davr bilan farq. Raqamlar asosiy valyutangizda.',
      ru: 'Смотрите, куда и сколько уходит: категории, прогноз до конца месяца, разница с прошлым периодом. Суммы — в основной валюте.',
      en: 'See where money goes: categories, a month-end forecast and the difference from the period before. Amounts are in your main currency.',
    },
  },
  insights: {
    title: { uz: 'Koʻproq tahlil', ru: 'Больше аналитики', en: 'More insights' },
    body: {
      uz: 'Moliyaviy salomatlik bahosi (tejash ulushi, zaxira, byudjetlar, qarz yuki) va yaxshilash kerak boʻlgan bitta narsa. Pul oqimi, sof boylik, obunaga oʻxshash toʻlovlar va gʻayrioddiy katta xarajatlar ham shu yerda.',
      ru: 'Оценка финансового здоровья (доля сбережений, подушка, бюджеты, долговая нагрузка) и одна вещь, над которой стоит поработать. Здесь же денежный поток, чистый капитал, похожие на подписки платежи и необычно крупные траты.',
      en: 'A money health score (savings rate, cushion, budgets, debt load) and the one thing to work on. Also cash flow, net worth, payments that look like subscriptions and unusually large expenses.',
    },
  },
  plan: {
    title: { uz: 'Reja', ru: 'План', en: 'Plan' },
    guide: [
      { uz: 'Tepada — byudjet usulingiz. «Tahrirlash» bilan boshqasini tanlang.', ru: 'Вверху — ваш метод бюджета. «Изменить» — выбрать другой.', en: 'At the top: your budgeting method. “Edit” chooses another.' },
      { uz: 'Byudjetlar, muntazam toʻlovlar, maqsadlar va qarzlar — bir joyda.', ru: 'Бюджеты, регулярные платежи, цели и долги — в одном месте.', en: 'Budgets, regular payments, goals and debts — in one place.' },
      { uz: '«Pul vositalari» va «Oʻrganish» — pastda.', ru: '«Денежные инструменты» и «Обучение» — ниже.', en: '“Money tools” and “Learn” are further down.' },
    ],
    body: {
      uz: 'Reja — pulingizni boshqarish: byudjet usuli, oylik byudjetlar (bot 80% va 100% da ogohlantiradi), muntazam toʻlovlar, maqsadlar, qarzlar, katta xarajatlar, istaklar roʻyxati, tanlovlar va qarzni uzish rejasi.',
      ru: 'План — управление деньгами: метод бюджета, бюджеты на месяц (бот предупредит на 80% и 100%), регулярные платежи, цели, долги, крупные расходы, список желаний, челленджи и план погашения долгов.',
      en: 'Plan is where you manage money: your budgeting method, monthly budgets (the bot warns at 80% and 100%), regular payments, goals, debts, big known costs, the wish list, challenges and the debt payoff plan.',
    },
  },
  settings: {
    title: { uz: 'Sozlamalar', ru: 'Настройки', en: 'Settings' },
    body: {
      uz: 'Til, koʻrinish, asosiy valyuta, kurs manbai, reja (oylik daromad va tejash foizi), byudjet usuli, Bosh sahifa, bildirishnomalar, maslahatlar, qulf va maʼlumotlaringiz (eksport, import, hisobni oʻchirish).',
      ru: 'Язык, оформление, основная валюта, источник курса, план (месячный доход и % сбережений), метод бюджета, Главная, уведомления, советы, блокировка и ваши данные (экспорт, импорт, удаление аккаунта).',
      en: 'Language, look, main currency, rate source, the plan (monthly income and savings %), budgeting method, Home, notifications, tips, the lock and your data (export, import, delete account).',
    },
  },
  method: {
    title: { uz: 'Byudjet usuli', ru: 'Метод бюджета', en: 'Budgeting method' },
    body: {
      uz: 'Usul — pulni qanday rejalashtirishingiz. Yozuvlar oʻzgarmaydi, faqat reja va Bosh sahifa moslashadi. Istalgan vaqtda almashtiring; har bir usulning sozlamalari saqlanib qoladi.',
      ru: 'Метод — то, как вы планируете деньги. Записи не меняются, подстраиваются только план и Главная. Меняйте когда угодно — настройки каждого метода сохраняются.',
      en: 'A method is how you plan your money. Records don’t change; only the plan and Home adapt. Switch at any time — each method keeps its settings.',
    },
  },
  ratio: {
    title: { uz: '50/30/20', ru: '50/30/20', en: '50/30/20' },
    body: {
      uz: 'Daromad guruhlarga boʻlinadi: zarur, xohish va jamgʻarma. Har bir xarajat toifasi qaysi guruhga kirishini oʻzingiz belgilaysiz. Jamgʻarma = daromad − barcha sarflangan.',
      ru: 'Доход делится на группы: необходимое, желания и сбережения. В какую группу входит каждая категория, решаете вы. Сбережения = доход − всё потраченное.',
      en: 'Income is split into groups: needs, wants and savings. You decide which group each expense category counts in. Savings = income − everything spent.',
    },
  },
  kakeibo: {
    title: { uz: 'Kakeibo', ru: 'Какейбо', en: 'Kakeibo' },
    body: {
      uz: 'Oy boshida ikki savol: qancha pulingiz bor va qancha tejamoqchisiz. Oy davomida xarajatlar toʻrt guruhda koʻrinadi. Oy oxirida: qancha sarfladingiz va nimani yaxshiroq qilasiz — javoblar kundalikka yoziladi.',
      ru: 'В начале месяца два вопроса: сколько у вас денег и сколько хотите сберечь. В течение месяца траты видны в четырёх группах. В конце: сколько потратили и что сделаете лучше — ответы идут в дневник.',
      en: 'At the start of the month, two questions: how much you have and how much you want to save. During the month, spending shows in four groups. At the end: what you spent and what you’ll do better — answers go into the journal.',
    },
  },
  payfirst: {
    title: { uz: 'Avval oʻzingizga toʻlang', ru: 'Сначала заплати себе', en: 'Pay yourself first' },
    body: {
      uz: 'Daromad kelganda avval belgilangan ulushni jamgʻarma hisobiga ajrating. Puldon oʻtkazmani yozadi, pulni esa bank ilovasida oʻzingiz oʻtkazasiz. Qolganini toifa limitlarisiz sarflaysiz.',
      ru: 'Когда приходит доход, сначала отложите свою долю на счёт сбережений. Puldon записывает перевод, а деньги вы переводите сами в приложении банка. Остальное тратите без лимитов по категориям.',
      en: 'When income arrives, put your share into the savings account first. Puldon records the transfer; you move the real money in your bank app. The rest you spend with no category limits.',
    },
  },
  envelopes: {
    title: { uz: 'Konvertlar va koʻzalar', ru: 'Конверты и кувшины', en: 'Envelopes and jars' },
    body: {
      uz: 'Konvertlar: har bir soʻmni taqsimlang, xarajat oʻz konvertidan chiqadi, qolgani keyingi oyga oʻtadi. Koʻzalar: har bir daromad foiz boʻyicha avtomatik boʻlinadi. Ortiqcha sarf qizil rangda — boshqa konvertdan koʻchirib yoping.',
      ru: 'Конверты: распределите каждый сум, траты идут из своего конверта, остаток переходит на следующий месяц. Кувшины: каждый доход делится по процентам автоматически. Перерасход красный — переложите из другого конверта.',
      en: 'Envelopes: assign every so‘m; spending comes out of its envelope; what’s left rolls over. Jars: each income is split by percent automatically. Overspending shows red — cover it by moving money from another envelope.',
    },
  },
  bigcosts: {
    title: { uz: 'Katta xarajatlar', ru: 'Крупные расходы', en: 'Big known costs' },
    body: {
      uz: 'Oldindan maʼlum xarajatlar uchun summa va sanani kiriting — Puldon oyiga qancha ajratishni hisoblaydi. Ramazon sanasi hijriy taqvimdan olinadi. Xohlasangiz, oylik ajratma «Bugun sarflash mumkin»da hisobga olinadi.',
      ru: 'Для заранее известных расходов укажите сумму и дату — Puldon посчитает, сколько откладывать в месяц. Дата Рамадана берётся из хиджрского календаря. По желанию ежемесячная сумма учитывается в «Можно потратить».',
      en: 'For costs you know are coming, enter the amount and date — Puldon works out the monthly set-aside. Ramadan’s date comes from the Hijri calendar. If you like, the set-aside counts in “safe to spend”.',
    },
  },
  wishes: {
    title: { uz: 'Istaklar roʻyxati', ru: 'Список желаний', en: 'Wish list' },
    body: {
      uz: 'Biror narsa olmoqchi boʻlsangiz, roʻyxatga qoʻshing va kuting. Muddat tugaganda bot soʻraydi: olaman, kerak emas yoki yana kutaman. Voz kechilgan har bir xarid «sarflanmadi» sifatida hisoblanadi.',
      ru: 'Хочется что-то купить — добавьте в список и подождите. Когда срок выйдет, бот спросит: купить, не нужно или подождать ещё. Каждая отменённая покупка считается «не потрачено».',
      en: 'Want to buy something? Add it and wait. When the time is up, the bot asks: buy, skip or wait more. Every skipped purchase counts as “not spent”.',
    },
  },
  challenges: {
    title: { uz: 'Tanlovlar', ru: 'Челленджи', en: 'Challenges' },
    body: {
      uz: '52 haftalik tanlov: har hafta bir oz koʻproq ajratasiz, bot har hafta eslatadi. Xarajatsiz kunlar: ruxsat bergan toifalardan tashqari xarajat qilmagan kunlar hisoblanadi.',
      ru: 'Челлендж 52 недели: каждую неделю откладываете чуть больше, бот напоминает. Дни без трат: считаются дни без расходов, кроме разрешённых категорий.',
      en: '52-week challenge: put aside a little more each week; the bot reminds you. No-spend days: days with no spending outside the categories you allow.',
    },
  },
  debtplan: {
    title: { uz: 'Qarzni uzish rejasi', ru: 'План погашения долгов', en: 'Debt payoff plan' },
    body: {
      uz: 'Qarzlarga foiz va eng kam toʻlovni qoʻshing, oyiga qancha toʻlay olishingizni kiriting. Puldon ikki tartibni solishtiradi: avval eng qimmati (foiz kamroq) va avval eng kichigi (tez gʻalaba).',
      ru: 'Добавьте к долгам процент и минимальный платёж, укажите, сколько можете платить в месяц. Puldon сравнит два порядка: сначала самый дорогой (меньше процентов) и сначала самый маленький (быстрые победы).',
      en: 'Add interest and minimum payments to your debts and enter what you can pay each month. Puldon compares two orders: most expensive first (less interest) and smallest first (quick wins).',
    },
  },
  islamic: {
    title: { uz: 'Islomiy moliya', ru: 'Исламские финансы', en: 'Islamic finance' },
    body: {
      uz: 'Zakot hisoblagichi, ehson toifalari, fitr va fidya, hijriy taqvim. Nisob, fitr va fidya uchun Oʻzbekiston musulmonlari idorasi har yili eʼlon qiladigan rasmiy miqdorlar ishlatiladi; xohlasangiz oʻzingiz kiriting.',
      ru: 'Калькулятор закята, категории пожертвований, фитр и фидья, хиджрский календарь. Для нисаба, фитра и фидьи используются официальные суммы, которые каждый год объявляет Управление мусульман Узбекистана; можно указать свои.',
      en: 'Zakat calculator, giving categories, fitr and fidya, the Hijri calendar. Nisab, fitr and fidya use the official amounts the Muslim Board of Uzbekistan announces each year; you can enter your own.',
    },
  },
  together: {
    title: { uz: 'Oila va doʻstlar', ru: 'Семья и друзья', en: 'Family and friends' },
    body: {
      uz: 'Doʻstlar guruhi: hisoblarni boʻlish, sayohatlar, gap va tanlovlar. Oila: umumiy hisoblar va byudjet, maqsadlar, toʻyona daftari, choʻntak puli va xaridlar roʻyxati. Har bir kattalar nimani ulashishni oʻzi tanlaydi.',
      ru: 'Группа друзей: делить счета, поездки, гап и челленджи. Семья: общие счета и бюджет, цели, книга тоёна, карманные деньги и список покупок. Каждый взрослый сам решает, чем делиться.',
      en: 'Friends: split bills, trips, gap and challenges. Family: shared accounts and budget, goals, the to‘yona book, pocket money and the shopping list. Each adult chooses what to share.',
    },
  },
  learn: {
    title: { uz: 'Oʻrganish', ru: 'Обучение', en: 'Learn' },
    guide: [
      { uz: 'Har bir dars 2–3 daqiqa: bir necha karta va 3 ta savol.', ru: 'Каждый урок 2–3 минуты: несколько карточек и 3 вопроса.', en: 'Each lesson takes 2–3 minutes: a few cards and 3 questions.' },
      { uz: 'Kursni tugatsangiz — nishon olasiz. Har oy pul tekshiruvidan oʻting.', ru: 'Закончите курс — получите значок. Раз в месяц пройдите денежный чек-ап.', en: 'Finish a course to get its badge. Take the money check-up once a month.' },
    ],
    body: {
      uz: 'Qisqa darslar, kalkulyatorlar va lugʻat. Bu — taʼlim, moliyaviy maslahat emas. Islomiy darslar faqat rasmiy idoralar eʼlon qilgan manbalarga asoslangan.',
      ru: 'Короткие уроки, калькуляторы и словарь. Это обучение, а не финансовый совет. Исламские уроки основаны только на материалах официальных органов.',
      en: 'Short lessons, calculators and a glossary. This is education, not financial advice. Islamic lessons are based only on what official bodies publish.',
    },
  },
  calc: {
    title: { uz: 'Kalkulyatorlar', ru: 'Калькуляторы', en: 'Calculators' },
    body: {
      uz: 'Kalkulyatorlar pul qanday ishlashini koʻrsatadi: nasiya va kreditning haqiqiy narxi, omonat va murakkab foiz, inflyatsiya, qancha vaqtda yigʻish. Bu bank taklifi emas — shartnomadagi raqamlarni tekshiring.',
      ru: 'Калькуляторы показывают, как работают деньги: реальная цена рассрочки и кредита, вклад и сложный процент, инфляция, сколько копить. Это не предложение банка — сверяйтесь с цифрами в договоре.',
      en: 'Calculators show how money works: the real cost of nasiya and loans, deposits and compound interest, inflation, how long to save. They’re not a bank offer — check the numbers in the contract.',
    },
  },
};

/** Tips at the right moment: what happened → a short tip and the lesson it links to. */
export const TIP_TRIGGERS = ['over_budget', 'first_income', 'debt_added', 'big_expense', 'bad_exchange', 'subscription', 'low_savings'] as const;
export type TipTrigger = (typeof TIP_TRIGGERS)[number];

export const TIPS: Record<TipTrigger, { lesson: string; text: L3 }> = {
  over_budget: {
    lesson: 'save-30-days',
    text: { uz: 'Bu oy byudjetdan oshdingiz. Keraksiz xariddan oldin biroz kutish yordam beradi.', ru: 'В этом месяце вы вышли за бюджет. Пауза перед необязательной покупкой помогает.', en: 'You went over a budget this month. A pause before non-essential buys helps.' },
  },
  first_income: {
    lesson: 'save-pay-first',
    text: { uz: 'Daromad keldi — avval oʻzingizga ulush ajratish uchun eng yaxshi vaqt.', ru: 'Пришёл доход — лучший момент сначала отложить долю себе.', en: 'Income arrived — the best moment to put some aside first.' },
  },
  debt_added: {
    lesson: 'debt-which-first',
    text: { uz: 'Yangi qarz qoʻshildi. Qaysi qarzni birinchi uzish foydaliroq — 2 daqiqada bilib oling.', ru: 'Добавлен долг. Какой долг выгоднее гасить первым — узнайте за 2 минуты.', en: 'A debt was added. Learn in 2 minutes which debt to pay first.' },
  },
  big_expense: {
    lesson: 'save-big-costs',
    text: { uz: 'Katta xarajat boʻldi. Oldindan maʼlum xarajatlar uchun har oy oz-ozdan ajratsa boʻladi.', ru: 'Была крупная трата. На заранее известные расходы можно откладывать понемногу каждый месяц.', en: 'A big expense. Costs you know about can be set aside a little each month.' },
  },
  bad_exchange: {
    lesson: 'money-exchange',
    text: { uz: 'Valyuta ayirboshlash kursi Markaziy bank kursidan ancha farq qildi. Ayirboshlashdan oldin kurslarni solishtiring.', ru: 'Курс обмена заметно отличался от курса ЦБ. Сравнивайте курсы перед обменом.', en: 'Your exchange rate was well off the Central Bank rate. Compare rates before exchanging.' },
  },
  subscription: {
    lesson: 'first-why-record',
    text: { uz: 'Takrorlanadigan toʻlovlar topildi. Qaysi biri hali ham kerakligini tekshiring.', ru: 'Найдены повторяющиеся платежи. Проверьте, какие из них ещё нужны.', en: 'Repeating payments found. Check which ones you still need.' },
  },
  low_savings: {
    lesson: 'save-pay-first',
    text: { uz: 'Bu oy deyarli hech narsa qolmayapti. Keyingi daromaddan avval oz ulush ajrating.', ru: 'В этом месяце почти ничего не остаётся. Со следующего дохода сначала отложите немного.', en: 'Almost nothing is left this month. From the next income, put a little aside first.' },
  },
};

/** The monthly money check-up: each answer gives 0–2 points to a course; the weakest course is suggested. */
export interface CheckupQ {
  key: string;
  course: string;
  q: L3;
  options: L3[]; // 3 options: 2 points, 1 point, 0 points (in this order)
}

export const CHECKUP: CheckupQ[] = [
  {
    key: 'spent',
    course: 'first-month',
    q: { uz: 'Oʻtgan oy qancha sarflaganingizni bilasizmi?', ru: 'Знаете, сколько вы потратили в прошлом месяце?', en: 'Do you know how much you spent last month?' },
    options: [
      { uz: 'Ha, aniq', ru: 'Да, точно', en: 'Yes, exactly' },
      { uz: 'Taxminan', ru: 'Примерно', en: 'Roughly' },
      { uz: 'Yoʻq', ru: 'Нет', en: 'No' },
    ],
  },
  {
    key: 'buffer',
    course: 'savings',
    q: { uz: 'Kutilmagan holat uchun pulingiz bormi?', ru: 'Есть ли у вас деньги на непредвиденный случай?', en: 'Do you have money set aside for emergencies?' },
    options: [
      { uz: '3 oylik xarajatdan koʻp', ru: 'Больше чем на 3 месяца трат', en: 'More than 3 months of spending' },
      { uz: 'Biroz bor', ru: 'Немного есть', en: 'Some' },
      { uz: 'Yoʻq', ru: 'Нет', en: 'None' },
    ],
  },
  {
    key: 'payfirst',
    course: 'savings',
    q: { uz: 'Daromad kelganda avval jamgʻarmaga ajratasizmi?', ru: 'Когда приходит доход, вы сначала откладываете?', en: 'When income arrives, do you put money aside first?' },
    options: [
      { uz: 'Har doim', ru: 'Всегда', en: 'Always' },
      { uz: 'Baʼzan', ru: 'Иногда', en: 'Sometimes' },
      { uz: 'Yoʻq', ru: 'Нет', en: 'Never' },
    ],
  },
  {
    key: 'debt',
    course: 'debt',
    q: { uz: 'Hozir kredit yoki nasiyangiz bormi?', ru: 'Есть ли у вас сейчас кредит или рассрочка?', en: 'Do you have loans or nasiya now?' },
    options: [
      { uz: 'Yoʻq', ru: 'Нет', en: 'No' },
      { uz: 'Bor, vaqtida toʻlayman', ru: 'Есть, плачу вовремя', en: 'Yes, and I pay on time' },
      { uz: 'Bor, kechiktiraman', ru: 'Есть, бывают просрочки', en: 'Yes, and I’m sometimes late' },
    ],
  },
  {
    key: 'nasiya',
    course: 'loans',
    q: { uz: 'Nasiyaga olishdan oldin jami qancha toʻlashingizni hisoblaysizmi?', ru: 'Перед рассрочкой считаете, сколько заплатите всего?', en: 'Before buying on instalments, do you check the total you’ll pay?' },
    options: [
      { uz: 'Har doim', ru: 'Всегда', en: 'Always' },
      { uz: 'Baʼzan', ru: 'Иногда', en: 'Sometimes' },
      { uz: 'Yoʻq', ru: 'Нет', en: 'Never' },
    ],
  },
  {
    key: 'otp',
    course: 'cards',
    q: { uz: 'Kimdir bankdan kelgan SMS kodni soʻrasa, nima qilasiz?', ru: 'Если кто-то просит код из SMS от банка, что вы делаете?', en: 'If someone asks for the SMS code from your bank, what do you do?' },
    options: [
      { uz: 'Hech qachon aytmayman', ru: 'Никогда не сообщаю', en: 'I never share it' },
      { uz: 'Bilmayman, vaziyatga qarab', ru: 'Не уверен(а), смотря кто', en: 'Not sure, it depends who' },
      { uz: 'Bank xodimi boʻlsa, aytaman', ru: 'Скажу, если это сотрудник банка', en: 'I’d tell a bank employee' },
    ],
  },
  {
    key: 'inflation',
    course: 'money',
    q: { uz: 'Jamgʻarmangizni inflyatsiyadan qanday himoya qilasiz?', ru: 'Как вы защищаете сбережения от инфляции?', en: 'How do you protect your savings from inflation?' },
    options: [
      { uz: 'Omonat yoki boshqa daromadli usulda', ru: 'Вклад или другой доходный способ', en: 'A deposit or another way that earns' },
      { uz: 'Qisman', ru: 'Частично', en: 'Partly' },
      { uz: 'Uyda naqd saqlayman', ru: 'Храню наличными дома', en: 'Cash at home' },
    ],
  },
  {
    key: 'family',
    course: 'family',
    q: { uz: 'Oilangiz katta xarajatlarni (toʻy, maktab) oldindan rejalashtiradimi?', ru: 'Ваша семья планирует крупные расходы (той, школа) заранее?', en: 'Does your family plan big costs (to‘y, school) ahead?' },
    options: [
      { uz: 'Ha', ru: 'Да', en: 'Yes' },
      { uz: 'Baʼzan', ru: 'Иногда', en: 'Sometimes' },
      { uz: 'Yoʻq', ru: 'Нет', en: 'No' },
    ],
  },
];

/** "What's new": shown once to people who already used Puldon before the version came out. */
export interface News {
  id: string; // sortable
  before: string; // YYYY-MM-DD: only people who joined before this day see it
  items: L3[];
}

export const WHATS_NEW: News[] = [
  {
    id: '2026-11-17-h',
    before: '2026-12-06',
    items: [
      { uz: 'Bosh sahifani oʻzingiz sozlang: kartalarni tanlang va tartiblang.', ru: 'Настройте Главную: выберите карточки и их порядок.', en: 'Make Home yours: choose and order the cards.' },
      { uz: 'Byudjet usullari: 50/30/20, Kakeibo, avval oʻzingizga, konvertlar va koʻzalar.', ru: 'Методы бюджета: 50/30/20, Какейбо, сначала себе, конверты и кувшины.', en: 'Budgeting methods: 50/30/20, Kakeibo, pay yourself first, envelopes and jars.' },
      { uz: 'Katta xarajatlar, istaklar roʻyxati, 52 haftalik tanlov va qarzni uzish rejasi.', ru: 'Крупные расходы, список желаний, челлендж 52 недели и план погашения долгов.', en: 'Big known costs, a wish list, the 52-week challenge and a debt payoff plan.' },
    ],
  },
  {
    id: '2026-11-17-i',
    before: '2026-12-06',
    items: [
      { uz: 'Oʻrganish: pul haqida 2–3 daqiqalik darslar, test va nishonlar.', ru: 'Обучение: уроки о деньгах на 2–3 минуты, тесты и значки.', en: 'Learn: 2–3 minute money lessons with quizzes and badges.' },
      { uz: 'Kalkulyatorlar: nasiyaning haqiqiy narxi, omonat, inflyatsiya.', ru: 'Калькуляторы: реальная цена рассрочки, вклад, инфляция.', en: 'Calculators: the real cost of nasiya, deposits, inflation.' },
      { uz: 'Islomiy moliyada — Oʻzbekiston musulmonlari idorasining rasmiy miqdorlari.', ru: 'В исламских финансах — официальные суммы Управления мусульман Узбекистана.', en: 'Islamic finance now uses the Muslim Board of Uzbekistan’s official figures.' },
    ],
  },
];
