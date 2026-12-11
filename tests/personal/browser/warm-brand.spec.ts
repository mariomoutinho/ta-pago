import {test,expect} from '@playwright/test';
import {mkdirSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
import {createHash,randomBytes} from 'node:crypto';
import path from 'node:path';
import type {Server} from 'node:http';
import {createDb,type Db} from '../../../server/db';
import {createTestApp} from '../fixtures';
import {socialPreservation} from '../../../server/scenarios/social-preservation';
import {brazilToday} from '../../../shared/notifications';
const enabled=process.env.WARM_BRAND_REVIEW==='1',base='http://127.0.0.1:3230',out='data/warm-brand';
const folder=path.resolve('data/warm-brand-fixture-'+randomBytes(5).toString('hex'));
let source:Db,db:Db,server:Server,token='',teacherToken='',before='',plan:any,student:any;
const hash=(v:unknown)=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
test.beforeAll(async()=>{
  if(!enabled)return;mkdirSync(folder);mkdirSync(out,{recursive:true});source=createDb();before=hash(await socialPreservation(source));
  const copy=path.join(folder,'review.db').replaceAll('\\','/');await source.$executeRawUnsafe(`VACUUM INTO '${copy.replaceAll("'","''")}'`);db=createDb('file:'+copy);
  const user=await db.user.findFirstOrThrow({where:{name:'Ronaldo',role:'student'}});student=await db.student.findFirstOrThrow({where:{accountId:user.id}});
  token=randomBytes(32).toString('hex');teacherToken=randomBytes(32).toString('hex');
  for(const [value,userId] of [[token,user.id],[teacherToken,student.personalId]])await db.session.create({data:{id:createHash('sha256').update(value).digest('hex'),userId,expiresAt:new Date('9999-12-31T00:00:00Z')}});
  // A cópia preserva os dados existentes. Esta ocorrência sintética testa o cronômetro sem tocar no original.
  await db.trainingSession.updateMany({where:{accountId:user.id,activeKey:{not:null}},data:{activeKey:null,status:'ABANDONED'}});
  process.env.PERSONAL_APP_ORIGINS=base;server=createTestApp(db).listen(3230,'127.0.0.1');
});
test.afterAll(async()=>{
  if(!enabled)return;
  try{await new Promise<void>(r=>server.close(()=>r()));await db.$disconnect();const unchanged=before===hash(await socialPreservation(source));writeFileSync(out+'/preservation.json',JSON.stringify({unchanged,method:'Revisão em cópia SQLite isolada; histórico original preservado'},null,2));expect(unchanged).toBe(true);}finally{await source.$disconnect();if(!folder.startsWith(path.resolve('data')+path.sep))throw Error('Pasta inesperada');rmSync(folder,{recursive:true,force:true});}
});
for(const theme of ['dark','light'])test(`identidade global: dez interfaces do aluno e área profissional ${theme}`,async({page,context,browser})=>{
  test.skip(!enabled,'Exige WARM_BRAND_REVIEW=1; somente banco copiado.');test.setTimeout(240000);page.setDefaultTimeout(15000);
  const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await context.addCookies([{name:'tapago_session',value:token,url:base,httpOnly:true,sameSite:'Strict'}]);await page.addInitScript(value=>{if(!localStorage.getItem('tapago.theme'))localStorage.setItem('tapago.theme',value);},theme);await page.setViewportSize({width:393,height:852});
  const shot=async(name:string)=>{await expect.poll(()=>page.locator('img').filter({visible:true}).evaluateAll(images=>images.every(image=>(image as HTMLImageElement).complete&&(image as HTMLImageElement).naturalWidth>0))).toBe(true);await page.mouse.move(0,0);await page.screenshot({path:`${out}/${theme}-${name}.png`,animations:'disabled'});};
  const teacher=await browser.newContext({viewport:{width:1440,height:1000}});await teacher.addCookies([{name:'tapago_session',value:teacherToken,url:base,httpOnly:true,sameSite:'Strict'}]);await teacher.addInitScript(value=>localStorage.setItem('tapago.theme',value),theme);
  try{
    const headers={'X-Requested-With':'TaPago'};
    const exercises=await db.exercise.findMany({where:{ownerId:student.personalId},take:5});expect(exercises.length).toBeGreaterThan(0);
    const response=await teacher.request.post(base+`/api/students/${student.id}/workout-plans`,{headers,data:{title:'Rotina de revisão visual '+theme,startsAt:brazilToday(),objective:'Hipertrofia',difficulty:'Intermediário',status:'ativo',workouts:[{name:'Peito, tríceps e ombros',instructions:'Priorize a execução técnica e respeite os intervalos prescritos.',exercises:exercises.map(ex=>({exerciseId:ex.id,restSeconds:60,series:[{sets:3,repetitions:'8-12',load:10,restSeconds:60}]}))}]}});expect(response.status(),await response.text()).toBe(201);plan=await response.json();const workout=plan.workouts[0],routine=`/treinos?rotina=${plan.id}`,execution=routine+`&treino=${workout.id}`;
    for(const [i,offset] of [-21,-14,-7,-1].entries()){const date=new Date(brazilToday()+'T12:00:00Z');date.setUTCDate(date.getUTCDate()+offset);await db.workoutCompletion.create({data:{workoutId:workout.id,completedOn:date.toISOString().slice(0,10),loads:workout.exercises.map((item:any,index:number)=>({prescriptionId:item.id,exerciseId:item.exerciseId,name:exercises[index].name,mode:'repetitions-load',load:8+i}))}});}
    await page.goto(base);await expect(page.getByText('Olá, Ronaldo!',{exact:true})).toBeVisible();await expect(page.getByRole('img',{name:'Fotografia da publicação 1',exact:true}).first()).toBeVisible();await shot('01-feed');
    const brand=page.getByRole('img',{name:'Logo Tá Pago',exact:true});const originalLogo=await brand.getAttribute('src');
    await page.getByRole('button',{name:theme==='dark'?'Ativar tema claro':'Ativar tema escuro',exact:true}).click();await expect(brand).not.toHaveAttribute('src',originalLogo!);await page.reload();await expect(page.getByRole('button',{name:theme==='dark'?'Ativar tema escuro':'Ativar tema claro',exact:true})).toBeVisible();await page.getByRole('button',{name:theme==='dark'?'Ativar tema escuro':'Ativar tema claro',exact:true}).click();await expect(brand).toHaveAttribute('src',originalLogo!);
    await page.getByRole('button',{name:/Ver \d+ comentários/}).first().click();await expect(page.getByRole('heading',{name:'Comentários',exact:true})).toBeVisible();await shot('09-comments');
    await page.goto(base+'/social/nova');await expect(page.getByLabel('Descrição da atividade',{exact:true})).toBeVisible();const chooser=page.waitForEvent('filechooser');await page.getByRole('button',{name:'Adicionar fotografias',exact:true}).click();await(await chooser).setFiles('assets/demo-social/lucas.jpg');await expect(page.getByRole('img',{name:'Fotografia selecionada 1',exact:true})).toBeVisible();await page.getByLabel('Descrição da atividade',{exact:true}).fill('Constância e movimento. Tá pago!');await shot('10-new-post');
    await page.goto(base+'/perfil');await expect(page.getByTestId('student-calendar')).toBeVisible();await expect(page.getByTestId('student-month-total')).not.toHaveText('—');await expect(page.getByText('Carregando histórico…',{exact:true})).toHaveCount(0);await shot('02-profile');await page.getByTestId('student-calendar').scrollIntoViewIfNeeded();await page.getByRole('button',{name:'Mês anterior',exact:true}).click();await expect(page.getByText('Carregando histórico…',{exact:true})).toHaveCount(0);await shot('02-profile-calendar');await page.getByRole('button',{name:/^(Alterar|Adicionar) foto do perfil$/}).click();await expect(page.getByTestId('dialog-panel')).toBeVisible();await shot('03-profile-photo');await page.getByTestId('dialog-panel').getByRole('button',{name:'Fechar Foto do perfil',exact:true}).click();
    await page.goto(base+routine);await expect(page.getByTestId('student-routine-banner')).toBeVisible();await shot('04-routine');
    for(const width of [320,360,390,430,768,1440]){await page.setViewportSize({width,height:852});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await shot(`routine-width-${width}`);}await page.setViewportSize({width:393,height:852});
    await page.goto(base+execution+'&cargas=graficos');await expect(page.getByRole('heading',{name:'Evolução de cargas',exact:true})).toBeVisible();await expect(page.getByText('+37,5%',{exact:true})).toBeVisible();await shot('07-chart');
    await page.getByRole('tab',{name:'Planilha',exact:true}).click();await expect(page.getByRole('heading',{name:'Planilha de cargas',exact:true})).toBeVisible();await shot('08-sheet');
    await page.goto(base+execution);await expect(page.getByRole('button',{name:'Iniciar treino',exact:true})).toBeVisible();await shot('05-execution');await page.getByRole('button',{name:'Iniciar treino',exact:true}).click();await page.getByRole('button',{name:'Usar cronômetro',exact:true}).click();await page.getByRole('button',{name:/Registrar série de .+: 3 restantes/}).first().click();await expect(page.getByRole('timer')).toBeVisible();await shot('06-active-timer');await page.getByRole('button',{name:'Pausar',exact:true}).click();await expect(page.getByText('Descanso pausado',{exact:true})).toBeVisible();await shot('timer-paused');
    const proPage=await teacher.newPage();for(const [name,route] of [['dashboard','/'],['students','/alunos'],['exercises','/exercicios'],['prescription',`/alunos/${student.id}`]]){await proPage.goto(base+route);await expect(proPage.getByRole('img',{name:'Logo Tá Pago',exact:true}).first()).toBeVisible();if(name==='dashboard'){await expect(proPage.getByRole('button',{name:'Agora não',exact:true})).toBeVisible();await proPage.getByRole('button',{name:'Agora não',exact:true}).click();}await proPage.screenshot({path:`${out}/${theme}-personal-${name}.png`,fullPage:true,animations:'disabled'});}await proPage.close();
    expect(errors).toEqual([]);
  }finally{await teacher.close();await db.trainingSession.updateMany({where:{accountId:student.accountId,activeKey:{not:null}},data:{activeKey:null,status:'ABANDONED'}});}
});
