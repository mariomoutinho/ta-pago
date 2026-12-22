import { useEffect, useRef, useState, type ReactNode } from 'react';
import { TextInput, View, useWindowDimensions } from 'react-native';
import { Field, Label, Notice } from '@/components/personal/ui';
import { api, message } from '@/features/personal/api';
import { useTheme } from '@/hooks/use-theme';
import { Fonts } from '@/constants/theme';
import { readWorkoutSession, writeWorkoutSession } from '@/features/personal/workout-session-storage';
import type { Prescription } from '../../../shared/workouts';
import { PrescriptionView } from './exercise-view';
import { initialSeries, seriesFields, seriesValue } from '../../../shared/series';
import { brazilToday } from '../../../shared/notifications';
import { ContextualInfo } from './contextual-info';
import { ExerciseMediaPreview } from './exercise-media-preview';
import { ExecutionDuration } from './execution-duration';

export function StudentPrescription({ useTimer=true, mediaActive=true, media, onValues, performedExerciseId, item, revision, editable, completedSets, progressBusy, savingChange, repetitions, repetitionValue, context, draftKey, sessionId, sessionRunning }: {
 useTimer?:boolean; mediaActive?:boolean; media?:ReactNode; onValues?:(loads:string[])=>void; performedExerciseId?:string; item: Prescription; revision: number; editable: boolean; reload: () => Promise<void>;
 completedSets: number[]; progressBusy: boolean; context?: string; draftKey: string; sessionId?: string; sessionRunning: boolean;
 savingChange?: (saving: boolean) => void; repetitions?: (id: string, row: number, value: string) => void; repetitionValue: (id: string, row: number) => string;
}) {
 const t = useTheme(), { fontScale, width } = useWindowDimensions(), mobile = width < 768;
 const displayItem = {...item,notes:(item.notes??'').split(/\r?\n/).filter(line=>!/^carga\s+(?:por\s+halter(?:es)?|(?:total\s+)?adicionada[\s,]+sem\s+contar\s+o\s+equipamento|indicada\s+no\s+equipamento)\.?$/i.test(line.trim())).join('\n')};
 const rows = initialSeries(item), initial = rows.map((row,i) => String(item.studentLoads?.loads[i] ?? row.load ?? ''));
 const [values,setValues] = useState(initial), [reps,setReps] = useState(() => rows.map((_,i) => repetitionValue(performedExerciseId?item.id+':'+performedExerciseId:item.id!,i))), [error,setError] = useState(''), [status,setStatus] = useState('');
 const latest = useRef(initial), saved = useRef(JSON.stringify(initial)), focused = useRef(false), pending = useRef(0), queue = useRef(Promise.resolve());
 const storageKey = `${draftKey}.loads.${item.id}${performedExerciseId?'.'+performedExerciseId:''}`, snapshot = JSON.stringify(initial);
 useEffect(() => { if (!focused.current && !pending.current) { const next = JSON.parse(snapshot) as string[]; latest.current = next; saved.current = snapshot; setValues(next); } }, [snapshot,revision]);
 useEffect(() => { let live = true; void readWorkoutSession(storageKey).then(raw => { if (!live || !raw || focused.current) return; try { const draft = JSON.parse(raw); if (Array.isArray(draft) && draft.length === rows.length && draft.every(v => typeof v === 'string')) { latest.current = draft; setValues(draft); } } catch {} }).catch(() => {}); return () => { live = false; }; }, [storageKey,rows.length]);
 useEffect(()=>{onValues?.(values);},[values,onValues]);
 function save() {
  focused.current = false; const raw = [...latest.current], key = JSON.stringify(raw); if (key === saved.current && !error) return;
  let loads: (number|null)[];
  try { loads = raw.map(value => { if (!value.trim()) return null; if (!/^\d+(?:[.,]\d+)?$/.test(value.trim())) throw new Error('Informe cargas como 20 ou 12,5.'); const n = Number(value.trim().replace(',','.')); if (!Number.isFinite(n) || n > 1000000) throw new Error('Carga fora do limite permitido.'); return n; }); } catch(e) { setError(message(e)); return; }
  pending.current++; savingChange?.(true); setStatus('Salvando carga…'); setError('');
  queue.current = queue.current.catch(() => {}).then(async () => { try { await api(`/me/workout-exercises/${item.id}/loads`,'PUT',{revision,loads,...(performedExerciseId?{performedExerciseId}:{})}); saved.current = key; if (JSON.stringify(latest.current) === key) void writeWorkoutSession(storageKey,null).catch(() => {}); setError(''); setStatus(''); } catch(e) { setError(message(e)); setStatus('Carga não salva. Toque no campo e saia novamente para tentar.'); } finally { pending.current--; savingChange?.(pending.current > 0); } });
 }
 const inputStyle = { minHeight: 44, borderWidth: 1, borderColor: t.controlBorder, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8, color: t.text, backgroundColor: t.background, fontFamily: Fonts.sans, fontSize: 14 };
 return <View style={{ gap: 8 }}>
  {media??(mediaActive&&item.exercise&&<ExerciseMediaPreview exercise={item.exercise} hero/>)}
  <PrescriptionView item={displayItem} hideSeries showExerciseDetails={false} />
  {rows.map((row,i) => {
   const left = Math.max(0,row.sets - (completedSets[i] ?? 0)), fields = seriesFields(row.type ?? 'repetitions-load');
   const hasLoad = fields.some(field => field.key === 'load') && !(!row.type && /alongamento|mobilidade/i.test(item.exercise?.category ?? '') && row.load == null && item.load == null), duration = row.durationSeconds ?? item.durationSeconds;
   const timedOnly = duration != null && !row.repetitions;
   return <View key={i} testID="execution-metrics" style={{ gap: 8, paddingVertical: 4 }}>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', gap: 10 }}>
     <View style={{ flex: 1, minWidth: fontScale > 1.3 ? 110 : 72 }}><View style={{ minHeight: 44, justifyContent: 'center' }}><Label size={11} muted>Séries restantes</Label></View><View style={{ minHeight: 44, justifyContent: 'center' }}><Label size={20} bold>{left} / {row.sets}</Label></View></View>
     <View style={{ flex: 1, minWidth: fontScale > 1.3 ? 110 : 60 }}><View style={{ minHeight: 44, justifyContent: 'center' }}><Label size={11} muted>{timedOnly ? 'Tempo (s)' : 'Repetições'}</Label></View><View style={{ minHeight: 44, justifyContent: 'center' }}><Label size={20} bold>{timedOnly ? seriesValue(row,'durationSeconds') || String(duration) : row.repetitions || '—'}</Label></View></View>
     {hasLoad && <View style={{ flex: 1, minWidth: fontScale > 1.3 ? 130 : 110 }}><View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 44 }}><View style={{ flex: 1 }}><Label size={11} muted>{rows.length === 1 ? 'Carga (kg)' : `Carga ${i+1} (kg)`}</Label></View><ContextualInfo key={context} label={`Informação sobre carga ${i+1} de ${item.exercise?.name}`} text="Informe ou confirme a carga usada antes de registrar a série. O histórico é atualizado ao concluir o treino." context={context} /></View><TextInput accessibilityLabel={`Carga ${i+1} (kg)`} value={values[i] ?? ''} keyboardType="decimal-pad" maxLength={24} editable={editable} style={inputStyle}
      onFocus={() => { focused.current = true; if (item.studentLoads?.date !== brazilToday()) saved.current = ''; }} onBlur={save}
      onChangeText={value => { const next = latest.current.map((v,j) => j === i ? value : v); latest.current = next; setValues(next); setStatus(''); void writeWorkoutSession(storageKey,JSON.stringify(next)).catch(() => {}); }} /></View>}
    </View>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{fields.filter(f => !['combined','load','restSeconds'].includes(f.key) && !(timedOnly && f.key === 'durationSeconds') && seriesValue(row,f.key) !== '').map(f => <View key={f.key}><Label size={11} muted>{f.label}</Label><Label size={13}>{seriesValue(row,f.key) || '—'}</Label></View>)}{!item.groupId && row.restSeconds != null && <Label size={11} muted>Descanso prescrito: {row.restSeconds} s</Label>}</View>
    {!mobile && !!row.repetitions && <Field label={`Repetições realizadas ${i+1} (opcional)`} value={reps[i] || repetitionValue(item.id!,i)} keyboardType="number-pad" editable={editable && !progressBusy} maxLength={5} onChangeText={value => { setReps(old => rows.map((_,j) => i === j ? value : old[j] ?? '')); repetitions?.(performedExerciseId?item.id+':'+performedExerciseId:item.id!,i,value); }} placeholder="Informe as repetições" style={{ minHeight: 44 }} />}
    {useTimer && duration != null && duration > 0 && <ExecutionDuration key={`${sessionId}:${i}:${completedSets[i] ?? 0}`} seconds={duration} running={sessionRunning} storageKey={`${draftKey}.time.${sessionId}.${item.id}.${performedExerciseId??item.exerciseId}.${i}.${completedSets[i] ?? 0}`} />}
   </View>;
  })}
  <Notice error>{error}</Notice><Notice>{status}</Notice>
 </View>;
}
