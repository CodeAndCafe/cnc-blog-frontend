import type { TeamMemberKey } from '@/lib/about/meta';

export type StackLayerId =
  | 'clients'
  | 'realtime'
  | 'rust-core'
  | 'security'
  | 'data-runtime';

export type BriefTrackId =
  | 'web_product'
  | 'realtime_platform'
  | 'mobile_app'
  | 'arch_review';

export type BriefTimelineId = 'sprint_2w' | 'mvp_4_6w' | 'ongoing';

export type BriefSquadId = 'full_trio' | 'ui_fullstack' | 'core_fullstack';

export interface ITeamMemberProfile {
  key: TeamMemberKey;
  username: string;
  fullName: string;
  shortName: string;
  accentHexDark: string;
  accentHexLight: string;
  roleBadge: string;
  roleTitle: string;
  summary: string;
  codeAndCafeFocus: string;
  skills: string[];
  labId: TeamMemberKey;
  labShortLabel: string;
  cvUrl: string;
}

export interface IArchitectureLayer {
  id: StackLayerId;
  index: number;
  code: string;
  title: string;
  subtitle: string;
  protocol: string;
  stackTags: string[];
  decision: string;
  contributors: TeamMemberKey[];
  livePath: string;
  liveLabel: string;
}

export interface IGeneratedBrief {
  trackLabel: string;
  timelineLabel: string;
  squadLabel: string;
  stack: string[];
  allocations: Array<{
    memberKey: TeamMemberKey;
    name: string;
    role: string;
    focus: string;
  }>;
  phases: string[];
  copyText: string;
}

export interface IAboutCopy {
  nav: {
    ariaLabel: string;
    localeGroupAriaLabel: string;
    items: {
      stage: string;
      labs: string;
      architecture: string;
      team: string;
    };
    memberLinks: {
      cvStudio: string;
      myCv: string;
      backBlog: string;
    };
  };
  hero: {
    kicker: string;
    title: string;
    subtitle: string;
    primaryCta: string;
    secondaryCta: string;
    interactionHint: string;
    memberNodeLabels: Record<TeamMemberKey, string>;
    coreNodeLabel: string;
    modeLabels: {
      solid: string;
      wireframe: string;
      points: string;
    };
    controls: {
      zoomIn: string;
      zoomOut: string;
      resetCamera: string;
      openLab: string;
      inspectArchitecture: string;
    };
    telemetryLabels: {
      fps: string;
      frameMs: string;
      tris: string;
      drawCalls: string;
      camera: string;
      renderer: string;
    };
  };
  labs: {
    kicker: string;
    title: string;
    subtitle: string;
    tabLabels: Record<TeamMemberKey, string>;
    tabSubtitles: Record<TeamMemberKey, string>;
    phuoc: {
      title: string;
      subtitle: string;
      stiffnessLabel: string;
      dampingLabel: string;
      massLabel: string;
      tiltLabel: string;
      blurLabel: string;
      alphaLabel: string;
      surfaceToggleLabel: string;
      lightSurfaceLabel: string;
      darkSurfaceLabel: string;
      presetsLabel: string;
      presets: {
        tactile: string;
        snappy: string;
        elastic: string;
        crisp: string;
      };
      metrics: {
        dampingRatio: string;
        overshoot: string;
        settlingTime: string;
        contrastRatio: string;
      };
      preview: {
        cardTitle: string;
        cardMeta: string;
        dragHint: string;
        buttonLabel: string;
        toggleLabel: string;
        segments: [string, string, string];
        curveTitle: string;
      };
    };
    nguyen: {
      title: string;
      subtitle: string;
      loadLabel: string;
      workersLabel: string;
      poolLabel: string;
      cacheHitLabel: string;
      policyLabel: string;
      policies: {
        semaphore: string;
        dropTail: string;
        adaptiveShed: string;
      };
      presetsLabel: string;
      presets: {
        blogRead: string;
        sseFanout: string;
        chatBurst: string;
        coldCache: string;
      };
      burstButtonLabel: string;
      resetButtonLabel: string;
      pauseLabel: string;
      resumeLabel: string;
      metrics: {
        throughput: string;
        p50: string;
        p95: string;
        p99: string;
        queueDepth: string;
        poolUtil: string;
        shedRate: string;
      };
      pipelineStages: {
        router: string;
        cache: string;
        workers: string;
        pgPool: string;
        egress: string;
      };
    };
    hieu: {
      title: string;
      subtitle: string;
      pingButtonLabel: string;
      pingingLabel: string;
      autoPollLabel: string;
      flowsLabel: string;
      flows: {
        ssrBlog: { label: string; summary: string; hops: string[] };
        sseMessenger: { label: string; summary: string; hops: string[] };
        oidcPkce: { label: string; summary: string; hops: string[] };
        lynxAndroid: { label: string; summary: string; hops: string[] };
      };
      endpoints: {
        webHealthLabel: string;
        apiHealthLabel: string;
      };
      statusLabels: {
        idle: string;
        checking: string;
        healthy: string;
        degraded: string;
        offline: string;
      };
      metrics: {
        rtt: string;
        minP50Max: string;
        httpStatus: string;
        uptime: string;
        payloadToggle: string;
        emptyProbeHint: string;
      };
    };
  };
  architecture: {
    kicker: string;
    title: string;
    subtitle: string;
    explodeLabel: string;
    interactionHint: string;
    presets: {
      isometric: string;
      side: string;
      top: string;
      reset: string;
    };
    inspector: {
      protocolLabel: string;
      stackLabel: string;
      decisionLabel: string;
      contributorsLabel: string;
      openLiveLabel: string;
      layerSelectAriaLabel: string;
    };
    layers: IArchitectureLayer[];
  };
  team: {
    kicker: string;
    title: string;
    subtitle: string;
    openCvLabel: string;
    openLabLabel: string;
    focusLabel: string;
    liveCvBadge: string;
    githubLabel: string;
    linkedinLabel: string;
    websiteLabel: string;
    members: ITeamMemberProfile[];
  };
  brief: {
    kicker: string;
    title: string;
    subtitle: string;
    trackLabel: string;
    timelineLabel: string;
    squadLabel: string;
    noteLabel: string;
    notePlaceholder: string;
    tracks: Record<BriefTrackId, { label: string; hint: string }>;
    timelines: Record<BriefTimelineId, string>;
    squads: Record<BriefSquadId, { label: string; hint: string }>;
    previewTitle: string;
    stackLabel: string;
    allocationLabel: string;
    phasesLabel: string;
    copyCta: string;
    copiedCta: string;
    copyFailedCta: string;
    messengerCta: string;
    signInMessengerCta: string;
    cvLinksHeading: string;
    privacyNote: string;
  };
}

/* ============================================================================
 * Balanced 3-Engineer Team Copy & Code & Cafe 5-Layer Architecture
 * ========================================================================== */

export const MEMBER_ACCENTS: Record<
  TeamMemberKey,
  { light: string; dark: string }
> = {
  phuoc: { light: '#6941c6', dark: '#b692f6' },
  nguyen: { light: '#026aa2', dark: '#38bdf8' },
  hieu: { light: '#b82d08', dark: '#fb923c' },
};
