import { AppState } from 'react-native';
import { recordReliabilityEvent } from '../../../shared/reliability-diagnostics';
import { isCapacitor, nativeRecovery } from '../native/capacitor';
import { interruptPendingReads } from '../../../shared/bounded-request';

const subscribers = new Set<() => void>();
let disconnect: (() => void) | undefined;

/** Uma recuperação por evento, compartilhada por todos os consumidores. */
function connect() {
  let debounce: ReturnType<typeof setTimeout> | undefined;
  const resume = () => {
    clearTimeout(debounce);
    debounce = setTimeout(() => {
      interruptPendingReads();
      recordReliabilityEvent('resume');
      for (const recover of [...subscribers]) recover();
    }, 100);
  };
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

/** Eventos convergem sem recarregar a página nem apagar dados da sessão. */
export function onAppRecovery(recover: () => void) {
  const notify = () => recover();
  subscribers.add(notify);
  disconnect ??= connect();
  return () => {
    subscribers.delete(notify);
    if (!subscribers.size) { disconnect?.(); disconnect = undefined; }
  };
}
