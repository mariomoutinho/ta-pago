import { z } from 'zod';
import type { Prescription } from './workouts';
import { initialSeries } from './series';

export const combinationSchema = z.object({
  method: z.enum(['bi-set', 'tri-set', 'circuit', 'free']),
  name: z.string().trim().min(1).max(160),
  sets: z.number().int().min(1).max(100),
  restSeconds: z.number().int().min(0).max(3600),
  internalRestSeconds: z.number().int().min(0).max(3600),
}).strict().superRefine((value, ctx) => {
  if (['bi-set', 'tri-set'].includes(value.method) && value.internalRestSeconds !== 0) ctx.addIssue({ code: 'custom', path: ['internalRestSeconds'], message: 'Bi-set e tri-set não têm intervalo interno.' });
});
export const dropSetSchema = z.object({ stages: z.array(z.object({
  repetitions: z.string().trim().regex(/^\d+(?:\s*[-–]\s*\d+)?$/, 'Informe as repetições da etapa.'),
  load: z.number().finite().min(0).max(1000000),
  reductionPercent: z.number().finite().gt(0).lt(100).nullable().optional(),
}).strict()).min(2).max(10) }).strict().superRefine((value, ctx) => {
  value.stages.forEach((stage, index) => {
    if (!index) return;
    const previous = value.stages[index - 1].load;
    if (stage.load >= previous) ctx.addIssue({ code: 'custom', path: ['stages', index, 'load'], message: 'Cada etapa deve reduzir a carga anterior.' });
    if (stage.reductionPercent != null && Math.abs(stage.load - previous * (1 - stage.reductionPercent / 100)) > 0.011) ctx.addIssue({ code: 'custom', path: ['stages', index, 'reductionPercent'], message: 'O percentual deve corresponder à carga reduzida.' });
  });
});
export const editorPreferencesSchema = z.object({
  automaticTips: z.boolean().default(false), contextualSummaries: z.boolean().default(true),
  suggestions: z.boolean().default(true), successNotifications: z.boolean().default(true),
}).strict();
export type Combination = z.infer<typeof combinationSchema>;
export type DropSet = z.infer<typeof dropSetSchema>;
export const methodNames = { 'bi-set': 'Bi-set', 'tri-set': 'Tri-set', circuit: 'Circuito', free: 'Combinação livre' } as const;
export const totalSets = (item: Pick<Prescription, 'series' | 'sets'>) => item.series.length ? item.series.reduce((n, row) => n + row.sets, 0) : item.sets ?? 1;

/** Grupos antigos permanecem sem classificação; nenhuma inferência pelo tamanho. */
export function methodErrors(items: Prescription[]): string[] {
  const errors: string[] = [];
  const groups = new Map<string, Prescription[]>();
  for (const item of items) {
    if (item.groupId) groups.set(item.groupId, [...(groups.get(item.groupId) ?? []), item]);
    if (item.combination && !item.groupId) errors.push('A configuração da combinação exige um grupo.');
    if (item.groupCompletionMode && !item.groupId) errors.push('A marcação da combinação exige um grupo.');
    if (item.dropSet && item.groupId) errors.push('Drop-set deve pertencer a um exercício individual.');
    if (item.dropSet && totalSets(item) < 1) errors.push('Drop-set exige pelo menos uma série.');
    if (item.combination && (!item.series.length && !item.repetitions && item.durationSeconds == null || item.series.some(row => !row.repetitions && (!row.type || row.type.startsWith('repetitions')) && !(row.type === 'repetitions-time' && (row.durationSeconds ?? 0) > 0)))) errors.push('Preencha a prescrição de todos os exercícios.');
  }
  for (const members of groups.values()) {
    if (members.some(item => (item.stage ?? 'main') !== (members[0].stage ?? 'main'))) errors.push('Todos os exercícios da combinação devem pertencer à mesma etapa.');
    if (members.some(item => (item.groupCompletionMode ?? null) !== (members[0].groupCompletionMode ?? null))) errors.push('A marcação deve ser a mesma em todos os exercícios do grupo.');
    const config = members.find(item => item.combination)?.combination;
    if (!config) continue;
    if (members.some(item => JSON.stringify(item.combination) !== JSON.stringify(config))) errors.push('A configuração do grupo deve ser consistente em todos os membros.');
    const expected = config.method === 'bi-set' ? 2 : config.method === 'tri-set' ? 3 : null;
    if (expected ? members.length !== expected : members.length < (config.method === 'free' ? 2 : 3)) errors.push(`${methodNames[config.method]} exige ${expected ?? (config.method === 'free' ? 'pelo menos 2' : 'pelo menos 3')} exercícios.`);
    if (config.method !== 'free' && members.some(item => totalSets(item) !== config.sets)) errors.push('Revise as séries individuais: a quantidade deve coincidir com a combinação.');
  }
  return [...new Set(errors)];
}
export function combinationRules(config: Combination, items: Prescription[]) {
  return [
    ...items.map((item, index) => `${index + 1}. ${item.exercise?.name ?? 'Exercício'}`),
    config.internalRestSeconds ? `Intervalo entre exercícios: ${config.internalRestSeconds} s.` : 'Sem intervalo entre exercícios.',
    `Descanso após a série combinada: ${config.restSeconds} s.`,
    `Complete ${config.sets} ${config.sets === 1 ? 'série' : 'séries'}.`,
    'Após a última série, avance sem descanso adicional automático.',
  ];
}
type Progress = Record<string, { completedSets: number[]; dropStage?: number; pending?: {next:number[]} | null } | null | undefined>;
const key = (item: Prescription) => item.id ?? item.clientId ?? '';
const completed = (item: Prescription, progress: Progress) => (progress[key(item)]?.completedSets ?? []).reduce((n, count) => n + count, 0);
export const combinationTitle = (items: Prescription[]) => items.map(item => item.exercise?.name ?? 'Exercício indisponível').join(' + ');
export type GroupCompletionMode = 'individual' | 'together';
/** A escolha explícita independe do descanso; grupos antigos mantêm o comportamento anterior. */
export function groupCompletionMode(items: Prescription[]): GroupCompletionMode {
  if (items.some(item => item.groupCompletionMode === 'individual')) return 'individual';
  return items[0]?.groupCompletionMode ?? (items[0]?.combination?.internalRestSeconds ? 'individual' : 'together');
}
/** A preparação é sempre individual; a marcação conjunta respeita a escolha e intervalo zero. */
export function combinedExecutionControl(items: Prescription[]) {
  return items.length > 1 && !!items[0].groupId && items.every(item => (item.stage ?? 'main') === 'main')
    && groupCompletionMode(items) === 'together' && !items.some(item => item.combination?.internalRestSeconds);
}
/** Bi-set explícito ou par legado com marcação conjunta; preparação continua individual. */
export function bisetUndoControl(items: Prescription[]) {
  return items.length === 2 && !!items[0].groupId && items.every(item => item.groupId === items[0].groupId && (item.stage ?? 'main') === 'main')
    && (items.every(item => item.combination?.method === 'bi-set') || items.every(item => !item.combination) && groupCompletionMode(items) === 'together');
}
/** Desfaz somente a rodada mais recente, inclusive quando ela ainda está incompleta. */
export function bisetUndoRound(items: Prescription[], progress: Progress) {
  const marked = (item: Prescription) => { const value=progress[key(item)];return (value?.pending?.next ?? value?.completedSets ?? []).reduce((sum,count)=>sum+count,0); };
  const maximum = Math.max(0, ...items.map(marked));
  return maximum ? items.filter(item => marked(item) === maximum).reverse() : [];
}
export function combinationRestSeconds(items: Prescription[], round = 0) {
  const last = items[items.length - 1];
  if (!last) return 0;
  if (last.combination) return last.combination.restSeconds;
  const rows = initialSeries(last); let offset = 0;
  const row = rows.find(value => { offset += value.sets; return round < offset; }) ?? rows[rows.length - 1];
  return row?.restSeconds ?? last.restSeconds ?? 0;
}
/** Membros ainda pendentes da rodada atual; permite retomar um registro parcial. */
export function combinationRound(items: Prescription[], progress: Progress) {
  const pending = items.filter(item => completed(item, progress) < totalSets(item));
  const minimum = Math.min(...pending.map(item => completed(item, progress)));
  return pending.filter(item => completed(item, progress) === minimum);
}
/** A mesma política controla a interface e a autorização do comando no servidor. */
export function methodExecution(items: Prescription[], item: Prescription, progress: Progress) {
  const config = item.combination;
  if (!item.groupId) return null;
  const members = items.filter(other => other.groupId === item.groupId);
  if (members.length < 2) return null;
  if (!config || config.method === 'free') {
    const round = combinationRound(members, progress), count = completed(item, progress);
    const hasNextRound = members.some(other => completed(other, progress) + (key(other) === key(item) ? 1 : 0) < totalSets(other));
    return { allowed: key(round[0] ?? members[0]) === key(item) && count < totalSets(item), nextId: key(round[0] ?? members[0]),
      restSeconds: key(round[round.length - 1] ?? members[0]) === key(item) ? (hasNextRound ? combinationRestSeconds(members, count) : 0) : config?.internalRestSeconds ?? 0 };
  }
  const minimum = Math.min(...members.map(other => completed(other, progress)));
  const active = members.find(other => completed(other, progress) === minimum);
  const index = members.findIndex(member=>key(member)===key(item)), count = completed(item, progress);
  return { allowed: !!active && key(active) === key(item) && count < config.sets, nextId: key(active ?? members[0]),
    restSeconds: index < members.length - 1 ? config.internalRestSeconds : count + 1 < config.sets ? config.restSeconds : 0 };
}
