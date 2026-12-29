import React, { useCallback, useSyncExternalStore } from 'react';

import type { IPost, IUser, IUserState } from '@/types/store';

const PERSIST_STORAGE_KEY = 'persist:root';

export interface IProfileMetaPayload {
  username?: string | null;
  fullName?: string | null;
  avatarImageUrl?: string | null;
}

export type AuthStoreAction =
  | { type: 'user/login'; payload: string | null }
  | { type: 'user/setUsername'; payload: string | null }
  | { type: 'user/setProfileMeta'; payload: IProfileMetaPayload }
  | { type: 'user/logout' }
  | { type: 'user/updatePostId'; payload: IPost };

const normalizeOptionalMeta = (
  value: string | null | undefined,
): string | null => {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
};

const INITIAL_USER_STATE: IUser = {
  userId: null,
  username: null,
  fullName: null,
  avatarImageUrl: null,
  postId: {
    id: null,
    name: null,
  },
};

const SERVER_SNAPSHOT: IUserState = Object.freeze({
  user: Object.freeze({
    ...INITIAL_USER_STATE,
    postId: Object.freeze({ ...INITIAL_USER_STATE.postId }),
  }),
});

let currentState: IUserState = {
  user: {
    ...INITIAL_USER_STATE,
    postId: { ...INITIAL_USER_STATE.postId },
  },
};
let isBootstrapped = false;
const listeners = new Set<() => void>();

function emitChange(): void {
  listeners.forEach((listener) => {
    listener();
  });
}

function parsePersistedField<T>(raw: unknown, fallback: T): T {
  if (raw === undefined || raw === null) return fallback;
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw) as T;
    } catch {
      return raw as unknown as T;
    }
  }
  return raw as T;
}

function hydrateFromStorage(): void {
  if (typeof window === 'undefined') return;
  try {
    const raw = window.localStorage.getItem(PERSIST_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return;

    const userId = parsePersistedField<string | null>(parsed.userId, null);
    const username = parsePersistedField<string | null>(parsed.username, null);
    const fullName = parsePersistedField<string | null>(parsed.fullName, null);
    const avatarImageUrl = parsePersistedField<string | null>(
      parsed.avatarImageUrl,
      null,
    );
    const rawPostId = parsePersistedField<IPost | null>(parsed.postId, null);
    const postId: IPost =
      rawPostId && typeof rawPostId === 'object'
        ? {
            id: rawPostId.id ?? null,
            name: rawPostId.name ?? null,
          }
        : { id: null, name: null };

    currentState = {
      user: {
        userId: typeof userId === 'string' ? userId : null,
        username: normalizeOptionalMeta(username),
        fullName: normalizeOptionalMeta(fullName),
        avatarImageUrl: normalizeOptionalMeta(avatarImageUrl),
        postId,
      },
    };
    emitChange();
  } catch {
    // Ignore corrupted storage payloads
  }
}

function writeToStorage(user: IUser): void {
  if (typeof window === 'undefined') return;
  try {
    const serialized = JSON.stringify({
      userId: JSON.stringify(user.userId ?? null),
      username: JSON.stringify(user.username ?? null),
      fullName: JSON.stringify(user.fullName ?? null),
      avatarImageUrl: JSON.stringify(user.avatarImageUrl ?? null),
      postId: JSON.stringify(user.postId ?? { id: null, name: null }),
    });
    window.localStorage.setItem(PERSIST_STORAGE_KEY, serialized);
  } catch {
    // Ignore restricted storage write errors
  }
}

function reduceUser(state: IUser, action: AuthStoreAction): IUser {
  switch (action.type) {
    case 'user/login':
      return {
        ...state,
        userId: action.payload,
      };
    case 'user/setUsername':
      return {
        ...state,
        username: action.payload,
      };
    case 'user/setProfileMeta': {
      const { username, fullName, avatarImageUrl } = action.payload || {};
      return {
        ...state,
        ...(username !== undefined
          ? { username: normalizeOptionalMeta(username) }
          : {}),
        ...(fullName !== undefined
          ? { fullName: normalizeOptionalMeta(fullName) }
          : {}),
        ...(avatarImageUrl !== undefined
          ? { avatarImageUrl: normalizeOptionalMeta(avatarImageUrl) }
          : {}),
      };
    }
    case 'user/logout':
      return {
        ...state,
        userId: null,
        username: null,
        fullName: null,
        avatarImageUrl: null,
      };
    case 'user/updatePostId':
      return {
        ...state,
        postId: action.payload,
      };
    default:
      return state;
  }
}

export const login = (payload: string | null): AuthStoreAction => ({
  type: 'user/login',
  payload,
});

export const setUsername = (payload: string | null): AuthStoreAction => ({
  type: 'user/setUsername',
  payload,
});

export const setProfileMeta = (
  payload: IProfileMetaPayload,
): AuthStoreAction => ({
  type: 'user/setProfileMeta',
  payload,
});

export const logout = (): AuthStoreAction => ({
  type: 'user/logout',
});

export const updatePostId = (payload: IPost): AuthStoreAction => ({
  type: 'user/updatePostId',
  payload,
});

export const store = {
  getState(): IUserState {
    return currentState;
  },
  dispatch(action: AuthStoreAction): AuthStoreAction {
    const nextUser = reduceUser(currentState.user, action);
    if (nextUser !== currentState.user) {
      currentState = { user: nextUser };
      writeToStorage(nextUser);
      emitChange();
    }
    return action;
  },
  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};

export const persistor = {
  getState() {
    return {
      bootstrapped: isBootstrapped,
      registry: [] as string[],
    };
  },
  persist() {
    if (isBootstrapped) return;
    isBootstrapped = true;
    hydrateFromStorage();
  },
};

export function StoreProvider({
  children,
}: {
  store?: typeof store;
  children: React.ReactNode;
}) {
  return React.createElement(React.Fragment, null, children);
}

export function useDispatch(): typeof store.dispatch {
  return store.dispatch;
}

export function useSelector<TSelected>(
  selector: (state: IUserState) => TSelected,
): TSelected {
  const getSnapshot = useCallback(
    () => selector(store.getState()),
    [selector],
  );
  const getServerSnapshot = useCallback(
    () => selector(SERVER_SNAPSHOT),
    [selector],
  );
  return useSyncExternalStore(store.subscribe, getSnapshot, getServerSnapshot);
}
