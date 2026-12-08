import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Button, Label } from '@/components/personal/ui';
import { readWorkoutSession, writeWorkoutSession } from '@/features/personal/workout-session-storage';
import { onAppRecovery } from '@/features/personal/app-recovery';

type Clock = { deadline: number | null; remaining: number };
/** Cronômetro de consulta: nunca registra série nem agenda alarme de descanso. */
export function ExecutionDuration({ seconds, storageKey, running }: { seconds: number; storageKey: string; running: boolean }) {
  const [clock, setClock] = useState<Clock>({ deadline: null, remaining: seconds * 1000 }), [now, setNow] = useState(() => Date.now());
  useEffect(() => { let live = true; void readWorkoutSession(storageKey).then(raw => { if (!live || !raw) return; try { const saved = JSON.parse(raw); if ((saved.deadline === null || Number.isFinite(saved.deadline)) && Number.isFinite(saved.remaining)) setClock(saved); } catch {} }).catch(() => {}); return () => { live = false; }; }, [storageKey, seconds]);
  const left = clock.deadline === null ? clock.remaining : Math.max(0, clock.deadline - now);
  function update(next: Clock) { setClock(next); void writeWorkoutSession(storageKey, JSON.stringify(next)).catch(() => {}); }
  useEffect(() => { if (!running && clock.deadline !== null) { const next = { deadline: null, remaining: Math.max(0, clock.deadline - Date.now()) }; void writeWorkoutSession(storageKey, JSON.stringify(next)); const timer = setTimeout(() => setClock(next), 0); return () => clearTimeout(timer); } }, [running, clock.deadline, storageKey]);
  useEffect(() => { const tick = () => setNow(Date.now()); const remove = onAppRecovery(tick); const timer = setInterval(tick, 250); return () => { clearInterval(timer); remove(); }; }, []);
  return <View style={{ gap: 4 }}><View accessibilityLiveRegion="polite"><Label size={12} bold>{left ? `Tempo de execução: ${Math.ceil(left / 1000)} s` : 'Tempo concluído. Registre a série quando terminar.'}</Label></View><View style={{ flexDirection: 'row', gap: 8 }}><View style={{ flex: 1 }}><Button disabled={!running || !left} variant="secondary" onPress={() => { setNow(Date.now()); update(clock.deadline === null ? { deadline: Date.now() + left, remaining: left } : { deadline: null, remaining: left }); }}>{clock.deadline === null ? 'Iniciar tempo' : 'Pausar tempo'}</Button></View><View style={{ flex: 1 }}><Button variant="secondary" onPress={() => update({ deadline: null, remaining: seconds * 1000 })}>Reiniciar tempo</Button></View></View></View>;
}
