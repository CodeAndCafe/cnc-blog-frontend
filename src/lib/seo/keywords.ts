import { SITE_NAME, stripHtml } from '@/lib/seo/site';

import type {
  ICvEnvelopeResponse,
  ISkillsData,
  ITechStackData,
} from '@/types/model/cv';
import type { IPostItemDetail } from '@/types/model/posts';

const TOPIC_KEYWORD_RULES: ReadonlyArray<{
  pattern: RegExp;
  keywords: string[];
}> = [
  {
    pattern: /\brust\b/i,
    keywords: ['lập trình Rust', 'Rust backend'],
  },
  {
    pattern: /\b(ownership|borrowing|lifetimes?|smart pointers?)\b/i,
    keywords: ['quản lý bộ nhớ Rust', 'Borrow Checker'],
  },
  {
    pattern: /\b(axum|actix|tokio|sqlx|leptos|tauri|bevy)\b/i,
    keywords: ['framework Rust', 'Rust ecosystem'],
  },
  {
    pattern: /(\.net|dotnet|asp\.net|ef core|blazor|maui|aspire)/i,
    keywords: ['lập trình .NET', '.NET roadmap', 'ASP.NET Core'],
  },
  {
    pattern: /\bc#/i,
    keywords: ['C#', 'lập trình C#'],
  },
  {
    pattern: /\b(native aot|benchmark|hiệu năng|performance|vps)\b/i,
    keywords: ['tối ưu hiệu năng backend', 'benchmark production'],
  },
  {
    pattern: /\b(postgresql|postgres|sql|database)\b/i,
    keywords: ['PostgreSQL', 'tối ưu cơ sở dữ liệu'],
  },
  {
    pattern: /\b(sso|rauthy|oidc|pkce|bảo mật|security|pqc|hậu lượng tử)\b/i,
    keywords: ['bảo mật hệ thống', 'SSO OIDC'],
  },
  {
    pattern: /\b(kiến trúc|architecture|microservices|distributed)\b/i,
    keywords: ['kiến trúc hệ thống', 'system design'],
  },
  {
    pattern: /\b(ai|agent|llm|mcp)\b/i,
    keywords: ['AI engineering', 'AI Agent'],
  },
  {
    pattern: /\b(điểm tin|tin tức|tuần)\b/i,
    keywords: ['điểm tin công nghệ', 'tin tức lập trình'],
  },
];

const VIETNAMESE_CHAR_PATTERN =
  /[ăâđêôơưĂÂĐÊÔƠƯáàảãạấầẩẫậắằẳẵặéèẻẽẹếềểễệíìỉĩịóòỏõọốồổỗộớờởỡợúùủũụứừửữựýỳỷỹỵ]/;
const JAPANESE_CHAR_PATTERN = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9faf]/;

export function detectContentLanguage(
  text?: string | null,
): 'vi-VN' | 'en-US' | 'ja-JP' {
  const sample = (text || '').trim();
  if (!sample) {
    return 'vi-VN';
  }
  if (VIETNAMESE_CHAR_PATTERN.test(sample)) {
    return 'vi-VN';
  }
  if (JAPANESE_CHAR_PATTERN.test(sample)) {
    return 'ja-JP';
  }
  return 'en-US';
}

const CJK_CHAR_GLOBAL_PATTERN = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9faf]/g;

export function countPlainWords(htmlOrText?: string | null): number {
  const plain = stripHtml(htmlOrText);
  if (!plain) {
    return 0;
  }
  const cjkMatches = plain.match(CJK_CHAR_GLOBAL_PATTERN);
  const cjkCount = cjkMatches ? cjkMatches.length : 0;
  const nonCjkWords = plain
    .replace(CJK_CHAR_GLOBAL_PATTERN, ' ')
    .split(/\s+/)
    .filter(Boolean).length;
  return cjkCount + nonCjkWords;
}

export function estimateReadingMinutes(htmlOrText?: string | null): number {
  const plain = stripHtml(htmlOrText);
  if (!plain) {
    return 1;
  }
  const cjkMatches = plain.match(CJK_CHAR_GLOBAL_PATTERN);
  const cjkCount = cjkMatches ? cjkMatches.length : 0;
  const nonCjkWords = plain
    .replace(CJK_CHAR_GLOBAL_PATTERN, ' ')
    .split(/\s+/)
    .filter(Boolean).length;
  const minutes = cjkCount / 500 + nonCjkWords / 220;
  return Math.max(1, Math.ceil(minutes));
}

export function extractPostKeywords(
  post: Pick<IPostItemDetail, 'title' | 'description' | 'categories'>,
  maxKeywords = 12,
): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  const pushKeyword = (raw?: string | null) => {
    const clean = (raw || '').trim();
    if (!clean) return;
    const key = clean.toLowerCase();
    if (seen.has(key) || result.length >= maxKeywords) return;
    seen.add(key);
    result.push(clean);
  };

  if (Array.isArray(post.categories)) {
    for (const cat of post.categories) {
      pushKeyword(cat);
    }
  }

  const signalText = `${post.title || ''} ${stripHtml(post.description) || ''} ${(post.categories || []).join(' ')}`;
  for (const rule of TOPIC_KEYWORD_RULES) {
    if (rule.pattern.test(signalText)) {
      for (const kw of rule.keywords) {
        pushKeyword(kw);
      }
    }
  }

  pushKeyword(SITE_NAME);
  return result;
}

export function extractCvSkillsForSeo(
  cvData: ICvEnvelopeResponse,
  maxSkills = 25,
): string[] {
  const skills = new Set<string>();
  const blocks = Array.isArray(cvData.cv?.blocks) ? cvData.cv.blocks : [];

  for (const block of blocks) {
    if (!block?.visible || !block.data) {
      continue;
    }

    if (block.type === 'skills' || block.type === 'tech_stack') {
      const data = block.data as Partial<ISkillsData | ITechStackData>;
      if (Array.isArray(data.groups)) {
        for (const group of data.groups) {
          if (!Array.isArray(group?.items)) continue;
          for (const item of group.items) {
            const name = typeof item?.name === 'string' ? item.name.trim() : '';
            if (name) {
              skills.add(name);
            }
          }
        }
      }
    }

    if (skills.size >= maxSkills) {
      break;
    }
  }

  return Array.from(skills).slice(0, maxSkills);
}

export function extractCvKeywords(cvData: ICvEnvelopeResponse): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  const pushKeyword = (raw?: string | null) => {
    const clean = (raw || '').trim();
    if (!clean) return;
    const key = clean.toLowerCase();
    if (seen.has(key) || result.length >= 16) return;
    seen.add(key);
    result.push(clean);
  };

  const fullName =
    cvData.cv.fullName?.trim() || cvData.user.fullName?.trim() || '';
  const username = cvData.user.username?.trim() || '';
  pushKeyword(fullName);
  if (username) {
    pushKeyword(`@${username}`);
  }
  pushKeyword(cvData.cv.headline);

  for (const skill of extractCvSkillsForSeo(cvData, 10)) {
    pushKeyword(skill);
  }

  pushKeyword('CV lập trình viên');
  pushKeyword('Developer Portfolio');
  pushKeyword(SITE_NAME);

  return result;
}
