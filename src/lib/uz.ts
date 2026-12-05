/**
 * Uzbek new Latin alphabet:
 *   oʻ → ö   gʻ → ğ   sh → ş   ch → ç   ("ng" unchanged)
 * Our Uzbek texts are WRITTEN in the familiar alphabet and converted once, here, when the
 * dictionary loads — never at run time on user text, links or English words.
 * Protected words (brand names, English terms) are never changed.
 */
const PROTECTED = ['Telegram', 'Puldon', 'Uzcard', 'Humo', 'Visa', 'Mastercard', 'CSV', 'JSON', 'Excel', 'Face ID', 'Touch ID', 'BotFather', 'Vercel', 'Supabase', 'ID'];

function convertWord(s: string): string {
  return s
    .replace(/O[ʻ'‘’`]/g, 'Ö')
    .replace(/o[ʻ'‘’`]/g, 'ö')
    .replace(/G[ʻ'‘’`]/g, 'Ğ')
    .replace(/g[ʻ'‘’`]/g, 'ğ')
    .replace(/SH/g, 'Ş')
    .replace(/Sh/g, 'Ş')
    .replace(/sh/g, 'ş')
    .replace(/CH/g, 'Ç')
    .replace(/Ch/g, 'Ç')
    .replace(/ch/g, 'ç');
}

/** Converts an Uzbek text to the new alphabet, leaving {placeholders}, links and protected words as they are. */
export function toNewUz(text: string): string {
  const protectedRe = new RegExp(
    '(\\{[^}]+\\}|https?://\\S+|@\\w+|#\\w+|/[a-z_]+|' + PROTECTED.map((w) => w.replace(/ /g, '\\s')).join('|') + ')',
    'g',
  );
  return text
    .split(protectedRe)
    .map((part, i) => (i % 2 === 1 ? part : convertWord(part)))
    .join('');
}

/** Converts every string in a nested dictionary. */
export function convertDict<T>(dict: T): T {
  if (typeof dict === 'string') return toNewUz(dict) as T;
  if (Array.isArray(dict)) return dict.map(convertDict) as T;
  if (dict && typeof dict === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(dict)) out[k] = convertDict(v);
    return out as T;
  }
  return dict;
}
