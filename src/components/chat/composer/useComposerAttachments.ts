'use client';

import type React from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { useTranslation } from '@/lib/i18n/engine';

import {
  type IPendingChatAttachment,
  type PendingAttachmentStatus,
  isPreviewableImageFile,
  isPreviewableVideoFile,
  validateIncomingChatFiles,
} from '@/components/chat/ChatAttachmentComposerStrip';
import { extractClipboardFiles } from '@/components/chat/composer/types';

export interface UseComposerAttachmentsParams {
  conversationId: string | null;
  compact: boolean;
  sendingConversationsRef: React.MutableRefObject<Set<string>>;
  setSendErrorByConversation: React.Dispatch<
    React.SetStateAction<Record<string, string>>
  >;
}

export interface UseComposerAttachmentsResult {
  mediaInputRef: React.RefObject<HTMLInputElement>;
  fileInputRef: React.RefObject<HTMLInputElement>;
  pendingFiles: IPendingChatAttachment[];
  pendingFilesRef: React.MutableRefObject<
    Record<string, IPendingChatAttachment[]>
  >;
  uploadProgress: number | null;
  addFiles: (incoming: File[]) => void;
  handleRemovePendingFile: (localId: string) => void;
  handleFileInputChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  handleComposerPaste: (e: React.ClipboardEvent<HTMLTextAreaElement>) => void;
  markAttachmentsStatus: (
    targetConvId: string,
    uploadedIds: Set<string>,
    status: PendingAttachmentStatus,
  ) => void;
  clearUploadedAttachments: (
    targetConvId: string,
    queuedItems: IPendingChatAttachment[],
    uploadedIds: Set<string>,
  ) => void;
  setUploadProgress: (targetConvId: string, percent: number) => void;
  clearUploadProgress: (targetConvId: string) => void;
}

export function useComposerAttachments({
  conversationId,
  compact,
  sendingConversationsRef,
  setSendErrorByConversation,
}: UseComposerAttachmentsParams): UseComposerAttachmentsResult {
  const { t } = useTranslation();
  const [pendingFilesByConversation, setPendingFilesByConversation] = useState<
    Record<string, IPendingChatAttachment[]>
  >({});
  const [uploadProgressByConversation, setUploadProgressByConversation] =
    useState<Record<string, number | null>>({});

  const mediaInputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const pendingFilesRef = useRef<Record<string, IPendingChatAttachment[]>>({});
  pendingFilesRef.current = pendingFilesByConversation;
  const objectUrlsRef = useRef<Set<string>>(new Set());
  const localIdSeqRef = useRef<number>(0);

  useEffect(() => {
    const urls = objectUrlsRef.current;
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
      urls.clear();
    };
  }, []);

  const pendingFiles = useMemo(
    () =>
      conversationId ? (pendingFilesByConversation[conversationId] ?? []) : [],
    [conversationId, pendingFilesByConversation],
  );
  const uploadProgress = conversationId
    ? (uploadProgressByConversation[conversationId] ?? null)
    : null;

  const addFiles = useCallback(
    (incoming: File[]) => {
      const targetConvId = conversationId;
      if (!targetConvId || incoming.length === 0) return;
      if (sendingConversationsRef.current.has(targetConvId)) return;

      const existing = pendingFilesRef.current[targetConvId] ?? [];
      const { accepted, error } = validateIncomingChatFiles(
        existing,
        incoming,
        t,
      );

      if (error) {
        setSendErrorByConversation((prev) => ({
          ...prev,
          [targetConvId]: error,
        }));
      } else {
        setSendErrorByConversation((prev) => {
          if (!prev[targetConvId]) return prev;
          const next = { ...prev };
          delete next[targetConvId];
          return next;
        });
      }

      if (accepted.length === 0) return;

      const nextItems: IPendingChatAttachment[] = accepted.map((file) => {
        localIdSeqRef.current += 1;
        const isImage = isPreviewableImageFile(file);
        const isVideo = isPreviewableVideoFile(file);
        let previewUrl: string | undefined;
        if ((isImage || isVideo) && typeof URL !== 'undefined') {
          previewUrl = URL.createObjectURL(file);
          objectUrlsRef.current.add(previewUrl);
        }
        return {
          localId: `${compact ? 'dock-' : ''}pending-${Date.now()}-${localIdSeqRef.current}`,
          file,
          previewUrl,
          isImage,
          isVideo,
          status: 'pending',
        };
      });

      setPendingFilesByConversation((prev) => ({
        ...prev,
        [targetConvId]: [...(prev[targetConvId] ?? []), ...nextItems],
      }));
    },
    [
      compact,
      conversationId,
      sendingConversationsRef,
      setSendErrorByConversation,
      t,
    ],
  );

  const handleRemovePendingFile = useCallback(
    (localId: string) => {
      const targetConvId = conversationId;
      if (!targetConvId) return;
      if (sendingConversationsRef.current.has(targetConvId)) return;

      const current = pendingFilesRef.current[targetConvId] ?? [];
      const removed = current.find((item) => item.localId === localId);
      if (removed?.previewUrl) {
        URL.revokeObjectURL(removed.previewUrl);
        objectUrlsRef.current.delete(removed.previewUrl);
      }

      setPendingFilesByConversation((prev) => {
        const list = prev[targetConvId] ?? [];
        const filtered = list.filter((item) => item.localId !== localId);
        if (filtered.length === 0) {
          const next = { ...prev };
          delete next[targetConvId];
          return next;
        }
        return { ...prev, [targetConvId]: filtered };
      });
    },
    [conversationId, sendingConversationsRef],
  );

  const handleFileInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = e.target.files ? Array.from(e.target.files) : [];
      e.target.value = '';
      if (files.length > 0) {
        addFiles(files);
      }
    },
    [addFiles],
  );

  const handleComposerPaste = useCallback(
    (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
      const clipboard = e.clipboardData;
      if (!clipboard) return;
      const pastedFiles = extractClipboardFiles(clipboard);
      if (pastedFiles.length === 0) return;
      const plainText = clipboard.getData('text/plain');
      if (!plainText) {
        e.preventDefault();
      }
      addFiles(pastedFiles);
    },
    [addFiles],
  );

  const markAttachmentsStatus = useCallback(
    (
      targetConvId: string,
      uploadedIds: Set<string>,
      status: PendingAttachmentStatus,
    ) => {
      setPendingFilesByConversation((prev) => ({
        ...prev,
        [targetConvId]: (prev[targetConvId] ?? []).map((item) =>
          uploadedIds.has(item.localId) ? { ...item, status } : item,
        ),
      }));
    },
    [],
  );

  const clearUploadedAttachments = useCallback(
    (
      targetConvId: string,
      queuedItems: IPendingChatAttachment[],
      uploadedIds: Set<string>,
    ) => {
      for (const item of queuedItems) {
        if (item.previewUrl) {
          URL.revokeObjectURL(item.previewUrl);
          objectUrlsRef.current.delete(item.previewUrl);
        }
      }
      setPendingFilesByConversation((prev) => {
        const remaining = (prev[targetConvId] ?? []).filter(
          (item) => !uploadedIds.has(item.localId),
        );
        if (remaining.length === 0) {
          const next = { ...prev };
          delete next[targetConvId];
          return next;
        }
        return { ...prev, [targetConvId]: remaining };
      });
    },
    [],
  );

  const setUploadProgress = useCallback(
    (targetConvId: string, percent: number) => {
      setUploadProgressByConversation((prev) => ({
        ...prev,
        [targetConvId]: percent,
      }));
    },
    [],
  );

  const clearUploadProgress = useCallback((targetConvId: string) => {
    setUploadProgressByConversation((prev) => {
      if (!(targetConvId in prev)) return prev;
      const next = { ...prev };
      delete next[targetConvId];
      return next;
    });
  }, []);

  return {
    mediaInputRef,
    fileInputRef,
    pendingFiles,
    pendingFilesRef,
    uploadProgress,
    addFiles,
    handleRemovePendingFile,
    handleFileInputChange,
    handleComposerPaste,
    markAttachmentsStatus,
    clearUploadedAttachments,
    setUploadProgress,
    clearUploadProgress,
  };
}
