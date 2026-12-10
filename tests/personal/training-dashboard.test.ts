import { beforeAll, afterAll, it, expect } from 'vitest';
import request from 'supertest';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createDb } from '../../server/db';
import { createTestApp, provisionPersonal } from './fixtures';
import { trainingModel } from './training-dashboard-fixture';
import { copyPreparedWorkout } from '../../shared/workouts';
const folder=mkdtempSync(path.join(tmpdir(),'tapago-training-dashboard-')),url=`file:${folder}/db`,db=createDb(url),app=createTestApp(db),teacher=request.agent(app),other=request.agent(app),headers={'X-Requested-With':'TaPago'};
let studentId:string,ids:string[],model:any,second:any,plan:any;
beforeAll(async()=>{
 writeFileSync(path.join(folder,'db'),'');execFileSync(process.execPath,[path.resolve('node_modules/prisma/build/index.js'),'migrate','deploy'],{env:{...process.env,PERSONAL_DATABASE_URL:url},stdio:'pipe'});
 for(const [agent,email]of[[teacher,'teacher-dashboard@example.test'],[other,'other-dashboard@example.test']]as const){await provisionPersonal(db,{name:'Professor sintético',email,password:'senha-sintetica'});await agent.post('/api/auth/login').set(headers).send({email,password:'senha-sintetica'});}
 studentId=(await teacher.post('/api/students').set(headers).send({name:'Aluno sintético',startDate:'2026-12-10',mainGoal:'Força'})).body.id;
 ids=[];for(let i=0;i<3;i++)ids.push((await teacher.post('/api/exercises').set(headers).send({name:'Exercício '+i,category:'Musculação'})).body.id);
 model=(await teacher.post('/api/workout-templates').set(headers).send(trainingModel(ids))).body;second=(await teacher.post('/api/workout-templates').set(headers).send(trainingModel(ids,'Modelo secundário'))).body;
 expect(model.id).toBeTruthy();
},60000);
afterAll(async()=>{await db.$disconnect();rmSync(folder,{recursive:true,force:true});});
const create=async(status='rascunho')=>(await teacher.post(`/api/students/${studentId}/workout-plans`).set(headers).send({title:'Rotina destino',objective:'Força',difficulty:'Iniciante',startsAt:'2026-12-10',status,workouts:[{...trainingModel(ids,'Treino existente'),exercises:[trainingModel(ids).exercises[0]]}]})).body;
it('copia somente prescrição, preserva alternativas e separa estruturas mutáveis',()=>{
 const source:any=trainingModel(['a','b','c']);source.feedbacks=[{comment:'privado'}];source.exercises[2].studentLoads={loads:[99]};
 const copy=copyPreparedWorkout(source);expect(copy.feedbacks).toBeUndefined();expect(copy.exercises[2].studentLoads).toBeUndefined();expect(copy.exercises[3].groupId).toBe(source.exercises[3].groupId);
 copy.exercises[2].alternativeConfiguration!.instructions='mudou';expect(source.exercises[2].alternativeConfiguration.instructions).toBe('Alternativa orientada');expect(copy.exercises[0].series[0].restSeconds).toBe(0);
});
it('importa múltiplos modelos ao final, com IDs novos e publicação preservada',async()=>{
 plan=await create('ativo');const before=plan.workouts[0];
 const response=await teacher.post(`/api/workout-plans/${plan.id}/import`).set(headers).send({revision:plan.revision,items:[{id:second.id,revision:second.revision},{id:model.id,revision:model.revision}]});
 expect(response.status).toBe(200);const saved=response.body;expect(saved.workouts.map((w:any)=>w.name)).toEqual(['Treino existente','Modelo secundário','Modelo completo']);expect(saved.workouts[0].id).toBe(before.id);expect(saved.status).toBe('ativo');expect(saved.publishedAt).toBe(plan.publishedAt);
 expect(saved.workouts[1].exercises.map((e:any)=>e.stage)).toEqual(trainingModel(ids).exercises.map(e=>e.stage));expect(saved.workouts[1].exercises[2].alternativeConfiguration.instructions).toBe('Alternativa orientada');expect(saved.workouts[1].exercises[3].combination.method).toBe('bi-set');expect(saved.workouts[1].exercises[5].combination.method).toBe('tri-set');expect(saved.workouts[1].exercises[8].combination.method).toBe('circuit');
 expect(saved.workouts[1].exercises[3].combination.internalRestSeconds).toBe(0);expect(saved.workouts[1].feedbacks).toEqual([]);expect(saved.workouts[1].completions).toEqual([]);expect(saved.workouts[1].exercises.every((e:any)=>!e.studentLoads&&!e.studentProgress)).toBe(true);
 const duplicate=await teacher.post(`/api/workout-plans/${plan.id}/import`).set(headers).send({revision:plan.revision,items:[{id:model.id,revision:model.revision}]});expect(duplicate.status).toBe(409);
 expect((await teacher.get(`/api/students/${studentId}/workout-plans`)).body.find((p:any)=>p.id===plan.id).workouts).toHaveLength(3);
});
it('recusa proprietário errado, modelo ausente, lote repetido e revisão obsoleta sem importação parcial',async()=>{
 const p=await create(),endpoint=`/api/workout-plans/${p.id}/import`,item={id:model.id,revision:model.revision};
 expect((await other.post(endpoint).set(headers).send({revision:p.revision,items:[item]})).status).toBe(404);
 expect((await teacher.post(endpoint).set(headers).send({revision:p.revision,items:[item,{id:'missing',revision:1}]})).status).toBe(404);
 expect((await teacher.post(endpoint).set(headers).send({revision:p.revision,items:[item,item]})).status).toBe(400);
 expect((await teacher.post(endpoint).set(headers).send({revision:p.revision,items:[{...item,revision:item.revision+1}]})).status).toBe(409);
 expect((await teacher.get(`/api/students/${studentId}/workout-plans`)).body.find((v:any)=>v.id===p.id).workouts).toHaveLength(1);
});
it('a prescrição importada e o modelo permanecem independentes nos dois sentidos',async()=>{
 const p=await create(),r=await teacher.post(`/api/workout-plans/${p.id}/import`).set(headers).send({revision:p.revision,items:[{id:model.id,revision:model.revision}]});const saved=r.body;
 saved.workouts[1].exercises[2].series[0].load=77;expect((await teacher.put('/api/workout-plans/'+saved.id).set(headers).send(saved)).status).toBe(200);
 const original=(await teacher.get('/api/workout-templates')).body.find((m:any)=>m.id===model.id);expect(original.exercises[2].series[0].load).toBe(12);original.exercises[2].series[0].load=33;expect((await teacher.put('/api/workout-templates/'+model.id).set(headers).send(original)).status).toBe(200);
 expect((await teacher.get(`/api/students/${studentId}/workout-plans`)).body.find((v:any)=>v.id===p.id).workouts[1].exercises[2].series[0].load).toBe(77);
});
