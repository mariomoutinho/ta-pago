import { test,expect } from '@playwright/test';
import { mkdtempSync,writeFileSync,readFileSync,rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createHash,randomBytes } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import type { Server } from 'node:http';
import { createDb } from '../../../server/db';
import { createTestApp,provisionPersonal } from '../fixtures';
const folder=mkdtempSync(path.join(tmpdir(),'tapago-social-browser-')),url=`file:${folder}/test.db`,db=createDb(url),base='http://127.0.0.1:3213',headers={'X-Requested-With':'TaPago','Content-Type':'application/json'};let server:Server;
test.beforeAll(async()=>{writeFileSync(path.join(folder,'test.db'),'');execFileSync(process.execPath,[path.resolve('node_modules/prisma/build/index.js'),'migrate','deploy'],{env:{...process.env,PERSONAL_DATABASE_URL:url},stdio:'pipe'});process.env.PERSONAL_APP_ORIGINS=base;server=createTestApp(db).listen(3213,'127.0.0.1');});
test.afterAll(async()=>{await new Promise<void>(r=>server.close(()=>r()));await db.$disconnect();if(!path.resolve(folder).startsWith(path.resolve(tmpdir())+path.sep))throw Error('Diretório de teste inválido');rmSync(folder,{recursive:true,force:true});});
for(const theme of ['dark','light'])test(`foto no feed atualiza calendário e permite recuperar publicação antiga ${theme}`,async({page,context})=>{
  test.setTimeout(90000);await page.addInitScript(value=>localStorage.setItem('tapago.theme',value),theme);await page.setViewportSize({width:393,height:852});
  const teacher=await provisionPersonal(db,{name:'Professor calendário',email:`calendar-teacher-${theme}@example.test`,password:'teste123'});
  const user=await db.user.create({data:{name:'Atleta calendário',email:`calendar-feed-${theme}@example.test`,role:'student',passwordHash:'disabled-test'}}),token=randomBytes(32).toString('hex');
  await db.session.create({data:{id:createHash('sha256').update(token).digest('hex'),userId:user.id,expiresAt:new Date('9999-12-31T23:59:59Z')}});await db.socialProfile.create({data:{userId:user.id}});await db.student.create({data:{accountId:user.id,personalId:teacher.id,linkStatus:'active',name:user.name,startDate:'2026-01-01',mainGoal:''}});
  await context.addCookies([{name:'tapago_session',value:token,url:base,httpOnly:true,sameSite:'Strict'}]);
  await page.goto(base+'/social/nova');await expect(page.getByRole('switch',{name:'Salvar no meu calendário',exact:true})).toBeChecked();await expect(page.getByLabel('Nome da atividade',{exact:true})).toHaveValue('Atividade');
  await page.getByLabel('Descrição da atividade',{exact:true}).fill('Foto de hoje com calendário '+theme);
  if(theme==='dark'){
    await page.evaluate(()=>{navigator.mediaDevices.getUserMedia=async()=>{throw new DOMException('webcam indisponível','NotReadableError');};});
    await page.getByRole('button',{name:'Usar câmera para publicação',exact:true}).click();await expect(page.getByRole('status')).toContainText('A câmera selecionada');
    await page.screenshot({path:'data/local-camera-unavailable.png'});
  }
  const chooser=page.waitForEvent('filechooser');await page.getByRole('button',{name:theme==='dark'?'Escolher fotografia':'Adicionar fotografias',exact:true}).click();await(await chooser).setFiles('assets/demo-social/lucas.jpg');await expect(page.getByRole('img',{name:'Fotografia selecionada 1',exact:true})).toBeVisible();await page.getByRole('button',{name:'Publicar',exact:true}).click();await expect(page).toHaveURL(base+'/');
  const post=await db.socialPost.findFirstOrThrow({where:{authorId:user.id,caption:'Foto de hoje com calendário '+theme}});expect(post.sessionId).toBeTruthy();expect(await db.trainingSessionPhoto.count({where:{sessionId:post.sessionId!}})).toBe(1);
  const day=await page.request.get(base+'/api/me/workout-calendar/day?date='+post.activityDate);expect(day.status()).toBe(200);expect((await day.json()).some((s:any)=>s.id===post.sessionId&&s.photos.length===1)).toBe(true);
  await page.goto(base+'/perfil');await expect(page.getByTestId('student-calendar')).toBeVisible();await page.screenshot({path:`data/social-calendar-${theme}.png`});
  const asset=await page.request.post(base+'/api/social/assets',{headers,data:{requestId:'retro-browser-photo-'+theme,image:'data:image/jpeg;base64,'+readFileSync('assets/demo-social/helena.jpg').toString('base64'),thumbnail:'data:image/jpeg;base64,'+readFileSync('assets/demo-social/helena-thumb.jpg').toString('base64')}});expect(asset.status()).toBe(200);
  const old=await page.request.post(base+'/api/social/posts',{headers,data:{requestId:'retro-browser-post-'+theme,caption:'Foto anterior',modality:'Musculação',media:[{assetId:(await asset.json()).id}]}});expect(old.status()).toBe(200);const oldId=(await old.json()).id;
  await page.goto(base+'/social/nova?editar='+oldId);await expect(page.getByRole('switch',{name:'Salvar no meu calendário',exact:true})).not.toBeChecked();await page.getByRole('switch',{name:'Salvar no meu calendário',exact:true}).click();await expect(page.getByRole('img',{name:'Fotografia selecionada 1',exact:true})).toBeVisible();await page.getByRole('button',{name:'Salvar publicação',exact:true}).click();await expect(page).toHaveURL(base+'/');
  const updated=await db.socialPost.findUniqueOrThrow({where:{id:oldId}});expect(updated.sessionId).toBeTruthy();expect(await db.trainingSessionPhoto.count({where:{sessionId:updated.sessionId!}})).toBe(1);
  await page.goto(base+'/social/nova?editar='+oldId);await expect(page.getByRole('switch',{name:'Salvar no meu calendário',exact:true})).toBeChecked();await page.getByRole('button',{name:'Salvar publicação',exact:true}).click();await expect(page).toHaveURL(base+'/');expect(await db.trainingSession.count({where:{accountId:user.id}})).toBe(2);expect(await db.workoutCompletion.count({where:{trainingSession:{accountId:user.id}}})).toBe(0);expect(await db.socialPost.count({where:{authorId:user.id}})).toBe(2);
  const target=await db.trainingSession.create({data:{accountId:user.id,requestId:'edit-target-'+theme,status:'COMPLETED',name:'Corrida para vincular',modality:'Corrida',localDate:'2026-01-07',startedAt:new Date('2026-01-07T11:00:00Z'),prescription:{exercises:[]}}});
  await page.goto(base+'/social/nova?editar='+oldId);
  await page.getByRole('button',{name:'Categoria (opcional): Musculação',exact:true}).click();await page.getByRole('radio',{name:'Corrida',exact:true}).click();
  await expect(page.getByRole('switch',{name:'Salvar no meu calendário',exact:true})).not.toBeChecked();
  await page.getByRole('button',{name:'Treino ou atividade: Sem vincular atividade',exact:true}).click();await page.getByRole('radio',{name:/Corrida para vincular/}).click();
  await expect(page.getByRole('img',{name:'Fotografia selecionada 1',exact:true})).toBeVisible();await page.screenshot({path:`data/edit-post-${theme}.png`});
  await page.getByRole('button',{name:'Salvar publicação',exact:true}).click();await expect(page).toHaveURL(base+'/');
  expect(await db.socialPost.findUniqueOrThrow({where:{id:oldId}})).toMatchObject({modality:'Corrida',sessionId:target.id});expect(await db.trainingSessionPhoto.count({where:{sessionId:target.id}})).toBe(1);
  await page.goto(base+'/social/nova?editar='+oldId);await expect(page.getByRole('button',{name:/Treino ou atividade: Corrida para vincular/})).toBeVisible();
  await page.getByRole('button',{name:/Treino ou atividade: Corrida para vincular/}).click();await page.getByRole('radio',{name:'Sem vincular atividade',exact:true}).click();await page.getByRole('button',{name:'Salvar publicação',exact:true}).click();await expect(page).toHaveURL(base+'/');
  expect((await db.socialPost.findUniqueOrThrow({where:{id:oldId}})).sessionId).toBeNull();expect(await db.trainingSession.count({where:{accountId:user.id}})).toBe(3);expect(await db.trainingSessionPhoto.count({where:{sessionId:updated.sessionId!}})).toBe(1);
});
for(const theme of ['dark','light'])test(`fluxos sociais persistidos, gestos, comentários, fotos e calendário ${theme}`,async({page,context})=>{
  test.setTimeout(150000);page.setDefaultTimeout(12000);await page.setViewportSize({width:393,height:852});await page.addInitScript(value=>localStorage.setItem('tapago.theme',value),theme);
  const teacher=await provisionPersonal(db,{name:'Professor social',email:`teacher-social-${theme}@example.test`,password:'teste123'}),ids:string[]=[],tokens:string[]=[];
  for(let i=0;i<3;i++){const user=await db.user.create({data:{name:i===1?'Amiga de teste '+theme:['Atleta de teste','Amiga de teste','Visitante de teste'][i],email:`social-browser-${theme}-${i}@example.test`,role:'student',passwordHash:'disabled-test'}});ids.push(user.id);const token=randomBytes(32).toString('hex');tokens.push(token);await db.session.create({data:{id:createHash('sha256').update(token).digest('hex'),userId:user.id,expiresAt:new Date('9999-12-31T23:59:59Z')}});await db.student.create({data:{accountId:user.id,personalId:teacher.id,linkStatus:'active',name:user.name,startDate:'2026-01-01',mainGoal:'Atividade'}});if(i>0)await db.socialProfile.create({data:{userId:user.id}});}
  const req=async(who:number,method:string,route:string,body?:unknown)=>{const r=await fetch(base+'/api'+route,{method,headers:{...headers,Cookie:`tapago_session=${tokens[who]}`},...(body?{body:JSON.stringify(body)}:{})});const value=await r.json();expect(r.status,JSON.stringify(value)).toBe(200);return value;};
  await context.addCookies([{name:'tapago_session',value:tokens[0],url:base,httpOnly:true,sameSite:'Strict'}]);await page.goto(base);await page.getByRole('button',{name:'Participar da comunidade',exact:true}).click();await expect(page.getByRole('button',{name:'Participar da comunidade',exact:true})).toHaveCount(0);
  await page.getByRole('button',{name:'Buscar pessoas',exact:true}).click();await page.getByLabel('Encontrar pessoas',{exact:true}).fill('Amiga de teste '+theme);await page.getByRole('button',{name:'Ver perfil',exact:true}).click();await page.getByRole('button',{name:'Adicionar amigo',exact:true}).click();await expect(page.getByRole('button',{name:'Solicitação enviada · cancelar',exact:true})).toBeVisible();const friendship=await db.friendship.findFirstOrThrow({where:{requesterId:ids[0],recipientId:ids[1]}});await req(1,'PUT',`/social/friends/${friendship.id}`,{action:'ACCEPT'});
  const asset=await req(1,'POST','/social/assets',{requestId:'browser-photo-'+theme,image:'data:image/jpeg;base64,'+readFileSync('assets/demo-social/camila.jpg').toString('base64'),thumbnail:'data:image/jpeg;base64,'+readFileSync('assets/demo-social/camila-thumb.jpg').toString('base64')});const post=await req(1,'POST','/social/posts',{requestId:'browser-friend-post-'+theme,caption:'Meu treino de hoje! 💪',modality:'Musculação',media:[{assetId:asset.id}]});
  await page.goto(base);const card=page.getByTestId('social-post-'+post.id);await expect(card).toBeVisible();await expect(card.getByRole('img',{name:'Fotografia da publicação 1',exact:true})).toBeVisible();
  const react=card.getByRole('button',{name:'Reagir',exact:true});await react.click();await expect(card.getByRole('button',{name:'Remover minha reação',exact:true})).toBeVisible();expect((await db.socialPostReaction.findUniqueOrThrow({where:{postId_userId:{postId:post.id,userId:ids[0]}}})).type).toBe('STRONG');
  await card.getByRole('button',{name:'Remover minha reação',exact:true}).click();const hold=card.getByRole('button',{name:'Reagir',exact:true});await hold.hover();await page.mouse.down();await page.waitForTimeout(550);await page.mouse.up();await expect(page.getByTestId('reaction-picker')).toBeVisible();expect(await db.socialPostReaction.count({where:{postId:post.id}})).toBe(0);await page.getByRole('button',{name:'Reagir com Fogo',exact:true}).click();await expect(page.getByTestId('reaction-picker')).toHaveCount(0);expect((await db.socialPostReaction.findUniqueOrThrow({where:{postId_userId:{postId:post.id,userId:ids[0]}}})).type).toBe('FIRE');
  await card.getByRole('button',{name:'Remover minha reação',exact:true}).hover();await page.mouse.down();const drag=await card.boundingBox();await page.mouse.move(drag!.x+8,drag!.y+8,{steps:8});await page.waitForTimeout(550);await page.mouse.up();await expect(page.getByTestId('reaction-picker')).toHaveCount(0);expect(await db.socialPostReaction.count({where:{postId:post.id}})).toBe(1);
  await card.getByRole('button',{name:'Escolher reação',exact:true}).click();await page.getByTestId('reaction-backdrop').click({position:{x:2,y:2}});expect(await db.socialPostReaction.count({where:{postId:post.id}})).toBe(1);
  await card.getByRole('button',{name:'Ver 1 reações',exact:true}).click();await expect(page.getByText('Atleta de teste',{exact:true})).toBeVisible();await page.getByRole('button',{name:'Fechar',exact:true}).click();
  await card.getByRole('button',{name:'Ver 0 comentários',exact:true}).click();await page.getByLabel('Escreva um comentário',{exact:true}).fill('Comentário persistido! 🔥');await page.route(`**/api/social/posts/${post.id}/comments`,route=>route.request().method()==='POST'?route.fulfill({status:503,json:{error:'Envio indisponível no teste'}}):route.continue(),{times:1});await page.getByRole('button',{name:'Enviar comentário',exact:true}).click();await expect(page.getByText('Envio indisponível no teste',{exact:true})).toBeVisible();await expect(page.getByLabel('Escreva um comentário',{exact:true})).toHaveValue('Comentário persistido! 🔥');await page.getByRole('button',{name:'Enviar comentário',exact:true}).click();await expect(page.getByText('Comentário persistido! 🔥',{exact:true})).toBeVisible();expect(await db.socialComment.count({where:{postId:post.id,authorId:ids[0]}})).toBe(1);
  await page.getByRole('button',{name:'Opções do comentário de Atleta de teste',exact:true}).click();await page.getByRole('button',{name:'Editar comentário',exact:true}).click();await page.getByLabel('Comentário',{exact:true}).fill('Comentário editado 💪');await page.getByRole('button',{name:'Salvar comentário',exact:true}).click();await expect(page.getByTestId('dialog-panel')).toHaveCount(0);await expect(page.getByText('Comentário editado 💪',{exact:true})).toBeVisible();const composer=await page.getByLabel('Escreva um comentário',{exact:true}).boundingBox(),nav=await page.getByRole('tab',{name:'Início',exact:true}).boundingBox();expect(composer!.y+composer!.height).toBeLessThan(nav!.y);
  for(let i=0;i<21;i++)await db.socialComment.create({data:{postId:post.id,authorId:ids[1],requestId:`bulk-comment-${theme}-${i}`,content:'Mensagem '+i}});await page.reload();await page.getByLabel('Escreva um comentário',{exact:true}).fill('Comentário além da primeira página');await page.getByRole('button',{name:'Enviar comentário',exact:true}).click();await expect(page.getByText('Comentário além da primeira página',{exact:true})).toBeAttached();
  await page.goto(base+'/social/nova');await page.getByLabel('Descrição da atividade',{exact:true}).fill('Nova publicação com fotos');let chooser=page.waitForEvent('filechooser');await page.getByRole('button',{name:'Adicionar fotografias',exact:true}).click();await(await chooser).setFiles('assets/demo-social/lucas.jpg');await expect(page.getByRole('img',{name:'Fotografia selecionada 1',exact:true})).toBeVisible();chooser=page.waitForEvent('filechooser');await page.getByRole('button',{name:'Adicionar fotografias',exact:true}).click();await(await chooser).setFiles('assets/demo-social/helena.jpg');await expect(page.getByRole('button',{name:'Mover fotografia 2 para antes',exact:true})).toBeVisible();await page.getByRole('button',{name:'Mover fotografia 2 para antes',exact:true}).click();await page.getByRole('button',{name:'Remover fotografia 2',exact:true}).click();await expect(page.getByRole('button',{name:'Remover fotografia 2',exact:true})).toHaveCount(0);
  await expect(page.getByRole('switch',{name:'Salvar no meu calendário',exact:true})).toBeChecked();await page.getByRole('switch',{name:'Salvar no meu calendário',exact:true}).click();await page.getByRole('button',{name:'Publicar',exact:true}).scrollIntoViewIfNeeded();await page.getByRole('button',{name:'Publicar',exact:true}).click();await expect(page).toHaveURL(base+'/');const own=await db.socialPost.findFirstOrThrow({where:{authorId:ids[0],caption:'Nova publicação com fotos'}});expect(await db.trainingSession.count({where:{accountId:ids[0]}})).toBe(0);expect(await db.socialPostMedia.count({where:{postId:own.id}})).toBe(1);
  await page.goto(base+'/social/nova');await page.getByRole('button',{name:'Categoria (opcional): Sem categoria',exact:true}).click();await page.getByRole('radio',{name:'Corrida',exact:true}).click();await page.getByLabel('Nome da atividade',{exact:true}).fill('Corrida social no calendário');await page.getByRole('button',{name:/Escolher data:/}).click();await page.getByTestId('activity-date-calendar').getByRole('button',{name:/^01\//}).first().click();await page.getByLabel('Descrição da atividade',{exact:true}).fill('Concluída no início do mês');await page.getByRole('switch',{name:'Compartilhar no feed',exact:true}).click();await page.getByRole('button',{name:'Salvar atividade',exact:true}).scrollIntoViewIfNeeded();await page.getByRole('button',{name:'Salvar atividade',exact:true}).click();await expect(page).toHaveURL(base+'/perfil');await expect(page.getByTestId('student-calendar')).toBeVisible();const activity=await db.trainingSession.findFirstOrThrow({where:{accountId:ids[0],name:'Corrida social no calendário'}});expect(activity.status).toBe('COMPLETED');expect(await db.workoutCompletion.count()).toBe(0);
  await page.goto(base+`/social/nova?sessao=${activity.id}`);await page.getByLabel('Descrição da atividade',{exact:true}).fill('Compartilhando a mesma sessão');await page.getByRole('button',{name:'Publicar',exact:true}).scrollIntoViewIfNeeded();await page.getByRole('button',{name:'Publicar',exact:true}).click();await expect(page).toHaveURL(base+'/');expect(await db.trainingSession.count({where:{accountId:ids[0]}})).toBe(1);
  await page.goto(base+`/social/nova?editar=${own.id}`);await page.getByLabel('Descrição da atividade',{exact:true}).fill('Legenda revisada');await page.getByRole('button',{name:'Salvar publicação',exact:true}).scrollIntoViewIfNeeded();await page.getByRole('button',{name:'Salvar publicação',exact:true}).click();await expect(page).toHaveURL(base+'/');expect((await db.socialPost.findUniqueOrThrow({where:{id:own.id}})).caption).toBe('Legenda revisada');
  await page.goto(base);await page.getByRole('button',{name:'Notificações',exact:true}).click();await expect(page.getByText('Comunidade Tá Pago',{exact:true})).toBeVisible();await page.getByRole('button',{name:'Marcar como lidas',exact:true}).click();await expect(page.getByTestId('social-unread-indicator')).toHaveCount(0);
});

for (const theme of ['dark', 'light']) test(`excluir publicação no feed e pelo calendário: ${theme}`, async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-11-29T18:00:00Z'));
  await page.addInitScript(value => localStorage.setItem('tapago.theme', value), theme);
  await page.setViewportSize({ width: 393, height: 852 });
  await page.request.post(base + '/api/auth/register', { headers, data: { name: 'Aluno exclusão', email: `delete-calendar-${theme}@example.test`, password: 'teste123', role: 'student' } });
  await page.request.put(base + '/api/social/profile', { headers, data: {} });
  const session = await (await page.request.post(base + '/api/me/training-sessions', { headers, data: { requestId: 'delete-ui-session-' + theme, name: 'Corrida exclusão', modality: 'Corrida', startedAt: '2026-11-28T08:00:00-03:00', durationSeconds: 1800 } })).json();
  const posts = [];
  for (const kind of ['feed', 'calendar']) posts.push(await (await page.request.post(base + '/api/social/posts', { headers, data: { requestId: `delete-ui-${kind}-${theme}`, caption: `Publicação ${kind}`, modality: 'Corrida', sessionId: session.id } })).json());
  await page.goto(base + '/');
  await page.getByTestId(`social-post-${posts[0].id}`).getByRole('button', { name: 'Opções da publicação de Aluno exclusão' }).click();
  await page.getByRole('button', { name: 'Excluir publicação', exact: true }).click();
  await expect(page.getByText('Deseja excluir também a atividade do calendário?', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Cancelar', exact: true }).click();
  expect((await db.socialPost.findUniqueOrThrow({ where: { id: posts[0].id } })).deletedAt).toBeNull();
  await page.getByRole('button', { name: 'Excluir publicação', exact: true }).click();
  await page.getByRole('button', { name: 'Excluir só do feed', exact: true }).click();
  await expect(page.getByTestId(`social-post-${posts[0].id}`)).toHaveCount(0);
  expect((await db.trainingSession.findUniqueOrThrow({ where: { id: session.id } })).status).toBe('COMPLETED');
  await page.goto(base + '/perfil');
  const calendar = page.getByTestId('student-calendar');
  await calendar.getByRole('button', { name: /^28\/11\/2026, 1 treino concluído/ }).click();
  await page.getByRole('button', { name: 'Consultar sessão Corrida exclusão', exact: true }).click();
  await page.getByRole('button', { name: 'Excluir publicação', exact: true }).click();
  await page.screenshot({ path: `data/delete-publication-${theme}.png`, animations: 'disabled' });
  await page.getByRole('button', { name: 'Excluir do feed e do calendário', exact: true }).click();
  await expect(page.getByText('Histórico da sessão', { exact: true })).toHaveCount(0);
  await expect(calendar.getByRole('button', { name: '28/11/2026, Sem registro', exact: true })).toBeVisible();
  await expect(page.getByTestId('student-month-total')).toHaveText('0');
  expect((await db.socialPost.findUniqueOrThrow({ where: { id: posts[1].id } })).deletedAt).not.toBeNull();
});

for (const theme of ['dark', 'light']) test(`excluir atividade sem publicação pelo calendário: ${theme}`, async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-03T18:00:00Z'));
  await page.addInitScript(value => localStorage.setItem('tapago.theme', value), theme);
  await page.setViewportSize({ width: 393, height: 852 });
  await page.request.post(base + '/api/auth/register', { headers, data: { name: 'Aluno calendário', email: `delete-activity-${theme}@example.test`, password: 'teste123', role: 'student' } });
  await page.request.put(base + '/api/social/profile', { headers, data: {} });
  for (const kind of ['sem postagem', 'postagem apagada']) {
    const session = await (await page.request.post(base + '/api/me/training-sessions', { headers, data: { requestId: `calendar-only-${kind}-${theme}`, name: kind, modality: 'Corrida', startedAt: '2026-12-01T08:00:00-03:00', durationSeconds: 1800 } })).json();
    if (kind === 'postagem apagada') {
      const post = await (await page.request.post(base + '/api/social/posts', { headers, data: { requestId: `calendar-deleted-post-${theme}`, caption: 'Publicação removida', modality: 'Corrida', sessionId: session.id } })).json();
      expect((await page.request.delete(base + `/api/social/posts/${post.id}`, { headers, data: { confirm: true } })).status()).toBe(200);
    }
  }
  await page.goto(base + '/perfil');
  const calendar = page.getByTestId('student-calendar');
  await calendar.getByRole('button', { name: /^01\/12\/2026, 2 treinos concluídos/ }).click();
  await page.getByRole('button', { name: 'Consultar sessão sem postagem', exact: true }).click();
  await page.getByRole('button', { name: 'Excluir atividade do calendário', exact: true }).click();
  await page.getByRole('button', { name: 'Cancelar', exact: true }).click();
  await page.getByRole('button', { name: 'Excluir atividade do calendário', exact: true }).click();
  await page.screenshot({ path: `data/calendar-only-delete-${theme}.png`, animations: 'disabled' });
  await page.getByRole('button', { name: 'Excluir só do calendário', exact: true }).click();
  await expect(page.getByTestId('student-month-total')).toHaveText('1');
  await calendar.getByRole('button', { name: /^01\/12\/2026, 1 treino concluído/ }).click();
  await page.getByRole('button', { name: 'Consultar sessão postagem apagada', exact: true }).click();
  await page.getByRole('button', { name: 'Excluir atividade do calendário', exact: true }).click();
  await page.getByRole('button', { name: 'Excluir só do calendário', exact: true }).click();
  await expect(calendar.getByRole('button', { name: '01/12/2026, Sem registro', exact: true })).toBeVisible();
  await expect(page.getByTestId('student-month-total')).toHaveText('0');
});

for(const theme of ['dark','light']) test(`calendário oferece excluir também do feed: ${theme}`,async({page})=>{
  await page.clock.setFixedTime(new Date('2026-12-03T18:00:00Z'));
  await page.addInitScript(value=>localStorage.setItem('tapago.theme',value),theme);
  await page.setViewportSize({width:393,height:852});
  await page.request.post(base+'/api/auth/register',{headers,data:{name:'Aluno escolha feed',email:`calendar-feed-choice-${theme}@example.test`,password:'teste123',role:'student'}});
  await page.request.put(base+'/api/social/profile',{headers,data:{}});
  const records=[];
  for(const day of ['01','02']) {
    const s=await(await page.request.post(base+'/api/me/training-sessions',{headers,data:{requestId:`choice-session-${theme}-${day}`,name:'Corrida '+day,modality:'Corrida',startedAt:`2026-12-${day}T08:00:00-03:00`,durationSeconds:1800}})).json();
    const posts=[];
    for(let i=0;i<2;i++)posts.push(await(await page.request.post(base+'/api/social/posts',{headers,data:{requestId:`choice-post-${theme}-${day}-${i}`,caption:'Postagem vinculada '+i,modality:'Corrida',sessionId:s.id}})).json());
    records.push({day,session:s,posts});
  }
  await page.goto(base+'/perfil');
  const calendar=page.getByTestId('student-calendar');
  for(const {day,session,posts} of records){
    await calendar.getByRole('button',{name:new RegExp(`^${day}/12/2026, 1 treino concluído`)}).click();
    await page.getByRole('button',{name:'Consultar sessão Corrida '+day,exact:true}).click();
    await page.getByRole('button',{name:'Excluir atividade do calendário',exact:true}).click();
    await expect(page.getByText('Deseja excluir também as publicações desta atividade no feed?',{exact:true})).toBeVisible();
    await page.getByRole('button',{name:'Cancelar',exact:true}).click();
    expect((await db.trainingSession.findUniqueOrThrow({where:{id:session.id}})).status).toBe('COMPLETED');
    await page.getByRole('button',{name:'Excluir atividade do calendário',exact:true}).click();
    await page.screenshot({path:`data/calendar-feed-choice-${theme}.png`,animations:'disabled'});
    await page.getByRole('button',{name:day==='01'?'Excluir só do calendário':'Excluir do calendário e do feed',exact:true}).click();
    await expect(calendar.getByRole('button',{name:`${day}/12/2026, Sem registro`,exact:true})).toBeVisible();
    expect(await db.socialPost.count({where:{id:{in:posts.map(p=>p.id)},deletedAt:null}})).toBe(day==='01'?2:0);
  }
  await expect(page.getByTestId('student-month-total')).toHaveText('0');
});

for(const theme of ['dark','light'])test(`registro unificado com e sem foto no feed calendário e ambos: ${theme}`,async({page})=>{
  test.setTimeout(180000);
  await page.clock.setFixedTime(new Date('2026-12-03T18:00:00Z'));
  await page.addInitScript(value=>localStorage.setItem('tapago.theme',value),theme);
  await page.setViewportSize({width:393,height:852});
  const account=await(await page.request.post(base+'/api/auth/register',{headers,data:{name:'Aluno formulário único',email:`unified-${theme}@example.test`,password:'teste123',role:'student'}})).json();
  const cases=[{destination:'feed',photo:false,source:'feed'},{destination:'calendar',photo:true,source:'calendar'},{destination:'both',photo:true,source:'calendar'},{destination:'feed',photo:true,source:'calendar'},{destination:'calendar',photo:false,source:'feed'},{destination:'both',photo:false,source:'feed'}];
  for(const [index,item] of cases.entries()){
    const calendar=item.destination!=='feed',share=item.destination!=='calendar',name=`Registro único ${theme} ${index}`,description='Descrição da atividade '+index;
    if(item.source==='feed'){
      await page.goto(base+'/');await page.getByRole('button',{name:'Nova publicação',exact:true}).click();
    }else{
      await page.goto(base+'/perfil');
      if(index===1){await page.getByTestId('student-calendar').getByRole('button',{name:'01/12/2026, Sem registro',exact:true}).click();await expect(page.getByRole('button',{name:'Escolher data: 01/12/2026',exact:true})).toBeVisible();}
      else await page.getByRole('button',{name:'Registrar atividade',exact:true}).click();
      await page.getByRole('radio',{name:'Outra atividade',exact:true}).click();
    }
    await expect(page.getByRole('button',{name:'Usar câmera para publicação',exact:true})).toBeAttached();
    const feedToggle=page.getByRole('switch',{name:'Compartilhar no feed',exact:true}),calendarToggle=page.getByRole('switch',{name:'Salvar no meu calendário',exact:true});
    if(await feedToggle.isChecked()!==share)await feedToggle.click();
    if(await calendarToggle.isChecked()!==calendar)await calendarToggle.click();
    const modality=page.getByRole('button',{name:/^Categoria \(opcional\):/});
    if((await modality.getAttribute('aria-label'))!=='Categoria (opcional): Corrida'){await modality.click();await page.getByRole('radio',{name:'Corrida',exact:true}).click();}
    if(calendar)await expect(calendarToggle).toBeChecked();else await expect(calendarToggle).not.toBeChecked();
    await page.getByLabel('Nome da atividade',{exact:true}).fill(name);
    if(index!==1){await page.getByRole('button',{name:/^Escolher data:/}).click();await page.getByTestId('activity-date-calendar').getByRole('button',{name:'01/12/2026',exact:true}).click();}
    await page.getByLabel('Horário (HH:MM)',{exact:true}).fill('0810');await expect(page.getByLabel('Horário (HH:MM)',{exact:true})).toHaveValue('08:10');await page.getByLabel('Duração em minutos',{exact:true}).fill('25');await page.getByLabel('Descrição da atividade',{exact:true}).fill(description);
    if(item.photo){const chooser=page.waitForEvent('filechooser');await page.getByRole('button',{name:'Adicionar fotografias',exact:true}).click();await(await chooser).setFiles('assets/demo-social/lucas.jpg');await expect(page.getByRole('img',{name:'Fotografia selecionada 1',exact:true})).toBeVisible();}
    if(index===1){await page.getByRole('switch',{name:'Compartilhar no feed',exact:true}).scrollIntoViewIfNeeded();await page.screenshot({path:`data/unified-activity-top-${theme}.png`,animations:'disabled'});}
    const before=await db.trainingSession.count({where:{accountId:account.user.id}}),save=page.getByRole('button',{name:share?'Publicar':'Salvar atividade',exact:true});
    if(index===1){await page.route('**/api/social/posts',route=>route.request().method()==='POST'?route.fulfill({status:503,json:{error:'Falha temporária no registro único'}}):route.continue(),{times:1});await save.click();await expect(page.getByText('Falha temporária no registro único',{exact:true})).toBeVisible();await expect(page.getByLabel('Descrição da atividade',{exact:true})).toHaveValue(description);await expect(page.getByRole('img',{name:'Fotografia selecionada 1',exact:true})).toBeAttached();}
    const saved=page.waitForResponse(r=>r.url()===base+'/api/social/posts'&&r.request().method()==='POST');await save.click();const response=await saved;expect(response.status(),await response.text()).toBe(200);
    if(item.source==='calendar')await expect(page.getByTestId('dialog-panel')).toHaveCount(0);else await expect(page).toHaveURL(base+(share?'/':'/perfil'));
    const post=await db.socialPost.findFirstOrThrow({where:{authorId:account.user.id,caption:description}});
    expect(post.published).toBe(share);expect(await db.socialPost.count({where:{authorId:account.user.id,caption:description}})).toBe(1);expect(await db.socialPostMedia.count({where:{postId:post.id}})).toBe(item.photo?1:0);
    expect(await db.trainingSession.count({where:{accountId:account.user.id}})).toBe(before+(calendar?1:0));
    if(calendar){const session=await db.trainingSession.findUniqueOrThrow({where:{id:post.sessionId!}});expect(session.name).toBe(name);expect(session.comment).toBe(description);expect(session.localDate).toBe('2026-12-01');expect(session.startedAt.toISOString()).toBe('2026-12-01T11:10:00.000Z');expect(session.durationSeconds).toBe(1500);expect(await db.trainingSessionPhoto.count({where:{sessionId:session.id}})).toBe(item.photo?1:0);}else expect(post.sessionId).toBeNull();
  }
  expect(await db.workoutCompletion.count({where:{trainingSession:{accountId:account.user.id}}})).toBe(0);
});
