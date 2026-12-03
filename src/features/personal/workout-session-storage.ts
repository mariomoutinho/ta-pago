import { isCapacitorAndroid, readNativeSnapshot, writeNativeSnapshot } from '../native/capacitor';
export async function readWorkoutSession(key: string): Promise<string | null> {
  if (isCapacitorAndroid()) return readNativeSnapshot(key);
  try { return localStorage.getItem(key); } catch { return null; }
}
export async function writeWorkoutSession(key: string, value: string | null) {
  if (isCapacitorAndroid()) return writeNativeSnapshot(key, value);
  try { if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, value); } catch { /* O progresso continua salvo no servidor. */ }
}
