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
for(const device of (process.env.YOUTUBE_LIVE==='1'?['desktop']:['mobile','desktop']))for(const theme of ['light','dark'])test(`aluno reproduz vídeo na janela do exercício em ${theme} (${device})`,async({page})=>{
  const live=process.env.YOUTUBE_LIVE==='1';
  await page.addInitScript(value=>localStorage.setItem('tapago.theme',value),theme);await page.setViewportSize({width:device==='desktop'?1280:390,height:844});
  const account=(await(await page.request.post(base+'/api/auth/register',{headers,data:{name:'Aluno vídeo',email:`video-${theme}-${device}@example.test`,password:'teste123',role:'student'}})).json()).user;
  const teacher=await provisionPersonal(db,{name:'Professor vídeo',email:`video-teacher-${theme}-${device}@example.test`,password:'teste123'});
  const student=await db.student.create({data:{accountId:account.id,personalId:teacher.id,name:'Aluno vídeo',mainGoal:'',startDate:'2026-01-01',linkStatus:'active'}});
  const exercise=await db.exercise.create({data:{ownerId:teacher.id,name:'Supino com vídeo',muscleGroup:'Peito',category:'Musculação',videoUrl:'https://youtu.be/M7lc1UVf-VE'}});
  await db.workoutPlan.create({data:{studentId:student.id,title:'Rotina de vídeo',objective:'',difficulty:'Iniciante',startsAt:'2026-01-01',status:'ativo',publishedAt:new Date(),workouts:{create:{name:'Treino A',orderIndex:0,exercises:{create:{exerciseId:exercise.id,orderIndex:0,series:[{sets:3,repetitions:'10',load:20,restSeconds:60}]}}}}}});
  if(!live)await page.route('https://www.youtube-nocookie.com/embed/**',route=>route.fulfill({contentType:'text/html',body:'<button onclick="this.textContent=\'Reproduzindo\'">Reproduzir</button>'}));
  await page.goto(base+'/treinos');await page.getByRole('link',{name:'Abrir rotina Rotina de vídeo',exact:true}).click();await page.getByRole('button',{name:'Treino A',exact:true}).click();
  await page.getByRole('button',{name:'Detalhes de Supino com vídeo',exact:true}).click();
  await page.getByRole('button',{name:'Visualizar vídeo de Supino com vídeo',exact:true}).filter({hasText:/^Vídeo$/}).click();
  const player=page.getByTitle('Vídeo: Supino com vídeo',{exact:true});await expect(player).toBeVisible();
  expect(new URL((await player.getAttribute('src'))!).searchParams.get('origin')).toBe(base);
  await expect(player).toHaveAttribute('allow',/autoplay/);await expect(player).toHaveAttribute('referrerpolicy','strict-origin-when-cross-origin');
  if(live){
    const frame=page.frameLocator('iframe[title="Vídeo: Supino com vídeo"]');
    await frame.locator('.ytp-large-play-button, .ytmCuedOverlayPlayButton').first().click({timeout:20000});
    await expect.poll(()=>frame.locator('video').evaluateAll(videos=>videos.some(video=>!video.paused&&video.currentTime>1&&video.readyState>=3)),{timeout:25000}).toBe(true);
    await page.screenshot({path:`data/student-video-live-${theme}.png`,animations:'disabled'});
    await page.getByRole('button',{name:'Fechar',exact:true}).click();await expect(player).toHaveCount(0);return;
  }
  const frame=page.frameLocator('iframe[title="Vídeo: Supino com vídeo"]');await frame.getByRole('button',{name:'Reproduzir',exact:true}).click();await expect(frame.getByRole('button',{name:'Reproduzindo',exact:true})).toBeVisible();
  for(const name of ['Recarregar vídeo','Abrir no YouTube','Fechar vídeo'])await expect(page.getByRole('button',{name,exact:true})).toHaveCount(0);
  await page.screenshot({path:`data/student-video-${theme}-${device}.png`,animations:'disabled'});
  await page.getByRole('button',{name:'Fechar',exact:true}).click();await expect(player).toHaveCount(0);
});
