import {test,expect,type Page,type BrowserContext} from '@playwright/test';
import {mkdtempSync,writeFileSync,rmSync,mkdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash,randomBytes} from 'node:crypto';
import type {Server} from 'node:http';
import {createDb} from '../../../server/db';
import {createTestApp,provisionPersonal,authorizeFixtureAdmin} from '../fixtures';
import {brazilToday} from '../../../shared/notifications';

const folder=mkdtempSync(path.join(tmpdir(),'tapago-dashboard-browser-')),url=`file:${folder}/test.db`,db=createDb(url),base='http://127.0.0.1:3236';
process.env.PERSONAL_APP_ORIGINS=base;
process.env.PERSONAL_ENROLLMENT_ORIGIN=base;
let server:Server,sequence=0;
test.beforeAll(async()=>{writeFileSync(path.join(folder,'test.db'),'');execFileSync(process.execPath,[path.resolve('node_modules/prisma/build/index.js'),'migrate','deploy'],{env:{...process.env,PERSONAL_DATABASE_URL:url},stdio:'pipe'});server=createTestApp(db).listen(3236,'127.0.0.1');mkdirSync('data/student-dashboard',{recursive:true});});
test.afterAll(async()=>{await new Promise<void>(resolve=>server.close(()=>resolve()));await db.$disconnect();rmSync(folder,{recursive:true,force:true});});
async function fixture(page:Page,admin=false,linked=true){
  const n=++sequence,owner=await provisionPersonal(db,{name:'Professor de demonstração',email:`dashboard-prof-${n}@example.test`,password:'teste123'});if(admin)authorizeFixtureAdmin(owner.id);
  await page.addInitScript(id=>localStorage.setItem('tapago.push-offer.'+id+'.browser','1'),owner.id);
  const signIn=async(context:BrowserContext,userId:string)=>{const token=randomBytes(32).toString('hex');await db.session.create({data:{id:createHash('sha256').update(token).digest('hex'),userId,expiresAt:new Date(Date.now()+86400000)}});await context.addCookies([{name:'tapago_session',value:token,url:base,httpOnly:true,sameSite:'Strict'}]);};await signIn(page.context(),owner.id);
  const account=linked?await db.user.create({data:{name:'Aluno de demonstração',email:`dashboard-pupil-${n}@example.test`,role:'student',passwordHash:owner.passwordHash}}):null;
  const name='Aluno de acompanhamento com nome completo extenso',today=brazilToday();
  const student=await db.student.create({data:{personalId:owner.id,name,mainGoal:'Condicionamento',weeklyFrequency:3,startDate:'2026-01-01',...(account?{accountId:account.id,linkStatus:'active'}:{})}});
  const plan=await db.workoutPlan.create({data:{studentId:student.id,title:'Rotina do dashboard',objective:'Constância',difficulty:'Iniciante',startsAt:'2026-01-01',status:'ativo',publishedAt:new Date(),workouts:{create:{name:'Treino de demonstração',orderIndex:0}}},include:{workouts:true}});
  const dates:string[]=[];
  if(account){
    for(let i=0;i<7;i++){const date=new Date(today+'T12:00:00Z');date.setUTCDate(date.getUTCDate()-i%6);const localDate=date.toISOString().slice(0,10);dates.push(localDate);const session=await db.trainingSession.create({data:{accountId:account.id,workoutId:plan.workouts[0].id,requestId:'completed-'+i,name:'Treino concluído',status:'COMPLETED',localDate,startedAt:new Date(localDate+'T13:00:00Z'),prescription:{exercises:[]}}});if(!i)await db.workoutCompletion.create({data:{workoutId:plan.workouts[0].id,sessionId:session.id,completedOn:localDate}});}
    for(const status of ['IN_PROGRESS','ABANDONED'])await db.trainingSession.create({data:{accountId:account.id,requestId:status,name:'Sessão incompleta',status,localDate:today,startedAt:new Date(),prescription:{exercises:[]}}});
    await db.trackingRecord.create({data:{studentId:student.id,date:today,kind:'note',data:{notes:'Observação sintética existente.'}}});
    await db.historyEntry.create({data:{studentId:student.id,action:'Acompanhamento criado',detail:{}}});
  }
  return {student,today,name,dates,monthly:dates.filter(date=>date.startsWith(today.slice(0,7))).length};
}

for(const theme of ['light','dark'])test(`dashboard profissional fluido preserva métricas e navegação em ${theme}`,async({page})=>{
  test.setTimeout(180000);await page.addInitScript(value=>localStorage.setItem('tapago.theme',value),theme);const f=await fixture(page,theme==='dark');await page.goto(base+'/alunos/'+f.student.id);
  await expect(page.getByRole('heading',{name:f.name,exact:true})).toBeVisible();await expect(page.getByText('Conta vinculada',{exact:true})).toBeVisible();
  await expect(page.getByTestId('student-metric-value-completed')).toHaveText(String(f.monthly));await expect(page.getByTestId('student-metric-value-days')).toHaveText(String(new Set(f.dates.filter(date=>date.startsWith(f.today.slice(0,7)))).size));await expect(page.getByTestId('student-metric-value-average')).toHaveText('1,8 / semana');await expect(page.getByTestId('student-metric-value-last')).not.toHaveText('Sem registros');
  await expect(page.getByRole('tab',{name:'Visão geral',exact:true})).toHaveAttribute('aria-selected','true');
  for(const width of [320,360,390,430,768,1024,1280,1366,1440,1920]){
    await page.setViewportSize({width,height:width>=1000?900:1000});await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),{message:`Sem transbordamento em ${width}px`}).toBe(true);
    if(width>=1280){await expect.poll(async()=>(await page.getByTestId('student-profile-header').boundingBox())!.width).toBeGreaterThan(width-310);const calendar=(await page.getByTestId('personal-attendance-calendar').boundingBox())!,metrics=(await page.getByTestId('student-metrics-grid').boundingBox())!;expect(metrics.x).toBeGreaterThan(calendar.x+calendar.width);expect(Math.abs(calendar.height-metrics.height)).toBeLessThan(3);}
    await page.screenshot({path:`data/student-dashboard/${theme}-${width}.png`,animations:'disabled'});
    await expect(page.getByTestId('floating-bottom-navigation')).toHaveCount(0);
  }
  await page.setViewportSize({width:1440,height:900});await page.getByRole('button',{name:'Recolher menu lateral',exact:true}).click();await page.screenshot({path:`data/student-dashboard/${theme}-collapsed.png`,animations:'disabled'});expect((await page.getByTestId('student-profile-header').boundingBox())!.width).toBeGreaterThan(1300);
  await page.getByRole('button',{name:'Mês anterior',exact:true}).click();await expect(page.getByTestId('student-metric-value-completed')).toHaveText(String(f.dates.filter(date=>!date.startsWith(f.today.slice(0,7))).length));await expect(page.getByTestId('student-metric-value-average')).toHaveText('1,8 / semana');await page.screenshot({path:`data/student-dashboard/${theme}-previous-month.png`,animations:'disabled'});
  await page.getByRole('button',{name:'Próximo mês',exact:true}).click();await expect(page.getByTestId('student-metric-value-completed')).toHaveText(String(f.monthly));const label=f.today.slice(8)+'/'+f.today.slice(5,7)+'/'+f.today.slice(0,4);await page.getByRole('button',{name:label+', Hoje, 2 treinos concluídos',exact:true}).click();await expect(page.getByTestId('dialog-panel').getByText('2 treinos concluídos',{exact:true})).toBeVisible();await page.getByRole('button',{name:'Fechar frequência',exact:true}).click();
  await page.getByRole('button',{name:'Anotações',exact:true}).click();await expect(page.getByText('Observação sintética existente.',{exact:true})).toBeVisible();await page.getByRole('button',{name:'Adicionar anotação',exact:true}).click();await page.getByLabel('Observação profissional *',{exact:true}).fill('Nova anotação preservada no dashboard.');await page.getByRole('button',{name:'Salvar registro',exact:true}).click();await expect(page.getByText('Nova anotação preservada no dashboard.',{exact:true})).toBeVisible();await page.screenshot({path:`data/student-dashboard/${theme}-notes.png`,animations:'disabled'});
  await page.getByRole('button',{name:'Anotações',exact:true}).click();await page.getByRole('button',{name:'Anotações',exact:true}).click();await expect(page.getByText('Nova anotação preservada no dashboard.',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Histórico e observações',exact:true}).click();await expect(page.getByText('Acompanhamento criado',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Opções do aluno',exact:true}).click();await page.getByRole('button',{name:'Dados do aluno e vínculo',exact:true}).click();await expect(page.getByRole('button',{name:'Exportar dados',exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'Encerrar vínculo',exact:true})).toBeVisible();
  await page.getByRole('tab',{name:'Progresso',exact:true}).click();await expect(page.getByText('Peso (kg)',{exact:true})).toBeVisible();await page.getByRole('tab',{name:'Avaliações',exact:true}).click();await expect(page.getByRole('button',{name:'Nova avaliação',exact:true})).toBeVisible();await page.getByRole('tab',{name:'Treinos',exact:true}).click();await expect(page).toHaveURL(new RegExp('/alunos/'+f.student.id+'/treinos'));await expect(page.getByRole('button',{name:'Perfil do aluno',exact:true})).toBeVisible();
});

test('aluno sem conta e sem histórico mostra estados vazios reais e preserva edição',async({page})=>{
  const f=await fixture(page,false,false);await page.setViewportSize({width:1366,height:768});await page.goto(base+'/alunos/'+f.student.id);await expect(page.getByText('Conta não vinculada',{exact:true})).toBeVisible();await expect(page.getByTestId('student-metric-value-completed')).toHaveText('0');await expect(page.getByTestId('student-metric-value-last')).toHaveText('Sem registros');await page.screenshot({path:'data/student-dashboard/unlinked-empty.png',animations:'disabled'});
  await page.getByRole('button',{name:'Anotações',exact:true}).click();await expect(page.getByText('Nenhuma anotação registrada.',{exact:true})).toBeVisible();await page.getByRole('button',{name:'Opções do aluno',exact:true}).click();await page.getByRole('button',{name:'Editar cadastro',exact:true}).click();await page.getByLabel('Nome completo *',{exact:true}).fill('Aluno com cadastro atualizado');await page.getByRole('button',{name:'Salvar aluno',exact:true}).click();await expect(page.getByRole('heading',{name:'Aluno com cadastro atualizado',exact:true})).toBeVisible();await page.reload();await expect(page.getByRole('heading',{name:'Aluno com cadastro atualizado',exact:true})).toBeVisible();
});

test('falha na frequência não inventa zeros e oferece nova tentativa',async({page})=>{
  const f=await fixture(page);let fail=true;await page.route('**/workout-calendar?month=*',route=>fail?route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({error:'Falha sintética de frequência'})}):route.continue());await page.goto(base+'/alunos/'+f.student.id);await expect(page.getByText('Falha sintética de frequência',{exact:true})).toBeVisible();await expect(page.getByTestId('student-metric-value-completed')).toHaveText('—');await expect(page.getByTestId('student-metric-value-last')).toHaveText('—');await expect(page.getByRole('heading',{name:f.name,exact:true})).toBeVisible();fail=false;await page.getByRole('button',{name:'Tentar carregar frequência',exact:true}).click();await expect(page.getByTestId('student-metric-value-completed')).toHaveText(String(f.monthly));
});

test('recuperar foco com consultas pendentes não exibe aviso transitório de conexão',async({page})=>{
  const f=await fixture(page);
  await page.route('**/workout-calendar?month=*',async route=>{await new Promise(resolve=>setTimeout(resolve,350));await route.continue().catch(()=>{});});
  await page.addInitScript(()=>{
    (window as any).recoveryWarnings=[];
    new MutationObserver(()=>{if(document.body?.textContent?.includes('A leitura foi cancelada para recuperar a conexão.'))(window as any).recoveryWarnings.push(document.body.textContent);}).observe(document,{subtree:true,childList:true,characterData:true});
  });
  const calendar=page.waitForRequest('**/workout-calendar?month=*');
  await page.goto(base+'/alunos/'+f.student.id);
  await calendar;
  await page.evaluate(()=>{window.dispatchEvent(new Event('focus'));window.dispatchEvent(new Event('pageshow'));window.dispatchEvent(new Event('online'));});
  await expect(page.getByTestId('student-metric-value-completed')).toHaveText(String(f.monthly));
  await page.waitForTimeout(500);
  expect(await page.evaluate(()=>(window as any).recoveryWarnings.length)).toBe(0);
  await expect(page.getByText(/Não foi possível acessar o servidor/)).toHaveCount(0);
});
