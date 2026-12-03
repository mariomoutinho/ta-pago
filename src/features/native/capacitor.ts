// Adaptador de ausência: builds Expo nativos não importam plugins de WebView.
export const isCapacitorAndroid = () => false;
export const isCapacitor = () => false;
export async function nativeRequest(_action: string, _data: Record<string, unknown> = {}): Promise<any> { throw new Error('Recurso nativo indisponível.'); }
export async function nativeFetch(_url: string, _init?: RequestInit): Promise<Response> { throw new Error('Transporte nativo indisponível.'); }
export async function readNativeSnapshot(_key: string): Promise<string | null> { return null; }
export async function writeNativeSnapshot(_key: string, _value: string | null): Promise<void> {}
export async function nativePhoto(_camera: boolean): Promise<string | null> { return null; }
export function nativeRecovery(_callback: () => void): () => void { return () => {}; }
export async function lockNativePortrait(): Promise<void> {}
export async function readNativeSetting(_key: string): Promise<string | null> { return null; }
export async function writeNativeSetting(_key: string, _value: string): Promise<void> {}
export const nativeMediaUrl = (value: string) => value;
