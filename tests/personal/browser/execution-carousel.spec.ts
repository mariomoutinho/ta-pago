import { test, expect, type Page, type BrowserContext } from '@playwright/test';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import type { Server } from 'node:http';
import { createDb } from '../../../server/db';
import { createTestApp, provisionBrowserPersonal } from '../fixtures';
const folder = mkdtempSync(path.join(tmpdir(), 'tapago-carousel-')), url = `file:${folder}/test.db`, db = createDb(url), base = 'http://127.0.0.1:3227', headers = {'X-Requested-With':'TaPago'};
let server: Server, sequence = 0;
test.beforeAll(async () => { writeFileSync(path.join(folder,'test.db'),''); execFileSync(process.execPath,[path.resolve('node_modules/prisma/build/index.js'),'migrate','deploy'],{env:{...process.env,PERSONAL_DATABASE_URL:url},stdio:'pipe'}); process.env.PERSONAL_APP_ORIGINS=base; server=createTestApp(db).listen(3227,'127.0.0.1'); });
test.afterAll(async () => { await new Promise<void>(resolve=>server.close(()=>resolve())); await db.$disconnect(); rmSync(folder,{recursive:true,force:true}); });

async function fixture(page: Page, teacher: BrowserContext, count: number, method?: 'bi-set'|'tri-set'|'circuit', sets = 1, internal = 0, timed = false, mobility = false, together = false, start = true, groupRest = 120, legacyRest = 0, exerciseRest?: number) {
  const suffix=++sequence;
  await provisionBrowserPersonal(db,teacher.request,base,{headers,data:{name:'Professor carrossel',email:`carousel-owner-${suffix}@example.test`,password:'teste123',role:'personal'}});
  const student=(await(await teacher.request.post(base+'/api/students',{headers,data:{name:'Aluno carrossel',startDate:'2026-01-01'}})).json());
  const registration=await page.request.post(base+'/api/auth/register',{headers,data:{name:'Aluno carrossel',email:`carousel-pupil-${suffix}@example.test`,password:'teste123',role:'student'}});expect(registration.status()).toBe(201);const account=(await registration.json()).user;
  await db.student.update({where:{id:student.id},data:{accountId:account.id,linkStatus:'active'}});
  const exercises=[];for(let i=1;i<=count;i++) exercises.push(await(await teacher.request.post(base+'/api/exercises',{headers,data:{name:`Exercício ${i}`,category:timed||mobility?'Mobilidade':'Musculação',videoUrl:'https://www.youtube.com/watch?v=aqz-KE-bpKQ'}})).json());
  const response=await teacher.request.post(base+`/api/students/${student.id}/workout-plans`,{headers,data:{title:'Rotina carrossel',objective:'Treino',difficulty:'Iniciante',startsAt:'2026-01-01',status:'ativo',workouts:[{name:'Treino carrossel',exercises:exercises.map(exercise=>({exerciseId:exercise.id,...(exerciseRest===undefined?{}:{restSeconds:exerciseRest}),...(count>1?{groupId:'carousel',groupCompletionMode:together?'together':'individual'}:{}),...(method?{groupCompletionMode:together?'together':'individual',combination:{method,name:'Combinação',sets,internalRestSeconds:internal,restSeconds:groupRest}}:{}),series:[{type:timed?'time-incline':mobility?'repetitions-time':'repetitions-load',sets,repetitions:timed?'':'8-12',load:timed||mobility?null:20,restSeconds:count>1?legacyRest:60,...(timed?{durationSeconds:1}:{})}]}))}]}});
  expect(response.status(),await response.text()).toBe(201);const plan=await response.json(),workout=plan.workouts[0];
  await page.goto(base+'/treinos');const later=page.getByRole('button',{name:'Agora não',exact:true});await later.waitFor({state:'visible',timeout:2000}).catch(()=>{});if(await later.isVisible())await later.click();
  await page.getByRole('link',{name:'Abrir rotina Rotina carrossel',exact:true}).click();await page.getByRole('button',{name:'Treino carrossel',exact:true}).click();
  await page.getByRole('button',{name:'Expandir todos',exact:true}).click();if(start)await page.getByRole('button',{name:'Iniciar treino',exact:true}).click();
  return {workout,plan,state:async()=>await(await page.request.get(base+`/api/me/workouts/${workout.id}/execution`)).json()};
}
const counter=(page:Page,n:number,remaining:number)=>page.getByRole('button',{name:`Registrar série de Exercício ${n}: ${remaining} restantes`,exact:true});
const position=(page:Page,n:number,total:number)=>page.getByText(`Exercício ${n} de ${total}`,{exact:true});

for(const method of [undefined,'bi-set'] as const)test(`bi-set ${method ?? 'antigo'} conclui a rodada com uma única contagem automática`,async({page,browser})=>{
  test.setTimeout(90000);const teacher=await browser.newContext();
  try{
    const f=await fixture(page,teacher,2,method,3,0,false,false,true,true,1,1,90);
    const actions:string[]=[];page.on('request',request=>{if(request.method()==='POST'&&/\/workout-exercises\/[^/]+\/execution$/.test(new URL(request.url()).pathname))actions.push(request.postDataJSON().action);});
    const group=(remaining:number)=>page.getByRole('button',{name:`Registrar série de Exercício 1 + Exercício 2: ${remaining} restantes`,exact:true});
    for(let round=1;round<=3;round++){
      await group(4-round).click();
      if(round<3){
        await expect(page.getByRole('timer')).toHaveCount(1);
        await expect(group(3-round)).toBeEnabled({timeout:6000});
      }
      await expect(page.getByRole('timer')).toHaveCount(0);
      const state=await f.state();
      for(const item of f.workout.exercises){expect(state.progress[item.id].completedSets).toEqual([round]);expect(state.progress[item.id].pending).toBeNull();}
      expect(actions.filter(action=>action==='start')).toHaveLength(round*2);
      expect(actions.filter(action=>action==='finish')).toHaveLength(Math.min(round,2));
    }
    await expect(page.getByRole('button',{name:'Finalizar treino',exact:true})).toBeEnabled();
  }finally{await teacher.close();}
});

for (const theme of ['light','dark']) test(`marcar tudo ao final da consulta sem iniciar ou registrar séries em ${theme}`,async({page,browser})=>{
  test.setTimeout(90000);page.setDefaultTimeout(12000);const teacher=await browser.newContext();
  try{
    await page.addInitScript(value=>localStorage.setItem('tapago.theme',value),theme);await page.setViewportSize({width:390,height:844});
    const {workout,state}=await fixture(page,teacher,4,'circuit',3,15,false,false,false,false);
    const footer=page.getByTestId('workout-complete-all'),button=footer.getByRole('button',{name:'Marcar tudo e finalizar',exact:true});
    await button.scrollIntoViewIfNeeded();await page.screenshot({path:`data/complete-all-footer-${theme}.png`,fullPage:true});
    await button.click();await expect(page.getByRole('button',{name:'Finalizar treino',exact:true})).toBeEnabled();await expect(page.getByRole('timer')).toHaveCount(0);
    const saved=await state();expect(saved.session.status).toBe('AWAITING_FINALIZATION');expect(workout.exercises.every((item:any)=>saved.progress[item.id].completedSets[0]===3&&!saved.progress[item.id].pending)).toBe(true);
    await page.screenshot({path:`data/complete-all-ready-${theme}.png`,fullPage:true});
    const response=page.waitForResponse(result=>result.url().endsWith(`/training-sessions/${saved.session.id}/finalize`)&&result.request().method()==='POST');
    await page.getByRole('button',{name:'Finalizar treino',exact:true}).click();expect((await response).status()).toBe(200);
    expect(await db.workoutCompletion.count({where:{sessionId:saved.session.id}})).toBe(1);
  }finally{await teacher.close();}
});

test('marcar tudo preserva descanso pendente em falha e permite tentar novamente',async({page,browser})=>{
  test.setTimeout(90000);page.setDefaultTimeout(12000);const teacher=await browser.newContext();
  try{
    await page.setViewportSize({width:390,height:844});const {workout,state}=await fixture(page,teacher,1,undefined,3);
    await counter(page,1,3).click();await expect(page.getByRole('timer')).toHaveCount(1);
    let fail=true;await page.route('**/complete-remaining',route=>{if(fail){fail=false;return route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({error:'Falha sintética ao marcar tudo'})});}return route.continue();});
    const footer=page.getByTestId('workout-complete-all');await footer.getByRole('button',{name:'Marcar tudo e finalizar',exact:true}).click();await expect(footer.getByText('Falha sintética ao marcar tudo',{exact:true})).toBeVisible();
    expect((await state()).progress[workout.exercises[0].id].pending).toBeTruthy();
    await footer.getByRole('button',{name:'Marcar tudo e finalizar',exact:true}).click();await expect(page.getByRole('button',{name:'Finalizar treino',exact:true})).toBeEnabled();
    expect((await state()).progress[workout.exercises[0].id].completedSets).toEqual([3]);await expect(page.getByRole('timer')).toHaveCount(0);
  }finally{await teacher.close();}
});

test('marcação conjunta do bi-set recupera falha parcial sem duplicar e preserva o laranja', async ({page,browser}) => {
  test.setTimeout(90000); page.setDefaultTimeout(12000); const teacher = await browser.newContext();
  try {
    await page.setViewportSize({width:390,height:844});
    const {workout,state} = await fixture(page,teacher,2,'bi-set',2,0,false,false,true);
    let fail = true;
    await page.route(`**/api/me/workout-exercises/${workout.exercises[1].id}/execution`, route => { if (fail) { fail=false; return route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({error:'Falha sintética no segundo participante'})}); } return route.continue(); });
    await page.getByRole('button',{name:'Registrar série de Exercício 1 + Exercício 2: 2 restantes',exact:true}).click();
    await expect(page.getByText('Falha sintética no segundo participante',{exact:true})).toBeVisible();
    let saved = await state(); expect(saved.progress[workout.exercises[0].id].completedSets).toEqual([1]); expect(saved.progress[workout.exercises[1].id]?.completedSets ?? [0]).toEqual([0]);
    await page.getByRole('button',{name:'Atualizar treino',exact:true}).click(); await expect(page.getByRole('timer')).toHaveCount(1);
    await page.getByRole('button',{name:'Pular',exact:true}).click();
    await page.getByRole('button',{name:'Registrar série de Exercício 1 + Exercício 2: 1 restantes',exact:true}).click();
    await expect(page.getByRole('button',{name:'Finalizar treino',exact:true})).toBeEnabled(); await expect(page.getByRole('timer')).toHaveCount(0);
    saved=await state(); expect(workout.exercises.every((item:any)=>saved.progress[item.id].completedSets[0]===2)).toBe(true);
    await page.getByRole('button',{name:'Rever séries realizadas',exact:true}).click();
    await page.getByTestId('student-execution-exercise').evaluate(element=>element.scrollIntoView({block:'center'}));
    await page.screenshot({path:'data/biset-restored-retry.png',fullPage:true});
  } finally { await teacher.close(); }
});

for(const theme of ['light','dark']) test(`carrossel bi-set compacto, dados, ajuda, desfazer e descanso em ${theme}`,async({page,browser})=>{
  test.setTimeout(120000);page.setDefaultTimeout(12000);const teacher=await browser.newContext();try{
    await page.addInitScript(value=>localStorage.setItem('tapago.theme',value),theme);await page.setViewportSize({width:390,height:844});
    const {workout,state}=await fixture(page,teacher,2,'bi-set',3);
    const first=page.getByTestId('execution-panel-'+workout.exercises[0].id),second=page.getByTestId('execution-panel-'+workout.exercises[1].id);
    await expect(position(page,1,2)).toBeVisible();
    const load=first.getByRole('textbox',{name:'Carga 1 (kg)',exact:true});await load.fill('32,5');await first.getByRole('textbox',{name:'Repetições realizadas 1 (opcional)',exact:true}).fill('11');
    const labels=await first.getByTestId('execution-metrics').getByText(/^(Séries restantes|Repetições|Carga \(kg\))$/).all();expect(labels).toHaveLength(3);const boxes=await Promise.all(labels.map(label=>label.boundingBox()));expect(Math.max(...boxes.map(b=>b!.y))-Math.min(...boxes.map(b=>b!.y))).toBeLessThan(3);
    await first.getByRole('button',{name:'Informação sobre carga 1 de Exercício 1',exact:true}).click();await expect(page.getByRole('tooltip')).toContainText('O histórico é atualizado ao concluir o treino.');await page.keyboard.press('Escape');await expect(page.getByRole('tooltip')).toHaveCount(0);
    await page.getByRole('button',{name:'Próximo exercício da combinação',exact:true}).click();await expect(position(page,2,2)).toBeVisible();await expect(counter(page,2,3)).toBeDisabled();
    await page.getByRole('button',{name:'Exercício anterior da combinação',exact:true}).click();await expect(load).toHaveValue('32,5');await expect(first.getByRole('textbox',{name:'Repetições realizadas 1 (opcional)',exact:true})).toHaveValue('11');
    await page.getByRole('button',{name:'Recolher todos',exact:true}).click();await page.screenshot({path:`data/execution-carousel-collapsed-${theme}.png`,fullPage:true,animations:'disabled'});await page.getByRole('button',{name:'Expandir todos',exact:true}).click();await expect(load).toHaveValue('32,5');
    await expect.poll(()=>page.getByTestId('execution-carousel-viewport').evaluate(element=>element.scrollHeight-element.clientHeight)).toBeLessThan(2);
    await expect.poll(async()=>Math.abs((await first.boundingBox())!.x-(await page.getByTestId('exercise-combination-carousel').boundingBox())!.x)).toBeLessThan(2);
    await first.evaluate(element=>element.scrollIntoView({block:'center',inline:'nearest'}));
    await page.screenshot({path:`data/execution-carousel-biset-first-${theme}.png`,fullPage:true});
    await counter(page,1,3).click();await expect(position(page,2,2)).toBeVisible();await expect(page.getByRole('timer')).toHaveCount(0);
    let saved=await state();expect(saved.progress[workout.exercises[0].id].completedSets).toEqual([1]);expect(saved.progress[workout.exercises[1].id]?.completedSets??[0]).toEqual([0]);
    await page.getByRole('button',{name:'Exercício anterior da combinação',exact:true}).click();await first.getByRole('button',{name:'Desfazer última série de Exercício 1',exact:true}).click();await expect(counter(page,1,3)).toBeEnabled();
    await counter(page,1,3).click();await expect(position(page,2,2)).toBeVisible();await second.evaluate(element=>element.scrollIntoView({block:'center',inline:'nearest'}));await page.screenshot({path:`data/execution-carousel-biset-second-${theme}.png`,fullPage:true});
    await counter(page,2,3).click();await expect(page.getByRole('timer')).toHaveCount(1);await expect(second.getByRole('button',{name:'Registrar série de Exercício 2: 3 restantes',exact:true})).toBeDisabled();
    await page.getByRole('button',{name:'Pausar',exact:true}).click();await expect(page.getByText('Descanso pausado',{exact:true})).toBeVisible();await page.getByRole('button',{name:'Retomar',exact:true}).click();
    await page.getByRole('button',{name:'Pular',exact:true}).click();await expect(position(page,1,2)).toBeVisible();await expect(counter(page,1,2)).toBeEnabled();
    await page.getByRole('button',{name:'Pausar treino',exact:true}).click();await expect(counter(page,1,2)).toBeDisabled();await page.reload();await page.getByRole('button',{name:'Expandir todos',exact:true}).click();await page.getByRole('button',{name:'Continuar treino',exact:true}).click();await expect(counter(page,1,2)).toBeEnabled();
    saved=await state();expect(saved.progress[workout.exercises[0].id].loadSamples[0]).toEqual([32.5]);expect(saved.progress[workout.exercises[0].id].repetitionSamples[0]).toEqual([11]);
    for(const width of [320,390,1280]){await page.setViewportSize({width,height:900});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);if(width===1280){await expect.poll(async()=>(await page.getByTestId('exercise-combination-carousel').boundingBox())!.width).toBeGreaterThan(750);expect((await page.getByTestId('floating-bottom-navigation').boundingBox())!.width).toBeLessThanOrEqual(480);}await page.screenshot({path:`data/execution-carousel-${theme}-${width}.png`,fullPage:true,animations:'disabled'});}
  }finally{await teacher.close();}
});

for(const scenario of [{name:'mobilidade por tempo',count:4,timed:true},{name:'mobilidade cont\u00ednua',count:4,mobility:true},{name:'tri-set',count:3,method:'tri-set' as const},{name:'circuito',count:4,method:'circuit' as const,internal:2}])test(`execução individual de ${scenario.name}`,async({page,browser})=>{
  test.setTimeout(90000);const teacher=await browser.newContext();try{
    await page.setViewportSize({width:390,height:844});const {workout,state}=await fixture(page,teacher,scenario.count,scenario.method,1,scenario.internal??0,scenario.timed??false,scenario.mobility??false);
    await page.screenshot({path:`data/execution-carousel-scenario-${scenario.method??(scenario.timed?'duration':'mobility')}.png`,fullPage:true});
    if(scenario.timed){await expect(page.getByRole('textbox',{name:'Carga 1 (kg)',exact:true})).toHaveCount(0);await page.getByRole('button',{name:'Iniciar tempo',exact:true}).click();await expect(page.getByText('Tempo concluído. Registre a série quando terminar.',{exact:true})).toBeVisible();expect(Object.keys((await state()).progress)).toHaveLength(0);}
    for(let i=1;i<=scenario.count;i++){
      await expect(position(page,i,scenario.count)).toBeVisible();await counter(page,i,1).click();
      if(scenario.internal&&i<scenario.count){await expect(page.getByRole('timer')).toHaveCount(1);await page.getByRole('button',{name:'Pular',exact:true}).click();}else await expect(page.getByRole('timer')).toHaveCount(0);
      if(i<scenario.count){const saved=await state();expect(saved.progress[workout.exercises[i].id]?.completedSets??[0]).toEqual([0]);}
    }
    await expect(page.getByRole('button',{name:'Finalizar treino',exact:true})).toBeEnabled();const saved=await state();expect(workout.exercises.every((item:any)=>saved.progress[item.id].completedSets[0]===1)).toBe(true);
  }finally{await teacher.close();}
});

test('exercício individual compartilha métricas sem navegação horizontal',async({page,browser})=>{
  const teacher=await browser.newContext();try{await page.setViewportSize({width:390,height:844});await fixture(page,teacher,1,undefined,3);await expect(page.getByTestId('exercise-combination-carousel')).toHaveCount(0);await expect(page.getByRole('textbox',{name:'Carga 1 (kg)',exact:true})).toBeVisible();await page.screenshot({path:'data/execution-carousel-single.png',fullPage:true});await counter(page,1,3).click();await expect(page.getByRole('timer')).toHaveCount(1);}finally{await teacher.close();}
});

test('carrossel aceita teclado e gesto horizontal e fecha ajuda contextual',async({page,browser})=>{
  page.setDefaultTimeout(12000);
  const teacher=await browser.newContext();try{
    await page.setViewportSize({width:390,height:844});const {workout}=await fixture(page,teacher,2,'bi-set',3);
    const carousel=page.getByTestId('exercise-combination-carousel'),first=page.getByTestId('execution-panel-'+workout.exercises[0].id);
    await carousel.focus();await page.keyboard.press('ArrowRight');await expect(position(page,2,2)).toBeVisible();await page.keyboard.press('ArrowLeft');await expect(position(page,1,2)).toBeVisible();
    await expect.poll(async()=>Math.abs((await first.boundingBox())!.x-(await carousel.boundingBox())!.x)).toBeLessThan(2);
    const info=first.getByRole('button',{name:'Informação sobre carga 1 de Exercício 1',exact:true});await info.evaluate(element=>element.scrollIntoView({block:'center',inline:'nearest'}));await info.hover();await expect(page.getByRole('tooltip')).toBeVisible();await page.screenshot({path:'data/execution-carousel-tooltip.png',animations:'disabled'});await page.mouse.move(0,0);await expect(page.getByRole('tooltip')).toHaveCount(0);
    await info.click();await expect(page.getByRole('tooltip')).toBeVisible();await page.mouse.click(2,2);await expect(page.getByRole('tooltip')).toHaveCount(0);await info.click();await expect(page.getByRole('tooltip')).toBeVisible();await info.click();await expect(page.getByRole('tooltip')).toHaveCount(0);
    await carousel.scrollIntoViewIfNeeded();const box=(await carousel.boundingBox())!,client=await page.context().newCDPSession(page);
    await client.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});const x=Math.round(box.x+250),y=Math.round(Math.min(box.y+100,600));await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
    for(let step=1;step<=5;step++){await client.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x-step*48,y}]});await page.waitForTimeout(30);}
    await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await expect(position(page,2,2)).toBeVisible();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await client.detach();
  }finally{await teacher.close();}
});

test('retenta um registro com falha e avança sem duplicar o primeiro participante',async({page,browser})=>{
  const teacher=await browser.newContext();try{
    await page.setViewportSize({width:390,height:844});const {workout,state}=await fixture(page,teacher,2,'bi-set',3);let fail=true;
    await page.route(`**/api/me/workout-exercises/${workout.exercises[0].id}/execution`,route=>{if(fail){fail=false;return route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({error:'Falha sintética de rede'})});}return route.continue();});
    await counter(page,1,3).click();await expect(page.getByText('Falha sintética de rede',{exact:true})).toBeVisible();await page.getByRole('button',{name:'Atualizar treino',exact:true}).click();await expect(position(page,2,2)).toBeVisible();
    const saved=await state();expect(saved.progress[workout.exercises[0].id].completedSets).toEqual([1]);expect(saved.progress[workout.exercises[1].id]?.completedSets??[0]).toEqual([0]);
  }finally{await teacher.close();}
});
