/** Kept separate and tiny because the root ChatProvider imports it on every page. */
export const CHAT_SNAPSHOT_PREFIX = 'cnc_chat_snapshot_v1_';

/** Deletes saved chats, optionally keeping the ones that belong to `keepUserId`. */
export function clearChatSnapshots(keepUserId?: string): void {
  try {
    const keep = keepUserId ? `${CHAT_SNAPSHOT_PREFIX}${keepUserId}` : '';
    for (const key of Object.keys(window.localStorage)) {
      if (key.startsWith(CHAT_SNAPSHOT_PREFIX) && key !== keep) {
        window.localStorage.removeItem(key);
      }
    }
  } catch {
    // Storage can be unavailable in private mode
  }
}
