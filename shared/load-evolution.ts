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
    const groups = new Map<string, number[]>();
    initialSeries(item).forEach((row, i) => {
      const mode = loadMode(row.type);
      if (!mode) return;
      const values = (item.studentProgress?.loadSamples?.[i] ?? []).filter(validLoad);
      groups.set(mode, [...(groups.get(mode) ?? []), ...values]);
    });
    return [...groups].filter(([, values]) => values.length).map(([mode, values]) => ({
      prescriptionId: item.id!, exerciseId: item.exerciseId, name: item.exercise!.name, mode, load: Math.max(...values),
    }));
  });
}

export function buildLoadHistory(workout: WorkoutData, sessions: { id: string; completedOn: string; loads: unknown }[]): LoadHistory {
  const exercises = workout.exercises.flatMap(item => {
    const modes = [...new Set(initialSeries(item).map(row => loadMode(row.type)).filter(mode => mode !== null))];
    return (modes.length ? modes : ['none']).map(mode => {
      const points = sessions.flatMap(session => {
        const snapshots = Array.isArray(session.loads) ? session.loads as LoadSnapshot[] : [];
        const snapshot = snapshots.find(value => value && value.prescriptionId === item.id && value.exerciseId === item.exerciseId && value.mode === mode && validLoad(value.load));
        return snapshot ? [{ completionId: session.id, date: session.completedOn, load: snapshot.load }] : [];
      }).sort((a, b) => a.date.localeCompare(b.date));
      return { id: `${item.id}:${mode}`, prescriptionId: item.id!, exerciseId: item.exerciseId,
        name: (item.exercise?.name ?? 'Exercício') + (modes.length > 1 ? mode === 'repetitions-load-time' ? ' · Com tempo' : ' · Sem tempo' : ''), mode, points };
    });
  });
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
