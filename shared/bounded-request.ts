/** Limita também a leitura do corpo, que pode ficar pendente depois dos headers. */
import { recordReliabilityEvent } from './reliability-diagnostics';
export async function boundedJson(url: string, init: RequestInit, timeoutMs = 20000): Promise<{ response: Response; body: any }> {
  const controller = new AbortController();
  const abort = () => controller.abort();
  init.signal?.addEventListener('abort', abort, { once: true });
  if (init.signal?.aborted) abort();
  let timer: ReturnType<typeof setTimeout>;
  try {
    return await Promise.race([
      (async () => { const response = await fetch(url, { ...init, signal: controller.signal }); return { response, body: await response.json() }; })(),
      new Promise<never>((_, reject) => { timer = setTimeout(() => { recordReliabilityEvent('timeout'); reject(new Error('A conexão demorou demais. Seus registros confirmados estão preservados. Tente novamente.')); controller.abort(); }, timeoutMs); }),
    ]);
  } finally { clearTimeout(timer!); init.signal?.removeEventListener('abort', abort); }
}
