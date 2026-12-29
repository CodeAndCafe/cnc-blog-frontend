declare module 'virtual:i18n-core-vi' {
  const coreVi: Record<string, unknown>;
  export default coreVi;
}

declare module 'virtual:i18n-mobile-app-vi' {
  const mobileAppVi: Record<string, unknown>;
  export default mobileAppVi;
}

declare module 'virtual:i18n-ssr-resources' {
  const resources: Record<string, { translation: Record<string, unknown> }>;
  export default resources;
}

declare module 'virtual:about-ssr-copy' {
  import type { AboutLocale, IAboutCopy } from '@/lib/about/team-data';
  const aboutSsrCopy: Partial<Record<AboutLocale, IAboutCopy>>;
  export default aboutSsrCopy;
}

declare module 'virtual:theme-preset-boot-map' {
  const bootMap: {
    keys: readonly string[];
    presets: Record<string, string>;
  };
  export default bootMap;
}
