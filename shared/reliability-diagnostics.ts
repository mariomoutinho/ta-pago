type Event = 'suspend' | 'resume' | 'timeout' | 'sync-failed' | 'rest-start' | 'rest-pause' | 'rest-resume' | 'rest-finish' | 'rest-cancel' | 'session-recovered';
const events: { event: Event; at: number }[] = [];
/** Buffer em memória, sem contas, tokens, fotografias ou conteúdo de requisições. */
export function recordReliabilityEvent(event: Event) {
  const at = Date.now(), previous = events.at(-1);
  if (previous?.event === event && at - previous.at < 250) return;
  events.push({ event, at }); if (events.length > 64) events.shift();
}
export const reliabilityDiagnostics = () => events.map(value => ({ ...value }));
