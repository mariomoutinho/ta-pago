import {test,expect,type Page} from '@playwright/test';
import {mkdtempSync,writeFileSync,rmSync,mkdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {randomBytes,createHash} from 'node:crypto';
import type {Server} from 'node:http';
import {createDb} from '../../../server/db';
import {createTestApp,provisionPersonal} from '../fixtures';
import {brazilToday} from '../../../shared/notifications';
const folder=mkdtempSync(path.join(tmpdir(),'tapago-roster-')),url=`file:${folder}/test.db`,db=createDb(url),base='http://127.0.0.1:3241';
process.env.PERSONAL_APP_ORIGINS=base;process.env.PERSONAL_ENROLLMENT_ORIGIN=base;
let server:Server,sequence=0;
test.beforeAll(async()=>{writeFileSync(path.join(folder,'test.db'),'');execFileSync(process.execPath,[path.resolve('node_modules/prisma/build/index.js'),'migrate','deploy'],{env:{...process.env,PERSONAL_DATABASE_URL:url},stdio:'pipe'});server=createTestApp(db).listen(3241,'127.0.0.1');mkdirSync('data/students-roster',{recursive:true});});
test.afterAll(async()=>{await new Promise<void>(resolve=>server.close(()=>resolve()));await db.$disconnect();rmSync(folder,{recursive:true,force:true});});
async function fixture(page:Page){
 const n=++sequence,teacher=await provisionPersonal(db,{name:'Professor da carteira',email:`roster-teacher-${n}@example.test`,password:'teste123'}),token=randomBytes(32).toString('hex');
 await db.session.create({data:{id:createHash('sha256').update(token).digest('hex'),userId:teacher.id,expiresAt:new Date(Date.now()+86400000)}});await page.context().addCookies([{name:'tapago_session',value:token,url:base,httpOnly:true,sameSite:'Strict'}]);
 await page.addInitScript(id=>localStorage.setItem('tapago.push-offer.'+id+'.browser','1'),teacher.id);
 const rows=[];for(let index=0;index<11;index++)rows.push(await db.student.create({data:{personalId:teacher.id,name:['Beatriz Teixeira','Camila Ribeiro','Duda Prado','Felipe Santos','Gabriel Souza'][index]??`Zélia de acompanhamento com nome completo muito extenso ${index}`,email:`student-${n}-${index}@example.test`,phone:index?'':'(11) 99999-1234',status:index<7?'ativo':index<9?'pausado':'inativo',mainGoal:'',startDate:'2026-01-01'}}));
 const today=brazilToday(),day=Number(today.slice(-2)),month=today.slice(0,7),dates=[1,2,3,4,5,6,6].map(value=>month+'-'+String(Math.min(value,day)).padStart(2,'0'));
 const past=new Date(today+'T12:00:00Z');past.setUTCDate(past.getUTCDate()-27);
 for(let index=0;index<7;index++){const date=new Date(past);date.setUTCDate(date.getUTCDate()+index);dates.push(date.toISOString().slice(0,10));}
 for(const date of dates)await db.trackingRecord.create({data:{studentId:rows[0].id,kind:'training',date,data:{status:'realizado'}}});
 return rows;
}
for(const theme of ['dark','light'])test(`dashboard coletivo, filtros, ações e responsividade em ${theme}`,async({page})=>{
 test.setTimeout(180000);await page.addInitScript(theme=>localStorage.setItem('tapago.theme',theme),theme);const rows=await fixture(page);await page.goto(base+'/alunos');
 const dashboard=page.getByTestId('students-dashboard'),search=page.getByRole('textbox',{name:'Buscar aluno',exact:true});
 await expect(page.getByTestId('roster-count-all')).toHaveText('11');await expect(page.getByTestId('roster-count-ativo')).toHaveText('7');await expect(page.getByTestId('roster-count-pausado')).toHaveText('2');await expect(page.getByTestId('roster-count-inativo')).toHaveText('2');
 for(const width of [320,360,390,430,768,1024,1280,1366,1440,1920]){
  await page.setViewportSize({width,height:width>=1000?900:1000});await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),{message:'Sem transbordamento em '+width}).toBe(true);
  if(width>=1280){await expect.poll(async()=>(await dashboard.boundingBox())!.width).toBeGreaterThan(width-310);await expect(page.getByRole('table')).toBeVisible();}
  await expect(page.getByTestId('floating-bottom-navigation')).toHaveCount(0);
  await page.screenshot({path:`data/students-roster/${theme}-${width}.png`,animations:'disabled'});
 }
 await page.setViewportSize({width:1440,height:900});
 await page.getByRole('button',{name:'Filtrar alunos: Ativos',exact:true}).click();await expect(page.getByText('7 alunos encontrados',{exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'Status dos alunos: Ativos',exact:true})).toBeVisible();await page.screenshot({path:`data/students-roster/${theme}-active.png`});
 await search.fill('beatriz');await expect(page.getByText('1 aluno encontrado',{exact:true})).toBeVisible();await expect(page.getByTestId('roster-count-all')).toHaveText('11');await page.screenshot({path:`data/students-roster/${theme}-search.png`});
 await search.fill('inexistente');await expect(page.getByText('Nenhum aluno encontrado',{exact:true})).toBeVisible();await page.screenshot({path:`data/students-roster/${theme}-empty-search.png`});
 await page.getByRole('button',{name:'Limpar busca',exact:true}).click();await page.getByRole('button',{name:'Status dos alunos: Ativos',exact:true}).click();await page.getByRole('radio',{name:'Pausados',exact:true}).click();await expect(page.getByRole('button',{name:'Filtrar alunos: Pausados',exact:true})).toHaveAttribute('aria-pressed','true');await expect(page.getByText('2 alunos encontrados',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Filtrar alunos: Total de alunos',exact:true}).click();
 await search.fill(rows[0].email);await expect(page.getByText('1 aluno encontrado',{exact:true})).toBeVisible();await search.fill('11999991234');await expect(page.getByText('1 aluno encontrado',{exact:true})).toBeVisible();await search.fill('');
 const frequency=page.getByRole('button',{name:'Ordenar por Média (28 dias)',exact:true});await frequency.focus();await page.keyboard.press('Enter');await frequency.click();
 await expect(page.getByRole('row').nth(1)).toContainText('Beatriz Teixeira');await page.screenshot({path:`data/students-roster/${theme}-sorted.png`});
 const first=page.getByTestId('roster-student-'+rows[0].id);await expect(first).toContainText('3,5 / semana');
 await first.getByRole('button',{name:'Ações de Beatriz Teixeira',exact:true}).click();await expect(page.getByRole('button',{name:'Editar dados e situação',exact:true})).toBeVisible();await page.screenshot({path:`data/students-roster/${theme}-menu.png`});await page.getByTestId('dialog-backdrop').click({position:{x:5,y:5}});
 await first.getByRole('button',{name:'Abrir acompanhamento de Beatriz Teixeira',exact:true}).click();await expect(page.getByTestId('student-metric-value-average')).toHaveText('3,5 / semana');
 const individual=await page.request.get(base+`/api/students/${rows[0].id}/workout-calendar?month=${brazilToday().slice(0,7)}`),calendar=await individual.json();await expect(page.getByTestId('student-metric-value-completed')).toHaveText(String(calendar.total));
 await page.goBack();await expect(page.getByRole('columnheader',{name:/Média/})).toHaveAttribute('aria-sort','descending');
 await page.getByRole('button',{name:'Recolher menu lateral',exact:true}).click();await page.screenshot({path:`data/students-roster/${theme}-sidebar-collapsed.png`});await expect.poll(async()=>(await dashboard.boundingBox())!.width).toBeGreaterThan(1250);
 await page.getByRole('button',{name:'Link de Cadastro',exact:true}).click();await expect(page).toHaveURL(/\/alunos\/link$/);await page.goBack();
 await page.getByRole('button',{name:'Adicionar aluno',exact:true}).click();await page.getByRole('textbox',{name:'Nome completo',exact:true}).fill('Nova aluna da carteira');await page.getByRole('textbox',{name:'E-mail',exact:true}).fill(`roster-new-${theme}@example.test`);
 await page.getByRole('button',{name:'Selecione grupo',exact:true}).click();await page.getByRole('radio',{name:'Online',exact:true}).click();
 const sendAccess=page.getByRole('checkbox',{name:'Enviar informações de acesso ao aluno',exact:true});if(await sendAccess.isChecked())await sendAccess.click();await page.getByRole('button',{name:'Salvar',exact:true}).click();
 await expect(page.getByTestId('roster-count-all')).toHaveText('12');
 await page.getByRole('button',{name:'Ações de Beatriz Teixeira',exact:true}).click();await page.getByRole('button',{name:'Editar dados e situação',exact:true}).click();await page.getByRole('radio',{name:'Status: pausado',exact:true}).click();await page.getByRole('button',{name:'Salvar aluno',exact:true}).click();
 await expect(page.getByTestId('roster-count-pausado')).toHaveText('3');await expect(page.getByTestId('roster-count-ativo')).toHaveText('7');
 await page.getByRole('button',{name:'Ações de Beatriz Teixeira',exact:true}).click();await page.getByRole('button',{name:'Consultar avaliações',exact:true}).click();await expect(page.getByRole('tab',{name:'Avaliações',exact:true})).toHaveAttribute('aria-selected','true');
});
test('paginação ordena o conjunto completo e erro pode ser recuperado sem números fictícios',async({page})=>{
 test.setTimeout(120000);const rows=await fixture(page),teacher=(await db.student.findUniqueOrThrow({where:{id:rows[0].id}})).personalId;
 for(let index=0;index<15;index++)await db.student.create({data:{personalId:teacher,name:'Último aluno '+String(index).padStart(2,'0'),mainGoal:'',startDate:'2026-01-01'}});
 await page.route('**/api/students?overview=1',route=>route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({error:'Métricas temporariamente indisponíveis'})}));await page.goto(base+'/alunos');
 await expect(page.getByTestId('roster-count-all')).toHaveText('—');await expect(page.getByRole('button',{name:'Tentar carregar alunos',exact:true})).toBeVisible();
 await page.unroute('**/api/students?overview=1');await page.getByRole('button',{name:'Tentar carregar alunos',exact:true}).click();await expect(page.getByTestId('roster-count-all')).toHaveText('26');await expect(page.getByText('Página 1 de 2',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Próxima',exact:true}).click();await expect(page.getByText('Página 2 de 2',{exact:true})).toBeVisible();await page.getByRole('textbox',{name:'Buscar aluno',exact:true}).fill('Beatriz');await expect(page.getByText('1 aluno encontrado',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Limpar busca',exact:true}).click();await expect(page.getByText('Página 1 de 2',{exact:true})).toBeVisible();
});
