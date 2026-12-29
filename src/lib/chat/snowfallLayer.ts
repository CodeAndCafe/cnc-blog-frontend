/**
 * Pure layering helpers for WinterSnowfall so snowfall renders cleanly on
 * blog/home backgrounds during winter while NEVER painting over /messenger
 * threads or /mini-game interactive tabletop arenas.
 */

export interface ISnowfallLayerConfig {
  isMessengerRoute: boolean;
  isMiniGameRoute?: boolean;
  shouldAnimate: boolean;
  zIndexClass: string;
  layerState:
    | 'active-background'
    | 'suppressed-messenger'
    | 'suppressed-minigame';
}

export function isMessengerRoutePathname(
  pathname: string | null | undefined,
): boolean {
  if (!pathname) return false;
  return pathname === '/messenger' || pathname.startsWith('/messenger/');
}

export function isMiniGameRoutePathname(
  pathname: string | null | undefined,
): boolean {
  if (!pathname) return false;
  return pathname === '/mini-game' || pathname.startsWith('/mini-game/');
}

export function resolveSnowfallLayerConfig(
  pathname: string | null | undefined,
): ISnowfallLayerConfig {
  const isMessengerRoute = isMessengerRoutePathname(pathname);
  if (isMessengerRoute) {
    return {
      isMessengerRoute: true,
      isMiniGameRoute: false,
      shouldAnimate: false,
      zIndexClass: '-z-10',
      layerState: 'suppressed-messenger',
    };
  }
  const isMiniGameRoute = isMiniGameRoutePathname(pathname);
  if (isMiniGameRoute) {
    return {
      isMessengerRoute: false,
      isMiniGameRoute: true,
      shouldAnimate: false,
      zIndexClass: '-z-10',
      layerState: 'suppressed-minigame',
    };
  }
  return {
    isMessengerRoute: false,
    isMiniGameRoute: false,
    shouldAnimate: true,
    zIndexClass: 'z-[5]',
    layerState: 'active-background',
  };
}
