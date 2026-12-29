const DANGEROUS_CONTAINER_TAG_NAMES = [
  'script',
  'iframe',
  'object',
  'style',
  'form',
  'math',
  'svg',
] as const;

const DANGEROUS_CONTAINER_TAGS = new Set<string>(DANGEROUS_CONTAINER_TAG_NAMES);

const DANGEROUS_PREVIEW_TAGS = new Set<string>([
  ...DANGEROUS_CONTAINER_TAG_NAMES,
  'embed',
  'meta',
  'link',
  'base',
]);

const URI_PREVIEW_ATTRIBUTES = new Set([
  'href',
  'src',
  'xlink:href',
  'action',
  'formaction',
  'poster',
  'background',
  'cite',
  'data',
  'codebase',
  'dynsrc',
  'lowsrc',
  'srcset',
]);

interface ParsedHtmlTagAttr {
  attrName: string;
  hasValue: boolean;
  quoteChar: string;
  attrValue: string;
}

interface ParsedHtmlTag {
  kind: 'comment' | 'decl' | 'close' | 'open' | 'unclosed';
  tagName: string;
  attrs: ParsedHtmlTagAttr[];
  selfClosing: boolean;
  end: number;
}

export function hasComplexRichHtml(html: string): boolean {
  return /<\s*table\b/i.test(html);
}

export function escapeHtmlAttr(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function decodeHtmlEntitiesForSecurity(value: string): string {
  return value
    .replace(/&#x([0-9a-f]+);?/gi, (_, hex: string) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : '';
    })
    .replace(/&#(\d+);?/g, (_, dec: string) => {
      const code = Number.parseInt(dec, 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : '';
    })
    .replace(/&colon;/gi, ':')
    .replace(/&tab;/gi, '\t')
    .replace(/&newline;/gi, '\n')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&');
}

function stripControlAndWhitespace(value: string): string {
  let out = '';
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code > 0x20 && code !== 0x7f && !/\s/.test(value[i])) {
      out += value[i];
    }
  }
  return out;
}

function isUnsafeUriValue(rawValue: string): boolean {
  const decoded = decodeHtmlEntitiesForSecurity(rawValue);
  const lower = stripControlAndWhitespace(decoded).toLowerCase();
  if (
    lower.startsWith('javascript:') ||
    lower.startsWith('vbscript:') ||
    lower.startsWith('data:text/html') ||
    lower.startsWith('data:image/svg+xml')
  ) {
    return true;
  }
  if (
    lower.startsWith('data:') &&
    !/^data:image\/(png|jpe?g|gif|webp|avif|bmp|ico)[;,]/i.test(lower)
  ) {
    return true;
  }
  return false;
}

function parseHtmlTagAt(html: string, pos: number): ParsedHtmlTag | null {
  const len = html.length;
  if (pos >= len || html[pos] !== '<') return null;

  if (html.startsWith('<!--', pos)) {
    const closeIdx = html.indexOf('-->', pos + 4);
    return {
      kind: 'comment',
      tagName: '',
      attrs: [],
      selfClosing: false,
      end: closeIdx === -1 ? len : closeIdx + 3,
    };
  }

  if (pos + 1 < len && (html[pos + 1] === '!' || html[pos + 1] === '?')) {
    const closeIdx = html.indexOf('>', pos + 2);
    return {
      kind: 'decl',
      tagName: '',
      attrs: [],
      selfClosing: false,
      end: closeIdx === -1 ? len : closeIdx + 1,
    };
  }

  if (pos + 1 < len && html[pos + 1] === '/') {
    if (pos + 2 >= len || !/[a-zA-Z]/.test(html[pos + 2])) {
      return null;
    }
    let i = pos + 2;
    while (
      i < len &&
      !/\s/.test(html[i]) &&
      html[i] !== '>' &&
      html[i] !== '/'
    ) {
      i += 1;
    }
    const tagName = html.slice(pos + 2, i);
    const closeIdx = html.indexOf('>', i);
    return {
      kind: 'close',
      tagName,
      attrs: [],
      selfClosing: false,
      end: closeIdx === -1 ? len : closeIdx + 1,
    };
  }

  if (pos + 1 >= len || !/[a-zA-Z]/.test(html[pos + 1])) {
    return null;
  }

  let i = pos + 1;
  while (i < len && !/\s/.test(html[i]) && html[i] !== '>' && html[i] !== '/') {
    i += 1;
  }
  const tagName = html.slice(pos + 1, i);
  const attrs: ParsedHtmlTagAttr[] = [];
  let selfClosing = false;

  while (i < len) {
    while (i < len && (/\s/.test(html[i]) || html[i] === '/')) {
      if (html[i] === '/') {
        selfClosing = true;
      }
      i += 1;
    }
    if (i >= len) {
      return { kind: 'unclosed', tagName, attrs, selfClosing, end: len };
    }
    if (html[i] === '>') {
      return { kind: 'open', tagName, attrs, selfClosing, end: i + 1 };
    }
    selfClosing = false;

    const nameStart = i;
    while (
      i < len &&
      !/\s/.test(html[i]) &&
      html[i] !== '=' &&
      html[i] !== '>' &&
      html[i] !== '/'
    ) {
      i += 1;
    }
    const attrName = html.slice(nameStart, i);

    while (i < len && /\s/.test(html[i])) {
      i += 1;
    }

    let hasValue = false;
    let quoteChar = '';
    let attrValue = '';

    if (i < len && html[i] === '=') {
      hasValue = true;
      i += 1;
      while (i < len && /\s/.test(html[i])) {
        i += 1;
      }
      if (i < len && (html[i] === '"' || html[i] === "'")) {
        quoteChar = html[i];
        i += 1;
        const valStart = i;
        while (i < len && html[i] !== quoteChar) {
          i += 1;
        }
        attrValue = html.slice(valStart, i);
        if (i < len && html[i] === quoteChar) {
          i += 1;
        } else {
          return { kind: 'unclosed', tagName, attrs, selfClosing, end: len };
        }
      } else {
        const valStart = i;
        while (i < len && !/\s/.test(html[i]) && html[i] !== '>') {
          i += 1;
        }
        attrValue = html.slice(valStart, i);
      }
    }

    attrs.push({ attrName, hasValue, quoteChar, attrValue });
  }

  return { kind: 'unclosed', tagName, attrs, selfClosing, end: len };
}

function serializeSanitizedTagAttrs(
  attrs: ParsedHtmlTagAttr[],
  selfClosing: boolean,
): string {
  const kept: string[] = [];

  for (const { attrName, hasValue, quoteChar, attrValue } of attrs) {
    if (!/^[a-zA-Z_:][a-zA-Z0-9_.:-]*$/.test(attrName)) {
      continue;
    }

    const nameLower = attrName.toLowerCase();
    if (
      nameLower.startsWith('on') ||
      nameLower === 'srcdoc' ||
      nameLower === 'formaction'
    ) {
      continue;
    }

    if (hasValue && nameLower === 'srcset') {
      const candidates = attrValue.split(',');
      const hasUnsafeCandidate = candidates.some((part) => {
        const urlPart = part.trim().split(/\s+/)[0] || '';
        return urlPart.length > 0 && isUnsafeUriValue(urlPart);
      });
      if (hasUnsafeCandidate) {
        continue;
      }
    } else if (hasValue && URI_PREVIEW_ATTRIBUTES.has(nameLower)) {
      if (isUnsafeUriValue(attrValue)) {
        continue;
      }
    } else if (hasValue && nameLower === 'style') {
      const decodedStyle = stripControlAndWhitespace(
        decodeHtmlEntitiesForSecurity(attrValue).replace(
          /\/\*[\s\S]*?\*\//g,
          '',
        ),
      ).toLowerCase();
      if (
        decodedStyle.includes('javascript:') ||
        decodedStyle.includes('vbscript:') ||
        decodedStyle.includes('expression(') ||
        decodedStyle.includes('behavior:') ||
        decodedStyle.includes('-moz-binding') ||
        decodedStyle.includes('data:text/html') ||
        decodedStyle.includes('data:image/svg+xml')
      ) {
        continue;
      }
    }

    if (!hasValue) {
      kept.push(attrName);
    } else if (quoteChar) {
      kept.push(`${attrName}=${quoteChar}${attrValue}${quoteChar}`);
    } else if (/["'<>`]/.test(attrValue)) {
      kept.push(`${attrName}="${escapeHtmlAttr(attrValue)}"`);
    } else {
      kept.push(`${attrName}=${attrValue}`);
    }
  }

  const attrsOut = kept.length > 0 ? ` ${kept.join(' ')}` : '';
  return selfClosing ? `${attrsOut} /` : attrsOut;
}

function stripDangerousContainerBlocks(html: string): string {
  let current = html;

  for (let pass = 0; pass < 8; pass += 1) {
    let out = '';
    let i = 0;
    let changed = false;

    while (i < current.length) {
      const ltIdx = current.indexOf('<', i);
      if (ltIdx === -1) {
        out += current.slice(i);
        break;
      }
      if (ltIdx > i) {
        out += current.slice(i, ltIdx);
      }

      const tag = parseHtmlTagAt(current, ltIdx);
      if (!tag) {
        out += '<';
        i = ltIdx + 1;
        continue;
      }

      if (tag.kind === 'comment' || tag.kind === 'decl') {
        changed = true;
        i = tag.end;
        continue;
      }

      if (tag.tagName.includes('<')) {
        out += '<';
        i = ltIdx + 1;
        continue;
      }

      const lowerTag = tag.tagName.toLowerCase();
      if (tag.kind === 'open' && DANGEROUS_CONTAINER_TAGS.has(lowerTag)) {
        let searchPos = tag.end;
        let closeEnd = -1;
        while (searchPos < current.length) {
          const closeIdx = current.indexOf('</', searchPos);
          if (closeIdx === -1) break;
          const closeTag = parseHtmlTagAt(current, closeIdx);
          if (
            closeTag &&
            closeTag.kind === 'close' &&
            closeTag.tagName.toLowerCase() === lowerTag
          ) {
            closeEnd = closeTag.end;
            break;
          }
          searchPos = closeIdx + 2;
        }
        if (closeEnd !== -1) {
          changed = true;
          i = closeEnd;
          continue;
        }
      }

      out += current.slice(ltIdx, tag.end);
      i = tag.end;
    }

    current = out;
    if (!changed) {
      break;
    }
  }

  return current;
}

export function sanitizePreviewHtml(html: string): string {
  if (!html) return '';

  let cleaned = html;
  for (let pass = 0; pass < 8; pass += 1) {
    const prev = cleaned;
    const afterBlocks = stripDangerousContainerBlocks(cleaned);

    let out = '';
    let i = 0;
    while (i < afterBlocks.length) {
      const ltIdx = afterBlocks.indexOf('<', i);
      if (ltIdx === -1) {
        out += afterBlocks.slice(i);
        break;
      }
      if (ltIdx > i) {
        out += afterBlocks.slice(i, ltIdx);
      }

      const tag = parseHtmlTagAt(afterBlocks, ltIdx);
      if (!tag) {
        out += '<';
        i = ltIdx + 1;
        continue;
      }

      if (tag.kind === 'comment' || tag.kind === 'decl') {
        i = tag.end;
        continue;
      }

      const lowerTag = tag.tagName.toLowerCase();
      if (
        DANGEROUS_PREVIEW_TAGS.has(lowerTag) ||
        !/^[a-zA-Z][a-zA-Z0-9:-]*$/.test(tag.tagName)
      ) {
        i = tag.end;
        continue;
      }

      if (tag.kind === 'close') {
        out += `</${tag.tagName}>`;
        i = tag.end;
        continue;
      }

      const safeAttrs = serializeSanitizedTagAttrs(tag.attrs, tag.selfClosing);
      if (tag.kind === 'unclosed') {
        out += `<${tag.tagName}${safeAttrs}`;
      } else {
        out += `<${tag.tagName}${safeAttrs}>`;
      }
      i = tag.end;
    }

    cleaned = out;
    if (cleaned === prev) {
      break;
    }
  }

  return cleaned;
}
