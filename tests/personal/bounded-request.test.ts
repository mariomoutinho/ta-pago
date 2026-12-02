import { afterEach, describe, expect, it, vi } from 'vitest';
import { boundedJson } from '../../shared/bounded-request';
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });
describe('requisições recuperáveis após suspensão', () => {
  it('limita uma conexão que nunca responde e cancela o transporte', async () => {
    vi.useFakeTimers(); let signal: AbortSignal | undefined;
    vi.stubGlobal('fetch', vi.fn((_url, init) => { signal = init.signal; return new Promise(() => {}); }));
    const pending = boundedJson('/test', {}, 20000), failure = expect(pending).rejects.toThrow('demorou demais');
    await vi.advanceTimersByTimeAsync(20001); await failure; expect(signal?.aborted).toBe(true);
  });
  it('limita também o JSON pendente, sem loading infinito depois dos headers', async () => {
    vi.useFakeTimers(); vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: () => new Promise(() => {}) })));
    const pending = boundedJson('/test', {}, 100), failure = expect(pending).rejects.toThrow('preservados');
    await vi.advanceTimersByTimeAsync(101); await failure;
  });
  it('propaga cancelamento de uma consulta obsoleta e libera o timeout', async () => {
    vi.useFakeTimers(); const controller = new AbortController();
    vi.stubGlobal('fetch', vi.fn((_url, init) => new Promise((_resolve, reject) => init.signal.addEventListener('abort', () => reject(new Error('cancelada'))))));
    const pending = boundedJson('/test', { signal: controller.signal }), failure = expect(pending).rejects.toThrow('cancelada');
    controller.abort(); await failure; expect(vi.getTimerCount()).toBe(0);
  });
  it('mantém a resposta válida e permite uma nova tentativa depois da falha', async () => {
    const response = { ok: true, json: async () => ({ progress: [1, 2] }) };
    vi.stubGlobal('fetch', vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(response));
    await expect(boundedJson('/test', {})).rejects.toThrow('offline');
    expect((await boundedJson('/test', {})).body).toEqual({ progress: [1, 2] });
  });
});
