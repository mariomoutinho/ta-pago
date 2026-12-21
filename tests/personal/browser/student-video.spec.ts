import{test,expect}from'@playwright/test';
import{mkdtempSync,writeFileSync,rmSync,readFileSync}from'node:fs';import{tmpdir}from'node:os';import path from'node:path';import{execFileSync}from'node:child_process';import type{Server}from'node:http';import{createDb}from'../../../server/db';import{createTestApp,provisionPersonal}from'../fixtures';
import type {Page,Locator} from '@playwright/test';
const folder=mkdtempSync(path.join(tmpdir(),'tapago-student-video-')),url=`file:${folder}/db`,db=createDb(url),base='http://127.0.0.1:3225',headers={'X-Requested-With':'TaPago'};let server:Server;
test.beforeAll(async()=>{writeFileSync(path.join(folder,'db'),'');execFileSync(process.execPath,[path.resolve('node_modules/prisma/build/index.js'),'migrate','deploy'],{env:{...process.env,PERSONAL_DATABASE_URL:url},stdio:'pipe'});process.env.PERSONAL_APP_ORIGINS=base;server=createTestApp(db).listen(3225,'127.0.0.1');});
test.afterAll(async()=>{await new Promise<void>(r=>server.close(()=>r()));await db.$disconnect();rmSync(folder,{recursive:true,force:true});});
const youtubeStub=`window.YT={Player:function(id,options){var frame=document.createElement('iframe');frame.id=id;document.getElementById(id).replaceWith(frame);var player={mute:function(){window.testMuted=true},setVolume:function(v){window.testVolume=v},getIframe:function(){return frame},playVideo:function(){options.events.onStateChange({data:1})},pauseVideo:function(){options.events.onStateChange({data:2})}};setTimeout(function(){options.events.onReady({target:player})},0);return player;}};window.onYouTubeIframeAPIReady();`;
async function swipe(page:Page,player:Locator,dx:number,dy:number,during?:()=>Promise<void>){
 await player.scrollIntoViewIfNeeded();const box=(await player.boundingBox())!,x=box.x+box.width*.7,y=box.y+box.height*.65;
 const session=await page.context().newCDPSession(page);
 try{
  await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
  for(let step=1;step<=8;step++)await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+dx*step/8,y:y+dy*step/8}]});
  await during?.();
  await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 }finally{await session.detach();}
}
for(const device of['mobile','desktop'])test.describe(device,()=>{
 test.use({hasTouch:device==='mobile',isMobile:device==='mobile'});
 for(const theme of['light','dark'])test(`prévia grande, orientações e vídeos silenciosos ${theme} ${device}`,async({page})=>{
  await page.addInitScript(v=>localStorage.setItem('tapago.theme',v),theme);await page.setViewportSize({width:device==='mobile'?390:1280,height:900});
  await page.route('https://www.youtube.com/iframe_api',r=>r.fulfill({contentType:'text/javascript',body:youtubeStub}));
  await page.route(base+'/demo.mp4',r=>r.fulfill({contentType:'video/mp4',body:readFileSync('tests/personal/fixtures/exercise.mp4')}));
  const account=(await(await page.request.post(base+'/api/auth/register',{headers,data:{name:'Aluno vídeo',email:`video-${theme}-${device}@example.test`,password:'teste123',role:'student'}})).json()).user;
  const teacher=await provisionPersonal(db,{name:'Professor vídeo',email:`teacher-${theme}-${device}@example.test`,password:'teste123'});
  const student=await db.student.create({data:{accountId:account.id,personalId:teacher.id,name:'Aluno vídeo',mainGoal:'',startDate:'2026-01-01',linkStatus:'active'}});
  const yt=await db.exercise.create({data:{ownerId:teacher.id,name:'Supino com vídeo',muscleGroup:'Peito',category:'Musculação',videoUrl:'https://youtu.be/M7lc1UVf-VE'}}),local=await db.exercise.create({data:{ownerId:teacher.id,name:'Rosca com vídeo local',muscleGroup:'Braços',category:'Musculação',videoUrl:base+'/demo.mp4'}});
  await db.workoutPlan.create({data:{studentId:student.id,title:'Rotina de vídeo',objective:'',difficulty:'Iniciante',startsAt:'2026-01-01',status:'ativo',publishedAt:new Date(),workouts:{create:{name:'Treino A',orderIndex:0,exercises:{create:[{exerciseId:yt.id,orderIndex:0,notes:'Carga por halter.\nMantenha o tronco estável.',series:[{sets:3,repetitions:'10',load:20,restSeconds:60}]},{exerciseId:local.id,orderIndex:1,notes:'Carga total adicionada, sem contar o equipamento.',series:[{sets:3,repetitions:'10',load:20,restSeconds:60}]}]}}}}});
  await page.goto(base+'/treinos');const later=page.getByRole('button',{name:'Agora não',exact:true});if(await later.isVisible())await later.click();await page.getByRole('link',{name:'Abrir rotina Rotina de vídeo',exact:true}).click();await page.getByRole('button',{name:'Treino A',exact:true}).click();await page.getByRole('button',{name:'Expandir todos',exact:true}).click();
  await expect(page.getByText('Carga por halter.',{exact:true})).toHaveCount(0);await expect(page.getByText('Carga total adicionada, sem contar o equipamento.',{exact:true})).toHaveCount(0);await expect(page.getByText('Mantenha o tronco estável.',{exact:true})).toBeVisible();
  const player=page.getByTitle('Vídeo: Supino com vídeo',{exact:true});await expect(player).toBeVisible();expect((await player.boundingBox())!.height).toBeGreaterThanOrEqual(200);
  const frame=page.frameLocator('iframe[title="Vídeo: Supino com vídeo"]');await expect(frame.getByRole('button',{name:'Pausar vídeo',exact:true})).toBeVisible();await frame.getByRole('button',{name:'Pausar vídeo',exact:true}).click();await expect(frame.getByRole('button',{name:'Reproduzir vídeo',exact:true})).toBeVisible();await frame.getByRole('button',{name:'Reproduzir vídeo',exact:true}).click();await expect(frame.locator('iframe')).toHaveAttribute('inert','');await expect(frame.locator('iframe')).toHaveCSS('pointer-events','none');
  expect(await frame.locator('body').evaluate(()=>({muted:(window as any).testMuted,volume:(window as any).testVolume}))).toEqual({muted:true,volume:0});
  const stageBounds=(await frame.locator('#stage').boundingBox())!,controlBounds=(await frame.getByRole('button',{name:'Pausar vídeo',exact:true}).boundingBox())!;
  expect(controlBounds.y).toBeGreaterThanOrEqual(stageBounds.y);expect(controlBounds.y+controlBounds.height).toBeLessThanOrEqual(stageBounds.y+stageBounds.height);
  const video=page.getByLabel('Vídeo: Rosca com vídeo local',{exact:true});await expect(video).toBeVisible();expect((await video.boundingBox())!.height).toBeGreaterThanOrEqual(200);await expect.poll(()=>video.evaluate((v:HTMLVideoElement)=>v.readyState)).toBeGreaterThanOrEqual(2);await expect(video).not.toHaveAttribute('controls');await video.evaluate((v:HTMLVideoElement)=>{v.muted=false;v.volume=1});await expect.poll(()=>video.evaluate((v:HTMLVideoElement)=>v.muted&&v.volume===0)).toBe(true);
  await page.screenshot({path:`data/silent-video-${theme}-${device}.png`,fullPage:true});
  const thumbnail=page.getByRole('button',{name:'Visualizar vídeo de Supino com vídeo',exact:true}).first();await thumbnail.click();
  const dialog=page.getByTestId('exercise-video-dialog'),dialogPlayer=dialog.getByTitle('Vídeo: Supino com vídeo',{exact:true}),dialogFrame=dialog.frameLocator('iframe[title="Vídeo: Supino com vídeo"]');
  await expect(dialog).toBeVisible();await expect(dialogFrame.getByRole('button',{name:'Pausar vídeo',exact:true})).toBeVisible();
  await dialogFrame.getByRole('button',{name:'Pausar vídeo',exact:true}).click();await expect(dialogFrame.getByRole('button',{name:'Reproduzir vídeo',exact:true})).toBeVisible();
  await page.evaluate(()=>window.postMessage('tapago-video-dismiss',window.location.origin));await expect(dialog).toBeVisible();
  await swipe(page,dialogPlayer,0,-24);await expect(dialog).toBeVisible();await swipe(page,dialogPlayer,35,0);await expect(dialog).toBeVisible();await swipe(page,dialogPlayer,0,35);await expect(dialog).toBeVisible();
  await page.screenshot({path:`data/video-overlay-${theme}-${device}.png`});
  await swipe(page,dialogPlayer,0,-100);await expect(dialog).toHaveCount(0);await expect(player).toBeVisible();
  await thumbnail.click();await dialog.getByRole('button',{name:'Fechar vídeo',exact:true}).click();await expect(dialog).toHaveCount(0);
  await page.emulateMedia({reducedMotion:'reduce'});await thumbnail.click();await swipe(page,dialogPlayer,0,-100);await expect(dialog).toHaveCount(0);
  await swipe(page,player,0,-100);await expect(player).toHaveCount(0);await expect(page.getByRole('button',{name:'Visualizar vídeo de Supino com vídeo',exact:true}).last()).toBeVisible();
  const localSurface=page.getByTestId('local-video-surface');
  const localPlay=localSurface.getByRole('button',{name:'Reproduzir vídeo de Rosca com vídeo local',exact:true});
  if(await localPlay.isVisible())await localPlay.click();
  const pause=localSurface.getByRole('button',{name:'Pausar vídeo de Rosca com vídeo local',exact:true});
  await expect(pause).toBeVisible();
  await localSurface.scrollIntoViewIfNeeded();
  const area=(await localSurface.boundingBox())!,control=(await pause.boundingBox())!;
  expect(Math.abs(control.x+control.width/2-area.x-area.width/2)).toBeLessThan(2);
  expect(Math.abs(control.y+control.height/2-area.y-area.height/2)).toBeLessThan(2);
  await pause.click();await localSurface.getByRole('button',{name:'Reproduzir vídeo de Rosca com vídeo local',exact:true}).click();
  await page.emulateMedia({reducedMotion:'no-preference'});
  await swipe(page,localSurface,0,-100,async()=>{await expect(localSurface).not.toHaveCSS('transform','none');expect(Number(await localSurface.evaluate(el=>getComputedStyle(el).opacity))).toBeLessThan(1);await page.screenshot({path:`data/local-video-swipe-${theme}-${device}.png`});});
  await expect(video).toHaveCount(0);
  await page.getByRole('button',{name:'Visualizar vídeo de Rosca com vídeo local',exact:true}).last().click();
  await expect(dialog).toBeVisible();
  await swipe(page,dialog.getByTestId('local-video-surface'),0,-100);
  await expect(dialog).toHaveCount(0);
 });
});
