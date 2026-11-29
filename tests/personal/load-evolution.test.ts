import { beforeAll, afterAll, it, expect } from 'vitest';
import request from 'supertest';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { DatabaseSync } from 'node:sqlite';
import { createDb } from '../../server/db';
import { createTestApp, provisionPersonal } from './fixtures';
import { captureLoadSamples, completionLoads, buildLoadHistory, loadSummary, loadComparison, periodPoints, executionSummary } from '../../shared/load-evolution';
import type { Prescription, WorkoutData } from '../../shared/workouts';
import { brazilToday } from '../../shared/notifications';

const item = { id: 'prescription', exerciseId: 'exercise', exercise: { id: 'exercise', name: 'Supino' }, series: [{ type: 'repetitions-load', sets: 3, repetitions: '10' }, { type: 'running', sets: 1 }], studentProgress: { date: '2026-11-29', loadSamples: [[8, 10, 9], [50]] } } as Prescription;
it('preserva amostras por série e desfaz a carga da série removida', () => {
  expect(captureLoadSamples([1], [2], [[8]], [10])).toEqual([[8, 10]]);
  expect(captureLoadSamples([2], [1], [[8, 10]], [99])).toEqual([[8]]);
  expect(captureLoadSamples([], [1, 1], [], [0, null])).toEqual([[0], [null]]);
});
it('usa maior carga realmente registrada, sem misturar corrida, prescrição ou outro dia', () => {
  expect(completionLoads([item], '2026-11-29')).toEqual([{ prescriptionId: 'prescription', exerciseId: 'exercise', name: 'Supino', mode: 'repetitions-load', load: 10 }]);
  expect(completionLoads([item], '2026-11-28')).toEqual([]);
  expect(completionLoads([{ ...item, studentProgress: null, load: 100 }], '2026-11-29')).toEqual([]);
});
it('trata decimais, aumento, redução, manutenção, zero e ausência sem inventar evolução', () => {
  const points = [8, 10, 7.5].map((load, i) => ({ load, date: `2026-11-${20 + i}`, completionId: String(i) }));
  expect(loadSummary(points.slice(0, 2)).percent).toBe(25);
  expect(loadComparison(points)).toEqual({ previous: 10, current: 7.5, delta: -2.5 });
  expect(loadComparison([...points, { ...points[2], completionId: '4' }]).delta).toBe(0);
  expect(loadSummary([{ ...points[0], load: 0 }, points[1]]).percent).toBeNull();
  expect(loadSummary(points.slice(0, 1)).percent).toBeNull();
  expect(loadSummary([])).toEqual({ initial: null, current: null, percent: null });
  expect(loadComparison(points.slice(0, 1)).previous).toBeNull();
});
it('aplica períodos de dias de calendário e associa histórico por IDs, incluindo zero', () => {
  const points = ['2026-08-30', '2026-09-01', '2026-10-31', '2026-11-29'].map((date, i) => ({ date, load: i, completionId: date }));
  expect(periodPoints(points, '30', '2026-11-29').map(p => p.date)).toEqual(['2026-10-31', '2026-11-29']);
  expect(periodPoints(points, '90', '2026-11-29')).toHaveLength(3);
  expect(periodPoints(points, 'all', '2026-11-29')).toHaveLength(4);
  const history = buildLoadHistory({ id: 'workout', exercises: [item] } as WorkoutData, [{ id: 'a', completedOn: '2026-11-29', loads: [{ prescriptionId: item.id, exerciseId: item.exerciseId, mode: 'repetitions-load', load: 0 }, { prescriptionId: 'other', exerciseId: 'other', mode: 'repetitions-load', load: 999 }] }]);
  expect(history.exercises[0].points[0].load).toBe(0);
  expect(history.exercises[0].points).toHaveLength(1);
  expect(executionSummary({ name: 'Treino', subtitle: '', instructions: '', exercises: [], executionSummary: { count: 45, lastDate: '2026-11-29' } })).toEqual({ count: 45, lastDate: '2026-11-29' });
});
it('migração preserva conclusões anteriores e não cria cargas para elas', () => {
  const db = new DatabaseSync(':memory:');
  db.exec("CREATE TABLE WorkoutCompletion (id TEXT PRIMARY KEY, completedOn TEXT); INSERT INTO WorkoutCompletion VALUES ('old','2026-11-01');");
  db.exec(readFileSync('prisma/migrations/20261129120000_workout_load_history/migration.sql', 'utf8'));
  expect(db.prepare('SELECT * FROM WorkoutCompletion').get()).toEqual({ id: 'old', completedOn: '2026-11-01', loads: '[]' });
  db.close();
});

const folder = mkdtempSync(path.join(tmpdir(), 'tapago-load-evolution-')), url = `file:${folder}/test.db`, db = createDb(url);
const app = createTestApp(db), pupil = request.agent(app), stranger = request.agent(app), teacher = request.agent(app);
const headers = { 'X-Requested-With': 'TaPago' };
let plan: any, workout: any, prescription: any;
beforeAll(async () => {
  writeFileSync(path.join(folder, 'test.db'), '');
  execFileSync(process.execPath, [path.resolve('node_modules/prisma/build/index.js'), 'migrate', 'deploy'], { env: { ...process.env, PERSONAL_DATABASE_URL: url }, stdio: 'pipe' });
  const owner = await provisionPersonal(db, { name: 'Professor teste', email: 'load-teacher@example.test', password: 'teste123' });
  const account = (await pupil.post('/api/auth/register').set(headers).send({ name: 'Aluno teste', email: 'load-student@example.test', password: 'teste123', role: 'student' })).body.user;
  await stranger.post('/api/auth/register').set(headers).send({ name: 'Outro aluno', email: 'load-stranger@example.test', password: 'teste123', role: 'student' });
  await teacher.post('/api/auth/login').set(headers).send({ email: owner.email, password: 'teste123' });
  const student = await db.student.create({ data: { personalId: owner.id, accountId: account.id, linkStatus: 'active', name: 'Aluno teste', mainGoal: '', startDate: '2026-11-29' } });
  const exercise = await db.exercise.create({ data: { ownerId: owner.id, name: 'Supino', category: 'Musculação', muscleGroup: 'Peitoral' } });
  plan = await db.workoutPlan.create({ data: { studentId: student.id, title: 'Rotina teste', objective: '', difficulty: 'Iniciante', startsAt: '2026-11-01', status: 'ativo', publishedAt: new Date(), workouts: { create: { name: 'Treino teste', orderIndex: 0, exercises: { create: { exerciseId: exercise.id, orderIndex: 0, series: [{ type: 'repetitions-load', sets: 2, repetitions: '10', load: 99 }], load: 99 } } } } }, include: { workouts: { include: { exercises: true } } } });
  workout = plan.workouts[0]; prescription = workout.exercises[0];
});
afterAll(async () => { await db.$disconnect(); rmSync(folder, { recursive: true, force: true }); });
it('salva cargas executadas com undo, preserva snapshot e isola aluno/treino/sessão', async () => {
  const loads = (value: number) => pupil.put(`/api/me/workout-exercises/${prescription.id}/loads`).set(headers).send({ revision: 1, loads: [value] });
  const session = (await pupil.post(`/api/me/workouts/${workout.id}/start`).set(headers).send({ requestId: 'load-evolution-session' })).body;
  let previousCount = 0;
  const progress = (version: number, count: number) => { const action = count > previousCount ? 'start' : 'undo'; previousCount = count; return pupil.post(`/api/me/workout-exercises/${prescription.id}/execution`).set(headers).send({ sessionId: session.id, revision: 1, version, action, operationId: `load-operation-${version}` }); };
  expect((await loads(8)).status).toBe(200); expect((await progress(0, 1)).status).toBe(200);
  await loads(10); await progress(1, 2); await progress(2, 1); await loads(9); await progress(3, 2);
  const completion = await pupil.post(`/api/me/training-sessions/${session.id}/finalize`).set(headers).send({});
  expect(completion.status).toBe(200); expect((await db.workoutCompletion.findFirstOrThrow({ where: { sessionId: session.id } })).loads).toMatchObject([{ load: 9 }]);
  await loads(50);
  expect((await pupil.post(`/api/me/training-sessions/${session.id}/finalize`).set(headers).send({})).body.id).toBe(completion.body.id);
  expect(await db.workoutCompletion.count()).toBe(1);
  const endpoint = `/api/me/workouts/${workout.id}/load-history`;
  expect((await pupil.get(endpoint)).body.exercises[0].points[0]).toMatchObject({ date: brazilToday(), load: 9 });
  expect((await stranger.get(endpoint)).status).toBe(404);
  expect((await teacher.get(endpoint)).status).toBe(403);
  expect((await request(app).get(endpoint)).status).toBe(401);
  expect((await pupil.get('/api/me/workouts/missing/load-history')).status).toBe(404);
  expect((await pupil.put(`/api/me/workout-exercises/${prescription.id}/progress`).set(headers).send({ revision: 1, version: 4, completedSets: [2], loadSamples: [[1000]] })).status).toBe(409);
  const plans = (await pupil.get('/api/me/workout-plans')).body;
  expect(plans[0].workouts[0].executionSummary).toEqual({ count: 1, lastDate: brazilToday() });
});
it('histórico antigo não usa carga prescrita e o total não é limitado às últimas 30 sessões', async () => {
  for (let day = 1; day <= 31; day++) await db.workoutCompletion.create({ data: { workoutId: workout.id, completedOn: `2026-10-${String(day).padStart(2, '0')}` } });
  const plans = (await pupil.get('/api/me/workout-plans')).body;
  expect(plans[0].workouts[0].completions).toHaveLength(30);
  expect(plans[0].workouts[0].executionSummary.count).toBe(32);
  expect((await pupil.get(`/api/me/workouts/${workout.id}/load-history`)).body.exercises[0].points).toHaveLength(1);
});
