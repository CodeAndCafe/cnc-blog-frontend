'use client';

import { Upload } from 'lucide-react';
import type React from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';

import { useTranslation } from '@/lib/i18n/engine';

export interface UseChatFileDropParams {
  enabled: boolean;
  resetKey?: string | null;
  onDropFiles: (files: File[]) => void;
}

export interface UseChatFileDropResult {
  isDraggingFiles: boolean;
  dragHandlers: {
    onDragEnter: (e: React.DragEvent<HTMLElement>) => void;
    onDragOver: (e: React.DragEvent<HTMLElement>) => void;
    onDragLeave: (e: React.DragEvent<HTMLElement>) => void;
    onDrop: (e: React.DragEvent<HTMLElement>) => void;
  };
}

export function useChatFileDrop({
  enabled,
  resetKey,
  onDropFiles,
}: UseChatFileDropParams): UseChatFileDropResult {
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const dragDepthRef = useRef<number>(0);
  const onDropFilesRef = useRef(onDropFiles);
  onDropFilesRef.current = onDropFiles;

  useEffect(() => {
    setIsDraggingFiles(false);
    dragDepthRef.current = 0;
  }, [resetKey, enabled]);

  const onDragEnter = useCallback(
    (e: React.DragEvent<HTMLElement>) => {
      if (!enabled) return;
      if (!Array.from(e.dataTransfer?.types || []).includes('Files')) return;
      e.preventDefault();
      dragDepthRef.current += 1;
      setIsDraggingFiles(true);
    },
    [enabled],
  );

  const onDragOver = useCallback(
    (e: React.DragEvent<HTMLElement>) => {
      if (!enabled) return;
      if (!Array.from(e.dataTransfer?.types || []).includes('Files')) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
    },
    [enabled],
  );

  const onDragLeave = useCallback(
    (e: React.DragEvent<HTMLElement>) => {
      if (!enabled) return;
      if (!Array.from(e.dataTransfer?.types || []).includes('Files')) return;
      e.preventDefault();
      dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
      if (dragDepthRef.current === 0) {
        setIsDraggingFiles(false);
      }
    },
    [enabled],
  );

  const onDrop = useCallback(
    (e: React.DragEvent<HTMLElement>) => {
      if (!enabled) return;
      e.preventDefault();
      dragDepthRef.current = 0;
      setIsDraggingFiles(false);
      const files = e.dataTransfer?.files
        ? Array.from(e.dataTransfer.files)
        : [];
      if (files.length > 0) {
        onDropFilesRef.current(files);
      }
    },
    [enabled],
  );

  return {
    isDraggingFiles,
    dragHandlers: {
      onDragEnter,
      onDragOver,
      onDragLeave,
      onDrop,
    },
  };
}

export function ChatFileDropOverlay({
  visible,
  compact = false,
}: {
  visible: boolean;
  compact?: boolean;
}) {
  const { t } = useTranslation();
  if (!visible) return null;

  return (
    <div
      className={`bg-[var(--color-11)]/95 pointer-events-none absolute z-40 flex flex-col items-center justify-center border-2 border-dashed border-[var(--color-02)] text-center shadow-lg ${
        compact
          ? 'inset-2 rounded-xl px-4'
          : 'inset-3 rounded-2xl px-6'
      }`}
    >
      <div
        className={`flex items-center justify-center bg-primary/15 text-[var(--color-02)] ${
          compact ? 'mb-1.5 h-10 w-10 rounded-xl' : 'mb-2 h-12 w-12 rounded-2xl'
        }`}
      >
        <Upload className={compact ? 'h-5 w-5' : 'h-6 w-6'} />
      </div>
      <p
        className={`font-bold text-[var(--color-01)] ${
          compact ? 'text-xs' : 'text-sm'
        }`}
      >
        {t('chat.dropFilesTitle')}
      </p>
      <p
        className={`text-[var(--color-05)] ${
          compact ? 'mt-0.5 text-[11px]' : 'mt-1 text-xs'
        }`}
      >
        {t('chat.dropFilesHint')}
      </p>
    </div>
  );
}
