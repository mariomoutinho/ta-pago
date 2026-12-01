import { useSyncExternalStore } from 'react';

// Only successful profile writes publish here. Posts keep referencing their author.
const avatars = new Map<string, string | null>();
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
export function avatarUrl(userId: string, assetId: string | null, full = false) {
  return assetId ? `/api/social/users/${encodeURIComponent(userId)}/avatar?v=${encodeURIComponent(assetId)}${full ? '&full=1' : ''}` : null;
}
export function publishAvatar(userId: string, assetId: string | null) {
  avatars.set(userId, avatarUrl(userId, assetId));
  listeners.forEach(listener => listener());
}
export function useAvatar(user: {id?: string; avatarUrl?: string | null}) {
  const id = user.id ?? user.avatarUrl?.match(/\/users\/([^/]+)\/avatar/)?.[1];
  return useSyncExternalStore(subscribe, () => id && avatars.has(id) ? avatars.get(id)! : user.avatarUrl ?? null, () => user.avatarUrl ?? null);
}
