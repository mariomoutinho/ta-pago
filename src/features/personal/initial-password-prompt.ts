const key = (id: string) => `tapago.initial-password.seen.${id}`;
export async function initialPasswordSeen(id: string): Promise<boolean> {
  try { return localStorage.getItem(key(id)) === '1'; } catch { return false; }
}
export async function rememberInitialPasswordPrompt(id: string): Promise<void> {
  try { localStorage.setItem(key(id), '1'); } catch {}
}
