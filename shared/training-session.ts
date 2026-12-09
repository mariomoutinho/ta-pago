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
export type SequenceEvent = { id: string; workoutId: string; completedOn: string; createdAt: Date | string; performedAt?: Date | string | null };
// Nunca realizados primeiro; depois, a realização mais antiga. Empates seguem a ordem da rotina.
export function recommendWorkout(orderedIds: string[], events: SequenceEvent[]) {
  if (!orderedIds.length) return null;
  const latest = new Map<string,SequenceEvent>(), counts = new Map<string,number>(), seen = new Set<string>(), available = new Set(orderedIds);
  const compare = (a:SequenceEvent,b:SequenceEvent) => a.completedOn.localeCompare(b.completedOn) || +new Date(a.performedAt ?? a.createdAt) - +new Date(b.performedAt ?? b.createdAt);
  for (const event of events) {
    if (!available.has(event.workoutId) || seen.has(event.id)) continue; seen.add(event.id);
    counts.set(event.workoutId,(counts.get(event.workoutId) ?? 0)+1);
    const previous = latest.get(event.workoutId);
    if (!previous || compare(event,previous)>0) latest.set(event.workoutId,event);
  }
  const missing = orderedIds.find(id=>!latest.has(id));
  const oldest = missing ?? orderedIds.reduce((selected,id)=>compare(latest.get(id)!,latest.get(selected)!)<0?id:selected,orderedIds[0]);
  return { workoutId: oldest, cycles: Math.min(...orderedIds.map(id=>counts.get(id) ?? 0)) };
}
