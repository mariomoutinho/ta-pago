import { beforeAll, afterAll, it, expect } from 'vitest';
import request from 'supertest';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createDb } from '../../server/db';
import { createTestApp, provisionPersonal } from './fixtures';
import { localTrainingDate, recommendWorkout } from '../../shared/training-session';
import { calendarCells } from '../../shared/student-calendar';

const folder = mkdtempSync(path.join(tmpdir(),'tapago-sessions-')), url = `file:${folder}/test.db`, db = createDb(url);
let now = +new Date('2026-11-30T02:30:00Z'), plans: any[], pupil: ReturnType<typeof request.agent>, other: ReturnType<typeof request.agent>, teacher: ReturnType<typeof request.agent>;
const app = createTestApp(db,() => now), headers = { 'X-Requested-With': 'TaPago' };
beforeAll(async () => {
  writeFileSync(path.join(folder,'test.db'),''); execFileSync(process.execPath,[path.resolve('node_modules/prisma/build/index.js'),'migrate','deploy'],{ env: { ...process.env,PERSONAL_DATABASE_URL: url },stdio: 'pipe' });
  const owner = await provisionPersonal(db,{ name: 'Professor sessões',email: 'sessions-owner@example.test',password: 'teste123' });
  pupil = request.agent(app); other = request.agent(app); teacher = request.agent(app);
  const account = (await pupil.post('/api/auth/register').set(headers).send({ name: 'Aluno sessões',email: 'sessions-student@example.test',password: 'teste123',role: 'student' })).body.user;
  await other.post('/api/auth/register').set(headers).send({ name: 'Outro',email: 'sessions-other@example.test',password: 'teste123',role: 'student' });
  await teacher.post('/api/auth/login').set(headers).send({ email: owner.email,password: 'teste123' });
  const student = await db.student.create({ data: { personalId: owner.id,accountId: account.id,name: 'Aluno',startDate: '2026-06-01',mainGoal: '',linkStatus: 'active' } });
  const exercise = await db.exercise.create({ data: { ownerId: owner.id,name: 'Supino registrado',category: 'Musculação',muscleGroup: 'Peito' } });
  plans = [];
  for (const title of ['ABC','Outro plano']) plans.push(await db.workoutPlan.create({ data: { studentId: student.id,title,objective: '',difficulty: '',startsAt: '2026-06-01',status: 'ativo',publishedAt: new Date(),workouts: { create: ['A','B','C'].map((name,orderIndex) => ({ name: title+' '+name,orderIndex,exercises: { create: { exerciseId: exercise.id,orderIndex: 0,series: [{ sets: 2,repetitions: '8-12',restSeconds: 60 }],restSeconds: 0 } } })) } },include: { workouts: { orderBy: { orderIndex: 'asc' },include: { exercises: true } } } }));
});
afterAll(async () => { await db.$disconnect(); rmSync(folder,{ recursive: true,force: true }); });

it('calendário do professor acompanha o aluno, isola fichas e revoga o acesso', async () => {
  const student = await db.student.findUniqueOrThrow({ where: { id: plans[0].studentId } });
  const endpoint = `/api/students/${student.id}/workout-calendar?month=2026-04`;
  await db.trainingSession.create({ data: { accountId: student.accountId!, requestId: 'attendance-completed', name: 'Caminhada', modality: 'Caminhada', status: 'COMPLETED', localDate: '2026-04-05', startedAt: new Date('2026-04-05T11:00:00Z'), endedAt: new Date('2026-04-05T11:30:00Z'), durationSeconds: 1800, prescription: {}, progress: {} } });
  await db.workoutCompletion.create({ data: { workoutId: plans[0].workouts[0].id, completedOn: '2026-04-05', loads: [] } });
  const expected = (await pupil.get('/api/me/workout-calendar?month=2026-04')).body;
  const actual = await teacher.get(endpoint);
  expect(actual.status).toBe(200);
  expect(actual.body.days).toEqual(expected.days.map(({ date, count }: any) => ({ date, count })));
  expect(actual.body.total).toBe(2);
  expect((await other.get(endpoint)).status).toBeGreaterThanOrEqual(400);
  expect((await teacher.get(endpoint.replace('2026-04', '2026-13'))).status).toBe(400);
  const foreign = await provisionPersonal(db, { name: 'Professor externo', email: 'calendar-foreign@example.test', password: 'teste123' });
  const stranger = request.agent(app);
  await stranger.post('/api/auth/login').set(headers).send({ email: foreign.email, password: 'teste123' });
  expect((await stranger.get(endpoint)).status).toBe(404);
  const unlinked = await db.student.create({ data: { personalId: student.personalId, name: 'Sem conta', startDate: '2026-04-01', mainGoal: '' } });
  await db.trackingRecord.create({ data: { studentId: unlinked.id, kind: 'training', date: '2026-04-06', data: { status: 'realizado' } } });
  await db.trackingRecord.create({ data: { studentId: unlinked.id, kind: 'training', date: '2026-04-07', data: { status: 'ausente' } } });
  expect((await teacher.get(`/api/students/${unlinked.id}/workout-calendar?month=2026-04`)).body).toEqual({ month: '2026-04', total: 1, days: [{ date: '2026-04-06', count: 1 }] });
  await db.student.update({ where: { id: unlinked.id }, data: { linkStatus: 'ended' } });
  expect((await teacher.get(`/api/students/${unlinked.id}/workout-calendar?month=2026-04`)).status).toBe(404);
  await db.workoutCompletion.deleteMany({ where: { completedOn: '2026-04-05' } });
  await db.trainingSession.deleteMany({ where: { requestId: 'attendance-completed' } });
});
const post = (url: string,data = {}) => pupil.post('/api'+url).set(headers).send(data);
const edit = (id: string, data: object) => pupil.put(`/api/me/training-sessions/${id}`).set(headers).send(data);

const recommendation = async () => (await pupil.get('/api/me/workout-recommendation')).body.recommendations.find((p: any) => p.planId === plans[0].id).workout.id;
const start = async (workout: any,requestId = `start-${now}-${Math.random()}`) => { const r = await post(`/me/workouts/${workout.id}/start`,{ requestId }); expect(r.status,JSON.stringify(r.body)).toBe(200); return r.body; };
async function series(workout: any, session: any, action: string, progress: any = null, id = `series-${Math.random()}`, extra = {}) {
  const r = await post(`/me/workout-exercises/${workout.exercises[0].id}/execution`,{ sessionId: session.id,revision: 1,version: progress?.version ?? 0,action,operationId: id,...(progress?.pending ? { pendingId: progress.pending.id } : {}),...extra }); expect(r.status,JSON.stringify(r.body)).toBe(200); return r.body.progress;
}
async function complete(workout: any) { const s = await start(workout); let p = await series(workout,s,'start',null,undefined,{ repetitions: 10 }); p = await series(workout,s,'finish',p); await series(workout,s,'start',p,undefined,{ repetitions: 12 }); const r = await post(`/me/training-sessions/${s.id}/finalize`,{ comment: 'Registro desta sessão' }); expect(r.status,JSON.stringify(r.body)).toBe(200); return s; }

it('domínio: A–N, ausência, duplicação, treino único, ordem arbitrária e mês bissexto',() => {
  const ids = ['first','second','third'];
  const event = (id: string,workoutId: string,completedOn = '2026-11-01') => ({ id,workoutId,completedOn,createdAt: completedOn+'T12:00:00Z' });
  expect(recommendWorkout(ids,[])?.workoutId).toBe('first');
  const events = [event('1','first'),event('2','first','2026-11-10'),event('3','complementary','2026-11-30')];
  expect(recommendWorkout(ids,events)?.workoutId).toBe('second');
  expect(recommendWorkout(ids,[...events,event('4','second','2026-12-01'),event('4','second','2026-12-01')])?.workoutId).toBe('third');
  expect(recommendWorkout(ids,[event('1','first'),event('2','second'),event('3','third')])).toEqual({ workoutId: 'first',cycles: 1 });
  expect(recommendWorkout(['only'],[event('1','only')])).toEqual({ workoutId: 'only',cycles: 1 });
  expect(recommendWorkout([],[])).toBeNull(); expect(calendarCells('2028-02').filter(Boolean)).toHaveLength(29);
  expect(localTrainingDate(new Date('2026-11-30T02:30:00Z'))).toBe('2026-11-29');
});
it('sessão explícita, idempotência, pausa independente, meia-noite, snapshots e múltiplas execuções',async () => {
  const [a,b,c] = plans[0].workouts;
  expect(await recommendation()).toBe(a.id);
  expect((await post(`/me/workout-exercises/${a.exercises[0].id}/execution`,{ revision: 1,version: 0,action: 'start',operationId: 'before-start' })).status).toBe(409);
  const s = await start(a,'same-start-request'); expect((await start(a,'same-start-request')).id).toBe(s.id);
  expect((await post(`/me/workouts/${b.id}/start`,{ requestId: 'other-start-request' })).status).toBe(409);
  expect((await post(`/me/training-sessions/${s.id}/finalize`)).status).toBe(409);
  await pupil.put(`/api/me/workout-exercises/${a.exercises[0].id}/loads`).set(headers).send({ revision: 1,loads: [12.5] });
  let p = await series(a,s,'start',null,undefined,{ repetitions: 10 }); expect(p.completedSets).toEqual([0]);
  now += 17000; expect((await post(`/me/training-sessions/${s.id}/pause`)).status).toBe(200);
  let read = (await pupil.get(`/api/me/workouts/${a.id}/execution`)).body; expect(read.session.status).toBe('PAUSED'); expect(read.active.pending.pausedMs).toBe(43000);
  now += 3600000; await post(`/me/training-sessions/${s.id}/resume`);
  read = (await pupil.get(`/api/me/workouts/${a.id}/execution`)).body; p = read.progress[a.exercises[0].id]; expect(p.pending.deadline).toBe(now+43000);
  expect(p.version).toBe(3);
  expect((await post(`/me/workout-exercises/${a.exercises[0].id}/execution`,{sessionId:s.id,revision:1,version:1,operationId:'obsolete-finish-before-pause',action:'finish',pendingId:p.pending.id})).status).toBe(409);
  p = await series(a,s,'finish',p,'finish-confirmed'); expect(p.completedSets).toEqual([1]); expect(p.loadSamples).toEqual([[12.5]]);
  p = await series(a,s,'start',p,'final-set-command',{ repetitions: 12 }); expect(p.completedSets).toEqual([2]);
  expect((await pupil.get(`/api/me/workouts/${a.id}/execution`)).body.session.status).toBe('AWAITING_FINALIZATION');
  expect(await db.workoutCompletion.count()).toBe(0); expect(await recommendation()).toBe(a.id);
  await series(a,s,'start',{ version: p.version-1 },'final-set-command',{ repetitions: 12 });
  const final = await post(`/me/training-sessions/${s.id}/finalize`,{ comment: 'Concluído' }); expect(final.status,JSON.stringify(final.body)).toBe(200);
  expect((await post(`/me/training-sessions/${s.id}/finalize`,{ comment: 'Não sobrescrever' })).status).toBe(200);
  expect(await db.workoutCompletion.count()).toBe(1); expect(await recommendation()).toBe(b.id);
  const saved = await db.workoutCompletion.findFirstOrThrow(); expect(saved.completedOn).toBe('2026-11-29'); expect((saved.sessionSnapshot as any).exercises[0].sets.map((set: any) => set.repetitions)).toEqual([10,12]); expect(final.body.durationSeconds).toBe(17);
  expect((await pupil.get(`/api/me/workouts/${a.id}/execution`)).body.progress).toEqual({});
  await complete(a); expect(await recommendation()).toBe(b.id); // repetição fora da sequência
  const abandoned = await start(b); await post(`/me/training-sessions/${abandoned.id}/abandon`); expect(await recommendation()).toBe(b.id);
  const activity = await post('/me/training-sessions',{ requestId: 'complementary-run',name: 'Corrida fictícia de teste',modality: 'Corrida',startedAt: '2026-11-29T18:00:00-03:00',durationSeconds: 1800 }); expect(activity.status).toBe(200); expect(await recommendation()).toBe(b.id);
  const calendar = await pupil.get('/api/me/workout-calendar?month=2026-11'); expect(calendar.body.total).toBe(3); expect(calendar.body.days.find((d: any) => d.date === '2026-11-29').count).toBe(2);
  const details = await pupil.get('/api/me/workout-calendar/day?date=2026-11-29'); expect(details.body).toHaveLength(2);
  expect((await other.get(`/api/me/training-sessions/${s.id}`)).status).toBe(404); expect((await teacher.get(`/api/me/training-sessions/${s.id}`)).status).toBe(403);
  await complete(b); expect(await recommendation()).toBe(c.id); await complete(c); expect(await recommendation()).toBe(a.id);
  now += 4*86400000; expect(await recommendation()).toBe(a.id);
  const independent = (await pupil.get('/api/me/workout-recommendation')).body.recommendations.find((p: any) => p.planId === plans[1].id); expect(independent.workout.id).toBe(plans[1].workouts[0].id);
});
it('reconciliação preserva ID após reordenação e escolhe primeiro disponível após remoção; legado inicializa em ordem',async () => {
  const [a,b,c] = plans[0].workouts;
  await db.workout.update({ where: { id: c.id },data: { orderIndex: -1 } }); expect(await recommendation()).toBe(a.id);
  await db.workout.update({ where: { id: a.id },data: { deletedAt: new Date() } }); expect(await recommendation()).toBe(c.id);
  const legacy = plans[1]; await db.workoutCompletion.create({ data: { workoutId: legacy.workouts[0].id,completedOn: '2026-06-01' } });
  await db.workoutPlan.update({ where: { id: legacy.id },data: { sequenceState: { nextWorkoutId: legacy.workouts[0].id,processed: [],cycles: 0 } } });
  const values = (await pupil.get('/api/me/workout-recommendation')).body.recommendations; expect(values.find((p: any) => p.planId === legacy.id).workout.id).toBe(legacy.workouts[1].id);
});
it('adota progresso anterior sem perder descanso e protege início e finalização simultâneos',async () => {
  const workout = plans[1].workouts[2], item = workout.exercises[0], date = localTrainingDate(now);
  await db.workoutExercise.update({ where: { id: item.id },data: { studentProgress: { prescription: createHash('sha256').update(JSON.stringify([item.series,item.sets,item.exerciseId])).digest('hex'),date,completedSets: [1],version: 3,loadSamples: [[8]],pending: { id: 'legacy-pending',row: 0,next: [2],load: 9,repetitions: 10,durationMs: 60000,deadline: now+30000,pausedMs: 30000,kind: 'series' } } } });
  const value = (await pupil.get(`/api/me/workouts/${workout.id}/execution`)).body;
  expect(value.session.startedAt).toBeNull(); expect(value.progress[item.id].completedSets).toEqual([1]); expect(value.active.pending.pausedMs).toBe(30000);
  await series(workout,value.session,'finish',value.progress[item.id]);
  const finals = await Promise.all([post(`/me/training-sessions/${value.session.id}/finalize`),post(`/me/training-sessions/${value.session.id}/finalize`)]); expect(finals.map(r => r.status)).toEqual([200,200]);
  expect(await db.workoutCompletion.count({ where: { sessionId: value.session.id } })).toBe(1);
  const starts = await Promise.all([post(`/me/workouts/${workout.id}/start`,{ requestId: 'concurrent-start-1' }),post(`/me/workouts/${workout.id}/start`,{ requestId: 'concurrent-start-2' })]); expect(starts.map(r => r.status)).toEqual([200,200]); expect(starts[0].body.id).toBe(starts[1].body.id);
  await post(`/me/training-sessions/${starts[0].body.id}/abandon`);
  const longPause = await start(workout);
  await post(`/me/training-sessions/${longPause.id}/pause`); now += 35*86400000;
  const resumed = await post(`/me/training-sessions/${longPause.id}/resume`); expect(resumed.status).toBe(200); expect(resumed.body.pausedSeconds).toBe(35*86400);
  await post(`/me/training-sessions/${longPause.id}/abandon`);
});

it('edita atividade concluída, move a data e protege propriedade e campos imutáveis', async () => {
  const created = await post('/me/training-sessions', { requestId: 'activity-edit-fixture', name: 'Antes', modality: 'Corrida', startedAt: '2026-10-31T08:00:00-03:00', durationSeconds: 1800 });
  const id = created.body.id, initialCount = await db.trainingSession.count();
  expect((await other.put(`/api/me/training-sessions/${id}`).set(headers).send({ name: 'Invasão' })).status).toBe(404);
  expect((await teacher.put(`/api/me/training-sessions/${id}`).set(headers).send({ name: 'Professor' })).status).toBe(403);
  for (const data of [{ status: 'ABANDONED' }, { accountId: 'outro' }, { durationSeconds: -10 }, { name: '' }, { startedAt: '2099-01-01T08:00:00Z' }, {}]) expect((await edit(id, data)).status).toBe(400);
  const result = await edit(id, { name: 'Caminhada corrigida', modality: 'Caminhada', startedAt: '2026-11-01T22:30:00-03:00', durationSeconds: 2400, comment: 'Observação corrigida' });
  expect(result.status, JSON.stringify(result.body)).toBe(200);
  expect(result.body).toMatchObject({ id, name: 'Caminhada corrigida', localDate: '2026-11-01', durationSeconds: 2400, comment: 'Observação corrigida', endedAt: '2026-11-02T02:10:00.000Z' });
  expect(await db.trainingSession.count()).toBe(initialCount);
  expect((await pupil.get('/api/me/workout-calendar/day?date=2026-10-31')).body.some((s: any) => s.id === id)).toBe(false);
  expect((await pupil.get('/api/me/workout-calendar/day?date=2026-11-01')).body.some((s: any) => s.id === id)).toBe(true);
});

it('habilita edição e fotografias de conclusão antiga sem duplicar calendário, sequência ou snapshot', async () => {
  const w = plans[1].workouts[1];
  const c = await db.workoutCompletion.create({ data: { workoutId: w.id, completedOn: '2026-05-02', loads: [{ fixture: 8 }], sessionSnapshot: { fixture: 'preservar', exercises: [] } } });
  const before = await db.workoutPlan.findUniqueOrThrow({ where: { id: plans[1].id } });
  const count = (await pupil.get('/api/me/workout-calendar?month=2026-05')).body.total;
  expect((await other.post(`/api/me/training-sessions/from-completion/${c.id}`).set(headers).send({})).status).toBe(404);
  const conversions = await Promise.all([post(`/me/training-sessions/from-completion/${c.id}`), post(`/me/training-sessions/from-completion/${c.id}`)]);
  expect(conversions.map(r => r.status)).toEqual([200, 200]);
  expect(conversions[0].body.id).toBe(conversions[1].body.id);
  const id = conversions[0].body.id;
  expect(conversions[0].body.startedAt).toBeNull();
  expect((await edit(id, { durationSeconds: 1200 })).status).toBe(400);
  expect((await edit(id, { name: 'Treino corrigido', comment: 'Nota do aluno' })).status).toBe(200);
  const after = await db.workoutCompletion.findUniqueOrThrow({ where: { id: c.id } });
  expect({ ...after, sessionId: null }).toEqual(c);
  expect((await db.workoutPlan.findUniqueOrThrow({ where: { id: plans[1].id } })).sequenceState).toEqual(before.sequenceState);
  expect((await pupil.get('/api/me/workout-calendar?month=2026-05')).body.total).toBe(count);
  const detail = (await pupil.get(`/api/me/training-sessions/${id}`)).body;
  expect(detail).toMatchObject({ startedAt: null, durationSeconds: null, name: 'Treino corrigido', editableComment: 'Nota do aluno', sessionSnapshot: c.sessionSnapshot });
});
it('excluir atividade compartilhada remove conclusão e recalcula sequência sem apagar outra sessão', async () => {
  await pupil.put('/api/social/profile').set(headers).send({});
  const student = await db.student.findUniqueOrThrow({ where: { id: plans[0].studentId } });
  const plan = await db.workoutPlan.create({ data: { studentId: student.id, title: 'Plano exclusão', objective: '', difficulty: '', startsAt: '2026-01-01', status: 'ativo', publishedAt: new Date(), workouts: { create: [{ name: 'Exclusão A', orderIndex: 0 }, { name: 'Exclusão B', orderIndex: 1 }] } }, include: { workouts: { orderBy: { orderIndex: 'asc' } } } });
  const session = await db.trainingSession.create({ data: { accountId: student.accountId!, requestId: 'delete-completed-workout', workoutId: plan.workouts[0].id, planId: plan.id, name: 'Exclusão A', status: 'COMPLETED', localDate: '2026-02-02', startedAt: new Date('2026-02-02T11:00:00Z'), prescription: { exercises: [] }, progress: {} } });
  await db.workoutCompletion.create({ data: { sessionId: session.id, workoutId: plan.workouts[0].id, completedOn: '2026-02-02', loads: [] } });
  const next = async () => (await pupil.get('/api/me/workout-recommendation')).body.recommendations.find((p:any) => p.planId === plan.id).workout.id;
  expect(await next()).toBe(plan.workouts[1].id);
  const post = await pupil.post('/api/social/posts').set(headers).send({ requestId: 'delete-completed-post', caption: 'Registro removível', modality: 'Musculação', sessionId: session.id });
  expect(post.status).toBe(200);
  const before = await db.trainingSession.count({ where: { accountId: student.accountId!, status: 'COMPLETED' } });
  const removed = await pupil.delete(`/api/social/posts/${post.body.id}`).set(headers).send({ confirm: true, deleteFromCalendar: true });
  expect(removed.status, JSON.stringify(removed.body)).toBe(200);
  expect(removed.body.calendarRemoved).toBe(true);
  expect(await db.workoutCompletion.count({ where: { sessionId: session.id } })).toBe(0);
  expect(await db.trainingSession.count({ where: { accountId: student.accountId!, status: 'COMPLETED' } })).toBe(before - 1);
  expect(await next()).toBe(plan.workouts[0].id);
});

it('exclui pelo calendário sem depender de publicação e exige propriedade e confirmação', async () => {
  const created = await post('/me/training-sessions', { requestId: 'calendar-only-removal', name: 'Atividade sem feed', modality: 'Corrida', startedAt: '2026-02-03T08:00:00-03:00', durationSeconds: 1800 });
  expect(created.status).toBe(200);
  const endpoint = `/api/me/training-sessions/${created.body.id}`;
  expect((await pupil.delete(endpoint).set(headers).send({})).status).toBe(400);
  expect((await other.delete(endpoint).set(headers).send({ confirm: true })).status).toBe(404);
  expect((await teacher.delete(endpoint).set(headers).send({ confirm: true })).status).toBe(403);
  const initial = (await pupil.get('/api/me/workout-calendar?month=2026-02')).body.total;
  expect((await pupil.delete(endpoint).set(headers).send({ confirm: true })).status).toBe(200);
  expect((await pupil.get('/api/me/workout-calendar?month=2026-02')).body.total).toBe(initial - 1);
  expect((await pupil.get('/api/me/workout-calendar/day?date=2026-02-03')).body).toEqual([]);
  expect((await pupil.delete(endpoint).set(headers).send({ confirm: true })).status).toBe(200);
});
