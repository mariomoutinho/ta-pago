import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

const Context = createContext<{ label: string | null; change: (label: string | null) => void } | null>(null);
export function ProfessionalBreadcrumbProvider({ children }: { children: ReactNode }) {
  const [label, change] = useState<string | null>(null);
  return <Context.Provider value={{ label, change }}>{children}</Context.Provider>;
}
export function useProfessionalBreadcrumb(label?: string) {
  const change = useContext(Context)?.change;
  useEffect(() => { change?.(label ?? null); return () => change?.(null); }, [change, label]);
}
export const useProfessionalBreadcrumbLabel = () => useContext(Context)?.label;
