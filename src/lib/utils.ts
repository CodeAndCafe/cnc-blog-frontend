import { type ClassValue, clsx } from 'clsx';

const DISPLAY_TOKENS = new Set([
  'block',
  'inline-block',
  'inline',
  'flex',
  'inline-flex',
  'grid',
  'inline-grid',
  'hidden',
  'contents',
  'table',
]);

const POSITION_TOKENS = new Set([
  'static',
  'fixed',
  'absolute',
  'relative',
  'sticky',
]);

const TEXT_SIZE_RE =
  /^text-(?:xs|sm|base|lg|xl|[2-9]xl|\[\d+(?:\.\d+)?(?:px|rem|em)\])$/;
const TEXT_ALIGN_RE = /^text-(?:left|center|right|justify|start|end)$/;
const BORDER_WIDTH_RE = /^border(?:-[trblxy])?(?:-\d+|-\[\d+[^\]]*\])?$/;

function splitVariantPrefix(token: string): [string, string] {
  let depth = 0;
  let lastColon = -1;
  for (let i = 0; i < token.length; i += 1) {
    const ch = token[i];
    if (ch === '[') depth += 1;
    else if (ch === ']' && depth > 0) depth -= 1;
    else if (ch === ':' && depth === 0) lastColon = i;
  }
  if (lastColon === -1) return ['', token];
  return [token.slice(0, lastColon + 1), token.slice(lastColon + 1)];
}

function getConflictGroup(base: string): string | null {
  if (DISPLAY_TOKENS.has(base)) return 'display';
  if (POSITION_TOKENS.has(base)) return 'position';
  if (base.startsWith('p-')) return 'p';
  if (base.startsWith('px-')) return 'px';
  if (base.startsWith('py-')) return 'py';
  if (base.startsWith('pt-')) return 'pt';
  if (base.startsWith('pr-')) return 'pr';
  if (base.startsWith('pb-')) return 'pb';
  if (base.startsWith('pl-')) return 'pl';
  if (base.startsWith('m-') || base.startsWith('-m-')) return 'm';
  if (base.startsWith('mx-') || base.startsWith('-mx-')) return 'mx';
  if (base.startsWith('my-') || base.startsWith('-my-')) return 'my';
  if (base.startsWith('mt-') || base.startsWith('-mt-')) return 'mt';
  if (base.startsWith('mr-') || base.startsWith('-mr-')) return 'mr';
  if (base.startsWith('mb-') || base.startsWith('-mb-')) return 'mb';
  if (base.startsWith('ml-') || base.startsWith('-ml-')) return 'ml';
  if (base.startsWith('w-')) return 'w';
  if (base.startsWith('h-')) return 'h';
  if (base.startsWith('min-w-')) return 'min-w';
  if (base.startsWith('max-w-')) return 'max-w';
  if (base.startsWith('min-h-')) return 'min-h';
  if (base.startsWith('max-h-')) return 'max-h';
  if (base.startsWith('gap-x-')) return 'gap-x';
  if (base.startsWith('gap-y-')) return 'gap-y';
  if (base.startsWith('gap-')) return 'gap';
  if (base.startsWith('bg-')) return 'bg';
  if (base.startsWith('rounded-') || base === 'rounded') return 'rounded';
  if (base.startsWith('font-')) {
    return /^font-(?:sans|serif|mono)$/.test(base) ? 'font-family' : 'font-wt';
  }
  if (base.startsWith('leading-')) return 'leading';
  if (base.startsWith('tracking-')) return 'tracking';
  if (base.startsWith('z-')) return 'z';
  if (base.startsWith('opacity-')) return 'opacity';
  if (base.startsWith('justify-')) return 'justify';
  if (base.startsWith('items-')) return 'items';
  if (base.startsWith('text-')) {
    if (TEXT_SIZE_RE.test(base)) return 'text-size';
    if (TEXT_ALIGN_RE.test(base)) return 'text-align';
    return 'text-color';
  }
  if (base.startsWith('border-') || base === 'border') {
    if (BORDER_WIDTH_RE.test(base)) return 'border-w';
    if (/^border-(?:solid|dashed|dotted|double|hidden|none)$/.test(base)) {
      return 'border-style';
    }
    return 'border-color';
  }
  return null;
}

export function cn(...inputs: ClassValue[]): string {
  const raw = clsx(inputs);
  if (!raw) return '';
  const tokens = raw.split(/\s+/).filter(Boolean);
  if (tokens.length <= 1) return tokens[0] || '';

  const seenGroups = new Set<string>();
  const kept: string[] = [];

  for (let i = tokens.length - 1; i >= 0; i -= 1) {
    const token = tokens[i];
    const [prefix, base] = splitVariantPrefix(token);
    const group = getConflictGroup(base);
    if (!group) {
      kept.push(token);
      continue;
    }
    const key = `${prefix}${group}`;
    if (seenGroups.has(key)) continue;
    seenGroups.add(key);
    kept.push(token);
  }

  kept.reverse();
  return kept.join(' ');
}
