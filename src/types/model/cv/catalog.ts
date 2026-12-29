import type { CvBlockType } from './schema';

export const CV_ACCENT_PRESETS = [
  { name: 'Apple Blue', hex: '#0071e3' },
  { name: 'Graphite Titanium', hex: '#4b5563' },
  { name: 'Royal Purple', hex: '#6941c6' },
  { name: 'Indigo Code', hex: '#3538cd' },
  { name: 'Editorial Rose', hex: '#c11574' },
  { name: 'Ocean Blue', hex: '#026aa2' },
  { name: 'Emerald Leaf', hex: '#027a48' },
  { name: 'Warm Terracotta', hex: '#c4320a' },
  { name: 'Catppuccin Mauve', hex: '#8839ef' },
  { name: 'Tokyo Night Blue', hex: '#2260c4' },
  { name: 'Dracula Purple', hex: '#644ac9' },
  { name: 'Gruvbox Ochre', hex: '#af3a03' },
  { name: 'Solarized Teal', hex: '#1a6fa8' },
  { name: 'Kanagawa Indigo', hex: '#445f91' },
  { name: 'Monokai Coral', hex: '#c72857' },
  { name: 'Geist Mono', hex: '#171717' },
] as const;

export const CV_BLOCK_CATALOG: Array<{
  type: CvBlockType;
  label: string;
  shortDesc: string;
  badge?: string;
}> = [
  {
    type: 'apple_bento',
    label: 'Apple Bento Grid',
    shortDesc: 'Lưới Bento 12 cột bất đối xứng chuẩn Keynote với chỉ số & icon',
    badge: 'Apple',
  },
  {
    type: 'impact_spotlight',
    label: 'Impact Case Study',
    shortDesc:
      'Thẻ dự án flagship theo cấu trúc Challenge → Architecture → Impact',
    badge: 'Apple',
  },
  {
    type: 'tech_stack',
    label: 'Tech Specs Ecosystem',
    shortDesc:
      'Ma trận năng lực chuẩn Apple Spec Sheet (Core / Proficient / Familiar)',
    badge: 'Apple',
  },
  {
    type: 'quote_manifesto',
    label: 'Keynote Quote / Philosophy',
    shortDesc: 'Tuyên ngôn & triết lý làm việc tối giản, giàu khoảng thở',
    badge: 'Apple',
  },
  {
    type: 'credentials_bar',
    label: 'Credentials & Spec Strip',
    shortDesc: 'Học vấn, ngoại ngữ (thang 5 nấc), chứng chỉ & giải thưởng',
    badge: 'Apple',
  },
  {
    type: 'rich_canvas',
    label: 'Khối Tự Do (Rich Canvas)',
    shortDesc: 'Trình soạn thảo tự do: văn bản, ảnh, code, trích dẫn',
  },
  {
    type: 'experience',
    label: 'Kinh Nghiệm (Timeline)',
    shortDesc: 'Chức danh, công ty, mốc thời gian & thành tựu',
  },
  {
    type: 'projects',
    label: 'Dự Án Nổi Bật',
    shortDesc: 'Showcase dự án kèm ảnh cover, tech stack & link',
  },
  {
    type: 'skills',
    label: 'Kỹ Năng & Công Nghệ',
    shortDesc: 'Hiển thị dạng thẻ tag, thanh mức độ hoặc nhóm',
  },
  {
    type: 'metrics',
    label: 'Con Số Ấn Tượng',
    shortDesc: 'Các chỉ số nổi bật (năm KN, dự án, độc giả...)',
  },
  {
    type: 'custom_cards',
    label: 'Lưới Thẻ Tự Chế',
    shortDesc: 'Sáng chế thẻ giải thưởng, dịch vụ, sách, setup...',
  },
  {
    type: 'education',
    label: 'Học Vấn & Chứng Chỉ',
    shortDesc: 'Trường học, bằng cấp, chứng chỉ chuyên môn',
  },
  {
    type: 'gallery',
    label: 'Bộ Sưu Tập Ảnh',
    shortDesc: 'Lưới hình ảnh moodboard, sản phẩm hoặc khoảnh khắc',
  },
  {
    type: 'callout',
    label: 'Trích Dẫn / CTA Banner',
    shortDesc: 'Khối kêu gọi hợp tác hoặc tuyên ngôn cá nhân',
  },
  {
    type: 'links',
    label: 'Liên Kết (Link-in-Bio)',
    shortDesc: 'Danh sách liên kết tương tác đẹp mắt',
  },
];
