export type InterviewDifficulty = 'Easy' | 'Medium' | 'Hard';

export type InterviewOutcome = 'Offer' | 'Passed' | 'Pending' | 'Rejected';

export type InterviewLevel =
  | 'Intern'
  | 'Fresher'
  | 'Junior'
  | 'Mid-Level'
  | 'Senior'
  | 'Staff / Lead'
  | 'Manager';

export type InterviewSortMode = 'newest' | 'helpful' | 'mine';

export interface IInterviewQuestion {
  question: string;
  answerHint: string;
}

export interface IInterviewAuthor {
  username: string;
  fullName: string;
  avatarUrl: string;
  isAnonymous: boolean;
}

export interface IInterviewItem {
  id: string;
  author: IInterviewAuthor;
  company: string;
  role: string;
  level: string;
  location: string;
  interviewDate: string;
  difficulty: InterviewDifficulty;
  outcome: InterviewOutcome;
  roundsSummary: string;
  questions: IInterviewQuestion[];
  content: string;
  tips: string;
  salaryRange: string;
  tags: string[];
  slug: string;
  helpfulCount: number;
  hasMarkedHelpful: boolean;
  isOwner: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface IInterviewStats {
  total: number;
  companiesCount: number;
  offerRate: number;
}

export interface IInterviewListResponse {
  interviews: IInterviewItem[];
  stats: IInterviewStats;
}

export interface IInterviewListParams {
  search?: string;
  difficulty?: string;
  outcome?: string;
  tag?: string;
  sort?: InterviewSortMode;
}

export interface ICreateInterviewPayload {
  company: string;
  role: string;
  level: string;
  location: string;
  interviewDate: string;
  difficulty: InterviewDifficulty;
  outcome: InterviewOutcome;
  roundsSummary: string;
  questions: IInterviewQuestion[];
  content: string;
  tips: string;
  salaryRange: string;
  tags: string[];
  isAnonymous: boolean;
}

export interface IInterviewMutationResponse {
  message: string;
  interview: IInterviewItem;
}

export interface IInterviewHelpfulResponse {
  helpfulCount: number;
  hasMarkedHelpful: boolean;
}

export const INTERVIEW_LEVELS: InterviewLevel[] = [
  'Intern',
  'Fresher',
  'Junior',
  'Mid-Level',
  'Senior',
  'Staff / Lead',
  'Manager',
];

export const INTERVIEW_DIFFICULTIES: {
  value: InterviewDifficulty;
  label: string;
}[] = [
  { value: 'Easy', label: 'Dễ' },
  { value: 'Medium', label: 'Trung bình' },
  { value: 'Hard', label: 'Khó' },
];

export const INTERVIEW_OUTCOMES: {
  value: InterviewOutcome;
  label: string;
}[] = [
  { value: 'Offer', label: 'Nhận Offer' },
  { value: 'Passed', label: 'Đậu vòng PV' },
  { value: 'Pending', label: 'Đang chờ' },
  { value: 'Rejected', label: 'Chưa đạt' },
];

export type InterviewTranslateFn = (key: string) => string;

export function getDifficultyLabel(
  difficulty: string,
  t?: InterviewTranslateFn,
): string {
  switch (difficulty) {
    case 'Easy':
      return t ? t('pages.interviews.difficulty.easy') : 'Dễ';
    case 'Hard':
      return t ? t('pages.interviews.difficulty.hard') : 'Khó';
    default:
      return t ? t('pages.interviews.difficulty.medium') : 'Trung bình';
  }
}

export function getOutcomeLabel(
  outcome: string,
  t?: InterviewTranslateFn,
): string {
  switch (outcome) {
    case 'Offer':
      return t ? t('pages.interviews.outcome.offer') : 'Nhận Offer';
    case 'Passed':
      return t ? t('pages.interviews.outcome.passed') : 'Đậu vòng PV';
    case 'Rejected':
      return t ? t('pages.interviews.outcome.rejected') : 'Chưa đạt';
    default:
      return t ? t('pages.interviews.outcome.pending') : 'Đang chờ';
  }
}

export function getDifficultyBadgeClasses(difficulty: string): string {
  switch (difficulty) {
    case 'Easy':
      return 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300';
    case 'Hard':
      return 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300';
    default:
      return 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300';
  }
}

export function getOutcomeBadgeClasses(outcome: string): string {
  switch (outcome) {
    case 'Offer':
      return 'border-emerald-500/35 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300';
    case 'Passed':
      return 'border-sky-500/35 bg-sky-500/15 text-sky-800 dark:text-sky-300';
    case 'Rejected':
      return 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300';
    default:
      return 'border-violet-500/30 bg-violet-500/10 text-violet-700 dark:text-violet-300';
  }
}

export function isAuthFailureMessage(message?: string): boolean {
  if (!message) return false;
  const lower = message.toLowerCase();
  return (
    lower.includes('access denied') ||
    lower.includes('no token') ||
    lower.includes('invalid token') ||
    lower.includes('unauthorized') ||
    lower.includes('jwt')
  );
}
