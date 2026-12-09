import { beforeAll, afterAll, it, expect, vi } from 'vitest';
import request from 'supertest';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createDb } from '../../server/db';
import { attendanceCalendar } from '../../server/attendance-calendar';
import { attendanceCalendars } from '../../server/attendance-batch';
import { filterAndSortStudents, type RosterStudent } from '../../shared/student-roster';
import { sessionKey } from '../../server/security';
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
it('carteira e calendário compartilham sete treinos, seis dias e média 3,5, sem N+1',async()=>{
  const personal=await db.user.findUniqueOrThrow({where:{email:'dashboard-owner@example.test'}});
  const student=await db.student.create({data:{personalId:personal.id,name:'Consistência coletiva',mainGoal:'',startDate:'2026-01-01',status:'pausado'}});
  for(const date of ['2026-12-01','2026-12-02','2026-12-03','2026-12-04','2026-12-05','2026-12-06','2026-12-06','2026-11-15','2026-11-16','2026-11-17','2026-11-18','2026-11-19','2026-11-20','2026-11-21'])await db.trackingRecord.create({data:{studentId:student.id,kind:'training',date,data:{status:'realizado'}}});
  const linked=await db.student.findUniqueOrThrow({where:{id:studentId}}),spy=vi.spyOn(db,'$queryRawUnsafe');
  try{
    const many=[student,linked,...Array.from({length:98},(_,index)=>({...student,id:'synthetic-empty-'+index}))];
    const batch=await attendanceCalendars(db,many,'2026-12',today);
    expect(spy).toHaveBeenCalledTimes(6);
    expect(batch.get(student.id)?.total).toBe(7);expect(batch.get(student.id)?.days).toHaveLength(6);expect(batch.get(student.id)?.overview?.weeklyAverage).toBe(3.5);
    expect(await attendanceCalendar(db,student.id,'2026-12',today)).toEqual(batch.get(student.id));
  }finally{spy.mockRestore();}
  const roster=await owner.get('/api/students?overview=1');expect(roster.status).toBe(200);expect(roster.headers['cache-control']).toBe('private, no-store');
  const individual=await owner.get(`/api/students/${student.id}/workout-calendar?month=${roster.body.month}`);
  expect(roster.body.students.find((row:RosterStudent)=>row.id===student.id).engagement).toEqual({monthTotal:individual.body.total,trainedDays:individual.body.days.length,weeklyAverage:individual.body.overview.weeklyAverage,lastDate:individual.body.overview.lastDate});
  expect((await foreign.get('/api/students?overview=1')).body.students).toEqual([]);
  expect((await request(app).get('/api/students?overview=1')).status).toBe(401);
  const ended=await db.student.create({data:{personalId:personal.id,name:'Vínculo encerrado',linkStatus:'ended',mainGoal:'',startDate:'2026-01-01'}});
  expect((await owner.get('/api/students?overview=1')).body.students.some((row:RosterStudent)=>row.id===ended.id)).toBe(false);
  const token='e'.repeat(64);await db.session.create({data:{id:sessionKey(token),userId:accountId,expiresAt:new Date(Date.now()+86400000)}});
  expect((await request(app).get('/api/students?overview=1').set('Authorization','Bearer '+token)).status).toBe(403);
});
it('busca combinada e ordenação usam todos os resultados, com ausências no fim e desempate estável',()=>{
 const row=(id:string,name:string,status:RosterStudent['status'],count:number,lastDate:string|null):RosterStudent=>({id,name,status,email:id+'@example.test',phone:'(11) 99999-1234',accountId:null,linkStatus:'unlinked',avatarUrl:null,engagement:{monthTotal:count,trainedDays:count,weeklyAverage:count/4,lastDate}});
 const rows=[row('z','Álvaro','ativo',7,'2026-12-06'),row('a','Beatriz','pausado',2,null),row('b','Camila','ativo',7,'2026-12-05')];
 expect(filterAndSortStudents(rows,'alvaro','ativo','name',false).map(row=>row.id)).toEqual(['z']);
 expect(filterAndSortStudents(rows,'a@example.test','pausado','name',false)).toHaveLength(1);
 expect(filterAndSortStudents(rows,'11999991234','','name',false)).toHaveLength(3);
 expect(filterAndSortStudents(rows,'','','monthTotal',true).map(row=>row.id)).toEqual(['z','b','a']);
 expect(filterAndSortStudents(rows,'','','lastDate',true).map(row=>row.id)).toEqual(['z','b','a']);
});
