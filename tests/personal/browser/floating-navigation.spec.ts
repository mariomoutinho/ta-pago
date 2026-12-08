import { test, expect } from '@playwright/test';
import { mkdtempSync, writeFileSync, rmSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import type { Server } from 'node:http';
import { createDb } from '../../../server/db';
import { createTestApp, provisionBrowserPersonal } from '../fixtures';
import { seed } from '../../../server/seed';

const folder=mkdtempSync(path.join(tmpdir(),'tapago-floating-nav-')),url=`file:${folder}/test.db`,db=createDb(url);
const base='http://127.0.0.1:3198',headers={'X-Requested-With':'TaPago'};
let server:Server;
test.beforeAll(async()=>{
  writeFileSync(path.join(folder,'test.db'),'');
  execFileSync(process.execPath,[path.resolve('node_modules/prisma/build/index.js'),'migrate','deploy'],{env:{...process.env,PERSONAL_DATABASE_URL:url},stdio:'pipe'});
  await seed(db);
  server=createTestApp(db).listen(3198,'127.0.0.1');
  mkdirSync('data/floating-navigation',{recursive:true});
});
test.afterAll(async()=>{await new Promise<void>(resolve=>server.close(()=>resolve()));await db.$disconnect();rmSync(folder,{recursive:true,force:true});});

for(const theme of ['light','dark'])test(`cápsula preserva rotas, rolagem e acessibilidade em ${theme}`,async({page,browser})=>{
  test.setTimeout(120000);
  await page.addInitScript(theme=>localStorage.setItem('tapago.theme',theme),theme);
  const pro=await browser.newContext();
  await provisionBrowserPersonal(db,pro.request,base,{headers,data:{name:'Professor de teste',email:`nav-pro-${theme}@example.test`,password:'senha-teste-123',role:'personal'}});
  await page.request.post(base+'/api/auth/register',{headers,data:{name:'Aluno de teste',email:`nav-student-${theme}@example.test`,password:'senha-teste-123',role:'student'}});
  const student=(await (await pro.request.post(base+'/api/students',{headers,data:{name:'Aluno de teste',mainGoal:'Constância',startDate:'2026-12-01'}})).json());
  const invitation=await (await pro.request.post(base+`/api/students/${student.id}/invite`,{headers})).json();
  expect((await page.request.post(base+'/api/me/claim',{headers,data:{code:invitation.code}})).ok()).toBe(true);
  await page.goto(base+'/perfil');
  const bar=page.getByTestId('floating-bottom-navigation');
  await expect(bar).toHaveCount(1);
  // Identifica uma remontagem acidental ao trocar rotas.
  await bar.evaluate(node=>node.setAttribute('data-mount-probe','preserved'));
  for(const width of [320,390,430,768,1440]){
    await page.setViewportSize({width,height:852});
    await expect(bar.getByRole('tab',{name:'Perfil',exact:true})).toHaveAttribute('aria-selected','true');
    const b=(await bar.boundingBox())!;
    expect(b.height).toBeGreaterThanOrEqual(56);expect(b.height).toBeLessThanOrEqual(58);
    expect(b.width).toBeLessThan(width);expect(b.x).toBeGreaterThanOrEqual(16);
    expect(Math.abs(852-b.y-b.height-12)).toBeLessThan(2);
    for(const tab of await bar.getByRole('tab').all()){const bounds=(await tab.boundingBox())!;expect(bounds.width).toBeGreaterThanOrEqual(48);expect(bounds.height).toBeGreaterThanOrEqual(48);}
    const last=page.getByRole('button',{name:'Sair da conta',exact:true});
    await last.scrollIntoViewIfNeeded();
    // No fim da rolagem, o último controle pode ficar inteiramente acima da cápsula.
    await last.evaluate(node=>{let p=node.parentElement;while(p){if(p.scrollHeight>p.clientHeight&&/auto|scroll/.test(getComputedStyle(p).overflowY)){p.scrollTop=p.scrollHeight;break;}p=p.parentElement;}});
    const lastBounds=(await last.boundingBox())!;
    expect(lastBounds.y+lastBounds.height).toBeLessThan(b.y);
    expect(Math.abs((await bar.boundingBox())!.y-b.y)).toBeLessThan(1);
    expect(await bar.evaluate(node=>getComputedStyle(node).backdropFilter)).toContain('blur');
    await page.screenshot({path:`data/floating-navigation/${theme}-${width}.png`,animations:'disabled'});
    if(width===390)await bar.screenshot({path:`data/floating-navigation/${theme}-capsule.png`,animations:'disabled'});
  }
  // Simule a alteração do inset fornecida pelo provider web, sem alterar o app.
  await page.evaluate(()=>{
    const probe=Array.from(document.body.children).find(node=>node instanceof HTMLElement&&node.style.paddingBottom.includes('safe-area-inset-bottom')) as HTMLElement|undefined;
    if(!probe)throw Error('Provider de safe area não encontrado.');
    probe.style.paddingBottom='34px';probe.dispatchEvent(new Event('transitionend'));
  });
  await expect.poll(async()=>{const b=(await bar.boundingBox())!;return Math.round(852-b.y-b.height);}).toBe(46);
  await page.screenshot({path:`data/floating-navigation/${theme}-safe-area-34.png`,animations:'disabled'});
  await bar.getByRole('tab',{name:'Treinos',exact:true}).click();
  await expect(page).toHaveURL(base+'/treinos');
  await expect(bar.getByRole('tab',{name:'Treinos',exact:true})).toHaveAttribute('aria-selected','true');
  await expect(bar).toHaveAttribute('data-mount-probe','preserved');
  await bar.getByRole('tab',{name:'Início',exact:true}).click();
  await expect(page).toHaveURL(base+'/');
  await expect(bar.getByRole('tab',{name:'Início',exact:true})).toHaveAttribute('aria-selected','true');
  const compose=page.getByRole('button',{name:'Nova publicação',exact:true});
  const composeBounds=(await compose.boundingBox())!;
  expect(composeBounds.y+composeBounds.height).toBeLessThan((await bar.boundingBox())!.y);
  await compose.click();
  await expect(page).toHaveURL(base+'/social/nova');
  await expect(bar.getByRole('tab',{name:'Início',exact:true})).toHaveAttribute('aria-selected','true');
  await page.goto(base+`/acompanhamento/${student.id}`);
  await expect(bar.getByRole('tab',{name:'Perfil',exact:true})).toHaveAttribute('aria-selected','true');
  const color=await bar.evaluate(node=>getComputedStyle(node).backgroundColor);
  await page.getByRole('button',{name:theme==='dark'?'Ativar tema claro':'Ativar tema escuro',exact:true}).click();
  await expect.poll(()=>bar.evaluate(node=>getComputedStyle(node).backgroundColor)).not.toBe(color);
  await page.emulateMedia({reducedMotion:'reduce'});
  expect(await bar.getByRole('tab').first().evaluate(node=>getComputedStyle(node).transitionDuration)).toBe('0s');
  const teacherPage=await pro.newPage();await teacherPage.goto(base+'/alunos');
  await expect(teacherPage.getByTestId('floating-bottom-navigation')).toHaveCount(0);
  await pro.close();
});
