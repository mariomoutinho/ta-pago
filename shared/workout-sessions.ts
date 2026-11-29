import type { Prescription } from './workouts';
import { initialSeries } from './series';
import { validLoad, loadMode, type LoadSnapshot } from './load-evolution';

export type SessionExercise = {
  prescriptionId: string; exerciseId: string; name: string;
  sets: { repetitions: number | null; prescribedRepetitions: string; load: number | null }[];
};
export type SessionSnapshot = { version: 1; exercises: SessionExercise[] };
export type WorkoutSession = {
  trainingSession?: { id: string; name: string; modality: string; startedAt: string | null; endedAt: string | null; durationSeconds: number | null; photos: { id: string; url: string; thumbnail: string }[] } | null;
  id: string; completedOn: string; createdAt: string;
  loads: LoadSnapshot[]; sessionSnapshot: SessionSnapshot | null;
  feedbacks: { id: string; comment: string; createdAt: string }[];
};
// Não transforma repetições prescritas em repetições realizadas.
export function completionSnapshot(items: Prescription[], date: string): SessionSnapshot {
  return { version: 1, exercises: items.flatMap(item => {
    const progress = item.studentProgress;
    if (!item.id || !item.exercise || progress?.date !== date) return [];
    const sets = initialSeries(item).flatMap((row, i) => Array.from({ length: Math.min(row.sets, progress.completedSets[i] ?? 0) }, (_, j) => ({
      repetitions: progress.repetitionSamples?.[i]?.[j] ?? null, prescribedRepetitions: row.repetitions,
      load: loadMode(row.type) && validLoad(progress.loadSamples?.[i]?.[j]) ? progress.loadSamples![i][j] : null,
    })));
    return sets.length ? [{ prescriptionId: item.id, exerciseId: item.exerciseId, name: item.exercise.name, sets }] : [];
  }) };
}
