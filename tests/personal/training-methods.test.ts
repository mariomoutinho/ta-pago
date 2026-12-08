import { expect, it } from 'vitest';
import { combinationSchema, combinationRules, combinationTitle, combinationRestSeconds, combinationRound, combinedExecutionControl, dropSetSchema, groupCompletionMode, methodErrors, methodExecution, type Combination } from '../../shared/training-methods';
import { copyPreparedWorkout, prescriptionSchema, workoutTemplateSchema, type Prescription } from '../../shared/workouts';
import { transitionExecution, type ExecutionProgress } from '../../shared/student-execution';
import { separateExercises } from '../../shared/workout-groups';

const config = (method: Combination['method'] = 'bi-set'): Combination => ({ method, name: 'Combinação A', sets: 3, internalRestSeconds: method === 'circuit' ? 15 : 0, restSeconds: 60 });
const member = (id: string, combination = config()): Prescription => ({ ...prescriptionSchema.parse({ exerciseId: id, groupId: 'group', combination, series: [{ sets: 3, repetitions: '8-12', load: 20, restSeconds: 90 }] }), id });
const progress = (): ExecutionProgress => ({ prescription: '', date: '2026-12-07', completedSets: [0], version: 0 });
it('o bi-set sem método explícito usa um único descanso mesmo com descanso individual e entre exercícios preenchidos', () => {
  const items = ['a', 'b'].map(id => ({ ...member(id), combination: null, restSeconds: 90, series: [{ type: 'repetitions-load' as const, sets: 3, repetitions: '8-12', load: 40, restSeconds: 60 }] }));
  const values: Record<string, ExecutionProgress> = { a: progress(), b: progress() };
  let now = 1000, timers = 0;
  for (let round = 1; round <= 3; round++) {
    for (const item of items) {
      const policy = methodExecution(items, item, values)!;
      expect(policy.allowed).toBe(true);
      expect(policy.restSeconds).toBe(item.id === 'b' && round < 3 ? 60 : 0);
      const previous = values[item.id!];
      values[item.id!] = transitionExecution(item, previous, { action: 'start', revision: 1, version: previous.version, operationId: `pair-${round}-${item.id}` }, now, [], true, policy.restSeconds);
      const pending = values[item.id!].pending;
      if (pending) {
        timers++; expect(item.id).toBe('b'); expect(pending.durationMs).toBe(60000);
        now = pending.deadline;
        values[item.id!] = transitionExecution(item, values[item.id!], { action: 'finish', revision: 1, version: values[item.id!].version, operationId: `finish-${round}`, pendingId: pending.id }, now, [], true, policy.restSeconds);
      }
    }
    expect(items.map(item => values[item.id!].completedSets)).toEqual([[round], [round]]);
  }
  expect(timers).toBe(2);
  expect(values.a.version).toBe(3);
});
it('a escolha individual de qualquer integrante impede a marcação conjunta de quatro exercícios', () => {
  const members = ['a', 'b', 'c', 'd'].map(id => ({ ...member(id), combination: null, groupCompletionMode: 'individual' as 'individual' | 'together' | null }));
  for (const first of ['together', null] as const) {
    const mixed = members.map((item, index) => index ? item : { ...item, groupCompletionMode: first });
    expect(groupCompletionMode(mixed)).toBe('individual');
    expect(combinedExecutionControl(mixed)).toBe(false);
    expect(combinedExecutionControl([...mixed].reverse())).toBe(false);
  }
});
it('restaura o controle conjunto do treino principal sem agrupar as marcações da preparação ou de circuitos com intervalo', () => {
  const pair = [member('a'), member('b')];
  expect(combinedExecutionControl(pair)).toBe(true);
  expect(combinedExecutionControl(pair.map(item => ({ ...item, combination: null })))).toBe(true);
  expect(combinedExecutionControl(pair.map(item => ({ ...item, stage: 'preparation' })))).toBe(false);
  expect(combinedExecutionControl(pair.map(item => ({ ...item, stage: 'warmup' })))).toBe(false);
  expect(combinedExecutionControl(pair.map(item => ({ ...item, groupCompletionMode: 'individual' })))).toBe(false);
  expect(combinedExecutionControl([member('a', config('circuit')), member('b', config('circuit')), member('c', config('circuit'))].map(item => ({ ...item, groupCompletionMode: 'together' })))).toBe(false);
});
it('a marcação individual independe do descanso e preserva a compatibilidade dos grupos existentes',()=>{
  const members=Array.from({length:4},(_,i)=>({...member(String(i)),combination:null,groupCompletionMode:'individual' as const,series:[{sets:1,repetitions:'10',load:null,restSeconds:0}]}));
  expect(groupCompletionMode(members)).toBe('individual');expect(methodErrors(members)).toEqual([]);
  expect(groupCompletionMode(members.map(item=>({...item,groupCompletionMode:null})))).toBe('together');
  expect(groupCompletionMode([member('a',config('circuit'))])).toBe('individual');
  expect(methodErrors(members.map((item,i)=>({...item,groupCompletionMode:i?'individual':'together'})))).not.toEqual([]);
  expect(methodErrors([{...member('a',config('circuit')),groupCompletionMode:'together'}, {...member('b',config('circuit')),groupCompletionMode:'together'}, {...member('c',config('circuit')),groupCompletionMode:'together'}])).toEqual([]);
  const copy=copyPreparedWorkout({name:'Mobilidade',subtitle:'',instructions:'',exercises:members});expect(copy.exercises.every(item=>item.groupCompletionMode==='individual')).toBe(true);
  const separated=separateExercises(members,new Set(['group:group']));expect(separated.every(item=>item.groupCompletionMode===null)).toBe(true);
});

it.each([['bi-set', 2], ['tri-set', 3], ['circuit', 4]] as const)('executa %s na ordem, com intervalo e descanso de grupo', (method, count) => {
  const items = Array.from({ length: count }, (_, i) => member(String(i), config(method)));
  const values: Record<string, ExecutionProgress> = Object.fromEntries(items.map(item => [item.id!, progress()]));
  expect(methodErrors(items)).toEqual([]);
  let rests = 0;
  for (let series = 0; series < 3; series++) for (let index = 0; index < count; index++) {
    const item = items[index], policy = methodExecution(items, item, values)!;
    expect(policy.allowed).toBe(true);
    if (index + 1 < count) expect(methodExecution(items, items[index + 1], values)?.allowed).toBe(false);
    const previous = values[item.id!];
    let next = transitionExecution(item, previous, { action: 'start', version: previous.version, revision: 1, operationId: `start-${series}-${index}` }, 1000, [], true, policy.restSeconds);
    if (next.pending) {
      rests++;
      expect(next.pending.durationMs).toBe((index === count - 1 ? 60 : 15) * 1000);
      const paused = transitionExecution(item, next, { action: 'pause', version: next.version, revision: 1, operationId: `pause-${series}-${index}`, pendingId: next.pending.id }, 2000, [], true);
      expect(paused.pending?.pausedMs).toBeGreaterThan(0);
      next = transitionExecution(item, paused, { action: 'finish', version: paused.version, revision: 1, operationId: `finish-${series}-${index}`, pendingId: paused.pending!.id }, 90000, [], true);
    }
    expect(next.completedSets).toEqual([series + 1]); values[item.id!] = next;
  }
  expect(rests).toBe(method === 'circuit' ? (count - 1) * 3 + 2 : 2);
  expect(items.every(item => !methodExecution(items, item, values)?.allowed)).toBe(true);
});
it('recusa quantidades, séries e intervalos incompatíveis sem classificar grupos legados', () => {
  expect(combinationSchema.safeParse({ ...config(), internalRestSeconds: 10 }).success).toBe(false);
  expect(combinationSchema.safeParse({ ...config(), sets: -1 }).success).toBe(false);
  expect(methodErrors([member('a')])).not.toEqual([]);
  expect(methodErrors([member('a'), { ...member('b'), combination: null }])).not.toEqual([]);
  expect(methodErrors([member('a'), { ...member('b'), series: [{ sets: 2, repetitions: '10', load: null, restSeconds: 60 }] }])).not.toEqual([]);
  expect(workoutTemplateSchema.safeParse({ name: 'Inválido', exercises: [member('a'), member('b'), member('c')] }).success).toBe(false);
  const legacy = [member('a'), member('b')].map(item => ({ ...item, combination: undefined }));
  expect(methodErrors(legacy)).toEqual([]); expect(methodExecution(legacy, legacy[0], {})?.restSeconds).toBe(0);
});
it('combinação existente usa um descanso após o par e retoma uma rodada parcialmente registrada', () => {
  const items = [member('a'), member('b')].map((item,index) => ({ ...item, combination: null, exercise: { name: index ? 'Remada' : 'Supino' } as Prescription['exercise'] }));
  items[0].series[0].restSeconds = 30; items[1].series[0].restSeconds = 75;
  expect(combinationTitle(items)).toBe('Supino + Remada'); expect(combinationRestSeconds(items)).toBe(75);
  const values: Record<string, ExecutionProgress> = { a: progress(), b: progress() }; let rests = 0;
  for (let round = 0; round < 3; round++) {
    expect(combinationRound(items, values).map(item => item.id)).toEqual(['a','b']);
    for (const item of items) {
      const policy = methodExecution(items,item,values)!; expect(policy.allowed).toBe(true);
      const prior=values[item.id!]; let next=transitionExecution(item,prior,{action:'start',version:prior.version,revision:1,operationId:`old-${round}-${item.id}`},1000,[],false,policy.restSeconds);
      if(item.id==='a'){ expect(next.pending).toBeNull(); values.a=next; expect(combinationRound(items,values).map(value=>value.id)).toEqual(['b']); }
      if(next.pending){rests++;expect(next.pending.durationMs).toBe(75000);next=transitionExecution(item,next,{action:'finish',version:next.version,revision:1,operationId:`finish-${round}`,pendingId:next.pending.id},100000,[],false);}
      values[item.id!]=next;
    }
  }
  expect(rests).toBe(2);expect(combinationRound(items,values)).toEqual([]);expect(items.every(item=>item.combination===null)).toBe(true);
});
it('drop-set só confirma a série depois das etapas, é idempotente e pode desfazer a etapa', () => {
  const dropSet = dropSetSchema.parse({ stages: [{ repetitions: '10', load: 20 }, { repetitions: '8', load: 15, reductionPercent: 25 }, { repetitions: '6', load: 10 }] });
  const item = { ...member('drop'), groupId: null, combination: null, dropSet };
  expect(methodErrors([{ ...item, sets: 0, series: [] }])).toContain('Drop-set exige pelo menos uma série.');
  let value = progress();
  for (let stage = 0; stage < 3; stage++) {
    const command = { action: 'start' as const, revision: 1, version: value.version, operationId: `stage-${stage}` };
    value = transitionExecution(item, value, command, 1000, [], false);
    expect(transitionExecution(item, value, command, 1000, [], false)).toEqual(value);
    if (stage < 2) { expect(value.completedSets).toEqual([0]); expect(value.pending).toBeNull(); }
  }
  expect(value.pending).not.toBeNull();
  value = transitionExecution(item, value, { action: 'finish', revision: 1, version: value.version, operationId: 'finish-drop', pendingId: value.pending!.id }, 100000, [], false);
  expect(value.completedSets).toEqual([1]); expect(value.dropStage).toBe(0);
  value = transitionExecution(item, value, { action: 'start', revision: 1, version: value.version, operationId: 'stage-next' }, 100000, [], false);
  value = transitionExecution(item, value, { action: 'undo', revision: 1, version: value.version, operationId: 'undo-stage' }, 100000, [], false);
  expect(value.dropStage).toBe(0); expect(value.completedSets).toEqual([1]);
  expect(dropSetSchema.safeParse({ stages: [{ repetitions: '10', load: 20 }, { repetitions: '10', load: 25 }] }).success).toBe(false);
  expect(dropSetSchema.safeParse({ stages: [{ repetitions: '10', load: 20 }, { repetitions: '10', load: 10, reductionPercent: 25 }] }).success).toBe(false);
});
it('copiar e desfazer preservam prescrição; regras usam os valores atuais', () => {
  const items = [member('a'), member('b')];
  const source = { name: 'A', instructions: '', subtitle: '', exercises: items };
  const copy = copyPreparedWorkout(source); copy.exercises[0].combination!.restSeconds = 45;
  expect(source.exercises[0].combination!.restSeconds).toBe(60);
  const independent = separateExercises(items, new Set(['group:group']));
  expect(independent[0].combination).toBeNull(); expect(independent[0].series).toEqual(items[0].series);
  expect(combinationRules({ ...config(), sets: 4, restSeconds: 45 }, items).join(' ')).toContain('45 s');
  expect(combinationRules({ ...config(), sets: 4 }, items).join(' ')).toContain('4 séries');
});
