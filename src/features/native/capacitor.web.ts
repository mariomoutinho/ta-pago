import { Capacitor, registerPlugin } from '@capacitor/core';
import type { NativePlatformPlugin } from './contracts';

const platform = registerPlugin<NativePlatformPlugin>('TaPagoPlatform');
export const isCapacitor = () => Capacitor.isNativePlatform();
export const isCapacitorAndroid = () => isCapacitor() && Capacitor.getPlatform() === 'android';
export function nativeMediaUrl(value: string) {
  if (!isCapacitorAndroid()) return value;
  try {
    const url = new URL(value);
    if (url.origin === 'https://tapago.coletivopindorama.com.br' && !url.username && !url.password && url.pathname.startsWith('/api/')) return window.location.origin + url.pathname + url.search;
  } catch { /* Endereços relativos já usam a origem local. */ }
  return value;
}
export function nativeRequest(action: string, data: Record<string, unknown> = {}) {
  const request = platform.request({ ...data, action });
  // Mantém o limite da ponte antiga; seletores aguardam a decisão da pessoa.
  const timeout = /^(alarm|push)/.test(action) ? 30000 : action === 'uploadVideo' ? 190000 : action === 'playExerciseVideo' ? 100000 : action === 'exerciseVideoThumbnail' ? 45000 : 0;
  if (!timeout) return request;
  let timer: ReturnType<typeof setTimeout>;
  return Promise.race([
    request,
    new Promise<Record<string, any>>((_, reject) => { timer = setTimeout(() => reject(new Error('O Android não respondeu. Reabra o aplicativo e tente novamente.')), timeout); }),
  ]).finally(() => clearTimeout(timer!));
}
export async function nativeFetch(url: string, init: RequestInit = {}): Promise<Response> {
  const target = new URL(url);
  // O plugin aceita apenas caminhos de API, nunca uma URL escolhida pelo documento.
  if (target.origin !== window.location.origin || !target.pathname.startsWith('/api/')) throw new Error('Destino nativo não autorizado.');
  const result = await platform.http({ path: target.pathname + target.search, method: init.method ?? 'GET', body: typeof init.body === 'string' ? init.body : undefined });
  return new Response(result.status === 204 ? null : JSON.stringify(result.body), { status: result.status, headers: { 'Content-Type': 'application/json' } });
}
export async function readNativeSnapshot(key: string) { return (await platform.readSnapshot({ key })).value; }
export async function writeNativeSnapshot(key: string, value: string | null) { await platform.writeSnapshot({ key, value }); }
export async function nativePhoto(camera: boolean): Promise<string | null> {
  const { Camera, CameraResultType, CameraSource } = await import('@capacitor/camera');
  try {
    const value = await Camera.getPhoto({ source: camera ? CameraSource.Camera : CameraSource.Photos, resultType: CameraResultType.DataUrl, quality: 85, width: 1280, height: 1280, correctOrientation: true });
    return value.dataUrl ?? null;
  } catch (error) {
    if (/cancel/i.test(error instanceof Error ? error.message : String(error))) return null;
    throw error;
  }
}
export function nativeRecovery(callback: () => void) {
  let disposed = false;
  const subscriptions = import('@capacitor/app').then(async ({ App }) => {
    const listeners = await Promise.all([
      App.addListener('appStateChange', state => { if (!disposed && state.isActive) callback(); }),
      App.addListener('appUrlOpen', () => { if (!disposed) callback(); }),
    ]);
    if (disposed) await Promise.all(listeners.map(listener => listener.remove()));
    return listeners;
  });
  void subscriptions.catch(() => {});
  return () => { disposed = true; void subscriptions.then(listeners => Promise.all(listeners.map(listener => listener.remove()))).catch(() => {}); };
}
export async function lockNativePortrait() {
  const { ScreenOrientation } = await import('@capacitor/screen-orientation');
  await ScreenOrientation.lock({ orientation: 'portrait' });
}
export async function readNativeSetting(key: string) {
  if (isCapacitorAndroid()) await platform.migrationReady();
  const { Preferences } = await import('@capacitor/preferences');
  return (await Preferences.get({ key })).value;
}
export async function writeNativeSetting(key: string, value: string) {
  const { Preferences } = await import('@capacitor/preferences');
  await Preferences.set({ key, value });
}
