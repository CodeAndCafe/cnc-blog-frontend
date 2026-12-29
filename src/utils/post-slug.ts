import { normalizePostLocale } from '@/utils/post-i18n';

import type { IPostTranslations, PostLocale } from '@/types/model/posts';

const POST_SLUG_SEPARATOR = '-';
const POST_SLUG_TRUNCATE_LIMIT = 120;
const POST_SLUG_UUID_SUFFIX_LEN = 8;
const POST_SLUG_FALLBACK_LOCALES: readonly PostLocale[] = ['en', 'vi', 'ja'];

const LOOK_AHEAD_CHARS = new Set(['\u103A', '\u07B0']);

const SINGLE_DIATRIC_CHARS = new Set([
  '\u102C',
  '\u102B',
  '\u1031',
  '\u1032',
  '\u102D',
  '\u102E',
  '\u102F',
  '\u1030',
  '\u103A',
  '\u1036',
]);

const DIATRIC_MAP: Record<string, string> = {
  '\u102C': 'a',
  '\u102B': 'a',
  '\u1031': 'e',
  '\u1032': 'e',
  '\u101A\u103A': 'e',
  '\u102D': 'i',
  '\u102E': 'i',
  '\u100A\u103A': 'i',
  '\u102D\u102F': 'o',
  '\u102F': 'u',
  '\u1030': 'u',
  '\u1031\u102B\u1004\u103A': 'aung',
  '\u1031\u102C\u1004\u103A': 'aung',
  '\u1031\u102C': 'aw',
  '\u1031\u102C\u103A': 'aw',
  '\u1031\u102B': 'aw',
  '\u1031\u102B\u103A': 'aw',
  '\u103A': '\u103A',
  '\u1000\u103A': 'et',
  '\u102D\u102F\u1000\u103A': 'aik',
  '\u1031\u102C\u1000\u103A': 'auk',
  '\u1004\u103A': 'in',
  '\u1009\u103A': 'in',
  '\u102D\u102F\u1004\u103A': 'aing',
  '\u1005\u103A': 'it',
  '\u1031\u1010\u103A': 'it',
  '\u1010\u103A': 'at',
  '\u1015\u103A': 'at',
  '\u102D\u1010\u103A': 'eik',
  '\u102D\u1015\u103A': 'eik',
  '\u102F\u1010\u103A': 'ok',
  '\u102D\u102F\u1012\u103A': 'ok',
  '\u102F\u1015\u103A': 'ok',
  '\u103D\u1010\u103A': 'ut',
  '\u103D\u1015\u103A': 'ut',
  '\u1012\u103A': 'd',
  '\u102F\u1012\u103A': 'ait',
  '\u1014\u103A': 'an',
  '\u102C\u1014\u103A': 'an',
  '\u1019\u103A': 'an',
  '\u1036': 'an',
  '\u102D\u1014\u103A': 'ein',
  '\u102D\u1019\u103A': 'ein',
  '\u102D\u1036': 'ein',
  '\u102F\u1014\u103A': 'on',
  '\u102F\u1019\u103A': 'on',
  '\u102F\u1036': 'on',
  '\u103D\u1014\u103A': 'un',
  '\u103D\u1019\u103A': 'un',
  '\u1014\u103A\u102F\u1015\u103A': 'nub',
  '\u102D\u102F\u101C\u103A': 'ol',
  '\u07A6\u0787\u07B0': 'ah',
  '\u07A6\u0781\u07B0': 'ah',
};

// Exact speakingurl@7.0.0 single-character charMap with ExactV7Quirks=true
// (matching cnc-blog-backend/go/app/internal/models/slug/slug.go).
const CHAR_MAP_GROUPS: ReadonlyArray<readonly [string, string]> = [
  ['ÀÁÂÃÅΑΆĀĄĂАẢẲẨẠẤẦẬẪẮẰẶẴ', 'A'],
  ['Ä', 'Ae'],
  ['Æ', 'AE'],
  ['ÇČĆЦЋ', 'C'],
  ['ÈÉÊËĚΕΈĒĘЕЭẸẼẺẾỀỆỄỂ', 'E'],
  ['ÌÍÎÏΗΙΊΉΪĪІИİỊĨ', 'I'],
  ['ÐĎΔДĐ', 'D'],
  ['ÑŇΝŅŃН', 'N'],
  ['ÒÓÔÕŐØΟΌΏОỐỒỔỘỖƠỚỜỢỠ', 'O'],
  ['Ö', 'Oe'],
  ['ÙÚÛŰŮŪУỦỤŨƯỨỪỰỮ', 'U'],
  ['Ü', 'Ue'],
  ['ÝΥΎΫЫỲỴỸ', 'Y'],
  ['ÞΘ', 'TH'],
  ['ß', 'ss'],
  ['àáâãåاأءعى\u064Eအއޢ\u07A6αάāąăаảẳẩạấầậẫắằặẵª', 'a'],
  ['äæ', 'ae'],
  ['çčćцћ', 'c'],
  ['èéêëئ\u0650ဧě\u07ACεέēęеэẹẽẻếềệễể', 'e'],
  ['ìíîïإဣ\u07A8ηιίήϊΐīіиıịĩỉỈ', 'i'],
  ['ðدဍဒďޑޟδдđ∂', 'd'],
  ['ñنနňނνņńн', 'n'],
  // Note: 'ỏ' and 'Ỏ' are intentionally omitted to match speakingurl@7.0.0 ExactV7Quirks.
  ['òóôõőø\u07AEοωόώоọỌốồổộỗơớờợỡỞở˚º', 'o'],
  ['öœ', 'oe'],
  ['ùúûűؤ\u064Fဉů\u07AAūуủụũưứừựữử', 'u'],
  ['ü', 'ue'],
  ['ýÿيယ\u103CޔυύΰϋыỷỶỳỵỹ', 'y'],
  ['þثذသތޛθ', 'th'],
  ['ẞ', 'SS'],
  ['آ\u07A7', 'aa'],
  ['بဗބб', 'b'],
  ['تطဋတťޓޠτțţт', 't'],
  ['جޖйјЈ', 'j'],
  ['حهةဟ\u103Eހх', 'h'],
  ['خခޚ', 'kh'],
  ['رřރρрŕ', 'r'],
  ['زظဇžޒޜޡζźżз', 'z'],
  ['سصစšސޞσςśșсş', 's'],
  ['شށޝшщ', 'sh'],
  ['ضދ', 'dh'],
  ['غޣ', 'gh'],
  ['فފφфƒ', 'f'],
  ['قޤ', 'q'],
  ['كကކκķĶк', 'k'],
  ['لလލλļłлľĺ', 'l'],
  ['مမމμм', 'm'],
  ['وဝ\u103Dޥ', 'w'],
  ['ﻻဠ', 'la'],
  ['ﻷﻵ', 'laa'],
  ['ﻹ', 'lai'],
  ['\u064B', 'an'],
  ['\u064D', 'en'],
  ['\u064C', 'on'],
  ['\u0652\u1039\u1037\u1038\u07B0ъьЪЬ', ''],
  ['٠၀', '0'],
  ['١၁', '1'],
  ['٢၂', '2'],
  ['٣၃', '3'],
  ['٤၄', '4'],
  ['٥၅', '5'],
  ['٦၆', '6'],
  ['٧၇', '7'],
  ['٨၈', '8'],
  ['٩၉', '9'],
  ['ဂގγģґгğ', 'g'],
  ['ဃ', 'ga'],
  ['င', 'ng'],
  ['ဆ', 'sa'],
  ['ည', 'ny'],
  ['ဌထ', 'ta'],
  ['ဎဓ', 'da'],
  ['ဏ', 'na'],
  ['ပޕπп', 'p'],
  ['ဖ', 'pa'],
  ['ဘ', 'ba'],
  ['ရ\u103Bя', 'ya'],
  ['၏', '-e'],
  ['ဤ', '-i'],
  ['ဦ', '-u'],
  ['ဩဪ', 'aw'],
  ['ŘΡРŔ', 'R'],
  ['ŠΣŚȘСŞ', 'S'],
  ['ŤΤȚŢТ', 'T'],
  ['ŽΖŹŻЗ', 'Z'],
  ['ޅ', 'lh'],
  ['ވβв', 'v'],
  ['ޏ', 'gn'],
  ['ޗч', 'ch'],
  ['ޘ', 'tt'],
  ['ޙ', 'hh'],
  ['\u07A9', 'ee'],
  ['\u07AB', 'oo'],
  ['\u07AD', 'ey'],
  ['\u07AF', 'oa'],
  ['ξ', 'ks'],
  ['χ', 'x'],
  ['ψ', 'ps'],
  ['ΒБ', 'B'],
  ['ΓĢҐГĞ', 'G'],
  ['ΚК', 'K'],
  ['ΛĻŁЛĽĹ', 'L'],
  ['ΜМ', 'M'],
  ['Ξ', 'KS'],
  ['ΠП', 'P'],
  ['ΦФ', 'F'],
  ['Χ', 'X'],
  ['Ψ', 'PS'],
  ['Ω', 'W'],
  ['Ќ', 'Kj'],
  ['ќ', 'kj'],
  ['Љ', 'Lj'],
  ['љ', 'lj'],
  ['Њ', 'Nj'],
  ['њ', 'nj'],
  ['Є', 'Ye'],
  ['Ї', 'Yi'],
  ['є', 'ye'],
  ['ї', 'yi'],
  ['ё', 'yo'],
  ['ж', 'zh'],
  ['ю', 'yu'],
  ['В', 'V'],
  ['Ё', 'Yo'],
  ['Ж', 'Zh'],
  ['Й', 'J'],
  ['Х', 'H'],
  ['Ч', 'Ch'],
  ['ШЩ', 'Sh'],
  ['Ю', 'Yu'],
  ['Я', 'Ya'],
  ['ђ', 'dj'],
  ['џ', 'dz'],
  ['Ђ', 'Dj'],
  ['Џ', 'Dz'],
  // speakingurl@7.0.0 quirk: 'Ử' maps to 'ư', which sanitizes to separator '-'.
  ['Ử', 'ư'],
  // Symbols
  ['“”', '"'],
  ['‘’', "'"],
  ['™', '(TM)'],
  ['©', '(C)'],
  ['Œ', 'OE'],
  ['®', '(R)'],
  ['†', '+'],
  ['℠', '(SM)'],
  ['…', '...'],
  ['•', '*'],
  ['၊', ','],
  ['။', '.'],
  // Currencies (always active even when symbols=false)
  ['$', 'USD'],
  ['€', 'EUR'],
  ['₢', 'BRN'],
  ['₣', 'FRF'],
  ['£', 'GBP'],
  ['₤', 'ITL'],
  ['₦', 'NGN'],
  ['₧', 'ESP'],
  ['₩', 'KRW'],
  ['₪', 'ILS'],
  ['₫', 'VND'],
  ['₭', 'LAK'],
  ['₮', 'MNT'],
  ['₯', 'GRD'],
  ['₱', 'ARS'],
  ['₲', 'PYG'],
  ['₳', 'ARA'],
  ['₴', 'UAH'],
  ['₵', 'GHS'],
  ['¢', 'cent'],
  ['¥元', 'CNY'],
  ['円', 'YEN'],
  ['﷼', 'IRR'],
  ['₠', 'EWE'],
  ['฿', 'THB'],
  ['₨₹', 'INR'],
  ['₰', 'PF'],
];

const CHAR_MAP = new Map<string, string>();
for (const [chars, mapped] of CHAR_MAP_GROUPS) {
  for (const ch of Array.from(chars)) {
    CHAR_MAP.set(ch, mapped);
  }
}

function isAsciiAlnumCode(code: number): boolean {
  return (
    (code >= 0x61 && code <= 0x7a) ||
    (code >= 0x41 && code <= 0x5a) ||
    (code >= 0x30 && code <= 0x39)
  );
}

function isJsWhitespaceCode(code: number): boolean {
  if (
    (code >= 0x09 && code <= 0x0d) ||
    code === 0x20 ||
    (code >= 0x2000 && code <= 0x200a)
  ) {
    return true;
  }
  switch (code) {
    case 0x00a0:
    case 0x1680:
    case 0x2028:
    case 0x2029:
    case 0x202f:
    case 0x205f:
    case 0x3000:
    case 0xfeff:
      return true;
    default:
      return false;
  }
}

function trimJsWhitespace(input: string): string {
  const chars = Array.from(input);
  let start = 0;
  let end = chars.length;
  while (start < end) {
    const code = chars[start].codePointAt(0) ?? -1;
    if (!isJsWhitespaceCode(code)) break;
    start += 1;
  }
  while (end > start) {
    const code = chars[end - 1].codePointAt(0) ?? -1;
    if (!isJsWhitespaceCode(code)) break;
    end -= 1;
  }
  return start === 0 && end === chars.length
    ? input
    : chars.slice(start, end).join('');
}

function lookupDiatric(seq: string): string {
  return Object.prototype.hasOwnProperty.call(DIATRIC_MAP, seq)
    ? DIATRIC_MAP[seq]
    : 'undefined';
}

/**
 * Generate a URL slug from a post title with exact parity to backend
 * `slug.GeneratePostSlug` (speakingurl@7.0.0, separator '-', lang false,
 * symbols false, currencies active, truncate 120, ExactV7Quirks true).
 */
export function generatePostSlug(title: string): string {
  const trimmed = trimJsWhitespace(title || '');
  if (!trimmed) {
    return '';
  }

  const chars = Array.from(trimmed);
  const raw: string[] = [];
  let diatricString = '';
  let lastWasDiatric = false;

  for (let i = 0; i < chars.length; i += 1) {
    const ch = chars[i];
    let piece = '';

    const mapped = CHAR_MAP.get(ch);
    if (mapped !== undefined) {
      if (i + 1 < chars.length && LOOK_AHEAD_CHARS.has(chars[i + 1])) {
        diatricString += ch;
      } else if (lastWasDiatric) {
        piece = lookupDiatric(diatricString) + mapped;
        diatricString = '';
      } else {
        piece = mapped;
      }
      lastWasDiatric = false;
    } else if (SINGLE_DIATRIC_CHARS.has(ch)) {
      diatricString += ch;
      if (i + 1 === chars.length) {
        piece = lookupDiatric(diatricString);
      }
      lastWasDiatric = true;
    } else {
      if (lastWasDiatric) {
        piece = lookupDiatric(diatricString) + ch;
        diatricString = '';
        lastWasDiatric = false;
      } else {
        piece = ch;
      }
    }

    for (const pc of Array.from(piece)) {
      const code = pc.codePointAt(0) ?? -1;
      if (
        isAsciiAlnumCode(code) ||
        pc === '_' ||
        pc === '-' ||
        pc === POST_SLUG_SEPARATOR ||
        isJsWhitespaceCode(code)
      ) {
        raw.push(pc);
      } else {
        raw.push(POST_SLUG_SEPARATOR);
      }
    }
  }

  let collapsed: string[] = [];
  let prevSep = true;
  for (const ch of raw) {
    const code = ch.codePointAt(0) ?? -1;
    if (ch === POST_SLUG_SEPARATOR || isJsWhitespaceCode(code)) {
      if (!prevSep) {
        collapsed.push(POST_SLUG_SEPARATOR);
        prevSep = true;
      }
    } else {
      collapsed.push(ch);
      prevSep = false;
    }
  }

  if (
    collapsed.length > 0 &&
    collapsed[collapsed.length - 1] === POST_SLUG_SEPARATOR
  ) {
    collapsed.pop();
  }

  if (collapsed.length > POST_SLUG_TRUNCATE_LIMIT) {
    const lucky = collapsed[POST_SLUG_TRUNCATE_LIMIT] === POST_SLUG_SEPARATOR;
    collapsed = collapsed.slice(0, POST_SLUG_TRUNCATE_LIMIT);
    if (!lucky) {
      let lastSep = -1;
      for (let i = collapsed.length - 1; i >= 0; i -= 1) {
        if (collapsed[i] === POST_SLUG_SEPARATOR) {
          lastSep = i;
          break;
        }
      }
      if (lastSep >= 0) {
        collapsed = collapsed.slice(0, lastSep);
      } else {
        // ExactV7Quirks: speakingurl@7.0.0 trims one extra char when no separator exists.
        collapsed = collapsed.slice(0, collapsed.length - 1);
      }
    }
  }

  let out = '';
  for (const ch of collapsed) {
    const code = ch.charCodeAt(0);
    if (code >= 0x41 && code <= 0x5a) {
      out += String.fromCharCode(code + 32);
    } else {
      out += ch;
    }
  }
  return out;
}

/**
 * Return the trailing `n` hex characters of a UUID string (hyphens removed, lowercased),
 * matching Go `base.UUIDRandomSuffix(postID, 8)`.
 */
export function uuidRandomSuffix(
  id: string,
  n = POST_SLUG_UUID_SUFFIX_LEN,
): string {
  const simple = (id || '').trim().toLowerCase().replace(/-/g, '');
  if (!simple) {
    return '';
  }
  if (n <= 0 || n >= simple.length) {
    return simple;
  }
  return simple.slice(simple.length - n);
}

/**
 * Compute the slug base from `title`, falling back through `en`, `vi`, `ja`
 * translation titles when the primary title transliterates to empty.
 */
export function computePostSlugBase(
  title: string,
  translations?: IPostTranslations | null,
): string {
  const baseSlug = generatePostSlug(title || '');
  if (baseSlug) {
    return baseSlug;
  }
  if (translations && typeof translations === 'object') {
    for (const fallbackLoc of POST_SLUG_FALLBACK_LOCALES) {
      const candidateTitle = translations[fallbackLoc]?.title;
      if (candidateTitle) {
        const candidate = generatePostSlug(candidateTitle);
        if (candidate) {
          return candidate;
        }
      }
    }
  }
  return '';
}

/**
 * Build the deterministic unique post slug `<base>-<8hex>` (or `post-<8hex>`),
 * matching backend `buildUniquePostSlug`.
 */
export function buildUniquePostSlug(
  postId: string,
  title: string,
  translations?: IPostTranslations | null,
): string {
  const shortId = uuidRandomSuffix(postId, POST_SLUG_UUID_SUFFIX_LEN);
  const baseSlug = computePostSlugBase(title, translations);
  if (!baseSlug) {
    return shortId ? `post-${shortId}` : 'post';
  }
  return shortId ? `${baseSlug}-${shortId}` : baseSlug;
}

function buildEffectiveTranslations(
  title: string,
  translations: IPostTranslations | null | undefined,
  defaultLocale: PostLocale | string | null | undefined,
): { effectiveTitle: string; effectiveTranslations: IPostTranslations } {
  const defLoc = normalizePostLocale(defaultLocale);
  const effective: IPostTranslations = {};

  if (translations && typeof translations === 'object') {
    for (const loc of ['vi', 'en', 'ja'] as const) {
      const entry = translations[loc];
      if (entry && typeof entry.title === 'string' && entry.title.trim()) {
        effective[loc] = {
          title: entry.title,
          description: entry.description || '',
          ...(entry.content ? { content: entry.content } : {}),
        };
      }
    }
  }

  const effectiveTitle =
    (typeof title === 'string' && title.trim() ? title : '') ||
    effective[defLoc]?.title ||
    '';

  if (effectiveTitle.trim() && !effective[defLoc]) {
    effective[defLoc] = {
      title: effectiveTitle,
      description: '',
    };
  }

  return {
    effectiveTitle,
    effectiveTranslations: effective,
  };
}

export interface PreviewUpdatedPostSlugParams {
  existingId: string;
  existingSlug: string;
  existingTitle: string;
  existingTranslations?: IPostTranslations | null;
  existingDefaultLocale?: PostLocale | string | null;
  nextTitle: string;
  nextTranslations?: IPostTranslations | null;
  nextDefaultLocale?: PostLocale | string | null;
}

/**
 * Predict the canonical post slug after editing, matching backend's No-Churn rule:
 * - If `prevBase === nextBase`, return `existingSlug` unchanged (protects legacy slugs
 *   without `-<8hex>` and non-title / secondary-locale / punctuation-only edits).
 * - Otherwise return `buildUniquePostSlug(existingId, nextTitle, nextTranslations)`.
 */
export function previewUpdatedPostSlug({
  existingId,
  existingSlug,
  existingTitle,
  existingTranslations,
  existingDefaultLocale,
  nextTitle,
  nextTranslations,
  nextDefaultLocale,
}: PreviewUpdatedPostSlugParams): string {
  const normalizedExistingSlug = (existingSlug || '').trim();
  const prev = buildEffectiveTranslations(
    existingTitle,
    existingTranslations,
    existingDefaultLocale,
  );
  const next = buildEffectiveTranslations(
    nextTitle,
    nextTranslations,
    nextDefaultLocale ?? existingDefaultLocale,
  );

  const prevBase = computePostSlugBase(
    prev.effectiveTitle,
    prev.effectiveTranslations,
  );
  const nextBase = computePostSlugBase(
    next.effectiveTitle,
    next.effectiveTranslations,
  );

  if (prevBase === nextBase) {
    return normalizedExistingSlug;
  }

  const candidate = buildUniquePostSlug(
    existingId,
    next.effectiveTitle,
    next.effectiveTranslations,
  );
  return candidate || normalizedExistingSlug;
}
