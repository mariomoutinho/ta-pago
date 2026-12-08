import { expect, it } from 'vitest';
import { prescriptionSchema, workoutTemplateSchema, copyPreparedWorkout } from '../../shared/workouts';
import { moveToStage, organizeStages, workoutStage } from '../../shared/workout-stages';
import { methodErrors, methodExecution } from '../../shared/training-methods';

const item = (id: string, sets = 1) => ({ ...prescriptionSchema.parse({ exerciseId: id, series: [{ type: 'repetitions-time', sets, repetitions: '10', load: null, restSeconds: 0 }] }), id });
it('separa preparação e aquecimento e permite mover um exercício sem agrupar os demais', () => {
  const source = [item('principal'), { ...item('aquecer'), stage: 'warmup' as const }, { ...item('preparar'), stage: 'preparation' as const }, item('outro')];
  const moved = moveToStage(source, new Set(['outro']), 'preparation');
  expect(moved.map(value => value.id)).toEqual(['preparar', 'outro', 'aquecer', 'principal']);
  expect(moved.find(value => value.id === 'outro')).toMatchObject({ stage: 'preparation', series: source[3].series });
  expect(moved.every(value => !value.groupId)).toBe(true);
  expect(source[3].stage).toBeUndefined();
});
it('preserva a etapa antiga, move blocos inteiros sem mudar métodos ou prescrições e copia a etapa', () => {
  const first = item('a'), members = [item('b'), item('c')].map(value => ({ ...value, groupId: 'g' }));
  expect(workoutStage(first)).toBe('main');
  const moved = moveToStage([first, ...members], new Set(['c']), 'preparation');
  expect(moved.map(value => value.id)).toEqual(['b', 'c', 'a']);
  expect(moved.slice(0, 2).every(value => value.stage === 'preparation')).toBe(true);
  expect(moved[0].series).toEqual(members[0].series);
  expect(methodErrors(moved)).toEqual([]);
  expect(organizeStages(moved)).toEqual(moved);
  const copy = copyPreparedWorkout({ name: 'Exemplo', subtitle: '', instructions: '', exercises: moved });
  expect(copy.exercises.map(workoutStage)).toEqual(['preparation', 'preparation', 'main']);
  expect(moveToStage(moved, new Set(['b']), 'warmup')[0].stage).toBe('warmup');
  expect(moveToStage(moved, new Set(['b']), 'main').every(value => workoutStage(value) === 'main')).toBe(true);
});
it('combinação livre preserva séries individuais, tempo sem repetições e intervalos zero ou positivos', () => {
  const combination = { method: 'free' as const, name: 'Mobilidade', sets: 2, restSeconds: 60, internalRestSeconds: 15 };
  const members = [item('a', 1), item('b', 2)].map(value => ({ ...value, groupId: 'g', combination, stage: 'preparation' as const, groupCompletionMode: 'together' as const }));
  expect(workoutTemplateSchema.safeParse({ name: 'Preparação', exercises: members }).success).toBe(true);
  expect(methodExecution(members, members[0], {})?.restSeconds).toBe(15);
  const progress = { a: { completedSets: [1] }, b: { completedSets: [0] } };
  expect(methodExecution(members, members[1], progress)).toMatchObject({ allowed: true, restSeconds: 60 });
  progress.b.completedSets = [1];
  expect(methodExecution(members, members[1], progress)).toMatchObject({ allowed: true, restSeconds: 0 });
  const timed = { ...members[0], series: [{ type: 'repetitions-time' as const, sets: 1, repetitions: '', durationSeconds: 30, load: null, restSeconds: 0 }] };
  expect(prescriptionSchema.safeParse(timed).success).toBe(true);
  expect(methodErrors([timed, members[1]])).toEqual([]);
  expect(methodErrors([timed, { ...members[1], stage: 'main' }])).not.toEqual([]);
});
it('método explícito não é inferido pelo tamanho e zero permanece válido', () => {
  const combination = { method: 'circuit' as const, name: 'Circuito', sets: 1, restSeconds: 0, internalRestSeconds: 15 };
  const members = ['a', 'b', 'c'].map(id => ({ ...item(id), groupId: 'g', combination }));
  const parsed = workoutTemplateSchema.parse({ name: 'Treino', exercises: members });
  expect(parsed.exercises.every(value => value.combination?.method === 'circuit')).toBe(true);
  expect(parsed.exercises[0].combination?.restSeconds).toBe(0);
  expect(workoutTemplateSchema.safeParse({ name: 'Treino', exercises: members.slice(0, 2) }).success).toBe(false);
});
