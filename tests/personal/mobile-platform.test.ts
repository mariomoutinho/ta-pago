import { afterEach, describe, expect, it, vi } from 'vitest';
import { boundedJson, interruptPendingReads } from '../../shared/bounded-request';

afterEach(() => { interruptPendingReads(); vi.restoreAllMocks(); });
describe('recuperação da conexão mobile', () => {
  it('libera leitura presa no corpo ao retomar, mesmo se o transporte não abortar', async () => {
    const transport = vi.fn(async () => ({ status: 200, json: () => new Promise(() => {}) }) as Response);
    const result = boundedJson('https://localhost/api/auth/status', {}, 2000, transport);
    interruptPendingReads();
    await expect(result).rejects.toThrow('cancelada');
  });
  it('não cancela uma mutação ao retomar e mantém sua confirmação', async () => {
    let complete!: (value: Response) => void;
    const result = boundedJson('https://localhost/api/session', { method: 'POST' }, 2000, () => new Promise(resolve => { complete = resolve; }));
    interruptPendingReads(); complete(new Response('{"ok":true}'));
    expect((await result).body).toEqual({ ok: true });
  });
  it('limita transporte nativo que nunca responde', async () => {
    await expect(boundedJson('https://localhost/api/test', {}, 10, () => new Promise(() => {}))).rejects.toThrow('demorou');
  });
  it('respeita cancelamento do consumidor mesmo se o plugin ignorar o sinal', async () => {
    const controller = new AbortController();
    const result = boundedJson('https://localhost/api/test', { signal: controller.signal }, 2000, () => new Promise(() => {}));
    controller.abort(); await expect(result).rejects.toThrow('cancelada');
  });
});
