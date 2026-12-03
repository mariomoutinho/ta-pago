import { useEffect } from 'react';
import { isCapacitor, lockNativePortrait } from '../native/capacitor';
/** O manifesto cobre PWAs compatíveis. Falhas da API nunca bloqueiam a aplicação. */
export function useMobileOrientation() {
  useEffect(() => {
    if (isCapacitor()) { void lockNativePortrait().catch(() => {}); return; }
    if (typeof window === 'undefined' || !matchMedia('(display-mode: standalone)').matches || !matchMedia('(pointer: coarse)').matches) return;
    const orientation = screen.orientation as ScreenOrientation & { lock?: (value: string) => Promise<void> };
    void orientation?.lock?.('portrait-primary').catch(() => {});
  }, []);
}
