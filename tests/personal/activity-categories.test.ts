import { beforeAll, afterAll, it, expect } from 'vitest';
import request from 'supertest';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createDb } from '../../server/db';
import { createTestApp } from './fixtures';
import { activityEditSchema, activitySchema, activityModalities } from '../../shared/training-session';

const folder=mkdtempSync(path.join(tmpdir(),'tapago-categories-')),url=`file:${folder}/test.db`,db=createDb(url);
const app=createTestApp(db,()=>+new Date('2026-12-08T18:00:00Z')),pupil=request.agent(app),foreign=request.agent(app),headers={'X-Requested-With':'TaPago'};
const activity={name:'Atividade de teste',startedAt:'2026-12-07T08:00:00-03:00',durationSeconds:1800};
beforeAll(async()=>{
  writeFileSync(path.join(folder,'test.db'),'');execFileSync(process.execPath,[path.resolve('node_modules/prisma/build/index.js'),'migrate','deploy'],{env:{...process.env,PERSONAL_DATABASE_URL:url},stdio:'pipe'});
  for(const [agent,name] of [[pupil,'owner'],[foreign,'foreign']] as const)expect((await agent.post('/api/auth/register').set(headers).send({name,email:`category-${name}@example.test`,password:'teste123',role:'student'})).status).toBe(201);
},60000);
afterAll(async()=>{await db.$disconnect();rmSync(folder,{recursive:true,force:true});});

it.each([undefined,'','Musculação','  Escalada indoor  '])('registra categoria opcional ou personalizada %s nas duas APIs',async(modality)=>{
  const category=modality?.trim()??'',key='category-'+Math.random();
  const result=await pupil.post('/api/me/training-sessions').set(headers).send({...activity,requestId:key,...(modality===undefined?{}:{modality})});
  expect(result.status,JSON.stringify(result.body)).toBe(200);expect(result.body.modality).toBe(category);
  const post=await pupil.post('/api/social/posts').set(headers).send({requestId:'social-'+key,shareToFeed:false,saveToCalendar:true,...(modality===undefined?{}:{modality}),activity:{...activity,...(modality===undefined?{}:{modality})}});
  expect(post.status,JSON.stringify(post.body)).toBe(200);expect((await db.socialPost.findUniqueOrThrow({where:{id:post.body.id}})).modality).toBe(category);
  expect((await pupil.get('/api/me/training-sessions/'+post.body.sessionId)).body.modality).toBe(category);
});
it('edita e remove a categoria sem renomear atividade nem alterar categoria em edições parciais',async()=>{
  expect(activityModalities).toContain('Musculação');expect(activityEditSchema.parse({name:'Nome atualizado'})).toEqual({name:'Nome atualizado'});
  const created=await pupil.post('/api/me/training-sessions').set(headers).send({...activity,requestId:'category-edit-test',modality:'Musculação'}),id=created.body.id;
  expect((await pupil.put('/api/me/training-sessions/'+id).set(headers).send({modality:'  Treino funcional  '})).body.modality).toBe('Treino funcional');
  expect((await pupil.put('/api/me/training-sessions/'+id).set(headers).send({comment:'Observação'})).body.modality).toBe('Treino funcional');
  const clear=await pupil.put('/api/me/training-sessions/'+id).set(headers).send({modality:''});expect(clear.status).toBe(200);expect(clear.body.modality).toBe('');expect(clear.body.name).toBe(activity.name);
  expect((await foreign.put('/api/me/training-sessions/'+id).set(headers).send({modality:'Outra'})).status).toBe(404);
});
it.each([null,123,{},'x'.repeat(81)])('recusa categorias inválidas %s',async(modality)=>{
  expect(activitySchema.safeParse({...activity,requestId:'invalid-category',modality}).success).toBe(false);
  expect((await pupil.post('/api/me/training-sessions').set(headers).send({...activity,requestId:'invalid-'+Math.random(),modality})).status).toBe(400);
  expect((await pupil.post('/api/social/posts').set(headers).send({requestId:'invalid-social-'+Math.random(),shareToFeed:false,saveToCalendar:true,modality,activity:{...activity,modality}})).status).toBe(400);
});
