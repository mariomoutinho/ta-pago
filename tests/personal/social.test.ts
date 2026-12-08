import { beforeAll, afterAll, it, expect } from 'vitest';
import request from 'supertest';
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createDb } from '../../server/db';
import { createTestApp, provisionPersonal } from './fixtures';
const folder = mkdtempSync(path.join(tmpdir(), 'tapago-social-')), url = `file:${folder}/test.db`, db = createDb(url), app = createTestApp(db);
const headers = { 'X-Requested-With': 'TaPago' }, agents = [request.agent(app), request.agent(app), request.agent(app), request.agent(app)];
const ids: string[] = []; let teacherId: string, groupId: string, challengeId: string, sessionId: string, assetId: string, publicPost: any, friendsPost: any, privatePost: any, groupPost: any, commentId: string;
const send = (who: number, method: 'post'|'put'|'delete', route: string, data = {}) => agents[who][method]('/api/social'+route).set(headers).send(data);
const get = (who: number, route: string) => agents[who].get('/api/social'+route);
beforeAll(async () => {
  writeFileSync(path.join(folder,'test.db'),'');execFileSync(process.execPath,[path.resolve('node_modules/prisma/build/index.js'),'migrate','deploy'],{env:{...process.env,PERSONAL_DATABASE_URL:url},stdio:'pipe'});
  const teacher = await provisionPersonal(db, { name:'Professor privado', email:'social-owner@example.test', password:'teste123' }); teacherId=teacher.id;
  for (let i=0;i<4;i++) { const r=await agents[i].post('/api/auth/register').set(headers).send({name:['Autora Social','Amigo Social','Visitante Social','Sem adesão'][i],email:`social-${i}@example.test`,password:'teste123',role:'student'});ids.push(r.body.user.id);if(i<3)expect((await send(i,'put','/profile',{bio:'Perfil público de teste'})).status).toBe(200);await db.student.create({data:{name:'Aluno social',accountId:ids[i],personalId:teacherId,startDate:'2026-01-01',mainGoal:'',linkStatus:'active'}}); }
  const group = await db.fitnessGroup.create({data:{ownerId:teacherId,name:'Grupo privado',inviteCode:'social-test-invite',members:{create:[{accountId:ids[0],joinedAt:new Date('2026-01-01')},{accountId:ids[1],joinedAt:new Date('2026-01-01')}]}}});groupId=group.id;
  const challenge=await db.fitnessChallenge.create({data:{groupId,title:'Dias distintos',metric:'DAYS',startsAt:'2026-01-01',endsAt:'2026-12-31',goal:30}});challengeId=challenge.id;
  const s=await agents[0].post('/api/me/training-sessions').set(headers).send({requestId:'social-existing-session',name:'Corrida concluída',modality:'Corrida',startedAt:'2026-01-03T08:00:00-03:00',durationSeconds:1800});sessionId=s.body.id;
});
afterAll(async()=>{await db.$disconnect();rmSync(folder,{recursive:true,force:true});});

it('exclusão pelo calendário permite manter ou remover a atividade com isolamento e confirmação', async () => {
  const activity = await agents[0].post('/api/me/training-sessions').set(headers).send({ requestId: 'delete-calendar-activity', name: 'Corrida removível', modality: 'Corrida', startedAt: '2026-02-01T08:00:00-03:00', durationSeconds: 1800 });
  expect(activity.status).toBe(200);
  const id = activity.body.id;
  const makePost = async (requestId: string) => (await send(0, 'post', '/posts', { requestId, caption: requestId, modality: 'Corrida', sessionId: id, visibility: 'PUBLIC' })).body;
  const keep = await makePost('delete-feed-only'), remove = await makePost('delete-feed-calendar');
  expect((await agents[0].get(`/api/me/training-sessions/${id}`)).body.publications.map((p:any) => p.id)).toEqual(expect.arrayContaining([keep.id, remove.id]));
  expect((await agents[1].get(`/api/me/training-sessions/${id}`)).status).toBe(404);
  expect((await send(1, 'delete', `/posts/${remove.id}`, { confirm: true, deleteFromCalendar: true })).status).toBe(404);
  expect((await send(0, 'delete', `/posts/${remove.id}`, { deleteFromCalendar: true })).status).toBe(400);
  expect((await send(0, 'delete', `/posts/${keep.id}`, { confirm: true })).body).toMatchObject({ ok: true, calendarRemoved: false });
  expect((await db.trainingSession.findUniqueOrThrow({ where: { id } })).status).toBe('COMPLETED');
  expect((await agents[0].get(`/api/me/training-sessions/${id}`)).body.publications).toEqual([{ id: remove.id, caption: 'delete-feed-calendar' }]);
  const otherPost = await makePost('other-publication-preserved');
  expect((await send(0, 'delete', `/posts/${remove.id}`, { confirm: true, deleteFromCalendar: true })).body).toMatchObject({ ok: true, calendarRemoved: true });
  expect((await agents[0].get('/api/me/workout-calendar/day?date=2026-02-01')).body).toEqual([]);
  expect((await get(0, `/posts/${remove.id}`)).status).toBe(404);
  expect((await get(0, `/posts/${otherPost.id}`)).status).toBe(200);
  expect((await db.trainingSession.findUniqueOrThrow({ where: { id } })).status).toBe('ABANDONED');
  await send(0, 'delete', `/posts/${otherPost.id}`, { confirm: true });
});

it('rankings social e legado usam a mesma métrica e os mesmos eventos elegíveis',async()=>{
  const legacy=await agents[0].get(`/api/fitness-groups/${groupId}`);
  const social=(await get(0,'/challenges')).body.find((c:any)=>c.id===challengeId);
  expect(legacy.status).toBe(200);expect(legacy.body.challenges[0].metric).toBe('DAYS');
  expect(legacy.body.challenges[0].ranking).toEqual(social.ranking.map(({name,count}:any)=>({name,count})));
});

it('adesão explícita, busca sem dados privados, amizade aceita e notificações idempotentes',async()=>{
  const users=(await get(0,'/users?q=Social')).body;expect(users).toHaveLength(2);expect(users.every((u:any)=>!('email'in u)&&!('role'in u))).toBe(true);
  expect((await get(0,`/users/${ids[3]}`)).status).toBe(404);
  const a=await send(0,'post',`/friends/${ids[1]}`), b=await send(0,'post',`/friends/${ids[1]}`);expect(a.body.id).toBe(b.body.id);
  expect((await get(1,'/notifications')).body.unreadCount).toBe(1);
  expect((await send(2,'put',`/friends/${a.body.id}`,{action:'ACCEPT'})).status).toBe(404);
  expect((await send(1,'put',`/friends/${a.body.id}`,{action:'ACCEPT'})).status).toBe(200);
  expect((await send(1,'put',`/friends/${a.body.id}`,{action:'ACCEPT'})).status).toBe(200);
  expect((await get(0,'/friends')).body[0].status).toBe('ACCEPTED');
  expect((await get(0,'/notifications')).body.unreadCount).toBe(1);
});
it('publicações respeitam amigos, privado, grupo e mídia protegida sem base64 no feed',async()=>{
  const uploaded=await send(0,'post','/assets',{requestId:'social-photo-fixture',image:'data:image/jpeg;base64,'+readFileSync('assets/demo-social/camila.jpg').toString('base64'),thumbnail:'data:image/jpeg;base64,'+readFileSync('assets/demo-social/camila-thumb.jpg').toString('base64')});expect(uploaded.status,JSON.stringify(uploaded.body)).toBe(200);assetId=uploaded.body.id;
  const data={requestId:'social-post-public',caption:'Texto com emoji 💪\nSegunda linha',modality:'Musculação',visibility:'PUBLIC',media:[{assetId}]};
  const created=await send(0,'post','/posts',data);expect(created.status,JSON.stringify(created.body)).toBe(200);publicPost=created.body;expect((await send(0,'post','/posts',data)).body.id).toBe(publicPost.id);
  friendsPost=(await send(0,'post','/posts',{requestId:'social-post-friends',caption:'Amigos',modality:'Corrida',visibility:'FRIENDS'})).body;
  privatePost=(await send(0,'post','/posts',{requestId:'social-post-private',caption:'Só eu',modality:'Corrida',visibility:'PRIVATE'})).body;
  groupPost=(await send(0,'post','/posts',{requestId:'social-post-group',caption:'Grupo',modality:'Corrida',visibility:'GROUP',groupId,challengeId,media:[{assetId}]})).body;
  expect((await get(1,`/posts/${friendsPost.id}`)).status).toBe(200);expect((await get(2,`/posts/${friendsPost.id}`)).status).toBe(404);expect((await get(1,`/posts/${privatePost.id}`)).status).toBe(404);expect((await get(2,`/posts/${groupPost.id}`)).status).toBe(404);
  expect((await get(2,`/assets/${assetId}`)).status).toBe(404);
  const feed=(await get(1,'/feed')).body;expect(feed.items.some((p:any)=>p.id===publicPost.id)).toBe(true);expect(feed.items.some((p:any)=>p.id===groupPost.id)).toBe(false);expect(JSON.stringify(feed)).not.toContain('base64');expect(JSON.stringify(feed)).not.toContain('example.test');
  const photo=await agents[2].get(publicPost.media[0].url);expect(photo.status).toBe(200);expect(photo.headers['cache-control']).toBe('private, no-store');
  expect((await send(2,'post','/posts',{requestId:'social-unauthorized-group',caption:'Invadir',modality:'Corrida',visibility:'GROUP',groupId})).status).toBe(403);
});
it('reações únicas, alteração de emoji, remoção e notificações sem autointeração',async()=>{
  const target=`/posts/${publicPost.id}/reaction`;
  const result=await Promise.all([send(1,'put',target,{type:'STRONG'}),send(1,'put',target,{type:'STRONG'})]);expect(result.every(r=>r.status===200)).toBe(true);expect((await db.socialPostReaction.count({where:{postId:publicPost.id}}))).toBe(1);
  expect((await send(1,'put',target,{type:'FIRE'})).body).toMatchObject({total:1,mine:'FIRE'});
  const who=(await get(0,`/posts/${publicPost.id}/reactions`)).body.items;expect(who[0]).toMatchObject({id:ids[1],type:'FIRE'});expect(who[0].email).toBeUndefined();
  expect((await send(1,'put',target,{type:null})).body.total).toBe(0);
  expect((await send(1,'put',target,{type:'INVALID'})).status).toBe(400);
  await send(0,'put',target,{type:'LOVE'});expect(await db.socialNotification.count({where:{recipientId:ids[0],actorId:ids[0]}})).toBe(0);
  expect(await db.socialNotification.count({where:{recipientId:ids[0],kind:'POST_REACTION',postId:publicPost.id}})).toBe(1);
});
it('comentários, propriedade, reação, denúncia, moderação e exclusão sem tocar em sessões',async()=>{
  expect((await send(1,'post',`/posts/${publicPost.id}/comments`,{content:'   ',requestId:'empty-comment-request'})).status).toBe(400);
  const data={content:'Ótimo treino! 💪\nContinue assim.',requestId:'social-comment-request'};
  const result=await send(1,'post',`/posts/${publicPost.id}/comments`,data);commentId=result.body.id;expect(result.status).toBe(200);expect((await send(1,'post',`/posts/${publicPost.id}/comments`,data)).body.id).toBe(commentId);
  expect((await get(0,`/posts/${publicPost.id}`)).body.commentCount).toBe(1);
  expect((await send(2,'put',`/comments/${commentId}`,{content:'Invasão'})).status).toBe(403);
  expect((await send(1,'put',`/comments/${commentId}`,{content:'Comentário editado 🔥'})).status).toBe(200);
  expect((await send(0,'put',`/comments/${commentId}/reaction`,{type:'CLAP'})).body.total).toBe(1);
  expect((await send(2,'post',`/comments/${commentId}/report`,{reason:'Conteúdo para revisão'})).status).toBe(200);expect((await send(2,'post',`/comments/${commentId}/report`,{reason:'Novamente'})).status).toBe(200);expect(await db.socialReport.count()).toBe(1);
  expect((await send(0,'delete',`/comments/${commentId}`,{confirm:true})).status).toBe(200);expect((await get(0,`/posts/${publicPost.id}`)).body.commentCount).toBe(0);
});
it('visibilidade altera acesso imediato à fotografia; ocultação e bloqueio isolam ambos os sentidos',async()=>{
  await send(0,'put',`/posts/${publicPost.id}`,{caption:'Privado agora',visibility:'PRIVATE'});expect((await agents[2].get(publicPost.media[0].url)).status).toBe(404);
  await send(0,'put',`/posts/${publicPost.id}`,{caption:'Público novamente',visibility:'PUBLIC'});
  await send(2,'post',`/posts/${publicPost.id}/hide`);expect((await get(2,'/feed?scope=discover')).body.items.some((p:any)=>p.id===publicPost.id)).toBe(false);
  await send(1,'put',`/blocks/${ids[0]}`,{blocked:true});expect((await get(1,`/posts/${publicPost.id}`)).status).toBe(404);expect((await get(0,`/users/${ids[1]}`)).status).toBe(404);expect((await send(0,'post',`/friends/${ids[1]}`)).status).toBe(404);expect((await send(1,'put',`/posts/${publicPost.id}/reaction`,{type:'FIRE'})).status).toBe(404);
  await send(1,'put',`/blocks/${ids[0]}`,{blocked:false});expect((await get(1,`/posts/${publicPost.id}`)).status).toBe(200);expect((await get(1,`/posts/${friendsPost.id}`)).status).toBe(404);
});
it('sessões e calendário não duplicam, fotos reutilizam bytes e publicações não geram pontos',async()=>{
  const before=await db.trainingSession.count(), completionBefore=await db.workoutCompletion.count();
  const score=(await get(0,'/challenges')).body.find((c:any)=>c.id===challengeId).progress;
  const upload=await send(0,'post','/assets',{requestId:'calendar-social-photo',image:'data:image/jpeg;base64,'+readFileSync('assets/demo-social/lucas.jpg').toString('base64'),thumbnail:'data:image/jpeg;base64,'+readFileSync('assets/demo-social/lucas-thumb.jpg').toString('base64')});expect(upload.status).toBe(200);
  const data={requestId:'social-shared-session',caption:'Minha sessão',modality:'Corrida',sessionId,saveToCalendar:true,media:[{assetId:upload.body.id}]};
  const first=await send(0,'post','/posts',data);expect(first.status,JSON.stringify(first.body)).toBe(200);expect((await send(0,'post','/posts',data)).body.id).toBe(first.body.id);expect(await db.trainingSession.count()).toBe(before);expect(await db.trainingSessionPhoto.count({where:{sessionId}})).toBe(1);expect(await db.socialAsset.findUnique({where:{id:upload.body.id}})).toBeNull();
  expect((await get(0,'/challenges')).body.find((c:any)=>c.id===challengeId).progress).toBe(score);
  expect((await send(0,'delete',`/posts/${first.body.id}`,{confirm:true})).status).toBe(200);expect(await db.trainingSession.findUnique({where:{id:sessionId}})).not.toBeNull();expect(await db.workoutCompletion.count()).toBe(completionBefore);
  const account=ids[0], active=await db.trainingSession.create({data:{accountId:account,requestId:'unfinished-fixture',status:'IN_PROGRESS',name:'Treino pendente',startedAt:new Date(),localDate:'2026-01-04',prescription:{exercises:[]}}});
  expect((await send(0,'post','/posts',{requestId:'invalid-session-share',caption:'Burlar',modality:'Musculação',sessionId:active.id})).status).toBe(409);
  const privateData={requestId:'private-calendar-activity',caption:'Registro privado',modality:'Yoga',saveToCalendar:true,shareToFeed:false,activity:{name:'Yoga pessoal',modality:'Yoga',startedAt:'2026-01-05T08:00:00-03:00',durationSeconds:1800}};
  const privateResult=await send(0,'post','/posts',privateData);expect(privateResult.status,JSON.stringify(privateResult.body)).toBe(200);expect(privateResult.body.published).toBe(false);expect((await send(0,'post','/posts',privateData)).body.id).toBe(privateResult.body.id);expect((await get(0,'/feed')).body.items.some((p:any)=>p.id===privateResult.body.id)).toBe(false);
});
it('publicação de musculação salva registro manual e edição recupera post antigo sem duplicar',async()=>{
  const upload=await send(0,'post','/assets',{requestId:'retro-calendar-photo',image:'data:image/jpeg;base64,'+readFileSync('assets/demo-social/lucas.jpg').toString('base64'),thumbnail:'data:image/jpeg;base64,'+readFileSync('assets/demo-social/lucas-thumb.jpg').toString('base64')});
  const activity={name:'Musculação registrada',modality:'Musculação',startedAt:'2026-01-02T10:00:00-03:00',durationSeconds:1800};
  const before=await db.workoutCompletion.count();
  const manual=await send(0,'post','/posts',{requestId:'manual-strength-calendar',caption:'Treino de hoje',modality:'Musculação',saveToCalendar:true,activity});expect(manual.status,JSON.stringify(manual.body)).toBe(200);expect(manual.body.sessionId).toBeTruthy();
  const old=await send(0,'post','/posts',{requestId:'retro-calendar-post',caption:'Foto já publicada',modality:'Musculação',media:[{assetId:upload.body.id}]});expect(old.body.sessionId).toBeNull();
  const data={caption:'Foto já publicada',visibility:'FRIENDS',saveToCalendar:true,activity,media:[{assetId:upload.body.id}]};
  expect((await send(1,'put',`/posts/${old.body.id}`,data)).status).toBeGreaterThanOrEqual(400);
  const count=await db.trainingSession.count();expect((await send(0,'put',`/posts/${old.body.id}`,data)).status).toBe(200);expect((await send(0,'put',`/posts/${old.body.id}`,data)).status).toBe(200);
  const saved=await db.socialPost.findUniqueOrThrow({where:{id:old.body.id}});expect(saved.sessionId).toBeTruthy();expect(saved.activityDate).toBe('2026-01-02');expect(await db.trainingSession.count()).toBe(count+1);expect(await db.trainingSessionPhoto.count({where:{sessionId:saved.sessionId!}})).toBe(1);expect(await db.workoutCompletion.count()).toBe(before);
  expect((await db.trainingSession.findUniqueOrThrow({where:{id:saved.sessionId!}})).workoutId).toBeNull();
});
it('edição troca modalidade e sessão, preserva fotos e interações e permite desvincular sem apagar histórico',async()=>{
  const before=await db.workoutCompletion.count();
  const photo=await db.trainingSessionPhoto.findFirstOrThrow({where:{sessionId}});
  const post=(await send(0,'post','/posts',{requestId:'editable-linked-session',caption:'Registro editável',modality:'Corrida',visibility:'PUBLIC',sessionId,media:[{sessionPhotoId:photo.id}]})).body;
  await send(2,'post',`/posts/${post.id}/comments`,{requestId:'edit-preserved-comment',content:'Continue!'});
  await send(2,'put',`/posts/${post.id}/reaction`,{type:'FIRE'});
  const target=await db.trainingSession.create({data:{accountId:ids[0],requestId:'edit-strength-target',status:'COMPLETED',name:'Treino A prescrito',modality:'Musculação',startedAt:new Date('2026-01-07T10:00:00Z'),localDate:'2026-01-07',prescription:{exercises:[]}}});
  const foreign=await db.trainingSession.create({data:{accountId:ids[2],requestId:'foreign-edit-target',status:'COMPLETED',name:'Treino de outra pessoa',startedAt:new Date(),localDate:'2026-01-07',prescription:{exercises:[]}}});
  const active=await db.trainingSession.findFirstOrThrow({where:{accountId:ids[0],status:'IN_PROGRESS'}});
  const edit={caption:'Registro editável',visibility:'PUBLIC',modality:'Musculação',sessionId:target.id,saveToCalendar:true,media:[{sessionPhotoId:photo.id}]};
  expect((await send(0,'put',`/posts/${post.id}`,{...edit,sessionId:foreign.id})).status).toBe(409);
  expect((await send(0,'put',`/posts/${post.id}`,{...edit,sessionId:active.id})).status).toBe(409);
  expect((await send(0,'put',`/posts/${post.id}`,{...edit,modality:'Corrida'})).status).toBe(400);
  expect((await send(0,'put',`/posts/${post.id}`,{...edit,modality:''})).status).toBe(400);
  for(let i=0;i<2;i++)expect((await send(0,'put',`/posts/${post.id}`,edit)).status).toBe(200);
  const updated=(await get(0,`/posts/${post.id}`)).body;
  expect(updated).toMatchObject({sessionId:target.id,modality:'Musculação',activityName:target.name,activityDate:target.localDate,commentCount:1,reactions:{total:1}});
  expect(await db.trainingSessionPhoto.count({where:{sessionId:target.id}})).toBe(1);
  expect(await db.trainingSessionPhoto.findUnique({where:{id:photo.id}})).not.toBeNull();
  expect(Buffer.from((await agents[0].get(updated.media[0].url)).body)).toEqual(Buffer.from(photo.image));
  const detached=await send(0,'put',`/posts/${post.id}`,{caption:'Agora caminhada',visibility:'PUBLIC',modality:'Caminhada',sessionId:null,saveToCalendar:false});expect(detached.status).toBe(200);
  const unlinked=(await get(0,`/posts/${post.id}`)).body;expect(unlinked).toMatchObject({sessionId:null,modality:'Caminhada',activityName:'',activityDate:null,commentCount:1,reactions:{total:1}});
  expect(Buffer.from((await agents[0].get(unlinked.media[0].url)).body)).toEqual(Buffer.from(photo.image));
  expect(await db.trainingSession.count({where:{id:{in:[target.id,sessionId]}}})).toBe(2);expect(await db.workoutCompletion.count()).toBe(before);
  const ownPhotoCount=await db.trainingSessionPhoto.count({where:{sessionId:target.id}});
  expect((await send(0,'put',`/posts/${post.id}`,{...edit,media:[{sessionPhotoId:'missing-photo'}]})).status).toBe(404);
  expect((await get(0,`/posts/${post.id}`)).body.sessionId).toBeNull();expect(await db.trainingSessionPhoto.count({where:{sessionId:target.id}})).toBe(ownPhotoCount);
});
it('paginação por cursor estável e leitura de notificações limitada ao destinatário',async()=>{
  for(let i=0;i<15;i++)await db.socialPost.create({data:{authorId:ids[2],requestId:`page-${i}`,caption:`Página ${i}`,modality:'Corrida',visibility:'PUBLIC',createdAt:new Date('2026-01-10T10:00:00Z')}});
  const first=(await get(2,'/feed?scope=discover')).body;expect(first.items).toHaveLength(12);expect(first.nextCursor).toBeTruthy();const next=(await get(2,'/feed?scope=discover&cursor='+first.nextCursor)).body;expect(next.items.every((p:any)=>!first.items.some((old:any)=>old.id===p.id))).toBe(true);expect((await get(0,'/feed?cursor=invalid')).status).toBe(400);
  const news=(await get(0,'/notifications')).body;expect(news.unreadCount).toBeGreaterThan(0);await send(2,'post','/notifications/read',{ids:news.items.map((n:any)=>n.id)});expect((await get(0,'/notifications')).body.unreadCount).toBe(news.unreadCount);await send(0,'post','/notifications/read',{ids:news.items.map((n:any)=>n.id)});expect((await get(0,'/notifications')).body.unreadCount).toBe(0);
});

it('avatar é único, versionado e atualizado em posts antigos, comentários, reações, amizades e notificações',async()=>{
  const beforePhotos=await db.trainingSessionPhoto.count();
  const upload=async(name:string)=>send(0,'post','/assets',{requestId:'avatar-'+name+'-test',image:'data:image/jpeg;base64,'+readFileSync(`assets/demo-social/${name}.jpg`).toString('base64'),thumbnail:'data:image/jpeg;base64,'+readFileSync(`assets/demo-social/${name}-thumb.jpg`).toString('base64')});
  const first=await upload('camila'),second=await upload('lucas');expect(first.status).toBe(200);expect(second.status).toBe(200);
  const change=async(id:string|null)=>send(0,'put','/profile',{bio:'Bio preservada',discoverable:false,notificationsEnabled:true,avatarAssetId:id});
  expect((await send(1,'put','/profile',{avatarAssetId:first.body.id})).status).toBe(404);
  expect((await change(first.body.id)).status).toBe(200);
  const url=(await get(1,'/posts/'+publicPost.id)).body.author.avatarUrl;expect(url).toContain('?v='+first.body.id);
  const full=await get(0,`/users/${ids[0]}/avatar?full=1`);expect(full.status).toBe(200);expect(Buffer.from(full.body)).toEqual(readFileSync('assets/demo-social/camila.jpg'));expect(full.headers['cache-control']).toBe('private, no-store');
  expect((await get(1,`/users/${ids[0]}/avatar?full=1`)).status).toBe(404);expect((await request(app).get('/api/social/users/'+ids[0]+'/avatar')).status).toBe(401);
  const post=await db.socialPost.findFirstOrThrow({where:{authorId:ids[2],visibility:'PUBLIC',deletedAt:null}});
  await send(0,'post',`/posts/${post.id}/comments`,{requestId:'avatar-comment-test',content:'Avatar atualizado'});await send(0,'put',`/posts/${post.id}/reaction`,{type:'STRONG'});await send(0,'post',`/friends/${ids[2]}`);
  const check=async(expected:string|null)=>{
    expect((await get(1,'/posts/'+publicPost.id)).body.author.avatarUrl).toBe(expected);
    expect((await get(2,`/posts/${post.id}/comments`)).body.items.find((c:any)=>c.author.id===ids[0]).author.avatarUrl).toBe(expected);
    expect((await get(2,`/posts/${post.id}/reactions`)).body.items.find((u:any)=>u.id===ids[0]).avatarUrl).toBe(expected);
    expect((await get(2,'/notifications')).body.items.find((n:any)=>n.actor.id===ids[0]).actor.avatarUrl).toBe(expected);
    expect((await get(2,'/friends')).body.find((f:any)=>f.user.id===ids[0]).user.avatarUrl).toBe(expected);
  };
  await check(url);expect((await change(second.body.id)).status).toBe(200);await check(`/api/social/users/${ids[0]}/avatar?v=${second.body.id}`);
  expect((await change(null)).status).toBe(200);await check(null);expect((await get(0,`/users/${ids[0]}/avatar`)).status).toBe(404);
  expect(await db.socialAsset.count({where:{id:{in:[first.body.id,second.body.id]}}})).toBe(2);expect(await db.trainingSessionPhoto.count()).toBe(beforePhotos);
});

it('sair do grupo revoga acesso inclusive ao autor e aos bytes das fotos de grupo',async()=>{
  expect((await agents[0].post('/api/fitness-groups/'+groupId+'/leave').set(headers).send({})).status).toBe(200);
  expect((await get(0,'/posts/'+groupPost.id)).status).toBe(404);
  expect((await agents[0].get(groupPost.media[0].url)).status).toBe(404);
  expect((await get(1,'/posts/'+groupPost.id)).status).toBe(200);
});

it('exclusão pelo calendário pergunta se remove o feed e restringe a remoção às publicações vinculadas', async () => {
  const local = request.agent(app), foreign = request.agent(app);
  await local.post('/api/auth/register').set(headers).send({name:'Escolha calendário',email:'calendar-choice@example.test',password:'teste123',role:'student'});
  await foreign.post('/api/auth/register').set(headers).send({name:'Outro calendário',email:'calendar-choice-other@example.test',password:'teste123',role:'student'});
  await local.put('/api/social/profile').set(headers).send({});
  const unrelated = await local.post('/api/social/posts').set(headers).send({requestId:'calendar-choice-unrelated',caption:'Outra publicação',modality:'Corrida'});
  for (const removeFeed of [false,true]) {
    const s = await local.post('/api/me/training-sessions').set(headers).send({requestId:'calendar-choice-session-'+removeFeed,name:'Escolha calendário',modality:'Corrida',startedAt:'2026-02-04T08:00:00-03:00',durationSeconds:1800});
    const posts=[];
    for(let i=0;i<2;i++) posts.push((await local.post('/api/social/posts').set(headers).send({requestId:`calendar-choice-post-${removeFeed}-${i}`,caption:'Vinculada',modality:'Corrida',sessionId:s.body.id})).body.id);
    const endpoint='/api/me/training-sessions/'+s.body.id;
    expect((await foreign.delete(endpoint).set(headers).send({confirm:true,deleteFromFeed:true})).status).toBe(404);
    expect((await local.delete(endpoint).set(headers).send({confirm:true,deleteFromFeed:'sim'})).status).toBe(400);
    expect((await local.delete(endpoint).set(headers).send({confirm:true,deleteFromFeed:removeFeed})).status).toBe(200);
    expect(await db.socialPost.count({where:{id:{in:posts},deletedAt:null}})).toBe(removeFeed?0:2);
    expect((await local.get('/api/me/workout-calendar/day?date=2026-02-04')).body).toEqual([]);
    if(!removeFeed) {
      expect((await local.delete(endpoint).set(headers).send({confirm:true,deleteFromFeed:true})).status).toBe(200);
      expect(await db.socialPost.count({where:{id:{in:posts},deletedAt:null}})).toBe(0);
    }
  }
  expect((await db.socialPost.findUniqueOrThrow({where:{id:unrelated.body.id}})).deletedAt).toBeNull();
});
