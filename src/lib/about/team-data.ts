export {
  generateProjectBrief,
  getAboutCopy,
  hasAboutCopyLoaded,
  loadAboutCopy,
  registerAboutCopyMap,
} from './team/brief-generator';
export type {
  BriefSquadId,
  BriefTimelineId,
  BriefTrackId,
  IAboutCopy,
  IArchitectureLayer,
  IGeneratedBrief,
  ITeamMemberProfile,
  StackLayerId,
} from './team/types';
export type {
  AboutLocale,
  IAboutTeamPayload,
  ISanitizedMemberCv,
  TeamMemberKey,
} from '@/lib/about/meta';
export {
  ABOUT_METADATA,
  normalizeAboutLocale,
  sanitizeCvForAbout,
  TEAM_MEMBER_ORDER,
  TEAM_USERNAMES,
} from '@/lib/about/meta';
