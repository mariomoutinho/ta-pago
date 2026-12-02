import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { api, message } from './api';
import type { CursorPage } from '../../../shared/social';
import { onAppRecovery } from './app-recovery';

export function useSocialPage<T extends { id: string }>(path: string | null) {
  const [items, setItems] = useState<T[]>([]), [cursor, setCursor] = useState<string | null>(null), [loading, setLoading] = useState(true), [more, setMore] = useState(false), [error, setError] = useState('');
  const currentPath = useRef<string | null>(null), generation = useRef(0), paging = useRef(false), loadedPages = useRef(1);
  const reload = useCallback(async () => {
    const version = ++generation.current, changed = currentPath.current !== path;
    if (!path) { setLoading(false); return; }
    if (changed) { currentPath.current = path; loadedPages.current = 1; setItems([]); setCursor(null); }
    setLoading(true); setError('');
    try { const result = await api<CursorPage<T>>(path); if (generation.current !== version) return; setItems(previous => loadedPages.current > 1 && !changed ? [...result.items, ...previous.filter(v => !result.items.some(n => n.id === v.id))] : result.items); if (loadedPages.current === 1) setCursor(result.nextCursor); } catch (e) { if (generation.current === version) setError(message(e)); } finally { if (generation.current === version) setLoading(false); }
  }, [path]);
  useFocusEffect(useCallback(() => { void reload(); const remove = onAppRecovery(() => void reload()); return () => { remove(); generation.current++; }; }, [reload]));
  const loadMore = useCallback(async () => {
    if (!path || !cursor || paging.current || loading) return; paging.current = true;setMore(true);setError('');const version=generation.current;
    try { const result = await api<CursorPage<T>>(path + (path.includes('?') ? '&' : '?') + 'cursor=' + encodeURIComponent(cursor)); if(version!==generation.current)return;setItems(old => [...old, ...result.items.filter(v => !old.some(p => p.id === v.id))]);setCursor(result.nextCursor);loadedPages.current++; } catch(e){if(version===generation.current)setError(message(e));}finally{paging.current=false;setMore(false);}
  }, [path, cursor, loading]);
  return { items, loading, more, error, reload, loadMore, hasMore: !!cursor, append: (item: T) => setItems(old => [...old.filter(v => v.id !== item.id), item]), remove: (id: string) => setItems(old => old.filter(v => v.id !== id)), replace: (item: T) => setItems(old => old.map(v => v.id === item.id ? item : v)) };
}
