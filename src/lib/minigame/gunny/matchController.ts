import { GunnyAimController } from '@/lib/minigame/gunny/aimController';
import {
  applyGunnyAction,
  stepGunnyBotOrBoss,
} from '@/lib/minigame/gunny/engine';
import {
  type GunnyWalkPose,
  GunnyTerrainTracker,
  poseOf,
  predictServerShot,
  walkSteps,
} from '@/lib/minigame/gunny/prediction';
import type { GunnySfxName } from '@/lib/minigame/gunny/soundFx';
import type {
  GunnyAction,
  GunnyActorState,
  GunnyGameState,
  GunnyRoomSnapshot,
  GunnyShotReplay,
  ItemId,
} from '@/lib/minigame/gunny/types';
import { GunnyWalker } from '@/lib/minigame/gunny/walker';
import { GUNNY_WEAPONS } from '@/lib/minigame/gunny/weapons';

const BOT_THINK_MS = 680;
const OFFLINE_BOT_COMPUTE_DELAY_MS = 90;
const MAX_RATE_LIMIT_RETRIES = 4;

export interface GunnyTransportReply {
  room: GunnyRoomSnapshot | null;
  offline: boolean;
  error?: string;
  status?: number;
}

/** Everything the match needs from the network; faked in tests. */
export interface GunnyTransport {
  submit: (action: GunnyAction) => Promise<GunnyTransportReply>;
  stepAI: () => Promise<GunnyTransportReply>;
  refetch: () => Promise<GunnyTransportReply>;
  subscribe: (handlers: {
    onRoomUpdate: (room: GunnyRoomSnapshot) => void;
    onError: (message: string) => void;
  }) => () => void;
}

export interface GunnyPlayback {
  readonly id: number;
  /** What the arena looked like before this shot. */
  readonly pre: GunnyGameState;
  replay: GunnyShotReplay;
  /** The settled result, or null while the flight is only predicted. */
  post: GunnyGameState | null;
}

/** Immutable snapshot for React. Changes on game events, never per frame. */
export interface GunnyMatchView {
  state: GunnyGameState;
  isOffline: boolean;
  isReplayPlaying: boolean;
  isMyTurn: boolean;
  canAct: boolean;
  /** `performance.now()` when the current turn became visible. */
  turnStartedAtMs: number;
}

export interface GunnyMatchOptions {
  initialState: GunnyGameState;
  myActorId?: string;
  transport: GunnyTransport | null;
  /** A solo or boss match may continue locally when the server is gone. */
  allowOfflineFallback: boolean;
  onToast: (message: string) => void;
  playSfx: (name: GunnySfxName, options?: { progress?: number }) => void;
  now?: () => number;
}

interface QueuedShot {
  replay: GunnyShotReplay;
  post: GunnyGameState;
  notBeforeMs: number;
}

function findMyActorId(state: GunnyGameState, preferred?: string): string {
  if (preferred && state.actors.some((a) => a.id === preferred)) {
    return preferred;
  }
  const human = state.actors.find((a) => a.team === 1 && !a.isBot);
  return human?.id ?? state.actors[0]?.id ?? 'player_1';
}

const isTurnEnding = (action: GunnyAction): boolean =>
  action.type === 'fire' || action.type === 'skip';

/**
 * Owns one match: authoritative snapshots, the player's not yet confirmed
 * actions, and the order in which shots are shown. Input is applied to the
 * local picture at once and reconciled when the server answers.
 */
export class GunnyMatchController {
  public readonly aim: GunnyAimController;
  public readonly walker: GunnyWalker;
  public readonly myActorId: string;
  /** The shot on screen. The arena renderer polls this every frame. */
  public playback: GunnyPlayback | null = null;

  private readonly transport: GunnyTransport | null;
  private readonly allowOfflineFallback: boolean;
  private readonly toast: (message: string) => void;
  private readonly sfx: GunnyMatchOptions['playSfx'];
  private readonly now: () => number;

  private auth: GunnyGameState;
  private version: number | null = null;
  private lastSeq: number;
  private offline: boolean;
  /** What the HUD shows: the last settled state plus my pending actions. */
  private shown: GunnyGameState;
  private turnStartedAtMs: number;
  private view: GunnyMatchView;
  private readonly listeners = new Set<() => void>();
  private readonly terrains = new GunnyTerrainTracker();

  private queue: GunnyAction[] = [];
  private inflight: GunnyAction | null = null;
  private pumping = false;
  private endingTurn = false;
  private inputHeld = false;
  private heldSnapshot: GunnyRoomSnapshot | null = null;

  private queuedShot: QueuedShot | null = null;
  private queuedShotTimer: ReturnType<typeof setTimeout> | null = null;
  private idleSinceMs: number;
  private playbackIds = 0;

  private aiBusy = false;
  private aiFailures = 0;
  private aiTimer: ReturnType<typeof setTimeout> | null = null;

  private unsubscribeStream: (() => void) | null = null;
  private running = false;
  /** Bumped on stop/reset so late replies of an older match are ignored. */
  private epoch = 0;

  constructor(options: GunnyMatchOptions) {
    this.transport = options.transport;
    this.allowOfflineFallback = options.allowOfflineFallback;
    this.toast = options.onToast;
    this.sfx = options.playSfx;
    this.now = options.now ?? (() => performance.now());
    this.auth = options.initialState;
    this.shown = options.initialState;
    this.lastSeq = options.initialState.lastShotReplay?.seq ?? 0;
    this.offline = options.transport === null;
    this.myActorId = findMyActorId(options.initialState, options.myActorId);
    this.turnStartedAtMs = this.now();
    this.idleSinceMs = this.turnStartedAtMs;
    this.walker = new GunnyWalker({
      terrain: () => this.terrains.get(this.auth.mapId, this.auth.craters),
      onStretch: (direction, steps) => {
        this.enqueue({ type: 'move', direction, steps });
        this.rebase();
        this.publish();
      },
      onFootstep: () => this.sfx('walk_step'),
    });
    this.aim = new GunnyAimController({
      onFire: (power) => this.fire(power),
      onChargeStart: () => this.walker.stop(),
      onChargeStep: (progress) => this.sfx('charge_tick', { progress }),
      onTooShort: () => this.toast('Giữ Space lâu hơn một chút để nạp lực'),
    });
    const weapon = this.myActor ? GUNNY_WEAPONS[this.myActor.weaponId] : null;
    if (weapon) {
      this.aim.setAngleRange(weapon.minAngle, weapon.maxAngle);
      this.aim.setAngle((weapon.minAngle + weapon.maxAngle) / 2);
    }
    this.walker.sync(this.myActor);
    this.view = this.buildView();
  }

  // --- React bridge -------------------------------------------------------

  public subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  public getView = (): GunnyMatchView => this.view;

  public start(): void {
    if (this.running) return;
    this.running = true;
    this.epoch += 1;
    if (!this.offline) this.openStream();
    this.publish();
    this.scheduleBotTurn();
  }

  public stop(): void {
    if (!this.running) return;
    this.running = false;
    this.epoch += 1;
    this.closeStream();
    this.clearTimers();
    this.aiBusy = false;
    this.pumping = false;
    this.inflight = null;
    this.queue = [];
    this.endingTurn = false;
    this.heldSnapshot = null;
    this.dropPredictedShot();
    this.aim.cancel();
    this.walker.discard();
  }

  /** Rematch on this device. */
  public restartLocally(state: GunnyGameState): void {
    this.epoch += 1;
    this.closeStream();
    this.clearTimers();
    this.offline = true;
    this.auth = state;
    this.shown = state;
    this.version = null;
    this.lastSeq = state.lastShotReplay?.seq ?? 0;
    this.queue = [];
    this.inflight = null;
    this.pumping = false;
    this.endingTurn = false;
    this.heldSnapshot = null;
    this.playback = null;
    this.queuedShot = null;
    this.aiBusy = false;
    this.aiFailures = 0;
    this.walker.discard();
    this.walker.sync(this.myActor);
    this.turnStartedAtMs = this.now();
    this.idleSinceMs = this.turnStartedAtMs;
    this.aim.resetPower();
    this.publish();
    this.scheduleBotTurn();
  }

  // --- What the arena draws -----------------------------------------------

  public get state(): GunnyGameState {
    return this.shown;
  }

  /** Called once per animation frame, before drawing. */
  public tick(nowMs: number, dtMs: number): void {
    this.aim.tick(nowMs, dtMs);
    this.walker.tick(dtMs);
    if (
      this.offline &&
      this.view.canAct &&
      !this.aim.charging &&
      nowMs - this.turnStartedAtMs >= this.shown.turnTimeLimitSec * 1000
    ) {
      this.skipTurn();
    }
  }

  /** The renderer has shown the shot to the end. */
  public finishPlayback(id: number): void {
    const done = this.playback;
    if (!done || done.id !== id || !done.post) return;
    this.playback = null;
    this.idleSinceMs = this.now();
    this.shown = done.post;
    this.rebase();
    this.publish();
    this.showQueuedShot();
    this.scheduleBotTurn();
  }

  /** The arena is still warming up: nobody should be aiming blindly. */
  public holdInput(held: boolean): void {
    if (held === this.inputHeld) return;
    this.inputHeld = held;
    if (!held) this.turnStartedAtMs = this.now();
    this.publish();
  }

  // --- Player input -------------------------------------------------------

  public holdWalk(direction: -1 | 1): void {
    if (!this.view.canAct || this.aim.charging) return;
    this.walker.hold(direction);
  }

  public releaseWalk(direction?: -1 | 1): void {
    this.walker.release(direction);
  }

  public useItem = (itemId: ItemId): void => {
    if (!this.view.canAct || this.aim.charging) return;
    if (this.enqueueEditing({ type: 'use_item', itemId })) {
      this.sfx(itemId === 'heal' ? 'heal_chime' : 'item_use');
    }
  };

  public togglePow = (): void => {
    if (!this.view.canAct || this.aim.charging) return;
    if (this.enqueueEditing({ type: 'toggle_pow' })) this.sfx('pow_roar');
  };

  public skipTurn = (): void => {
    if (!this.view.canAct || this.aim.charging) return;
    this.walker.stop();
    this.sfx('ui_click');
    this.endingTurn = true;
    this.enqueue({ type: 'skip', turnSecondsUsed: this.turnSecondsUsed() });
    this.publish();
  };

  private fire(power: number): void {
    if (!this.view.canAct) return;
    this.walker.stop();
    const me = this.myActor;
    if (!me) return;
    const action: GunnyAction = {
      type: 'fire',
      angle: this.aim.angle,
      power,
      facing: me.facing,
      turnSecondsUsed: this.turnSecondsUsed(),
    };
    this.endingTurn = true;
    if (!this.offline) {
      this.beginPlayback(
        predictServerShot(
          this.shown,
          me,
          { angle: this.aim.angle, power, facing: me.facing },
          this.terrains.get(this.shown.mapId, this.shown.craters),
        ),
        null,
      );
    }
    this.enqueue(action);
    this.publish();
  }

  private turnSecondsUsed(): number {
    return Math.max(0, Math.round((this.now() - this.turnStartedAtMs) / 1000));
  }

  // --- Action pipeline ----------------------------------------------------

  /** Items and POW: refuse locally what the server would refuse. */
  private enqueueEditing(action: GunnyAction): boolean {
    this.walker.stop();
    const preview = applyGunnyAction(
      this.shown,
      action,
      this.myActorId,
      this.terrains.get(this.shown.mapId, this.shown.craters),
    );
    if (!preview.ok) {
      if (preview.error) this.toast(preview.error);
      return false;
    }
    this.enqueue(action);
    this.rebase();
    this.publish();
    return true;
  }

  private enqueue(action: GunnyAction): void {
    this.queue.push(action);
    void this.pump();
  }

  private async pump(): Promise<void> {
    if (this.pumping) return;
    this.pumping = true;
    const epoch = this.epoch;
    while (epoch === this.epoch && this.queue.length > 0) {
      const action = this.queue[0];
      if (this.offline) this.settleLocally(action);
      else await this.settleOnline(action, epoch);
    }
    if (epoch !== this.epoch) return;
    this.pumping = false;
    this.scheduleBotTurn();
  }

  private dequeue(): void {
    this.queue.shift();
    this.inflight = null;
  }

  private settleLocally(action: GunnyAction): void {
    const result = applyGunnyAction(this.auth, action, this.myActorId);
    this.dequeue();
    if (isTurnEnding(action)) this.endingTurn = false;
    if (!result.ok) {
      if (isTurnEnding(action)) this.dropPredictedShot();
      if (result.error) this.toast(result.error);
      this.rebase();
      this.publish();
      return;
    }
    this.accept(result.state);
  }

  private async settleOnline(
    action: GunnyAction,
    epoch: number,
  ): Promise<void> {
    const transport = this.transport;
    if (!transport) return;
    this.inflight = action;
    let limited = 0;
    let retriedConnection = false;

    for (;;) {
      const reply = await transport.submit(action);
      if (epoch !== this.epoch) return;

      if (reply.room?.gameState) {
        this.dequeue();
        if (isTurnEnding(action)) this.endingTurn = false;
        const news = this.receive(reply.room);
        this.releaseHeldSnapshot();
        if (!news) {
          // The stream was faster; only my pending list has changed.
          this.rebase();
          this.publish();
        }
        return;
      }
      if (reply.status === 429 && limited < MAX_RATE_LIMIT_RETRIES) {
        limited += 1;
        await this.pause(600 * limited);
        if (epoch !== this.epoch) return;
        continue;
      }
      if (reply.offline && this.allowOfflineFallback) {
        this.goOffline();
        return;
      }
      if (reply.offline && isTurnEnding(action) && !retriedConnection) {
        // Ending a turn twice is refused by the server, so this is safe.
        retriedConnection = true;
        await this.pause(800);
        if (epoch !== this.epoch) return;
        continue;
      }

      this.dequeue();
      if (isTurnEnding(action)) {
        this.endingTurn = false;
        this.dropPredictedShot();
      }
      if (reply.error) this.toast(reply.error);
      this.releaseHeldSnapshot();
      this.rebase();
      this.publish();
      const latest = await transport.refetch();
      if (epoch === this.epoch && latest.room) this.receive(latest.room);
      return;
    }
  }

  private pause(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  private goOffline(): void {
    if (this.offline) return;
    this.offline = true;
    this.inflight = null;
    this.heldSnapshot = null;
    this.closeStream();
    this.toast('Mất kết nối máy chủ, chuyển sang đấu Offline mượt mà!');
    this.publish();
  }

  // --- Snapshots ----------------------------------------------------------

  /** False when the snapshot is not newer than what is already applied. */
  private receive(room: GunnyRoomSnapshot): boolean {
    if (!room.gameState || this.offline) return false;
    const version = room.version ?? null;
    if (version !== null) {
      if (this.version !== null && version <= this.version) return false;
      this.version = version;
    }
    this.accept(room.gameState);
    return true;
  }

  private onStreamUpdate(room: GunnyRoomSnapshot): void {
    if (this.inflight && !isTurnEnding(this.inflight)) {
      // This may already contain the action still counted as pending; showing
      // both would apply it twice. The reply is right behind it.
      if ((room.version ?? 0) >= (this.heldSnapshot?.version ?? 0)) {
        this.heldSnapshot = room;
      }
      return;
    }
    this.receive(room);
  }

  private releaseHeldSnapshot(): void {
    const held = this.heldSnapshot;
    this.heldSnapshot = null;
    if (held) this.receive(held);
  }

  private accept(state: GunnyGameState): void {
    this.auth = state;
    const replay = state.lastShotReplay;
    if (replay && replay.seq > this.lastSeq) {
      this.lastSeq = replay.seq;
      this.presentShot(replay, state);
    } else if (this.queuedShot) {
      this.queuedShot.post = state;
    } else if (this.playback?.post) {
      this.playback.post = state;
    } else if (!this.playback) {
      this.shown = state;
    }
    this.rebase();
    this.publish();
    this.scheduleBotTurn();
  }

  /** Put my unconfirmed actions back on top of the latest settled state. */
  private rebase(): void {
    if (this.playback || this.queuedShot) {
      this.walker.sync(this.myActor);
      return;
    }
    let state = this.auth;
    const terrain = this.terrains.get(state.mapId, state.craters);
    if (state.activeActorId === this.myActorId && state.phase === 'aiming') {
      for (const action of this.queue) {
        if (action.type === 'move') {
          state = this.withPose(state, (me) =>
            walkSteps(terrain, poseOf(me), action.direction, action.steps),
          );
        } else if (action.type === 'use_item' || action.type === 'toggle_pow') {
          const next = applyGunnyAction(state, action, this.myActorId, terrain);
          if (next.ok) state = next.state;
        }
      }
    }
    this.shown = state;
    this.walker.sync(this.myActor);
  }

  private withPose(
    state: GunnyGameState,
    update: (me: GunnyActorState) => GunnyWalkPose,
  ): GunnyGameState {
    return {
      ...state,
      actors: state.actors.map((actor) => {
        if (actor.id !== this.myActorId) return actor;
        const pose = update(actor);
        return {
          ...actor,
          x: pose.x,
          y: pose.y,
          facing: pose.facing,
          energy: pose.energy,
        };
      }),
    };
  }

  // --- Shots on screen ----------------------------------------------------

  private presentShot(replay: GunnyShotReplay, post: GunnyGameState): void {
    const current = this.playback;
    if (
      current &&
      !current.post &&
      replay.shooterId === current.replay.shooterId
    ) {
      // The predicted flight is confirmed; the renderer eases onto it.
      current.replay = replay;
      current.post = post;
      return;
    }
    const byBot =
      post.actors.find((a) => a.id === replay.shooterId)?.isBot ?? true;
    this.queuedShot = {
      replay,
      post,
      notBeforeMs: byBot ? this.idleSinceMs + BOT_THINK_MS : 0,
    };
    this.showQueuedShot();
  }

  private showQueuedShot(): void {
    if (this.queuedShotTimer !== null) clearTimeout(this.queuedShotTimer);
    this.queuedShotTimer = null;
    const next = this.queuedShot;
    if (!next || this.playback) return;
    const byBot = next.notBeforeMs > 0;
    const wait = byBot
      ? Math.max(next.notBeforeMs, this.idleSinceMs + BOT_THINK_MS) - this.now()
      : 0;
    if (wait > 4) {
      this.queuedShotTimer = setTimeout(() => {
        this.queuedShotTimer = null;
        this.showQueuedShot();
      }, wait);
      return;
    }
    this.queuedShot = null;
    this.beginPlayback(next.replay, next.post);
    this.publish();
    this.scheduleBotTurn();
  }

  private beginPlayback(
    replay: GunnyShotReplay,
    post: GunnyGameState | null,
  ): void {
    this.playbackIds += 1;
    this.playback = { id: this.playbackIds, pre: this.shown, replay, post };
  }

  private dropPredictedShot(): void {
    if (this.playback && !this.playback.post) {
      this.playback = null;
      this.idleSinceMs = this.now();
    }
  }

  // --- Bots ---------------------------------------------------------------

  private scheduleBotTurn(): void {
    if (!this.running || this.aiBusy || this.aiTimer !== null) return;
    if (this.queue.length > 0 || this.queuedShot) return;
    if (!this.botIsUp()) {
      this.aiFailures = 0;
      return;
    }
    // Alone against bots, their answer can be fetched while my own shell is
    // still flying. With other people in the room, wait for the screen.
    const humans = this.auth.actors.filter((a) => !a.isBot).length;
    if (this.playback && (this.offline || humans > 1)) return;

    const delay = this.offline
      ? OFFLINE_BOT_COMPUTE_DELAY_MS
      : this.aiFailures > 0
        ? Math.min(6000, 700 * 2 ** (this.aiFailures - 1))
        : 0;
    this.aiTimer = setTimeout(() => {
      this.aiTimer = null;
      void this.runBotTurn();
    }, delay);
  }

  private botIsUp(): boolean {
    if (this.auth.phase !== 'aiming') return false;
    const active = this.auth.actors.find(
      (a) => a.id === this.auth.activeActorId,
    );
    return Boolean(active?.isBot);
  }

  private async runBotTurn(): Promise<void> {
    if (!this.running || !this.botIsUp()) return;
    const epoch = this.epoch;
    if (this.offline || !this.transport) {
      const step = stepGunnyBotOrBoss(this.auth);
      if (step.acted) this.accept(step.state);
      return;
    }

    this.aiBusy = true;
    const turn = this.auth.turnNumber;
    const reply = await this.transport.stepAI();
    if (epoch !== this.epoch) return;
    this.aiBusy = false;
    if (reply.room) {
      this.receive(reply.room);
    } else if (reply.offline && this.allowOfflineFallback) {
      this.goOffline();
    }
    // Still the same turn: refused or lost, so ask again a little later.
    this.aiFailures =
      !this.offline && this.auth.turnNumber === turn && this.botIsUp()
        ? this.aiFailures + 1
        : 0;
    this.scheduleBotTurn();
  }

  // --- Plumbing -----------------------------------------------------------

  private get myActor(): GunnyActorState | null {
    return this.shown.actors.find((a) => a.id === this.myActorId) ?? null;
  }

  private openStream(): void {
    if (!this.transport || this.unsubscribeStream) return;
    this.unsubscribeStream = this.transport.subscribe({
      onRoomUpdate: (room) => this.onStreamUpdate(room),
      onError: (message) => this.toast(message),
    });
  }

  private closeStream(): void {
    this.unsubscribeStream?.();
    this.unsubscribeStream = null;
  }

  private clearTimers(): void {
    if (this.queuedShotTimer !== null) clearTimeout(this.queuedShotTimer);
    if (this.aiTimer !== null) clearTimeout(this.aiTimer);
    this.queuedShotTimer = null;
    this.aiTimer = null;
  }

  private buildView(): GunnyMatchView {
    const state = this.shown;
    const isMyTurn =
      state.phase === 'aiming' && state.activeActorId === this.myActorId;
    const isReplayPlaying = this.playback !== null;
    return {
      state,
      isOffline: this.offline,
      isReplayPlaying,
      isMyTurn,
      canAct:
        isMyTurn &&
        !isReplayPlaying &&
        this.queuedShot === null &&
        !this.endingTurn &&
        !this.inputHeld &&
        Boolean(this.myActor?.alive),
      turnStartedAtMs: this.turnStartedAtMs,
    };
  }

  private publish(): void {
    const before = this.view.state;
    if (
      !this.playback &&
      (before.turnNumber !== this.shown.turnNumber ||
        before.activeActorId !== this.shown.activeActorId ||
        before.matchId !== this.shown.matchId)
    ) {
      this.turnStartedAtMs = this.now();
    }
    this.view = this.buildView();
    if (!this.view.canAct) this.walker.discard();
    this.aim.setReady(this.view.canAct, this.now());
    this.listeners.forEach((listener) => listener());
  }
}
