import 'dotenv/config';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { Db } from '../db';
import { createDb } from '../db';
import { reconcileSequence } from '../training-sessions';
import { localTrainingDate } from '../../shared/training-session';
import { validWorkoutJpeg } from '../../shared/workout-photo';

export const sessionFixture = 'fixture:ronaldo-sessions:v1';
const key = (studentId: string,kind: string) => 'session_fixture_'+createHash('sha256').update(sessionFixture+studentId+kind).digest('hex').slice(0,30);
export async function seedRonaldoSessions(db: Db, options: { studentId: string; accountId: string; confirmedTestProfile: boolean; photo: Uint8Array; today?: string; withActive?: boolean }) {
  if (!options.confirmedTestProfile || !validWorkoutJpeg(options.photo)) throw new Error('Confirme o perfil de testes e forneça a imagem identificada como fixture.');
  const student = await db.student.findFirst({ where: { id: options.studentId,accountId: options.accountId,name: 'Ronaldo',linkStatus: 'active',account: { role: 'student' } } });
  if (!student) throw new Error('Perfil local Ronaldo de testes não encontrado.');
  const today = options.today ?? localTrainingDate(Date.now()), month = today.slice(0,7);
  const plan = await db.workoutPlan.findFirst({ where: { studentId: student.id,id: { startsWith: 'abc_test_' } },include: { workouts: { where: { deletedAt: null },orderBy: { orderIndex: 'asc' } } } });
  if (!plan) throw new Error('A rotina ABC de testes deve existir antes deste complemento.');
  return db.$transaction(async tx => {
    const before = await tx.workoutCompletion.count({ where: { workout: { planId: plan.id } } });
    const completions = await tx.workoutCompletion.findMany({ where: { workout: { planId: plan.id },completedOn: { gte: month+'-01',lt: today },id: { startsWith: 'abc_test_' } },orderBy: { completedOn: 'asc' },take: 5,include: { workout: true } });
    const result = [];
    for (let i=0;i<completions.length;i++) {
      const record = completions[i], id = key(student.id,'legacy:'+record.id);
      // A conclusão original e seu snapshot permanecem intactos; só acrescentamos o vínculo opcional.
      const session = await tx.trainingSession.upsert({ where: { id },update: {},create: { id,accountId: options.accountId,workoutId: record.workoutId,planId: plan.id,requestId: id,status: 'COMPLETED',name: record.workout.name,localDate: record.completedOn,startedAt: record.createdAt,endedAt: record.createdAt,durationSeconds: null,prescription: { exercises: [],legacyStartUnknown: true,fixture: sessionFixture },comment: 'Registro fotográfico FICTÍCIO de testes. Imagem ilustrativa identificada como fixture.' } });
      if (!record.sessionId) await tx.workoutCompletion.update({ where: { id: record.id },data: { sessionId: session.id } });
      else if (record.sessionId !== session.id) throw new Error('Conclusão já associada a outra sessão.');
      const count = [0,1,2,3,5][i];
      for (let photo=0;photo<count;photo++) await tx.trainingSessionPhoto.upsert({ where: { sessionId_requestId: { sessionId: id,requestId: `fixture-photo-${photo}` } },update: {},create: { sessionId: id,requestId: `fixture-photo-${photo}`,image: new Uint8Array(options.photo),thumbnail: new Uint8Array(options.photo) } });
      if (i>=3) for (let j=0;j<i-2;j++) { const activityId = key(student.id,`activity:${i}:${j}`), startedAt = new Date(`${record.completedOn}T${j ? '23' : '21'}:00:00Z`); await tx.trainingSession.upsert({ where: { id: activityId },update: {},create: { id: activityId,accountId: options.accountId,requestId: activityId,status: 'COMPLETED',modality: j ? 'Alongamento' : 'Aeróbico',name: j ? 'Alongamento — FICTÍCIO' : 'Corrida na esteira — FICTÍCIO',localDate: record.completedOn,startedAt,endedAt: new Date(+startedAt+1800000),durationSeconds: 1800,comment: 'Atividade complementar fictícia para validar o calendário.',prescription: { exercises: [],fixture: sessionFixture } } }); }
      result.push({ date: record.completedOn,photos: count,activities: i>=3 ? i-1 : 1 });
    }
    const abandonedId = key(student.id,'abandoned');
    await tx.trainingSession.upsert({ where: { id: abandonedId },update: {},create: { id: abandonedId,accountId: options.accountId,workoutId: plan.workouts[0].id,planId: plan.id,requestId: abandonedId,status: 'ABANDONED',name: plan.workouts[0].name,localDate: today,startedAt: new Date(today+'T10:00:00-03:00'),endedAt: new Date(today+'T10:10:00-03:00'),prescription: { exercises: [],fixture: sessionFixture },comment: 'Sessão abandonada FICTÍCIA, excluída dos totais e da sequência.' } });
    const sequence = await reconcileSequence(tx,plan.id);
    let activeFixtureId: string | null = null;
    if (options.withActive && sequence.workout) {
      const id = key(student.id,'active'), previous = await tx.trainingSession.findUnique({ where: { id } });
      if (!previous && !await tx.trainingSession.findUnique({ where: { activeKey: options.accountId } })) {
        const workout = await tx.workout.findUniqueOrThrow({ where: { id: sequence.workout.id },include: { exercises: { where: { deletedAt:null },orderBy:{orderIndex:'asc'},include:{exercise:true} } } });
        const progress = Object.fromEntries(workout.exercises.slice(0,4).map(item=>[item.id,{ prescription:createHash('sha256').update(JSON.stringify([item.series,item.sets,item.exerciseId])).digest('hex'),date:today,version:1,completedSets:[1],loadSamples:[[null]],repetitionSamples:[[10]] }]));
        await tx.trainingSession.create({ data: { id,accountId:options.accountId,activeKey:options.accountId,requestId:id,workoutId:workout.id,planId:plan.id,name:workout.name,status:'PAUSED',startedAt:new Date(today+'T08:00:00-03:00'),pausedAt:new Date(today+'T08:05:00-03:00'),localDate:today,revision:plan.revision,progress,prescription:{name:workout.name,instructions:workout.instructions,fixture:sessionFixture,exercises:workout.exercises.map(item=>({...item,studentProgress:null}))} as any,comment:'Sessão pausada FICTÍCIA para testar continuação.' } });
      }
      const active = await tx.trainingSession.findUnique({ where:{id} }); if(active?.activeKey)activeFixtureId=id;
    }
    if (before !== await tx.workoutCompletion.count({ where: { workout: { planId: plan.id } } })) throw new Error('O complemento não pode alterar a quantidade histórica de musculação.');
    return { fixture: sessionFixture,planId: plan.id,preservedCompletions: before,days: result,recommendedWorkoutId: sequence.workout?.id,activeFixtureId };
  });
}
async function cli() {
  const args = process.argv.slice(2), value = (flag: string) => args[args.indexOf(flag)+1], url = process.env.PERSONAL_DATABASE_URL ?? 'file:./data/tapago.db';
  const target = path.resolve(url.replace(/^file:/,''));
  if (process.env.NODE_ENV === 'production' || !url.startsWith('file:') || !target.startsWith(path.resolve('data')+path.sep) || !args.includes('--confirm-test-profile') || !args.includes('--student') || !args.includes('--account')) throw new Error('Use somente SQLite local data/ e --student ID --account ID --confirm-test-profile.');
  const backup = path.resolve('data',`ronaldo-sessions-backup-${Date.now()}.db`), sqlite = new DatabaseSync(target); sqlite.prepare('VACUUM INTO ?').run(backup); sqlite.close();
  const db = createDb(url); try { console.log(JSON.stringify({ backup,result: await seedRonaldoSessions(db,{ studentId: value('--student'),accountId: value('--account'),confirmedTestProfile: true,withActive:args.includes('--with-active'),photo: readFileSync('tests/fixtures/training-session-photo.jpg') }) },null,2)); } finally { await db.$disconnect(); }
}
if (process.argv[1] && /[\\/]ronaldo-sessions\.ts$/.test(process.argv[1])) void cli().catch(e => { console.error(e.message);process.exitCode=1; });
