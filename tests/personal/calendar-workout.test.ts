import { beforeAll, afterAll, expect, it } from 'vitest';
import request from 'supertest';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createDb } from '../../server/db';
import { createTestApp, provisionPersonal } from './fixtures';
const folder=mkdtempSync(path.join(tmpdir(),'tapago-calendar-workout-')),url=`file:${folder}/test.db`,db=createDb(url);
const app=createTestApp(db,()=>+new Date('2026-12-05T18:00:00Z')),headers={'X-Requested-With':'TaPago'};
const pupil=request.agent(app),other=request.agent(app);
let accountId:string,plan:any,ownerId:string;
beforeAll(async()=>{
  writeFileSync(path.join(folder,'test.db'),'');
  execFileSync(process.execPath,[path.resolve('node_modules/prisma/build/index.js'),'migrate','deploy'],{env:{...process.env,PERSONAL_DATABASE_URL:url},stdio:'pipe'});
  ownerId=(await provisionPersonal(db,{name:'Professor calendário',email:'calendar-owner@example.test',password:'teste123'})).id;
  accountId=(await pupil.post('/api/auth/register').set(headers).send({name:'Aluno calendário',email:'calendar-workout@example.test',password:'teste123',role:'student'})).body.user.id;
  await other.post('/api/auth/register').set(headers).send({name:'Outro aluno',email:'calendar-other@example.test',password:'teste123',role:'student'});
  await pupil.put('/api/social/profile').set(headers).send({});
  const student=await db.student.create({data:{personalId:ownerId,accountId,name:'Aluno calendário',mainGoal:'',startDate:'2026-01-01',linkStatus:'active'}});
  plan=await db.workoutPlan.create({data:{studentId:student.id,title:'Rotina ABC',objective:'',difficulty:'Iniciante',startsAt:'2026-01-01',status:'ativo',publishedAt:new Date(),workouts:{create:['A','B','C'].map((name,orderIndex)=>({name:'Treino '+name,orderIndex}))}},include:{workouts:{orderBy:{orderIndex:'asc'}}}});
});
afterAll(async()=>{await db.$disconnect();rmSync(folder,{recursive:true,force:true});});
const payload=(requestId:string,workoutId=plan.workouts[0].id,date='2026-12-04')=>({requestId,caption:'Treino realizado ontem',modality:'Musculação',visibility:'PUBLIC',shareToFeed:true,saveToCalendar:true,completedWorkout:{workoutId,startedAt:date+'T08:00:00-03:00',durationSeconds:3600}});
const post=(data:object)=>pupil.post('/api/social/posts').set(headers).send(data);
const edit=(id:string,data:object)=>pupil.put('/api/me/training-sessions/'+id).set(headers).send(data);
it('publica treino anterior, atualiza calendário e próximo treino sem fabricar séries',async()=>{
  const active=await db.trainingSession.create({data:{accountId,activeKey:accountId,requestId:'unrelated-active',name:'Sessão em andamento',workoutId:plan.workouts[2].id,planId:plan.id,localDate:'2026-12-05',startedAt:new Date('2026-12-05T11:00:00Z'),prescription:{exercises:[]}}});
  const result=await post(payload('calendar-yesterday'));
  expect(result.status,JSON.stringify(result.body)).toBe(200);
  expect(result.body).toMatchObject({activityDate:'2026-12-04',activityName:'Treino A'});
  const session=await db.trainingSession.findUniqueOrThrow({where:{id:result.body.sessionId}});
  expect(session).toMatchObject({workoutId:plan.workouts[0].id,planId:plan.id,localDate:'2026-12-04',status:'COMPLETED',activeKey:null,progress:{}});
  expect(session.prescription).toMatchObject({recordedFromCalendar:true});
  expect(await db.workoutCompletion.findUniqueOrThrow({where:{sessionId:session.id}})).toMatchObject({completedOn:'2026-12-04',loads:[],sessionSnapshot:null});
  expect((await db.trainingSession.findUniqueOrThrow({where:{id:active.id}})).activeKey).toBe(accountId);
  const recommendations=(await pupil.get('/api/me/workout-recommendation')).body;
  expect(recommendations.recommendations[0].workout.id).toBe(plan.workouts[1].id);
  const calendar=(await pupil.get('/api/me/workout-calendar?month=2026-12')).body;
  expect(calendar.days.find((d:any)=>d.date==='2026-12-04').count).toBe(1);
  expect(calendar.days.some((d:any)=>d.date==='2026-12-05')).toBe(false);
  expect((await post(payload('calendar-yesterday'))).body.id).toBe(result.body.id);
  expect((await post(payload('calendar-yesterday-duplicate'))).status).toBe(409);
  expect(await db.workoutCompletion.count({where:{workoutId:plan.workouts[0].id,completedOn:'2026-12-04'}})).toBe(1);
});
it('isola contas, rejeita futuro e faz rollback se a publicação falhar',async()=>{
  expect((await other.post('/api/social/posts').set(headers).send({...payload('calendar-foreign'),shareToFeed:false})).status).toBe(404);
  expect((await post(payload('calendar-future',plan.workouts[0].id,'2026-12-06'))).status).toBe(400);
  const invalid={...payload('calendar-photo-failure',plan.workouts[1].id,'2026-12-03'),media:[{assetId:'asset-inexistente'}]};
  expect((await post(invalid)).status).toBe(404);
  expect(await db.trainingSession.count({where:{requestId:'social:calendar-photo-failure'}})).toBe(0);
  expect(await db.workoutCompletion.count({where:{workoutId:plan.workouts[1].id,completedOn:'2026-12-03'}})).toBe(0);
  expect((await post({...payload('calendar-no-calendar',plan.workouts[1].id),saveToCalendar:false})).status).toBe(400);
  expect((await post({...payload('calendar-mixed',plan.workouts[1].id),sessionId:'outra-sessao'})).status).toBe(400);
});
it('reprocessa a sequência em ordem histórica e permite salvar sem publicar',async()=>{
  const student=await db.student.findFirstOrThrow({where:{accountId}});
  const chronological=await db.workoutPlan.create({data:{studentId:student.id,title:'Histórico',objective:'',difficulty:'Iniciante',startsAt:'2026-01-01',status:'ativo',publishedAt:new Date(),workouts:{create:['A','B','C'].map((name,orderIndex)=>({name,orderIndex}))}},include:{workouts:{orderBy:{orderIndex:'asc'}}}});
  const [a,b,c]=chronological.workouts;
  expect((await post({...payload('chronological-later',b.id,'2026-12-03'),shareToFeed:false})).status).toBe(200);
  const result=await post({...payload('chronological-earlier',a.id,'2026-12-02'),shareToFeed:false});
  expect(result.status).toBe(200);expect(result.body.published).toBe(false);
  const next=(await pupil.get('/api/me/workout-recommendation')).body.recommendations.find((p:any)=>p.planId===chronological.id);
  expect(next.workout.id).toBe(c.id);
});
it('corrige data de treino e posts vinculados, preservando execução e reprocessando a sequência',async()=>{
  const student=await db.student.findFirstOrThrow({where:{accountId}});
  const routine=await db.workoutPlan.create({data:{studentId:student.id,title:'Correção de data',objective:'',difficulty:'Iniciante',startsAt:'2026-01-01',status:'ativo',publishedAt:new Date(),workouts:{create:['A','B'].map((name,orderIndex)=>({name,orderIndex}))}},include:{workouts:{orderBy:{orderIndex:'asc'}}}});
  const first=await post(payload('date-edit-first',routine.workouts[0].id,'2026-12-02'));
  await post(payload('date-edit-second',routine.workouts[1].id,'2026-12-03'));
  const id=first.body.sessionId,before=await db.trainingSession.findUniqueOrThrow({where:{id}});
  const completion=await db.workoutCompletion.findUniqueOrThrow({where:{sessionId:id}});
  await db.workoutCompletion.update({where:{id:completion.id},data:{loads:[{load:20}],sessionSnapshot:{version:1,exercises:[]}}});
  const linked=await post({requestId:'date-edit-linked-post',modality:'Musculação',sessionId:id});
  const posts=await db.socialPost.findMany({where:{sessionId:id}});
  expect((await edit(id,{localDate:'2026-12-04'})).status).toBe(200);
  const moved=await db.trainingSession.findUniqueOrThrow({where:{id}});
  expect(moved.localDate).toBe('2026-12-04');expect(moved.startedAt?.toISOString()).toBe('2026-12-04T11:00:00.000Z');expect(moved.endedAt?.toISOString()).toBe('2026-12-04T12:00:00.000Z');
  expect(moved.durationSeconds).toBe(before.durationSeconds);expect(moved.progress).toEqual(before.progress);expect(moved.prescription).toEqual(before.prescription);
  expect(await db.workoutCompletion.findUniqueOrThrow({where:{sessionId:id}})).toMatchObject({id:completion.id,completedOn:'2026-12-04',loads:[{load:20}],sessionSnapshot:{version:1,exercises:[]}});
  for(const original of posts){const updated=await db.socialPost.findUniqueOrThrow({where:{id:original.id}});expect(updated.activityDate).toBe('2026-12-04');expect(updated.createdAt).toEqual(original.createdAt);}
  expect((await pupil.get('/api/social/posts/'+linked.body.id)).body.activityDate).toBe('2026-12-04');
  expect((await pupil.get('/api/me/workout-calendar/day?date=2026-12-02')).body.some((s:any)=>s.id===id)).toBe(false);
  expect((await pupil.get('/api/me/workout-recommendation')).body.recommendations.find((p:any)=>p.planId===routine.id).workout.id).toBe(routine.workouts[1].id);
  expect((await other.put('/api/me/training-sessions/'+id).set(headers).send({localDate:'2026-12-01'})).status).toBe(404);
  for(const localDate of ['2026-02-30','04/12/2026','2099-01-01'])expect((await edit(id,{localDate})).status).toBe(400);
  await db.workoutCompletion.create({data:{workoutId:routine.workouts[0].id,completedOn:'2026-12-01',loads:[]}});
  expect((await edit(id,{localDate:'2026-12-01'})).status).toBe(409);
  expect((await db.trainingSession.findUniqueOrThrow({where:{id}})).localDate).toBe('2026-12-04');
  expect((await edit(id,{localDate:'2026-12-04'})).status).toBe(200);
});
it('corrige atividade livre e conclusão antiga sem inventar horário ou duplicar registros',async()=>{
  const free=await post({requestId:'date-edit-free',saveToCalendar:true,activity:{name:'Atividade livre',startedAt:'2026-12-02T22:30:00-03:00',durationSeconds:1800}});
  expect((await edit(free.body.sessionId,{startedAt:'2026-12-01T22:30:00-03:00'})).status).toBe(200);
  expect((await pupil.get('/api/social/posts/'+free.body.id)).body.activityDate).toBe('2026-12-01');
  const old=await db.workoutCompletion.create({data:{workoutId:plan.workouts[2].id,completedOn:'2026-11-01',loads:[{fixture:4}],sessionSnapshot:{fixture:'preservar'}}});
  const converted=await pupil.post('/api/me/training-sessions/from-completion/'+old.id).set(headers).send({});
  expect((await edit(converted.body.id,{localDate:'2026-11-02'})).status).toBe(200);
  const detail=(await pupil.get('/api/me/training-sessions/'+converted.body.id)).body;
  expect(detail).toMatchObject({localDate:'2026-11-02',startedAt:null,durationSeconds:null,sessionSnapshot:old.sessionSnapshot});
  expect(await db.workoutCompletion.findUniqueOrThrow({where:{id:old.id}})).toMatchObject({completedOn:'2026-11-02',loads:old.loads,sessionSnapshot:old.sessionSnapshot});
});

it('publicações C, B, C, A sugerem A, A, A e B, sem reaproveitar ponteiro antigo',async()=>{
 const student=await db.student.findFirstOrThrow({where:{accountId}});
 const routine=await db.workoutPlan.create({data:{studentId:student.id,title:'ABC por antiguidade',objective:'',difficulty:'Iniciante',startsAt:'2026-01-01',status:'ativo',publishedAt:new Date(),sequenceState:{nextWorkoutId:'cache-inválido',processed:['antigo'],cycles:99},workouts:{create:['A','B','C'].map((name,orderIndex)=>({name,orderIndex}))}},include:{workouts:{orderBy:{orderIndex:'asc'}}}});
 const next=async()=>{const result=await pupil.get('/api/me/workout-recommendation');expect(result.status).toBe(200);return result.body.recommendations.find((item:any)=>item.planId===routine.id).workout.id;};
 const [a,b,c]=routine.workouts,days=[c,b,c,a];expect(await next()).toBe(a.id);
 for(const [index,workout] of days.entries()){const result=await post(payload('oldest-post-'+index,workout.id,`2026-12-0${index+1}`));expect(result.status,JSON.stringify(result.body)).toBe(200);expect(await next()).toBe(index===3?b.id:a.id);}
 await post(payload('oldest-post-3',a.id,'2026-12-04'));expect(await next()).toBe(b.id);
 await post(payload('oldest-retroactive',a.id,'2026-11-01'));expect(await next()).toBe(b.id);
 await db.workoutCompletion.create({data:{workoutId:b.id,completedOn:'2099-01-01'}});
 const abandoned=await db.trainingSession.create({data:{accountId,requestId:'oldest-abandoned',workoutId:b.id,planId:routine.id,name:'Abandonado',status:'ABANDONED',localDate:'2026-12-05',startedAt:new Date('2026-12-05T11:00:00Z'),prescription:{exercises:[]}}});
 await db.workoutCompletion.create({data:{workoutId:b.id,sessionId:abandoned.id,completedOn:'2026-12-05'}});expect(await next()).toBe(b.id);
 expect((await other.get('/api/me/workout-recommendation')).body.recommendations).toEqual([]);
});

it('ABCD sugere D com realização mais antiga, mesmo com cache apontando C',async()=>{
 const student=await db.student.findFirstOrThrow({where:{accountId}});
 const routine=await db.workoutPlan.create({data:{studentId:student.id,title:'ABCD por antiguidade',objective:'',difficulty:'Iniciante',startsAt:'2026-01-01',status:'ativo',publishedAt:new Date(),workouts:{create:['A','B','C','D'].map((name,orderIndex)=>({name,orderIndex}))}},include:{workouts:{orderBy:{orderIndex:'asc'}}}});
 await db.workoutCompletion.create({data:{workoutId:routine.workouts[3].id,completedOn:'2026-10-01'}});
 for(let index=0;index<3;index++)expect((await post(payload('oldest-abcd-'+index,routine.workouts[index].id,`2026-12-0${index+1}`))).status).toBe(200);
 await db.workoutPlan.update({where:{id:routine.id},data:{sequenceState:{nextWorkoutId:routine.workouts[2].id,processed:[],cycles:9}}});
 const result=(await pupil.get('/api/me/workout-recommendation')).body.recommendations.find((item:any)=>item.planId===routine.id);
 expect(result.workout.id).toBe(routine.workouts[3].id);
});
