import { useSyncExternalStore } from 'react';
let completedSession: string | null = null;
const listeners = new Set<() => void>();
export function offerSessionSharing(id: string | null) { completedSession = id; listeners.forEach(notify => notify()); }
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
export function useSessionSharePrompt() { return useSyncExternalStore(subscribe, () => completedSession, () => null); }
