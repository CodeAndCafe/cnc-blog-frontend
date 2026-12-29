'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';

import type { GuestProfile } from '@/lib/minigame/monopoly/types';
import {
  createUnoRoom,
  joinUnoRoom,
  leaveUnoRoom,
  startUnoRoom,
  subscribeUnoRoomStream,
  updateUnoRoomConfig,
} from '@/lib/minigame/uno/api';
import { getDefaultThemeForMode } from '@/lib/minigame/uno/decks';
import type {
  CreateUnoRoomRequest,
  UnoAvatarId,
  UnoDifficulty,
  UnoLocalLaunchConfig,
  UnoMode,
  UnoRoomSnapshot,
  UnoRulesConfig,
  UnoTableTheme,
  UpdateUnoRoomConfigRequest,
} from '@/lib/minigame/uno/types';

export interface UnoSoloLaunchRequest {
  mode: UnoMode;
  rules?: Partial<UnoRulesConfig>;
  playerCount: 2 | 3 | 4;
  aiDifficulty: UnoDifficulty;
  tableTheme: UnoTableTheme;
  avatarId: UnoAvatarId;
  targetScore: 0 | 200 | 500;
  turnTimeoutSec: 15 | 20 | 30;
}

export interface UnoOnlineCreateRequest {
  mode: UnoMode;
  rules?: Partial<UnoRulesConfig>;
  maxPlayers: 2 | 3 | 4;
  tableTheme: UnoTableTheme;
  avatarId: UnoAvatarId;
  aiDifficulty: UnoDifficulty;
  targetScore: 0 | 200 | 500;
  turnTimeoutSec: 15 | 20 | 30;
  isPrivate: boolean;
}

export interface UseUnoSessionOptions {
  authToken?: string;
  isAuthenticated: boolean;
  username?: string;
  viewerIdentityId: string | null;
  guestProfile: GuestProfile | null;
  ensureGuestReady: () => Promise<GuestProfile | null>;
  setBusyAction: (action: string | null) => void;
  setErrorMessage: (message: string | null) => void;
  onRefreshLeaderboard: () => void;
}

export function useUnoSession({
  authToken,
  isAuthenticated,
  username,
  viewerIdentityId,
  guestProfile,
  ensureGuestReady,
  setBusyAction,
  setErrorMessage,
  onRefreshLeaderboard,
}: UseUnoSessionOptions) {
  const [unoAvatar, setUnoAvatar] = useState<UnoAvatarId>('fox');
  const [unoTheme, setUnoTheme] = useState<UnoTableTheme>('emerald');
  const [activeUnoRoom, setActiveUnoRoom] = useState<UnoRoomSnapshot | null>(
    null,
  );
  const [activeUnoLocal, setActiveUnoLocal] =
    useState<UnoLocalLaunchConfig | null>(null);
  const [updatingUnoConfig, setUpdatingUnoConfig] = useState(false);

  const waitingUnoRoomId =
    activeUnoRoom && activeUnoRoom.status === 'waiting'
      ? activeUnoRoom.id
      : null;

  // Live SSE sync while inside UNO Waiting Lobby (strictly preserves local myActorId)
  useEffect(() => {
    if (!waitingUnoRoomId) return;
    return subscribeUnoRoomStream(waitingUnoRoomId, {
      authToken,
      onRoomUpdate: (updated) => {
        setActiveUnoRoom((prev) =>
          prev && prev.id === updated.id
            ? { ...updated, myActorId: prev.myActorId ?? updated.myActorId }
            : updated,
        );
      },
    });
  }, [authToken, waitingUnoRoomId]);

  const resolvedPlayerName = isAuthenticated
    ? username || 'Thành viên'
    : guestProfile?.displayName || 'Bài Thủ Khách';

  const handleLaunchUnoSolo = useCallback(
    async (config: UnoSoloLaunchRequest) => {
      setBusyAction('uno_solo');
      setErrorMessage(null);
      setUnoAvatar(config.avatarId);
      setUnoTheme(config.tableTheme);

      const localFallback: UnoLocalLaunchConfig = {
        mode: config.mode,
        rules: config.rules,
        playerCount: config.playerCount,
        aiDifficulty: config.aiDifficulty,
        tableTheme: config.tableTheme,
        avatarId: config.avatarId,
        playerName: resolvedPlayerName,
        targetScore: config.targetScore,
        turnTimeoutSec: config.turnTimeoutSec,
      };

      try {
        await ensureGuestReady();
        const req: CreateUnoRoomRequest = {
          mode: config.mode,
          rules: config.rules,
          maxPlayers: config.playerCount,
          tableTheme: config.tableTheme,
          avatarId: config.avatarId,
          isSoloAi: true,
          aiCount: Math.max(1, config.playerCount - 1),
          aiDifficulty: config.aiDifficulty,
          targetScore: config.targetScore,
          turnTimeoutSec: config.turnTimeoutSec,
          isPrivate: true,
        };
        const res = await createUnoRoom(req, { authToken });
        if (res.room) {
          if (res.room.gameState) {
            setActiveUnoLocal(null);
            setActiveUnoRoom(res.room);
            return;
          }
          const started = await startUnoRoom(res.room.id, { authToken });
          if (started.room && started.room.gameState) {
            setActiveUnoLocal(null);
            setActiveUnoRoom({
              ...started.room,
              myActorId: res.room.myActorId ?? started.room.myActorId,
            });
            return;
          }
        }
        setActiveUnoRoom(null);
        setActiveUnoLocal(localFallback);
      } finally {
        setBusyAction(null);
      }
    },
    [
      authToken,
      ensureGuestReady,
      resolvedPlayerName,
      setBusyAction,
      setErrorMessage,
    ],
  );

  const handleCreateUnoOnline = useCallback(
    async (config: UnoOnlineCreateRequest) => {
      setBusyAction('uno_create');
      setErrorMessage(null);
      setUnoAvatar(config.avatarId);
      setUnoTheme(config.tableTheme);
      try {
        await ensureGuestReady();
        const res = await createUnoRoom(
          {
            mode: config.mode,
            rules: config.rules,
            maxPlayers: config.maxPlayers,
            tableTheme: config.tableTheme,
            avatarId: config.avatarId,
            isSoloAi: false,
            aiDifficulty: config.aiDifficulty,
            targetScore: config.targetScore,
            turnTimeoutSec: config.turnTimeoutSec,
            isPrivate: config.isPrivate,
          },
          { authToken },
        );
        if (res.room) {
          setActiveUnoLocal(null);
          setActiveUnoRoom(res.room);
          return;
        }
        setErrorMessage(
          res.offline
            ? 'Máy chủ phòng Online UNO chưa sẵn sàng. Bạn có thể chọn "Đấu Ngay với Bot AI"!'
            : res.error || 'Không thể tạo phòng UNO Online lúc này.',
        );
      } finally {
        setBusyAction(null);
      }
    },
    [authToken, ensureGuestReady, setBusyAction, setErrorMessage],
  );

  const handleJoinUnoOnline = useCallback(
    async (code: string, avatarId?: UnoAvatarId) => {
      const cleanCode = code.trim().toUpperCase();
      if (!cleanCode) return;
      const chosenAvatar = avatarId ?? unoAvatar;
      setBusyAction('uno_join');
      setErrorMessage(null);
      try {
        await ensureGuestReady();
        const res = await joinUnoRoom(
          cleanCode,
          { avatarId: chosenAvatar },
          { authToken },
        );
        if (res.room) {
          setUnoAvatar(chosenAvatar);
          setUnoTheme(
            res.room.tableTheme ?? getDefaultThemeForMode(res.room.mode),
          );
          setActiveUnoLocal(null);
          setActiveUnoRoom(res.room);
          return;
        }
        setErrorMessage(
          res.offline
            ? 'Không thể kết nối máy chủ phòng Online UNO.'
            : res.error || `Không tìm thấy phòng UNO với mã "${cleanCode}".`,
        );
      } finally {
        setBusyAction(null);
      }
    },
    [authToken, ensureGuestReady, setBusyAction, setErrorMessage, unoAvatar],
  );

  const handleUpdateUnoLobbyConfig = useCallback(
    async (patch: UpdateUnoRoomConfigRequest) => {
      if (!activeUnoRoom) return;
      if (patch.avatarId) setUnoAvatar(patch.avatarId);
      if (patch.tableTheme) setUnoTheme(patch.tableTheme);
      setUpdatingUnoConfig(true);
      const res = await updateUnoRoomConfig(activeUnoRoom.id, patch, {
        authToken,
      });
      const updatedRoom = res.room;
      if (updatedRoom) {
        setActiveUnoRoom((prev) => ({
          ...updatedRoom,
          myActorId: prev?.myActorId ?? updatedRoom.myActorId,
        }));
      } else if (res.error) {
        setErrorMessage(res.error);
      }
      setUpdatingUnoConfig(false);
    },
    [activeUnoRoom, authToken, setErrorMessage],
  );

  const handleStartUnoLobbyMatch = useCallback(async () => {
    if (!activeUnoRoom) return;
    setBusyAction('uno_start');
    setErrorMessage(null);
    const res = await startUnoRoom(activeUnoRoom.id, { authToken });
    const updatedRoom = res.room;
    if (updatedRoom) {
      setActiveUnoRoom((prev) => ({
        ...updatedRoom,
        myActorId: prev?.myActorId ?? updatedRoom.myActorId,
      }));
    } else if (res.error) {
      setErrorMessage(res.error);
    }
    setBusyAction(null);
  }, [activeUnoRoom, authToken, setBusyAction, setErrorMessage]);

  // Separated from handleLeaveUnoLobby: UnoGameShell dispatches leaveUnoRoom() on active exit.
  // Calling this after match_over or shell exit NEVER triggers a duplicate POST /leave 404!
  const handleCloseUnoShell = useCallback(() => {
    setActiveUnoRoom(null);
    setActiveUnoLocal(null);
    onRefreshLeaderboard();
  }, [onRefreshLeaderboard]);

  const handleLeaveUnoLobby = useCallback(async () => {
    if (activeUnoRoom && activeUnoRoom.status === 'waiting') {
      await leaveUnoRoom(activeUnoRoom.id, { authToken });
    }
    setActiveUnoRoom(null);
    setActiveUnoLocal(null);
    onRefreshLeaderboard();
  }, [activeUnoRoom, authToken, onRefreshLeaderboard]);

  const inUnoWaitingLobby = Boolean(
    activeUnoRoom &&
      activeUnoRoom.status === 'waiting' &&
      !activeUnoRoom.gameState,
  );
  const inUnoArena = Boolean(
    activeUnoLocal || (activeUnoRoom && activeUnoRoom.gameState),
  );

  const unoRoomMyActorId = useMemo(() => {
    if (!activeUnoRoom) return null;
    if (activeUnoRoom.myActorId) return activeUnoRoom.myActorId;
    const matched = activeUnoRoom.players.find(
      (p) => p.playerId && p.playerId === viewerIdentityId,
    );
    return matched?.id ?? activeUnoRoom.hostActorId;
  }, [activeUnoRoom, viewerIdentityId]);

  const isSoloAiRoom = Boolean(
    activeUnoRoom?.isPrivate &&
      activeUnoRoom.players.filter((p) => !p.isAi).length <= 1,
  );

  return {
    unoAvatar,
    setUnoAvatar,
    unoTheme,
    setUnoTheme,
    activeUnoRoom,
    activeUnoLocal,
    updatingUnoConfig,
    inUnoWaitingLobby,
    inUnoArena,
    unoRoomMyActorId,
    isSoloAiRoom,
    handleLaunchUnoSolo,
    handleCreateUnoOnline,
    handleJoinUnoOnline,
    handleUpdateUnoLobbyConfig,
    handleStartUnoLobbyMatch,
    handleCloseUnoShell,
    handleLeaveUnoLobby,
  };
}
