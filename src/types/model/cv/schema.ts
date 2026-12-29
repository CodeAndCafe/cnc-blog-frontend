import type { ThemePresetId } from '@/lib/theme-presets';

import type { IPostItem } from '../posts';

export type CvThemePresetSelection = 'sync' | ThemePresetId;
export type CvAccentMode = 'preset' | 'custom';
export type CvVisitorPolarity = 'auto' | 'light' | 'dark';
export type CvPreviewPolarity = 'auto' | 'light' | 'dark' | 'print';

export type CvLayoutPreset =
  | 'apple'
  | 'editorial'
  | 'split'
  | 'bento'
  | 'minimal';
export type CvCoverStyle =
  | 'apple_mesh'
  | 'editorial'
  | 'aurora'
  | 'grid'
  | 'minimal';
export type CvBlockSpan = 'full' | 'half';
export type CvBlockStyleVariant =
  | 'default'
  | 'card'
  | 'bordered'
  | 'accent'
  | 'minimal';

export type CvBlockType =
  | 'apple_bento'
  | 'impact_spotlight'
  | 'tech_stack'
  | 'quote_manifesto'
  | 'credentials_bar'
  | 'rich_canvas'
  | 'experience'
  | 'projects'
  | 'skills'
  | 'education'
  | 'metrics'
  | 'gallery'
  | 'callout'
  | 'links'
  | 'custom_cards';

export interface ICvTheme {
  layout: CvLayoutPreset;
  accentColor: string;
  coverStyle: CvCoverStyle;
  coverImageUrl: string;
  showPosts: boolean;
  compactMode: boolean;
  themePreset?: CvThemePresetSelection;
  accentMode?: CvAccentMode;
  visitorPolarity?: CvVisitorPolarity;
}

export function resolveCvAccentMode(theme?: Partial<ICvTheme>): CvAccentMode {
  if (theme?.accentMode === 'preset' || theme?.accentMode === 'custom') {
    return theme.accentMode;
  }
  const hex = (theme?.accentColor || '').trim().toLowerCase();
  if (hex && hex !== '#6941c6' && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(hex)) {
    return 'custom';
  }
  return 'preset';
}

export function computeHexRelativeLuminance(hex: string): number {
  const cleaned = hex.trim().replace(/^#/, '');
  const full =
    cleaned.length === 3
      ? cleaned
          .split('')
          .map((ch) => ch + ch)
          .join('')
      : cleaned;
  if (!/^[0-9a-f]{6}$/i.test(full)) return 0;
  const toLinear = (channel: number) => {
    const s = channel / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  const r = toLinear(parseInt(full.slice(0, 2), 16));
  const g = toLinear(parseInt(full.slice(2, 4), 16));
  const b = toLinear(parseInt(full.slice(4, 6), 16));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function getContrastingAccentFg(hex: string): '#0a0a0a' | '#ffffff' {
  return computeHexRelativeLuminance(hex) > 0.36 ? '#0a0a0a' : '#ffffff';
}

export function uid(prefix = 'id'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export interface ICvSocialLink {
  id: string;
  platform: string;
  label: string;
  url: string;
}

export interface IRichCanvasData {
  html: string;
}

export interface IExperienceItem {
  id: string;
  role: string;
  company: string;
  period: string;
  location: string;
  description: string;
  highlights: string[];
  link: string;
}

export interface IExperienceData {
  items: IExperienceItem[];
}

export interface IProjectItem {
  id: string;
  name: string;
  role: string;
  period: string;
  description: string;
  imageUrl: string;
  techStack: string[];
  liveUrl: string;
  repoUrl: string;
  featured: boolean;
}

export interface IProjectsData {
  items: IProjectItem[];
}

export interface ISkillEntry {
  name: string;
  level: number;
}

export interface ISkillGroup {
  id: string;
  category: string;
  items: ISkillEntry[];
}

export interface ISkillsData {
  displayMode: 'tags' | 'bars' | 'groups';
  groups: ISkillGroup[];
}

export interface IEducationItem {
  id: string;
  school: string;
  degree: string;
  period: string;
  description: string;
  gpa: string;
}

export interface IEducationData {
  items: IEducationItem[];
}

export interface IMetricItem {
  id: string;
  value: string;
  label: string;
  detail: string;
}

export interface IMetricsData {
  items: IMetricItem[];
}

export interface IGalleryItem {
  id: string;
  imageUrl: string;
  caption: string;
  linkUrl: string;
}

export interface IGalleryData {
  columns: 2 | 3;
  items: IGalleryItem[];
}

export interface ICalloutData {
  emoji: string;
  heading: string;
  text: string;
  buttonLabel: string;
  buttonUrl: string;
}

export interface ILinkCardItem {
  id: string;
  title: string;
  subtitle: string;
  url: string;
  badge: string;
}

export interface ILinksData {
  items: ILinkCardItem[];
}

export interface ICustomCardItem {
  id: string;
  badge: string;
  title: string;
  subtitle: string;
  body: string;
  linkText: string;
  linkUrl: string;
}

export interface ICustomCardsData {
  columns: 1 | 2 | 3;
  items: ICustomCardItem[];
}

export type AppleBentoSize = 'wide' | 'square' | 'third';
export type AppleBentoTone = 'surface' | 'elevated' | 'accent';
export type AppleBentoIcon =
  | 'cpu'
  | 'layers'
  | 'shield'
  | 'globe'
  | 'sparkles'
  | 'code'
  | 'cloud'
  | 'award'
  | 'zap'
  | 'compass';

export interface IAppleBentoItem {
  id: string;
  eyebrow: string;
  title: string;
  metric: string;
  description: string;
  size: AppleBentoSize;
  tone: AppleBentoTone;
  icon: AppleBentoIcon;
  badge: string;
}

export interface IAppleBentoData {
  items: IAppleBentoItem[];
}

export interface IImpactMetric {
  value: string;
  label: string;
}

export interface IImpactSpotlightItem {
  id: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  role: string;
  period: string;
  challenge: string;
  architecture: string;
  outcome: string;
  metrics: IImpactMetric[];
  techStack: string[];
  liveUrl: string;
  repoUrl: string;
}

export interface IImpactSpotlightData {
  items: IImpactSpotlightItem[];
}

export type TechStackTier = 'core' | 'proficient' | 'familiar';

export interface ITechStackItem {
  name: string;
  tier: TechStackTier;
  note?: string;
}

export interface ITechStackGroup {
  id: string;
  category: string;
  summary: string;
  items: ITechStackItem[];
}

export interface ITechStackData {
  columns: 2 | 3;
  groups: ITechStackGroup[];
}

export interface IQuoteManifestoData {
  quote: string;
  author: string;
  role: string;
  eyebrow: string;
  align: 'center' | 'left';
}

export type CredentialKind =
  | 'education'
  | 'language'
  | 'certification'
  | 'award';

export interface ICredentialItem {
  id: string;
  kind: CredentialKind;
  title: string;
  organization: string;
  period: string;
  detail: string;
  proficiency?: number | string;
}

export interface ICredentialsBarData {
  items: ICredentialItem[];
}

export interface ICvBlock {
  id: string;
  type: CvBlockType;
  title: string;
  subtitle: string;
  visible: boolean;
  span: CvBlockSpan;
  styleVariant: CvBlockStyleVariant;
  data: Record<string, unknown>;
}

export interface ICvProfile {
  isPublished: boolean;
  fullName: string;
  headline: string;
  tagline: string;
  bio: string;
  location: string;
  availability: string;
  avatarUrl: string;
  publicEmail: string;
  phone: string;
  website: string;
  resumePdfUrl: string;
  theme: ICvTheme;
  socialLinks: ICvSocialLink[];
  blocks: ICvBlock[];
}

export interface IPublicUserSummary {
  id: string;
  username: string;
  fullName: string;
  avatarImageUrl: string;
  createdAt: string;
}

export interface ICvEnvelopeResponse {
  user: IPublicUserSummary;
  cv: ICvProfile;
  posts: IPostItem[];
  isCustomized: boolean;
  isOwner: boolean;
  updatedAt: string;
}

export interface ICvSaveResponse extends ICvEnvelopeResponse {
  message: string;
}

export interface ICvUpdatePayload extends ICvProfile {
  syncAccountProfile?: boolean;
}
