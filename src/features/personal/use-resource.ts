import { useCallback, useRef, useState } from "react";
import { useFocusEffect } from "expo-router";
import { api, ApiError, message } from "./api";
import { onAppRecovery } from './app-recovery';
export function useResource<T>(path: string | null, { keepPreviousData = false }: { keepPreviousData?: boolean } = {}) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const request = useRef<AbortController | null>(null), version = useRef(0), currentPath = useRef(path);
  const reload = useCallback(async () => {
    const id = ++version.current;
    request.current?.abort();
    if (currentPath.current !== path) { currentPath.current = path; if (!keepPreviousData) setData(null); setLoading(!!path); }
    if (!path) {
      setLoading(false);
      return;
    }
    const controller = new AbortController(); request.current = controller;
    try {
      const value = await api<T>(path, 'GET', undefined, { signal: controller.signal });
      if (id === version.current) { setData(value); setError(''); }
    } catch (e) {
      if (id === version.current && !controller.signal.aborted) {
        if (e instanceof ApiError && (e.status === 401 || e.status === 403)) setData(null);
        setError(message(e));
      }
    } finally {
      if (id === version.current) setLoading(false);
    }
  }, [path, keepPreviousData]);
  useFocusEffect(
    useCallback(() => {
      void reload();
      const remove = onAppRecovery(() => void reload());
      return () => { remove(); version.current++; request.current?.abort(); };
    }, [reload]),
  );
  return { data, error, loading, reload };
}
