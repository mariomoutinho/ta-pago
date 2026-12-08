import { test, expect } from '@playwright/test';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import type { Server } from 'node:http';
import { createDb } from '../../../server/db';
import { createTestApp } from '../fixtures';

const folder=mkdtempSync(path.join(tmpdir(),'tapago-category-ui-')),url=`file:${folder}/test.db`,db=createDb(url);
const base='http://127.0.0.1:3224',headers={'X-Requested-With':'TaPago'};let server:Server;
test.beforeAll(async()=>{
  writeFileSync(path.join(folder,'test.db'),'');
  execFileSync(process.execPath,[path.resolve('node_modules/prisma/build/index.js'),'migrate','deploy'],{env:{...process.env,PERSONAL_DATABASE_URL:url},stdio:'pipe'});
  process.env.PERSONAL_APP_ORIGINS=base;server=createTestApp(db,()=>+new Date('2026-12-08T18:00:00Z')).listen(3224,'127.0.0.1');
});
test.afterAll(async()=>{await new Promise<void>(resolve=>server.close(()=>resolve()));await db.$disconnect();rmSync(folder,{recursive:true,force:true});});
for(const theme of ['light','dark'])test(`categoria opcional, musculação e personalizada em ${theme}`,async({page})=>{
  test.setTimeout(90000);await page.clock.setFixedTime(new Date('2026-12-08T18:00:00Z'));
  await page.addInitScript(value=>localStorage.setItem('tapago.theme',value),theme);await page.setViewportSize({width:390,height:844});
  const registered=await page.request.post(base+'/api/auth/register',{headers,data:{name:'Categorias livres',email:`categories-ui-${theme}@example.test`,password:'teste123',role:'student'}});
  const account=(await registered.json()).user;
  for(const category of ['', 'Musculação', 'Escalada indoor']){
    await page.goto(base+'/social/nova');
    await expect(page.getByRole('button',{name:'Categoria (opcional): Sem categoria',exact:true})).toBeVisible();
    await page.getByLabel('Nome da atividade',{exact:true}).fill('Minha atividade '+(category||'livre'));
    if(category==='Musculação'){
      await page.getByRole('button',{name:'Categoria (opcional): Sem categoria',exact:true}).click();await page.getByRole('radio',{name:category,exact:true}).click();
    }else if(category){
      await page.getByRole('button',{name:'Digitar outra categoria',exact:true}).click();await page.getByLabel('Categoria personalizada (opcional)',{exact:true}).fill(category);
      for(const width of [320,390,1280]){await page.setViewportSize({width,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);}
      await page.setViewportSize({width:390,height:844});await page.screenshot({path:`data/activity-categories-${theme}.png`,animations:'disabled'});
    }
    await expect(page.getByLabel('Nome da atividade',{exact:true})).toHaveValue('Minha atividade '+(category||'livre'));
    await page.getByRole('switch',{name:'Compartilhar no feed',exact:true}).click();
    await page.getByRole('button',{name:'Salvar atividade',exact:true}).click();await expect(page).toHaveURL(base+'/perfil');
    expect((await db.trainingSession.findFirstOrThrow({where:{accountId:account.id,name:'Minha atividade '+(category||'livre')}})).modality).toBe(category);
  }
  await page.goto(base+'/social/nova');await page.getByRole('button',{name:'Categoria (opcional): Sem categoria',exact:true}).click();
  await expect(page.getByRole('radio',{name:'Escalada indoor',exact:true})).toBeVisible();await page.getByRole('radio',{name:'Escalada indoor',exact:true}).click();
  await page.goto(base+'/perfil');
  await page.getByTestId('student-calendar').getByRole('button',{name:/^08\/12\/2026, /}).click();
  await page.getByRole('button',{name:'Consultar sessão Minha atividade Escalada indoor',exact:true}).click();
  await page.getByRole('button',{name:'Editar atividade',exact:true}).click();
  await expect(page.getByLabel('Categoria personalizada (opcional)',{exact:true})).toHaveValue('Escalada indoor');
  await page.getByRole('button',{name:'Remover categoria',exact:true}).click();await page.getByRole('button',{name:'Salvar alterações',exact:true}).click();
  await expect(page.getByRole('button',{name:'Editar atividade',exact:true})).toBeVisible();
  expect((await db.trainingSession.findFirstOrThrow({where:{accountId:account.id,name:'Minha atividade Escalada indoor'}})).modality).toBe('');
});
