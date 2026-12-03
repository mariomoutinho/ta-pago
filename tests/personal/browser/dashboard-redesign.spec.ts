import { test, expect } from '@playwright/test';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import type { Server } from 'node:http';
import { createDb } from '../../../server/db';
import { createTestApp, provisionPersonal, authorizeFixtureAdmin } from '../fixtures';
const folder=mkdtempSync(path.join(tmpdir(),'tapago-dashboard-design-')),url=`file:${folder}/test.db`,db=createDb(url),base='http://127.0.0.1:3219',headers={'X-Requested-With':'TaPago'};
let server:Server;
test.beforeAll(async()=>{writeFileSync(path.join(folder,'test.db'),'');execFileSync(process.execPath,[path.resolve('node_modules/prisma/build/index.js'),'migrate','deploy'],{env:{...process.env,PERSONAL_DATABASE_URL:url},stdio:'pipe'});process.env.PERSONAL_APP_ORIGINS=base;server=createTestApp(db).listen(3219,'127.0.0.1');});
test.afterAll(async()=>{await new Promise<void>(resolve=>server.close(()=>resolve()));await db.$disconnect();if(!path.resolve(folder).startsWith(path.resolve(tmpdir())+path.sep))throw Error('Diretório inválido');rmSync(folder,{recursive:true,force:true});});

for(const theme of ['dark','light'])for(const role of ['professor','admin'])test(`painel profissional: layout, temas e atalhos ${role} ${theme}`,async({page})=>{
  test.setTimeout(90000);
  await page.clock.setFixedTime(new Date('2026-12-03T22:00:00Z'));
  await page.addInitScript(theme=>localStorage.setItem('tapago.theme',theme),theme);
  await page.addLocatorHandler(page.getByRole('button',{name:'Agora não',exact:true}),async locator=>{await locator.click();});
  const suffix=`${role}-${theme}`,teacher=await provisionPersonal(db,{name:'Luiz Testes',email:`dashboard-${suffix}@example.test`,password:'teste123'});if(role==='admin')authorizeFixtureAdmin(teacher.id);
  expect((await page.request.post(base+'/api/auth/login',{headers,data:{email:teacher.email,password:'teste123'}})).status()).toBe(200);
  const students=[];
  for(const [index,status] of ['ativo','pausado','inativo'].entries()){
    const result=await page.request.post(base+'/api/students',{headers,data:{name:index===2?'Pessoa com nome bastante extenso para conferir o alinhamento do acompanhamento':'Pessoa teste '+index,status,startDate:'2026-01-01',mainGoal:index===2?'':'Força e condicionamento'}});
    expect(result.status()).toBe(201);students.push(await result.json());
  }
  await page.setViewportSize({width:1320,height:850});await page.goto(base+'/');
  await expect(page.getByRole('heading',{name:'Boa noite, Luiz!',exact:true})).toBeVisible();
  for(const text of ['Ativos: 1','Pausados: 1','Inativos: 1'])await expect(page.getByText(text,{exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:/^Abrir acompanhamento de/})).toHaveCount(3);
  await expect(page.getByRole('link',{name:'Administração',exact:true})).toHaveCount(role==='admin'?1:0);
  const root=page.getByTestId('professional-dashboard'),left=page.getByTestId('dashboard-students'),right=page.getByTestId('dashboard-monitoring'),workouts=page.getByTestId('dashboard-workouts');
  const leftBox=(await left.boundingBox())!,rightBox=(await right.boundingBox())!,workoutsBox=(await workouts.boundingBox())!;
  expect(Math.abs(leftBox.y-rightBox.y)).toBeLessThan(2);expect(rightBox.x).toBeGreaterThan(leftBox.x+leftBox.width);
  expect(workoutsBox.y).toBeGreaterThan(Math.max(leftBox.y+leftBox.height,rightBox.y+rightBox.height));
  expect(Math.abs(workoutsBox.width-(await root.boundingBox())!.width)).toBeLessThan(2);
  const tiles=page.getByTestId('dashboard-shortcut');await expect(tiles).toHaveCount(6);
  const first=(await tiles.nth(0).boundingBox())!,third=(await tiles.nth(2).boundingBox())!,fourth=(await tiles.nth(3).boundingBox())!;
  expect(Math.abs(first.y-third.y)).toBeLessThan(2);expect(fourth.y).toBeGreaterThan(first.y+first.height);
  await page.screenshot({path:`data/dashboard-${suffix}-desktop.png`,fullPage:true,animations:'disabled'});
  const color=await left.locator('> div').evaluate(el=>getComputedStyle(el).backgroundImage);
  await page.getByRole('button',{name:theme==='dark'?'Ativar tema claro':'Ativar tema escuro',exact:true}).click();
  await expect.poll(()=>left.locator('> div').evaluate(el=>getComputedStyle(el).backgroundImage)).not.toBe(color);
  await page.getByRole('button',{name:theme==='dark'?'Ativar tema escuro':'Ativar tema claro',exact:true}).click();
  for(const width of [320,390,768,1024,1440]){
    await page.setViewportSize({width,height:900});
    await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
    const panel=(await root.boundingBox())!;expect(panel.x).toBeGreaterThanOrEqual(0);expect(panel.x+panel.width).toBeLessThanOrEqual(width+1);
    for(const tile of await tiles.all()){const box=(await tile.boundingBox())!;expect(box.width).toBeGreaterThan(44);expect(box.height).toBeGreaterThanOrEqual(44);expect(box.x+box.width).toBeLessThanOrEqual(width+1);}
    if(width===390)await page.screenshot({path:`data/dashboard-${suffix}-mobile.png`,fullPage:true,animations:'disabled'});
  }
  await page.setViewportSize({width:1320,height:850});
  await page.getByRole('button',{name:'Adicionar aluno',exact:true}).click();await expect(page.getByLabel('Nome completo',{exact:true})).toBeVisible();await page.getByRole('button',{name:'Fechar',exact:true}).click();
  const routes=[['Link de cadastro','/alunos/link'],['Ver meus alunos','/alunos'],['Abrir acompanhamento de '+students[0].name,'/alunos/'+students[0].id],['Prescrever treino','/alunos'],['Biblioteca de exercícios','/exercicios'],['Programas','/programas'],['Catálogo de treinos','/treinos-preparados'],['Grupos e desafios','/grupos'],['Modelos de avaliação','/modelos']];
  for(const [name,route] of routes){await page.getByRole('button',{name,exact:true}).click();await expect(page).toHaveURL(base+route);await page.goto(base+'/');await expect(page.getByText('Ativos: 1',{exact:true})).toBeVisible();}
  expect(await db.student.count({where:{personalId:teacher.id}})).toBe(3);
});

test('painel profissional preserva estados de carregamento, erro e lista vazia',async({page})=>{
  const teacher=await provisionPersonal(db,{name:'Professor vazio',email:'dashboard-empty@example.test',password:'teste123'});
  await page.request.post(base+'/api/auth/login',{headers,data:{email:teacher.email,password:'teste123'}});
  await page.addLocatorHandler(page.getByRole('button',{name:'Agora não',exact:true}),async locator=>{await locator.click();});
  let release!:()=>void;const gate=new Promise<void>(resolve=>{release=resolve;});let fail=true;
  await page.route('**/api/students',async route=>{await gate;if(fail)await route.fulfill({status:503,json:{error:'Falha sintética de teste'}});else await route.continue();});
  await page.goto(base+'/');await expect(page.getByText('Ativos: —',{exact:true})).toBeVisible();await expect(page.getByText('Carregando seu painel…',{exact:true})).toBeVisible();release();
  await expect(page.getByRole('button',{name:'Tentar novamente',exact:true})).toBeVisible();await expect(page.getByText('Cadastre um aluno para iniciar seu acompanhamento.',{exact:true})).toHaveCount(0);
  fail=false;await page.getByRole('button',{name:'Tentar novamente',exact:true}).click();await expect(page.getByText('Ativos: 0',{exact:true})).toBeVisible();await expect(page.getByText('Cadastre um aluno para iniciar seu acompanhamento.',{exact:true})).toBeVisible();
});
