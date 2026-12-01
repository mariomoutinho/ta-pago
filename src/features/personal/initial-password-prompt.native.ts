import * as SecureStore from 'expo-secure-store';
const key = (id: string) => `tapago.initial-password.seen.${id}`;
export async function initialPasswordSeen(id: string): Promise<boolean> {
  try { return await SecureStore.getItemAsync(key(id)) === '1'; } catch { return false; }
}
export async function rememberInitialPasswordPrompt(id: string): Promise<void> {
  try { await SecureStore.setItemAsync(key(id), '1'); } catch {}
}
