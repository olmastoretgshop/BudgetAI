import type { Lang } from './brand';
import { toNewUz } from './uz';

/**
 * The default categories every new person gets. key links a category to the text parser
 * (e.g. "такси 25к" → key "transport"). People can rename, recolour, hide or add their own.
 */
export interface DefaultCategory {
  key: string;
  kind: 'expense' | 'income';
  icon: string;
  color: string;
  name: Record<Lang, string>;
}

export const DEFAULT_CATEGORIES: DefaultCategory[] = [
  { key: 'food', kind: 'expense', icon: 'cart', color: '#5AA9F0', name: { uz: 'Oziq-ovqat', ru: 'Продукты', en: 'Groceries' } },
  { key: 'cafe', kind: 'expense', icon: 'coffee', color: '#F29A4A', name: { uz: 'Kafe va restoran', ru: 'Кафе и рестораны', en: 'Cafes & restaurants' } },
  { key: 'transport', kind: 'expense', icon: 'car', color: '#3DC2A5', name: { uz: 'Transport', ru: 'Транспорт', en: 'Transport' } },
  { key: 'shopping', kind: 'expense', icon: 'bag', color: '#B28CF0', name: { uz: 'Xaridlar', ru: 'Покупки', en: 'Shopping' } },
  { key: 'bills', kind: 'expense', icon: 'bolt', color: '#F2C14E', name: { uz: 'Kommunal va aloqa', ru: 'Коммуналка и связь', en: 'Bills & phone' } },
  { key: 'health', kind: 'expense', icon: 'heart', color: '#F07C9A', name: { uz: 'Salomatlik', ru: 'Здоровье', en: 'Health' } },
  { key: 'entertainment', kind: 'expense', icon: 'film', color: '#7C8CF0', name: { uz: 'Dam olish', ru: 'Развлечения', en: 'Fun' } },
  { key: 'education', kind: 'expense', icon: 'book', color: '#4FB3C9', name: { uz: 'Taʼlim', ru: 'Образование', en: 'Education' } },
  { key: 'home', kind: 'expense', icon: 'home', color: '#C9A06B', name: { uz: 'Uy', ru: 'Дом', en: 'Home' } },
  { key: 'gifts', kind: 'expense', icon: 'gift', color: '#E58AD6', name: { uz: 'Sovgʻalar', ru: 'Подарки', en: 'Gifts' } },
  { key: 'fees', kind: 'expense', icon: 'percent', color: '#E0796B', name: { uz: 'Komissiya va toʻlovlar', ru: 'Комиссии', en: 'Fees & commissions' } },
  { key: 'other_expense', kind: 'expense', icon: 'dots', color: '#8A93A0', name: { uz: 'Boshqa', ru: 'Другое', en: 'Other' } },
  { key: 'salary', kind: 'income', icon: 'briefcase', color: '#3DC2A5', name: { uz: 'Maosh', ru: 'Зарплата', en: 'Salary' } },
  { key: 'freelance', kind: 'income', icon: 'laptop', color: '#5AA9F0', name: { uz: 'Frilans', ru: 'Фриланс', en: 'Freelance' } },
  { key: 'business', kind: 'income', icon: 'trend', color: '#B28CF0', name: { uz: 'Biznes', ru: 'Бизнес', en: 'Business' } },
  { key: 'bonus', kind: 'income', icon: 'star', color: '#F2C14E', name: { uz: 'Mukofot', ru: 'Премия', en: 'Bonus' } },
  { key: 'gift_income', kind: 'income', icon: 'gift', color: '#E58AD6', name: { uz: 'Sovgʻa', ru: 'Подарок', en: 'Gift' } },
  { key: 'refund', kind: 'income', icon: 'undo', color: '#4FB3C9', name: { uz: 'Qaytarilgan pul', ru: 'Возврат', en: 'Refund' } },
  { key: 'investment', kind: 'income', icon: 'coins', color: '#C9A06B', name: { uz: 'Investitsiya', ru: 'Инвестиции', en: 'Investments' } },
  { key: 'other_income', kind: 'income', icon: 'dots', color: '#8A93A0', name: { uz: 'Boshqa', ru: 'Другое', en: 'Other' } },
];

export function defaultCategoryName(c: DefaultCategory, lang: Lang): string {
  return lang === 'uz' ? toNewUz(c.name.uz) : c.name[lang];
}

/** Icons people can choose. The 8 marked "reward" unlock with 3 active invited friends. */
export const ICONS = ['cart', 'coffee', 'car', 'bag', 'bolt', 'heart', 'film', 'book', 'home', 'gift', 'dots', 'briefcase', 'laptop', 'trend', 'star', 'undo', 'coins', 'phone', 'plane', 'paw', 'baby', 'dumbbell', 'shirt', 'fuel', 'percent', 'moon'] as const;
export const REWARD_ICONS = new Set(['plane', 'paw', 'baby', 'dumbbell', 'shirt', 'fuel', 'phone', 'coins']);

/** Colours people can choose. The last 4 unlock with 3 active invited friends. */
export const COLORS = ['#5AA9F0', '#3DC2A5', '#F29A4A', '#B28CF0', '#F2C14E', '#F07C9A', '#7C8CF0', '#4FB3C9', '#C9A06B', '#8A93A0'];
export const REWARD_COLORS = ['#E58AD6', '#6FD36F', '#FF7A59', '#2FC1F2'];

/** App accent colours. The reward ones unlock with 1 active invited friend. */
export const ACCENTS = ['#5AA9F0', '#3DC2A5'];
export const REWARD_ACCENTS = ['#B28CF0', '#F2C14E', '#F07C9A', '#FF7A59'];
