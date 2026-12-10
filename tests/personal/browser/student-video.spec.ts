import { test, expect } from '@playwright/test';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import type { Server } from 'node:http';
import { createDb } from '../../../server/db';
import { createTestApp, provisionPersonal } from '../fixtures';
const folder=mkdtempSync(path.join(tmpdir(),'tapago-student-video-')),url=`file:${folder}/test.db`,db=createDb(url);
const base='http://127.0.0.1:3225',headers={'X-Requested-With':'TaPago'};let server:Server;
test.beforeAll(async()=>{writeFileSync(path.join(folder,'test.db'),'');execFileSync(process.execPath,[path.resolve('node_modules/prisma/build/index.js'),'migrate','deploy'],{env:{...process.env,PERSONAL_DATABASE_URL:url},stdio:'pipe'});process.env.PERSONAL_APP_ORIGINS=base;server=createTestApp(db).listen(3225,'127.0.0.1');});
test.afterAll(async()=>{await new Promise<void>(resolve=>server.close(()=>resolve()));await db.$disconnect();rmSync(folder,{recursive:true,force:true});});
for(const device of ['mobile','desktop'])test.describe(device,()=>{
test.use({hasTouch:device==='mobile',isMobile:device==='mobile',userAgent:device==='mobile'?'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36':undefined});
for(const theme of ['light','dark'])test(`aluno reproduz vídeo na janela do exercício em ${theme} (${device})`,async({page})=>{
  const live=process.env.YOUTUBE_LIVE==='1';
  const legacy=process.env.LEGACY_SERVER==='1';
  if(legacy)await page.route(base+'/api/**',async route=>{
    if(route.request().method()!=='GET')return route.continue();
    const response=await route.fetch();if(!response.headers()['content-type']?.includes('application/json'))return route.fulfill({response});
    const strip=(value:any):any=>Array.isArray(value)?value.map(strip):value&&typeof value==='object'?Object.fromEntries(Object.entries(value).filter(([key])=>key!=='alternativeConfiguration').map(([key,child])=>[key,strip(child)])):value;
    await route.fulfill({response,json:strip(await response.json())});
  });
  await page.addInitScript(value=>localStorage.setItem('tapago.theme',value),theme);await page.setViewportSize({width:device==='desktop'?1280:390,height:844});
  const account=(await(await page.request.post(base+'/api/auth/register',{headers,data:{name:'Aluno vídeo',email:`video-${theme}-${device}@example.test`,password:'teste123',role:'student'}})).json()).user;
  const teacher=await provisionPersonal(db,{name:'Professor vídeo',email:`video-teacher-${theme}-${device}@example.test`,password:'teste123'});
  const student=await db.student.create({data:{accountId:account.id,personalId:teacher.id,name:'Aluno vídeo',mainGoal:'',startDate:'2026-01-01',linkStatus:'active'}});
  const exercise=await db.exercise.create({data:{ownerId:teacher.id,name:'Supino com vídeo',muscleGroup:'Peito',category:'Musculação',videoUrl:'https://youtu.be/M7lc1UVf-VE'}});
  const alternative=device==='mobile'?await db.exercise.create({data:{ownerId:teacher.id,name:'Alternativa com vídeo',muscleGroup:'Peito',category:'Musculação',videoUrl:'https://youtu.be/M7lc1UVf-VE'}}):null;
  await db.workoutPlan.create({data:{studentId:student.id,title:'Rotina de vídeo',objective:'',difficulty:'Iniciante',startsAt:'2026-01-01',status:'ativo',publishedAt:new Date(),workouts:{create:{name:'Treino A',orderIndex:0,exercises:{create:{exerciseId:exercise.id,alternativeExerciseId:alternative?.id,orderIndex:0,series:[{sets:3,repetitions:'10',load:20,restSeconds:60}]}}}}}});
  if(!live)await page.route('https://www.youtube-nocookie.com/embed/**',route=>route.fulfill({contentType:'text/html',body:'<button onclick="this.textContent=\'Reproduzindo\'">Reproduzir</button>'}));
  await page.goto(base+'/treinos');await page.getByRole('link',{name:'Abrir rotina Rotina de vídeo',exact:true}).click();await page.getByRole('button',{name:'Treino A',exact:true}).click();
  await page.getByRole('button',{name:'Detalhes de Supino com vídeo',exact:true}).click();
  for(const title of alternative&&!legacy?['Supino com vídeo','Alternativa com vídeo']:['Supino com vídeo']){
  if(title==='Alternativa com vídeo'){await page.getByRole('button',{name:'Ver alternativa',exact:true}).click();await expect(page.getByTestId('exercise-flip')).toHaveAttribute('aria-busy','false');}
  const open=(alternative&&!legacy?page.locator('[data-flip-active="true"]'):page).getByRole('button',{name:'Visualizar vídeo de '+title,exact:true}).last();if(device==='mobile')await open.tap();else await open.click();
  const player=page.getByTitle('Vídeo: '+title,{exact:true});await expect(player).toBeVisible();
  expect(new URL((await player.getAttribute('src'))!).searchParams.get('origin')).toBe(base);
  await expect(player).toHaveAttribute('allow',/autoplay/);await expect(player).toHaveAttribute('referrerpolicy','strict-origin-when-cross-origin');
  if(live){
    const frame=page.frameLocator('iframe[title="Vídeo: '+title+'"]');
    const play=frame.locator('.ytp-large-play-button, .ytmCuedOverlayPlayButton').first();
    if(device==='mobile')await play.tap({timeout:20000});else await play.click({timeout:20000});
    try { await expect.poll(()=>frame.locator('video').evaluateAll(videos=>videos.some(video=>!video.paused&&video.currentTime>1&&video.readyState>=3)),{timeout:15000}).toBe(true); }
    catch(error){console.log('player diagnostics',title,await player.evaluate(node=>{const r=node.getBoundingClientRect();return {hit:document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.outerHTML.slice(0,200),ancestors:Array.from((function*(n:Element|null){while(n){yield {tag:n.tagName,inert:n.hasAttribute('inert'),transform:getComputedStyle(n).transform,pointer:getComputedStyle(n).pointerEvents};n=n.parentElement;}})(node))};}),await frame.locator('video').evaluateAll(videos=>videos.map(v=>({paused:v.paused,time:v.currentTime,ready:v.readyState,error:v.error?.code}))));throw error;}
    await page.screenshot({path:`data/student-video-live-${theme}-${device}-${title===exercise.name?'main':'alternative'}.png`,animations:'disabled'});
    await page.getByRole('button',{name:'Fechar',exact:true}).click();await expect(player).toHaveCount(0);continue;
  }
  const frame=page.frameLocator('iframe[title="Vídeo: '+title+'"]');if(device==='mobile')await frame.getByRole('button',{name:'Reproduzir',exact:true}).tap();else await frame.getByRole('button',{name:'Reproduzir',exact:true}).click();await expect(frame.getByRole('button',{name:'Reproduzindo',exact:true})).toBeVisible();
  for(const name of ['Recarregar vídeo','Abrir no YouTube','Fechar vídeo'])await expect(page.getByRole('button',{name,exact:true})).toHaveCount(0);
  await page.screenshot({path:`data/student-video-${theme}-${device}.png`,animations:'disabled'});
  await page.getByRole('button',{name:'Fechar',exact:true}).click();await expect(player).toHaveCount(0);
  }
  if(legacy){
    await expect(page.getByRole('button',{name:'Ver alternativa',exact:true})).toHaveCount(0);
    await page.getByRole('button',{name:'Iniciar treino',exact:true}).click();
    const response=page.waitForResponse(r=>r.url().endsWith('/execution')&&r.request().method()==='POST');
    await page.getByRole('button',{name:/Registrar série de Supino com vídeo: 3 restantes/}).click();
    const recorded=await response;expect(recorded.status()).toBe(200);expect(recorded.request().postDataJSON()).not.toHaveProperty('performedExerciseId');expect(recorded.request().postDataJSON()).not.toHaveProperty('load');
  }
});
});
