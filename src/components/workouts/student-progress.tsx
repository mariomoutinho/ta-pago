import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Vibration, View } from 'react-native';
import { router } from 'expo-router';
import { Button, Label, Notice } from '@/components/personal/ui';
import { api, message } from '@/features/personal/api';
import { prepareRestSound } from '@/features/personal/rest-sound';
import { useTheme } from '@/hooks/use-theme';
import type { Prescription, WorkoutData, PendingSet } from '../../../shared/workouts';
import { prescribedSets, exerciseFinished } from '../../../shared/workout-progress';
import { executionTotals } from '../../../shared/workout-execution';
import { pendingMilliseconds, type ExecutionProgress, type ExecutionCommand } from '../../../shared/student-execution';
import { CompletionDialog } from './completion-dialog';
import { SetCounter } from './set-counter';
import { RestControls } from './rest-controls';

type ExecutionState = { progress: Record<string, ExecutionProgress | null>; completed: boolean; serverNow: number; active: { workoutId: string; planId: string; itemId: string; pending: PendingSet } | null };
type Student = { revision: number; editable: boolean; reload: () => Promise<void> };
export function useStudentProgress(workout: WorkoutData, student: Student | undefined, loadsBusy = false) {
  const t = useTheme();
  const [state, setState] = useState<ExecutionState>({ progress: {}, completed: false, serverNow: 0, active: null });
  const latest = useRef(state), lock = useRef(false), mounted = useRef(true), clockOffset = useRef(0), lastClick = useRef(0), lastItem = useRef('');
  const generation = useRef(0), refreshRequest = useRef(0);
  const [ready, setReady] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState(''), [notice, setNotice] = useState('');
  const [left, setLeft] = useState(0), [celebrate, setCelebrate] = useState(false), [recording, setRecording] = useState(false), [completionError, setCompletionError] = useState('');
  const sound = useRef<ReturnType<typeof prepareRestSound> | null>(null), recordLock = useRef(false);
  const accept = useCallback((value: ExecutionState) => {
    latest.current = value; clockOffset.current = value.serverNow - Date.now();
    if (mounted.current) { setState(value); setReady(true); setLeft(value.active ? pendingMilliseconds(value.active.pending, value.serverNow) : 0); }
  }, []);
  const refresh = useCallback(async () => {
    if (!student || lock.current) return;
    const request = ++refreshRequest.current, mutation = generation.current;
    try {
      const value = await api<ExecutionState>(`/me/workouts/${workout.id}/execution`);
      if (mounted.current && !lock.current && mutation === generation.current && request === refreshRequest.current) { accept(value); setError(''); }
    } catch (e) { if (mounted.current && mutation === generation.current && request === refreshRequest.current) setError(message(e)); }
  }, [student, workout.id, accept]);
  useEffect(() => {
    mounted.current = true; const initialRequest = setTimeout(() => void refresh(), 0);
    const subscription = AppState.addEventListener('change', value => { if (value === 'active') void refresh(); });
    const focus = () => void refresh();
    if (typeof window !== 'undefined') window.addEventListener('focus', focus);
    return () => { mounted.current = false; clearTimeout(initialRequest); subscription.remove(); sound.current?.close(); if (typeof window !== 'undefined') window.removeEventListener('focus', focus); };
  }, [refresh]);
  const command = useCallback(async (item: Prescription, action: ExecutionCommand['action'], automatic = false) => {
    if (!student?.editable || !item.id || lock.current || latest.current.completed) return;
    const previous = latest.current.progress[item.id], pending = previous?.pending;
    lock.current = true; generation.current++; setBusy(true); setError('');
    const operationId = action === 'finish' && pending ? `finish:${pending.id}` : `${action}:${Date.now()}:${Math.random().toString(36).slice(2)}`;
    try {
      const result = await api<{ progress: ExecutionProgress; serverNow: number }>(`/me/workout-exercises/${item.id}/execution`, 'POST', { revision: student.revision, version: previous?.version ?? 0, operationId, action, ...(pending ? { pendingId: pending.id } : {}) });
      const active = result.progress.pending ? { workoutId: workout.id!, planId: latest.current.active?.planId ?? '', itemId: item.id, pending: result.progress.pending } : null;
      accept({ ...latest.current, progress: { ...latest.current.progress, [item.id]: result.progress }, active, serverNow: result.serverNow });
      if (action === 'finish' || action === 'cancel' || action === 'undo') lastClick.current = 0;
      if (action === 'finish') { setNotice('Descanso concluído. Próxima série liberada.'); if (automatic) { sound.current?.play(); Vibration.vibrate([0, 300, 150, 300]); } }
      else if (action === 'cancel' || action === 'undo') setNotice('Marcação desfeita.');
      else if (action === 'start' && !result.progress.pending) setNotice(exerciseFinished(prescribedSets(item), result.progress.completedSets) ? 'Exercício concluído.' : 'Série confirmada. Próxima série liberada.');
      else setNotice('');
    } catch (e) { setError(message(e)); }
    finally { lock.current = false; if (mounted.current) setBusy(false); }
  }, [student, workout.id, accept]);
  useEffect(() => {
    const active = state.active;
    if (!active || active.workoutId !== workout.id) return;
    const item = workout.exercises.find(value => value.id === active.itemId);
    if (!item) return;
    let attempted = false;
    const tick = () => {
      const remaining = pendingMilliseconds(active.pending, Date.now() + clockOffset.current); setLeft(remaining);
      if (!remaining && active.pending.pausedMs === null && !attempted && !lock.current) { attempted = true; void command(item, 'finish', true); }
    };
    tick(); const timer = setInterval(tick, 200);
    return () => clearInterval(timer);
  }, [state.active, workout.id, workout.exercises, command]);
  const counts = (item: Prescription) => state.progress[item.id ?? '']?.completedSets ?? prescribedSets(item).map(() => 0);
  const finished = (item: Prescription) => exerciseFinished(prescribedSets(item), counts(item));
  const totals = executionTotals(workout.exercises, counts);
  const all = workout.exercises.length > 0 && workout.exercises.every(finished);
  const record = useCallback(async () => {
    if (recordLock.current || latest.current.completed) return;
    recordLock.current = true; setCelebrate(true); setRecording(true); setCompletionError('');
    try { await api(`/me/workouts/${workout.id}/completion`, 'POST', {}); accept({ ...latest.current, completed: true }); await student?.reload(); }
    catch (e) { setCompletionError(message(e)); } finally { setRecording(false); }
  }, [accept, student, workout.id]);
  useEffect(() => { if (student?.editable && ready && all && !state.completed && !state.active) { const completion = setTimeout(() => void record(), 0); return () => clearTimeout(completion); } }, [all, ready, state.completed, state.active, student?.editable, record]);
  const pendingId = state.active && state.active.workoutId === workout.id ? state.active.itemId : undefined;
  const contextual = state.active ? state.active.pending.pausedMs !== null ? 'Descanso pausado.' : 'Descanso em andamento.' : notice || (state.completed ? 'Treino concluído.' : 'Registre a série após realizar o exercício.');
  return { counts, busy, finished, pendingId,
    completion: (item: Prescription) => <SetCounter name={item.exercise?.name ?? 'Exercício'} remaining={prescribedSets(item).reduce((n, total, i) => n + total - counts(item)[i], 0)} disabled={!ready || loadsBusy || busy || !student?.editable || state.completed || !!state.active} register={() => {
      if (loadsBusy || busy || state.active || lastItem.current === item.id && Date.now() - lastClick.current < 450) return;
      lastClick.current = Date.now(); lastItem.current = item.id ?? ''; sound.current?.close(); sound.current = prepareRestSound(); void command(item, 'start');
    }} />,
    inline: (item: Prescription) => item.id === pendingId && state.active ? <RestControls pending={state.active.pending} remainingMs={left} busy={busy} act={action => void command(item, action)} /> : null,
    undo: (item: Prescription) => <Button label={`Desfazer última série de ${item.exercise?.name}`} disabled={!ready || busy || !!state.active || state.completed || !student?.editable || !counts(item).some(Boolean)} variant="secondary" onPress={() => void command(item, 'undo')}>Desfazer última série</Button>,
    notice: student && <View style={{ gap: 7 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Label size={12}>Progresso</Label><Label size={13} bold>{totals.percent}%</Label></View>
      <View accessibilityRole="progressbar" accessibilityLabel="Progresso do treino" accessibilityValue={{ min: 0, max: totals.total, now: totals.done }} style={{ height: 4, borderRadius: 2, backgroundColor: t.border, overflow: 'hidden' }}><View style={{ height: 4, width: `${totals.percent}%`, backgroundColor: t.accent }} /></View>
      <Label size={11} muted>{totals.done} de {totals.total} séries realizadas</Label>
      <View accessibilityLiveRegion="polite"><Label size={11}>{contextual}</Label></View>
      {state.active && state.active.workoutId !== workout.id && <Button variant="secondary" onPress={() => router.push({ pathname: '/treinos', params: { rotina: state.active!.planId, treino: state.active!.workoutId } })}>Voltar ao descanso em andamento</Button>}
      <Notice error>{error}</Notice>{error && <Button variant="secondary" onPress={() => void refresh()}>Atualizar treino</Button>}
    </View>,
    dialog: celebrate && student && <CompletionDialog workout={workout} totalSets={totals.done} close={() => setCelebrate(false)} reload={student.reload} recording={recording} error={completionError} retry={() => { recordLock.current = false; void record(); }} /> };
}
