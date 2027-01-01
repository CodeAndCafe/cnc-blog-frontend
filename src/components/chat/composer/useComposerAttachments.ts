'use client';

import type React from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { useTranslation } from '@/lib/i18n/engine';

import {
  type IPendingChatAttachment,
  isPreviewableImageFile,
  isPreviewableVideoFile,
  type PendingAttachmentStatus,
  validateIncomingChatFiles,
} from '@/components/chat/ChatAttachmentComposerStrip';
import {
  getPendingAttachmentsForConversation,
  getPendingAttachmentsStore,
  setPendingAttachmentsForConversation,
  subscribeDraftStore,
} from '@/components/chat/composer/draftStore';
import { extractClipboardFiles } from '@/components/chat/composer/types';

export interface UseComposerAttachmentsParams {
  conversationId: string | null;
  compact: boolean;
  uploadingConversationsRef: React.MutableRefObject<Set<string>>;
  setSendErrorByConversation: React.Dispatch<
    React.SetStateAction<Record<string, string>>
  >;
  onMediaPasted?: () => void;
}

export interface UseComposerAttachmentsResult {
  mediaInputRef: React.RefObject<HTMLInputElement | null>;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  pendingFiles: IPendingChatAttachment[];
  pendingFilesRef: React.MutableRefObject<
    Record<string, IPendingChatAttachment[]>
  >;
  uploadProgress: number | null;
  addFiles: (incoming: File[]) => void;
  handleRemovePendingFile: (localId: string) => void;
  handleCancelUpload: (targetConvId?: string | null) => void;
  registerUploadController: (targetConvId: string) => AbortController;
  clearUploadController: (
    targetConvId: string,
    controller: AbortController,
  ) => void;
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
  uploadingConversationsRef,
  setSendErrorByConversation,
  onMediaPasted,
}: UseComposerAttachmentsParams): UseComposerAttachmentsResult {
  const { t } = useTranslation();
  const [storeVersion, setStoreVersion] = useState(0);
  const [uploadProgressByConversation, setUploadProgressByConversation] =
    useState<Record<string, number | null>>({});

  const mediaInputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const pendingFilesRef = useRef<Record<string, IPendingChatAttachment[]>>(
    getPendingAttachmentsStore(),
  );
  const abortControllersRef = useRef<Map<string, AbortController>>(new Map());
  const localIdSeqRef = useRef<number>(0);

  useEffect(() => {
    return subscribeDraftStore(() => {
      pendingFilesRef.current = getPendingAttachmentsStore();
      setStoreVersion((v) => v + 1);
    });
  }, []);

  const pendingFiles = useMemo(() => {
    void storeVersion;
    pendingFilesRef.current = getPendingAttachmentsStore();
    return getPendingAttachmentsForConversation(conversationId);
  }, [conversationId, storeVersion]);

  const uploadProgress = conversationId
    ? (uploadProgressByConversation[conversationId] ?? null)
    : null;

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

  const markAttachmentsStatus = useCallback(
    (
      targetConvId: string,
      uploadedIds: Set<string>,
      status: PendingAttachmentStatus,
    ) => {
      setPendingAttachmentsForConversation(targetConvId, (prev) =>
        prev.map((item) =>
          uploadedIds.has(item.localId) ? { ...item, status } : item,
        ),
      );
      pendingFilesRef.current = getPendingAttachmentsStore();
    },
    [],
  );

  const registerUploadController = useCallback((targetConvId: string) => {
    const existing = abortControllersRef.current.get(targetConvId);
    if (existing) {
      existing.abort();
    }
    const controller = new AbortController();
    abortControllersRef.current.set(targetConvId, controller);
    return controller;
  }, []);

  const clearUploadController = useCallback(
    (targetConvId: string, controller: AbortController) => {
      if (abortControllersRef.current.get(targetConvId) === controller) {
        abortControllersRef.current.delete(targetConvId);
      }
    },
    [],
  );

  const handleCancelUpload = useCallback(
    (overrideConvId?: string | null) => {
      const targetConvId = overrideConvId ?? conversationId;
      if (!targetConvId) return;
      const controller = abortControllersRef.current.get(targetConvId);
      if (controller) {
        abortControllersRef.current.delete(targetConvId);
        controller.abort();
      }
      uploadingConversationsRef.current.delete(targetConvId);
      setPendingAttachmentsForConversation(targetConvId, (prev) =>
        prev.map((item) =>
          item.status === 'uploading' ? { ...item, status: 'pending' } : item,
        ),
      );
      pendingFilesRef.current = getPendingAttachmentsStore();
      clearUploadProgress(targetConvId);
      setSendErrorByConversation((prev) => {
        if (!prev[targetConvId]) return prev;
        const next = { ...prev };
        delete next[targetConvId];
        return next;
      });
    },
    [
      clearUploadProgress,
      conversationId,
      setSendErrorByConversation,
      uploadingConversationsRef,
    ],
  );

  const addFiles = useCallback(
    (incoming: File[]) => {
      const targetConvId = conversationId;
      if (!targetConvId || incoming.length === 0) return;

      const existing = getPendingAttachmentsForConversation(targetConvId);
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

      setPendingAttachmentsForConversation(targetConvId, (prev) => [
        ...prev,
        ...nextItems,
      ]);
      pendingFilesRef.current = getPendingAttachmentsStore();
    },
    [compact, conversationId, setSendErrorByConversation, t],
  );

  const handleRemovePendingFile = useCallback(
    (localId: string) => {
      const targetConvId = conversationId;
      if (!targetConvId) return;

      const current = getPendingAttachmentsForConversation(targetConvId);
      const removed = current.find((item) => item.localId === localId);
      if (!removed) return;

      // Always allow removing an in-flight upload item by aborting the upload cleanly
      if (
        removed.status === 'uploading' ||
        uploadingConversationsRef.current.has(targetConvId)
      ) {
        handleCancelUpload(targetConvId);
      }

      if (removed.previewUrl && typeof URL !== 'undefined') {
        try {
          URL.revokeObjectURL(removed.previewUrl);
        } catch {
          // Ignore revoke errors
        }
      }

      setPendingAttachmentsForConversation(targetConvId, (prev) =>
        prev.filter((item) => item.localId !== localId),
      );
      pendingFilesRef.current = getPendingAttachmentsStore();
    },
    [conversationId, handleCancelUpload, uploadingConversationsRef],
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
      onMediaPasted?.();
    },
    [addFiles, onMediaPasted],
  );

  const clearUploadedAttachments = useCallback(
    (
      targetConvId: string,
      queuedItems: IPendingChatAttachment[],
      uploadedIds: Set<string>,
    ) => {
      for (const item of queuedItems) {
        if (item.previewUrl && typeof URL !== 'undefined') {
          try {
            URL.revokeObjectURL(item.previewUrl);
          } catch {
            // Ignore revoke errors
          }
        }
      }
      setPendingAttachmentsForConversation(targetConvId, (prev) =>
        prev.filter((item) => !uploadedIds.has(item.localId)),
      );
      pendingFilesRef.current = getPendingAttachmentsStore();
    },
    [],
  );

  return {
    mediaInputRef,
    fileInputRef,
    pendingFiles,
    pendingFilesRef,
    uploadProgress,
    addFiles,
    handleRemovePendingFile,
    handleCancelUpload,
    registerUploadController,
    clearUploadController,
    handleFileInputChange,
    handleComposerPaste,
    markAttachmentsStatus,
    clearUploadedAttachments,
    setUploadProgress,
    clearUploadProgress,
  };
}
