import type { Course } from '../types';

/**
 * Courses C: family money, lessons for children, Islamic finance basics.
 * Follows the WRITING RULES in ../types.ts.
 *
 * The Islamic course is built ONLY from what official bodies publish: the Muslim Board of Uzbekistan
 * (muslim.uz) and its Fatwa Center (fatvo.uz), plus news reports that name an official body (the Central
 * Bank's Islamic Finance Council). Every Islamic lesson lists its sources. The yearly figures (nisab, fitr,
 * fidya) are the Fatwa Center's figures for Ramadan 2026 and are clearly dated; update them each year.
 */
export const COURSES_C: Course[] = [
  // ───────────────────────────── 7. Family money ─────────────────────────────
  {
    key: "family",
    icon: "users",
    title: {
      uz: "Oila puli",
      ru: "Деньги в семье",
      en: "Family money",
    },
    intro: {
      uz: "Uyda pul haqida xotirjam gaplashing, toʻyni qarzsiz rejalang va bolalarga pulni boshqarishni oʻrgating.",
      ru: "Спокойно говорите о деньгах дома, планируйте той без долгов и учите детей обращаться с деньгами.",
      en: "Talk about money calmly at home, plan a to‘y without debt and teach children to manage money.",
    },
    badge: {
      uz: "Oila tayanchi",
      ru: "Опора семьи",
      en: "Family pillar",
    },
    lessons: [
      {
        key: "family-talk",
        minutes: 3,
        title: {
          uz: "Uyda pul haqida gaplashish",
          ru: "Как говорить о деньгах дома",
          en: "Talking about money at home",
        },
        cards: [
          {
            uz: "Koʻp oilalarda pul — gapirilmaydigan mavzu: bir kishi toʻlaydi, qolganlar taxmin qiladi. Jimlik xavotir va janjalga olib keladi, xotirjam suhbat esa pulni umumiy rejaga aylantiradi. Umumiy maqsadlardan boshlang: uyni taʼmirlash, bolalarning maktabi, qarindoshlarnikiga borish, navbatdagi toʻy. Oila nimaga intilayotganini hamma bilsa, kichik voz kechishlar maʼnoli boʻladi va hech kim oʻzini yolgʻiz qurbon qilayotgandek his qilmaydi.",
            ru: "Во многих семьях о деньгах молчат: один платит, остальные догадываются. Молчание рождает тревогу и ссоры, а спокойный разговор превращает деньги в общий план. Начните с общих целей: ремонт, школа детей, поездка к родным, следующий той. Когда все знают, к чему идёт семья, небольшие отказы обретают смысл и никто не чувствует, что жертвует один.",
            en: "In many families money is a silent topic: one person pays, the others guess. Silence leads to worry and arguments, while a calm talk turns money into a shared plan. Start with goals you share: repairs at home, the children's school, a visit to relatives, the next to‘y. When everyone knows what the family is working towards, small sacrifices make sense and nobody feels they are giving things up alone.",
          },
          {
            uz: "Kim nimani toʻlashini kelishib oling: ijara yoki kommunal toʻlovlar, bozor, maktab, transport, telefon. Hech kim yodda saqlab yurmasligi uchun buni yozib qoʻying. Nima umumiy, nima shaxsiy ekanini hal qiling — har bir katta yoshli har bir soʻmini tushuntirmasdan oʻziga ozgina pul qoldirishi mumkin. Aniq vazifalar «Sen toʻlagansan deb oʻylagandim» degan holatlarning oldini oladi va oilaning haqiqiy [[expense|xarajatlarini]] koʻrsatadi.",
            ru: "Договоритесь, кто за что платит: аренда или коммунальные услуги, базар, школа, транспорт, телефон. Запишите это, чтобы никому не держать в голове. Решите, что общее, а что остаётся личным: каждый взрослый может оставить себе немного денег, не отчитываясь за каждый сум. Понятные роли избавляют от «я думал, ты заплатил» и показывают настоящие [[expense|расходы]] семьи.",
            en: "Agree who pays for what: rent or utilities, the bazaar, school, transport, phone. Write it down so nobody has to keep it in their head. Decide what is shared and what stays personal — each adult can keep some money of their own without explaining every so‘m. Clear roles prevent the “I thought you had paid” moments and show the family's real [[expense|expenses]].",
          },
          {
            uz: "Kim aybdor ekani haqida emas, raqamlar haqida gaplashing. «Bu oy oziq-ovqatga koʻproq ketdi — nimani oʻzgartiramiz?» degan gap «Sen juda koʻp sarflaysan»dan ancha yaxshi ishlaydi. Qarzlar va katta xaridlar haqida keyin emas, oldindan ayting. Kimdir xato qilgan boʻlsa, rejani birga tuzating va oldinga yuring. Tinglash gapirish kabi muhim — ayniqsa bozor-oʻcharni qiladigan odamni.",
            ru: "Говорите о цифрах, а не о том, кто виноват. «В этом месяце на еду ушло больше — что изменим?» работает гораздо лучше, чем «Ты слишком много тратишь». Рассказывайте друг другу о долгах и крупных покупках до, а не после. Если кто-то ошибся, поправьте план вместе и идите дальше. Слушать так же важно, как говорить, — особенно того, кто ходит за покупками.",
            en: "Talk about numbers, not about who is to blame. “We spent more on food this month — what can we change?” works far better than “You spend too much.” Tell each other about debts and big purchases before they happen, not after. If someone made a mistake, fix the plan together and move on. Listening matters as much as talking — especially to the person who does the shopping.",
          },
          {
            uz: "Oyiga bir marta choy ustida yigirma daqiqa oʻtiring. Toʻrtta savol yetarli: nima kirdi, nima chiqdi, maqsadlarimizga qanchalik yaqinmiz va oldinda qanday katta xarajatlar bor — Navroʻz, maktab, Ramazon, toʻy. Maʼlum katta xarajatlar uchun har oy ozgina [[sinking-fund|maqsadli jamgʻarmaga]] ajrating. Suhbatni keyingi oy uchun bitta oʻzgarish bilan yakunlang. Qisqa va samimiy boʻlsin — shunda hamma yana kelishni xohlaydi.",
            ru: "Раз в месяц сядьте на двадцать минут за чаем. Хватит четырёх вопросов: что пришло, что ушло, насколько мы близки к целям и какие крупные расходы впереди — Навруз, школа, Рамадан, той. На известные крупные расходы откладывайте понемногу каждый месяц в [[sinking-fund|целевой фонд]]. Закончите одним изменением на следующий месяц. Пусть разговор будет коротким и дружелюбным — тогда в него захочется возвращаться.",
            en: "Once a month, sit down for twenty minutes over tea. Four questions are enough: what came in, what went out, how close are we to our goals, and what big costs are coming — Navruz, school, Ramadan, a to‘y. For known big costs, set a little aside every month in a [[sinking-fund|sinking fund]]. End with one change for next month. Keep it short and friendly, so everyone wants to come back.",
          },
          {
            uz: "Buning uchun Puldonda oila guruhi bor. Unda oilaviy hisoblar va oila [[budget|byudjeti]], umumiy maqsadlar, toʻyona daftari, bolalar uchun choʻntak puli va umumiy xaridlar roʻyxati bor. Har bir katta yoshli oʻz hisoblaridan qaysi birini koʻrsatishni oʻzi tanlaydi — shaxsiy pul shaxsiy qoladi. Hamma bir xil raqamlarni koʻrgani uchun oylik suhbat xotiradan emas, faktlardan boshlanadi.",
            ru: "Для этого в Puldon есть семейная группа: семейные счета и общий [[budget|бюджет]], общие цели, книга тоёны, карманные деньги детям и общий список покупок. Каждый взрослый сам выбирает, какими своими счетами делиться, — личные деньги остаются личными. Все видят одни и те же цифры, поэтому ежемесячный разговор начинается с фактов, а не с воспоминаний.",
            en: "Puldon has a family group for this. It holds household accounts and a family [[budget|budget]], shared goals, the to‘yona book, pocket money for children and a shared shopping list. Each adult chooses which of their own accounts to share — personal money stays personal. Because everyone sees the same numbers, the monthly talk starts from facts, not from memory.",
          },
        ],
        quiz: [
          {
            q: {
              uz: "Oiladagi pul suhbatiga qaysi gap koʻproq yordam beradi?",
              ru: "Какая фраза больше всего помогает семейному разговору о деньгах?",
              en: "Which sentence helps a family money talk most?",
            },
            options: [
              { uz: "«Sen doim juda koʻp sarflaysan.»", ru: "«Ты вечно тратишь слишком много.»", en: "“You always spend too much.”" },
              { uz: "«Oziq-ovqatga koʻproq ketdi — nimani oʻzgartiramiz?»", ru: "«На еду ушло больше — что изменим?»", en: "“We spent more on food — what can we change?”" },
              { uz: "«Keling, pul haqida gapirmaylik.»", ru: "«Давай не будем о деньгах.»", en: "“Let's not talk about money.”" },
            ],
            answer: 1,
            why: {
              uz: "Raqamlar va keyingi qadam haqidagi gap muammoni hal qiladi, ayblash esa faqat janjal chiqaradi.",
              ru: "Разговор о цифрах и следующем шаге решает проблемы, а поиск виноватых только ссорит.",
              en: "Talking about numbers and the next step solves problems, while blame only starts arguments.",
            },
          },
          {
            q: {
              uz: "Puldondagi oila guruhida katta yoshlining shaxsiy hisoblari bilan nima boʻladi?",
              ru: "Что происходит с личными счетами взрослого в семейной группе Puldon?",
              en: "In Puldon's family group, what happens to an adult's personal accounts?",
            },
            options: [
              { uz: "Har bir katta yoshli nimani koʻrsatishni oʻzi tanlaydi", ru: "Каждый взрослый сам выбирает, чем делиться", en: "Each adult chooses what to share" },
              { uz: "Hammasi avtomatik ravishda umumiy boʻladi", ru: "Всё автоматически становится общим", en: "Everything is shared automatically" },
              { uz: "Ularni faqat oila boshligʻi koʻradi", ru: "Их видит только глава семьи", en: "Only the head of the family sees them" },
            ],
            answer: 0,
            why: {
              uz: "Shaxsiy pul shaxsiy qoladi: oila qaysi hisoblarni koʻrishini har bir katta yoshli oʻzi hal qiladi.",
              ru: "Личные деньги остаются личными: каждый взрослый сам решает, какие счета видит семья.",
              en: "Personal money stays personal: each adult decides which accounts the family sees.",
            },
          },
          {
            q: {
              uz: "Oilaviy qisqa pul suhbatini qanchalik tez-tez oʻtkazish tavsiya qilinadi?",
              ru: "Как часто советуют проводить короткий семейный разговор о деньгах?",
              en: "How often is a short family money talk suggested?",
            },
            options: [
              { uz: "Yiliga bir marta", ru: "Раз в год", en: "Once a year" },
              { uz: "Har kuni kechqurun", ru: "Каждый вечер", en: "Every evening" },
              { uz: "Oyiga bir marta", ru: "Раз в месяц", en: "Once a month" },
            ],
            answer: 2,
            why: {
              uz: "Oyiga bir marta muammolarni vaqtida koʻrish uchun yetarli va suhbatni samimiy saqlash uchun yetarlicha qisqa.",
              ru: "Раз в месяц — достаточно часто, чтобы вовремя заметить проблемы, и достаточно редко, чтобы разговор оставался дружелюбным.",
              en: "Once a month is often enough to catch problems early and rare enough to keep the talk friendly.",
            },
          },
        ],
        tip: {
          uz: "Oyiga bir marta yigirma daqiqa ajrating: nima kirdi, nima chiqdi va keyingi oy uchun bitta oʻzgarish.",
          ru: "Раз в месяц уделите двадцать минут: что пришло, что ушло и одно изменение на следующий месяц.",
          en: "Once a month, take twenty minutes: what came in, what went out, and one change for next month.",
        },
      },
      {
        key: "family-toy",
        minutes: 3,
        title: {
          uz: "Qarzsiz toʻy",
          ru: "Той без долгов",
          en: "A to‘y without debt",
        },
        cards: [
          {
            uz: "Toʻy — oilaning eng katta xarajatlaridan biri va u kamdan-kam kutilmaganda keladi. Odatda bu haqda bir yil yoki undan ham oldin bilasiz. Bu vaqt — eng kuchli vositangiz: qancha erta boshlasangiz, har oy ajratiladigan summa shuncha kichik boʻladi. Kech boshlagan oilalar koʻpincha qarz olishga majbur boʻladi. Toʻy — oldindan maʼlum katta xarajat, shuning uchun uni [[sinking-fund|maqsadli jamgʻarma]] sifatida rejalang.",
            ru: "Той — один из самых крупных расходов семьи, и он редко приходит внезапно. Обычно о нём известно за год и раньше. Это время — ваш главный инструмент: чем раньше начнёте, тем меньше нужно откладывать каждый месяц. Семьи, которые начинают поздно, часто в итоге занимают. Той — известный крупный расход, поэтому планируйте его как [[sinking-fund|целевой фонд]].",
            en: "A to‘y is one of the biggest costs a family has, and it rarely comes as a surprise. Usually you know about it a year or more ahead. That time is your strongest tool: the earlier you start, the smaller the amount you need to set aside each month. Families who start late often end up borrowing. A to‘y is a known big cost, so plan it as a [[sinking-fund|sinking fund]].",
          },
          {
            uz: "Taxminni emas, haqiqiy xarajatlarni yozing: toʻyxona yoki hovli, dasturxon va osh, kiyim va sarpo, qarindoshlarga sovgʻalar, musiqa, suratga olish, transport. Mehmonlarni halol sanang. Yaqinda toʻy qilgan qarindoshlardan toʻy aslida qanchaga tushganini soʻrang — mayda narsalar tez yigʻiladi. Keyin kutilmagan holatlar uchun zaxira qoʻshing. Qogʻozdagi toʻliq roʻyxat — qarzsiz toʻyning birinchi qadami.",
            ru: "Запишите настоящие расходы, а не прикидку: зал или двор, угощение и плов, одежда и сарпо, подарки родственникам, музыка, фото, транспорт. Честно посчитайте гостей. Спросите родных, недавно проводивших той, во что он обошёлся на самом деле, — мелочи быстро складываются. Затем добавьте запас на неожиданности. Полный список на бумаге — первый шаг к тою без долгов.",
            en: "Write down the real costs, not a guess: the hall or courtyard, food and osh, clothes and sarpo, gifts for relatives, music, photos, transport. Count the guests honestly. Ask relatives who held a to‘y recently what it really cost — small items add up quickly. Then add a margin for surprises. A full list on paper is the first step to a to‘y without debt.",
          },
          {
            uz: "Hamma narsa eng kattasi boʻlishi shart emas. Oila boʻlib oʻtiring va siz uchun eng muhimini tanlang — balki bir necha kunlik bazmdan koʻra mazali dasturxon va kattalarning duosi. Kamroq mehmon, oddiyroq toʻyxona yoki ortiqcha marosimlarsiz ham ancha tejash mumkin. Yosh oilaning baxti toʻyxonaning kattaligiga bogʻliq emas, kamtarona toʻydan esa uyalmaslik kerak.",
            ru: "Не всё должно быть самым большим. Сядьте всей семьёй и выберите, что для вас важнее всего, — может быть, хорошее угощение и благословение старших, а не несколько дней праздника. Меньше гостей, зал попроще или меньше дополнительных церемоний сберегут много денег. Счастье молодой семьи не зависит от размера зала, и скромного тоя нечего стыдиться.",
            en: "Not everything has to be the biggest. Sit down as a family and choose what matters most to you — perhaps good food and the blessing of elders rather than several days of celebration. Fewer guests, a simpler hall or fewer extra events can save a great deal. The happiness of a young family does not depend on the size of the hall, and a modest to‘y is nothing to be ashamed of.",
          },
          {
            uz: "Umumiy summani toʻygacha qolgan oylar soniga boʻling — bu sizning oylik summangiz. Uni oylik tushgan zahoti, boshqa xarajatlardan oldin ajrating. Bayram uchun [[loan|kredit]] olmaslikka va [[nasiya|nasiyaga]] xarid qilmaslikka harakat qiling: toʻy bir kun davom etadi, toʻlovlar esa yillab, yosh oila esa hayotini qarz bilan boshlaydi. Pul yetmasa, rejani soddalashtiring yoki oʻzingizga koʻproq vaqt bering.",
            ru: "Разделите общую сумму на число месяцев до тоя — это ваша ежемесячная сумма. Откладывайте её сразу после зарплаты, до остальных трат. Старайтесь не брать [[loan|кредит]] и не покупать в [[nasiya|насию]] ради праздника: торжество длится день, выплаты — годами, а молодая семья начинает жизнь с долгов. Если денег не хватает, упростите план или дайте себе больше времени.",
            en: "Divide the total by the months left before the to‘y — that is your monthly amount. Set it aside right after payday, before other spending. Try not to take a [[loan|loan]] or buy on [[nasiya|nasiya]] for a celebration: the party lasts a day, the payments last for years, and the young couple starts their life with debt. If the money won't be enough, simplify the plan or give yourselves more time.",
          },
          {
            uz: "Toʻyona — mehmonlar olib keladigan va siz boshqalarga olib boradigan sovgʻalar — oʻzaro yordamning uzun zanjiri. Kim nima berganini va siz nima berganingizni yozib boring: shunda yaxshilikni adolatli qaytarasiz va kelgusi toʻyonalarni maʼlum xarajat sifatida rejalaysiz. Puldondagi oila guruhida buning uchun toʻyona daftari bor, toʻyning oʻzini esa «Katta xarajatlar»ga qoʻshsangiz, Puldon har oy qancha ajratishni koʻrsatadi.",
            ru: "Тоёна — подарки, которые приносят гости, и подарки, которые вы относите другим, — это длинная цепочка взаимопомощи. Записывайте, кто что подарил и что подарили вы, чтобы справедливо отвечать добром и планировать будущие тоёны как известный расход. Для этого в семейной группе Puldon есть книга тоёны, а сам той можно добавить в «Крупные расходы» — Puldon покажет, сколько откладывать каждый месяц.",
            en: "To‘yona — the gifts guests bring and the gifts you take to others — is a long chain of mutual help. Keep a record of who gave what and what you gave, so you can return kindness fairly and plan future to‘yona as a known cost. Puldon's family group has a to‘yona book for this, and you can add the to‘y itself to Big costs so Puldon shows how much to set aside each month.",
          },
        ],
        quiz: [
          {
            q: {
              uz: "Toʻy uchun oylik summani nima kichraytiradi?",
              ru: "Что уменьшает ежемесячную сумму на той?",
              en: "What makes the monthly amount for a to‘y smaller?",
            },
            options: [
              { uz: "Toʻyga yaqin qolganda kredit olish", ru: "Взять кредит ближе к дате", en: "Taking a loan close to the date" },
              { uz: "Erta jamgʻara boshlash", ru: "Начать копить заранее", en: "Starting to save early" },
              { uz: "Toʻyona sovgʻalarini kutish", ru: "Ждать подарков-тоёны", en: "Waiting for to‘yona gifts" },
            ],
            answer: 1,
            why: {
              uz: "Oylar qancha koʻp boʻlsa, har oy ajratiladigan ulush shuncha kichik boʻladi.",
              ru: "Чем больше месяцев в запасе, тем меньше доля, которую нужно откладывать каждый месяц.",
              en: "The more months you have, the smaller the share you need to set aside each month.",
            },
          },
          {
            q: {
              uz: "Nega bayram uchun qarz olmaslik kerak?",
              ru: "Почему лучше не брать кредит на праздник?",
              en: "Why avoid a loan for a celebration?",
            },
            options: [
              { uz: "Kredit toʻyni arzonlashtiradi", ru: "Кредит делает той дешевле", en: "It makes the to‘y cheaper" },
              { uz: "Mehmonlar koʻproq toʻyona olib keladi", ru: "Гости принесут больше тоёны", en: "Guests will bring more to‘yona" },
              { uz: "Bazm bir kun, toʻlovlar esa yillab davom etadi", ru: "Праздник длится день, а выплаты — годами", en: "The party lasts a day, but the payments last for years" },
            ],
            answer: 2,
            why: {
              uz: "Kredit foiz qoʻshadi va bayram tugaganidan keyin ham yosh oilani qarz bilan qoldiradi.",
              ru: "Кредит добавляет проценты и оставляет молодую семью с долгом ещё долго после праздника.",
              en: "A loan adds interest and leaves the young family in debt long after the celebration is over.",
            },
          },
          {
            q: {
              uz: "Toʻyona daftari nima uchun kerak?",
              ru: "Зачем нужна книга тоёны?",
              en: "What is the to‘yona book for?",
            },
            options: [
              { uz: "Berilgan va olingan sovgʻalarni yozib borish uchun", ru: "Записывать подаренное и полученное", en: "Recording gifts given and received" },
              { uz: "Eshik oldida mehmonlarni sanash uchun", ru: "Считать гостей у входа", en: "Counting guests at the door" },
              { uz: "Toʻyxona uchun toʻlash uchun", ru: "Оплачивать зал", en: "Paying for the hall" },
            ],
            answer: 0,
            why: {
              uz: "Kim nima berganini bilish yaxshilikni adolatli qaytarishga va kelgusi toʻyonalarni rejalashga yordam beradi.",
              ru: "Зная, кто что подарил, проще справедливо отвечать добром и планировать будущие тоёны.",
              en: "Knowing who gave what helps you return kindness fairly and plan future to‘yona.",
            },
          },
        ],
        tip: {
          uz: "Toʻy byudjetini qolgan oylarga boʻling va shu summani oylik tushgan zahoti ajrating.",
          ru: "Разделите бюджет тоя на оставшиеся месяцы и откладывайте эту сумму сразу после зарплаты.",
          en: "Divide the to‘y budget by the months left and set that amount aside right after payday.",
        },
        tryIt: {
          action: "bigcosts",
          label: { uz: "Katta xarajatlarni rejalash", ru: "Спланировать крупные расходы", en: "Plan big costs" },
        },
      },
      {
        key: "family-pocket",
        minutes: 3,
        title: {
          uz: "Choʻntak puli va uchta koʻzacha",
          ru: "Карманные деньги и три копилки",
          en: "Pocket money and the three jars",
        },
        cards: [
          {
            uz: "Muntazam [[pocket-money|choʻntak puli]] — bola oladigan eng yaxshi pul darslaridan biri. Kichik summa belgilangan kunda — haftada yoki oyda bir marta — kelsa, bola pul cheklangan ekanini va bir narsani tanlash boshqasidan voz kechish ekanini oʻrganadi. Belgilangan kun muhim: u bolaga reja tuzishga imkon beradi. Kichikdan boshlang va bola ulgʻaygani, masʼuliyat koʻrsatgani sari summani oshiring.",
            ru: "Регулярные [[pocket-money|карманные деньги]] — один из лучших денежных уроков для ребёнка. Когда небольшая сумма приходит в определённый день — раз в неделю или в месяц, — ребёнок узнаёт, что деньги ограничены и что выбрать одно — значит отказаться от другого. Постоянный день важен: он позволяет планировать. Начните с малого и увеличивайте сумму по мере того, как ребёнок растёт и проявляет ответственность.",
            en: "Regular [[pocket-money|pocket money]] is one of the best money lessons a child can get. When a small amount arrives on a fixed day — weekly or monthly — the child learns that money is limited and that choosing one thing means giving up another. A fixed day matters: it lets the child plan. Start small, and raise the amount as your child grows and shows responsibility.",
          },
          {
            uz: "Uchta koʻzacha tanlovni koʻrinadigan qiladi. «Sarflash» — hozirgi kichik narsalar uchun. «Jamgʻarish» — keyinroq kattaroq orzu uchun: koptok, kitob, velosiped. «Ehson» — boshqalarga yordam uchun: buvijonga sovgʻa, muhtoj doʻst, [[sadaqa|sadaqa]]. Puldonda choʻntak puli standart boʻyicha 55% «Sarflash», 30% «Jamgʻarish» va 15% «Ehson» koʻzachasiga boʻlinadi; bu nisbatni oilangiz va bolangiz yoshiga moslab oʻzgartirishingiz mumkin.",
            ru: "Три копилки делают выбор видимым. «Тратить» — на мелочи сейчас. «Копить» — на большое желание потом: мяч, книгу, велосипед. «Помогать» — для других: подарок бабушке, помощь другу, [[sadaqa|садака]]. В Puldon карманные деньги по умолчанию делятся так: 55% «Тратить», 30% «Копить» и 15% «Помогать»; пропорцию можно изменить под вашу семью и возраст ребёнка.",
            en: "Three jars make the choices visible. Spend is for small things now. Save is for a bigger wish later — a ball, a book, a bike. Give is for helping others: a gift for grandma, a friend in need, [[sadaqa|sadaqa]]. In Puldon, pocket money is split 55% Spend, 30% Save and 15% Give by default; you can change the split to suit your family and your child's age.",
          },
          {
            uz: "Bolangizga kichik xatolar qilishga imkon bering. Agar «Sarflash» koʻzachasi birinchi kuniyoq shirinlikka ketsa, uni toʻldirib bermang — keyingi choʻntak pulini kutsin. Hozir bitta muzqaymoq narxiga tushgan xato — keyinchalik qimmat xatolardan, masalan, qarzga qilingan [[impulse|oʻylamay xariddan]] asraydigan arzon dars. Xotirjam gaplashing: keyingi safar nima qilarding? Bola jamgʻarganda esa sabri uchun maqtang.",
            ru: "Позвольте ребёнку ошибаться по мелочи. Если вся копилка «Тратить» ушла на сладости в первый же день, не пополняйте её — пусть подождёт следующих карманных. Ошибка ценой в мороженое сейчас — дешёвый урок, который убережёт от дорогих потом, например от [[impulse|импульсивной покупки]] в кредит. Поговорите спокойно: что сделаешь иначе? А когда ребёнок копит, хвалите его за терпение.",
            en: "Let your child make small mistakes. If the whole Spend jar goes on sweets on the first day, don't top it up — let them wait for the next pocket money. A mistake that costs an ice cream now is a cheap lesson that protects against expensive ones later, like an [[impulse|impulse purchase]] on credit. Talk calmly: what would you do differently? And praise the waiting when your child saves.",
          },
          {
            uz: "Puldonda bolalar uchun ham darslar bor — «Bolalar uchun» kursi. «Oʻrgan va ol» orqali ota-ona dars uchun mukofot belgilashi mumkin. Bola darsni tugatsa — testdagi barcha javoblar toʻgʻri boʻlsa — mukofot darhol uning «Jamgʻarish» koʻzachasiga tushadi, sizga esa xabar keladi. Bu oʻqishni jamgʻarish bilan bogʻlaydi. Bolangiz yoshiga mos darslarni tanlang va keyin ular haqida birga gaplashing.",
            ru: "В Puldon есть уроки и для детей — курс «Для детей». В режиме «Учись и получай» родитель может назначить награду за урок. Когда ребёнок пройдёт его — все ответы теста верны, — награда сразу придёт в его копилку «Копить», а вам придёт сообщение. Так учёба связывается с накоплением. Выбирайте уроки по возрасту ребёнка и потом обсуждайте их вместе.",
            en: "Puldon has lessons for children too — the course “For children”. With “Learn and earn”, a parent can set a reward for a lesson. When the child finishes it, with every quiz answer right, the reward goes straight into their Save jar and you get a message. It links learning with saving. Choose lessons that suit your child's age, and talk about them together afterwards.",
          },
        ],
        quiz: [
          {
            q: {
              uz: "Bolangiz «Sarflash» koʻzachasini birinchi kuniyoq tugatdi. Nima koʻproq yordam beradi?",
              ru: "Ребёнок потратил всю копилку «Тратить» в первый же день. Что поможет больше всего?",
              en: "Your child spent the whole Spend jar on the first day. What helps most?",
            },
            options: [
              { uz: "Koʻzachani darhol toʻldirib berish", ru: "Сразу пополнить копилку", en: "Top the jar up straight away" },
              { uz: "Koʻzachalarni bir oyga olib qoʻyish", ru: "Забрать копилки на месяц", en: "Take the jars away for a month" },
              { uz: "Keyingi choʻntak pulini kuttirib, xotirjam gaplashish", ru: "Дать дождаться следующих карманных и спокойно поговорить", en: "Let them wait for the next pocket money and talk calmly" },
            ],
            answer: 2,
            why: {
              uz: "Bola oʻzi his qilgan kichik xato — arzon dars; uni qutqarib qoʻysangiz, dars yoʻqoladi.",
              ru: "Небольшая ошибка, которую ребёнок прочувствовал, — дешёвый урок; если его спасти, урок пропадёт.",
              en: "A small mistake the child feels is a cheap lesson; rescuing them takes the lesson away.",
            },
          },
          {
            q: {
              uz: "Puldonda uchta koʻzacha standart boʻyicha qanday boʻlinadi?",
              ru: "Как Puldon по умолчанию делит деньги по трём копилкам?",
              en: "What is Puldon's default split for the three jars?",
            },
            options: [
              { uz: "Sarflash 55%, Jamgʻarish 30%, Ehson 15%", ru: "Тратить 55%, Копить 30%, Помогать 15%", en: "Spend 55%, Save 30%, Give 15%" },
              { uz: "Hammasi «Sarflash»ga", ru: "Всё в «Тратить»", en: "Spend 100%" },
              { uz: "Jamgʻarish 50%, Ehson 50%", ru: "Копить 50%, Помогать 50%", en: "Save 50%, Give 50%" },
            ],
            answer: 0,
            why: {
              uz: "Puldon standart boʻyicha choʻntak pulini 55/30/15 nisbatda boʻladi, ota-ona esa buni oʻzgartirishi mumkin.",
              ru: "По умолчанию Puldon делит 55/30/15, а родители могут это изменить.",
              en: "By default Puldon splits pocket money 55/30/15, and parents can change it.",
            },
          },
          {
            q: {
              uz: "«Oʻrgan va ol»da mukofot qayerga tushadi?",
              ru: "Куда приходит награда в режиме «Учись и получай»?",
              en: "With “Learn and earn”, where does the reward go?",
            },
            options: [
              { uz: "«Sarflash» koʻzachasiga", ru: "В копилку «Тратить»", en: "Into the Spend jar" },
              { uz: "Bolaning «Jamgʻarish» koʻzachasiga", ru: "В копилку ребёнка «Копить»", en: "Into the child's Save jar" },
              { uz: "Ota-onaning hisobiga qaytib", ru: "Обратно на счёт родителя", en: "Back to the parent's account" },
            ],
            answer: 1,
            why: {
              uz: "Bola darsni barcha javoblari toʻgʻri holda tugatganda mukofot «Jamgʻarish» koʻzachasiga tushadi.",
              ru: "Когда ребёнок проходит урок со всеми верными ответами, награда приходит в копилку «Копить».",
              en: "When the child finishes the lesson with all answers right, the reward is paid into the Save jar.",
            },
          },
        ],
        tip: {
          uz: "Choʻntak pulini belgilangan kunda bering — oldindan maʼlum summa bolani reja tuzishga oʻrgatadi.",
          ru: "Давайте карманные в один и тот же день — предсказуемая сумма учит ребёнка планировать.",
          en: "Give pocket money on a fixed day — a predictable amount teaches a child to plan.",
        },
        tryIt: {
          action: "pocket",
          label: { uz: "Choʻntak pulini sozlash", ru: "Настроить карманные деньги", en: "Set up pocket money" },
        },
      },
    ],
  },

  // ───────────────────────────── 8. For children ─────────────────────────────
  {
    key: "kids",
    icon: "star",
    title: {
      uz: "Bolalar uchun",
      ru: "Для детей",
      en: "For children",
    },
    intro: {
      uz: "Pul haqida uchta oddiy dars: kerakli va xohlagan narsalar, biror narsaga jamgʻarish va ehson.",
      ru: "Три простых урока о деньгах: нужное и желанное, как копить на мечту и как делиться.",
      en: "Three simple lessons about money: needs and wants, saving for something, and giving.",
    },
    badge: {
      uz: "Yosh moliyachi",
      ru: "Юный финансист",
      en: "Young financier",
    },
    lessons: [
      {
        key: "kids-needs-wants",
        minutes: 2,
        kids: true,
        title: {
          uz: "Kerakli va xohlagan narsalar",
          ru: "Нужное и желанное",
          en: "Needs and wants",
        },
        cards: [
          {
            uz: "Baʼzi narsalar bizga kerak: ovqat, suv, issiq kiyim, uy, maktab kitoblari. Ularsiz hayot qiyin. Baʼzi narsalarni esa shunchaki xohlaymiz: muzqaymoq, yangi koptok, oʻyin, chiroyli stikerlar. Xohlagan narsalar yoqimli, lekin ularsiz ham yashasa boʻladi. Ikkalasi ham normal! Faqat qaysi biri qaysi ekanini bilish foydali — kattalar buni [[needs-wants|kerakli va xohlagan narsalar]] deyishadi.",
            ru: "Некоторые вещи нам нужны: еда, вода, тёплая одежда, дом, учебники. Без них жить трудно. А некоторые мы просто хотим: мороженое, новый мяч, игру, яркие наклейки. Желания — это приятно, но без них можно жить. И то и другое нормально! Просто полезно понимать, где что, — взрослые называют это [[needs-wants|нужное и желанное]].",
            en: "Some things we need: food, water, warm clothes, a home, books for school. Without them life is hard. Other things we just want: ice cream, a new ball, a game, shiny stickers. Wants are nice, but we can live without them. Both are fine! It's just useful to know which is which — grown-ups call this [[needs-wants|needs and wants]].",
          },
          {
            uz: "Mana oddiy sinov. Biror narsa olishdan oldin oʻzingdan soʻra: «Olmasam nima boʻladi?» Agar och qolsang, sovqotsang yoki uy vazifasini qila olmasang — bu kerakli narsa. Agar shunchaki biroz xafa boʻlsang — bu xohish. Eski oyoq kiyiming yirtilganda maktab uchun yangisi — kerakli. Chiroyli koʻringani uchun uchinchi juft krossovka — xohish.",
            ru: "Вот простая проверка. Прежде чем что-то купить, спроси себя: «Что будет, если я это не куплю?» Если ты останешься голодным, замёрзнешь или не сможешь сделать уроки — это нужное. Если просто немного расстроишься — это желание. Школьная обувь, когда старая порвалась, — нужное. Третья пара кроссовок, потому что они классные, — желание.",
            en: "Here is a simple test. Before you buy something, ask yourself: “What happens if I don't buy it?” If you would be hungry, cold or unable to do your homework, it's a need. If you would just feel a little sad, it's a want. School shoes when your old ones are torn — a need. A third pair of trainers because they look cool — a want.",
          },
          {
            uz: "Pul tugaydi, shuning uchun avval kerakli narsalar. Keyin xohishlaring orasidan tanlaysan — hammasini birdaniga olib boʻlmaydi va bu normal. Hatto kattalar ham tanlashga majbur! Biror narsani hoziroq juda xohlasang, bir kun kut. Ertaga ham xohlasang — bu haqiqiy orzu. Xohlamasang — demak, [[impulse|oʻylamay xariddan]] qutulding va puling oʻzingda qoldi.",
            ru: "Деньги заканчиваются, поэтому сначала — нужное. Потом выбираешь из желаний: всё сразу получить нельзя, и это нормально. Даже взрослым приходится выбирать! Если очень хочется чего-то прямо сейчас, подожди один день. Если завтра всё ещё хочется — это настоящее желание. Если нет — ты избежал [[impulse|импульсивной покупки]] и сохранил деньги.",
            en: "Money runs out, so needs come first. Then you choose among your wants — you can't have them all at once, and that's normal. Even grown-ups have to choose! When you really want something right now, wait one day. If you still want it tomorrow, it's a real wish. If not, you just skipped an [[impulse|impulse buy]] and kept your money.",
          },
          {
            uz: "Bunda [[pocket-money|choʻntak puling]] yordam beradi. «Sarflash» koʻzachasi — doʻstlar bilan muzqaymoq kabi kichik xohishlar uchun. Yangi koptok kabi kattaroq xohish uchun «Jamgʻarish» koʻzachasidan foydalan va biroz kut — buni keyingi darsda oʻrganasan. Biror narsa keraklimi yoki shunchaki xohishmi, bilmasang, ota-onangdan soʻra. Bu haqda gaplashish ham oʻrganishning bir qismi.",
            ru: "Тут помогут твои [[pocket-money|карманные деньги]]. Копилка «Тратить» — для маленьких желаний, например мороженого с друзьями. Для большого желания, вроде нового мяча, используй копилку «Копить» и немного подожди — как это делать, узнаешь в следующем уроке. А если не уверен, нужное это или желание, спроси родителей. Говорить об этом — тоже часть учёбы.",
            en: "Your [[pocket-money|pocket money]] can help. The Spend jar is for small wants, like an ice cream with friends. For a bigger want, like a new ball, use the Save jar and wait a little — you'll learn how in the next lesson. And if you're not sure whether something is a need or a want, ask your parents. Talking about it is part of learning.",
          },
        ],
        quiz: [
          {
            q: {
              uz: "Bulardan qaysi biri kerakli narsa?",
              ru: "Что из этого — нужное?",
              en: "Which of these is a need?",
            },
            options: [
              { uz: "Muzqaymoq", ru: "Мороженое", en: "An ice cream" },
              { uz: "Qish uchun issiq kurtka", ru: "Тёплая куртка на зиму", en: "A warm coat for winter" },
              { uz: "Yangi video oʻyin", ru: "Новая видеоигра", en: "A new video game" },
            ],
            answer: 1,
            why: {
              uz: "Issiq kurtka qishda sogʻligʻingni asraydi, qolganlari esa yoqimli xohishlar.",
              ru: "Тёплая куртка бережёт здоровье зимой, а остальное — приятные желания.",
              en: "A warm coat keeps you healthy in winter; the others are nice wants.",
            },
          },
          {
            q: {
              uz: "Sotib olishdan oldin oʻzingga qanday savol berish foydali?",
              ru: "Какой вопрос полезно задать себе перед покупкой?",
              en: "What is a good question to ask before buying?",
            },
            options: [
              { uz: "«Olmasam nima boʻladi?»", ru: "«Что будет, если я это не куплю?»", en: "“What happens if I don't buy it?”" },
              { uz: "«Doʻstlarimda bormi?»", ru: "«А у друзей такое есть?»", en: "“Do my friends have it?”" },
              { uz: "«Bu eng qimmatimi?»", ru: "«Это самое дорогое?»", en: "“Is it the most expensive one?”" },
            ],
            answer: 0,
            why: {
              uz: "Bu savol narsa keraklimi yoki shunchaki xohishmi, tez koʻrsatadi.",
              ru: "Этот вопрос быстро показывает, нужная это вещь или просто желание.",
              en: "This question quickly shows whether something is a need or a want.",
            },
          },
          {
            q: {
              uz: "Hozir bitta oʻyinchoqni juda xohlayapsan. Nima qilish aqlli?",
              ru: "Тебе очень хочется игрушку прямо сейчас. Как поступить разумно?",
              en: "You really want a toy right now. What's a smart idea?",
            },
            options: [
              { uz: "Tugab qolmasidan sotib olish", ru: "Купить, пока не разобрали", en: "Buy it before it's gone" },
              { uz: "Doʻstdan qarz olish", ru: "Занять денег у друга", en: "Borrow money from a friend" },
              { uz: "Bir kun kutib, yana oʻylab koʻrish", ru: "Подождать день и подумать ещё раз", en: "Wait one day and think again" },
            ],
            answer: 2,
            why: {
              uz: "Bir kun kutish bu haqiqiy orzumi yoki shunchaki «hoziroq xohlayman»mi, koʻrsatadi.",
              ru: "День ожидания показывает, настоящее ли это желание или просто «хочу прямо сейчас!».",
              en: "Waiting a day shows whether it's a real wish or just a quick “I want it now!”",
            },
          },
        ],
        tip: {
          uz: "Sotib olishdan oldin oʻzingdan soʻra: «Olmasam nima boʻladi?»",
          ru: "Перед покупкой спроси себя: «Что будет, если я это не куплю?»",
          en: "Before buying, ask yourself: “What happens if I don't buy it?”",
        },
        tryIt: {
          action: "pocket",
          label: { uz: "Koʻzachalarimni ochish", ru: "Открыть мои копилки", en: "Open my jars" },
        },
      },
      {
        key: "kids-saving",
        minutes: 2,
        kids: true,
        title: {
          uz: "Biror narsaga jamgʻarish",
          ru: "Копим на мечту",
          en: "Saving for something",
        },
        cards: [
          {
            uz: "Jamgʻarish — keyinroq kattaroq narsa olish uchun hozir pulning bir qismini saqlab qoʻyish. Avval maqsad tanla: futbol toʻpi, kitob yoki buvijonga sovgʻa. Maqsad jamgʻarishni qiziqarli qiladi, chunki nimani kutayotganingni bilasan. Uni chizib yoki yozib, koʻzing tushadigan joyga qoʻy. Aniq maqsad — ishning yarmi!",
            ru: "Копить — значит отложить часть денег сейчас, чтобы потом купить что-то большее. Сначала выбери цель: футбольный мяч, книгу или подарок бабушке. С целью копить интереснее, ведь ты знаешь, чего ждёшь. Нарисуй её или запиши и повесь на видное место. Понятная цель — уже половина дела!",
            en: "Saving means keeping some money now so you can buy something bigger later. First, choose a goal: a football, a book or a gift for grandma. A goal makes saving fun, because you know what you are waiting for. Draw it or write it down, and put it where you can see it. A clear goal is half the job!",
          },
          {
            uz: "Endi har hafta «Jamgʻarish» koʻzachangga ozgina sol. Sir shundaki: buni [[pocket-money|choʻntak pulini]] olishing bilan, birinchi boʻlib qil — oxirida qolganidan emas, chunki koʻpincha hech narsa qolmaydi. Kattalar buni [[pay-first|«avval oʻzingga toʻla»]] deyishadi. Maqsading har hafta jamgʻaradiganingdan oʻn barobar qimmat boʻlsa, unga oʻn haftada yetasan.",
            ru: "Теперь каждую неделю клади немного в копилку «Копить». Секрет в том, чтобы делать это сразу, как только получишь [[pocket-money|карманные деньги]], — а не из того, что останется в конце: часто не остаётся ничего. Взрослые называют это [[pay-first|«сначала заплати себе»]]. Если цель стоит в десять раз больше, чем ты откладываешь за неделю, ты дойдёшь до неё за десять недель.",
            en: "Now put a little into your Save jar every week. The trick: do it first, as soon as you get your [[pocket-money|pocket money]] — not with what is left at the end, because often nothing is left. Grown-ups call this [[pay-first|paying yourself first]]. If your goal costs ten times what you save each week, you will reach it in ten weeks.",
          },
          {
            uz: "Kutish uzoq tuyulishi mumkin — bu normal. Har hafta koʻzachang qanday oʻsayotganiga qara — sen maqsadga yaqinlashyapsan! Baʼzan kutayotganda oʻsha narsani endi xohlamasligingni tushunib qolasan. Bu ham yaxshi: pul baribir seniki va yaxshiroq maqsadga tayyor. Kutish nimani rostdan xohlashingni bilishga yordam beradi.",
            ru: "Ждать бывает долго — это нормально. Каждую неделю смотри, как растёт копилка, — ты всё ближе к цели! Иногда, пока ждёшь, понимаешь, что эта вещь тебе уже не нужна. Это тоже хорошо: деньги всё равно твои и готовы для цели получше. Ожидание помогает понять, чего ты хочешь на самом деле.",
            en: "Waiting can feel long, and that is normal. Each week, look at how your jar grows — you are getting closer! Sometimes, while you wait, you find out you don't want that thing anymore. That's fine too: the money is still yours, ready for a better goal. Waiting helps you discover what you really want.",
          },
          {
            uz: "Agar «Jamgʻarish» koʻzachasidan muzqaymoqqa ozgina olib qoʻysang, xafa boʻlma — keyingi haftadan yana boshla. Maqsadingga yetganingda xursand boʻl va ota-onangga koʻrsat! Keyin yangi maqsad tanla. Puldonda «Jamgʻarish» koʻzachang qanday oʻsayotganini koʻrasan. Ota-onang dars uchun mukofot qoʻysa, darsni tugatganingda u ham koʻzachangga tushadi.",
            ru: "Если ты взял немного из копилки «Копить» на мороженое — не расстраивайся, просто начни снова на следующей неделе. Когда дойдёшь до цели, порадуйся и покажи родителям! А потом выбери новую цель. В Puldon видно, как растёт твоя копилка «Копить». А если родители назначили награду за урок, то, пройдя его, ты тоже пополнишь копилку.",
            en: "If you take some money out of the Save jar for an ice cream, don't worry — just start again next week. When you reach your goal, celebrate and show your parents! Then pick a new goal. In Puldon you can watch your Save jar grow. And if your parents set a reward for a lesson, finishing it adds money to your Save jar too.",
          },
        ],
        quiz: [
          {
            q: {
              uz: "Jamgʻarishning birinchi qadami nima?",
              ru: "С чего начинается накопление?",
              en: "What is the first step in saving?",
            },
            options: [
              { uz: "Maqsad tanlash", ru: "Выбрать цель", en: "Choose a goal" },
              { uz: "Avval hamma pulni sarflash", ru: "Сначала всё потратить", en: "Spend everything first" },
              { uz: "Doʻstdan qarz olish", ru: "Занять у друга", en: "Borrow from a friend" },
            ],
            answer: 0,
            why: {
              uz: "Maqsad nimaga jamgʻarayotganingni aytadi va kutishni osonlashtiradi.",
              ru: "Цель подсказывает, на что ты копишь, и делает ожидание легче.",
              en: "A goal tells you what you're saving for and makes waiting easier.",
            },
          },
          {
            q: {
              uz: "«Jamgʻarish» koʻzachasiga pulni qachon solgan maʼqul?",
              ru: "Когда лучше всего класть деньги в копилку «Копить»?",
              en: "When is the best time to put money in your Save jar?",
            },
            options: [
              { uz: "Oxirida, agar biror narsa qolsa", ru: "В конце, если что-то останется", en: "At the end, if anything is left" },
              { uz: "Choʻntak pulini olishing bilan", ru: "Сразу, как получишь карманные", en: "As soon as you get pocket money" },
              { uz: "Faqat tugʻilgan kuningda", ru: "Только в день рождения", en: "Only on your birthday" },
            ],
            answer: 1,
            why: {
              uz: "Avval jamgʻarsang, pul sarflashni boshlashingdan oldin xavfsiz joyda boʻladi.",
              ru: "Если откладывать сначала, деньги в безопасности ещё до того, как начнёшь тратить.",
              en: "If you save first, the money is safe before you start spending.",
            },
          },
          {
            q: {
              uz: "Jamgʻarib yurding, lekin endi oʻsha narsani xohlamay qolding. Endi nima?",
              ru: "Ты копил, но эта вещь тебе больше не нужна. Что теперь?",
              en: "You've been saving, but now you don't want that thing anymore. What then?",
            },
            options: [
              { uz: "Pul yoʻqoladi", ru: "Деньги пропали", en: "The money is lost" },
              { uz: "Baribir sotib olish kerak", ru: "Всё равно нужно купить", en: "You must buy it anyway" },
              { uz: "Pulni yaxshiroq maqsad uchun saqlash", ru: "Оставить деньги для цели получше", en: "Keep the money for a better goal" },
            ],
            answer: 2,
            why: {
              uz: "Jamgʻarilgan pul seniki boʻlib qoladi — kutish nimani rostdan xohlashingni koʻrsatdi.",
              ru: "Накопленные деньги остаются твоими — ожидание помогло понять, чего ты хочешь на самом деле.",
              en: "Saved money stays yours — waiting helped you find out what you really want.",
            },
          },
        ],
        tip: {
          uz: "Choʻntak pulini olishing bilan avval «Jamgʻarish» koʻzachangga sol.",
          ru: "Сначала положи деньги в копилку «Копить» — сразу, как получишь карманные.",
          en: "Put money in your Save jar first, as soon as you get pocket money.",
        },
        tryIt: {
          action: "pocket",
          label: { uz: "Koʻzachalarimni ochish", ru: "Открыть мои копилки", en: "Open my jars" },
        },
      },
      {
        key: "kids-giving",
        minutes: 2,
        kids: true,
        title: {
          uz: "Ehson qilish",
          ru: "Делиться с другими",
          en: "Giving",
        },
        cards: [
          {
            uz: "Ehson qilish — bor narsangni boshqalar bilan baham koʻrish: pul, ovqat, vaqting yoki yordaming. Oʻzbekistonda oilalar qoʻshnilar bilan baham koʻradi, qarindoshlarga yordam beradi va muhtojlarga [[sadaqa|sadaqa]] beradi. Ehson boshqalarni xursand qiladi — sening ham koʻnglingni yayratadi. Mehribon odamlar uzoq esda qoladi.",
            ru: "Делиться — значит отдавать часть того, что у тебя есть: деньги, еду, время или помощь. В Узбекистане семьи делятся с соседями, помогают родным и дают [[sadaqa|садаку]] тем, кому трудно. Когда ты делишься, другие радуются — и тебе самому становится тепло на душе. Добрых людей долго помнят.",
            en: "Giving means sharing what you have with other people: money, food, your time or your help. In Uzbekistan, families share with neighbours, help relatives and give [[sadaqa|sadaqa]] to people in need. Giving makes others happy — and it makes you feel warm inside too. Kind people are remembered for a long time.",
          },
          {
            uz: "Puldonda [[pocket-money|choʻntak pulingning]] bir qismi «Ehson» koʻzachasiga tushadi. Bu — yordam berish yoki kimnidir xursand qilish uchun ajratgan puling. Buvijonga kichik sovgʻa olishing, yoʻlkira pulini yoʻqotgan doʻstingga yordam berishing yoki ota-onang bilan birga muhtoj odamga berishing mumkin. Qarorni sen qilasan — shunisi bilan u alohida qimmatli.",
            ru: "В Puldon часть твоих [[pocket-money|карманных денег]] идёт в копилку «Помогать». Это деньги, которые ты откладываешь, чтобы помочь или кого-то порадовать. Можно купить маленький подарок бабушке, выручить друга, который потерял деньги на проезд, или вместе с родителями помочь тому, кому это нужно. Решаешь ты — и в этом весь смысл.",
            en: "In Puldon, part of your [[pocket-money|pocket money]] goes into the Give jar. It's money you set aside to help or to make someone happy. You can buy a small gift for grandma, help a friend who lost his bus money, or — together with your parents — give to someone who needs it. You decide, and that's what makes it special.",
          },
          {
            uz: "Ehson uchun koʻp narsa shart emas. Gazagingni doʻsting bilan boʻlishish, qoʻshningga ogʻir sumkani koʻtarishga yordam berish, bobongga otkritka chizish, xafa boʻlgan odamga shirin soʻz aytish — bularning hammasi hisobga kiradi. Oʻzing tanlagan kichik sovgʻa oʻylamay olingan katta sovgʻadan qimmatliroq.",
            ru: "Чтобы делиться, много не нужно. Угостить друга своим перекусом, помочь соседке донести тяжёлую сумку, нарисовать открытку дедушке, сказать доброе слово тому, кому грустно, — всё это считается. Маленький подарок, который ты выбрал сам, значит больше, чем большой, купленный не думая.",
            en: "You don't need a lot to give. Sharing your snack with a friend, helping a neighbour carry a heavy bag, drawing a card for your grandpa, saying a kind word to someone who is sad — all of this counts. A small gift you chose yourself means more than a big one bought without thinking.",
          },
          {
            uz: "Chin koʻngildan ber. Bu bilan maqtanma va bergan narsangni odamlarning yuziga solma — bu ularni xafa qilishi mumkin. Evaziga biror narsa olish uchun emas, yordam berish uchun ber. Yordam qayerda kerakligini bilmasang, ota-onangdan soʻra: birga tanlaysizlar. Asta-sekin ehson butun umrlik yaxshi odatga aylanadi.",
            ru: "Делись с добрым сердцем. Не хвастайся и не напоминай людям, что ты им дал, — это может их обидеть. Помогай, потому что хочешь помочь, а не чтобы что-то получить взамен. Если не знаешь, кому нужна помощь, спроси родителей — выберете вместе. Понемногу это станет хорошей привычкой на всю жизнь.",
            en: "Give with a kind heart. Don't boast about it, and don't remind people what you gave them — that can hurt their feelings. Give because you want to help, not to get something back. If you're not sure where help is needed, ask your parents: you can choose together. Little by little, giving becomes a good habit for life.",
          },
        ],
        quiz: [
          {
            q: {
              uz: "«Ehson» koʻzachasi nima uchun?",
              ru: "Для чего копилка «Помогать»?",
              en: "What is the Give jar for?",
            },
            options: [
              { uz: "Oʻzingga shirinlik olish uchun", ru: "Покупать себе сладости", en: "Buying sweets for yourself" },
              { uz: "Yangi koptokka jamgʻarish uchun", ru: "Копить на новый мяч", en: "Saving for a new ball" },
              { uz: "Boshqalarga yordam berish yoki kimnidir xursand qilish uchun", ru: "Помогать другим или кого-то радовать", en: "Helping others or making someone happy" },
            ],
            answer: 2,
            why: {
              uz: "«Ehson» koʻzachasi — boshqa odamlarga yaxshilik qilish uchun ajratilgan pul.",
              ru: "Копилка «Помогать» — это деньги, отложенные на доброе дело для других.",
              en: "The Give jar is money set aside for kindness to other people.",
            },
          },
          {
            q: {
              uz: "Bulardan qaysi biri ham ehson hisoblanadi?",
              ru: "Что из этого тоже считается помощью другим?",
              en: "Which of these is also giving?",
            },
            options: [
              { uz: "Qoʻshningga ogʻir sumkani koʻtarishga yordam berish", ru: "Помочь соседке донести тяжёлую сумку", en: "Helping a neighbour carry a heavy bag" },
              { uz: "Hamma gazakni faqat oʻzingga olib qoʻyish", ru: "Оставить все перекусы себе", en: "Keeping all your snacks to yourself" },
              { uz: "Hammaga qanchalik yaxshi ekaningni aytish", ru: "Рассказывать всем, какой ты хороший", en: "Telling everyone how good you are" },
            ],
            answer: 0,
            why: {
              uz: "Ehson faqat pul emas — yordam va shirin soʻz ham hisobga kiradi.",
              ru: "Делиться можно не только деньгами — помощь и доброе слово тоже считаются.",
              en: "Giving isn't only money — help and kind words count too.",
            },
          },
          {
            q: {
              uz: "Qanday ehson qilish toʻgʻri?",
              ru: "Как правильно делиться?",
              en: "What is the kind way to give?",
            },
            options: [
              { uz: "Bergan narsangni odamlarga eslatib turish", ru: "Напоминать людям, что ты им дал", en: "Remind people what you gave them" },
              { uz: "Maqtanmasdan, chin koʻngildan berish", ru: "Давать от души и не хвастаться", en: "Give gladly, without boasting" },
              { uz: "Faqat evaziga biror narsa olsang berish", ru: "Давать, только если что-то получишь взамен", en: "Give only if you get something back" },
            ],
            answer: 1,
            why: {
              uz: "Yaxshi ehson maqtanmaydi, boshqani xafa qilmaydi va evaz kutmaydi.",
              ru: "Доброе дело не хвастается, не обижает других и не ждёт ничего взамен.",
              en: "Kind giving doesn't boast or hurt others, and it doesn't wait for something in return.",
            },
          },
        ],
        tip: {
          uz: "Kichik yaxshilik ham hisobga kiradi — boʻlishilgan gazak, yordam qoʻli yoki shirin soʻz.",
          ru: "Даже маленькая доброта считается — угощение, помощь или доброе слово.",
          en: "Even a small kindness counts — a shared snack, a helping hand or a kind word.",
        },
        tryIt: {
          action: "pocket",
          label: { uz: "Koʻzachalarimni ochish", ru: "Открыть мои копилки", en: "Open my jars" },
        },
      },
    ],
  },

  // ───────────────────────────── 9. Islamic finance basics (official sources only) ─────────────────────────────
  {
    key: "islamic",
    icon: "moon",
    official: true,
    title: {
      uz: "Islomiy moliya asoslari",
      ru: "Основы исламских финансов",
      en: "Islamic finance basics",
    },
    intro: {
      uz: "Ribo, zakot, fitr, fidya va sadaqa — faqat Oʻzbekiston musulmonlari idorasi va uning Fatvo markazi eʼlon qilgan manbalar asosida.",
      ru: "Риба, закят, фитр, фидья и садака — только по материалам Управления мусульман Узбекистана и его Центра фетв.",
      en: "Riba, zakat, fitr, fidya and sadaqa — based only on what the Muslim Board of Uzbekistan and its Fatwa Center publish.",
    },
    badge: {
      uz: "Halol moliya bilimdoni",
      ru: "Знаток халяльных финансов",
      en: "Halal finance expert",
    },
    lessons: [
      {
        key: "isl-riba",
        minutes: 3,
        title: {
          uz: "Ribo",
          ru: "Риба",
          en: "Riba",
        },
        cards: [
          {
            uz: "[[riba|Ribo]] — Islom man qilgan, qarz orqali olinadigan foyda. Oʻzbekiston musulmonlari idorasi Fatvo markazi buni aniq aytadi: pul berib, uni maʼlum bir qoʻshimcha bilan qaytarib olish — ribo, ribo esa harom. Ortiqchani «hadya» yoki «bonus» deb atash hukmni oʻzgartirmaydi. Fatvo markazi tushuntirishicha, bu taqiq savdo va qarz munosabatlarida tomonlarni zulm va adolatsizlikdan saqlaydi.",
            ru: "[[riba|Риба]] — выгода от займа, которую запрещает ислам. Центр фетв Управления мусульман Узбекистана объясняет просто: дать деньги и забрать их с заранее определённой прибавкой — это риба, а риба — харам. Если назвать прибавку «подарком» или «бонусом», суть не меняется. По словам Центра фетв, этот запрет защищает стороны торговли и займа от несправедливости.",
            en: "[[riba|Riba]] is the gain on lending that Islam forbids. The Fatwa Center of the Muslim Board of Uzbekistan puts it plainly: giving money and taking it back with a set addition is riba, and riba is haram. Calling the extra a “gift” or a “bonus” does not change it. The Fatwa Center explains that the ban protects both sides of trade and lending from injustice.",
          },
          {
            uz: "Fatvo markazi javoblarida aytilishicha, [[loan|qarz]] qaysi valyutada va qancha miqdorda berilgan boʻlsa, shunday qaytarilishi kerak, qarz berish evaziga esa hech qanday moddiy manfaat shart qilinmaydi. Soʻm bergan boʻlsangiz, oʻsha soʻmni olasiz — uning bugungi dollar qiymatini emas. Qarzga qoʻshib berish odat tusiga kirsa, qarzdor buni rozilik bilan bersa ham, ortiqchasi ribo hisoblanadi. Qarzdan maqsad — birovning ogʻirini yengil qilish.",
            ru: "В своих ответах Центр фетв говорит: [[loan|долг]] возвращается в той же валюте и в той же сумме, и никакая материальная выгода не может быть условием займа. Если вы одолжили сумы, вам возвращают те же сумы, а не их сегодняшнюю стоимость в долларах. Даже если прибавка к долгу стала привычкой и заёмщик даёт её охотно, она считается рибой. Цель займа — облегчить человеку трудность.",
            en: "In its answers the Fatwa Center says a [[loan|loan]] must come back in the same currency and the same amount, and no material benefit may be a condition of lending. If you lent so‘m, you get back the same so‘m — not their value in dollars today. Even when extra on a loan becomes a habit and the borrower offers it gladly, the extra counts as riba. The aim of lending is to ease someone's burden.",
          },
          {
            uz: "Fatvo markazi tanish odatlarni ham koʻrib chiqqan. Sinfdoshlar, doʻstlar yoki qarindoshlar bir-birining toʻyi yoki «gap» uchun maʼlum miqdorda pul yigʻib, uni qaytarishga kelishsa, bu sovgʻa emas, qarz hisoblanadi. Agar har bir ulush goʻsht narxiga bogʻlansa, keyingilar olganidan koʻproq soʻm qaytaradi — Fatvo markazi buni ribo deydi. Har kim bergan miqdorini qaytarib olishi kerak.",
            ru: "Центр фетв рассмотрел и привычные обычаи. Когда одноклассники, друзья или родственники собирают деньги друг другу на той или на «гап» с условием вернуть определённую сумму, это заём, а не подарок. Если каждая доля привязана к цене мяса, следующие участники возвращают больше сумов, чем получили, — и это, по словам Центра фетв, риба. Каждый должен получить обратно ту сумму, которую дал.",
            en: "The Fatwa Center has also looked at familiar customs. When classmates, friends or relatives collect money for each other's to‘y or for a “gap” with a fixed amount to be returned, that is a loan, not a gift. If each share is tied to the price of meat, later members return more so‘m than they received — and that, the Fatwa Center says, is riba. Each person should get back the amount they gave.",
          },
          {
            uz: "Har qanday foiz ham ribo emas. «Foiz» soʻzining oʻzi taqiqlanmagan: zakot — 2,5%, sheriklar foydani 50/50 boʻlishishi mumkin. Fatvo markazi aldov va ribo aralashmagan keshbekni joiz bonus, bankomatdagi kichik komissiyani esa xizmat haqqi deb tushuntirgan. Molni naqd narxidan qimmatroqqa [[nasiya|nasiyaga]] sotish ribo hisoblanmaydi, agar narx va muddat kelishuv paytida aniq belgilansa va kechikish uchun hech narsa qoʻshilmasa.",
            ru: "Не всякий процент — риба. Само слово «процент» не запрещено: закят — 2,5%, партнёры могут делить прибыль 50/50. Центр фетв назвал кешбэк без обмана и рибы допустимым бонусом, а небольшую комиссию банкомата — платой за услугу. Продажа товара в [[nasiya|насию]] дороже, чем за наличные, не является рибой, если цена и срок чётко определены при сделке и за просрочку ничего не добавляется.",
            en: "Not every percent is riba. The word “foiz” itself is not forbidden: zakat is 2.5%, and partners may share profit 50/50. The Fatwa Center has called cashback without deceit or riba a permissible bonus, and a small ATM fee a charge for a service. Selling goods on [[nasiya|nasiya]] for more than the cash price is not riba, if the price and term are fixed at the deal and nothing is added for late payment.",
          },
          {
            uz: "Bank mahsulotlari har xil, har bir shartnomaning tafsilotlari esa hal qiluvchi. Fatvo markazi har bir holatga alohida javob beradi: qoldiqqa [[interest|foiz]] hisoblaydigan karta haqida u pulni oy oxirigacha yechib olishni, baribir tushgan foizni esa savob umid qilmasdan sadaqa qilishni maslahat bergan. 2026-yildan qonun islomiy bank faoliyatiga ruxsat beradi, Markaziy bankning Islomiy moliya kengashini esa Musulmonlar idorasi mutaxassislari boshqaradi. Oʻz mahsulotingiz boʻyicha imomdan yoki Fatvo markazidan soʻrang.",
            ru: "Банковские продукты разные, и решают детали каждого договора. Центр фетв отвечает на каждый случай отдельно: о карте, которая начисляет [[interest|проценты]] на остаток, он посоветовал снимать деньги к концу месяца, а проценты, которые всё же пришли, отдать в качестве садаки, не надеясь на награду. С 2026 года закон разрешает исламский банкинг, а Советом по исламским финансам при Центральном банке руководят специалисты Управления мусульман. О своём продукте спросите имама или Центр фетв.",
            en: "Bank products differ, and the details of each contract decide. The Fatwa Center answers case by case: about a card that pays [[interest|interest]] on the balance, it advised taking the money off by the end of the month and giving away any interest credited anyway as sadaqa, without hoping for reward. Since 2026 the law allows Islamic banking, and the Central Bank's Islamic Finance Council is led by specialists of the Muslim Board. For your own product, ask an imam or the Fatwa Center.",
          },
        ],
        quiz: [
          {
            q: {
              uz: "Fatvo markazi riboni qanday taʼriflaydi?",
              ru: "Как Центр фетв описывает рибу?",
              en: "How does the Fatwa Center describe riba?",
            },
            options: [
              { uz: "«Foiz» soʻzini har qanday ishlatish", ru: "Любое употребление слова «процент»", en: "Any use of the word “percent”" },
              { uz: "Pul berib, uni maʼlum qoʻshimcha bilan qaytarib olish", ru: "Дать деньги и забрать их с заранее определённой прибавкой", en: "Lending money and taking it back with a set addition" },
              { uz: "Har qanday xizmat haqqi", ru: "Любая плата за услугу", en: "Any fee for a service" },
            ],
            answer: 1,
            why: {
              uz: "Pul berib, uni maʼlum qoʻshimcha bilan qaytarib olish — ortiqcha qanday atalmasin, ribo.",
              ru: "Дать деньги и забрать их с определённой прибавкой — это риба, как бы ни называлась прибавка.",
              en: "Giving money and taking it back with a set addition is riba, whatever the extra is called.",
            },
          },
          {
            q: {
              uz: "Doʻstlar toʻy uchun pul yigʻadi, har bir ulush 2 kg goʻsht narxiga bogʻlangan. Fatvo markazi nima deydi?",
              ru: "Друзья собирают деньги на той, каждая доля привязана к цене 2 кг мяса. Что говорит Центр фетв?",
              en: "Friends collect to‘y money, each share tied to the price of 2 kg of meat. What does the Fatwa Center say?",
            },
            options: [
              { uz: "Bu sovgʻa, shuning uchun istalgan miqdor boʻlaveradi", ru: "Это подарок, поэтому сумма может быть любой", en: "It's a gift, so any amount is fine" },
              { uz: "Goʻsht qimmatlasa, koʻproq qaytarish kerak", ru: "Если мясо подорожало, нужно вернуть больше", en: "Return more if meat gets dearer" },
              { uz: "Bu qarz: olingan miqdor qaytariladi, goʻshtga bogʻlash uni riboga aylantiradi", ru: "Это заём: возвращают полученную сумму, а привязка к мясу делает его рибой", en: "It's a loan: return the amount received; tying it to meat makes it riba" },
            ],
            answer: 2,
            why: {
              uz: "Qaytarish sharti bilan yigʻilgan pul qarzdir, qarz esa qanday berilgan boʻlsa, shunday qaytariladi.",
              ru: "Деньги, собранные с условием возврата, — это заём, а заём возвращается в той сумме, в какой был дан.",
              en: "Money collected with a duty to return it is a loan, and a loan comes back in the amount given.",
            },
          },
          {
            q: {
              uz: "Muayyan bank kartasi yoki omonat haqida ishonchingiz komil emas. Nima qilish kerak?",
              ru: "Вы не уверены насчёт конкретной банковской карты или вклада. Что делать?",
              en: "You're not sure about a specific bank card or deposit. What should you do?",
            },
            options: [
              { uz: "Aynan shu shartnoma haqida imomdan yoki Fatvo markazidan soʻrash", ru: "Спросить имама или Центр фетв именно о вашем договоре", en: "Ask an imam or the Fatwa Center about your exact contract" },
              { uz: "Mahsulot nomiga qarab hal qilish", ru: "Решить по названию продукта", en: "Decide by the product's name" },
              { uz: "Foizli mahsulotlarning hammasi bir xil deb hisoblash", ru: "Считать, что все продукты с процентом одинаковы", en: "Assume all products with a percent are alike" },
            ],
            answer: 0,
            why: {
              uz: "Fatvo markazi har bir holatga alohida javob beradi, chunki shartnoma tafsilotlari hal qiluvchi.",
              ru: "Центр фетв отвечает на каждый случай отдельно, потому что решают детали договора.",
              en: "The Fatwa Center answers case by case, because the details of the contract decide.",
            },
          },
        ],
        tip: {
          uz: "Qarz qanday berilgan boʻlsa, shunday qaytadi — oʻsha valyutada, oʻsha miqdorda, ortiqchasiz.",
          ru: "Долг возвращается таким, каким был дан: в той же валюте, в той же сумме, без прибавки.",
          en: "A loan comes back as it was given — same currency, same amount, no extra.",
        },
        tryIt: {
          action: "islamic",
          label: { uz: "Islomiy moliya boʻlimi", ru: "Раздел исламских финансов", en: "Islamic finance section" },
        },
        sources: [
          { title: "Fatwa Center, Muslim Board of Uzbekistan — Q&A “Pulni hadya qilib koʻpaytirib olishning hukmi” (lending money back with a set addition is riba)", url: "https://fatvo.uz/uz/answers/39rh67b47lr0owt", date: "2026-11-17" },
          { title: "Fatwa Center, Muslim Board of Uzbekistan — Q&A “Moliya” (why riba is forbidden: injustice between the parties)", url: "https://fatvo.uz/uz/answers/ns038352sfc2z1j", date: "2026-11-17" },
          { title: "Fatwa Center, Muslim Board of Uzbekistan — Q&A “Qarzni ortigʻi bilan qaytarish odati” (any loan that brings benefit is riba, even by habit)", url: "https://fatvo.uz/uz/answers/31cq8c3h96eugdx", date: "2026-11-17" },
          { title: "Fatwa Center, Muslim Board of Uzbekistan — Q&A “Dollar kursiga qarab berilgan qarzni qaytarish” (same currency, same amount)", url: "https://fatvo.uz/uz/answers/14s4qqu9n6m09sb", date: "2026-11-17" },
          { title: "Fatwa Center, Muslim Board of Uzbekistan — Q&A “Toʻyga pul yigʻish haqida” (to‘y money circles are loans; tying them to meat is riba)", url: "https://fatvo.uz/uz/answers/w8dg4yxn55eey52", date: "2026-11-17" },
          { title: "Fatwa Center, Muslim Board of Uzbekistan — Q&A “Ribo” (a “gap” is a loan; no extra and no benefit as a condition)", url: "https://fatvo.uz/uz/answers/327a8989283u2j4", date: "2026-11-17" },
          { title: "Fatwa Center, Muslim Board of Uzbekistan — Q&A “Keshbek olish halolmi?” (the word “percent” is not forbidden; cashback)", url: "https://fatvo.uz/uz/answers/jclj5z3sfqty5xg", date: "2026-11-17" },
          { title: "Fatwa Center, Muslim Board of Uzbekistan — Q&A on the 1% ATM fee (a service charge)", url: "https://fatvo.uz/uz/answers/xlt600838y2ic81", date: "2026-11-17" },
          { title: "Fatwa Center, Muslim Board of Uzbekistan — Q&A “Molni ustiga narx qoʻyib, boʻlib toʻlashga sotish mumkinmi?” (instalment sales)", url: "https://fatvo.uz/uz/answers/a522642rnba8036", date: "2026-11-17" },
          { title: "Fatwa Center, Muslim Board of Uzbekistan — Q&A “Ribo” (interest paid on a card balance)", url: "https://fatvo.uz/uz/answers/w1jtf6law30ur8e", date: "2026-11-17" },
          { title: "Muslim Board of Uzbekistan (muslim.uz) — the law of 27 March 2026 introducing Islamic banking", url: "https://muslim.uz/uz/e/post/48036-banklar-va-mikromoliya-tashkilotlari-o-z-faoliyatini-islomiy-bank-faoliyatiga-o-zgartirishi-mumkin", date: "2026-11-17" },
          { title: "Kun.uz — the Central Bank sets up its Islamic Finance Council (chair and deputy from the Muslim Board of Uzbekistan)", url: "https://kun.uz/news/2026/07/15/markaziy-bank-huzurida-islomiy-moliya-kengashi-tashkil-etildi-348cb8", date: "2026-11-17" },
        ],
      },
      {
        key: "isl-zakat",
        minutes: 3,
        title: {
          uz: "Zakot: kim, qachon, qancha",
          ru: "Закят: кто, когда, сколько",
          en: "Zakat: who, when, how much",
        },
        cards: [
          {
            uz: "[[zakat|Zakot]] — Islomning besh farzidan biri, moliyaviy ibodat. Oʻzbekiston musulmonlari idorasi Fatvo markazi tushuntirishicha, u asliy hojatlaridan ortiqcha boyligi [[nisab|nisobga]] yetgan va bir qamariy yil oʻtgach ham shu miqdorda saqlanib turgan balogʻatga yetgan, hur musulmonga farz boʻladi. Asliy hojatlar hisobga olinmaydi: yashab turgan uy, uy jihozlari, kiyim-kechak, minib yurgan mashina, kasb asboblari, oila uchun saqlangan oziq-ovqat.",
            ru: "[[zakat|Закят]] — один из пяти столпов ислама, финансовое поклонение. По разъяснению Центра фетв Управления мусульман Узбекистана, он обязателен для совершеннолетнего свободного мусульманина, чьё имущество сверх основных нужд достигло [[nisab|нисаба]] и сохраняется спустя полный лунный год. Основные нужды не учитываются: дом, в котором вы живёте, мебель, одежда, машина, на которой ездите, рабочие инструменты, продукты для семьи.",
            en: "[[zakat|Zakat]] is one of the five pillars of Islam — a financial act of worship. According to the Fatwa Center of the Muslim Board of Uzbekistan, it is obligatory for an adult, free Muslim whose wealth beyond basic needs reaches the [[nisab|nisab]] and is still there a full lunar year later. Basic needs are not counted: the home you live in, furniture, clothes, the car you use, tools of your trade, food kept for the family.",
          },
          {
            uz: "Nimalar hisoblanadi: naqd pul va bank hisoblaridagi mablagʻ, oltin va kumush (taqinchoqlar ham), sotish uchun olingan tijorat mollari, boshqalarga bergan qarzlaringiz. Oʻzingiz toʻlashingiz kerak boʻlgan qarzlar ayirib tashlanadi. Zakot faqat nisobdan ortgan qismdan emas, jami summaning qirqdan biri — 2,5% miqdorida beriladi. Fatvo markazining bir javobida bir yil turgan 500 million soʻmdan 12,5 million soʻm zakot chiqadi. Uy olish uchun yigʻilayotgan pul ham hisobga kiradi.",
            ru: "Что учитывается: наличные и деньги на банковских счетах, золото и серебро (в том числе украшения), товары, купленные для торговли, и деньги, которые вам должны. Ваши собственные долги вычитаются. Закят — одна сороковая, то есть 2,5%, от всей суммы, а не только от части сверх нисаба. В одном ответе Центра фетв с 500 миллионов сумов, пролежавших год, закят — 12,5 миллиона сумов. Накопления на будущий дом тоже учитываются.",
            en: "What counts: cash and money in bank accounts, gold and silver (jewellery too), goods bought for trade, and money other people owe you. Debts you owe are subtracted. Zakat is one-fortieth — 2.5% — of the whole amount, not only of the part above the nisab. In one Fatwa Center answer, 500 million so‘m held for a year means 12.5 million so‘m of zakat. Savings for a future house count as well.",
          },
          {
            uz: "Milodiy 2026 / hijriy 1447-yil Ramazoni uchun Fatvo markazi zakot nisobini taxminan 85 gramm 585 probali oltin qiymatidan kelib chiqib 100 000 000 soʻm qilib belgiladi — bozorlarimizda eng koʻp tarqalgan oltin shu. Miqdor oltin narxiga bogʻliq, shuning uchun u har yili qayta eʼlon qilinadi va yil davomida oʻzgarishi mumkin. Puldonning islomiy moliya boʻlimida joriy yil uchun rasmiy miqdor koʻrsatiladi, xohlasangiz, oʻz miqdoringizni ham kiritishingiz mumkin.",
            ru: "На Рамадан 2026 года (1447 г. х.) Центр фетв установил нисаб в 100 000 000 сумов — по стоимости примерно 85 г золота 585-й пробы, самого распространённого на наших рынках. Сумма следует за ценой золота, поэтому её объявляют заново каждый год, и в течение года она может меняться. В разделе исламских финансов Puldon показана официальная сумма на текущий год, а при желании можно ввести свою.",
            en: "For Ramadan 2026 (1447 AH) the Fatwa Center set the nisab at 100 000 000 so‘m, based on the value of about 85 g of 585-proof gold — the gold most common in our markets. Because it follows the gold price, the figure is announced again every year and may change during the year. Puldon's Islamic finance section shows the official figure for the current year, and you can still enter your own.",
          },
          {
            uz: "Zakot boyligingiz ilk bor nisobga yetgan kundan boshlab toʻliq [[hawl|qamariy yil]] (354 kun) oʻtganda farz boʻladi. Fatvo markazi mutaxassislari tushuntirishicha, u Ramazonga bogʻliq emas, garchi koʻpchilik barakasi uchun Ramazonda bersa ham. Mablagʻ yil davomida kamayib tursa-yu, yil boshida va oxirida nisob miqdorida boʻlsa, zakot baribir farz. Uni uzrsiz kechiktirish gunoh, ajratayotganda yoki berayotganda esa zakot niyati qilinadi.",
            ru: "Закят становится обязательным, когда прошёл полный [[hawl|лунный год]] (354 дня) с того дня, как имущество впервые достигло нисаба. Специалисты Центра фетв поясняют: он не привязан к Рамадану, хотя многие дают его в Рамадан ради благодати. Если в течение года сумма опускалась, но в начале и в конце года была не меньше нисаба, закят всё равно обязателен. Откладывать его без причины — грех, а намерение закята делают, когда выделяют или отдают его.",
            en: "Zakat is due when a full lunar year ([[hawl|hawl]], 354 days) has passed since your wealth first reached the nisab. Fatwa Center specialists explain that it is not tied to Ramadan, though many people give in Ramadan for its blessing. If the amount dips during the year but is at the nisab at the start and the end, zakat is still due. Delaying it without an excuse is a sin, and the intention of zakat is made when you set it aside or give it.",
          },
          {
            uz: "Kimga beriladi? Qurʼoni karim (Tavba surasi, 60-oyat) asosida Fatvo markazi bugun quyidagilarni sanaydi: faqirlar, miskinlar, zakot yigʻuvchilar, qarzini toʻlasa puli nisobdan kamayib qoladigan qarzdorlar, Alloh yoʻlidagilar (asosan muhtoj boʻlib qolgan hojilar) va yoʻlda qolganlar. Masalan, boylarga, ota-ona va bobo-momolarga, farzand va nabiralarga, er yoki xotinga zakot berilmaydi. Muhtoj aka-uka, opa-singil va boshqa qarindoshlardan boshlash afzal. Alohida holatlar boʻyicha imomdan yoki Fatvo markazidan soʻrang.",
            ru: "Кому даётся? На основе Корана (сура ат-Тауба, 60) Центр фетв называет сегодня: бедных, неимущих, сборщиков закята, должников, у которых после уплаты долга остаётся меньше нисаба, находящихся на пути Аллаха (в основном нуждающихся паломников) и путников, оставшихся без средств. Не дают закят, например, богатым, родителям, дедушкам и бабушкам, детям и внукам, мужу или жене. Лучше начинать с нуждающихся братьев, сестёр и других родственников. По особым случаям спросите имама или Центр фетв.",
            en: "Who receives it? Based on the Qur'an (at-Tawba, 60), the Fatwa Center lists today: the poor, the destitute, zakat collectors, debtors whose debts leave them below the nisab, those in the path of Allah (mainly pilgrims in need) and stranded travellers. It is not given, for example, to the rich, to your parents and grandparents, your children and grandchildren, or your spouse. Starting with needy brothers, sisters and other relatives is better. For special cases, ask an imam or the Fatwa Center.",
          },
        ],
        quiz: [
          {
            q: {
              uz: "Zakot nimaning 2,5 foizi?",
              ru: "Закят — это 2,5% от чего?",
              en: "Zakat is 2.5% of what?",
            },
            options: [
              { uz: "Faqat nisobdan ortgan qismning", ru: "Только от части сверх нисаба", en: "Only the part above the nisab" },
              { uz: "Faqat hamyondagi naqd pulning", ru: "Только от наличных в кошельке", en: "Only the cash in your wallet" },
              { uz: "Nisobga yetib, bir qamariy yil oʻtgan jami zakot molining", ru: "От всего закятного имущества, достигшего нисаба, после лунного года", en: "All zakatable wealth, once it has reached the nisab and a lunar year has passed" },
            ],
            answer: 2,
            why: {
              uz: "Nisob — faqat chegara; unga yetgach, zakot jami summadan beriladi.",
              ru: "Нисаб — лишь порог; когда он достигнут, закят дают со всей суммы.",
              en: "The nisab is only the threshold; once it's reached, zakat is due on the whole amount.",
            },
          },
          {
            q: {
              uz: "Bulardan qaysi biri zakot hisobiga kirmaydi?",
              ru: "Что из этого не учитывается при закяте?",
              en: "Which of these is not counted for zakat?",
            },
            options: [
              { uz: "Yashab turgan uyingiz", ru: "Дом, в котором вы живёте", en: "The home you live in" },
              { uz: "Bank hisobidagi jamgʻarma", ru: "Сбережения на банковском счёте", en: "Savings in a bank account" },
              { uz: "Sotish uchun olingan mollar", ru: "Товары, купленные для продажи", en: "Goods bought for trade" },
            ],
            answer: 0,
            why: {
              uz: "Yashab turgan uy — asliy hojat, asliy hojatlar esa hisobga olinmaydi.",
              ru: "Дом, в котором вы живёте, — основная нужда, а основные нужды не учитываются.",
              en: "The home you live in is a basic need, and basic needs are not counted.",
            },
          },
          {
            q: {
              uz: "Zakotni albatta Ramazonda berish kerakmi?",
              ru: "Обязательно ли давать закят в Рамадан?",
              en: "Must zakat be given in Ramadan?",
            },
            options: [
              { uz: "Ha, faqat Ramazonda", ru: "Да, только в Рамадан", en: "Yes, only in Ramadan" },
              { uz: "Yoʻq — nisobga yetgandan keyin bir qamariy yil oʻtganda farz boʻladi", ru: "Нет — он обязателен, когда с достижения нисаба прошёл лунный год", en: "No — it's due when a lunar year has passed since reaching the nisab" },
              { uz: "Faqat nisob oshgan yili", ru: "Только если нисаб вырос", en: "Only if the nisab goes up" },
            ],
            answer: 1,
            why: {
              uz: "Zakot sizning qamariy yilingizga bogʻliq; Ramazon — shart emas, balki koʻpchilik tanlaydigan vaqt.",
              ru: "Закят следует вашему лунному году; Рамадан — не условие, а время, которое многие выбирают.",
              en: "Zakat follows your own lunar year; Ramadan is a popular time to give, not a condition.",
            },
          },
        ],
        tip: {
          uz: "Boyligingiz nisobga yetgan hijriy sanani yozib qoʻying — zakot bir toʻliq qamariy yildan keyin farz boʻladi.",
          ru: "Запишите хиджрийскую дату, когда имущество достигло нисаба: закят обязателен через полный лунный год.",
          en: "Note the Hijri date your wealth reached the nisab — zakat is due a full lunar year later.",
        },
        tryIt: {
          action: "islamic",
          label: { uz: "Zakot kalkulyatori", ru: "Калькулятор закята", en: "Zakat calculator" },
        },
        sources: [
          { title: "Fatwa Center, Muslim Board of Uzbekistan — 2026 zakat, fitr and fidya amounts (nisab 100 000 000 so‘m from ≈85 g of 585 gold; 2.5%)", url: "https://fatvo.uz/uz/fatwas/39a19a3c-1572-4a44-8719-03e192770449", date: "2026-11-17" },
          { title: "Muslim Board of Uzbekistan (muslim.uz) — “2026 yil uchun zakot, fitr va fidya miqdori”", url: "https://muslim.uz/uz/e/post/46019-2026-yil-uchun-zakot-fitr-va-fidya-miqdori", date: "2026-11-17" },
          { title: "Fatwa Center (fatvo.uz) — commentary on the 2026 figures, linked from muslim.uz (what counts, debts subtracted, why 585 gold, figure may change)", url: "https://telegra.ph/shar%D2%B3-02-17", date: "2026-11-17" },
          { title: "Fatwa Center, Muslim Board of Uzbekistan — Q&A “Kimlar zakot beradi” (conditions; basic needs not counted)", url: "https://fatvo.uz/uz/answers/613ce85f-f5f5-4954-bf7f-7c74563a7245", date: "2026-11-17" },
          { title: "Muslim Board of Uzbekistan (muslim.uz) — “Zakotga doir fatvolar” (one-fortieth after a lunar year; delay is a sin; intention)", url: "https://muslim.uz/uz/e/post/37907-zakotga-doir-fatvolar", date: "2026-11-17" },
          { title: "Muslim Board of Uzbekistan (muslim.uz) — “Zakotga oid fatvolar” (the 354-day year; dips during the year)", url: "https://muslim.uz/uz/e/post/37891-zakotga-oid-fatvolar", date: "2026-11-17" },
          { title: "Fatwa Center, Muslim Board of Uzbekistan — Q&A “Zakot nisobdan beriladimi yoki umumiy mablagʻdanmi?” (2.5% of the whole amount)", url: "https://fatvo.uz/uz/answers/tdhnr5fbp4tb88j", date: "2026-11-17" },
          { title: "Fatwa Center, Muslim Board of Uzbekistan — Q&A “Uy olish uchun yigʻilayotgan puldan zakot beriladimi” (savings for a house count)", url: "https://fatvo.uz/uz/answers/76epv51b3d97aaa", date: "2026-11-17" },
          { title: "Kursiv — Fatwa Center specialists: zakat is not tied to Ramadan", url: "https://uz.kursiv.media/uz/2026-03-10/zakotni-ramazon-oyida-berish-shartmi/", date: "2026-11-17" },
          { title: "Fatwa Center, Muslim Board of Uzbekistan (muslim.uz) — “Zakot kimlarga beriladi va kimlarga berilmaydi?”", url: "https://muslim.uz/uz/e/post/15486-zakot-kimlarga-beriladi-va-kimlarga-berilmaydi", date: "2026-11-17" },
          { title: "Fatwa Board, Muslim Board of Uzbekistan (muslim.uz) — “Zakot berishni kimdan boshlagan afzal?” (relatives first)", url: "https://muslim.uz/uz/e/post/20962-dolzarb-savolga-aniq-javob-zakot-berishni-kimdan-boshlagan-afzal", date: "2026-11-17" },
        ],
      },
      {
        key: "isl-fitr-fidya",
        minutes: 3,
        title: {
          uz: "Fitr va fidya: bu yilgi miqdorlar",
          ru: "Фитр и фидья: суммы этого года",
          en: "Fitr and fidya: this year's amounts",
        },
        cards: [
          {
            uz: "[[fitr|Fitr sadaqasi]] Ramazon oxirida beriladi: muhtojlar hayitni xursandchilik bilan oʻtkazsin va roʻzadagi kichik kamchiliklar toʻldirilsin. Fatvo markazi tushuntirishicha, hanafiy mazhabida u asliy hojatlardan ortiqcha [[nisab|nisob]] miqdoridagi mol-mulkka ega hur musulmonga vojib; molning oʻsuvchi yoki tijorat uchun boʻlishi shart emas. Uni oʻzingiz va voyaga yetmagan farzandlaringiz uchun — Ramazonning har kuni uchun emas, har bir jon uchun bir marta berasiz.",
            ru: "[[fitr|Фитр-садака]] даётся в конце Рамадана, чтобы нуждающиеся радостно встретили праздник и чтобы восполнить мелкие упущения в посте. В ханафитском мазхабе, как поясняет Центр фетв, она обязательна (ваджиб) для свободного мусульманина, у которого есть имущество на уровне [[nisab|нисаба]] сверх основных нужд; расти или быть товаром оно не обязано. Её дают за себя и за малолетних детей — один раз на человека, а не за каждый день Рамадана.",
            en: "[[fitr|Fitr sadaqa]] is given at the end of Ramadan, so that people in need can celebrate Eid and small faults in the fast are made up. In the Hanafi school, the Fatwa Center explains, it is required (vojib) of a free Muslim who owns wealth at the [[nisab|nisab]] level beyond basic needs; the wealth need not be growing or for trade. You give it for yourself and your young children — once per person, not for each day of Ramadan.",
          },
          {
            uz: "Qachon va kimga? Fitr sadaqasi Ramazon hayiti kuni tong otganda vojib boʻladi, lekin uni Ramazon kirishi bilan bersa ham boʻladi. Eng yaxshisi — hayit namozidan oldin berish. Bera olmay qolgan boʻlsangiz, u zimmangizda qoladi — keyin bering. Fitr zakot olishga haqli muhtoj musulmonlarga beriladi; oʻz ota-onangiz, farzandlaringiz, er yoki xotiningizga, shuningdek, masjid qurilishi yoki umumiy xayriyaga berilmaydi.",
            ru: "Когда и кому? Фитр становится обязательным на рассвете дня Ураза-байрама, но отдать его можно уже с начала Рамадана. Лучше всего — до праздничной молитвы. Если не успели, обязанность остаётся — отдайте позже. Фитр дают нуждающимся мусульманам, тем же, кто может получать закят; не своим родителям, детям, мужу или жене и не на строительство мечети или общую благотворительность.",
            en: "When and to whom? Fitr becomes due at dawn on the day of Eid al-Fitr, but it may be given from the start of Ramadan. It is best given before the Eid prayer. If you missed it, it is still owed — give it later. Fitr goes to Muslims in need, the same people who may receive zakat; not to your own parents, children or spouse, and not to mosque building or general charity.",
          },
          {
            uz: "2026-yil uchun miqdorlar. Milodiy 2026 / hijriy 1447-yil Ramazoni uchun Fatvo markazi fitr sadaqasini har bir jon uchun besh mahsulotdan biri yoki uning qiymati qilib belgiladi: taxminan 2 kg bugʻdoy — 10 000 soʻm; 2 kg bugʻdoy uni — 12 000; 4 kg arpa — 20 000; 2 kg mayiz — 110 000; 4 kg xurmo — 200 000 soʻm. Har kim imkoniyatiga qarab ulardan birini tanlaydi va fitr niyatida muhtojga beradi.",
            ru: "Суммы на 2026 год. На Рамадан 2026 года (1447 г. х.) Центр фетв установил фитр-садаку на человека как один из пяти продуктов или его стоимость: около 2 кг пшеницы — 10 000 сумов; 2 кг пшеничной муки — 12 000; 4 кг ячменя — 20 000; 2 кг изюма — 110 000; 4 кг фиников — 200 000 сумов. Каждый выбирает один вариант по своим возможностям и отдаёт нуждающемуся с намерением фитра.",
            en: "The amounts for 2026. For Ramadan 2026 (1447 AH) the Fatwa Center set fitr sadaqa per person as one of five products or its value: about 2 kg of wheat — 10 000 so‘m; 2 kg of wheat flour — 12 000; 4 kg of barley — 20 000; 2 kg of raisins — 110 000; 4 kg of dates — 200 000 so‘m. Each person chooses one according to their means and gives it to someone in need with the intention of fitr.",
          },
          {
            uz: "[[fidya|Fidya]] roʻzani umuman tuta olmaydiganlar uchun: keksaligi sababli roʻza tutishga quvvati yetmaydigan qariyalar va tuzalishiga umid boʻlmagan surunkali bemorlar. Bir kunlik fidya fitr sadaqasi miqdoriga teng — oʻsha besh variant. U Ramazon kirgach, birdaniga yoki har kuni boʻlib, bir yoki bir necha muhtojga beriladi. Vaqtincha bemorlar, musofirlar, roʻza tuta olmagan homilador yoki emizikli ayollar fidya bermaydi — qolgan kunlarni keyin qazo tutadi.",
            ru: "[[fidya|Фидья]] — для тех, кто совсем не может поститься: пожилых, которым не позволяют силы из-за возраста, и людей с хронической болезнью без надежды на выздоровление. Фидья за один день равна сумме фитра — те же пять вариантов. Её дают после наступления Рамадана, сразу за весь месяц или по дням, одному или нескольким нуждающимся. Временно больные, путники, беременные или кормящие, которые не могут поститься, фидью не дают — они восполняют дни позже.",
            en: "[[fidya|Fidya]] is for those who cannot fast at all: elderly people too weak to fast because of age, and people with a long-term illness who are not expected to recover. One day's fidya equals the fitr amount — the same five options. It is given once Ramadan has begun, all at once or day by day, to one or several people in need. People ill for a while, travellers, and pregnant or nursing women who can't fast don't give fidya — they make up the days later.",
          },
          {
            uz: "Miqdorlar har yili oʻzgaradi. Har Ramazondan oldin Fatvo markazi bozor narxlari asosida yangi miqdorlarni eʼlon qiladi; muslim.uz dagi izohda ular Toshkent bozorlaridagi narxlarga asoslangani, viloyatlar esa oʻz bozor narxlariga qarab belgilashi aytilgan. Puldonning islomiy moliya boʻlimi joriy yil uchun rasmiy miqdorlarni koʻrsatadi, oilangiz uchun fitrni va kunlar boʻyicha fidyani hisoblaydi — oʻz miqdoringizni ham kiritishingiz mumkin.",
            ru: "Суммы меняются каждый год. Перед каждым Рамаданом Центр фетв объявляет новые цифры по рыночным ценам; в пояснении на muslim.uz сказано, что они рассчитаны по ценам ташкентских рынков, а регионы определяют их по своим ценам. Раздел исламских финансов Puldon показывает официальные суммы на текущий год, считает фитр на семью и фидью по дням — и вы можете ввести свою сумму.",
            en: "The amounts change every year. Before each Ramadan the Fatwa Center announces new figures based on market prices; an explainer on muslim.uz notes that they are based on Tashkent market prices and that regions set them by their own prices. Puldon's Islamic finance section shows the official figures for the current year and works out fitr for your household and fidya by days — and you can enter your own amount.",
          },
        ],
        quiz: [
          {
            q: {
              uz: "Fitr sadaqasi qanday hisoblanadi?",
              ru: "Как считается фитр-садака?",
              en: "How is fitr sadaqa counted?",
            },
            options: [
              { uz: "Har bir jon uchun bir marta — oʻzingiz va yosh farzandlaringiz uchun", ru: "Один раз на человека — за себя и малолетних детей", en: "Once per person — for yourself and your young children" },
              { uz: "Ramazonning har bir kuni uchun", ru: "За каждый день Рамадана", en: "Once for every day of Ramadan" },
              { uz: "Oila qanchalik katta boʻlmasin, bir marta", ru: "Один раз на семью, какой бы большой она ни была", en: "Once per household, whatever its size" },
            ],
            answer: 0,
            why: {
              uz: "Fitr kunlar boʻyicha emas, jon boshiga beriladi — Fatvo markazining javobida shunday deyilgan.",
              ru: "Фитр дают за каждого человека, а не за каждый день — так прямо сказано в ответе Центра фетв.",
              en: "Fitr is given per person, not per day — a Fatwa Center answer says so directly.",
            },
          },
          {
            q: {
              uz: "Fitr sadaqasini qachon berish kerak?",
              ru: "Когда нужно отдать фитр?",
              en: "When should fitr be given?",
            },
            options: [
              { uz: "Keyingi Ramazongacha istalgan vaqtda", ru: "В любое время до следующего Рамадана", en: "Any time before the next Ramadan" },
              { uz: "Faqat hayit namozidan keyin", ru: "Только после праздничной молитвы", en: "Only after the Eid prayer" },
              { uz: "Hayit namozidan oldin; Ramazon boshidan bersa ham boʻladi", ru: "До праздничной молитвы; можно с начала Рамадана", en: "Before the Eid prayer; from the start of Ramadan is fine" },
            ],
            answer: 2,
            why: {
              uz: "Uni hayit namozidan oldin bergan afzal, Ramazon kirishi bilan bersa ham boʻladi.",
              ru: "Лучше отдать его до праздничной молитвы, а можно и с самого начала Рамадана.",
              en: "It's best given before the Eid prayer, and it may be given from the start of Ramadan.",
            },
          },
          {
            q: {
              uz: "Roʻza oʻrniga kim fidya beradi?",
              ru: "Кто даёт фидью вместо поста?",
              en: "Who gives fidya instead of fasting?",
            },
            options: [
              { uz: "Ishda band boʻlgan har kim", ru: "Любой, кто занят на работе", en: "Anyone who is busy at work" },
              { uz: "Roʻza tuta olmaydigan juda keksalar va surunkali bemorlar", ru: "Очень пожилые и хронически больные, которые не могут поститься", en: "The very elderly and the chronically ill who can't fast" },
              { uz: "Qisqa safardagi musofirlar", ru: "Путники в короткой поездке", en: "Travellers on a short trip" },
            ],
            answer: 1,
            why: {
              uz: "Fidya roʻzani umuman tuta olmaydiganlar uchun; musofir va vaqtincha bemorlar kunlarni keyin qazo tutadi.",
              ru: "Фидья — для тех, кто совсем не может поститься; путники и временно больные восполняют дни позже.",
              en: "Fidya is for those who cannot fast at all; travellers and the temporarily ill make up the days later.",
            },
          },
        ],
        tip: {
          uz: "Fitrni hayit namozidan oldin bering — oʻzingiz va har bir yosh farzandingiz uchun bir martadan.",
          ru: "Отдайте фитр до праздничной молитвы — за себя и за каждого малолетнего ребёнка по одному разу.",
          en: "Give fitr before the Eid prayer — once for yourself and once for each young child.",
        },
        tryIt: {
          action: "islamic",
          label: { uz: "Fitr va fidya", ru: "Фитр и фидья", en: "Fitr and fidya" },
        },
        sources: [
          { title: "Fatwa Center, Muslim Board of Uzbekistan — 2026 zakat, fitr and fidya amounts (five products; one day's fidya = fitr; before the Eid prayer)", url: "https://fatvo.uz/uz/fatwas/39a19a3c-1572-4a44-8719-03e192770449", date: "2026-11-17" },
          { title: "Muslim Board of Uzbekistan (muslim.uz) — “2026 yil uchun zakot, fitr va fidya miqdori”", url: "https://muslim.uz/uz/e/post/46019-2026-yil-uchun-zakot-fitr-va-fidya-miqdori", date: "2026-11-17" },
          { title: "Fatwa Center (fatvo.uz) — commentary on the 2026 figures, linked from muslim.uz (who gives fitr; who gives fidya and who makes up days)", url: "https://telegra.ph/shar%D2%B3-02-17", date: "2026-11-17" },
          { title: "Fatwa Center, Muslim Board of Uzbekistan — Q&A “Fitr sadaqasi qanday ado qilinadi?” (who, when, to whom)", url: "https://fatvo.uz/uz/answers/c0zv5550e995adr", date: "2026-11-17" },
          { title: "Fatwa Center, Muslim Board of Uzbekistan — Q&A “Fitr sadaqasi haqida” (per person, not per day)", url: "https://fatvo.uz/uz/answers/6fq9749z7ao9r44", date: "2026-11-17" },
          { title: "Fatwa Center, Muslim Board of Uzbekistan (muslim.uz) — “Fitr sadaqani bermagan edim” (a missed fitr is still owed)", url: "https://muslim.uz/uz/e/post/46521-fitr-sadaqani-bermagan-edim", date: "2026-11-17" },
          { title: "Fatwa Center, Muslim Board of Uzbekistan (muslim.uz) — “Fidya sadaqasini kimlar beradi?”", url: "https://muslim.uz/uz/e/post/4030-fidya-sadaqasini-kimlar-beradi", date: "2026-11-17" },
          { title: "Fatwa Center, Muslim Board of Uzbekistan — Q&A “Zakotni umumiy xayriya fondlarga oʻtkazsak boʻladimi?” (fitr and fidya not to general charity)", url: "https://fatvo.uz/uz/answers/o45z7m22whjw687", date: "2026-11-17" },
          { title: "Muslim Board of Uzbekistan (muslim.uz) — explainer “Fitr sadaqasi: kimlar nima uchun va kimlarga, qachon va qancha miqdorda beradi?” (Tashkent prices; regions)", url: "https://muslim.uz/uz/e/post/4066-fitr-sadaqasi-kimlar-nima-uchun-va-kimlarga-qachon-va-qancha-miqdorda-beradi-2", date: "2026-11-17" },
        ],
      },
      {
        key: "isl-sadaqa",
        minutes: 3,
        title: {
          uz: "Sadaqa va ehson",
          ru: "Садака и эхсан",
          en: "Sadaqa and ehson",
        },
        cards: [
          {
            uz: "[[zakat|Zakot]], fitr va fidya — miqdori va kimga berilishi belgilangan farz va vojib sadaqalar. [[sadaqa|Sadaqa]] soʻzi esa ixtiyoriy xayr-ehsonni ham anglatadi: u istalgan vaqtda, istalgan miqdorda beriladi. Oʻzbekiston musulmonlari idorasining muslim.uz portalida sadaqa va ehson soʻzlari shunday xayrli ishlar uchun yonma-yon ishlatiladi: muhtojlarga yordam, odamlarni taomlantirish, qarindosh va qoʻshnilarga koʻmak.",
            ru: "[[zakat|Закят]], фитр и фидья — обязательные виды садаки с установленными суммами и получателями. А словом [[sadaqa|садака]] называют и добровольную милостыню: её дают в любое время и в любом размере. На портале Управления мусульман muslim.uz слова «садака» и «эхсан» употребляются рядом для таких добрых дел: помощь нуждающимся, угощение людей, поддержка родных и соседей.",
            en: "[[zakat|Zakat]], fitr and fidya are required giving, with set amounts and set recipients. [[sadaqa|Sadaqa]] is also the word for voluntary charity: given at any time, in any amount. On the Muslim Board's portal muslim.uz, sadaqa and ehson are used side by side for this kind of giving — helping people in need, feeding others, supporting relatives and neighbours.",
          },
          {
            uz: "Muslim.uz portalidagi maqolalar uch narsani taʼkidlaydi. Sadaqa halol kasbdan boʻlishi kerak. U katta boʻlishi shart emas: bir dona xurmo ham sadaqa, berishga hech narsa boʻlmasa — shirin soʻz. Va u uydan boshlanadi: avval oʻz oilangiz, keyin qarindoshlar, keyin boshqalar — ehtiyojlaringizdan ortganidan beriladi. Ular keltirgan hadisda sadaqa molni kamaytirmasligi aytilgan.",
            ru: "Статьи на портале muslim.uz подчёркивают три вещи. Садака должна быть из халяльного заработка. Она не обязана быть большой: даже один финик — садака, а если дать нечего — доброе слово. И она начинается с дома: сначала своя семья, потом родственники, потом остальные — из того, что остаётся сверх ваших нужд. В приводимом там хадисе сказано, что садака не уменьшает имущества.",
            en: "Articles on muslim.uz stress three things. Sadaqa should come from halal earnings. It doesn't need to be big: even one date counts, and when there is nothing to give, a kind word. And it starts at home — first your own family, then relatives, then others, giving from what is left after your needs. A hadith they quote says that sadaqa does not reduce wealth.",
          },
          {
            uz: "Ixlos bilan bering va ozor bermang. Fatvo markazi sadaqa va ehson faqat Alloh roziligi uchun qilinadigan ibodat ekanini eslatadi. U ehsonni layk yoki izohlar soniga bogʻlashdan va bergan narsani minnat qilishdan ogohlantirgan (Baqara surasi, 264-oyat). Qurʼonda sadaqani oshkora berish yaxshi, kambagʻallarga pinhona berish esa yanada yaxshi ekani aytilgan (Baqara surasi, 271-oyat); baʼzan oshkora berish boshqalarga oʻrnak boʻladi.",
            ru: "Давайте искренне и не причиняйте обиды. Центр фетв напоминает: садака и эхсан — поклонение, совершаемое только ради довольства Аллаха. Он предостерёг от того, чтобы привязывать благотворительность к числу лайков или комментариев и попрекать людей тем, что вы дали (сура аль-Бакара, 264). В Коране сказано, что давать открыто — хорошо, а тайно давать бедным — ещё лучше (аль-Бакара, 271); иногда открытая помощь служит хорошим примером.",
            en: "Give sincerely and don't hurt. The Fatwa Center reminds us that sadaqa and ehson are worship done only for Allah's pleasure. It warned against tying charity to the number of likes or comments, and against reminding people of what you gave (al-Baqara, 264). The Qur'an says giving openly is good, and giving secretly to the poor is better (al-Baqara, 271); sometimes giving openly sets a good example.",
          },
          {
            uz: "Yaxshilikning koʻrinishlari koʻp. Fatvo markazi tushuntirishicha, muhtojga hech qanday manfaat koʻzlamay [[loan|qarz]] berish — qarzi hasana — ulugʻ savobli ish, qiynalayotgan qarzdorga muhlat berish esa sadaqa kabi hisoblanadi. Bir farqni yodda tuting: zakot, fitr, fidya va nazrlar ularga haqli kishilarning qoʻliga yetishi kerak; ularni umumiy xayriya fondiga oʻtkazib boʻlmaydi, faqat fond vakil sifatida ularni haqdorlarga alohida yetkazsa, mumkin.",
            ru: "У доброты много форм. Центр фетв поясняет: дать в [[loan|долг]] нуждающемуся, не ища никакой выгоды, — карзи хасана — дело с большой наградой, а отсрочка должнику, которому тяжело, засчитывается как садака. Важное отличие: закят, фитр, фидья и обеты должны дойти до тех, кому они положены; их нельзя просто перечислить в общий благотворительный фонд, разве что фонд как ваш представитель отдельно передаёт их таким людям.",
            en: "Kindness has many forms. The Fatwa Center explains that a [[loan|loan]] to someone in need without seeking any gain — qarzi hasana — carries great reward, and giving more time to a debtor who is struggling counts like sadaqa. One difference to remember: zakat, fitr, fidya and vows must reach the people entitled to them; they can't simply go into a general charity fund, unless the fund acts as your agent and passes them on to those people.",
          },
          {
            uz: "Muntazam ehson rejalashtirilsa, osonroq boʻladi. Puldonning islomiy moliya boʻlimida sadaqa, ehson, hadya, nazr va boshqa xayrlar alohida toifalarda yuritiladi, oylik sadaqa maqsadini qoʻyish va bu yil qancha berganingizni koʻrish mumkin. Bu maʼlumotlar shaxsiy: oila yoki doʻstlar guruhlariga koʻrsatilmaydi. Manbalar eslatganidek, eng muhimi — ehsonning kattaligi emas, ixlos va halol mablagʻ.",
            ru: "Регулярно помогать проще, когда это запланировано. В разделе исламских финансов Puldon садака, эхсан, хадия, назр и другие пожертвования ведутся в отдельных категориях, можно поставить месячную цель садаки и видеть, сколько вы отдали в этом году. Это личное: семейным и дружеским группам не показывается. Как напоминают источники, главное — не размер пожертвования, а искренность и халяльные деньги.",
            en: "Regular giving is easier when it's planned. In Puldon's Islamic finance section, sadaqa, ehson, hadya, nazr and other giving are kept in their own categories; you can set a monthly sadaqa goal and see how much you have given this year. It is private: never shown to your family or friends groups. As the sources remind us, what matters is not the size of the gift but sincerity and halal money.",
          },
        ],
        quiz: [
          {
            q: {
              uz: "Ixtiyoriy sadaqa zakotdan nimasi bilan farq qiladi?",
              ru: "Чем добровольная садака отличается от закята?",
              en: "How is voluntary sadaqa different from zakat?",
            },
            options: [
              { uz: "U aynan 2,5% boʻlishi shart", ru: "Она должна быть ровно 2,5%", en: "It must be exactly 2.5%" },
              { uz: "Uni istalgan vaqtda, istalgan miqdorda berish mumkin", ru: "Её можно давать в любое время и в любом размере", en: "It can be given at any time, in any amount" },
              { uz: "Uni faqat Ramazonda berish mumkin", ru: "Её можно давать только в Рамадан", en: "It may only be given in Ramadan" },
            ],
            answer: 1,
            why: {
              uz: "Zakotning belgilangan miqdori va vaqti bor, ixtiyoriy sadaqada esa bular yoʻq.",
              ru: "У закята есть установленные размер и срок, а у добровольной садаки их нет.",
              en: "Zakat has a set rate and time; voluntary sadaqa has neither.",
            },
          },
          {
            q: {
              uz: "Fatvo markazi «layk»larga bogʻlangan ehson haqida nima deydi?",
              ru: "Что говорит Центр фетв о благотворительности, привязанной к «лайкам»?",
              en: "What does the Fatwa Center say about charity tied to “likes”?",
            },
            options: [
              { uz: "Bu ixlosga zid — Alloh roziligi uchun, bunday shartlarsiz bering", ru: "Это против искренности — давайте ради Аллаха, без таких условий", en: "It goes against sincerity — give for Allah's pleasure, without such conditions" },
              { uz: "U savobni ikki baravar oshiradi", ru: "Она удваивает награду", en: "It doubles the reward" },
              { uz: "Onlayn ehsonda bu majburiy", ru: "Для онлайн-пожертвований это обязательно", en: "It's required when giving online" },
            ],
            answer: 0,
            why: {
              uz: "Sadaqa — Alloh roziligi uchun ibodat; uni odamlarning eʼtiboriga bogʻlash savobni yoʻqotish xavfini tugʻdiradi.",
              ru: "Садака — поклонение ради Аллаха; если привязать её к вниманию людей, можно потерять награду.",
              en: "Sadaqa is worship for Allah's pleasure; tying it to people's attention risks losing its reward.",
            },
          },
          {
            q: {
              uz: "Zakotni shunchaki umumiy xayriya fondiga oʻtkazsa boʻladimi?",
              ru: "Можно ли просто перечислить закят в общий благотворительный фонд?",
              en: "Can zakat simply be sent to a general charity fund?",
            },
            options: [
              { uz: "Ha, istalgan fondga", ru: "Да, в любой фонд", en: "Yes, to any fund" },
              { uz: "Faqat masjid qurilishiga", ru: "Только на строительство мечети", en: "Only to build a mosque" },
              { uz: "Faqat fond vakil sifatida uni haqdorlarga yetkazsa", ru: "Только если фонд как ваш представитель передаёт его тем, кому он положен", en: "Only if the fund acts as your agent and passes it to those entitled" },
            ],
            answer: 2,
            why: {
              uz: "Zakot unga haqli kishilarning qoʻliga yetishi kerak; fond uni faqat sizning vakilingiz sifatida yetkaza oladi.",
              ru: "Закят должен дойти до тех, кому он положен; фонд может передать его только как ваш представитель.",
              en: "Zakat must reach the people entitled to it; a fund can only pass it on as your agent.",
            },
          },
        ],
        tip: {
          uz: "Kichik sadaqa ham sadaqa — halol puldan, ixlos bilan bering va hech qachon minnat qilmang.",
          ru: "Даже маленькая садака — садака: давайте из халяльных денег, искренне и никогда не попрекайте.",
          en: "Even a small sadaqa counts — give from halal money, sincerely, and never remind anyone of it.",
        },
        tryIt: {
          action: "islamic",
          label: { uz: "Ehson toifalari", ru: "Категории пожертвований", en: "Giving categories" },
        },
        sources: [
          { title: "Fatwa Center, Muslim Board of Uzbekistan — Q&A “Layk va izoh qoldirish sharti bilan ehson qilish” (sincerity; no conditions; no reminding)", url: "https://fatvo.uz/uz/answers/m61n7qlca336fi2", date: "2026-11-17" },
          { title: "Fatwa Center, Muslim Board of Uzbekistan — Q&A “Qarz berish fazilati va uning hukmi” (qarzi hasana; more time for a debtor)", url: "https://fatvo.uz/uz/answers/81yhl0cm808jwd4", date: "2026-11-17" },
          { title: "Fatwa Center, Muslim Board of Uzbekistan — Q&A “Zakotni umumiy xayriya fondlarga oʻtkazsak boʻladimi?” (required giving must reach those entitled)", url: "https://fatvo.uz/uz/answers/o45z7m22whjw687", date: "2026-11-17" },
          { title: "Muslim Board of Uzbekistan (muslim.uz) — “Sadaqangiz hujjat boʻladi” (open and secret giving; sadaqa does not reduce wealth)", url: "https://muslim.uz/uz/e/post/45569-sadaqangiz-hujjat-bo-ladi", date: "2026-11-17" },
          { title: "Muslim Board of Uzbekistan (muslim.uz) — “Muhtojlarga yordam berish, xayr-ehson qilish, saxovatli boʻlishning hikmati” (halal earnings; even a date; start with family)", url: "https://muslim.uz/uz/e/post/20858-muhtojlarga-yordam-berish-xayr-ehson-qilish-saxovatli-bo-lishning-hikmati", date: "2026-11-17" },
          { title: "Muslim Board of Uzbekistan (muslim.uz) — “Hatto xurmo boʻlagi bilan boʻlsada, doʻzaxdan saqlaning” (a kind word; no reminding, no hurt)", url: "https://muslim.uz/uz/e/post/36922-hatto-hurmo-bo-lagi-bilan-bo-lsada-do-zaxdan-saqlaning", date: "2026-11-17" },
        ],
      },
    ],
  },
];
