import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Vibration, View } from 'react-native';
import { Label } from '@/components/personal/ui';
import { useTheme } from '@/hooks/use-theme';
import { prepareRestSound } from '@/features/personal/rest-sound';
import { readWorkoutSession, writeWorkoutSession } from '@/features/personal/workout-session-storage';
import { formatRest, remainingRest } from '../../../shared/rest-timer';
import type { ExecutionRest } from '../../../shared/workout-execution';
import { nativeRestAlarm, syncRestAlarm } from '@/features/personal/rest-alarm';
import { onAppRecovery } from '@/features/personal/app-recovery';

export function useRestTimer(key: string, workoutId: string, revision: number, date: string) {
  const [timer, setTimer] = useState<ExecutionRest | null>(null), current = useRef<ExecutionRest | null>(null);
  const [remaining, setRemaining] = useState(0), [readyKey, setReadyKey] = useState('');
  const ready = readyKey === key;
  const [announcement, setAnnouncement] = useState('');
  const sound = useRef<ReturnType<typeof prepareRestSound> | null>(null);
  const update = useCallback((value: ExecutionRest | null) => {
    current.current = value; setTimer(value);
    void writeWorkoutSession(key, value ? JSON.stringify(value) : null).catch(() => {});
  }, [key]);
  function cancel() { update(null); void syncRestAlarm(null).catch(() => {}); setAnnouncement(''); sound.current?.close(); sound.current = null; }
  function prepare() { sound.current?.close(); sound.current = prepareRestSound(); }
  function start(value: ExecutionRest) { setAnnouncement(''); update(value); void syncRestAlarm({key:`${key}:${value.startedAt}`,deadline:value.deadline}).catch(() => {}); setRemaining(remainingRest(value.deadline, Date.now())); }
  useEffect(() => {
    let alive = true;
    current.current = null;
    void readWorkoutSession(key).then(raw => {
      if (!alive) return;
      try {
        const value: ExecutionRest | null = raw ? JSON.parse(raw) : null;
        if (value && value.date === date && Number.isFinite(value.deadline) && value.deadline > Date.now() && value.startedAt < value.deadline && typeof value.itemId === 'string') {
          current.current = value; setTimer(value); setRemaining(remainingRest(value.deadline, Date.now()));
        } else { current.current = null; setTimer(null); if (value?.date === date && value.workoutId === workoutId && value.deadline <= Date.now()) setAnnouncement('Descanso concluído. Próxima série liberada.'); }
      } catch { current.current = null; setTimer(null); }
    }).catch(() => { if (alive) setTimer(null); }).finally(() => { if (alive) setReadyKey(key); });
    return () => { alive = false; sound.current?.close(); };
  }, [key, date, workoutId]);
  useEffect(() => {
    if (!timer) return;
    function tick() {
      if (current.current !== timer) return;
      const left = remainingRest(timer!.deadline, Date.now()); setRemaining(left);
      if (!left) { if (!nativeRestAlarm()) { sound.current?.play(); Vibration.vibrate([0, 300, 150, 300]); } setAnnouncement('Descanso concluído. Próxima série liberada.'); update(null); }
    }
    tick(); const interval = setInterval(tick, 250);
    const subscription = AppState.addEventListener('change', state => { if (state === 'active') tick(); });
    const remove = onAppRecovery(tick);
    return () => { clearInterval(interval); subscription.remove(); remove(); };
  }, [timer, update]);
  return { timer, remaining, ready, announcement, active: () => !!current.current && current.current.deadline > Date.now(), start, cancel, prepare,
    inline: (itemId: string) => ready && timer?.workoutId === workoutId && timer.revision === revision && timer.itemId === itemId && remaining > 0
      ? <InlineRest remaining={remaining} duration={(timer.deadline - timer.startedAt) / 1000} /> : null };
}
function InlineRest({ remaining, duration }: { remaining: number; duration: number }) {
  const t = useTheme();
  return <View style={{ gap: 8, paddingTop: 10 }}>
    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Label>Descanso</Label><View accessibilityRole="timer" accessibilityLabel={`Descanso: ${formatRest(remaining)}`}><Label bold>{formatRest(remaining)}</Label></View></View>
    <View accessibilityRole="progressbar" accessibilityLabel="Tempo de descanso restante" accessibilityValue={{ min: 0, max: Math.ceil(duration), now: remaining }} style={{ height: 4, borderRadius: 2, backgroundColor: t.border, overflow: 'hidden' }}>
      <View style={{ height: 4, width: `${Math.min(100, remaining / duration * 100)}%`, backgroundColor: t.accent }} />
    </View>
  </View>;
}
