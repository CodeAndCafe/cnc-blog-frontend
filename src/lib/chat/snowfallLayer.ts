/**
 * Pure layering helpers for WinterSnowfall so snowfall renders cleanly on
 * blog/home backgrounds during winter while NEVER painting over /messenger
 * threads, composer, or emoji/sticker picker UI.
 */

export interface ISnowfallLayerConfig {
  isMessengerRoute: boolean;
  shouldAnimate: boolean;
  zIndexClass: string;
  layerState: 'active-background' | 'suppressed-messenger';
}

export function isMessengerRoutePathname(
  pathname: string | null | undefined,
): boolean {
  if (!pathname) return false;
  return pathname === '/messenger' || pathname.startsWith('/messenger/');
}

export function resolveSnowfallLayerConfig(
  pathname: string | null | undefined,
): ISnowfallLayerConfig {
  const isMessengerRoute = isMessengerRoutePathname(pathname);
  if (isMessengerRoute) {
    return {
      isMessengerRoute: true,
      shouldAnimate: false,
      zIndexClass: '-z-10',
      layerState: 'suppressed-messenger',
    };
  }
  return {
    isMessengerRoute: false,
    shouldAnimate: true,
    zIndexClass: 'z-[5]',
    layerState: 'active-background',
  };
}
