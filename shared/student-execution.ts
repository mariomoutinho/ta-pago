import { performedPrescription } from './exercise-alternative';
import { initialSeries } from './series';
import type { z } from 'zod';
import { executionCommandSchema, type Prescription, type PendingSet } from './workouts';
import { nextSet, undoSet } from './workout-execution';
import { captureLoadSamples, validLoad } from './load-evolution';
import { prescribedSets, exerciseFinished } from './workout-progress';
import { bisetUndoControl, bisetUndoRound } from './training-methods';

export type ExecutionProgress = NonNullable<Prescription['studentProgress']>;
export type ExecutionCommand = z.infer<typeof executionCommandSchema>;
export const pendingMilliseconds = (pending: PendingSet, now: number) => pending.pausedMs ?? Math.max(0, pending.deadline - now);

/** Uma única transição transacional para a rodada do bi-set, sem alterar séries anteriores. */
export function undoBisetExecution(items: Prescription[], progress: Record<string, ExecutionProgress>, command: ExecutionCommand, now: number) {
  if (command.action !== 'undo' || !bisetUndoControl(items)) throw new Error('Desfazer conjunto disponível somente para bi-set.');
  if (Object.entries(progress).some(([id,value]) => value.pending && !items.some(item=>item.id===id))) throw new Error('Encerre o descanso antes de desfazer.');
  const versions = new Map(command.undoGroup?.map(member => [member.id, member.version]));
  if (versions.size !== items.length || items.some(item => versions.get(item.id!) !== (progress[item.id!]?.version ?? 0))) throw new Error('Progresso atualizado em outra sessão. Atualize o treino.');
  const targets = bisetUndoRound(items, progress);
  if (!targets.length) throw new Error('Nenhuma série confirmada para desfazer.');
  const updated = { ...progress };
  for (const item of targets) {
    const previous = progress[item.id!]!;
    updated[item.id!] = previous.pending ? { ...previous, pending: null, version: previous.version + 1, lastOperation: command.operationId } : transitionExecution(item, previous, { ...command, version: previous.version }, now, [], false);
  }
  return updated;
}

/** Registro retrospectivo: preserva dados confirmados e não inventa carga ou repetições realizadas. */
export function completeRemainingExecution(item: Prescription, previous: ExecutionProgress): ExecutionProgress {
  const totals = prescribedSets(item);
  if (!previous.pending && !previous.dropStage && exerciseFinished(totals, previous.completedSets)) return previous;
  const pending = previous.pending, confirmed = pending?.next ?? previous.completedSets;
  const loads = pending ? captureLoadSamples(previous.completedSets, confirmed, previous.loadSamples ?? [], confirmed.map((_, row) => row === pending.row ? pending.load : null)) : previous.loadSamples ?? [];
  const repetitions = pending ? captureLoadSamples(previous.completedSets, confirmed, previous.repetitionSamples ?? [], confirmed.map((_, row) => row === pending.row ? pending.repetitions ?? null : null)) : previous.repetitionSamples ?? [];
  return { ...previous, completedSets: totals, pending: null, dropStage: 0, version: previous.version + 1,
    lastOperation: `complete-remaining:${item.id}`, executionSamples: totals.map((count,row)=>Array.from({length:count},(_,index)=>index<(previous.completedSets[row]??0)?previous.executionSamples?.[row]?.[index]??null:pending&&row===pending.row&&index<(confirmed[row]??0)?pending.execution??null:null)), loadSamples: captureLoadSamples(confirmed, totals, loads, []), repetitionSamples: captureLoadSamples(confirmed, totals, repetitions, []) };
}

/** Transições puras: só finish (ou intervalo zero) altera séries e amostras. */
export function transitionExecution(item: Prescription, previous: ExecutionProgress, command: ExecutionCommand, now: number, loads: (number | null)[], hasOtherExercise: boolean, methodRest?: number): ExecutionProgress {
  if (previous.lastOperation === command.operationId) return previous;
  if (previous.version !== command.version) throw new Error('Progresso atualizado em outra sessão. Atualize o treino.');
  const next: ExecutionProgress = { ...previous, completedSets: [...previous.completedSets], loadSamples: (previous.loadSamples ?? []).map(row => [...row]), pending: previous.pending ? { ...previous.pending } : null, version: previous.version + 1, lastOperation: command.operationId };
  const confirm = (pending: PendingSet) => {
    const captured = next.completedSets.map((_, i) => i === pending.row ? pending.load : null);
    next.loadSamples = captureLoadSamples(next.completedSets, pending.next, next.loadSamples ?? [], captured);
    next.repetitionSamples = captureLoadSamples(next.completedSets, pending.next, next.repetitionSamples ?? [], next.completedSets.map((_,i) => i === pending.row ? pending.repetitions ?? null : null));
    next.executionSamples = pending.next.map((count,row)=>Array.from({length:count},(_,index)=>index<(next.completedSets[row]??0)?next.executionSamples?.[row]?.[index]??null:pending.execution??null));
    next.completedSets = pending.next; next.pending = null; next.dropStage = 0;
  };
  if (command.action === 'start') {
    if (next.pending) throw new Error('Há uma série pendente. Encerre o descanso atual.');
    const performed = performedPrescription(item, command.performedExerciseId);
    const action = nextSet(item, next.completedSets, hasOtherExercise);
    if (!action) throw new Error('Exercício já concluído.');
    if (item.dropSet && (next.dropStage ?? 0) < item.dropSet.stages.length - 1) {
      next.dropStage = (next.dropStage ?? 0) + 1;
      return next;
    }
    if (methodRest !== undefined) action.restSeconds = methodRest;
    if (command.skipRest) action.restSeconds = 0;
    const pending: PendingSet = { id: command.operationId, row: action.row, next: action.next, load: validLoad(loads[action.row]) ? loads[action.row] : null, durationMs: action.restSeconds * 1000, deadline: now + action.restSeconds * 1000, pausedMs: null, kind: action.next.reduce((n, count) => n + count, 0) === (item.series.length ? item.series.reduce((n, row) => n + row.sets, 0) : item.sets ?? 1) ? 'exercise' : 'series' };
    pending.load = command.load !== undefined ? command.load : pending.load;
    const performedRow=initialSeries(performed)[action.row];
    pending.execution={performedExerciseId:performed.exerciseId,name:performed.exercise?.name??'Exercício',alternativeExerciseId:performed.exerciseId===item.exerciseId?null:performed.exerciseId,load:pending.load,repetitions:command.repetitions??null,durationSeconds:performedRow.durationSeconds??performed.durationSeconds??null,prescribedRepetitions:performedRow.repetitions,completedAt:new Date(now).toISOString(),row:action.row,set:action.next[action.row]};
    pending.repetitions = command.repetitions ?? null;
    if (action.restSeconds === 0) confirm(pending); else next.pending = pending;
  } else if (command.action === 'undo') {
    if (next.pending) throw new Error('Cancele primeiro a marcação pendente.');
    if (next.dropStage) { next.dropStage--; return next; }
    const counts = undoSet(item, next.completedSets);
    if (!counts) throw new Error('Nenhuma série confirmada para desfazer.');
    next.executionSamples = counts.map((count,row)=>(next.executionSamples?.[row]??[]).slice(0,count));
    next.repetitionSamples = captureLoadSamples(next.completedSets, counts, next.repetitionSamples ?? [], []);
    next.loadSamples = captureLoadSamples(next.completedSets, counts, next.loadSamples ?? [], []); next.completedSets = counts;
  } else {
    const pending = next.pending;
    if (!pending || pending.id !== command.pendingId) throw new Error('Descanso atualizado ou encerrado. Atualize o treino.');
    if (command.action === 'cancel') next.pending = null;
    if (command.action === 'finish') confirm(pending);
    if (command.action === 'pause') {
      if (pending.pausedMs !== null) throw new Error('Descanso já pausado.');
      const left = pendingMilliseconds(pending, now);
      if (!left) confirm(pending); else pending.pausedMs = left;
    }
    if (command.action === 'resume') {
      if (pending.pausedMs === null) throw new Error('Descanso já está em andamento.');
      pending.deadline = now + pending.pausedMs; pending.pausedMs = null;
    }
  }
  return next;
}
