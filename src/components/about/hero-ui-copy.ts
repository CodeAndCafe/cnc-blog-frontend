import type { AboutLocale } from '@/lib/about/team-data';
import type { HeroRenderMode } from '@/lib/about/webgl2-hero-engine';

export interface IHeroUiCopy {
  modes: Record<HeroRenderMode, string>;
  modeGroupAria: string;
  zoomIn: string;
  zoomOut: string;
  resetCam: string;
  coreLabel: string;
  coreSub: string;
  openLab: string;
  inspectArch: string;
  dragHint: string;
  canvasAria: string;
}

export const HERO_UI_COPY: Record<AboutLocale, IHeroUiCopy> = {
  vi: {
    modes: {
      solid: 'Solid',
      wireframe: 'Wireframe',
      points: 'Points',
    },
    modeGroupAria: 'Chế độ dựng hình 3D',
    zoomIn: 'Phóng to góc nhìn 3D',
    zoomOut: 'Thu nhỏ góc nhìn 3D',
    resetCam: 'Đặt lại góc máy 3D',
    coreLabel: 'Code & Cafe',
    coreSub: '5 tầng hệ thống',
    openLab: 'Mở Lab',
    inspectArch: 'Xem kiến trúc 3D',
    dragHint: 'Kéo ngang để xoay 3D, bấm node để mở Lab',
    canvasAria: 'Sân khấu 3D WebGL2 mô phỏng lõi Code & Cafe và 3 kỹ sư',
  },
  en: {
    modes: {
      solid: 'Solid',
      wireframe: 'Wireframe',
      points: 'Points',
    },
    modeGroupAria: '3D shader render mode',
    zoomIn: 'Zoom in 3D camera',
    zoomOut: 'Zoom out 3D camera',
    resetCam: 'Reset 3D camera',
    coreLabel: 'Code & Cafe',
    coreSub: '5 stack rings',
    openLab: 'Open Lab',
    inspectArch: 'Inspect 3D Stack',
    dragHint: 'Drag to orbit 3D, click a node to open its Lab',
    canvasAria:
      'Interactive WebGL2 3D stage of Code & Cafe core and 3 engineers',
  },
  ja: {
    modes: {
      solid: 'Solid',
      wireframe: 'Wireframe',
      points: 'Points',
    },
    modeGroupAria: '3Dシェーダー表示モード',
    zoomIn: 'カメラをズームイン',
    zoomOut: 'カメラをズームアウト',
    resetCam: 'カメラをリセット',
    coreLabel: 'Code & Cafe',
    coreSub: '5層スタック',
    openLab: 'ラボを開く',
    inspectArch: '3D構成を見る',
    dragHint: 'ドラッグで回転、ノード選択でラボへ',
    canvasAria: 'Code & Cafeコアと3名のエンジニアのWebGL2 3Dステージ',
  },
};
