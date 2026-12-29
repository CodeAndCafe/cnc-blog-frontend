import type { CredentialKind, ICvProfile } from '@/types/model/cv';

export type CvChromeLocale = 'vi' | 'en' | 'ja';

const VIETNAMESE_DIACRITICS_RE =
  /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđÀÁẠẢÃÂẦẤẬẨẪĂẰẮẶẲẴÈÉẸẺẼÊỀẾỆỂỄÌÍỊỈĨÒÓỌỎÕÔỒỐỘỔỖƠỜỚỢỞỠÙÚỤỦŨƯỪỨỰỬỮỲÝỴỶỸĐ]/;

export function detectCvLocale(cv: ICvProfile): CvChromeLocale {
  const parts: string[] = [
    cv.headline || '',
    cv.tagline || '',
    cv.bio || '',
    cv.availability || '',
    ...(cv.blocks || []).flatMap((b) => [b.title || '', b.subtitle || '']),
  ];
  const sample = parts.join(' ').trim();
  if (!sample) return 'vi';
  return VIETNAMESE_DIACRITICS_RE.test(sample) ? 'vi' : 'en';
}

export interface CvChromeCopy {
  share: string;
  copied: string;
  print: string;
  edit: string;
  overview: string;
  articles: string;
  postsTitle: (username: string) => string;
  postsSubtitle: string;
  postsCount: (count: number) => string;
  emptyBlocksTitle: string;
  emptyBlocksOwner: string;
  emptyBlocksVisitor: string;
  emptyRich: string;
  noImage: string;
  explore: string;
  challenge: string;
  architecture: string;
  outcome: string;
  core: string;
  proficient: string;
  familiar: string;
  credentialKinds: Record<CredentialKind, string>;
}

export const CV_CHROME_COPY: Record<CvChromeLocale, CvChromeCopy> = {
  en: {
    share: 'Share CV',
    copied: 'Copied URL',
    print: 'Print / PDF',
    edit: 'Edit CV',
    overview: 'Overview',
    articles: 'Articles',
    postsTitle: (username) => `Posts by @${username}`,
    postsSubtitle: 'Published articles on Code & Cafe',
    postsCount: (count) => `${count} ${count === 1 ? 'article' : 'articles'}`,
    emptyBlocksTitle: 'No visible sections yet',
    emptyBlocksOwner:
      'Open CV Studio to add Apple Bento, Case Studies, Experience, or custom blocks.',
    emptyBlocksVisitor: 'The owner is currently curating sections for this CV.',
    emptyRich: 'This free-form canvas block has no content yet.',
    noImage: 'No image',
    explore: 'Explore',
    challenge: 'Challenge',
    architecture: 'Architecture',
    outcome: 'Impact',
    core: 'Core',
    proficient: 'Proficient',
    familiar: 'Familiar',
    credentialKinds: {
      education: 'Education',
      language: 'Language',
      certification: 'Certification',
      award: 'Award',
    },
  },
  vi: {
    share: 'Chia sẻ CV',
    copied: 'Đã sao chép URL',
    print: 'In / Xuất PDF',
    edit: 'Sáng chế CV',
    overview: 'Tổng quan',
    articles: 'Bài viết',
    postsTitle: (username) => `Bài viết bởi @${username}`,
    postsSubtitle: 'Các bài viết đã xuất bản trên Code & Cafe',
    postsCount: (count) => `${count} bài viết`,
    emptyBlocksTitle: 'Chưa có khối nội dung nào được hiển thị',
    emptyBlocksOwner:
      'Mở CV Studio để thêm Kinh nghiệm, Dự án, Apple Bento hoặc Khối sáng chế tự do.',
    emptyBlocksVisitor:
      'Chủ sở hữu đang hoàn thiện các phần nội dung trên trang CV này.',
    emptyRich: 'Khối sáng chế tự do chưa có nội dung.',
    noImage: 'Chưa có ảnh',
    explore: 'Khám phá',
    challenge: 'Bài toán',
    architecture: 'Kiến trúc',
    outcome: 'Kết quả',
    core: 'Cốt lõi',
    proficient: 'Thành thạo',
    familiar: 'Quen thuộc',
    credentialKinds: {
      education: 'Học vấn',
      language: 'Ngôn ngữ',
      certification: 'Chứng chỉ',
      award: 'Giải thưởng',
    },
  },
  ja: {
    share: 'CVを共有',
    copied: 'URLをコピー済み',
    print: '印刷 / PDF保存',
    edit: 'CVを編集',
    overview: '概要',
    articles: '記事',
    postsTitle: (username) => `@${username} の記事`,
    postsSubtitle: 'Code & Cafe で公開された記事',
    postsCount: (count) => `${count} 件の記事`,
    emptyBlocksTitle: '表示できるセクションがまだありません',
    emptyBlocksOwner:
      'CV Studio を開いて Apple Bento、ケーススタディ、経歴、カスタムブロックを追加できます。',
    emptyBlocksVisitor: '現在オーナーがCVのセクションを準備中です。',
    emptyRich: 'この自由記述ブロックにはまだ内容がありません。',
    noImage: '画像なし',
    explore: '詳しく見る',
    challenge: '課題',
    architecture: 'アーキテクチャ',
    outcome: '成果',
    core: 'コア',
    proficient: '実務レベル',
    familiar: '経験あり',
    credentialKinds: {
      education: '学歴',
      language: '言語',
      certification: '資格',
      award: '受賞歴',
    },
  },
};

export function getInitials(name?: string): string {
  const cleaned = (name || '').trim();
  if (!cleaned) return 'CV';
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0] || ''}${parts[1][0] || ''}`.toUpperCase();
  }
  return cleaned.slice(0, 2).toUpperCase();
}

export function formatEducationMeta(raw?: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  if (/^gpa\b/i.test(trimmed)) return trimmed;
  if (/^\d+([.,]\d+)?(\s*\/\s*\d+([.,]\d+)?)?$/.test(trimmed)) {
    return `GPA: ${trimmed}`;
  }
  return trimmed;
}

export function parseProficiencyLevel(
  raw?: number | string,
): { level: number; label?: string } | null {
  if (raw === undefined || raw === null || raw === '') return null;
  if (typeof raw === 'number' && !Number.isNaN(raw)) {
    if (raw <= 0) return null;
    const normalized = raw > 5 ? Math.round((raw / 100) * 5) : Math.round(raw);
    return { level: Math.max(1, Math.min(5, normalized)) };
  }
  const str = String(raw).trim();
  if (!str) return null;
  const numMatch = str.match(/^(\d+(?:\.\d+)?)(?:\s*\/\s*(\d+))?$/);
  if (numMatch) {
    const val = Number(numMatch[1]);
    const max = numMatch[2] ? Number(numMatch[2]) : val > 5 ? 100 : 5;
    if (val <= 0 || max <= 0) return null;
    return {
      level: Math.max(1, Math.min(5, Math.round((val / max) * 5))),
    };
  }
  const lower = str.toLowerCase();
  if (
    lower.includes('native') ||
    lower.includes('bilingual') ||
    lower.includes('c2') ||
    lower.includes('bản ngữ')
  ) {
    return { level: 5, label: str };
  }
  if (
    lower.includes('fluent') ||
    lower.includes('advanced') ||
    lower.includes('c1') ||
    lower.includes('professional') ||
    lower.includes('thành thạo')
  ) {
    return { level: 4, label: str };
  }
  if (
    lower.includes('intermediate') ||
    lower.includes('b2') ||
    lower.includes('working') ||
    lower.includes('trung cấp')
  ) {
    return { level: 3, label: str };
  }
  if (lower.includes('conversational') || lower.includes('b1')) {
    return { level: 2, label: str };
  }
  return { level: 3, label: str };
}
