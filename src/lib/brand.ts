export type Lang = 'uz' | 'ru' | 'en';
export const LANGS: Lang[] = ['uz', 'ru', 'en'];

/**
 * The app's name and bot texts per language.
 * Uzbek uses the new Latin alphabet (Ö ö, Ğ ğ, Ş ş, Ç ç; "ng" unchanged), written directly — not converted.
 * Bot texts are used by "Connect bot": description ≤ 512 characters, short description ≤ 120.
 */
export const BRAND = {
  uz: {
    appName: 'Puldon',
    tagline: 'Şaxsiy moliya — Telegram içida',
    menuButton: 'Puldon',
  },
  ru: {
    appName: 'Пулдон',
    tagline: 'Личные финансы — прямо в Telegram',
    menuButton: 'Пулдон',
  },
  en: {
    appName: 'Puldon',
    tagline: 'Personal finance, right inside Telegram',
    menuButton: 'Puldon',
  },
} as const satisfies Record<Lang, Record<string, string>>;

/** Picks the language from a header like "ru-RU,ru;q=0.9,en;q=0.8". Uzbek is the default. */
export function pickLang(acceptLanguage: string | null | undefined): Lang {
  const tags = (acceptLanguage ?? '')
    .split(',')
    .map((part) => part.split(';')[0].trim().toLowerCase().slice(0, 2));
  for (const t of tags) if ((LANGS as string[]).includes(t)) return t as Lang;
  return 'uz';
}
