/** Limita também a leitura do corpo, que pode ficar pendente depois dos headers. */
import { recordReliabilityEvent } from './reliability-diagnostics';
const pendingReads = new Set<AbortController>();
/** Cancelamento intencional, distinguível de falha de rede ou de timeout. */
export class ReadInterruptedError extends Error {
  constructor(public readonly reason: 'recovery' | 'consumer') {
    super('A leitura foi cancelada para recuperar a conexão.');
    this.name = 'ReadInterruptedError';
  }
}
/** Ao desbloquear, descarta leituras presas antes de reconciliar; mutações mantêm sua chave idempotente. */
export function interruptPendingReads() { for (const controller of pendingReads) controller.abort(new ReadInterruptedError('recovery')); }
export async function boundedJson(url: string, init: RequestInit, timeoutMs = 20000, transport: (url: string, init?: RequestInit) => Promise<Response> = fetch): Promise<{ response: Response; body: any }> {
  const controller = new AbortController();
  const abort = () => controller.abort(new ReadInterruptedError('consumer'));
  init.signal?.addEventListener('abort', abort, { once: true });
  if (init.signal?.aborted) abort();
  let timer: ReturnType<typeof setTimeout>;
  const read = !init.method || init.method === 'GET';
  if (read) pendingReads.add(controller);
  let cancel: () => void;
  const interrupted = new Promise<never>((_, reject) => { cancel = () => reject(controller.signal.reason instanceof ReadInterruptedError ? controller.signal.reason : new ReadInterruptedError('consumer')); controller.signal.addEventListener('abort', cancel, { once: true }); if (controller.signal.aborted) cancel(); });
  try {
    return await Promise.race([
      (async () => { const response = await transport(url, { ...init, signal: controller.signal }); return { response, body: response.status === 204 ? null : await response.json() }; })(),
      interrupted,
      new Promise<never>((_, reject) => { timer = setTimeout(() => { recordReliabilityEvent('timeout'); reject(new Error('A conexão demorou demais. Seus registros confirmados estão preservados. Tente novamente.')); controller.abort(); }, timeoutMs); }),
    ]);
  } finally { clearTimeout(timer!); pendingReads.delete(controller); controller.signal.removeEventListener('abort', cancel!); init.signal?.removeEventListener('abort', abort); }
}
