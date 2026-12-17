// store.ts
import { configureStore, createSlice, type PayloadAction } from '@reduxjs/toolkit';
// import storage from 'redux-persist/lib/storage'; // Sử dụng localStorage
import {
  FLUSH,
  PAUSE,
  PERSIST,
  persistReducer,
  persistStore,
  PURGE,
  REGISTER,
  REHYDRATE,
} from 'redux-persist';
import createWebStorage from 'redux-persist/es/storage/createWebStorage';

export function createPersistStore() {
  const isServer = typeof window === 'undefined';
  if (isServer) {
    return {
      getItem() {
        return Promise.resolve(null);
      },
      setItem() {
        return Promise.resolve();
      },
      removeItem() {
        return Promise.resolve();
      },
    };
  }
  return createWebStorage('local');
}
const storage =
  typeof window !== 'undefined'
    ? createWebStorage('local')
    : createPersistStore();

const persistConfig = {
  key: 'root',
  storage,
};

const normalizeOptionalMeta = (value: string | null | undefined): string | null => {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
};

const userSlice = createSlice({
  name: 'user',
  initialState: {
    userId: null as string | null,
    username: null as string | null,
    fullName: null as string | null,
    avatarImageUrl: null as string | null,
    postId: {
      id: null as string | null,
      name: null as string | null,
    },
  },
  reducers: {
    login: (state, action) => {
      state.userId = action.payload;
    },
    setUsername: (state, action) => {
      state.username = action.payload;
    },
    setProfileMeta: (
      state,
      action: PayloadAction<{
        username?: string | null;
        fullName?: string | null;
        avatarImageUrl?: string | null;
      }>,
    ) => {
      const { username, fullName, avatarImageUrl } = action.payload || {};
      if (username !== undefined) {
        state.username = normalizeOptionalMeta(username);
      }
      if (fullName !== undefined) {
        state.fullName = normalizeOptionalMeta(fullName);
      }
      if (avatarImageUrl !== undefined) {
        state.avatarImageUrl = normalizeOptionalMeta(avatarImageUrl);
      }
    },
    logout: (state) => {
      state.userId = null;
      state.username = null;
      state.fullName = null;
      state.avatarImageUrl = null;
    },
    updatePostId: (state, action) => {
      state.postId = action.payload;
    },
  },
});

// Xuất actions và reducer
export const { login, setUsername, setProfileMeta, logout, updatePostId } =
  userSlice.actions;
const persistedReducer = persistReducer(persistConfig, userSlice.reducer);

export const store = configureStore({
  reducer: {
    user: persistedReducer,
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: {
        ignoredActions: [FLUSH, REHYDRATE, PAUSE, PERSIST, PURGE, REGISTER],
      },
    }),
});

export const persistor = persistStore(store);
