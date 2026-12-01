import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Pressable, Text, Vibration, View } from 'react-native';
import Play from 'lucide-react-native/icons/play';
import { Fonts } from '@/constants/theme';
import { router } from 'expo-router';
import { Button, Dialog, Label, Notice } from '@/components/personal/ui';
import { api, message } from '@/features/personal/api';
import { prepareRestSound } from '@/features/personal/rest-sound';
import { useTheme } from '@/hooks/use-theme';
import type { Prescription, WorkoutData, PendingSet } from '../../../shared/workouts';
import { prescribedSets, exerciseFinished } from '../../../shared/workout-progress';
import { executionTotals } from '../../../shared/workout-execution';
import { pendingMilliseconds, type ExecutionProgress, type ExecutionCommand } from '../../../shared/student-execution';
import type { TrainingSession } from '../../../shared/training-session';
import { SessionFinalization } from '../student/session-finalization';
import { offerSessionSharing } from '@/features/personal/social-share-prompt';
import { SetCounter } from './set-counter';
import { RestControls } from './rest-controls';
type ExecutionState = { session?: TrainingSession | null; activeSession?: TrainingSession | null; progress: Record<string, ExecutionProgress | null>; serverNow: number; active: { workoutId: string; planId: string; itemId: string; pending: PendingSet } | null };
type Student = { revision: number; editable: boolean; reload: () => Promise<void> };
export function useStudentProgress(workout: WorkoutData, student: Student | undefined, loadsBusy = false) {
  const t = useTheme();
  const [state,setState] = useState<ExecutionState>({ progress: {}, serverNow: 0, active: null });
  const latest = useRef(state), lock = useRef(false), mounted = useRef(true), offset = useRef(0), lastClick = useRef(0), lastItem = useRef('');
  const generation = useRef(0), request = useRef(0), sound = useRef<ReturnType<typeof prepareRestSound> | null>(null);
  const finalizedView = useRef(false);
  const repetitionDrafts = useRef<Record<string, string[]>>({});
  const [ready,setReady] = useState(false), [busy,setBusy] = useState(false), [error,setError] = useState(''), [notice,setNotice] = useState(''), [ending,setEnding] = useState(false), [left,setLeft] = useState(0);
  const [startRequest] = useState(() => `start:${Date.now()}:${Math.random().toString(36).slice(2)}`);
  const [review,setReview] = useState(false);
  const accept = useCallback((value: ExecutionState) => { latest.current = value; offset.current = value.serverNow - Date.now(); if (mounted.current) { setState(value); setReady(true); setLeft(value.active ? pendingMilliseconds(value.active.pending,value.serverNow) : 0); } },[]);
  const refresh = useCallback(async () => {
    if (!student || lock.current || finalizedView.current) return; const id = ++request.current, mutation = generation.current;
    try { const value = await api<ExecutionState>(`/me/workouts/${workout.id}/execution`); if (mounted.current && !lock.current && mutation === generation.current && id === request.current) { accept(value); setError(''); } }
    catch(e) { if (mounted.current && mutation === generation.current && id === request.current) setError(message(e)); }
  },[student,workout.id,accept]);
  useEffect(() => {
    mounted.current = true; const timer = setTimeout(() => void refresh(),0);
    const sub = AppState.addEventListener('change',value => { if (value === 'active') void refresh(); });
    const focus = () => void refresh(); if (typeof window !== 'undefined') window.addEventListener('focus',focus);
    return () => { mounted.current = false; clearTimeout(timer); sub.remove(); sound.current?.close(); if (typeof window !== 'undefined') window.removeEventListener('focus',focus); };
  },[refresh]);
  const command = useCallback(async (item: Prescription,action: ExecutionCommand['action'],automatic = false) => {
    if (!student?.editable || !item.id || lock.current || !(latest.current.session?.status === 'IN_PROGRESS' || latest.current.session?.status === 'AWAITING_FINALIZATION' && action === 'undo')) return;
    const previous = latest.current.progress[item.id], pending = previous?.pending;
    const row = prescribedSets(item).findIndex((n,i) => (previous?.completedSets[i] ?? 0) < n), raw = repetitionDrafts.current[item.id]?.[row]?.trim() ?? '';
    if (action === 'start' && raw && (!/^\d+$/.test(raw) || Number(raw) > 10000)) { setError('Informe repetições inteiras entre 0 e 10000.'); return; }
    lock.current = true; generation.current++; setBusy(true); setError('');
    const operationId = action === 'finish' && pending ? `finish:${pending.id}` : `${action}:${Date.now()}:${Math.random().toString(36).slice(2)}`;
    try {
      const result = await api<{ progress: ExecutionProgress; serverNow: number; sessionStatus: string }>(`/me/workout-exercises/${item.id}/execution`,'POST',{ sessionId: latest.current.session!.id, repetitions: raw ? Number(raw) : null, revision: student.revision, version: previous?.version ?? 0, operationId, action, ...(pending ? { pendingId: pending.id } : {}) });
      const active = result.progress.pending ? { workoutId: workout.id!, planId: latest.current.session!.planId!, itemId: item.id, pending: result.progress.pending } : null;
      accept({ ...latest.current, session: { ...latest.current.session!, status: result.sessionStatus }, progress: { ...latest.current.progress,[item.id]: result.progress }, active, serverNow: result.serverNow });
      if (['finish','cancel','undo'].includes(action)) lastClick.current = 0;
      setNotice(action === 'finish' ? 'Descanso concluído. Próxima série liberada.' : action === 'cancel' || action === 'undo' ? 'Marcação desfeita.' : '');
      if (action === 'finish' && automatic) { sound.current?.play(); Vibration.vibrate([0,300,150,300]); }
    } catch(e) { setError(message(e)); } finally { lock.current = false; if (mounted.current) setBusy(false); }
  },[student,workout.id,accept]);
  useEffect(() => {
    const active = state.active; if (!active || state.session?.status !== 'IN_PROGRESS') return;
    const item = workout.exercises.find(p => p.id === active.itemId); if (!item) return; let attempted = false;
    const tick = () => { const remaining = pendingMilliseconds(active.pending,Date.now()+offset.current); setLeft(remaining); if (!remaining && active.pending.pausedMs === null && !attempted && !lock.current) { attempted = true; void command(item,'finish',true); } };
    tick(); const timer = setInterval(tick,200); return () => clearInterval(timer);
  },[state.active,state.session?.status,workout.exercises,command]);
  async function sessionAction(action: 'start' | 'pause' | 'resume' | 'abandon') {
    if (lock.current) return; lock.current = true; generation.current++; setBusy(true); setError(''); let failure = '';
    try { await api(action === 'start' ? `/me/workouts/${workout.id}/start` : `/me/training-sessions/${state.session!.id}/${action}`,'POST',action === 'start' ? { requestId: startRequest } : {}); setEnding(false); setNotice(''); }
    catch(e) { failure = message(e); }
    finally { lock.current = false; setBusy(false); await refresh(); if (failure) setError(failure); }
  }
  const counts = (item: Prescription) => state.progress[item.id ?? '']?.completedSets ?? prescribedSets(item).map(() => 0);
  const finished = (item: Prescription) => exerciseFinished(prescribedSets(item),counts(item));
  const totals = executionTotals(workout.exercises,counts), all = workout.exercises.length > 0 && workout.exercises.every(finished);
  const canMark = ready && !loadsBusy && !busy && student?.editable && state.session?.status === 'IN_PROGRESS';
  const contextual = state.session?.status === 'PAUSED' ? 'Treino pausado. Seu progresso está salvo.' : state.active ? state.active.pending.pausedMs !== null ? 'Descanso pausado.' : 'Descanso em andamento.' : !state.session ? 'Pressione Iniciar treino para começar.' : all ? 'Todas as séries realizadas.' : notice || 'Registre a série após realizar o exercício.';
  return { counts,busy,finished,hideExercises: all && !review,pendingId: state.active?.itemId, repetitions: (id: string, row: number, value: string) => { (repetitionDrafts.current[id] ??= [])[row] = value; },
    completion: (item: Prescription) => <SetCounter name={item.exercise?.name ?? 'Exercício'} remaining={prescribedSets(item).reduce((n,total,i) => n+total-counts(item)[i],0)} disabled={!canMark || !!state.active} register={() => {
      if (!canMark || state.active || lastItem.current === item.id && Date.now()-lastClick.current < 450) return;
      lastClick.current = Date.now(); lastItem.current = item.id ?? ''; sound.current?.close(); sound.current = prepareRestSound(); void command(item,'start');
    }} />,
    inline: (item: Prescription) => item.id === state.active?.itemId && state.active ? <RestControls pending={state.active.pending} remainingMs={left} busy={busy || state.session?.status === 'PAUSED'} act={action => void command(item,action)} /> : null,
    undo: (item: Prescription) => <Button label={`Desfazer última série de ${item.exercise?.name}`} disabled={!ready || busy || !student?.editable || !['IN_PROGRESS','AWAITING_FINALIZATION'].includes(state.session?.status ?? '') || !!state.active || !counts(item).some(Boolean)} variant="secondary" onPress={() => void command(item,'undo')}>Desfazer última série</Button>,
    notice: student && <View style={{ gap: 9 }}>
      <View style={{ flexDirection: 'row',justifyContent: 'space-between' }}><Label size={12}>Progresso</Label><Label size={13} bold>{totals.percent}%</Label></View>
      <View accessibilityRole="progressbar" accessibilityLabel="Progresso do treino" accessibilityValue={{ min: 0,max: totals.total,now: totals.done }} style={{ height: 4,borderRadius: 2,backgroundColor: t.border,overflow: 'hidden' }}><View style={{ height: 4,width: `${totals.percent}%`,backgroundColor: t.primaryAction }} /></View>
      <Label size={11} muted>{totals.done} de {totals.total} séries realizadas</Label>{!all && <View accessibilityLiveRegion="polite"><Label size={11}>{contextual}</Label></View>}
      {!state.session && !state.activeSession && <Pressable accessibilityRole="button" accessibilityLabel="Iniciar treino" disabled={!ready || busy || !student.editable} onPress={() => void sessionAction('start')} style={({pressed})=>({minHeight:48,borderRadius:11,backgroundColor:t.primaryAction,opacity:!ready||busy||!student.editable?0.45:pressed?0.75:1,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:10})}><Play size={21} color="#FFFFFF" /><Text style={{color:'#FFFFFF',fontFamily:Fonts.sans,fontSize:14,fontWeight:'700'}}>Iniciar treino</Text></Pressable>}
      {state.session && !all && <><Label size={11} bold>{state.session.status === 'PAUSED' ? 'Treino pausado' : 'Treino em andamento'}</Label><View style={{ flexDirection: 'row',gap: 8 }}><View style={{ flex: 1 }}><Button disabled={busy} variant="secondary" onPress={() => void sessionAction(state.session?.status === 'PAUSED' ? 'resume' : 'pause')}>{state.session.status === 'PAUSED' ? 'Continuar treino' : 'Pausar treino'}</Button></View><View style={{ flex: 1 }}><Button disabled={busy} variant="danger" onPress={() => setEnding(true)}>Encerrar treino</Button></View></View></>}
      {!state.session && state.activeSession && <><Notice>Você tem um treino em andamento. Seu progresso está preservado.</Notice><Button variant="secondary" onPress={() => router.push({ pathname: '/treinos',params: { rotina: state.activeSession!.planId!,treino: state.activeSession!.workoutId! } })}>Continuar treino em andamento</Button></>}
      <Notice error>{error}</Notice>{error && <Button variant="secondary" onPress={() => void refresh()}>Atualizar treino</Button>}
      {state.session && <View style={all ? undefined : {display:'none'}}><SessionFinalization workout={workout} reload={student.reload} review={() => setReview(v=>!v)} sessionId={state.session.id} name={state.session.name} persisted={() => { finalizedView.current = true;setReview(false);accept({...latest.current,session:{...latest.current.session!,status:'COMPLETED'}}); }} finalized={async () => { offerSessionSharing(state.session!.id); router.replace('/'); }} /></View>}
      {ending && <Dialog title="Encerrar treino?" onClose={() => setEnding(false)}><View style={{ gap: 12 }}><Label>Uma sessão encerrada antecipadamente não contará como concluída nem avançará a sequência.</Label><Button disabled={busy} onPress={() => setEnding(false)}>Continuar treinando</Button><Button disabled={busy} variant="secondary" onPress={() => void sessionAction('pause')}>Salvar progresso e retomar depois</Button><Button disabled={busy} variant="danger" onPress={() => void sessionAction('abandon')}>Encerrar sessão antecipadamente</Button></View></Dialog>}
    </View>,dialog: null };
}
