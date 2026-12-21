import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, Text, Vibration, View } from 'react-native';
import Play from 'lucide-react-native/icons/play';
import { Fonts } from '@/constants/theme';
import { router } from 'expo-router';
import { Button, Dialog, Label, Notice } from '@/components/personal/ui';
import { PageTopBar } from '@/components/personal/shell';
import { Focus } from '@/constants/focus';
import { api, ApiError, message } from '@/features/personal/api';
import { useSession } from '@/features/personal/auth';
import { onAppRecovery } from '@/features/personal/app-recovery';
import { readWorkoutSession, writeWorkoutSession } from '@/features/personal/workout-session-storage';
import { enableRestAlarm, nativeRestAlarm, syncRestAlarm } from '@/features/personal/rest-alarm';
import { prepareRestSound } from '@/features/personal/rest-sound';
import { useTheme } from '@/hooks/use-theme';
import type { Prescription, WorkoutData, PendingSet } from '../../../shared/workouts';
import { prescribedSets, exerciseFinished } from '../../../shared/workout-progress';
import { executionTotals } from '../../../shared/workout-execution';
import { methodExecution, combinedExecutionControl, combinationRound, combinationTitle, groupCompletionMode, bisetUndoRound, bisetUndoControl } from '../../../shared/training-methods';
import { workoutStage } from '../../../shared/workout-stages';
import { pendingMilliseconds, type ExecutionProgress, type ExecutionCommand } from '../../../shared/student-execution';
import type { TrainingSession } from '../../../shared/training-session';
import { SessionFinalization } from '../student/session-finalization';
import { offerSessionSharing } from '@/features/personal/social-share-prompt';
import { SetCounter } from './set-counter';
import { RestControls } from './rest-controls';
import { recordReliabilityEvent } from '../../../shared/reliability-diagnostics';
type ExecutionState = { session?: TrainingSession | null; activeSession?: TrainingSession | null; progress: Record<string, ExecutionProgress | null>; serverNow: number; active: { workoutId: string; planId: string; itemId: string; pending: PendingSet } | null };
type Student = { revision: number; editable: boolean; reload: () => Promise<void> };
export function useStudentProgress(workout: WorkoutData, student: Student | undefined, loadsBusy = false) {
 const t = useTheme();
 const { user } = useSession();
 const cacheKey = `tapago.execution.${user?.id}.${workout.id}`;
 const enabled = !!student, editable = !!student?.editable, revision = student?.revision;
 const [state,setState] = useState<ExecutionState>({ progress: {}, serverNow: 0, active: null });
 const latest = useRef(state), lock = useRef(false), mounted = useRef(true), offset = useRef(0), lastClick = useRef(0), lastItem = useRef('');
 const batchLock = useRef(false);
 const lastGroupUndo = useRef(0);
 const [batchBusy, setBatchBusy] = useState(false);
 const generation = useRef(0), request = useRef(0), sound = useRef<ReturnType<typeof prepareRestSound> | null>(null);
 const clock = useRef<{server:number;monotonic:number} | null>(null);
 const finalizedView = useRef(false);
 const choices=useRef<Record<string,{exerciseId:string;loads:Record<string,string[]>}>>({});
 const repetitionDrafts = useRef<Record<string, string[]>>({});
 const queued = useRef<{ itemId: string; payload: Record<string, unknown> } | null>(null);
 const [alarmNotice, setAlarmNotice] = useState('');
 const [pendingSync, setPendingSync] = useState(false);
 const [ready,setReady] = useState(false), [busy,setBusy] = useState(false), [error,setError] = useState(''), [notice,setNotice] = useState(''), [ending,setEnding] = useState(false), [left,setLeft] = useState(0);
 const startRequest = useRef<string | null>(null);
 const startRequestId = () => startRequest.current ??= `start:${Date.now()}:${Math.random().toString(36).slice(2)}`;
 const [review,setReview] = useState(false);
 const timerMode=useRef(true),[useTimer,setUseTimer]=useState(true),[choosingMode,setChoosingMode]=useState(false);
 const modeAnswer=useRef<((mode:boolean|null)=>void)|null>(null);
 useEffect(()=>()=>{modeAnswer.current?.(null);modeAnswer.current=null;},[]);
 const [bulkError, setBulkError] = useState('');
 const [navigation, setNavigation] = useState<{ itemId: string; token: number }>();
 const persist = useCallback(() => { void writeWorkoutSession(cacheKey, JSON.stringify({ state: latest.current, drafts: repetitionDrafts.current, choices:choices.current, useTimer:timerMode.current, queued: queued.current })).catch(() => {}); }, [cacheKey]);
 const accept = useCallback((value: ExecutionState) => { if (latest.current.session && latest.current.session.id !== value.session?.id) startRequest.current = null; latest.current = value; offset.current = value.serverNow - Date.now(); clock.current = {server:value.serverNow,monotonic:performance.now()}; persist(); if (mounted.current) { setState(value); setReady(true); setLeft(value.active ? pendingMilliseconds(value.active.pending,value.serverNow) : 0); } },[persist]);
 const refresh = useCallback(async () => {
  if (!enabled || lock.current || finalizedView.current) return; const id = ++request.current, mutation = generation.current, recoveringItem = queued.current?.itemId;
  if (queued.current) {
   lock.current = true;
   try { await api(`/me/workout-exercises/${queued.current.itemId}/execution`, 'POST', queued.current.payload); queued.current = null; setPendingSync(false); persist(); }
   catch (e) { if (e instanceof ApiError && e.status >= 400 && e.status < 500) { queued.current = null; setPendingSync(false); persist(); } if (mounted.current) { setError(message(e)); setReady(true); } return; }
   finally { lock.current = false; }
  }
  try { const value = await api<ExecutionState>(`/me/workouts/${workout.id}/execution`); if (mounted.current && !lock.current && mutation === generation.current && id === request.current) {
   accept(value); setError('');
   const source = workout.exercises.find(item => item.id === recoveringItem);
   if (source?.groupId) { const target = value.active?.itemId ?? workout.exercises.find(item => item.groupId === source.groupId && methodExecution(workout.exercises,item,value.progress)?.allowed)?.id ?? source.id!; setNavigation(previous => ({itemId:target,token:(previous?.token ?? 0)+1})); }
  } }
  catch(e) { if (mounted.current && mutation === generation.current && id === request.current) { setError(message(e)); setReady(true); } }
 },[enabled,workout.id,workout.exercises,accept,persist]);
 useEffect(() => {
  mounted.current = true;
  void readWorkoutSession(cacheKey).then(raw => {
   if (!mounted.current || latest.current.serverNow || !raw) return;
   try { const saved = JSON.parse(raw); if (saved.state?.session?.workoutId === workout.id && saved.state?.progress) { timerMode.current=saved.useTimer!==false;setUseTimer(timerMode.current);queued.current = saved.queued ?? null; setPendingSync(!!saved.queued); repetitionDrafts.current = saved.drafts ?? {}; choices.current=saved.choices??{}; const previous = saved.state; latest.current = previous; offset.current = 0; setState(previous); setReady(true); } } catch {}
  }).finally(() => { if (mounted.current) void refresh(); });
  const remove = onAppRecovery(() => void refresh());
  return () => { mounted.current = false; remove(); sound.current?.close(); };
 },[refresh,cacheKey,workout.id]);
 useEffect(() => {
  if (state.activeSession && !state.session) return;
  if (batchBusy) return;
  const pending = state.active?.pending;
  const timer = state.session?.status === 'IN_PROGRESS' && pending && pending.pausedMs === null ? { key: `${state.session.id}:${pending.id}:${pending.deadline}`, deadline: pending.deadline - offset.current } : null;
  if (!ready || !clock.current) return;
  void syncRestAlarm(timer).then(value => { if (value.supported) setAlarmNotice(!value.exact || !value.notifications ? 'Permita notificações e alarmes precisos para avisar com a tela bloqueada.' : ''); }).catch(() => setAlarmNotice('Não foi possível agendar o alerta. Confira as permissões do aplicativo.'));
 },[state.active,state.activeSession,state.session,ready,batchBusy]);
 const command = useCallback(async (item: Prescription,action: ExecutionCommand['action'],automatic = false, undoGroup?: Prescription[]) => {
  if (!editable || !item.id || lock.current || queued.current || !(latest.current.session?.status === 'IN_PROGRESS' || latest.current.session?.status === 'AWAITING_FINALIZATION' && action === 'undo')) return false;
  const previous = latest.current.progress[item.id], pending = previous?.pending;
  const row = prescribedSets(item).findIndex((n,i) => (previous?.completedSets[i] ?? 0) < n), selected=[item.exerciseId,...(item.dropSet?[]:[item.alternativeExerciseId])].includes(choices.current[item.id]?.exerciseId??'')?choices.current[item.id]:undefined, performedId=selected?.exerciseId??item.exerciseId, raw = repetitionDrafts.current[selected?item.id+':'+performedId:item.id]?.[row]?.trim() ?? '';
  const rawLoad=selected?.loads[performedId]?.[row]?.trim(), hasDraftLoad=rawLoad!==undefined;
  if(action==='start'&&hasDraftLoad&&rawLoad&&!/^\d+(?:[.,]\d+)?$/.test(rawLoad)){setError('Confira a carga antes de registrar a série.');return false;}
  if (action === 'start' && raw && (!/^\d+$/.test(raw) || Number(raw) > 10000)) { setError('Informe repetições inteiras entre 0 e 10000.'); return false; }
  lock.current = true; generation.current++; setBusy(true); setError('');
  recordReliabilityEvent(action === 'start' ? 'rest-start' : action === 'pause' ? 'rest-pause' : action === 'resume' ? 'rest-resume' : action === 'finish' ? 'rest-finish' : 'rest-cancel');
  const operationId = action === 'finish' && pending ? `finish:${pending.id}` : `${action}:${Date.now()}:${Math.random().toString(36).slice(2)}`;
  try {
   const payload = { ...(action==='start'&&!timerMode.current?{skipRest:true}:{}), ...(action==='start'&&selected&&Object.hasOwn(item,'alternativeConfiguration')?{performedExerciseId:performedId,...(hasDraftLoad?{load:rawLoad?Number(rawLoad.replace(',','.')):null}:{})}:{}), sessionId: latest.current.session!.id, repetitions: raw ? Number(raw) : null, revision, version: previous?.version ?? 0, operationId, action, ...(pending ? { pendingId: pending.id } : {}), ...(undoGroup ? { undoGroup: undoGroup.map(member => ({ id: member.id!, version: latest.current.progress[member.id!]?.version ?? 0 })) } : {}) };
   if (['pause','cancel','undo','finish'].includes(action)) void syncRestAlarm(null).catch(() => {});
   queued.current = { itemId: item.id, payload }; setPendingSync(true); persist();
   const result = await api<{ progress: ExecutionProgress; groupProgress?: ExecutionState['progress']; serverNow: number; sessionStatus: string }>(`/me/workout-exercises/${item.id}/execution`,'POST',payload);
   queued.current = null;
   setPendingSync(false);
   const active = result.progress.pending ? { workoutId: workout.id!, planId: latest.current.session!.planId!, itemId: item.id, pending: result.progress.pending } : null;
   accept({ ...latest.current, session: { ...latest.current.session!, status: result.sessionStatus }, progress: result.groupProgress ?? { ...latest.current.progress,[item.id]: result.progress }, active, serverNow: result.serverNow });
   if ((item.groupId || workoutStage(item) !== 'main') && ['start','finish','undo','cancel'].includes(action)) {
    const members = item.groupId ? workout.exercises.filter(other => other.groupId === item.groupId) : [];
    const target = !undoGroup && action === 'undo' || action === 'cancel' || result.progress.pending ? item : members.find(other => methodExecution(workout.exercises, other, latest.current.progress)?.allowed) ?? (workoutStage(item) !== 'main' ? workout.exercises.find(other => workoutStage(other) !== 'main' && !exerciseFinished(prescribedSets(other), latest.current.progress[other.id!]?.completedSets ?? []) && methodExecution(workout.exercises, other, latest.current.progress)?.allowed !== false) : undefined) ?? item;
    setNavigation(previous => ({itemId: target.id!, token: (previous?.token ?? 0) + 1}));
   }
   if (['finish','cancel','undo'].includes(action)) lastClick.current = 0;
   setNotice(action === 'finish' ? 'Descanso concluído. Próxima série liberada.' : action === 'cancel' || action === 'undo' ? 'Marcação desfeita.' : '');
   if (action === 'finish' && automatic && !nativeRestAlarm()) { sound.current?.play(); Vibration.vibrate([0,300,150,300]); }
   return true;
  } catch(e) { if (e instanceof ApiError && e.status >= 400 && e.status < 500) { queued.current = null; setPendingSync(false); } persist(); setError(message(e)); return false; } finally { lock.current = false; if (mounted.current) setBusy(false); }
 },[editable,revision,workout.id,workout.exercises,accept,persist]);
 useEffect(() => {
  const active = state.active; if (!active || state.session?.status !== 'IN_PROGRESS') return;
  const item = workout.exercises.find(p => p.id === active.itemId); if (!item) return; let attempted = false;
  const tick = () => { if (!clock.current) return; const now = clock.current.server + Math.max(0,performance.now()-clock.current.monotonic); const remaining = pendingMilliseconds(active.pending,now); setLeft(remaining); if (!remaining && active.pending.pausedMs === null && !attempted && !lock.current) { attempted = true; void command(item,'finish',true); } };
  tick(); const timer = setInterval(tick,200); return () => clearInterval(timer);
 },[state.active,state.session?.status,workout.exercises,command]);
 async function sessionAction(action: 'start' | 'pause' | 'resume' | 'abandon') {
  if (lock.current || batchLock.current) return; lock.current = true; generation.current++; setBusy(true); setError(''); let failure = '';
  try { void syncRestAlarm(null).catch(() => setAlarmNotice('Não foi possível cancelar o alerta. Verifique as permissões do aplicativo.')); await api(action === 'start' ? `/me/workouts/${workout.id}/start` : `/me/training-sessions/${state.session!.id}/${action}`,'POST',action === 'start' ? { requestId: startRequestId() } : {}); setEnding(false); setNotice(''); }
  catch(e) { failure = message(e); }
  finally { lock.current = false; setBusy(false); await refresh(); if (failure) setError(failure); }
  return !failure;
 }
 async function beginWorkout(){
  if(!ready||busy||!editable||modeAnswer.current||state.activeSession&&!state.session)return false;
  if(!state.session){setChoosingMode(true);const mode=await new Promise<boolean|null>(resolve=>{modeAnswer.current=resolve;});if(mode===null)return false;timerMode.current=mode;setUseTimer(mode);persist();}
  return state.session?.status==='PAUSED'?sessionAction('resume'):state.session?.status==='IN_PROGRESS'?true:sessionAction('start');
 }
 const answerMode=(mode:boolean|null)=>{setChoosingMode(false);modeAnswer.current?.(mode);modeAnswer.current=null;};
 const counts = (item: Prescription) => state.progress[item.id ?? '']?.completedSets ?? prescribedSets(item).map(() => 0);
 const finished = (item: Prescription) => exerciseFinished(prescribedSets(item),counts(item));
 const totals = executionTotals(workout.exercises,counts), all = workout.exercises.length > 0 && workout.exercises.every(finished);
 const canMark = ready && !loadsBusy && !busy && !batchBusy && !pendingSync && student?.editable && state.session?.status === 'IN_PROGRESS';
 const contextual = state.session?.status === 'PAUSED' ? 'Treino pausado. Seu progresso está salvo.' : state.active ? state.active.pending.pausedMs !== null ? 'Descanso pausado.' : 'Descanso em andamento.' : !state.session ? workout.exercises.some(item => workoutStage(item) !== 'main') ? 'Pressione Iniciar treino para começar.' : 'Pressione Iniciar treino para começar.' : all ? 'Todas as séries realizadas.' : notice || 'Registre a série após realizar o exercício.';
 async function completeAll() {
  if (!ready || !editable || loadsBusy || lock.current || batchLock.current || queued.current || latest.current.activeSession && !latest.current.session) return;
  lock.current = true; batchLock.current = true; generation.current++; setBatchBusy(true); setBulkError('');
  try {
   await syncRestAlarm(null);
   if (!latest.current.session) {
    await api(`/me/workouts/${workout.id}/start`, 'POST', { requestId: startRequestId() });
    accept(await api<ExecutionState>(`/me/workouts/${workout.id}/execution`));
   }
   const session = latest.current.session;
   if (!session) throw new Error('Não foi possível iniciar a sessão deste treino.');
   await api(`/me/training-sessions/${session.id}/complete-remaining`, 'POST', { revision });
   accept(await api<ExecutionState>(`/me/workouts/${workout.id}/execution`));
   setReview(false); setError('');
  } catch (e) { setBulkError(message(e)); }
  finally { lock.current = false; batchLock.current = false; setBatchBusy(false); }
 }
 const selectAlternative=useCallback((id:string,exerciseId:string)=>{const value=choices.current[id]??{exerciseId,loads:{}};choices.current[id]={...value,exerciseId};persist();},[persist]);
 const alternativeValues=useCallback((id:string,exerciseId:string,loads:string[])=>{const item=workout.exercises.find(item=>item.id===id),value=choices.current[id]??{exerciseId:item?.exerciseId??exerciseId,loads:{}};choices.current[id]={...value,loads:{...value.loads,[exerciseId]:loads}};persist();},[workout.exercises,persist]);
 return {selectAlternative,alternativeValues, counts,busy: busy || batchBusy,finished,hideExercises: all && !review,pendingId: state.active?.itemId, repetitions: (id: string, row: number, value: string) => { (repetitionDrafts.current[id] ??= [])[row] = value; persist(); },
  footer: student && !all && !!workout.exercises.length && <View testID="workout-complete-all" style={{ gap: 8, padding: 14, borderWidth: 1, borderColor: t.accent, borderRadius: 12, backgroundColor: t.accentSoft }}><Label bold>Terminou o treino?</Label><Label size={12}>Se usou a ficha apenas para consultar os exercícios, marque todas as séries restantes de uma vez.</Label><Notice error>{bulkError}</Notice><Button disabled={!ready || !editable || loadsBusy || busy || batchBusy || pendingSync || !!state.activeSession && !state.session} onPress={() => void completeAll()}>{batchBusy ? 'Registrando séries…' : 'Marcar tudo e finalizar'}</Button></View>,
  navigation, draftKey: cacheKey + '.' + revision, sessionId: state.session?.id, sessionRunning: state.session?.status === 'IN_PROGRESS',
  useTimer, startPreparation: beginWorkout,
  repetitionValue: (id: string, row: number) => repetitionDrafts.current[id]?.[row] ?? '',
  expected: (items: Prescription[]) => !ready ? undefined : state.active && items.some(item => item.id === state.active!.itemId) ? state.active.itemId : items.find(item => !finished(item) && methodExecution(workout.exercises,item,state.progress)?.allowed !== false)?.id,
  summary: (items: Prescription[]) => {
   if (groupCompletionMode(items) === 'individual') return null;
   const remaining = Math.max(0,...items.map(item => prescribedSets(item).reduce((n,total,i) => n + total - counts(item)[i],0)));
   const activeItem = items.find(item => item.id === state.active?.itemId);
   if (combinedExecutionControl(items)) return <SetCounter pending={!!activeItem} name={combinationTitle(items)} remaining={remaining} disabled={!canMark || !!state.active && !activeItem} register={() => {
    if (canMark && activeItem && latest.current.active?.itemId === activeItem.id) { void command(activeItem,'finish'); return; }
    const groupKey = 'group:' + items[0].groupId;
    if (!canMark || latest.current.active || batchLock.current || lastItem.current === groupKey && Date.now() - lastClick.current < 450) return;
    lastItem.current = groupKey; lastClick.current = Date.now(); batchLock.current = true; setBatchBusy(true);
    sound.current?.close(); sound.current = prepareRestSound();
    void (async () => {
     try { for (const item of combinationRound(items, latest.current.progress)) { if (!mounted.current || !await command(item,'start') || latest.current.active) break; } }
     finally { batchLock.current = false; if (mounted.current) setBatchBusy(false); }
    })();
   }} />;
   return <View accessibilityLabel={remaining + ' séries combinadas restantes'} style={{width:44,height:44,borderRadius:8,backgroundColor:remaining ? t.backgroundElement : t.primaryAction,alignItems:'center',justifyContent:'center'}}><Text style={{color:remaining ? t.text : t.onPrimary,fontSize:18,fontWeight:'700'}}>{remaining || '✓'}</Text></View>;
  },
  completion: (item: Prescription, compact = false) => {
   const active = !!state.active && state.active.itemId === item.id;
   const toggle = compact && workoutStage(item) !== 'main';
   const canUndo = ready && !loadsBusy && !busy && !batchBusy && !pendingSync && student?.editable && ['IN_PROGRESS','AWAITING_FINALIZATION'].includes(state.session?.status ?? '') && !state.active;
   return <View style={{ alignItems: 'center' }}>{item.dropSet && !finished(item) && <Label size={11}>Etapa {(state.progress[item.id ?? '']?.dropStage ?? 0) + 1}/{item.dropSet.stages.length}</Label>}<SetCounter pending={active} compact={compact} stage={item.dropSet ? { current: (state.progress[item.id ?? '']?.dropStage ?? 0) + 1, total: item.dropSet.stages.length } : undefined} name={item.exercise?.name ?? 'Exercício'} remaining={prescribedSets(item).reduce((n,total,i) => n+total-counts(item)[i],0)} disabled={toggle && finished(item) ? !canUndo : !canMark || (state.active ? !active : methodExecution(workout.exercises, item, state.progress)?.allowed === false)} unregister={toggle ? () => { if (canUndo && !batchLock.current) void command(item,'undo'); } : undefined} register={() => {
   if (canMark && active && latest.current.active?.itemId === item.id) { void command(item,'finish'); return; }
   if (!canMark || latest.current.active || batchLock.current || lastItem.current === item.id && Date.now()-lastClick.current < 450) return;
   lastClick.current = Date.now(); lastItem.current = item.id ?? ''; sound.current?.close(); sound.current = prepareRestSound(); void command(item,'start');
  }} /></View>;
  },
  inline: (item: Prescription) => item.id === state.active?.itemId && state.active ? <RestControls hideUndo={bisetUndoControl(workout.exercises.filter(other=>!!item.groupId&&other.groupId===item.groupId))} pending={state.active.pending} remainingMs={left} busy={busy || state.session?.status === 'PAUSED'} act={action => void command(item,action)} /> : null,
  undo: (item: Prescription | Prescription[]) => {
   const group = Array.isArray(item) ? item : null, target = group ? bisetUndoRound(group,state.progress)[0] : item as Prescription;
   if (group && !target) return null;
   return <Button label={group ? 'Desfazer última série do bi-set' : `Desfazer última série de ${target.exercise?.name}`} disabled={!ready || busy || batchBusy || pendingSync || loadsBusy || !student?.editable || !['IN_PROGRESS','AWAITING_FINALIZATION'].includes(state.session?.status ?? '') || !!state.active && (!group || !group.some(member=>member.id===state.active?.itemId)) || !target || !group && !counts(target).some(Boolean) && !state.progress[target.id ?? '']?.dropStage} variant="secondary" onPress={() => { if (group && Date.now() - lastGroupUndo.current < 450) return; if (group) lastGroupUndo.current = Date.now(); const selected = group ? bisetUndoRound(group,latest.current.progress)[0] : target; if (selected) void command(selected,'undo',false,group ?? undefined); }}>{group ? 'Desfazer última série do bi-set' : 'Desfazer última série'}</Button>;
  },
  header: student && <PageTopBar><View testID="workout-progress-header" style={{ width: '100%', maxWidth: Focus.executionWidth, alignSelf: 'center', paddingHorizontal: Focus.padding, paddingTop: 8, paddingBottom: 10, gap: 5, backgroundColor: t.canvas, borderBottomWidth: 1, borderBottomColor: t.border }}>
   <View style={{ flexDirection: 'row',justifyContent: 'space-between' }}><Label size={12}>Progresso</Label><Label size={13} bold>{totals.percent}%</Label></View>
   <View accessibilityRole="progressbar" accessibilityLabel="Progresso do treino" accessibilityValue={{ min: 0,max: totals.total,now: totals.done }} style={{ height: 4,borderRadius: 2,backgroundColor: t.border,overflow: 'hidden' }}><View style={{ height: 4,width: `${totals.percent}%`,backgroundColor: t.accent }} /></View>
   <Label size={11} muted>{totals.done} de {totals.total} séries realizadas</Label>
  </View></PageTopBar>,
  notice: student && <View style={{ gap: 9 }}>
   {!all && <View accessibilityLiveRegion="polite"><Label size={11}>{contextual}</Label>{!state.active && workout.exercises.filter(item => item.combination && methodExecution(workout.exercises, item, state.progress)?.allowed).map(item => <Label key={item.id} size={12} bold>Próximo: {item.exercise?.name}</Label>)}</View>}
   {!state.session && !state.activeSession && !workout.exercises.some(item => workoutStage(item) !== 'main') && <Pressable accessibilityRole="button" accessibilityLabel="Iniciar treino" disabled={!ready || busy || !student.editable} onPress={() => void beginWorkout()} style={({pressed})=>({minHeight:48,borderRadius:11,backgroundColor:t.primaryAction,opacity:!ready||busy||!student.editable?0.45:pressed?0.75:1,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:10})}><Play size={21} color="#FFFFFF" /><Text style={{color:'#FFFFFF',fontFamily:Fonts.sans,fontSize:14,fontWeight:'700'}}>Iniciar treino</Text></Pressable>}
   {state.session && !all && <><Label size={11} bold>{state.session.status === 'PAUSED' ? 'Treino pausado' : 'Treino em andamento'}</Label><View style={{ flexDirection: 'row',gap: 8 }}><View style={{ flex: 1 }}><Button disabled={busy} variant="secondary" onPress={() => void sessionAction(state.session?.status === 'PAUSED' ? 'resume' : 'pause')}>{state.session.status === 'PAUSED' ? 'Continuar treino' : 'Pausar treino'}</Button></View><View style={{ flex: 1 }}><Button disabled={busy} variant="danger" onPress={() => setEnding(true)}>Encerrar treino</Button></View></View></>}
   {!state.session && state.activeSession && <><Notice>Você tem um treino em andamento. Seu progresso está preservado.</Notice><Button variant="secondary" onPress={() => router.push({ pathname: '/treinos',params: { rotina: state.activeSession!.planId!,treino: state.activeSession!.workoutId! } })}>Continuar treino em andamento</Button></>}
   <Notice error>{error}</Notice>{error && <Button variant="secondary" onPress={() => void refresh()}>Atualizar treino</Button>}
   {!!alarmNotice && <><Notice>{alarmNotice}</Notice><Button variant="secondary" onPress={() => void enableRestAlarm().then(() => refresh()).catch(e => setAlarmNotice(message(e)))}>Permitir alertas de descanso</Button></>}
   {state.session && <View style={all ? undefined : {display:'none'}}><SessionFinalization workout={workout} reload={student.reload} review={() => setReview(v=>!v)} sessionId={state.session.id} name={state.session.name} persisted={() => { finalizedView.current = true;setReview(false);accept({...latest.current,session:{...latest.current.session!,status:'COMPLETED'}}); }} finalized={async () => { offerSessionSharing(state.session!.id); router.replace('/'); }} /></View>}
   {ending && <Dialog title="Encerrar treino?" onClose={() => setEnding(false)}><View style={{ gap: 12 }}><Label>Uma sessão encerrada antecipadamente não contará como concluída nem avançará a sequência.</Label><Button disabled={busy} onPress={() => setEnding(false)}>Continuar treinando</Button><Button disabled={busy} variant="secondary" onPress={() => void sessionAction('pause')}>Salvar progresso e retomar depois</Button><Button disabled={busy} variant="danger" onPress={() => void sessionAction('abandon')}>Encerrar sessão antecipadamente</Button></View></Dialog>}
  </View>,dialog: choosingMode&&<Dialog title="Como deseja realizar o treino?" onClose={()=>answerMode(null)}><View style={{gap:12}}><Label>Escolha como registrar suas séries.</Label><Button onPress={()=>answerMode(true)}>Usar cronômetro</Button><Button variant="secondary" onPress={()=>answerMode(false)}>Marcar séries sem cronômetro</Button></View></Dialog> };
}
