'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';

import {
  createGunnyRoom,
  joinGunnyRoom,
  leaveGunnyRoom,
  openGunnyRoomStream,
  startGunnyRoom,
  updateGunnyLoadout,
} from '@/lib/minigame/gunny/api';
import type {
  AvatarId,
  BossId,
  GunnyRoomSnapshot,
  MapId,
  WeaponId,
} from '@/lib/minigame/gunny/types';
import type { GuestProfile } from '@/lib/minigame/monopoly/types';

import {
  type GunnyLocalLaunchState,
  resolveGunnyMyActor,
  resolveGunnyTeamSize,
} from '@/components/minigame/ArcadeHeaderBar';
import type {
  GunnyBossLaunchConfig,
  GunnyOnlineCreateConfig,
  GunnySoloLaunchConfig,
} from '@/components/minigame/gunny/GunnyHubView';

export interface UseGunnySessionOptions {
  authToken?: string;
  viewerIdentityId: string | null;
  ensureGuestReady: () => Promise<GuestProfile | null>;
  setBusyAction: (action: string | null) => void;
  setErrorMessage: (message: string | null) => void;
  onRefreshLeaderboard: () => void;
}

export function useGunnySession({
  authToken,
  viewerIdentityId,
  ensureGuestReady,
  setBusyAction,
  setErrorMessage,
  onRefreshLeaderboard,
}: UseGunnySessionOptions) {
  const [gunnyWeapon, setGunnyWeapon] = useState<WeaponId>('luudan');
  const [gunnyAvatar, setGunnyAvatar] = useState<AvatarId>('knight');
  const [activeGunnyRoom, setActiveGunnyRoom] =
    useState<GunnyRoomSnapshot | null>(null);
  const [activeGunnyLocal, setActiveGunnyLocal] =
    useState<GunnyLocalLaunchState | null>(null);
  const [updatingGunnyLoadout, setUpdatingGunnyLoadout] = useState(false);

  const runBusy = useCallback(
    async (key: string, fn: () => Promise<void>) => {
      setBusyAction(key);
      setErrorMessage(null);
      try {
        await fn();
      } finally {
        setBusyAction(null);
      }
    },
    [setBusyAction, setErrorMessage],
  );

  const waitingGunnyRoomId =
    activeGunnyRoom && activeGunnyRoom.status === 'waiting'
      ? activeGunnyRoom.id
      : null;

  // Live SSE sync while inside Gunny Waiting Lobby (strictly preserves local myActorId)
  useEffect(() => {
    if (!waitingGunnyRoomId) return;
    return openGunnyRoomStream(waitingGunnyRoomId, {
      authToken,
      onRoomUpdate: (updated) => {
        setActiveGunnyRoom((prev) =>
          prev && prev.id === updated.id
            ? { ...updated, myActorId: prev.myActorId ?? updated.myActorId }
            : updated,
        );
      },
    });
  }, [waitingGunnyRoomId, authToken]);

  const launchGunnyWithFallback = useCallback(
    (
      busyKey: 'gunny_solo' | 'gunny_boss',
      localCfg: GunnyLocalLaunchState,
      maxPlayers: number,
    ) =>
      runBusy(busyKey, async () => {
        await ensureGuestReady();
        const res = await createGunnyRoom(
          {
            mode: localCfg.mode,
            mapId: localCfg.mapId,
            bossId: localCfg.bossId,
            maxPlayers,
            botDifficulty: localCfg.botDifficulty,
            weaponId: localCfg.weaponId,
            avatarId: localCfg.avatarId,
          },
          { authToken },
        );
        if (res.room) {
          if (res.room.gameState) {
            setActiveGunnyLocal(null);
            setActiveGunnyRoom(res.room);
            return;
          }
          const started = await startGunnyRoom(res.room.id, { authToken });
          if (started.room && started.room.gameState) {
            setActiveGunnyLocal(null);
            setActiveGunnyRoom({
              ...started.room,
              myActorId: res.room.myActorId ?? started.room.myActorId,
            });
            return;
          }
        }
        setActiveGunnyRoom(null);
        setActiveGunnyLocal(localCfg);
      }),
    [authToken, ensureGuestReady, runBusy],
  );

  const handleLaunchGunnySolo = useCallback(
    (config: GunnySoloLaunchConfig) =>
      launchGunnyWithFallback(
        'gunny_solo',
        {
          mode: 'solo_pvp',
          mapId: config.mapId,
          weaponId: config.weaponId,
          avatarId: config.avatarId,
          teamSize: config.teamSize,
          botDifficulty: config.botDifficulty,
        },
        config.teamSize * 2,
      ),
    [launchGunnyWithFallback],
  );

  const handleLaunchGunnyBoss = useCallback(
    async (config: GunnyBossLaunchConfig) => {
      if (config.partyMode === 'online_coop') {
        await runBusy('gunny_boss', async () => {
          await ensureGuestReady();
          const res = await createGunnyRoom(
            {
              mode: 'boss_raid',
              mapId: config.mapId,
              bossId: config.bossId,
              maxPlayers: 2,
              botDifficulty: config.botDifficulty,
              weaponId: config.weaponId,
              avatarId: config.avatarId,
              isPrivate: false,
            },
            { authToken },
          );
          if (res.room) {
            setActiveGunnyLocal(null);
            setActiveGunnyRoom(res.room);
            return;
          }
          setErrorMessage(
            res.offline
              ? 'Máy chủ phòng Online chưa sẵn sàng. Bạn có thể chọn "Co-op + Bot AI" để săn Boss ngay!'
              : res.error || 'Không thể tạo phòng Co-op Boss lúc này.',
          );
        });
        return;
      }
      const teamSize: 1 | 2 = config.partyMode === 'solo' ? 1 : 2;
      await launchGunnyWithFallback(
        'gunny_boss',
        {
          mode: 'boss_raid',
          mapId: config.mapId,
          bossId: config.bossId,
          weaponId: config.weaponId,
          avatarId: config.avatarId,
          teamSize,
          botDifficulty: config.botDifficulty,
        },
        teamSize,
      );
    },
    [
      authToken,
      ensureGuestReady,
      launchGunnyWithFallback,
      runBusy,
      setErrorMessage,
    ],
  );

  const handleCreateGunnyOnline = useCallback(
    (config: GunnyOnlineCreateConfig) =>
      runBusy('gunny_create', async () => {
        await ensureGuestReady();
        const res = await createGunnyRoom(config, { authToken });
        if (res.room) {
          setActiveGunnyLocal(null);
          setActiveGunnyRoom(res.room);
          return;
        }
        setErrorMessage(
          res.offline
            ? 'Máy chủ phòng Online Gunny chưa sẵn sàng. Hãy thử chế độ Solo vs AI hoặc Phó Bản Boss!'
            : res.error || 'Không thể tạo phòng Gunny Online lúc này.',
        );
      }),
    [authToken, ensureGuestReady, runBusy, setErrorMessage],
  );

  const handleJoinGunnyOnline = useCallback(
    (code: string, weaponId: WeaponId, avatarId: AvatarId) => {
      const cleanCode = code.trim().toUpperCase();
      if (!cleanCode) return Promise.resolve();
      return runBusy('gunny_join', async () => {
        await ensureGuestReady();
        const res = await joinGunnyRoom(
          cleanCode,
          { weaponId, avatarId },
          { authToken },
        );
        if (res.room) {
          setActiveGunnyLocal(null);
          setActiveGunnyRoom(res.room);
          return;
        }
        setErrorMessage(
          res.offline
            ? 'Không thể kết nối máy chủ phòng Online Gunny.'
            : res.error || `Không tìm thấy phòng Gunny với mã "${cleanCode}".`,
        );
      });
    },
    [authToken, ensureGuestReady, runBusy, setErrorMessage],
  );

  const handleUpdateGunnyLobbyLoadout = useCallback(
    async (patch: {
      weaponId?: WeaponId;
      avatarId?: AvatarId;
      mapId?: MapId;
      bossId?: BossId;
      team?: 1 | 2;
    }) => {
      if (!activeGunnyRoom) return;
      if (patch.weaponId) setGunnyWeapon(patch.weaponId);
      if (patch.avatarId) setGunnyAvatar(patch.avatarId);
      setUpdatingGunnyLoadout(true);
      const res = await updateGunnyLoadout(activeGunnyRoom.id, patch, {
        authToken,
      });
      const updatedRoom = res.room;
      if (updatedRoom) {
        setActiveGunnyRoom((prev) => ({
          ...updatedRoom,
          myActorId: prev?.myActorId ?? updatedRoom.myActorId,
        }));
      } else if (res.error) {
        setErrorMessage(res.error);
      }
      setUpdatingGunnyLoadout(false);
    },
    [activeGunnyRoom, authToken, setErrorMessage],
  );

  const handleStartGunnyLobbyMatch = useCallback(() => {
    if (!activeGunnyRoom) return Promise.resolve();
    return runBusy('gunny_start', async () => {
      const res = await startGunnyRoom(activeGunnyRoom.id, { authToken });
      const updatedRoom = res.room;
      if (updatedRoom) {
        setActiveGunnyRoom((prev) => ({
          ...updatedRoom,
          myActorId: prev?.myActorId ?? updatedRoom.myActorId,
        }));
      } else if (res.error) {
        setErrorMessage(res.error);
      }
    });
  }, [activeGunnyRoom, authToken, runBusy, setErrorMessage]);

  const handleCloseGunnyShell = useCallback(() => {
    // GunnyGameShell already dispatches leaveGunnyRoom() for online rooms on exit.
    setActiveGunnyRoom(null);
    setActiveGunnyLocal(null);
    onRefreshLeaderboard();
  }, [onRefreshLeaderboard]);

  const handleLeaveGunnyLobby = useCallback(async () => {
    if (activeGunnyRoom) {
      await leaveGunnyRoom(activeGunnyRoom.id, { authToken });
    }
    setActiveGunnyRoom(null);
    setActiveGunnyLocal(null);
    onRefreshLeaderboard();
  }, [activeGunnyRoom, authToken, onRefreshLeaderboard]);

  const inGunnyWaitingLobby = Boolean(
    activeGunnyRoom &&
      activeGunnyRoom.status === 'waiting' &&
      !activeGunnyRoom.gameState,
  );
  const inGunnyArena = Boolean(
    activeGunnyLocal || (activeGunnyRoom && activeGunnyRoom.gameState),
  );

  const { actorId: gunnyRoomMyActorId, player: gunnyRoomMyPlayer } = useMemo(
    () => resolveGunnyMyActor(activeGunnyRoom, viewerIdentityId),
    [activeGunnyRoom, viewerIdentityId],
  );

  const gunnyTeamSize = useMemo(
    () => resolveGunnyTeamSize(activeGunnyRoom, activeGunnyLocal),
    [activeGunnyLocal, activeGunnyRoom],
  );

  return {
    gunnyWeapon,
    setGunnyWeapon,
    gunnyAvatar,
    setGunnyAvatar,
    activeGunnyRoom,
    activeGunnyLocal,
    updatingGunnyLoadout,
    inGunnyWaitingLobby,
    inGunnyArena,
    gunnyRoomMyActorId,
    gunnyRoomMyPlayer,
    gunnyTeamSize,
    handleLaunchGunnySolo,
    handleLaunchGunnyBoss,
    handleCreateGunnyOnline,
    handleJoinGunnyOnline,
    handleUpdateGunnyLobbyLoadout,
    handleStartGunnyLobbyMatch,
    handleCloseGunnyShell,
    handleLeaveGunnyLobby,
  };
}
