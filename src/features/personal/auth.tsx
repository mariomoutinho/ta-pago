import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  useRef,
  type ReactNode,
} from "react";
import { api, message } from "./api";
import { saveSession } from "./session-storage";
import { clearNotificationsDevice } from "./push-device";
import type { User } from "./types";
import { onAppRecovery } from './app-recovery';
import { cancelRestAlarm } from './rest-alarm';
type Auth = {
  user: User | null;
  loading: boolean;
  error: string;
  refresh: () => Promise<void>;
  authenticate: (action: "login" | "register", data: unknown, onAuthenticated?: () => Promise<void>) => Promise<void>;
  logout: () => Promise<void>;
};
const Context = createContext<Auth | null>(null);
export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const request = useRef<Promise<void> | null>(null), generation = useRef(0);
  const refresh = useCallback(async () => {
    if (request.current) return request.current;
    const version = generation.current;
    const action = (async () => {
    try {
      const result = await api<{ user: User | null }>("/auth/status");
      if (version !== generation.current) return;
      setUser(result.user);
      setError("");
    } catch (e) {
      if (version === generation.current) setError(message(e));
    } finally {
      setLoading(false);
    }
    })();
    request.current = action;
    try { await action; } finally { request.current = null; }
  }, []);
  useEffect(() => {
    void refresh();
    return onAppRecovery(() => void refresh());
  }, [refresh]);
  async function authenticate(action: "login" | "register", data: unknown, onAuthenticated?: () => Promise<void>) {
    const result = await api<{ user: User; token?: string }>(
      `/auth/${action}`,
      "POST",
      data,
    );
    if (result.token) await saveSession(result.token);
    generation.current++;
    // Preferências de preenchimento não impedem um acesso já validado pela API.
    await onAuthenticated?.().catch(() => {});
    setUser(result.user);
    setError("");
  }
  async function logout() {
    await cancelRestAlarm().catch(() => {});
    await clearNotificationsDevice().catch(() => {});
    await api("/auth/logout", "POST");
    await saveSession(null);
    generation.current++;
    setUser(null);
  }
  return (
    <Context.Provider
      value={{ user, loading, error, refresh, authenticate, logout }}
    >
      {children}
    </Context.Provider>
  );
}
export function useSession() {
  const context = useContext(Context);
  if (!context) throw new Error("SessionProvider não disponível");
  return context;
}
