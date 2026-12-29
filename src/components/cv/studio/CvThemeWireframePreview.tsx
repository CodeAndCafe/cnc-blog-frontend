import type { ThemePresetMeta } from '@/lib/theme-presets';

export interface CvThemeWireframePreviewProps {
  item: ThemePresetMeta;
  isDark: boolean;
}

export function CvThemeWireframePreview({
  item,
  isDark,
}: CvThemeWireframePreviewProps) {
  const canvas = isDark ? item.swatches.canvasDark : item.swatches.canvasLight;
  const card = isDark ? item.swatches.cardDark : item.swatches.cardLight;
  const accent = isDark ? item.swatches.accentDark : item.swatches.accentLight;
  const amp = isDark ? item.swatches.brandAmpDark : item.swatches.brandAmpLight;
  const neutralLine = isDark
    ? 'rgba(255, 255, 255, 0.36)'
    : 'rgba(17, 17, 17, 0.32)';

  return (
    <span
      aria-hidden="true"
      className="relative flex h-12 w-full items-center justify-between overflow-hidden rounded-lg p-1.5"
      style={{
        backgroundColor: canvas,
        boxShadow: 'inset 0 0 0 1px rgba(128, 128, 128, 0.22)',
      }}
    >
      <span
        className="flex h-full flex-1 flex-col justify-between rounded-md p-1.5"
        style={{ backgroundColor: card }}
      >
        <span className="flex items-center justify-between gap-1">
          <span className="flex items-center gap-1">
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: accent }}
            />
            <span
              className="h-1.5 w-9 rounded-full"
              style={{ backgroundColor: neutralLine }}
            />
          </span>
          <span
            className="h-1.5 w-1.5 rounded-full"
            style={{ backgroundColor: amp }}
          />
        </span>
        <span className="flex items-center gap-1">
          <span
            className="h-1.5 w-12 rounded-full"
            style={{ backgroundColor: accent }}
          />
          <span
            className="h-1.5 w-5 rounded-full"
            style={{ backgroundColor: neutralLine }}
          />
        </span>
      </span>
    </span>
  );
}
