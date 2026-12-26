declare module 'virtual:app-css-inline' {
  const css: string;
  export default css;
}

declare module 'virtual:i18n-core-vi' {
  const coreVi: Record<string, unknown>;
  export default coreVi;
}

declare module 'virtual:i18n-ssr-resources' {
  const resources: Record<string, { translation: Record<string, unknown> }>;
  export default resources;
}
