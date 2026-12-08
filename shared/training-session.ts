import { z } from 'zod';
import type { Prescription } from './workouts';
import type { ExecutionProgress } from './student-execution';
export const sessionRequestSchema = z.object({ requestId: z.string().min(8).max(100) }).strict();
export const finalizeSessionSchema = z.object({ comment: z.string().trim().max(2000).default('') }).strict();
export const completeRemainingSchema = z.object({ revision: z.number().int().positive() }).strict();
export const completedWorkoutSchema = z.object({ workoutId: z.string().min(1).max(100), startedAt: z.iso.datetime({ offset: true }), durationSeconds: z.number().int().min(60).max(86400) }).strict();
export const activityModalities = ['Musculação', 'Aeróbico', 'Corrida', 'Caminhada', 'Ciclismo', 'Alongamento', 'Mobilidade', 'Outra atividade', 'Natação', 'Yoga', 'Pilates', 'Dança', 'Esportes'] as const;
export const activityCategorySchema = z.string().trim().max(80);
export const activitySchema = z.object({ requestId: z.string().min(8).max(100), name: z.string().trim().min(1).max(160), modality: activityCategorySchema.default(''), startedAt: z.iso.datetime({ offset: true }), durationSeconds: z.number().int().min(60).max(86400), comment: z.string().trim().max(2000).default('') }).strict();
export const activityEditSchema = z.object({ name: activitySchema.shape.name.optional(), modality: activityCategorySchema.optional(), localDate: z.iso.date().optional(), startedAt: activitySchema.shape.startedAt.optional(), durationSeconds: activitySchema.shape.durationSeconds.optional(), comment: z.string().trim().max(2000).optional() }).strict();
export type TrainingSession = { id: string; workoutId: string | null; planId: string | null; name: string; modality: string; status: string; localDate: string; startedAt: string | null; endedAt: string | null; durationSeconds: number | null; comment: string; prescription: { exercises: Prescription[] }; progress: Record<string, ExecutionProgress>; photos?: { id: string; url: string; thumbnail: string }[] };
export function localTrainingDate(instant: Date | number) { return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(instant); }
export type SequenceEvent = { id: string; workoutId: string; completedOn: string; createdAt: Date | string };
// A reprodução dos eventos persistidos ignora IDs já processados e treinos fora da sequência.
export function recommendWorkout(orderedIds: string[], events: SequenceEvent[]) {
  if (!orderedIds.length) return null;
  let next = 0, cycles = 0; const seen = new Set<string>();
  for (const event of [...events].sort((a,b) => a.completedOn.localeCompare(b.completedOn) || +new Date(a.createdAt) - +new Date(b.createdAt) || a.id.localeCompare(b.id))) {
    if (seen.has(event.id)) continue; seen.add(event.id);
    if (event.workoutId !== orderedIds[next]) continue;
    next = (next + 1) % orderedIds.length; if (!next) cycles++;
  }
  return { workoutId: orderedIds[next], cycles };
}
