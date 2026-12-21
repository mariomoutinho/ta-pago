import { test, expect } from '@playwright/test';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import type { Server } from 'node:http';
import { createDb } from '../../../server/db';
import { createTestApp, provisionBrowserPersonal } from '../fixtures';
import { brazilToday } from '../../../shared/notifications';
const folder = mkdtempSync(path.join(tmpdir(), 'tapago-rest-browser-')), url = `file:${folder}/test.db`, db = createDb(url);
let server: Server, now = Date.now();
const base = 'http://127.0.0.1:3195', headers = { 'X-Requested-With': 'TaPago' };
test.beforeAll(async () => {
  writeFileSync(path.join(folder, 'test.db'), '');
  execFileSync(process.execPath, [path.resolve('node_modules/prisma/build/index.js'), 'migrate', 'deploy'], { env: { ...process.env, PERSONAL_DATABASE_URL: url }, stdio: 'pipe' });
  process.env.PERSONAL_APP_ORIGINS = base; server = createTestApp(db, () => now).listen(3195, '127.0.0.1');
});
test.afterAll(async () => { await new Promise<void>(resolve => server.close(() => resolve())); await db.$disconnect(); rmSync(folder, { recursive: true, force: true }); });

for (const timer of [false, true]) test(`sessão mantém início, séries e controles ${timer ? 'com' : 'sem'} cronômetro`, async ({ page, browser }) => {
  const teacher = await browser.newContext();
  try {
    const suffix = timer ? 'timer' : 'manual';
    await provisionBrowserPersonal(db, teacher.request, base, { headers, data: { name: 'Professor sessão', email: `session-${suffix}-teacher@example.test`, password: 'teste123', role: 'personal' } });
    const student = await (await teacher.request.post(base + '/api/students', { headers, data: { name: 'Aluno sessão', startDate: brazilToday() } })).json();
    await page.request.post(base + '/api/auth/register', { headers, data: { name: 'Aluno sessão', email: `session-${suffix}-student@example.test`, password: 'teste123', role: 'student' } });
    const invite = await (await teacher.request.post(base + `/api/students/${student.id}/invite`, { headers })).json();
    await page.request.post(base + '/api/me/claim', { headers, data: { code: invite.code } });
    const exercise = await (await teacher.request.post(base + '/api/exercises', { headers, data: { name: 'Exercício sessão', category: 'Musculação' } })).json();
    const response = await teacher.request.post(base + `/api/students/${student.id}/workout-plans`, { headers, data: { title: 'Rotina sessão', startsAt: brazilToday(), objective: 'Hipertrofia', difficulty: 'Iniciante', status: 'ativo', workouts: [{ name: 'Treino sessão', exercises: [{ exerciseId: exercise.id, restSeconds: 60, series: [{ sets: 2, repetitions: '10', restSeconds: 60 }] }] }] } });
    expect(response.status(), await response.text()).toBe(201);
    const plan = await response.json(), workout = plan.workouts[0];
    let reads = 0;
    page.on('request', request => { if (request.method() === 'GET' && request.url().includes(`/me/workouts/${workout.id}/execution`)) reads++; });
    await page.goto(`${base}/treinos?rotina=${plan.id}&treino=${workout.id}`);
    await page.getByRole('button', { name: 'Iniciar treino', exact: true }).click();
    await page.getByRole('button', { name: timer ? 'Usar cronômetro' : 'Marcar séries sem cronômetro', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Pausar treino', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Encerrar treino', exact: true })).toBeVisible();
    const counter = page.getByRole('button', { name: 'Registrar série de Exercício sessão: 2 restantes', exact: true });
    await counter.click();
    if (timer) { await expect(page.getByRole('timer')).toBeVisible(); await counter.click(); }
    await expect(page.getByText('1 de 2 séries realizadas', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Pausar treino', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Continuar treino', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Continuar treino', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Pausar treino', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Encerrar treino', exact: true }).click();
    await page.getByRole('button', { name: 'Encerrar sessão antecipadamente', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Iniciar treino', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Iniciar treino', exact: true }).click();
    await page.getByRole('button', { name: timer ? 'Usar cronômetro' : 'Marcar séries sem cronômetro', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Pausar treino', exact: true })).toBeVisible();
    await expect(page.getByText('0 de 2 séries realizadas', { exact: true })).toBeVisible();
    await counter.click();
    if (timer) { await expect(page.getByRole('timer')).toBeVisible(); await counter.click(); }
    await expect(page.getByText('1 de 2 séries realizadas', { exact: true })).toBeVisible();
    expect(reads).toBeLessThan(15);
  } finally { await teacher.close(); }
});

for (const theme of ['dark', 'light']) test(`segundo toque confirma a série com descanso ativo ou pausado: ${theme}`, async ({ page, browser }) => {
  const teacher = await browser.newContext();
  try {
    await provisionBrowserPersonal(db, teacher.request, base, { headers, data: { name: 'Professor contador', email: `counter-${theme}-teacher@example.test`, password: 'teste123', role: 'personal' } });
    const student = await (await teacher.request.post(base + '/api/students', { headers, data: { name: 'Aluno contador', startDate: brazilToday() } })).json();
    await page.request.post(base + '/api/auth/register', { headers, data: { name: 'Aluno contador', email: `counter-${theme}-student@example.test`, password: 'teste123', role: 'student' } });
    const invite = await (await teacher.request.post(base + `/api/students/${student.id}/invite`, { headers })).json();
    await page.request.post(base + '/api/me/claim', { headers, data: { code: invite.code } });
    const exercises = [];
    for (const name of ['Supino contador', 'Remada contador']) exercises.push(await (await teacher.request.post(base + '/api/exercises', { headers, data: { name, muscleGroup: 'Peito', category: 'Musculação' } })).json());
    const response = await teacher.request.post(base + `/api/students/${student.id}/workout-plans`, { headers, data: { title: 'Contador', startsAt: brazilToday(), objective: 'Hipertrofia', difficulty: 'Intermediário', status: 'ativo', workouts: [{ name: 'Treino contador', exercises: exercises.map(ex => ({ exerciseId: ex.id, restSeconds: 90, series: [{ sets: 2, repetitions: '10', restSeconds: 60 }] })) }] } });
    expect(response.status(), await response.text()).toBe(201);
    const plan = await response.json(), workout = plan.workouts[0];
    await page.addInitScript(value => localStorage.setItem('tapago.theme', value), theme);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${base}/treinos?rotina=${plan.id}&treino=${workout.id}`);
    await page.getByRole('button', { name: 'Iniciar treino', exact: true }).click();
    await page.getByRole('button', { name: 'Usar cronômetro', exact: true }).click();
    const counter = (n: number) => page.getByRole('button', { name: `Registrar série de Supino contador: ${n} restantes`, exact: true });
    const other = page.getByRole('button', { name: 'Registrar série de Remada contador: 2 restantes', exact: true });
    for (const paused of [false, true]) {
      const remaining = paused ? 1 : 2;
      await counter(remaining).click();
      await expect(page.getByRole('timer')).toBeVisible();
      await expect(counter(remaining)).toBeEnabled();
      await expect(other).toBeDisabled();
      await expect(page.getByRole('button', { name: 'Pular', exact: true })).toHaveCount(0);
      if (paused) await page.getByRole('button', { name: 'Pausar', exact: true }).click();
      await counter(remaining).click();
      await expect(page.getByRole('timer')).toHaveCount(0);
      await expect(page.getByText(`${paused ? 2 : 1} de 4 séries realizadas`, { exact: true })).toBeVisible();
      const saved = await (await page.request.get(base + `/api/me/workouts/${workout.id}/execution`)).json();
      expect(saved.progress[workout.exercises[0].id].completedSets).toEqual([paused ? 2 : 1]);
      expect(saved.active).toBeNull();
    }
    await expect(other).toBeEnabled();
  } finally { await teacher.close(); }
});

for (const theme of ['dark', 'light']) test(`execução e controles de descanso: ${theme}`, async ({ page, browser }) => {
  test.setTimeout(180000);
  const teacher = await browser.newContext(), errors: string[] = []; page.on('pageerror', error => errors.push(error.message));
  try {
    await provisionBrowserPersonal(db, teacher.request, base, { headers, data: { name: 'Professor execução', email: `rest-${theme}-teacher@example.test`, password: 'teste123', role: 'personal' } });
    const student = await (await teacher.request.post(base + '/api/students', { headers, data: { name: 'Aluno execução', startDate: brazilToday() } })).json();
    await page.request.post(base + '/api/auth/register', { headers, data: { name: 'Aluno execução', email: `rest-${theme}-student@example.test`, password: 'teste123', role: 'student' } });
    const invite = await (await teacher.request.post(base + `/api/students/${student.id}/invite`, { headers })).json();
    await page.request.post(base + '/api/me/claim', { headers, data: { code: invite.code } });
    const names = ['Supino Reto com Halteres', 'Supino Inclinado com Halteres', 'Crucifixo Máquina', 'Elevação Frontal', 'Elevação Lateral'];
    const exercises = [];
    for (const name of [...names, 'Mobilidade de ombros', 'Rotação torácica', 'Mobilidade escapular', 'Extensão torácica']) exercises.push(await (await teacher.request.post(base + '/api/exercises', { headers, data: { name, muscleGroup: 'Peito', category: name.includes('Mobilidade') || name.includes('torácica') || name.includes('escapular') ? 'Mobilidade' : 'Musculação' } })).json());
    const instructions = 'Priorize a execução técnica, mantenha o intervalo prescrito e registre as cargas utilizadas. Estas orientações foram cadastradas pelo professor no treino de teste.';
    const response = await teacher.request.post(base + `/api/students/${student.id}/workout-plans`, { headers, data: { title: 'Rotina controles', startsAt: brazilToday(), objective: 'Hipertrofia', difficulty: 'Intermediário', status: 'ativo', workouts: [{ name: 'Peito Tríceps e Ombro', instructions, exercises: exercises.slice(0, 5).map(ex => ({ exerciseId: ex.id, restSeconds: 90, series: [{ sets: 3, repetitions: '8-12', load: 10, restSeconds: 60 }] })) }, { name: 'Mobilidade combinada', exercises: exercises.slice(5).map(ex => ({ exerciseId: ex.id, groupId: 'mobility', restSeconds: 0, series: [{ type: 'repetitions-time', sets: 1, repetitions: '10', restSeconds: 0 }] })) }] } });
    expect(response.status(), await response.text()).toBe(201);
    const plan = await response.json(), workout = plan.workouts[0], item = workout.exercises[0];
    const executionUrl = `${base}/treinos?rotina=${plan.id}&treino=${workout.id}`;
    await page.addInitScript(value => localStorage.setItem('tapago.theme', value), theme);
    await page.setViewportSize({ width: 390, height: 844 }); await page.clock.install({ time: new Date(now) }); await page.goto(executionUrl);
    const counter = (n: number) => page.getByRole('button', { name: `Registrar série de ${names[0]}: ${n} restantes`, exact: true });
    const progress = (n: number) => page.getByText(`${n} de 15 séries realizadas`, { exact: true });
    const shot = async (state: string) => {
      await page.evaluate(() => { document.querySelectorAll('*').forEach(element => { if (element instanceof HTMLElement && element.scrollTop) element.scrollTop = 0; }); window.scrollTo(0, 0); });
      await page.mouse.move(0, 0); await expect(page.getByRole('tab', { name: 'Início', exact: true })).toBeInViewport();
      await page.screenshot({ path: `data/student-rest-${state}-${theme}.png`, animations: 'disabled' });
    };
    const advance = async (ms: number) => { now += ms; await page.clock.fastForward(ms); };
    const start = async (n: number) => { await advance(500); await counter(n).click(); await expect(page.getByRole('timer')).toBeVisible(); };
    const finish = async () => { await page.getByTestId('pending-set-counter').filter({ visible: true }).first().click(); await expect(page.getByRole('timer')).toHaveCount(0); };
    await page.getByRole('button', { name: 'Iniciar treino', exact: true }).click();await page.getByRole('button',{name:'Usar cronômetro',exact:true}).click(); await expect(counter(3)).toBeEnabled(); await expect(page.getByRole('heading', { name: 'Peito Tríceps e Ombro', exact: true })).toHaveCount(1);
    await expect(page.getByText('Meus treinos', { exact: true })).toHaveCount(0); await expect(page.getByRole('button', { name: 'Voltar aos treinos', exact: true })).toHaveCount(0);
    const guidance = page.getByRole('button', { name: 'Orientações gerais', exact: true }); await expect(guidance).toHaveAttribute('aria-expanded', 'false');
    await expect(page.getByText(instructions, { exact: true })).not.toBeVisible(); await shot('initial');
    await guidance.click(); await expect(page.getByText(instructions, { exact: true })).toBeVisible(); await expect(page.getByText('Toque para visualizar', { exact: true })).toHaveCount(0); await shot('guidance'); await guidance.click();
    await page.getByRole('button', { name: 'Expandir ' + names[0], exact: true }).click();
    await expect(page.getByLabel('Carga 1 (kg)', { exact: true }).filter({ visible: true })).toBeVisible(); await expect(page.getByRole('timer')).toHaveCount(0); await expect(progress(0)).toBeVisible();
    const load = page.getByLabel('Carga 1 (kg)', { exact: true }).filter({ visible: true }); await load.fill('12,5'); await load.blur(); await expect(page.getByText('Carga salva.', { exact: true }).filter({ visible: true })).toBeVisible();
    await page.getByRole('button', { name: 'Recolher ' + names[0], exact: true }).click();
    // Uma leitura iniciada antes da marcação não pode apagar o descanso novo ao chegar atrasada.
    let releaseRefresh!: () => void, refreshCaptured!: () => void, refreshDelivered!: () => void;
    const refreshGate = new Promise<void>(resolve => { releaseRefresh = resolve; }), captured = new Promise<void>(resolve => { refreshCaptured = resolve; }), delivered = new Promise<void>(resolve => { refreshDelivered = resolve; });
    const executionEndpoint = base + `/api/me/workouts/${workout.id}/execution`;
    await page.route(executionEndpoint, async route => { const response = await route.fetch(); refreshCaptured(); await refreshGate; await route.fulfill({ response }); refreshDelivered(); }, { times: 1 });
    await page.evaluate(() => window.dispatchEvent(new Event('focus'))); await captured;
    await start(3); releaseRefresh(); await delivered;
    await expect(progress(0)).toBeVisible(); await expect(counter(3)).toBeEnabled(); await expect(page.getByRole('button', { name: 'Pular', exact: true })).toHaveCount(0); await shot('active');
    for (const width of [320, 360, 390, 430, 768, 1440]) { await page.setViewportSize({ width, height: 844 }); expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true); const controls = page.getByTestId('student-rest-controls'); await expect(controls.getByRole('button')).toHaveCount(2); }
    await page.setViewportSize({ width: 390, height: 844 });
    await advance(17000); await page.getByRole('button', { name: 'Pausar', exact: true }).click(); await expect(page.getByRole('button', {name:'Retomar',exact:true})).toBeVisible(); await expect(page.getByRole('timer')).toHaveAttribute('aria-label', 'Descanso: 00:43'); await shot('paused');
    await advance(120000); await expect(page.getByRole('timer')).toHaveAttribute('aria-label', 'Descanso: 00:43'); await expect(progress(0)).toBeVisible();
    await page.reload(); await expect(page.getByRole('button', { name: 'Retomar', exact: true })).toBeVisible(); await expect(page.getByRole('timer')).toHaveAttribute('aria-label', 'Descanso: 00:43');
    await page.getByRole('button', { name: theme === 'dark' ? 'Ativar tema claro' : 'Ativar tema escuro', exact: true }).click(); await expect(page.getByRole('timer')).toHaveAttribute('aria-label', 'Descanso: 00:43');
    await page.getByRole('button', { name: theme === 'dark' ? 'Ativar tema escuro' : 'Ativar tema claro', exact: true }).click();
    await page.getByRole('button', { name: 'Voltar à rotina', exact: true }).click(); await page.goto(executionUrl); await expect(page.getByRole('button', { name: 'Retomar', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Retomar', exact: true }).click(); await expect(page.getByRole('button', { name: 'Pausar', exact: true })).toBeVisible(); await shot('resumed');
    await advance(44000); await expect(counter(2)).toBeEnabled(); await expect(progress(1)).toBeVisible(); await expect(page.getByRole('timer')).toHaveCount(0);
    await start(2); await page.getByRole('button', { name: 'Pausar', exact: true }).click(); await finish(); await expect(counter(1)).toBeEnabled(); await expect(progress(2)).toBeVisible(); await shot('skipped');
    await page.getByRole('button', { name: 'Expandir ' + names[0], exact: true }).click(); await page.getByRole('button', { name: 'Desfazer última série de ' + names[0], exact: true }).click(); await expect(counter(2)).toBeEnabled(); await expect(progress(1)).toBeVisible(); await page.getByRole('button', { name: 'Recolher ' + names[0], exact: true }).click();
    await start(2); await page.getByRole('button', { name: 'Desfazer', exact: true }).click(); await expect(counter(2)).toBeEnabled(); await expect(progress(1)).toBeVisible(); await expect(page.getByText('Marcação desfeita.', { exact: true })).toBeVisible(); await shot('undone');
    await advance(65000); await expect(progress(1)).toBeVisible();
    // A resposta da marcação se perde depois do commit; a reabertura reenvia o MESMO operationId.
    await page.route(base + `/api/me/workout-exercises/${item.id}/execution`, async route => { await route.fetch(); await route.abort('failed'); }, {times:1});
    await advance(500); await counter(2).click();
    await expect(page.getByText(/Não foi possível acessar o servidor/)).toBeVisible();
    const operation = await page.evaluate(() => Object.keys(localStorage).filter(key=>key.startsWith('tapago.execution.')).map(key=>JSON.parse(localStorage.getItem(key)!)).find(value=>value.queued)?.queued.payload.operationId);
    expect(operation).toBeTruthy(); await page.reload(); await expect(page.getByRole('timer')).toBeVisible();
    expect((await (await page.request.get(executionEndpoint)).json()).progress[item.id].lastOperation).toBe(operation);
    await page.getByRole('button',{name:'Desfazer',exact:true}).click(); await expect(progress(1)).toBeVisible();
    for (const suspended of [30000,120000,300000,900000]) {
      await start(2); await page.clock.pauseAt(new Date(await page.evaluate(()=>Date.now()) + 1000)); now += suspended;
      await page.clock.setSystemTime(new Date(now));
      await page.evaluate(()=>window.dispatchEvent(new Event('tapago-resume')));
      await page.clock.runFor(1000);
      if (suspended < 60000) { await expect(page.getByRole('timer')).toBeVisible(); await page.getByRole('button',{name:'Desfazer',exact:true}).click(); }
      else {
        await expect(progress(2)).toBeVisible();
        await page.getByRole('button',{name:'Expandir '+names[0],exact:true}).click();
        await page.getByRole('button',{name:'Desfazer última série de '+names[0],exact:true}).click();
        await page.getByRole('button',{name:'Recolher '+names[0],exact:true}).click();
      }
      await expect(progress(1)).toBeVisible();
    }
    await start(2); await page.clock.setSystemTime(new Date(now+3600000)); await page.clock.runFor(1000);
    await expect(page.getByRole('timer')).toBeVisible(); await expect(progress(1)).toBeVisible();
    await page.clock.setSystemTime(new Date(now)); await page.getByRole('button',{name:'Desfazer',exact:true}).click();
    await start(2); await page.getByRole('button', { name: 'Pausar', exact: true }).click(); await page.getByRole('button', { name: 'Desfazer', exact: true }).click(); await expect(counter(2)).toBeEnabled();
    await start(2); await finish(); await expect(counter(1)).toBeEnabled();
    await start(1); await expect(page.getByText('Descanso entre exercícios', { exact: true })).toBeVisible(); await expect(page.getByRole('timer')).toHaveAttribute('aria-label', 'Descanso: 01:30'); await expect(progress(2)).toBeVisible(); await shot('transition');
    await page.getByRole('button', { name: 'Desfazer', exact: true }).click(); await expect(counter(1)).toBeEnabled(); await start(1); await finish();
    await expect(page.getByRole('button', { name: names[0] + ': concluído', exact: true })).toBeVisible(); await expect(progress(3)).toBeVisible(); await shot('completed');
    await page.getByRole('button', { name: 'Expandir ' + names[0], exact: true }).click(); await page.getByRole('button', { name: 'Desfazer última série de ' + names[0], exact: true }).click(); await expect(counter(1)).toBeEnabled(); await page.getByRole('button', { name: 'Recolher ' + names[0], exact: true }).click(); await start(1); await finish();
    // Outro treino não pode substituir o descanso ativo.
    await page.getByRole('button', { name: `Registrar série de ${names[1]}: 3 restantes`, exact: true }).click(); await expect(page.getByRole('timer')).toBeVisible();
    await page.goto(`${base}/treinos?rotina=${plan.id}&treino=${plan.workouts[1].id}`); await expect(page.getByRole('button', { name: 'Continuar treino em andamento', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: /^Registrar série de / }).first()).toBeDisabled(); await page.getByRole('button', { name: 'Continuar treino em andamento', exact: true }).click(); await finish();
    // Finaliza todas as séries pelo fluxo real para conferir snapshots e calendário.
    for (let i = 1; i < names.length; i++) for (let count = i === 1 ? 2 : 3; count > 0; count--) {
      await advance(500); await page.getByRole('button', { name: `Registrar série de ${names[i]}: ${count} restantes`, exact: true }).click();
      if (i !== names.length - 1 || count !== 1) { await expect(page.getByRole('timer')).toBeVisible(); await finish(); }
    }
    await expect(page.getByText('Todas as séries realizadas', { exact: true })).toBeVisible();
    if (theme === 'light') {
      const chooser = page.waitForEvent('filechooser');
      await page.getByRole('button', { name: 'Adicionar foto do treino', exact: true }).click();
      await (await chooser).setFiles('assets/demo-social/lucas.jpg');
      await expect(page.getByRole('img', { name: 'Fotografia selecionada 1', exact: true })).toBeVisible();
      await page.getByRole('radio', { name: 'Destino do registro: Publicar no feed', exact: true }).click();
      await page.getByRole('textbox', { name: 'Legenda da publicação (opcional)', exact: true }).fill('Treino completo com fotografia no feed.');
    }
    const publication = theme === 'light' ? page.waitForResponse(response=>response.url()===base+'/api/social/posts'&&response.request().method()==='POST') : null;
    await page.getByRole('button', { name: 'Finalizar treino', exact: true }).click();
    if (publication) { const result = await publication; expect(result.ok(),await result.text()).toBe(true); await expect(page).toHaveURL(base+'/'); }
    else await expect(page.getByText('Treino concluído!', { exact: true })).toBeVisible();
    const completion = await db.workoutCompletion.findFirstOrThrow({ where: { workoutId: workout.id } });
    expect((completion.loads as any[]).find(row => row.prescriptionId === item.id).load).toBe(12.5);
    expect((completion.sessionSnapshot as any).exercises[0].sets).toHaveLength(3);
    expect(await db.workoutCompletion.count({ where: { workoutId: workout.id } })).toBe(1);
    const completedSession = await db.trainingSession.findFirstOrThrow({ where: {workoutId:workout.id} });
    if (theme === 'light') {
      const post = await db.socialPost.findFirstOrThrow({where:{sessionId:completedSession.id}});
      expect(post.published).toBe(true); expect(post.visibility).toBe('FRIENDS');
      expect(await db.trainingSessionPhoto.count({where:{sessionId:completedSession.id}})).toBe(1);
      const payload = {requestId:`session-completion:${completedSession.id}`,sessionId:completedSession.id,caption:'Treino completo com fotografia no feed.',modality:'Musculação',visibility:'FRIENDS',shareToFeed:true,saveToCalendar:true,media:[]};
      const retry = await page.request.post(base+'/api/social/posts',{headers,data:payload}); expect(retry.ok()).toBe(true);
      expect(await db.socialPost.count({where:{sessionId:completedSession.id}})).toBe(1);
      await page.goto(base+'/'); await expect(page.getByText(payload.caption,{exact:true})).toBeVisible(); await page.reload(); await expect(page.getByText(payload.caption,{exact:true})).toBeVisible();
      const calendar = await (await page.request.get(base+'/api/me/workout-calendar/day?date='+completedSession.localDate)).json();
      expect(calendar.find((value:{id:string})=>value.id===completedSession.id).photos).toHaveLength(1);
    } else expect(await db.socialPost.count({where:{sessionId:completedSession.id}})).toBe(0);
    await page.goto(`${base}/treinos?rotina=${plan.id}&treino=${plan.workouts[1].id}`); await expect(page.getByRole('button', { name: 'Orientações gerais', exact: true })).toHaveCount(0);
    const group = page.getByRole('button', { name: /^Expandir Mobilidade de ombros/ }); await group.click(); await expect(page.getByLabel('Carga 1 (kg)', { exact: true }).filter({ visible: true })).toHaveCount(0); await shot('mobility'); await page.getByRole('button', { name: 'Iniciar treino', exact: true }).click();await page.getByRole('button',{name:'Usar cronômetro',exact:true}).click();
    for (const exercise of exercises.slice(5)) { await advance(500); await page.getByRole('button', { name: `Registrar série de ${exercise.name}: 1 restantes`, exact: true }).click(); await expect(page.getByRole('timer')).toHaveCount(0); }
    await expect(page.getByText('Todas as séries realizadas', { exact: true })).toBeVisible(); await page.getByRole('button', { name: 'Finalizar treino', exact: true }).click(); await expect(page.getByText('Treino concluído!', { exact: true })).toBeVisible();
    await page.goto(base+'/perfil'); await expect(page.getByTestId('student-month-total')).toHaveText('2'); expect(errors).toEqual([]);
  } finally { await teacher.close(); }
});
