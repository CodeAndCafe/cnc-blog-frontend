'use client';

import React, { memo, useEffect, useRef } from 'react';

import type { GunnyMatchController } from '@/lib/minigame/gunny/matchController';

import { GunnyStage } from '@/components/minigame/gunny/GunnyStage';

export interface GunnyCanvasProps {
  controller: GunnyMatchController;
  overviewMode: boolean;
}

/** Mounts the arena. After that it draws itself without React. */
export const GunnyCanvas = memo(function GunnyCanvas({
  controller,
  overviewMode,
}: GunnyCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<GunnyStage | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const stage = new GunnyStage(canvas, container, controller);
    stageRef.current = stage;
    return () => {
      stage.destroy();
      stageRef.current = null;
    };
  }, [controller]);

  useEffect(() => {
    stageRef.current?.setOverview(overviewMode);
  }, [controller, overviewMode]);

  return (
    <div
      ref={containerRef}
      className="gn-canvas-stage"
      aria-label="Gunny II Battle Arena Canvas"
    >
      <canvas ref={canvasRef} className="gn-canvas-el" />
      <div className="gn-canvas-hint">Kéo màn hình để quan sát bản đồ</div>
    </div>
  );
});
