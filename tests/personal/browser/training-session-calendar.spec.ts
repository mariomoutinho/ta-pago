import { test, expect } from '@playwright/test';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import type { Server } from 'node:http';
import { createDb } from '../../../server/db';
import { createTestApp, provisionBrowserPersonal } from '../fixtures';

for (const theme of ['dark', 'light']) test(`registro de atividade com calendário brasileiro: ${theme}`, async ({ page }) => {
  // Em UTC já é dia 30; a data vigente em São Paulo ainda é 29.
  await page.clock.setFixedTime(new Date('2026-11-30T01:30:00Z'));
  await page.addInitScript(value => localStorage.setItem('tapago.theme', value), theme);
  await page.setViewportSize({ width: 320, height: 852 });
  const initialCount = await db.trainingSession.count();
  expect((await page.request.post(base+'/api/auth/register', { headers, data: { name: 'Aluno calendário', email: `activity-date-${theme}@example.test`, password: 'teste123', role: 'student' } })).status()).toBe(201);
  await page.goto(base+'/perfil');
  await page.getByRole('button', { name: 'Registrar atividade', exact: true }).click();
  const date = page.getByRole('button', { name: 'Escolher data: 29/11/2026', exact: true });
  await expect(date).toBeVisible();
  await expect(page.getByLabel('Data (AAAA-MM-DD)', { exact: true })).toHaveCount(0);
  await date.click();
  const calendar = page.getByTestId('activity-date-calendar');
  await expect(calendar.getByText('novembro de 2026', { exact: true })).toBeVisible();
  await expect(calendar.getByRole('button', { name: '29/11/2026, hoje', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await calendar.getByRole('button', { name: 'Próximo mês da atividade', exact: true }).click();
  await calendar.getByRole('button', { name: 'Próximo mês da atividade', exact: true }).click();
  await expect(calendar.getByText('janeiro de 2027', { exact: true })).toBeVisible();
  for (let i = 0; i < 3; i++) await calendar.getByRole('button', { name: 'Mês anterior da atividade', exact: true }).click();
  await calendar.getByRole('button', { name: '31/10/2026', exact: true }).click();
  await expect(calendar).toHaveCount(0);
  await page.getByRole('button', { name: 'Escolher data: 31/10/2026', exact: true }).click();
  await expect(calendar.getByRole('button', { name: '31/10/2026', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await calendar.getByRole('button', { name: 'Selecionar hoje', exact: true }).click();
  await date.click();
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 852 });
    await calendar.scrollIntoViewIfNeeded();
    const box = await calendar.boundingBox();
    expect(box!.x).toBeGreaterThanOrEqual(0); expect(box!.x + box!.width).toBeLessThanOrEqual(width);
    await page.screenshot({ path: `data/activity-calendar-${theme}-${width}.png`, animations: 'disabled' });
  }
  await calendar.getByRole('button', { name: '28/11/2026', exact: true }).click();
  await page.getByRole('button', { name: 'Fechar', exact: true }).click();
  const homeCalendar = page.getByTestId('student-calendar');
  await homeCalendar.getByRole('button', { name: '30/11/2026, Futuro', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Escolher data: 30/11/2026', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Fechar', exact: true }).click();
  await homeCalendar.getByRole('button', { name: 'Mês anterior', exact: true }).click();
  await homeCalendar.getByRole('button', { name: '31/10/2026, Sem registro', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Escolher data: 31/10/2026', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Fechar', exact: true }).click();
  await homeCalendar.getByRole('button', { name: 'Próximo mês', exact: true }).click();
  await homeCalendar.getByRole('button', { name: '28/11/2026, Sem registro', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Escolher data: 28/11/2026', exact: true })).toBeVisible();
  expect(await db.trainingSession.count()).toBe(initialCount);
  await page.getByLabel('Nome da atividade', { exact: true }).fill('Corrida calendário');
  const saved = page.waitForResponse(response => response.url() === base+'/api/me/training-sessions' && response.request().method() === 'POST');
  await page.getByRole('button', { name: 'Salvar atividade', exact: true }).click();
  const response = await saved;
  expect(response.status(), await response.text()).toBe(200);
  expect(response.request().postDataJSON().startedAt).toBe('2026-11-28T11:00:00.000Z');
  const session = await response.json();
  expect((await db.trainingSession.findUniqueOrThrow({ where: { id: session.id } })).localDate).toBe('2026-11-28');
  await page.getByRole('button', { name: 'Fechar', exact: true }).click();
  await homeCalendar.getByRole('button', { name: /^28\/11\/2026, 1 treino concluído/ }).click();
  await expect(page.getByRole('button', { name: 'Consultar sessão Corrida calendário', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Escolher data:/ })).toHaveCount(0);
  await page.getByRole('button', { name: 'Registrar mais atividades', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Escolher data: 28/11/2026', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Fechar', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Consultar sessão Corrida calendário', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Registrar mais atividades', exact: true }).click();
  await page.getByLabel('Nome da atividade', { exact: true }).fill('Caminhada adicional');
  const additional = page.waitForResponse(response => response.url() === base+'/api/me/training-sessions' && response.request().method() === 'POST');
  await page.getByRole('button', { name: 'Salvar atividade', exact: true }).click();
  const additionalResponse = await additional;
  expect(additionalResponse.status(), await additionalResponse.text()).toBe(200);
  expect(additionalResponse.request().postDataJSON().startedAt).toBe('2026-11-28T11:00:00.000Z');
  await page.getByRole('button', { name: 'Fechar', exact: true }).click();
  await expect(page.getByText('2 atividades realizadas', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Consultar sessão Corrida calendário', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Consultar sessão Caminhada adicional', exact: true })).toBeVisible();
  await expect(homeCalendar.getByRole('button', { name: /^28\/11\/2026, 2 treinos concluídos/ })).toBeVisible();
  await page.getByRole('button', { name: 'Registrar mais atividades', exact: true }).scrollIntoViewIfNeeded();
  await page.screenshot({ path: `data/activity-add-more-${theme}.png`, animations: 'disabled' });
  await page.getByRole('button', { name: 'Fechar', exact: true }).click();
  await page.getByRole('button', { name: 'Registrar atividade', exact: true }).click();
  await expect(date).toBeVisible();
});

const folder = mkdtempSync(path.join(tmpdir(),'tapago-session-browser-')), url = `file:${folder}/test.db`, db = createDb(url);
let server: Server, now = +new Date('2026-11-29T20:00:00Z');
const base = 'http://127.0.0.1:3207', headers = { 'X-Requested-With': 'TaPago' };
test.beforeAll(async () => { writeFileSync(path.join(folder,'test.db'),''); execFileSync(process.execPath,[path.resolve('node_modules/prisma/build/index.js'),'migrate','deploy'],{ env: { ...process.env,PERSONAL_DATABASE_URL: url },stdio: 'pipe' }); process.env.PERSONAL_APP_ORIGINS = base; server = createTestApp(db,() => now).listen(3207,'127.0.0.1'); });
test.afterAll(async () => { await new Promise<void>(resolve => server.close(() => resolve())); await db.$disconnect(); rmSync(folder,{ recursive: true,force: true }); });
test('pendências somem por rotina concluída e reaparecem somente no dia seguinte',async ({ page }) => {
  await page.clock.install({ time: new Date('2026-11-29T15:00:00Z') });
  let completed: string[] = [], nextDay = false;
  await page.route('**/api/auth/status',route => route.fulfill({ json: { user: { id: 'pending-fixture',name: 'Aluno teste',email: 'pending@example.test',role: 'student' } } }));
  await page.route('**/api/me/workout-calendar?*',route => route.fulfill({ json: { month: '2026-11',days: [],total: 0 } }));
  await page.route('**/api/me/workout-recommendation',route => route.fulfill({ json: { active: null,recommendations: ['Força','Mobilidade'].map((name,i)=>({ planId: name,planTitle: name,workout: { id: name,name: `${name} ${nextDay ? 'B' : 'A'}` },advancedToday: completed.includes(name) })) } }));
  await page.goto(base+'/perfil');
  await expect(page.getByRole('button',{name:'Treino do dia: Força A',exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'Treino do dia: Mobilidade A',exact:true})).toBeVisible();
  completed=['Força'];await page.reload();
  await expect(page.getByRole('button',{name:/Treino do dia: Força/})).toHaveCount(0);
  await expect(page.getByRole('button',{name:'Treino do dia: Mobilidade A',exact:true})).toBeVisible();
  completed.push('Mobilidade');await page.reload();
  await expect(page.getByRole('button',{name:/^(Treino do dia|Próximo treino):/})).toHaveCount(0);
  await expect(page.getByText('Treinos de hoje concluídos',{exact:true})).toBeVisible();
  completed=[];nextDay=true;await page.clock.fastForward(86400000);
  await expect(page.getByRole('button',{name:'Treino do dia: Força B',exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'Treino do dia: Mobilidade B',exact:true})).toBeVisible();
});
for (const theme of ['dark','light']) test(`sessões, sequência, calendário e fotografias privadas: ${theme}`,async ({ page,browser }) => {
  test.setTimeout(180000); const teacher = await browser.newContext(), stranger = await browser.newContext(), errors: string[] = []; page.on('pageerror',e => errors.push(e.message));
  now = +new Date('2026-11-29T20:00:00Z');
  await page.clock.setFixedTime(new Date(now));
  try {
    await provisionBrowserPersonal(db,teacher.request,base,{ headers,data: { name: 'Professor sessões',email: `session-owner-${theme}@example.test`,password: 'teste123',role: 'personal' } });
    const student = await (await teacher.request.post(base+'/api/students',{ headers,data: { name: 'Ronaldo fixture',startDate: '2026-06-01' } })).json();
    await page.request.post(base+'/api/auth/register',{ headers,data: { name: 'Ronaldo',email: `session-student-${theme}@example.test`,password: 'teste123',role: 'student' } });
    await stranger.request.post(base+'/api/auth/register',{ headers,data: { name: 'Outro aluno',email: `session-stranger-${theme}@example.test`,password: 'teste123',role: 'student' } });
    const invite = await (await teacher.request.post(base+`/api/students/${student.id}/invite`,{ headers })).json(); await page.request.post(base+'/api/me/claim',{ headers,data: { code: invite.code } });
    const names = ['Mobilidade de ombros com bastão','Deslizamento de braços na parede','Rotação torácica em decúbito lateral','Extensão torácica','Supino reto com barra','Supino Inclinado com Halteres','Crucifixo Máquina','Elevação lateral','Tríceps francês','Tríceps na polia','Desenvolvimento'];
    const exercises = []; for (const name of names) exercises.push(await (await teacher.request.post(base+'/api/exercises',{ headers,data: { name,muscleGroup: 'Peito',category: names.indexOf(name)<4 ? 'Mobilidade' : 'Musculação' } })).json());
    const plan = await (await teacher.request.post(base+`/api/students/${student.id}/workout-plans`,{ headers,data: { title: 'Hipertrofia ABC — fixture',instructions: 'Orientações da rotina: respeite a prescrição do professor e registre somente as séries realizadas.',startsAt: '2026-06-01',objective: 'Hipertrofia',difficulty: 'Intermediário',status: 'ativo',workouts: ['A','B','C'].map(letter => ({ name: `Treino ${letter} — Peito, Tríceps e Ombros`,instructions: 'Orientações específicas deste treino. Priorize a execução técnica.',exercises: exercises.map((e,i) => ({ exerciseId: e.id,...(i<4 ? { groupId: 'mobility' } : {}),restSeconds: i<4 ? 0 : 90,series: [{ sets: i<4 ? 1 : 3,repetitions: i<4 ? '10' : '8-12',load: i<4 ? null : 10,restSeconds: i<4 ? 0 : 60 }] })) })) } })).json();
    expect(plan.id,JSON.stringify(plan)).toBeTruthy(); const workout = plan.workouts[0], executionUrl = `${base}/treinos?rotina=${plan.id}&treino=${workout.id}`;
    await page.addInitScript(value => localStorage.setItem('tapago.theme',value),theme); await page.setViewportSize({ width: 390,height: 844 }); await page.goto(base+'/perfil');
    const fixture = await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 128; c.height = 128; const x = c.getContext('2d')!; x.fillStyle = '#242424';x.fillRect(0,0,128,128);x.fillStyle = '#ff1744';x.fillRect(10,10,108,108);x.fillStyle = 'white';x.font = 'bold 18px sans-serif';x.fillText('FICTÍCIO',20,60);x.font='12px sans-serif';x.fillText('FOTO TESTE',24,85);return c.toDataURL('image/jpeg',0.7); });
    const file = path.join(folder,`fixture-${theme}.jpg`); writeFileSync(file,Buffer.from(fixture.slice(23),'base64'));
    for (let day=1;day<=7;day++) {
      const response = await page.request.post(base+'/api/me/training-sessions',{ headers,data: { requestId: `fixture-${theme}-${day}`,name: `Atividade fictícia ${day}`,modality: day===6 ? 'Alongamento' : 'Corrida',startedAt: `2026-11-${String(day).padStart(2,'0')}T08:00:00-03:00`,durationSeconds: 1800 } }); expect(response.status(),await response.text()).toBe(200); const s = await response.json();
      const count = [0,0,1,2,3,5,1,0][day];
      for (let photo=0;photo<count;photo++) expect((await page.request.post(base+`/api/me/training-sessions/${s.id}/photos`,{ headers,data: { requestId: `fixture-photo-${photo}`,image: fixture,thumbnail: fixture } })).status()).toBe(200);
      if (day>=6) for (let n=0;n<day-5;n++) await page.request.post(base+'/api/me/training-sessions',{ headers,data: { requestId: `fixture-${theme}-${day}-extra-${n}`,name: n ? 'Mobilidade fictícia' : 'Aeróbico fictício',modality: n ? 'Mobilidade' : 'Aeróbico',startedAt: `2026-11-0${day}T18:00:00-03:00`,durationSeconds: 900 } });
    }
    const shot = async (state: string) => { await page.evaluate(() => { document.querySelectorAll('*').forEach(e => { if(e instanceof HTMLElement && e.scrollTop)e.scrollTop=0; }); window.scrollTo(0,0); }); if(state==='day-multiple'||state==='selected-day')await page.getByRole('button',{name:'Consultar sessão Mobilidade fictícia',exact:true}).scrollIntoViewIfNeeded(); if(state==='day-strength')await page.getByRole('button',{name:'Consultar sessão '+workout.name,exact:true}).scrollIntoViewIfNeeded(); if(state.startsWith('finalization'))await expect(page.getByRole('button',{name:'Finalizar treino',exact:true})).toBeInViewport(); await page.screenshot({ path: `data/student-session-${state}-${theme}.png`,animations: 'disabled' }); };
    await page.goto(base+'/perfil'); await expect(page.getByRole('button',{ name: /^Treino do dia:/ })).toBeVisible(); await shot('home'); await shot('calendar-no-photo'); await shot('calendar-one-photo'); await shot('calendar-two-photos'); await shot('calendar-three-photos');
    for (const width of [320,360,390,430,768,1440]) { await page.setViewportSize({ width,height: 844 }); expect(await page.evaluate(() => document.documentElement.scrollWidth<=innerWidth)).toBe(true); }
    await page.setViewportSize({ width: 390,height: 844 });
    await page.getByRole('button',{ name: /^07\/11\/2026,/ }).click(); await expect(page.getByText('3 atividades realizadas')).toBeVisible(); await shot('day-multiple'); await shot('selected-day');
    await page.getByRole('button',{ name: 'Consultar sessão Atividade fictícia 7',exact: true }).click(); await expect(page.getByText('Histórico da sessão',{ exact: true })).toBeVisible(); await page.getByRole('button',{ name: 'Fechar histórico',exact: true }).click();
    await page.goto(`${base}/treinos?rotina=${plan.id}`); const guidance = page.getByRole('button',{ name: 'Orientações gerais',exact: true }); await expect(guidance).toHaveAttribute('aria-expanded','false'); await shot('routine-collapsed'); await guidance.click(); await shot('routine-expanded');
    await page.goto(executionUrl); const counter = (name: string,n: number) => page.getByRole('button',{ name: `Registrar série de ${name}: ${n} restantes`,exact: true });
    await expect(counter(names[0],1)).toBeDisabled(); await shot('before-start');
    await page.getByRole('button',{ name: 'Iniciar treino',exact: true }).dblclick(); await expect(counter(names[0],1)).toBeEnabled(); await shot('in-progress');
    for (let i=0;i<4;i++) { await counter(names[i],1).click(); await expect(page.getByText(`${i+1} de 25 séries realizadas`,{ exact: true })).toBeVisible(); }
    await page.getByRole('button',{ name: 'Expandir '+names[4],exact: true }).click(); await page.getByLabel('Carga 1 (kg)',{ exact: true }).filter({ visible: true }).fill('12,5'); await page.getByLabel('Carga 1 (kg)',{ exact: true }).filter({ visible: true }).blur(); await expect(page.getByText('Carga salva.',{ exact: true })).toBeVisible(); await page.getByLabel('Repetições realizadas 1 (opcional)',{ exact: true }).filter({ visible: true }).fill('10');
    await counter(names[4],3).click(); await expect(page.getByRole('timer')).toBeVisible(); await shot('rest');
    await page.getByRole('button',{ name: 'Pausar treino',exact: true }).click(); await expect(page.getByRole('button',{ name: 'Continuar treino',exact: true })).toBeVisible(); const timerText = await page.getByRole('timer').getAttribute('aria-label');
    now += 120000; await page.reload(); await expect(page.getByRole('timer')).toHaveAttribute('aria-label',timerText!); await page.getByRole('button',{ name: 'Continuar treino',exact: true }).click(); await page.getByRole('button',{ name: 'Pular',exact: true }).click();
    const session = (await (await page.request.get(base+`/api/me/workouts/${workout.id}/execution`)).json()).session;
    for (let i=4;i<names.length;i++) for(let n=i===4?2:3;n>0;n--) { await page.waitForTimeout(470); await counter(names[i],n).click(); if(i!==names.length-1||n!==1) { await expect(page.getByRole('timer')).toBeVisible(); await page.getByRole('button',{ name: 'Pular',exact: true }).click(); } }
    await expect(page.getByText('Todas as séries realizadas',{ exact: true })).toBeVisible(); expect(await db.workoutCompletion.count({ where: { workoutId: workout.id } })).toBe(0);
    if(theme==='dark'){await page.getByRole('button',{name:'Rever séries realizadas',exact:true}).click();await page.getByRole('button',{name:'Expandir '+names.at(-1),exact:true}).click();await page.getByRole('button',{name:'Desfazer última série de '+names.at(-1),exact:true}).click();await expect(page.getByText('24 de 25 séries realizadas',{exact:true})).toBeVisible();await counter(names.at(-1)!,1).click();await expect(page.getByText('Todas as séries realizadas',{exact:true})).toBeVisible();}
    await shot('finalization');
    await page.getByRole('button',{ name: 'Adicionar feedback (opcional)' }).click(); await page.getByLabel('Feedback ao professor (opcional)').fill('Feedback desta sessão de testes'); await page.getByRole('button',{ name: 'Recolher feedback' }).click(); const chooser = page.waitForEvent('filechooser'); await page.getByRole('button',{ name: 'Adicionar foto do treino' }).click(); await (await chooser).setFiles(file); await expect(page.getByRole('img',{ name: 'Fotografia selecionada 1' })).toBeVisible(); await shot('finalization-photo');
    if (theme === 'dark') await page.route('**/api/me/training-sessions/*/photos',route => route.fulfill({ status:503,json:{error:'Falha simulada no envio da fotografia'} }),{times:1});
    await page.getByRole('button',{ name: 'Finalizar treino',exact: true }).click();
    if (theme === 'dark') { await expect(page.getByText('Treino concluído!',{ exact: true })).toBeVisible(); await expect(page).toHaveURL(executionUrl);await expect(page.getByText('Falha simulada no envio da fotografia')).toBeVisible(); await page.evaluate(()=>window.dispatchEvent(new Event('focus'))); await page.getByRole('button',{name:'Tentar enviar fotos novamente',exact:true}).click(); }
    await expect(page).toHaveURL(base+'/');
    const photos = await db.trainingSessionPhoto.findMany({ where: { sessionId: session.id } }); expect(photos).toHaveLength(1); expect((await stranger.request.get(base+`/api/me/session-photos/${photos[0].id}`)).status()).toBe(404); expect((await stranger.request.get(base+`/api/me/training-sessions/${session.id}`)).status()).toBe(404);
    const completion = await db.workoutCompletion.findFirstOrThrow({ where: { sessionId: session.id } }); expect((completion.sessionSnapshot as any).exercises[4].sets[0].repetitions).toBe(10); expect((completion.loads as any[])[0].load).toBe(12.5);
    await page.getByRole('tab',{name:'Perfil',exact:true}).click();await expect(page.getByRole('button',{ name: /^(Próximo treino|Treino do dia):/ })).toHaveCount(0);await expect(page.getByText('Treinos de hoje concluídos',{exact:true})).toBeVisible(); await shot('home-updated');
    await page.getByRole('button',{ name: /^29\/11\/2026,/ }).click(); await expect(page.getByRole('button',{ name: 'Consultar sessão '+workout.name,exact: true })).toBeVisible(); await shot('day-strength');
    await page.getByRole('button',{ name: 'Consultar sessão '+workout.name,exact: true }).click(); await expect(page.getByText('Feedback desta sessão de testes',{ exact: true })).toBeVisible(); await page.getByRole('button',{ name: 'Excluir fotografia 1' }).click(); await expect(page.getByRole('img',{ name: 'Fotografia privada 1' })).toHaveCount(0); await page.getByRole('button',{ name: 'Fechar histórico',exact: true }).click();
    await page.goto(executionUrl); await expect(page.getByRole('button',{ name: 'Iniciar treino',exact: true })).toBeVisible(); await expect(page.getByText('0 de 25 séries realizadas')).toBeVisible(); await shot('restart');
    expect(await db.workoutCompletion.count({ where: { workoutId: workout.id } })).toBe(1); expect(errors).toEqual([]);
    await page.getByRole('button',{ name: 'Iniciar treino',exact: true }).click(); await page.getByRole('button',{ name: 'Encerrar treino',exact: true }).click(); await expect(page.getByText('Encerrar treino?',{ exact: true })).toBeVisible(); await page.getByRole('button',{ name: 'Salvar progresso e retomar depois' }).click(); await expect(page.getByRole('button',{ name: 'Continuar treino',exact: true })).toBeVisible(); await page.getByRole('button',{ name: 'Encerrar treino',exact: true }).click(); await page.getByRole('button',{ name: 'Encerrar sessão antecipadamente' }).click(); await expect(page.getByRole('button',{ name: 'Iniciar treino',exact: true })).toBeVisible();
  } finally { await teacher.close(); await stranger.close(); }
});
