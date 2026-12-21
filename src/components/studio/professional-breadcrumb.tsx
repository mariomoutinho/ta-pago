import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { useIsFocused } from 'expo-router/react-navigation';

const Context = createContext<{ label: string | null; change: (label: string | null) => void } | null>(null);
export function ProfessionalBreadcrumbProvider({ children }: { children: ReactNode }) {
  const [label, change] = useState<string | null>(null);
  return <Context.Provider value={{ label, change }}>{children}</Context.Provider>;
}
export function useProfessionalBreadcrumb(label?: string, enabled = true) {
  const change = useContext(Context)?.change;
  const focused = useIsFocused();
  useEffect(() => { if (!enabled || !focused) return; change?.(label ?? null); return () => change?.(null); }, [change, label, enabled, focused]);
}
export const useProfessionalBreadcrumbLabel = () => useContext(Context)?.label;
