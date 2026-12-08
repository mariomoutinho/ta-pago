import { beforeAll, afterAll, expect, it } from 'vitest';
import request from 'supertest';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createDb } from '../../server/db';
import { createTestApp, provisionPersonal } from './fixtures';
import { completeRemainingExecution } from '../../shared/student-execution';
import { prescriptionSchema } from '../../shared/workouts';
const folder=mkdtempSync(path.join(tmpdir(),'tapago-complete-all-')),url=`file:${folder}/test.db`,db=createDb(url),headers={'X-Requested-With':'TaPago'};
let now=Date.now(),ownerId:string,accountId:string,studentId:string,exerciseId:string;
const app=createTestApp(db,()=>now),pupil=request.agent(app),teacher=request.agent(app),foreign=request.agent(app);
beforeAll(async()=>{
  writeFileSync(path.join(folder,'test.db'),'');execFileSync(process.execPath,[path.resolve('node_modules/prisma/build/index.js'),'migrate','deploy'],{env:{...process.env,PERSONAL_DATABASE_URL:url},stdio:'pipe'});
  const owner=await provisionPersonal(db,{name:'Professor conclusão',email:'complete-owner@example.test',password:'teste123'});ownerId=owner.id;
  await teacher.post('/api/auth/login').set(headers).send({email:owner.email,password:'teste123'});
  accountId=(await pupil.post('/api/auth/register').set(headers).send({name:'Aluno conclusão',email:'complete-pupil@example.test',password:'teste123',role:'student'})).body.user.id;
  await foreign.post('/api/auth/register').set(headers).send({name:'Outro aluno',email:'complete-foreign@example.test',password:'teste123',role:'student'});
  studentId=(await db.student.create({data:{personalId:ownerId,accountId,name:'Aluno sintético',startDate:'2026-01-01',mainGoal:'',linkStatus:'active'}})).id;
  exerciseId=(await db.exercise.create({data:{ownerId,muscleGroup:'',name:'Movimento sintético',category:'Musculação'}})).id;
});
afterAll(async()=>{await db.$disconnect();rmSync(folder,{recursive:true,force:true});});
async function fixture(){
  const active=await db.trainingSession.findUnique({where:{activeKey:accountId}});if(active)await pupil.post(`/api/me/training-sessions/${active.id}/abandon`).set(headers).send({});
  const row={sets:2,repetitions:'10',load:20,restSeconds:60};
  const result=await teacher.post(`/api/students/${studentId}/workout-plans`).set(headers).send({title:'Conclusão em lote',objective:'Treino',difficulty:'Iniciante',startsAt:'2026-01-01',status:'ativo',workouts:[{name:'Treino completo',exercises:[{exerciseId,series:[row,{...row,sets:1}]},...[0,1].map(()=>({exerciseId,groupId:'pair',combination:{method:'bi-set',name:'Par',sets:2,internalRestSeconds:0,restSeconds:60},series:[row]})),{exerciseId,stage:'preparation',series:[{...row,type:'repetitions-time',repetitions:'',durationSeconds:30}]},{exerciseId,dropSet:{stages:[{repetitions:'10',load:20},{repetitions:'8',load:15}]},series:[row]}]}]});
  expect(result.status,JSON.stringify(result.body)).toBe(201);const plan=result.body,workout=plan.workouts[0];
  const session=(await pupil.post(`/api/me/workouts/${workout.id}/start`).set(headers).send({requestId:'complete-'+workout.id})).body;
  return {plan,workout,session,endpoint:`/api/me/training-sessions/${session.id}/complete-remaining`};
}
it('completa tudo, preserva a série pendente e amostras reais, permite repetir e finaliza uma vez',async()=>{
  const {plan,workout,session,endpoint}=await fixture(),first=workout.exercises[0];
  await pupil.put(`/api/me/workout-exercises/${first.id}/loads`).set(headers).send({revision:plan.revision,loads:[32,28]});
  const partial=await pupil.post(`/api/me/workout-exercises/${first.id}/execution`).set(headers).send({sessionId:session.id,revision:plan.revision,version:0,action:'start',operationId:'manual-before-complete',repetitions:11});expect(partial.status).toBe(200);expect(partial.body.progress.pending).toBeTruthy();
  const completed=await pupil.post(endpoint).set(headers).send({revision:plan.revision});expect(completed.status).toBe(200);expect(completed.body.status).toBe('AWAITING_FINALIZATION');
  expect(completed.body.progress[first.id].completedSets).toEqual([2,1]);expect(completed.body.progress[first.id].loadSamples).toEqual([[32,null],[null]]);expect(completed.body.progress[first.id].repetitionSamples).toEqual([[11,null],[null]]);
  expect(Object.values(completed.body.progress).every((value:any)=>!value.pending&&!value.dropStage)).toBe(true);
  const repeated=await pupil.post(endpoint).set(headers).send({revision:plan.revision});expect(repeated.body.progress).toEqual(completed.body.progress);
  for(let index=0;index<2;index++)expect((await pupil.post(`/api/me/training-sessions/${session.id}/finalize`).set(headers).send({comment:''})).status).toBe(200);
  expect(await db.workoutCompletion.count({where:{sessionId:session.id}})).toBe(1);
});
it('completa sessão pausada sem contar o tempo de pausa como treino',async()=>{
  const {plan,session,endpoint}=await fixture();await pupil.post(`/api/me/training-sessions/${session.id}/pause`).set(headers).send({});now+=60000;
  const result=await pupil.post(endpoint).set(headers).send({revision:plan.revision});expect(result.status).toBe(200);expect(result.body.pausedSeconds).toBe(60);expect(result.body.pausedAt).toBeNull();
});
it('recusa outra conta e revisão alterada sem modificar progresso',async()=>{
  const {plan,session,endpoint}=await fixture();expect((await foreign.post(endpoint).set(headers).send({revision:plan.revision})).status).toBe(404);
  await db.workoutPlan.update({where:{id:plan.id},data:{revision:{increment:1}}});expect((await pupil.post(endpoint).set(headers).send({revision:plan.revision})).status).toBe(409);
  expect((await db.trainingSession.findUniqueOrThrow({where:{id:session.id}})).progress).toEqual({});
});
it('transição vazia completa somente os totais prescritos e é idempotente',()=>{
  const item={...prescriptionSchema.parse({exerciseId:'x',sets:3}),id:'x'},previous={prescription:'p',date:'2026-12-08',completedSets:[0],version:0};
  const done=completeRemainingExecution(item,previous);expect(done.completedSets).toEqual([3]);expect(done.loadSamples).toEqual([[null,null,null]]);expect(completeRemainingExecution(item,done)).toBe(done);
});
