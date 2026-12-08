import { beforeAll, afterAll, it, expect } from 'vitest';
import request from 'supertest';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createDb } from '../../server/db';
import { createTestApp, provisionPersonal } from './fixtures';

const directory = mkdtempSync(path.join(tmpdir(), 'tapago-method-api-')), url = `file:${directory}/test.db`, db = createDb(url);
const app = createTestApp(db), teacher = request.agent(app), pupil = request.agent(app), foreign = request.agent(app);
const headers = { 'X-Requested-With': 'TaPago' };
let studentId: string, exercises: { id: string }[];
beforeAll(async () => {
  writeFileSync(path.join(directory, 'test.db'), '');
  execFileSync(process.execPath, [path.resolve('node_modules/prisma/build/index.js'), 'migrate', 'deploy'], { env: { ...process.env, PERSONAL_DATABASE_URL: url }, stdio: 'pipe' });
  const owner = await provisionPersonal(db, { name: 'Professor', email: 'method-owner@example.test', password: 'teste123' });
  await provisionPersonal(db, { name: 'Outro professor', email: 'method-foreign@example.test', password: 'teste123' });
  await teacher.post('/api/auth/login').set(headers).send({ email: owner.email, password: 'teste123' });
  await foreign.post('/api/auth/login').set(headers).send({ email: 'method-foreign@example.test', password: 'teste123' });
  const registration = await pupil.post('/api/auth/register').set(headers).send({ name: 'Aluno', email: 'method-pupil@example.test', password: 'teste123', role: 'student' });
  expect(registration.status, JSON.stringify(registration.body)).toBe(201); const account = registration.body.user;
  studentId = (await db.student.create({ data: { name: 'Aluno', personalId: owner.id, accountId: account.id, linkStatus: 'active', mainGoal: '', startDate: '2026-12-01' } })).id;
  exercises = [];
  for (const name of ['Supino', 'Remada', 'Prancha']) exercises.push((await teacher.post('/api/exercises').set(headers).send({ name, category: 'Força' })).body);
}, 60000);
afterAll(async () => { await db.$disconnect(); rmSync(directory, { recursive: true, force: true }); });
const prescription = (exerciseId: string) => ({ exerciseId, series: [{ sets: 2, repetitions: '10', load: 20, restSeconds: 90 }] });
it('persiste marcação individual sem descanso nos quatro exercícios e registra somente o membro clicado',async()=>{
  const members=Array.from({length:4},(_,i)=>({...prescription(exercises[i%exercises.length].id),groupId:'mobility',groupCompletionMode:'individual',series:[{sets:1,repetitions:'10',load:null,restSeconds:0}]}));
  const body={title:'Mobilidade individual',objective:'Mobilidade',difficulty:'Iniciante',startsAt:'2026-12-01',status:'ativo',workouts:[{name:'Mobilidade',exercises:members}]};
  const created=await teacher.post(`/api/students/${studentId}/workout-plans`).set(headers).send(body);expect(created.status,JSON.stringify(created.body)).toBe(201);
  const workout=created.body.workouts[0];expect(workout.exercises.every((item:any)=>item.groupCompletionMode==='individual')).toBe(true);
  const session=(await pupil.post(`/api/me/workouts/${workout.id}/start`).set(headers).send({requestId:'individual-mobility-start'})).body;
  const result=await pupil.post(`/api/me/workout-exercises/${workout.exercises[0].id}/execution`).set(headers).send({sessionId:session.id,revision:created.body.revision,action:'start',version:0,operationId:'individual-mobility-first'});
  expect(result.status).toBe(200);expect(result.body.progress.completedSets).toEqual([1]);expect(result.body.progress.pending).toBeNull();
  const state=(await pupil.get(`/api/me/workouts/${workout.id}/execution`)).body;expect(state.session.prescription.exercises.every((item:any)=>item.groupCompletionMode==='individual')).toBe(true);
  expect(state.progress[workout.exercises[1].id]?.completedSets??[0]).toEqual([0]);
  for(const item of workout.exercises.slice(1)){const marked=await pupil.post(`/api/me/workout-exercises/${item.id}/execution`).set(headers).send({sessionId:session.id,revision:created.body.revision,action:'start',version:0,operationId:'individual-'+item.id});expect(marked.status).toBe(200);expect(marked.body.progress.pending).toBeNull();}
  expect((await pupil.post(`/api/me/training-sessions/${session.id}/finalize`).set(headers).send({})).status).toBe(200);
  const invalid=await teacher.post('/api/workout-templates').set(headers).send({name:'Inconsistente',exercises:members.map((item,i)=>({...item,groupCompletionMode:i?'individual':'together'}))});expect(invalid.status).toBe(400);
  const template=await teacher.post('/api/workout-templates').set(headers).send({name:'Mobilidade modelo',exercises:members});expect(template.status).toBe(201);expect(template.body.exercises.every((item:any)=>item.groupCompletionMode==='individual')).toBe(true);
});

it('valida métodos no backend, preserva cópias e isola preferências por usuário', async () => {
  const combination = { method: 'bi-set', name: 'Bi-set A', sets: 2, restSeconds: 60, internalRestSeconds: 0 };
  const body = { name: 'Modelo', exercises: exercises.slice(0, 2).map(exercise => ({ ...prescription(exercise.id), groupId: 'pair', combination })) };
  expect((await teacher.post('/api/workout-templates').set(headers).send({ ...body, exercises: [body.exercises[0], { ...body.exercises[1], combination: { ...combination, sets: 3 } }] })).status).toBe(400);
  expect((await teacher.post('/api/workout-templates').set(headers).send({ ...body, exercises: body.exercises.map(item => ({ ...item, combination: { ...combination, internalRestSeconds: 30 } })) })).status).toBe(400);
  const template = await teacher.post('/api/workout-templates').set(headers).send(body); expect(template.status).toBe(201);
  expect((await foreign.put('/api/workout-templates/' + template.body.id).set(headers).send(body)).status).toBe(404);
  expect((await teacher.put('/api/editor-preferences').set(headers).send({ automaticTips: true, successNotifications: false })).status).toBe(200);
  expect((await foreign.get('/api/editor-preferences')).body.automaticTips).toBe(false);
  expect((await pupil.put('/api/editor-preferences').set(headers).send({ automaticTips: false })).status).toBe(403);
});

it.each([['bi-set', 2, 0], ['tri-set', 3, 0], ['circuit', 3, 10], ['combined', 2, 0]] as const)('executa %s com ordem validada e sem descanso final redundante', async (method, size, internalRestSeconds) => {
  const combination = { method, name: method, sets: 2, restSeconds: 60, internalRestSeconds };
  const response = await teacher.post(`/api/students/${studentId}/workout-plans`).set(headers).send({ title: method, objective: 'Força', difficulty: 'Iniciante', startsAt: '2026-12-01', status: 'ativo', workouts: [{ name: method, exercises: exercises.slice(0, size).map(exercise => ({ ...prescription(exercise.id), groupId: method, ...(method === 'combined' ? { series: [{ sets: 2, repetitions: '10', load: 20, restSeconds: 60 }] } : { combination }) })) }] });
  expect(response.status, JSON.stringify(response.body)).toBe(201);
  const workout = response.body.workouts[0], items = workout.exercises;
  const started = await pupil.post(`/api/me/workouts/${workout.id}/start`).set(headers).send({ requestId: 'start-' + method }); expect(started.status).toBe(200);
  const progress: Record<string, any> = {};
  const command = (item: any, action: string) => pupil.post(`/api/me/workout-exercises/${item.id}/execution`).set(headers).send({ sessionId: started.body.id, revision: response.body.revision, action, version: progress[item.id]?.version ?? 0, operationId: `${action}-${Math.random()}`, ...(progress[item.id]?.pending ? { pendingId: progress[item.id].pending.id } : {}) });
  expect((await command(items[1], 'start')).status).toBe(409);
  for (let series = 0; series < 2; series++) for (let index = 0; index < size; index++) {
    const item = items[index], result = await command(item, 'start'); expect(result.status, JSON.stringify(result.body)).toBe(200); progress[item.id] = result.body.progress;
    const expected = index < size - 1 ? internalRestSeconds : series === 0 ? 60 : 0;
    if (expected) { expect(progress[item.id].pending.durationMs).toBe(expected * 1000); const finished = await command(item, 'finish'); expect(finished.status).toBe(200); progress[item.id] = finished.body.progress; }
    else expect(progress[item.id].pending).toBeNull();
    expect(progress[item.id].completedSets).toEqual([series + 1]);
  }
  const state = await pupil.get(`/api/me/workouts/${workout.id}/execution`); expect(state.body.session.status).toBe('AWAITING_FINALIZATION');
  expect((await pupil.post(`/api/me/training-sessions/${started.body.id}/finalize`).set(headers).send({})).status).toBe(200);
});

it('drop-set persiste etapas intermediárias na sessão e só libera conclusão ao terminar', async () => {
  const dropSet = { stages: [{ repetitions: '10', load: 20 }, { repetitions: '8', load: 15, reductionPercent: 25 }] };
  const result = await teacher.post(`/api/students/${studentId}/workout-plans`).set(headers).send({ title: 'Drop', objective: 'Força', difficulty: 'Iniciante', startsAt: '2026-12-01', status: 'ativo', workouts: [{ name: 'Drop', exercises: [{ ...prescription(exercises[0].id), series: [{ sets: 1, repetitions: '10', load: 20, restSeconds: 0 }], dropSet }] }] });
  expect(result.status, JSON.stringify(result.body)).toBe(201);
  const workout = result.body.workouts[0], item = workout.exercises[0];
  const session = (await pupil.post(`/api/me/workouts/${workout.id}/start`).set(headers).send({ requestId: 'start-drop' })).body;
  const command = (version: number, operationId: string) => pupil.post(`/api/me/workout-exercises/${item.id}/execution`).set(headers).send({ sessionId: session.id, revision: result.body.revision, version, action: 'start', operationId });
  const first = await command(0, 'drop-stage-1'); expect(first.status).toBe(200);
  expect(first.body.progress.dropStage).toBe(1); expect(first.body.progress.completedSets).toEqual([0]); expect(first.body.progress.pending).toBeNull();
  expect((await command(0, 'drop-stage-1')).body.progress).toEqual(first.body.progress);
  const recovered = await pupil.get(`/api/me/workouts/${workout.id}/execution`); expect(recovered.body.progress[item.id].dropStage).toBe(1);
  expect((await pupil.post(`/api/me/training-sessions/${session.id}/finalize`).set(headers).send({})).status).toBe(409);
  const final = await command(first.body.progress.version, 'drop-stage-2'); expect(final.status).toBe(200); expect(final.body.progress.completedSets).toEqual([1]); expect(final.body.sessionStatus).toBe('AWAITING_FINALIZATION');
  expect((await pupil.post(`/api/me/training-sessions/${session.id}/finalize`).set(headers).send({})).status).toBe(200);
});
