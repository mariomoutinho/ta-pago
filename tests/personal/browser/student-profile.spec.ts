import { test, expect, type Page } from '@playwright/test';
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import type { Server } from 'node:http';
import { createDb } from '../../../server/db';
import { createTestApp, provisionBrowserPersonal } from '../fixtures';

const folder=mkdtempSync(path.join(tmpdir(),'tapago-profile-')),url=`file:${folder}/test.db`,db=createDb(url);
const base='http://127.0.0.1:3208',headers={'X-Requested-With':'TaPago'};
let server: Server;
test.use({launchOptions:{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,args:['--use-fake-device-for-media-stream']}});
test.beforeAll(async()=>{writeFileSync(path.join(folder,'test.db'),'');execFileSync(process.execPath,[path.resolve('node_modules/prisma/build/index.js'),'migrate','deploy'],{env:{...process.env,PERSONAL_DATABASE_URL:url},stdio:'pipe'});process.env.PERSONAL_APP_ORIGINS=base;server=createTestApp(db).listen(3208,'127.0.0.1');});
test.afterAll(async()=>{await new Promise<void>(resolve=>server.close(()=>resolve()));await db.$disconnect();rmSync(folder,{recursive:true,force:true});});

async function fullProfile(page: Page,file: string){const box=await page.getByTestId('student-profile-content').boundingBox();const width=page.viewportSize()!.width;await page.setViewportSize({width,height:Math.ceil(box!.height+220)});await page.screenshot({path:file,fullPage:true,animations:'disabled'});await page.setViewportSize({width,height:852});}

test.describe('câmera na foto do perfil',()=>{
  test.use({permissions:['camera']});
  for(const theme of ['dark','light'])test(`perfil sem foto abre câmera, captura e salva somente ao confirmar ${theme}`,async({page})=>{
    const email=`profile-camera-${theme}@example.test`;
    expect((await page.request.post(base+'/api/auth/register',{headers,data:{name:'Aluno Câmera',email,password:'teste123',role:'student'}})).status()).toBe(201);
    const user=await db.user.findUniqueOrThrow({where:{email}});await db.socialProfile.create({data:{userId:user.id,bio:'Biografia preservada',discoverable:false,notificationsEnabled:false}});
    await page.addInitScript(value=>localStorage.setItem('tapago.theme',value),theme);await page.setViewportSize({width:393,height:852});await page.goto(base+'/perfil');
    await page.getByRole('button',{name:'Adicionar foto do perfil',exact:true}).click();await expect(page.getByRole('button',{name:'Usar câmera',exact:true})).toBeVisible();await page.screenshot({path:`data/profile-camera-empty-${theme}.png`,animations:'disabled'});
    await page.getByRole('button',{name:'Usar câmera',exact:true}).click();await expect(page.getByRole('dialog',{name:'Câmera do treino',exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'Fotografar',exact:true})).toBeEnabled();await expect(page.getByRole('combobox',{name:'Câmera do dispositivo',exact:true})).toBeVisible();await page.screenshot({path:`data/profile-camera-preview-${theme}.png`,animations:'disabled'});
    await page.getByRole('button',{name:'Cancelar',exact:true}).click();await expect(page.getByRole('button',{name:'Usar câmera',exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'Salvar',exact:true})).toHaveCount(0);
    await page.getByRole('button',{name:'Usar câmera',exact:true}).click();await expect(page.getByRole('button',{name:'Fotografar',exact:true})).toBeEnabled();await page.getByRole('button',{name:'Fotografar',exact:true}).click();await expect(page.getByRole('button',{name:'Salvar',exact:true})).toBeVisible();expect((await db.socialProfile.findUniqueOrThrow({where:{userId:user.id}})).avatarAssetId).toBeNull();
    await page.getByRole('button',{name:'Salvar',exact:true}).click();await expect(page.getByTestId('dialog-panel')).toHaveCount(0);const saved=await db.socialProfile.findUniqueOrThrow({where:{userId:user.id}});expect(saved.avatarAssetId).toBeTruthy();expect(saved.bio).toBe('Biografia preservada');expect(saved.discoverable).toBe(false);expect(saved.notificationsEnabled).toBe(false);
    await page.reload();await expect(page.getByTestId('avatar-camera')).toBeVisible();await page.getByRole('button',{name:'Alterar foto do perfil',exact:true}).click();await expect(page.getByRole('button',{name:'Usar câmera',exact:true})).toBeVisible();
  });
});

for(const theme of ['dark','light'])test(`foto do perfil: seleção, persistência, falha e remoção ${theme}`,async({page})=>{
  test.setTimeout(90000);
  const email=`profile-photo-${theme}@example.test`;
  const registered=await page.request.post(base+'/api/auth/register',{headers,data:{name:'Aluno Fotografia',email,password:'teste123',role:'student'}});expect(registered.status()).toBe(201);
  const user=await db.user.findUniqueOrThrow({where:{email}});
  await db.socialProfile.create({data:{userId:user.id,bio:'Minha biografia',discoverable:false,notificationsEnabled:false}});
  await page.addInitScript(value=>localStorage.setItem('tapago.theme',value),theme);await page.setViewportSize({width:393,height:852});await page.goto(base+'/perfil');
  await expect(page.getByTestId('avatar-add')).toBeVisible();await expect(page.getByText('Adicionar foto do perfil',{exact:true})).toHaveCount(0);await expect(page.getByTestId('dialog-panel')).toHaveCount(0);
  await page.getByRole('button',{name:'Adicionar foto do perfil',exact:true}).click();await expect(page.getByRole('button',{name:'Salvar',exact:true})).toHaveCount(0);await expect(page.getByRole('button',{name:'Remover foto',exact:true})).toHaveCount(0);await expect(page.getByRole('button',{name:'Usar câmera',exact:true})).toBeVisible();
  const oversized=Buffer.alloc(15*1024*1024+1);readFileSync('assets/demo-social/lucas.jpg').copy(oversized);
  for(const [file,expected] of [[{name:'invalida.jpg',mimeType:'image/jpeg',buffer:Buffer.from('invalid-image')},'Escolha uma fotografia válida em formato JPEG, PNG, WebP, GIF, HEIC ou AVIF.'],[{name:'grande.jpg',mimeType:'image/jpeg',buffer:oversized},'Escolha uma imagem de até 15 MB.']] as const){const rejected=page.waitForEvent('filechooser');await page.getByRole('button',{name:'Escolher da galeria',exact:true}).click();await(await rejected).setFiles(file);await expect(page.getByText(expected,{exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'Salvar',exact:true})).toHaveCount(0);}
  const choose=page.waitForEvent('filechooser');await page.getByRole('button',{name:'Escolher da galeria',exact:true}).click();await(await choose).setFiles('assets/demo-social/lucas.jpg');
  await expect(page.getByRole('img',{name:'Prévia da foto do perfil',exact:true})).toBeVisible();
  await page.getByTestId('dialog-panel').getByRole('button',{name:'Fechar Foto do perfil',exact:true}).click();await page.getByRole('button',{name:'Descartar alteração',exact:true}).click();expect((await db.socialProfile.findUniqueOrThrow({where:{userId:user.id}})).avatarAssetId).toBeNull();
  await page.getByRole('button',{name:'Adicionar foto do perfil',exact:true}).click();const retryChoose=page.waitForEvent('filechooser');await page.getByRole('button',{name:'Escolher da galeria',exact:true}).click();await(await retryChoose).setFiles('assets/demo-social/lucas.jpg');
  await page.route('**/api/social/assets',route=>route.fulfill({status:503,json:{error:'Falha temporária no upload'}}),{times:1});
  await page.getByRole('button',{name:'Salvar',exact:true}).click();await expect(page.getByText('Falha temporária no upload',{exact:true})).toBeVisible();await expect(page.getByRole('img',{name:'Prévia da foto do perfil',exact:true})).toBeVisible();
  await page.route('**/api/social/profile',route=>route.request().method()==='PUT'?route.fulfill({status:503,json:{error:'Falha temporária ao salvar foto'}}):route.continue(),{times:1});
  await page.getByRole('button',{name:'Salvar',exact:true}).click();await expect(page.getByText('Falha temporária ao salvar foto',{exact:true})).toBeVisible();await expect(page.getByRole('img',{name:'Prévia da foto do perfil',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Salvar',exact:true}).dblclick();await expect(page.getByTestId('dialog-panel')).toHaveCount(0);await expect(page.getByRole('img',{name:'Foto de perfil de Aluno Fotografia',exact:true})).toBeVisible();
  const profile=await db.socialProfile.findUniqueOrThrow({where:{userId:user.id}});expect(profile.avatarAssetId).toBeTruthy();await expect(page.getByTestId('avatar-camera')).toBeVisible();await expect(page.getByText('Alterar foto do perfil',{exact:true})).toHaveCount(0);expect(profile.bio).toBe('Minha biografia');expect(profile.discoverable).toBe(false);expect(profile.notificationsEnabled).toBe(false);
  expect(await db.socialAsset.count({where:{ownerId:user.id}})).toBe(1);
  await page.reload();await expect(page.getByRole('button',{name:'Alterar foto do perfil',exact:true})).toBeVisible();await expect(page.getByRole('img',{name:'Foto de perfil de Aluno Fotografia',exact:true})).toBeVisible();
  await page.screenshot({path:`data/student-profile-photo-${theme}.png`,animations:'disabled'});
  await page.getByRole('button',{name:'Alterar foto do perfil',exact:true}).click();await page.getByRole('button',{name:'Remover foto',exact:true}).click();await page.getByRole('button',{name:'Confirmar remoção',exact:true}).click();await expect(page.getByTestId('dialog-panel')).toHaveCount(0);await expect(page.getByRole('button',{name:'Adicionar foto do perfil',exact:true})).toBeVisible();expect((await db.socialProfile.findUniqueOrThrow({where:{userId:user.id}})).avatarAssetId).toBeNull();
});

for(const theme of ['dark','light'])test(`perfil do aluno: layout, navegação e vínculo real ${theme}`,async({page,browser})=>{
  test.setTimeout(120000);const teacher=await browser.newContext(),errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
  try{
    await provisionBrowserPersonal(db,teacher.request,base,{headers,data:{name:'Professor Perfil',email:`profile-teacher-${theme}@example.test`,password:'teste123',role:'personal'}});
    const student=await(await teacher.request.post(base+'/api/students',{headers,data:{name:'Aluno Perfil',mainGoal:'Hipertrofia muscular',startDate:'2026-11-30'}})).json();
    const registered=await page.request.post(base+'/api/auth/register',{headers,data:{name:'Aluno Perfil',email:`profile-student-${theme}@example.test`,password:'teste123',role:'student'}});expect(registered.status()).toBe(201);
    const invite=await(await teacher.request.post(base+`/api/students/${student.id}/invite`,{headers})).json();expect((await page.request.post(base+'/api/me/claim',{headers,data:{code:invite.code}})).status()).toBe(200);
    const ex=await(await teacher.request.post(base+'/api/exercises',{headers,data:{name:'Mobilidade perfil',muscleGroup:'Ombros',category:'Mobilidade'}})).json();
    const plan=await teacher.request.post(base+`/api/students/${student.id}/workout-plans`,{headers,data:{title:'Rotina perfil',objective:'Mobilidade',difficulty:'Iniciante',startsAt:'2026-11-30',status:'ativo',workouts:[{name:'Treino perfil',exercises:[{exerciseId:ex.id,series:[{sets:1,repetitions:'10',restSeconds:0}]}]}]}});expect(plan.status(),await plan.text()).toBe(201);
    await page.addInitScript(value=>localStorage.setItem('tapago.theme',value),theme);await page.setViewportSize({width:393,height:852});await page.goto(base+'/perfil');
    await expect(page.getByRole('heading',{name:'Meu perfil',exact:true})).toBeVisible();await expect(page.getByTestId('student-profile-identity')).toContainText('Aluno Perfil');await expect(page.getByTestId('student-profile-identity')).toContainText(`profile-student-${theme}@example.test`);await expect(page.getByRole('img',{name:'Ícone de perfil do aluno',exact:true})).toBeVisible();
    const card=page.getByTestId('student-profile-teacher-'+student.id).filter({visible:true});await expect(card).toContainText('Professor Perfil');await expect(card).toContainText('Vínculo ativo');await expect(card).toContainText('Seu objetivo: Hipertrofia muscular');
    await expect(page.getByRole('tab',{name:'Perfil',exact:true})).toHaveAttribute('aria-selected','true');
    const parts=['student-profile-identity','student-profile-workouts','student-profile-teacher-'+student.id,'student-profile-connect','student-profile-account'];
    const boxes=await Promise.all(parts.map(id=>page.getByTestId(id).boundingBox()));for(let i=1;i<boxes.length;i++)expect(boxes[i]!.y-boxes[i-1]!.y-boxes[i-1]!.height).toBeGreaterThanOrEqual(15);
    await page.screenshot({path:`data/student-profile-top-${theme}.png`,animations:'disabled'});await fullProfile(page,`data/student-profile-full-${theme}.png`);
    for(const [id,name]of[['student-profile-identity','identity'],['student-profile-teacher-'+student.id,'teacher'],['student-profile-account','account']])await page.getByTestId(id).screenshot({path:`data/student-profile-${name}-${theme}.png`,animations:'disabled'});
    for(const width of [320,360,390,393,430,768,1440]){await page.setViewportSize({width,height:852});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);const logout=page.getByRole('button',{name:'Sair da conta',exact:true});await logout.scrollIntoViewIfNeeded();await expect(logout).toBeInViewport();const button=await logout.boundingBox(),nav=await page.getByRole('tablist').boundingBox();expect(button!.height).toBeGreaterThanOrEqual(44);expect(button!.y+button!.height).toBeLessThanOrEqual(nav!.y);}
    await page.setViewportSize({width:320,height:852});await fullProfile(page,`data/student-profile-320-${theme}.png`);await page.setViewportSize({width:393,height:852});await page.getByRole('button',{name:'Sair da conta',exact:true}).scrollIntoViewIfNeeded();await page.screenshot({path:`data/student-profile-bottom-${theme}.png`,animations:'disabled'});
    await page.getByRole('button',{name:theme==='dark'?'Ativar tema claro':'Ativar tema escuro',exact:true}).click();await expect(page.getByRole('button',{name:theme==='dark'?'Ativar tema escuro':'Ativar tema claro',exact:true})).toBeVisible();await expect(page.getByTestId('student-profile-identity')).toContainText('Aluno Perfil');
    await page.getByRole('link',{name:'Ver meus treinos',exact:true}).click();await expect(page).toHaveURL(base+'/treinos');await page.getByRole('tab',{name:'Perfil',exact:true}).click();
    await page.getByRole('button',{name:'Grupos e desafios',exact:true}).click();await expect(page).toHaveURL(base+'/grupos');await page.getByRole('tab',{name:'Perfil',exact:true}).click();
    await page.getByRole('button',{name:'Abrir meu acompanhamento',exact:true}).click();await expect(page).toHaveURL(base+'/acompanhamento/'+student.id);await page.getByRole('tab',{name:'Perfil',exact:true}).click();
    await page.getByRole('button',{name:'Conectar com outro professor',exact:true}).click();await page.getByLabel('Código de convite',{exact:true}).fill('convite-de-teste-invalido');await page.getByRole('button',{name:'Aceitar convite',exact:true}).click();await expect(page.getByText('Convite inválido ou expirado',{exact:true})).toBeVisible();await expect(card).toContainText('Professor Perfil');await page.getByRole('button',{name:'Fechar convite',exact:true}).click();await expect(page.getByLabel('Código de convite',{exact:true})).toHaveCount(0);
    const another=await browser.newContext();try{await provisionBrowserPersonal(db,another.request,base,{headers,data:{name:'Outro Professor',email:`another-profile-${theme}@example.test`,password:'teste123',role:'personal'}});const linked=await(await another.request.post(base+'/api/students',{headers,data:{name:'Aluno adicional',startDate:'2026-11-30'}})).json();const code=await(await another.request.post(base+`/api/students/${linked.id}/invite`,{headers})).json();await page.getByRole('button',{name:'Conectar com outro professor',exact:true}).click();await page.getByLabel('Código de convite',{exact:true}).fill(code.code);await page.getByRole('button',{name:'Aceitar convite',exact:true}).click();await expect(page.getByTestId('student-profile-teacher-'+linked.id)).toContainText('Outro Professor');await expect(card).toContainText('Professor Perfil');}finally{await another.close();}
    await page.getByRole('button',{name:'Sair da conta',exact:true}).click();await expect.poll(async()=>(await(await page.request.get(base+'/api/auth/status')).json()).user).toBeNull();expect(errors).toEqual([]);
  }finally{await teacher.close();}
});

test('perfil vazio, falha, dados extensos e vínculo encerrado sem informação inventada',async({page})=>{
  let release!:()=>void;const held=new Promise<void>(resolve=>{release=resolve;});
  await page.route('**/api/me/students',async route=>{await held;await route.continue();},{times:1});
  await page.setViewportSize({width:320,height:852});await page.request.post(base+'/api/auth/register',{headers,data:{name:'Aluno sem vínculo',email:'empty-profile@example.test',password:'teste123',role:'student'}});await page.goto(base+'/perfil');await expect(page.getByText('Carregando seu perfil…',{exact:true})).toBeVisible();await expect(page.getByTestId('student-profile-no-teacher')).toHaveCount(0);release();await expect(page.getByText('Você ainda não possui um professor vinculado.',{exact:true})).toBeVisible();await expect(page.getByLabel('Código de convite',{exact:true})).toBeVisible();await expect(page.getByText('Vínculo ativo',{exact:true})).toHaveCount(0);
  let fail=true;
  await page.route('**/api/me/students',route=>route.fulfill(fail?{status:503,json:{error:'Perfil temporariamente indisponível'}}:{json:[{id:'ended-fixture',name:'Aluno sem vínculo',mainGoal:'',linkStatus:'ended',personal:{name:'Professor com nome muito extenso '.repeat(6)}}]}));
  await page.reload();await expect(page.getByText('Perfil temporariamente indisponível',{exact:true})).toBeVisible();await expect(page.getByTestId('student-profile-no-teacher')).toHaveCount(0);fail=false;await page.getByRole('button',{name:'Tentar novamente',exact:true}).click();await expect(page.getByText('Vínculo encerrado',{exact:true})).toBeVisible();await expect(page.getByText('Objetivo não informado.',{exact:true})).toBeVisible();
  await page.route('**/api/auth/status',route=>route.fulfill({json:{user:{id:'long-fixture',name:'NomeMuitoExtensoSemEspacos'.repeat(8),email:'emailmuitoextenso'.repeat(12)+'@example.test',role:'student'}}}));await page.reload();await expect(page.getByTestId('student-profile-identity')).toContainText('NomeMuitoExtensoSemEspacos');expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await fullProfile(page,'data/student-profile-long-empty-320.png');
});
