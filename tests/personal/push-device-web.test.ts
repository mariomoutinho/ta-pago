import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { enablePush } from '../../src/features/personal/push-device.web';
import { api } from '../../src/features/personal/api';

vi.mock('../../src/features/personal/api', () => ({ api: vi.fn() }));
vi.mock('../../src/features/personal/android-push.web', () => ({ isAndroidApp: () => false }));

const subscribe = vi.fn();
const unsubscribe = vi.fn();
beforeEach(() => {
  vi.clearAllMocks();
  subscribe.mockReset();
  vi.stubGlobal('window', { isSecureContext: true, PushManager: {}, Notification: {} });
  vi.stubGlobal('Notification', { permission: 'granted', requestPermission: vi.fn().mockResolvedValue('granted') });
  vi.stubGlobal('navigator', { brave: {}, serviceWorker: {
    register: vi.fn().mockResolvedValue({ pushManager: { getSubscription: vi.fn().mockResolvedValue(null), subscribe } }),
    ready: Promise.resolve({}),
  } });
  vi.mocked(api).mockResolvedValue({ publicKey: 'AQID' });
});
afterEach(() => vi.unstubAllGlobals());

test('falha do serviço no Brave orienta recuperação e permite tentar novamente', async () => {
  subscribe.mockRejectedValueOnce(new DOMException('Registration failed - push service error', 'AbortError'));
  await expect(enablePush()).rejects.toThrow('Usar serviços do Google para mensagens push');
  expect(api).not.toHaveBeenCalledWith('/notifications/subscribe', expect.anything(), expect.anything());
  subscribe.mockResolvedValueOnce({ endpoint: 'https://fcm.googleapis.com/synthetic', unsubscribe });
  await expect(enablePush()).resolves.toMatchObject({ enabled: true });
  expect(api).toHaveBeenCalledWith('/notifications/subscribe', 'POST', { endpoint: 'https://fcm.googleapis.com/synthetic' });
});

test('permissão bloqueada não é confundida com falha de conexão do Brave', async () => {
  subscribe.mockRejectedValueOnce(new DOMException('Permission denied', 'NotAllowedError'));
  await expect(enablePush()).rejects.toThrow('Permita as notificações nas configurações do navegador');
});

test('outros navegadores recebem orientação sem erro técnico bruto', async () => {
  Reflect.deleteProperty(navigator, 'brave');
  subscribe.mockRejectedValueOnce(new DOMException('Registration failed - push service error', 'AbortError'));
  await expect(enablePush()).rejects.toThrow('Confira sua conexão');
});

test('falha da API após inscrição desfaz o registro e preserva a mensagem do servidor', async () => {
  subscribe.mockResolvedValueOnce({ endpoint: 'https://fcm.googleapis.com/synthetic', unsubscribe });
  vi.mocked(api).mockResolvedValueOnce({ publicKey: 'AQID' }).mockRejectedValueOnce(new Error('Sessão expirada.'));
  await expect(enablePush()).rejects.toThrow('Sessão expirada.');
  expect(unsubscribe).toHaveBeenCalledOnce();
});
