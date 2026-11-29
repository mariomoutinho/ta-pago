import { createHash } from 'node:crypto';
import path from 'node:path';
import { mkdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { createDb, type Db } from '../db';
import { brazilToday } from '../../shared/notifications';
import { completionLoads } from '../../shared/load-evolution';
import type { SessionSnapshot } from '../../shared/workout-sessions';
import type { Prescription } from '../../shared/workouts';

export const scenario = 'fixture:ronaldo-abc:v1';
export const scenarioLabel = 'Cenário fictício de testes ABC v1';
const key = (...parts: string[]) => 'abc_test_' + createHash('sha256').update([scenario, ...parts].join(':')).digest('hex').slice(0, 32);
const normalize = (name: string) => name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const dateAt = (today: string, offset: number) => { const d = new Date(today + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + offset); return d.toISOString().slice(0, 10); };
type Main = [name: string, muscle: string, start: number | null, end: number | null, transition: number, alias?: string];
const mobility = [
  ['Circundução de ombros', 'Rotação torácica em quatro apoios', 'Extensão torácica', 'Mobilidade escapular na parede'],
  ['Mobilidade de ombros com bastão', 'Deslizamento de braços na parede', 'Rotação torácica em decúbito lateral', 'Extensão torácica'],
  ['Mobilidade de tornozelo com avanço do joelho', 'Rotação de quadril na posição 90/90', 'Mobilidade dinâmica de flexores do quadril', 'Mobilidade dinâmica de adutores'],
];
const main: Main[][] = [
  [['Puxada frontal na polia', 'Costas', 25, 40, 90], ['Remada baixa na polia', 'Costas', 25, 40, 90, 'Remada Sentada Triângulo'], ['Remada unilateral com halter', 'Costas', 10, 18, 90], ['Rosca direta com barra', 'Bíceps', 10, 17.5, 60], ['Rosca martelo com halteres', 'Bíceps', 6, 10, 60], ['Abdominal na polia', 'Abdômen', 15, 25, 60], ['Abdominal reverso', 'Abdômen', null, null, 0]],
  [['Supino reto com barra', 'Peito', 20, 35, 90], ['Supino inclinado com halteres', 'Peito', 8, 14, 90, 'Supino Inclinado com Hálteres'], ['Crucifixo na máquina', 'Peito', 15, 25, 90, 'Crucifixo Máquina'], ['Tríceps na polia com corda', 'Tríceps', 15, 25, 60, 'Tríceps Corda'], ['Tríceps francês com halter', 'Tríceps', 6, 10, 60], ['Desenvolvimento com halteres', 'Ombros', 6, 10, 90], ['Elevação lateral com halteres', 'Ombros', 4, 7, 0, 'Elevação Lateral']],
  [['Agachamento no Smith', 'Quadríceps', 20, 40, 90], ['Leg press 45 graus', 'Quadríceps', 60, 100, 90], ['Cadeira extensora', 'Quadríceps', 20, 35, 90], ['Stiff com halteres', 'Posteriores de coxa', 8, 16, 90], ['Mesa flexora', 'Posteriores de coxa', 15, 25, 60], ['Elevação pélvica na máquina', 'Glúteos', 25, 45, 90], ['Cadeira abdutora', 'Glúteos', 20, 35, 0]],
];
const titles = ['Treino A — Costas, Bíceps e Abdômen', 'Treino B — Peito, Tríceps e Ombros', 'Treino C — Membros Inferiores'];
type Options = { studentId: string; accountId: string; confirmedTestProfile: boolean; today?: string; remove?: boolean };

export async function seedRonaldo(db: Db, options: Options) {
  if (!options.confirmedTestProfile) throw new Error('Confirme explicitamente que o perfil é de testes.');
  const student = await db.student.findUnique({ where: { id: options.studentId }, include: { account: true } });
  if (!student || normalize(student.name) !== 'ronaldo' || student.accountId !== options.accountId || student.account?.role !== 'student' || student.linkStatus !== 'active') throw new Error('Perfil Ronaldo/conta/vínculo não corresponde ao alvo confirmado.');
  const today = options.today ?? brazilToday(), planId = key(student.id, 'plan');
  const existing = await db.workoutPlan.findUnique({ where: { id: planId } });
  if (existing && (existing.studentId !== student.id || ![scenario, scenarioLabel].some(marker => existing.instructions.includes(marker)))) throw new Error('Colisão com dados fora do cenário.');
  if (options.remove) {
    // Plano com ID e marcador próprios; nunca remove planos anteriores do aluno.
    await db.$transaction(async tx => {
      if (existing) {
        for (let w = 0; w < 3; w++) {
          const workoutId = key(student.id, 'workout', String(w));
          const sessions = await tx.workoutCompletion.findMany({ where: { workoutId } });
          const ids = sessions.filter(session => session.id === key(student.id, 'completion', `${w}:${session.completedOn}`)).map(session => session.id);
          await tx.workoutFeedback.deleteMany({ where: { workoutId, requestId: { in: ids } } });
          await tx.workoutCompletion.deleteMany({ where: { id: { in: ids }, workoutId } });
        }
        // Execuções posteriores pelo aplicativo não pertencem ao seed.
        const remaining = await tx.workout.count({ where: { planId, OR: [{ completions: { some: {} } }, { feedbacks: { some: {} } }, { trainingSessions: { some: {} } }] } });
        if (!remaining) await tx.workoutPlan.delete({ where: { id: planId } });
      }
      const ids = [...mobility.flat(), ...main.flat().map(row => row[0])].map(name => key(student.id, 'exercise', name));
      await tx.exercise.deleteMany({ where: { id: { in: ids }, ownerId: student.personalId, notes: scenario, prescriptions: { none: {} }, alternatives: { none: {} } } });
    });
    return { scenario, removedPlan: !!existing && !await db.workoutPlan.findUnique({ where: { id: planId } }) };
  }
  const library = await db.exercise.findMany({ where: { ownerId: student.personalId, status: 'ativo' }, orderBy: { createdAt: 'asc' } });
  const monday = new Date(today + 'T12:00:00Z'); monday.setUTCDate(monday.getUTCDate() - (monday.getUTCDay() + 6) % 7 - 25 * 7);
  const start = monday.toISOString().slice(0, 10);
  return db.$transaction(async tx => {
    const findExercise = async (name: string, muscleGroup: string, category: string, alias?: string) => {
      const found = library.find(e => normalize(e.name) === normalize(name) || (!!alias && normalize(e.name) === normalize(alias)));
      if (found) return found;
      const id = key(student.id, 'exercise', name);
      const exercise = await tx.exercise.upsert({ where: { id }, update: {}, create: { id, ownerId: student.personalId, name, muscleGroup, category, notes: scenario } });
      library.push(exercise); return exercise;
    };
    const instructions = `${scenarioLabel}. Frequência: 3 sessões semanais. A: segunda; B: quarta; C: sexta. Carga por halter nos halteres; total na barra/Smith, sem contar o equipamento; carga indicada nas máquinas. Não representa recomendação de treinamento.`;
    await tx.workoutPlan.upsert({ where: { id: planId }, update: existing?.instructions.includes(scenario) ? { instructions } : {}, create: { id: planId, studentId: student.id, title: 'Hipertrofia — Treinamento ABC', objective: 'Hipertrofia muscular', difficulty: 'Intermediário', startsAt: start, status: 'ativo', publishedAt: new Date(start + 'T12:00:00Z'), instructions } });
    const results = [];
    for (let w = 0; w < 3; w++) {
      const workoutId = key(student.id, 'workout', String(w));
      const oldWorkout = await tx.workout.findUnique({ where: { id: workoutId } });
      const workoutInstructions = `${scenarioLabel}. Mobilidade: uma rodada combinada, sem descanso. Respeite a orientação do professor.`;
      await tx.workout.upsert({ where: { id: workoutId }, update: oldWorkout?.instructions.includes(scenario) ? { instructions: workoutInstructions } : {}, create: { id: workoutId, planId, name: titles[w], subtitle: '7 exercícios principais · 4 mobilidades', orderIndex: w, instructions: workoutInstructions } });
      const prescriptions: Prescription[] = [];
      for (let i = 0; i < 11; i++) {
        const isMobility = i < 4, spec = isMobility ? null : main[w][i - 4];
        const exercise = await findExercise(isMobility ? mobility[w][i] : spec![0], isMobility ? 'Mobilidade' : spec![1], isMobility ? 'Mobilidade' : 'Musculação', spec?.[5]);
        const loaded = !!spec && spec[2] !== null;
        const item = await tx.workoutExercise.upsert({ where: { id: key(student.id, 'prescription', `${w}:${i}`) }, update: {}, create: {
          id: key(student.id, 'prescription', `${w}:${i}`), workoutId, exerciseId: exercise.id, orderIndex: i,
          groupId: isMobility ? key(student.id, 'mobility', String(w)) : null,
          restSeconds: isMobility ? 0 : spec![4],
          series: [{ type: loaded ? 'repetitions-load' : 'repetitions-time', sets: isMobility ? 1 : 3, repetitions: isMobility ? '10' : '8-12', load: loaded ? spec![3] : null, restSeconds: isMobility ? 0 : 60 }],
          notes: isMobility ? '10 repetições controladas por lado, quando aplicável. Sem carga e sem descanso.' : loaded ? /halter/i.test(exercise.name) ? 'Carga por halter.' : /barra|smith/i.test(exercise.name) ? 'Carga total adicionada, sem contar o equipamento.' : 'Carga indicada no equipamento.' : 'Peso corporal, sem carga externa.',
        } });
        prescriptions.push({ ...item, exercise } as unknown as Prescription);
      }
      let count = 0;
      for (let week = 0; week < 26; week++) {
        // 11 ausências em 78 horários; mudanças ocasionais para o dia seguinte.
        if ((week * 3 + w) % 7 === 3) continue;
        const shifted = (week + w) % 8 === 4 ? 1 : 0;
        const date = dateAt(start, week * 7 + w * 2 + shifted);
        if (date > today) continue;
        const completionId = key(student.id, 'completion', `${w}:${date}`);
        const snapshot: SessionSnapshot = { version: 1, exercises: [] };
        const completed = prescriptions.map((item, i) => {
          const spec = i < 4 ? null : main[w][i - 4], applicable = spec?.[2] !== null && spec !== null;
          // Degraus, platôs, deloads e recuperação; os últimos pares variam por exercício.
          let phase = Math.floor(week / 3) / 8;
          if ([7, 15, 22].includes(week)) phase = Math.max(0, phase - 0.15);
          const finalAdjust = week === 25 ? [-1, 0, 1, -1, 0, 1, 0][i - 4] ?? 0 : 0;
          const load = applicable ? Math.max(0.5, Math.round((spec![2]! + (spec![3]! - spec![2]!) * phase) * 2) / 2 + finalAdjust * 0.5) : null;
          const samples = Array.from({ length: i < 4 ? 1 : 3 }, (_, set) => load === null ? null : (week + i) % 4 === 0 && set === 0 ? Math.max(0.5, load - 0.5) : load);
          snapshot.exercises.push({ prescriptionId: item.id!, exerciseId: item.exerciseId, name: item.exercise!.name, sets: samples.map((value, set) => ({ repetitions: i < 4 ? 10 : 8 + (week + i + set) % 5, prescribedRepetitions: i < 4 ? '10' : '8-12', load: value })) });
          return { ...item, studentProgress: { prescription: scenario, date, version: 1, completedSets: [samples.length], loadSamples: [samples] } };
        });
        const loads = completionLoads(completed, date);
        const createdAt = new Date(date + 'T22:00:00Z');
        await tx.workoutCompletion.upsert({ where: { id: completionId }, update: {}, create: { id: completionId, workoutId, completedOn: date, createdAt, loads, sessionSnapshot: snapshot } });
        if (week % 3 !== 1) {
          const comments = ['Treino concluído sem dificuldades.', 'Consegui executar todas as séries com boa técnica.', 'A mobilidade ajudou na preparação para o treino.', 'Senti mais dificuldade nas últimas repetições.', 'Treino mais cansativo hoje.', 'Consegui completar todas as repetições previstas.'];
          await tx.workoutFeedback.upsert({ where: { workoutId_requestId: { workoutId, requestId: completionId } }, update: {}, create: { id: key(student.id, 'feedback', completionId), workoutId, completionId, requestId: completionId, createdAt, comment: comments[(week + w) % comments.length] } });
        }
        count++;
      }
      const sessions = await tx.workoutCompletion.findMany({ where: { workoutId }, include: { feedbacks: true }, orderBy: { completedOn: 'asc' } });
      results.push({ workoutId, name: titles[w], sessions: sessions.length, loadRecords: sessions.reduce((n, s) => n + (s.loads as unknown[]).length, 0), setRecords: sessions.reduce((n, s) => n + ((s.sessionSnapshot as unknown as SessionSnapshot)?.exercises ?? []).reduce((sum, e) => sum + e.sets.length, 0), 0), feedbacks: sessions.reduce((n, s) => n + s.feedbacks.length, 0), first: sessions[0]?.completedOn, last: sessions.at(-1)?.completedOn, scheduled: count });
    }
    return { scenario, planId, today, start, workouts: results };
  }, { timeout: 60000 });
}

async function cli() {
  const args = process.argv.slice(2), value = (flag: string) => args[args.indexOf(flag) + 1];
  const url = process.env.PERSONAL_DATABASE_URL ?? 'file:./data/tapago.db';
  // Exclusivamente SQLite dentro da pasta local data; jamais aponta para um servidor.
  const target = path.resolve(url.replace(/^file:/, '')), root = path.resolve('data');
  if (process.env.NODE_ENV === 'production' || !url.startsWith('file:') || !target.startsWith(root + path.sep) || !args.includes('--confirm-test-profile') || !args.includes('--student') || !args.includes('--account')) throw new Error('Use banco local data/, --student ID --account ID --confirm-test-profile; produção é proibida.');
  mkdirSync(root, { recursive: true });
  const backup = path.join(root, `ronaldo-abc-backup-${Date.now()}.db`), sqlite = new DatabaseSync(target);
  sqlite.prepare('VACUUM INTO ?').run(backup); sqlite.close();
  const db = createDb(url);
  try { console.log(JSON.stringify({ backup, result: await seedRonaldo(db, { studentId: value('--student'), accountId: value('--account'), confirmedTestProfile: true, remove: args.includes('--remove') }) }, null, 2)); }
  finally { await db.$disconnect(); }
}
if (process.argv[1] && /[\\/]ronaldo-abc\.ts$/.test(process.argv[1])) void cli().catch(error => { console.error(error.message); process.exitCode = 1; });
