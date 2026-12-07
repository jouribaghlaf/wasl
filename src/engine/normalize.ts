/**
 * Arabic text normalisation and light stemming.
 * Handles diacritics, tatweel, letter variants, Arabic-Indic digits,
 * punctuation and common clitics so that «تأخّرت الحافلةُ» and «تاخرت الحافله»
 * produce the same tokens.
 */

const DIACRITICS = /[ؐ-ًؚ-ٰٟۖ-ۭ]/g;
const TATWEEL = /ـ/g;
const PUNCT = /[^\p{L}\p{N}\s]/gu;

const STOPWORDS = new Set(
  [
    'في', 'من', 'الى', 'على', 'عن', 'ان', 'او', 'ثم', 'مع', 'هذا', 'هذه', 'ذلك', 'تلك', 'التي', 'الذي', 'الذين',
    'كان', 'كانت', 'قد', 'لقد', 'وقد', 'ما', 'لا', 'هو', 'هي', 'هم', 'نحن', 'انا', 'كل', 'بعد', 'قبل', 'عند', 'حتى',
    'اي', 'ايضا', 'يا', 'لنا', 'له', 'لها', 'لهم', 'بين', 'بان', 'وان', 'افاد', 'افادت', 'يفيد', 'الحاج', 'الحاجه',
    'الحجاج', 'المستفيد', 'المتصل', 'بلاغ', 'شكوى', 'حيث', 'وذلك', 'اليوم', 'الان', 'جدا', 'عدد', 'منذ',
  ].map((w) => normalizeArabic(w)),
);

export function normalizeArabic(input: string): string {
  return input
    .replace(DIACRITICS, '')
    .replace(TATWEEL, '')
    .replace(/[إأآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(PUNCT, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const PREFIXES = ['وبال', 'وال', 'بال', 'كال', 'فال', 'لل', 'ال', 'و', 'ف', 'ب', 'ل'];
const SUFFIXES = ['هما', 'كما', 'تين', 'ات', 'ون', 'ين', 'ان', 'ها', 'هم', 'نا', 'كم', 'ه', 'ي'];

/** Light stemmer: strips one prefix and one suffix while keeping ≥3 letters. */
export function lightStem(token: string): string {
  let t = token;
  for (const p of PREFIXES) {
    if (t.startsWith(p) && t.length - p.length >= 3) {
      t = t.slice(p.length);
      break;
    }
  }
  for (const s of SUFFIXES) {
    if (t.endsWith(s) && t.length - s.length >= 3) {
      t = t.slice(0, -s.length);
      break;
    }
  }
  return t;
}

export function tokenize(text: string): string[] {
  return normalizeArabic(text)
    .split(' ')
    .filter((t) => t.length > 1 && !STOPWORDS.has(t));
}

export function stems(text: string): string[] {
  return tokenize(text).map(lightStem);
}
