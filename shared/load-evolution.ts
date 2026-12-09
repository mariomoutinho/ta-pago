import type { Prescription, WorkoutData } from './workouts';
import { initialSeries } from './series';

export type LoadSnapshot = { prescriptionId: string; exerciseId: string; name: string; mode: string; load: number };
export type LoadPoint = { completionId: string; date: string; load: number };
export type LoadExercise = { id: string; prescriptionId: string; exerciseId: string; name: string; mode: string; points: LoadPoint[] };
export type LoadHistory = { workoutId: string; exercises: LoadExercise[] };
export type LoadPeriod = '30' | '90' | 'all';
export const validLoad = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 1000000;
export const loadMode = (type?: string) => !type || type === 'repetitions-load' ? 'repetitions-load' : type === 'repetitions-load-time' ? type : null;

// Cada amostra acompanha uma série registrada; desfazer a série também retira sua amostra.
export function captureLoadSamples(before: number[], after: number[], samples: (number | null)[][], loads: (number | null)[]) {
  return after.map((count, row) => Array.from({ length: count }, (_, index) => index < (before[row] ?? 0)
    ? samples[row]?.[index] ?? null : validLoad(loads[row]) ? loads[row] : null));
}

export function completionLoads(items: Prescription[], date: string): LoadSnapshot[] {
  return items.flatMap(item => {
    if (!item.id || !item.exercise || item.studentProgress?.date !== date) return [];
    const groups = new Map<string, LoadSnapshot>();
    initialSeries(item).forEach((row, i) => {
      const mode = loadMode(row.type); if(!mode)return;
      (item.studentProgress?.loadSamples?.[i]??[]).forEach((load,j)=>{
        if(!validLoad(load))return;
        const record=item.studentProgress?.executionSamples?.[i]?.[j],exerciseId=record?.performedExerciseId??item.exerciseId,name=record?.name??item.exercise!.name;
        const key=exerciseId+':'+mode,previous=groups.get(key);
        groups.set(key,{prescriptionId:item.id!,exerciseId,name,mode,load:Math.max(previous?.load??0,load)});
      });
    });
    return [...groups.values()];
  });
}

export function buildLoadHistory(workout: WorkoutData, sessions: { id: string; completedOn: string; loads: unknown }[]): LoadHistory {
  const positions: {id:string;exerciseId:string;name:string;modes:string[]}[] = workout.exercises.flatMap(item=>[{id:item.id!,exerciseId:item.exerciseId,name:item.exercise?.name??'Exercício',modes:initialSeries(item).map(row=>loadMode(row.type)).filter((m):m is NonNullable<ReturnType<typeof loadMode>>=>m!==null)},...(item.alternativeExercise?[{id:item.id!,exerciseId:item.alternativeExercise.id,name:item.alternativeExercise.name,modes:initialSeries(item).map(row=>loadMode(row.type)).filter((m):m is NonNullable<ReturnType<typeof loadMode>>=>m!==null)}]:[])]);
  for(const session of sessions)if(Array.isArray(session.loads))for(const sample of session.loads as LoadSnapshot[])if(sample&&validLoad(sample.load)&&!positions.some(p=>p.id===sample.prescriptionId&&p.exerciseId===sample.exerciseId))positions.push({id:sample.prescriptionId,exerciseId:sample.exerciseId,name:sample.name,modes:[sample.mode]});
  const exercises=positions.flatMap(position=>[...new Set(position.modes.length?position.modes:['none'])].map(mode=>({
    id:position.id+':'+(workout.exercises.find(item=>item.id===position.id)?.exerciseId===position.exerciseId?'':position.exerciseId+':')+mode,prescriptionId:position.id,exerciseId:position.exerciseId,name:position.name+(new Set(position.modes).size>1?mode==='repetitions-load-time'?' · Com tempo':' · Sem tempo':''),mode,
    points:sessions.flatMap(session=>{const sample=(Array.isArray(session.loads)?session.loads as LoadSnapshot[]:[]).find(s=>s&&s.prescriptionId===position.id&&s.exerciseId===position.exerciseId&&s.mode===mode&&validLoad(s.load));return sample?[{completionId:session.id,date:session.completedOn,load:sample.load}]:[];}).sort((a,b)=>a.date.localeCompare(b.date))
  })));
  return { workoutId: workout.id!, exercises };
}

export function periodPoints(points: LoadPoint[], period: LoadPeriod, today: string) {
  if (period === 'all') return points;
  const start = new Date(today + 'T12:00:00Z');
  start.setUTCDate(start.getUTCDate() - Number(period) + 1);
  const cutoff = start.toISOString().slice(0, 10);
  return points.filter(point => point.date >= cutoff && point.date <= today);
}
export function loadSummary(points: LoadPoint[]) {
  const initial = points[0]?.load ?? null, current = points.at(-1)?.load ?? null;
  return { initial, current, percent: points.length >= 2 && initial !== null && initial > 0 && current !== null ? (current - initial) / initial * 100 : null };
}
export function loadComparison(points: LoadPoint[]) {
  const current = points.at(-1)?.load ?? null, previous = points.at(-2)?.load ?? null;
  return { previous, current, delta: previous !== null && current !== null ? current - previous : null };
}
export function executionSummary(workout: WorkoutData) {
  const count = workout.executionSummary?.count ?? workout.completions?.length ?? 0;
  const lastDate = workout.executionSummary?.lastDate ?? workout.completions?.map(item => item.completedOn).sort().at(-1) ?? null;
  return { count, lastDate };
}
export const formatLoad = (value: number | null, unit = ' kg') => value === null ? '—' : new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 }).format(value) + unit;
export const signedLoad = (value: number | null, unit = ' kg') => value === null ? '—' : (value > 0 ? '+' : value < 0 ? '−' : '') + formatLoad(Math.abs(value), unit);
