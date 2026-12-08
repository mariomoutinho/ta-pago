import type { Prescription } from './workouts';
import { exerciseBlocks, exerciseKey } from './workout-groups';

export const stageNames = { preparation: 'Preparação', warmup: 'Aquecimento', main: 'Treino principal' } as const;
export type WorkoutStage = keyof typeof stageNames;
export const workoutStage = (item: Prescription): WorkoutStage => item.stage ?? 'main';
/** Ordenação estável por seção, mantendo os blocos e IDs existentes. */
export function organizeStages(items: Prescription[]) {
  const blocks = exerciseBlocks(items);
  return [...blocks.filter(block => workoutStage(block.items[0]) !== 'main'), ...blocks.filter(block => workoutStage(block.items[0]) === 'main')].flatMap(block => block.items);
}
/** Uma seleção interna move o grupo inteiro para não partir sua prescrição. */
export function moveToStage(items: Prescription[], keys: Set<string>, stage: WorkoutStage) {
  return organizeStages(exerciseBlocks(items).flatMap(block => block.items.some(item => keys.has(exerciseKey(item))) ? block.items.map(item => ({ ...item, stage })) : block.items));
}
