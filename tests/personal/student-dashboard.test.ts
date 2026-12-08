import { beforeAll, afterAll, it, expect } from 'vitest';
import request from 'supertest';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createDb } from '../../server/db';
import { attendanceCalendar } from '../../server/attendance-calendar';
import { createTestApp, provisionPersonal } from './fixtures';

const folder=mkdtempSync(path.join(tmpdir(),'tapago-student-dashboard-')),url=`file:${folder}/test.db`,db=createDb(url),app=createTestApp(db),owner=request.agent(app),foreign=request.agent(app);
const headers={'X-Requested-With':'TaPago'},today='2026-12-08';
let studentId:string,manualId:string,workoutId:string,accountId:string;
beforeAll(async()=>{
  writeFileSync(path.join(folder,'test.db'),'');execFileSync(process.execPath,[path.resolve('node_modules/prisma/build/index.js'),'migrate','deploy'],{env:{...process.env,PERSONAL_DATABASE_URL:url},stdio:'pipe'});
  const personal=await provisionPersonal(db,{name:'Professor dashboard',email:'dashboard-owner@example.test',password:'teste123'});
  await provisionPersonal(db,{name:'Professor externo',email:'dashboard-foreign@example.test',password:'teste123'});
  for(const [agent,email] of [[owner,'dashboard-owner@example.test'],[foreign,'dashboard-foreign@example.test']] as const)expect((await agent.post('/api/auth/login').set(headers).send({email,password:'teste123'})).status).toBe(200);
  const pupil=await db.user.create({data:{name:'Aluno dashboard',email:'dashboard-pupil@example.test',role:'student',passwordHash:'fixture-only'}});accountId=pupil.id;
  const student=await db.student.create({data:{personalId:personal.id,accountId,linkStatus:'active',name:'Aluno dashboard',mainGoal:'Constância',startDate:'2026-01-01'}});studentId=student.id;
  manualId=(await db.student.create({data:{personalId:personal.id,name:'Aluno sem conta',mainGoal:'',startDate:'2026-01-01'}})).id;
  const plan=await db.workoutPlan.create({data:{studentId,title:'Rotina',objective:'',difficulty:'Iniciante',startsAt:'2026-01-01',workouts:{create:{name:'Treino A',orderIndex:0}}},include:{workouts:true}});workoutId=plan.workouts[0].id;
  for(const [key,date,status] of [['a','2026-12-02','COMPLETED'],['b','2026-12-02','COMPLETED'],['c','2026-12-07','COMPLETED'],['old','2026-11-10','COMPLETED'],['future','2026-12-09','COMPLETED'],['pending',today,'IN_PROGRESS'],['abandoned',today,'ABANDONED']]){
    const session=await db.trainingSession.create({data:{accountId,workoutId,requestId:key,name:'Treino sintético',localDate:date,status,startedAt:new Date(date+'T02:00:00Z'),prescription:{exercises:[]}}});
    if(key==='a')await db.workoutCompletion.create({data:{workoutId,sessionId:session.id,completedOn:date}});
  }
  await db.workoutCompletion.create({data:{workoutId,completedOn:'2026-12-03'}});
  await db.trackingRecord.create({data:{studentId,kind:'training',date:today,data:{status:'realizado'}}});
  for(const [date,status] of [['2026-12-01','realizado'],['2026-12-01','realizado'],['2026-11-01','realizado'],['2026-12-08','planejado'],['2026-12-09','realizado']])await db.trackingRecord.create({data:{studentId:manualId,kind:'training',date,data:{status}}});
});
afterAll(async()=>{await db.$disconnect();rmSync(folder,{recursive:true,force:true});});

it('calendário, média e último treino usam conclusões válidas sem duplicar a sessão',async()=>{
  const result=await attendanceCalendar(db,studentId,'2026-12',today);
  expect(result.total).toBe(4);expect(result.days).toEqual([{date:'2026-12-02',count:2},{date:'2026-12-03',count:1},{date:'2026-12-07',count:1}]);
  expect(result.overview).toEqual({asOf:today,since:'2026-11-11',completedLast28Days:4,weeklyAverage:1,lastDate:'2026-12-07',source:'sessions'});
});
it('mês selecionado não altera a janela de 28 dias ou o último treino',async()=>{
  const result=await attendanceCalendar(db,studentId,'2026-11',today);expect(result.total).toBe(1);expect(result.overview?.weeklyAverage).toBe(1);expect(result.overview?.lastDate).toBe('2026-12-07');
  const future=await attendanceCalendar(db,studentId,'2027-01',today);expect(future.total).toBe(0);expect(future.overview).toEqual(result.overview);
});
it('aluno sem vínculo usa registros manuais concluídos e diferencia sessões de dias',async()=>{
  const result=await attendanceCalendar(db,manualId,'2026-12',today);expect(result.total).toBe(2);expect(result.days).toEqual([{date:'2026-12-01',count:2}]);expect(result.overview?.weeklyAverage).toBe(.5);expect(result.overview?.lastDate).toBe('2026-12-01');
});
it('o último treino permanece disponível mesmo fora do mês e da janela recente',async()=>{
  const result=await attendanceCalendar(db,manualId,'2027-02','2027-02-01');expect(result.total).toBe(0);expect(result.overview?.completedLast28Days).toBe(0);expect(result.overview?.lastDate).toBe('2026-12-09');
});
it('endpoint mantém a autorização de proprietário e valida mês',async()=>{
  expect((await foreign.get(`/api/students/${studentId}/workout-calendar?month=2026-12`)).status).toBe(404);
  expect((await request(app).get(`/api/students/${studentId}/workout-calendar?month=2026-12`)).status).toBe(401);
  expect((await owner.get(`/api/students/${studentId}/workout-calendar?month=2026-13`)).status).toBe(400);
  const result=await owner.get(`/api/students/${studentId}/workout-calendar?month=2026-12`);expect(result.status).toBe(200);expect(result.headers['cache-control']).toBe('private, no-store');expect(JSON.stringify(result.body)).not.toContain(accountId);
});
