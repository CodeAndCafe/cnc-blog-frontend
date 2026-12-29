'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';

import {
  type CreateKittensRoomRequest,
  type KittensAvatarId,
  type KittensDifficulty,
  type KittensLocalLaunchConfig,
  type KittensMode,
  type KittensRoomSnapshot,
  type KittensTableTheme,
  type UpdateKittensRoomConfigRequest,
  createKittensRoom,
  getDefaultKittensThemeForMode,
  joinKittensRoom,
  leaveKittensRoom,
  startKittensRoom,
  subscribeKittensRoomStream,
  updateKittensRoomConfig,
} from '@/lib/minigame/kittens';
import type { GuestProfile } from '@/lib/minigame/monopoly/types';

export interface KittensSoloLaunchRequest {
  mode: KittensMode;
  playerCount: 2 | 3 | 4 | 5;
  aiDifficulty: KittensDifficulty;
  tableTheme: KittensTableTheme;
  avatarId: KittensAvatarId;
  turnTimeoutSec: 15 | 20 | 30;
}

export interface KittensOnlineCreateRequest {
  mode: KittensMode;
  maxPlayers: 2 | 3 | 4 | 5;
  tableTheme: KittensTableTheme;
  avatarId: KittensAvatarId;
  aiDifficulty: KittensDifficulty;
  turnTimeoutSec: 15 | 20 | 30;
  isPrivate: boolean;
}

export interface UseKittensSessionOptions {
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

export function useKittensSession({
  authToken,
  isAuthenticated,
  username,
  viewerIdentityId,
  guestProfile,
  ensureGuestReady,
  setBusyAction,
  setErrorMessage,
  onRefreshLeaderboard,
}: UseKittensSessionOptions) {
  const [kittensAvatar, setKittensAvatar] = useState<KittensAvatarId>('bomber');
  const [kittensTheme, setKittensTheme] =
    useState<KittensTableTheme>('cat_cafe');
  const [activeKittensRoom, setActiveKittensRoom] =
    useState<KittensRoomSnapshot | null>(null);
  const [activeKittensLocal, setActiveKittensLocal] =
    useState<KittensLocalLaunchConfig | null>(null);
  const [updatingKittensConfig, setUpdatingKittensConfig] = useState(false);

  const waitingKittensRoomId =
    activeKittensRoom && activeKittensRoom.status === 'waiting'
      ? activeKittensRoom.id
      : null;

  // Live SSE sync while inside Kittens Waiting Lobby (strictly preserves local myActorId)
  useEffect(() => {
    if (!waitingKittensRoomId) return;
    return subscribeKittensRoomStream(waitingKittensRoomId, {
      authToken,
      onRoomUpdate: (updated) => {
        setActiveKittensRoom((prev) =>
          prev && prev.id === updated.id
            ? { ...updated, myActorId: prev.myActorId ?? updated.myActorId }
            : updated,
        );
      },
    });
  }, [authToken, waitingKittensRoomId]);

  const resolvedPlayerName = isAuthenticated
    ? username || 'Thành viên'
    : guestProfile?.displayName || 'Mèo Thủ Khách';

  const handleLaunchKittensSolo = useCallback(
    async (config: KittensSoloLaunchRequest) => {
      setBusyAction('kittens_solo');
      setErrorMessage(null);
      setKittensAvatar(config.avatarId);
      setKittensTheme(config.tableTheme);

      const localFallback: KittensLocalLaunchConfig = {
        mode: config.mode,
        playerCount: config.playerCount,
        aiDifficulty: config.aiDifficulty,
        tableTheme: config.tableTheme,
        avatarId: config.avatarId,
        playerName: resolvedPlayerName,
        turnTimeoutSec: config.turnTimeoutSec,
      };

      try {
        await ensureGuestReady();
        const req: CreateKittensRoomRequest = {
          mode: config.mode,
          maxPlayers: config.playerCount,
          tableTheme: config.tableTheme,
          avatarId: config.avatarId,
          isSoloAi: true,
          aiCount: Math.max(1, config.playerCount - 1),
          aiDifficulty: config.aiDifficulty,
          turnTimeoutSec: config.turnTimeoutSec,
          isPrivate: true,
        };
        const res = await createKittensRoom(req, { authToken });
        if (res.room) {
          if (res.room.gameState) {
            setActiveKittensLocal(null);
            setActiveKittensRoom(res.room);
            return;
          }
          const started = await startKittensRoom(res.room.id, { authToken });
          if (started.room && started.room.gameState) {
            setActiveKittensLocal(null);
            setActiveKittensRoom({
              ...started.room,
              myActorId: res.room.myActorId ?? started.room.myActorId,
            });
            return;
          }
        }
        setActiveKittensRoom(null);
        setActiveKittensLocal(localFallback);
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

  const handleCreateKittensOnline = useCallback(
    async (config: KittensOnlineCreateRequest) => {
      setBusyAction('kittens_create');
      setErrorMessage(null);
      setKittensAvatar(config.avatarId);
      setKittensTheme(config.tableTheme);
      try {
        await ensureGuestReady();
        const res = await createKittensRoom(
          {
            mode: config.mode,
            maxPlayers: config.maxPlayers,
            tableTheme: config.tableTheme,
            avatarId: config.avatarId,
            isSoloAi: false,
            aiDifficulty: config.aiDifficulty,
            turnTimeoutSec: config.turnTimeoutSec,
            isPrivate: config.isPrivate,
          },
          { authToken },
        );
        if (res.room) {
          setActiveKittensLocal(null);
          setActiveKittensRoom(res.room);
          return;
        }
        setErrorMessage(
          res.offline
            ? 'Máy chủ phòng Online Mèo Nổ chưa sẵn sàng. Bạn có thể chọn "Bắt Đầu Đấu Bot Ngay"!'
            : res.error || 'Không thể tạo phòng Mèo Nổ Online lúc này.',
        );
      } finally {
        setBusyAction(null);
      }
    },
    [authToken, ensureGuestReady, setBusyAction, setErrorMessage],
  );

  const handleJoinKittensOnline = useCallback(
    async (code: string, avatarId?: KittensAvatarId) => {
      const cleanCode = code.trim().toUpperCase();
      if (!cleanCode) return;
      const chosenAvatar = avatarId ?? kittensAvatar;
      setBusyAction('kittens_join');
      setErrorMessage(null);
      try {
        await ensureGuestReady();
        const res = await joinKittensRoom(
          cleanCode,
          { avatarId: chosenAvatar },
          { authToken },
        );
        if (res.room) {
          setKittensAvatar(chosenAvatar);
          setKittensTheme(
            res.room.tableTheme ?? getDefaultKittensThemeForMode(res.room.mode),
          );
          setActiveKittensLocal(null);
          setActiveKittensRoom(res.room);
          return;
        }
        setErrorMessage(
          res.offline
            ? 'Không thể kết nối máy chủ phòng Online Mèo Nổ.'
            : res.error || `Không tìm thấy phòng Mèo Nổ với mã "${cleanCode}".`,
        );
      } finally {
        setBusyAction(null);
      }
    },
    [
      authToken,
      ensureGuestReady,
      kittensAvatar,
      setBusyAction,
      setErrorMessage,
    ],
  );

  const handleUpdateKittensLobbyConfig = useCallback(
    async (patch: UpdateKittensRoomConfigRequest) => {
      if (!activeKittensRoom) return;
      if (patch.avatarId) setKittensAvatar(patch.avatarId);
      if (patch.tableTheme) setKittensTheme(patch.tableTheme);
      setUpdatingKittensConfig(true);
      const res = await updateKittensRoomConfig(activeKittensRoom.id, patch, {
        authToken,
      });
      const updatedRoom = res.room;
      if (updatedRoom) {
        setActiveKittensRoom((prev) => ({
          ...updatedRoom,
          myActorId: prev?.myActorId ?? updatedRoom.myActorId,
        }));
      } else if (res.error) {
        setErrorMessage(res.error);
      }
      setUpdatingKittensConfig(false);
    },
    [activeKittensRoom, authToken, setErrorMessage],
  );

  const handleStartKittensLobbyMatch = useCallback(async () => {
    if (!activeKittensRoom) return;
    setBusyAction('kittens_start');
    setErrorMessage(null);
    const res = await startKittensRoom(activeKittensRoom.id, { authToken });
    const updatedRoom = res.room;
    if (updatedRoom) {
      setActiveKittensRoom((prev) => ({
        ...updatedRoom,
        myActorId: prev?.myActorId ?? updatedRoom.myActorId,
      }));
    } else if (res.error) {
      setErrorMessage(res.error);
    }
    setBusyAction(null);
  }, [activeKittensRoom, authToken, setBusyAction, setErrorMessage]);

  // Separated from handleLeaveKittensLobby: KittensGameShell dispatches leaveKittensRoom() on active exit.
  // Calling this after match_over or shell exit NEVER triggers a duplicate POST /leave 404!
  const handleCloseKittensShell = useCallback(() => {
    setActiveKittensRoom(null);
    setActiveKittensLocal(null);
    onRefreshLeaderboard();
  }, [onRefreshLeaderboard]);

  const handleLeaveKittensLobby = useCallback(async () => {
    if (activeKittensRoom && activeKittensRoom.status === 'waiting') {
      await leaveKittensRoom(activeKittensRoom.id, { authToken });
    }
    setActiveKittensRoom(null);
    setActiveKittensLocal(null);
    onRefreshLeaderboard();
  }, [activeKittensRoom, authToken, onRefreshLeaderboard]);

  const inKittensWaitingLobby = Boolean(
    activeKittensRoom &&
      activeKittensRoom.status === 'waiting' &&
      !activeKittensRoom.gameState,
  );
  const inKittensArena = Boolean(
    activeKittensLocal || (activeKittensRoom && activeKittensRoom.gameState),
  );

  const kittensRoomMyActorId = useMemo(() => {
    if (!activeKittensRoom) return null;
    if (activeKittensRoom.myActorId) return activeKittensRoom.myActorId;
    const matched = activeKittensRoom.players.find(
      (p) => p.playerId && p.playerId === viewerIdentityId,
    );
    return matched?.id ?? activeKittensRoom.hostActorId;
  }, [activeKittensRoom, viewerIdentityId]);

  const isSoloAiRoom = Boolean(
    activeKittensRoom?.isPrivate &&
      activeKittensRoom.players.filter((p) => !p.isAi).length <= 1,
  );

  return {
    kittensAvatar,
    setKittensAvatar,
    kittensTheme,
    setKittensTheme,
    activeKittensRoom,
    activeKittensLocal,
    updatingKittensConfig,
    inKittensWaitingLobby,
    inKittensArena,
    kittensRoomMyActorId,
    isSoloAiRoom,
    handleLaunchKittensSolo,
    handleCreateKittensOnline,
    handleJoinKittensOnline,
    handleUpdateKittensLobbyConfig,
    handleStartKittensLobbyMatch,
    handleCloseKittensShell,
    handleLeaveKittensLobby,
  };
}
