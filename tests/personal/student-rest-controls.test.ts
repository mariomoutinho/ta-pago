import { beforeAll, afterAll, it, expect } from 'vitest';
import request from 'supertest';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createDb } from '../../server/db';
import { createTestApp, provisionPersonal } from './fixtures';
import { transitionExecution, pendingMilliseconds, type ExecutionProgress, type ExecutionCommand } from '../../shared/student-execution';
import type { Prescription } from '../../shared/workouts';
import { brazilToday } from '../../shared/notifications';

const item = { id: 'p', exerciseId: 'e', series: [{ sets: 3, repetitions: '8-12', restSeconds: 60 }], restSeconds: 90 } as Prescription;
const initial = (): ExecutionProgress => ({ prescription: 'signature', date: brazilToday(), completedSets: [0], loadSamples: [], version: 0 });
const step = (previous: ExecutionProgress, action: ExecutionCommand['action'], now = 1000, prescription = item) => transitionExecution(prescription, previous, { action, operationId: `${action}-operation-${previous.version}`, version: previous.version, revision: 1, ...(previous.pending ? { pendingId: previous.pending.id } : {}) }, now, [12.5], true);
it('série pendente não conta; pause/resume preservam milissegundos e finish confirma exatamente uma vez', () => {
  const start = step(initial(), 'start'); expect(start.completedSets).toEqual([0]); expect(start.loadSamples).toEqual([]);
  const pause = step(start, 'pause', 18000); expect(pause.pending?.pausedMs).toBe(43000); expect(pendingMilliseconds(pause.pending!, 100000)).toBe(43000);
  const resume = step(pause, 'resume', 100000); expect(resume.pending?.deadline).toBe(143000); expect(resume.completedSets).toEqual([0]);
  const confirmed = step(resume, 'finish', 143000); expect(confirmed.completedSets).toEqual([1]); expect(confirmed.loadSamples).toEqual([[12.5]]);
  expect(transitionExecution(item, confirmed, { action: 'finish', operationId: confirmed.lastOperation!, revision: 1, version: resume.version, pendingId: resume.pending!.id }, 144000, [99], true)).toEqual(confirmed);
});
it('cancelar durante contagem ou pausa não registra carga, undo reverte somente a última série confirmada', () => {
  for (const pause of [false, true]) { const start = step(initial(), 'start'), before = pause ? step(start, 'pause', 2000) : start; const cancel = step(before, 'cancel'); expect(cancel.completedSets).toEqual([0]); expect(cancel.loadSamples).toEqual([]); expect(cancel.pending).toBeNull(); }
  const confirmed = step(step(initial(), 'start'), 'finish'); const undone = step(confirmed, 'undo'); expect(undone.completedSets).toEqual([0]); expect(undone.loadSamples).toEqual([[]]);
  expect(() => step(undone, 'undo')).toThrow();
});
it('última série usa transição prescrita e zero confirma sem cronômetro; cliques e comandos obsoletos são rejeitados', () => {
  const progress = { ...initial(), completedSets: [2], loadSamples: [[8, 10]] };
  const transition = step(progress, 'start'); expect(transition.pending?.kind).toBe('exercise'); expect(transition.pending?.durationMs).toBe(90000); expect(transition.completedSets).toEqual([2]);
  const finished = step(transition, 'finish'); expect(finished.completedSets).toEqual([3]); expect(step(finished, 'undo').completedSets).toEqual([2]);
  const mobility = { ...item, restSeconds: 0, series: [{ sets: 1, repetitions: '10', type: 'repetitions-time', restSeconds: 0 }] } as Prescription;
  expect(step(initial(), 'start', 1000, mobility).completedSets).toEqual([1]); expect(step(initial(), 'start', 1000, mobility).pending).toBeNull();
  expect(() => step(transition, 'start')).toThrow();
  expect(() => transitionExecution(item, transition, { action: 'finish', version: 0, revision: 1, operationId: 'different-op', pendingId: transition.pending!.id }, 2000, [], true)).toThrow();
});

const folder = mkdtempSync(path.join(tmpdir(), 'tapago-rest-')), url = `file:${folder}/test.db`, db = createDb(url);
let now = Date.now(), workout: any, prescription: any, otherWorkout: any, pupil: ReturnType<typeof request.agent>, stranger: ReturnType<typeof request.agent>, teacher: ReturnType<typeof request.agent>;
const app = createTestApp(db, () => now), headers = { 'X-Requested-With': 'TaPago' };
beforeAll(async () => {
  writeFileSync(path.join(folder, 'test.db'), ''); execFileSync(process.execPath, [path.resolve('node_modules/prisma/build/index.js'), 'migrate', 'deploy'], { env: { ...process.env, PERSONAL_DATABASE_URL: url }, stdio: 'pipe' });
  const owner = await provisionPersonal(db, { name: 'Professor controles', email: 'rest-owner@example.test', password: 'teste123' });
  pupil = request.agent(app); stranger = request.agent(app); teacher = request.agent(app);
  const account = (await pupil.post('/api/auth/register').set(headers).send({ name: 'Aluno', email: 'rest-student@example.test', password: 'teste123', role: 'student' })).body.user;
  await stranger.post('/api/auth/register').set(headers).send({ name: 'Outro', email: 'rest-other@example.test', password: 'teste123', role: 'student' });
  await teacher.post('/api/auth/login').set(headers).send({ email: owner.email, password: 'teste123' });
  const student = await db.student.create({ data: { personalId: owner.id, accountId: account.id, name: 'Aluno', startDate: brazilToday(), mainGoal: '', linkStatus: 'active' } });
  const exercise = await db.exercise.create({ data: { ownerId: owner.id, name: 'Supino', category: 'Musculação', muscleGroup: 'Peito' } });
  const plan = await db.workoutPlan.create({ data: { studentId: student.id, title: 'Rotina controles', objective: '', difficulty: 'Intermediário', startsAt: brazilToday(), status: 'ativo', publishedAt: new Date(), workouts: { create: [0, 1].map(orderIndex => ({ name: 'Treino ' + orderIndex, orderIndex, exercises: { create: { exerciseId: exercise.id, orderIndex: 0, series: [{ sets: 2, repetitions: '10', restSeconds: 60 }], restSeconds: 90 } } })) } }, include: { workouts: { include: { exercises: true } } } });
  workout = plan.workouts[0]; otherWorkout = plan.workouts[1]; prescription = workout.exercises[0];
});
afterAll(async () => { await db.$disconnect(); rmSync(folder, { recursive: true, force: true }); });
it('API persiste pausa, congela carga da marcação, isola contas e impede duplicações e edição histórica', async () => {
  const session = (await pupil.post(`/api/me/workouts/${workout.id}/start`).set(headers).send({ requestId: 'rest-test-session-start' })).body;
  let progress: ExecutionProgress | null = null;
  const send = async (action: ExecutionCommand['action'], operationId = `${action}-${now}-${progress?.version ?? 0}`) => {
    const response = await pupil.post(`/api/me/workout-exercises/${prescription.id}/execution`).set(headers).send({ sessionId: session.id, revision: 1, version: progress?.version ?? 0, action, operationId, ...(progress?.pending ? { pendingId: progress.pending.id } : {}) });
    expect(response.status, JSON.stringify(response.body)).toBe(200); progress = response.body.progress; return response;
  };
  await pupil.put(`/api/me/workout-exercises/${prescription.id}/loads`).set(headers).send({ revision: 1, loads: [8] });
  await send('start'); expect(progress!.completedSets).toEqual([0]);
  expect((await pupil.post(`/api/me/workouts/${workout.id}/completion`).set(headers).send({})).status).toBe(409);
  expect((await pupil.post(`/api/me/workout-exercises/${otherWorkout.exercises[0].id}/execution`).set(headers).send({ action: 'start', version: 0, revision: 1, operationId: 'second-exercise' })).status).toBe(409);
  now += 17000; await send('pause'); expect(progress!.pending!.pausedMs).toBe(43000);
  const read = await pupil.get(`/api/me/workouts/${workout.id}/execution`); expect(read.body.progress[prescription.id].pending.pausedMs).toBe(43000); expect(read.body.completed).toBe(false);
  now += 60000; await send('resume'); expect(progress!.pending!.deadline).toBe(now + 43000);
  await pupil.put(`/api/me/workout-exercises/${prescription.id}/loads`).set(headers).send({ revision: 1, loads: [50] });
  const old = { ...progress! }, id = 'finish-the-first-set'; await send('finish', id); expect(progress!.loadSamples).toEqual([[8]]);
  const duplicate = await pupil.post(`/api/me/workout-exercises/${prescription.id}/execution`).set(headers).send({ sessionId: session.id, action: 'finish', version: old.version, revision: 1, operationId: id, pendingId: old.pending!.id }); expect(duplicate.body.progress).toEqual(progress);
  await send('undo'); expect(progress!.loadSamples).toEqual([[]]);
  await send('start'); await send('cancel'); expect(progress!.completedSets).toEqual([0]);
  await send('start'); await send('finish'); await send('start'); expect(progress!.pending).toBeNull(); expect(progress!.completedSets).toEqual([2]);
  const completion = await pupil.post(`/api/me/training-sessions/${session.id}/finalize`).set(headers).send({}); expect(completion.status).toBe(200); expect((await db.workoutCompletion.findFirstOrThrow({ where: { sessionId: session.id } })).loads).toMatchObject([{ load: 50 }]);
  expect((await pupil.post(`/api/me/workout-exercises/${prescription.id}/execution`).set(headers).send({ action: 'undo', version: progress!.version, revision: 1, operationId: 'undo-historical' })).status).toBe(409);
  expect((await stranger.get(`/api/me/workouts/${workout.id}/execution`)).status).toBe(404); expect((await teacher.get(`/api/me/workouts/${workout.id}/execution`)).status).toBe(403); expect((await request(app).get(`/api/me/workouts/${workout.id}/execution`)).status).toBe(401);
});
