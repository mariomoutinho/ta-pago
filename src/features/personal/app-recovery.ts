import { AppState } from 'react-native';
import { recordReliabilityEvent } from '../../../shared/reliability-diagnostics';
import { isCapacitor, nativeRecovery } from '../native/capacitor';
import { interruptPendingReads } from '../../../shared/bounded-request';

/** Eventos convergem sem recarregar a página nem apagar dados da sessão. */
export function onAppRecovery(recover: () => void) {
  let debounce: ReturnType<typeof setTimeout> | undefined;
  const resume = () => { interruptPendingReads(); clearTimeout(debounce); debounce = setTimeout(() => { recordReliabilityEvent('resume'); recover(); }, 100); };
  const visible = () => { if (document.visibilityState === 'visible') resume(); else recordReliabilityEvent('suspend'); };
  const sub = AppState.addEventListener('change', state => { if (state === 'active') resume(); });
  const removeNative = isCapacitor() ? nativeRecovery(resume) : () => {};
  if (typeof window !== 'undefined') {
    window.addEventListener('online', resume); window.addEventListener('pageshow', resume); window.addEventListener('tapago-resume', resume);
    window.addEventListener('focus', resume); document.addEventListener('visibilitychange', visible);
  }
  return () => {
    clearTimeout(debounce); sub.remove(); removeNative();
    if (typeof window !== 'undefined') {
      window.removeEventListener('online', resume); window.removeEventListener('pageshow', resume); window.removeEventListener('tapago-resume', resume);
      window.removeEventListener('focus', resume); document.removeEventListener('visibilitychange', visible);
    }
  };
}
