import { it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { mkdtempSync,writeFileSync,rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createDb } from '../../server/db';
import { createTestApp,provisionPersonal } from './fixtures';
import { prescriptionSchema,exerciseSchema } from '../../shared/workouts';
import { performedPrescription } from '../../shared/exercise-alternative';
import { transitionExecution } from '../../shared/student-execution';
import { completionLoads } from '../../shared/load-evolution';
import { completionSnapshot } from '../../shared/workout-sessions';
import { methodExecution } from '../../shared/training-methods';
const exercise=(id:string)=>({...exerciseSchema.parse({name:id,category:'Musculação'}),id});
const source={...prescriptionSchema.parse({exerciseId:'main',alternativeExerciseId:'alt',series:[{sets:3,repetitions:'8-12',load:100,restSeconds:0}]}),id:'position',exercise:exercise('main'),alternativeExercise:exercise('alt')};
it('a alternativa preserva posição e séries e nunca herda a carga do principal',()=>{
 const alt=performedPrescription(source,'alt');expect(alt.id).toBe('position');expect(alt.series[0]).toMatchObject({sets:3,repetitions:'8-12',load:null});expect(source.series[0].load).toBe(100);
 expect(()=>performedPrescription(source,'foreign')).toThrow(/não autorizado/);
 const custom=performedPrescription({...source,alternativeConfiguration:{custom:true,load:35,repetitions:'15',durationSeconds:30,instructions:'Equipamento ocupado'}},'alt');expect(custom.series[0]).toMatchObject({sets:3,load:35,repetitions:'15',durationSeconds:30,restSeconds:0});
});
it('mistura principal e alternativa sem duplicar séries, separa cargas e desfaz a última amostra',()=>{
 let p:any={prescription:'',date:'2026-12-09',version:0,completedSets:[0]};
 for(const [index,id] of ['main','alt','alt'].entries())p=transitionExecution(source,p,{revision:1,version:p.version,operationId:'alternative-start-'+index,action:'start',performedExerciseId:id,load:id==='main'?20:35,repetitions:10},1000+index,[],false);
 expect(p.completedSets).toEqual([3]);expect(p.executionSamples[0].map((s:any)=>s.performedExerciseId)).toEqual(['main','alt','alt']);
 const items=[{...source,studentProgress:p}],loads=completionLoads(items,p.date);expect(loads.map(s=>[s.exerciseId,s.load])).toEqual([['main',20],['alt',35]]);
 expect(completionSnapshot(items,p.date).exercises[0].sets.map(s=>s.performedExerciseId)).toEqual(['main','alt','alt']);
 p=transitionExecution(source,p,{revision:1,version:p.version,operationId:'alternative-undo',action:'undo'},2000,[],false);expect(p.completedSets).toEqual([2]);expect(p.executionSamples[0]).toHaveLength(2);
});
it('bi-set preserva dois lugares e um descanso, capturado pela execução e não pela face',()=>{
 const combination={method:'bi-set' as const,sets:3,name:'Bi-set',internalRestSeconds:0,restSeconds:60},items=[{...source,groupId:'bi',combination},{...source,id:'second',exerciseId:'second',exercise:exercise('second'),groupId:'bi',combination}],progress:any={};
 progress.position={prescription:'',date:'2026-12-09',version:0,completedSets:[0]};
 const policy=methodExecution(items,items[0],progress)!;expect(policy.restSeconds).toBe(0);
 expect(methodExecution(items,performedPrescription(items[0],'alt'),progress)?.allowed).toBe(true);
 progress.position=transitionExecution(items[0],progress.position,{revision:1,version:0,operationId:'bi-alt-start',action:'start',performedExerciseId:'alt',load:35},1000,[],true,policy.restSeconds);
 const next=methodExecution(items,items[1],progress)!;expect(next.restSeconds).toBe(60);expect(items).toHaveLength(2);
 const pending=transitionExecution(items[1],{prescription:'',date:'2026-12-09',version:0,completedSets:[0]},{revision:1,version:0,operationId:'bi-second-start',action:'start'},1000,[],true,next.restSeconds);expect(pending.pending?.durationMs).toBe(60000);
});
const folder=mkdtempSync(path.join(tmpdir(),'tapago-alternatives-')),url=`file:${folder}/test.db`,db=createDb(url),app=createTestApp(db),pupil=request.agent(app),teacher=request.agent(app),other=request.agent(app),headers={'X-Requested-With':'TaPago'};let owner:any,student:any,main:any,alt:any;
beforeAll(async()=>{writeFileSync(path.join(folder,'test.db'),'');execFileSync(process.execPath,[path.resolve('node_modules/prisma/build/index.js'),'migrate','deploy'],{env:{...process.env,PERSONAL_DATABASE_URL:url},stdio:'pipe'});owner=await provisionPersonal(db,{name:'Professor alternativas',email:'alternatives@example.test',password:'teste123'});await teacher.post('/api/auth/login').set(headers).send({email:owner.email,password:'teste123'});const account=(await pupil.post('/api/auth/register').set(headers).send({name:'Aluno alternativas',email:'alternative-pupil@example.test',password:'teste123',role:'student'})).body.user;await other.post('/api/auth/register').set(headers).send({name:'Outro',email:'alternative-other@example.test',password:'teste123',role:'student'});student=await db.student.create({data:{personalId:owner.id,accountId:account.id,name:'Aluno',mainGoal:'',startDate:'2026-01-01',linkStatus:'active'}});main=await db.exercise.create({data:{ownerId:owner.id,name:'Leg Press',category:'Musculação',muscleGroup:''}});alt=await db.exercise.create({data:{ownerId:owner.id,name:'Hack Squat',category:'Musculação',muscleGroup:''}});});
afterAll(async()=>{await db.$disconnect();rmSync(folder,{recursive:true,force:true});});
it('persiste configuração, autoriza a substituição, registra o realizado e preserva histórico após remoção',async()=>{
 const created=await teacher.post('/api/students/'+student.id+'/workout-plans').set(headers).send({title:'Alternativas',objective:'Treino',difficulty:'Iniciante',startsAt:'2026-01-01',status:'ativo',workouts:[{name:'A',exercises:[{exerciseId:main.id,alternativeExerciseId:alt.id,alternativeConfiguration:{custom:true,instructions:'Equipamento ocupado',load:35,repetitions:'12-15',durationSeconds:null},series:[{sets:3,repetitions:'8-12',load:100,restSeconds:0}]}]}]});expect(created.status).toBe(201);
 const plan=created.body,w=plan.workouts[0],item=w.exercises[0],base='/api/me/workout-exercises/'+item.id;
 expect((await pupil.get('/api/me/workout-plans')).body[0].workouts[0].exercises[0].alternativeConfiguration.instructions).toBe('Equipamento ocupado');
 expect((await pupil.put(base+'/loads').set(headers).send({revision:1,loads:[20]})).status).toBe(200);expect((await pupil.put(base+'/loads').set(headers).send({revision:1,performedExerciseId:alt.id,loads:[35]})).status).toBe(200);
 const session=(await pupil.post('/api/me/workouts/'+w.id+'/start').set(headers).send({requestId:'alternative-api-session'})).body;
 const command=(version:number,performedExerciseId:string,operationId='alternative-api-'+version)=>({sessionId:session.id,revision:1,version,operationId,action:'start',performedExerciseId,repetitions:10});
 expect((await pupil.post(base+'/execution').set(headers).send(command(0,'foreign'))).status).toBe(409);expect((await other.post(base+'/execution').set(headers).send(command(0,alt.id))).status).toBe(409);
 for(const [index,id] of [main.id,alt.id,alt.id].entries()){const result=await pupil.post(base+'/execution').set(headers).send(command(index,id));expect(result.status).toBe(200);expect(result.body.progress.completedSets).toEqual([index+1]);}
 expect((await pupil.post(base+'/execution').set(headers).send(command(2,alt.id))).body.progress.completedSets).toEqual([3]);
 expect((await pupil.post('/api/me/training-sessions/'+session.id+'/finalize').set(headers).send({})).status).toBe(200);
 const completion=await db.workoutCompletion.findFirstOrThrow({where:{sessionId:session.id}});expect((completion.loads as any[]).map(s=>[s.exerciseId,s.load])).toEqual([[main.id,20],[alt.id,35]]);expect((completion.sessionSnapshot as any).exercises[0].sets.map((s:any)=>s.performedExerciseId)).toEqual([main.id,alt.id,alt.id]);
 await db.workoutExercise.update({where:{id:item.id},data:{alternativeExerciseId:null}});const history=(await pupil.get('/api/me/workouts/'+w.id+'/load-history')).body.exercises;expect(history.find((e:any)=>e.exerciseId===alt.id).points[0].load).toBe(35);
});
