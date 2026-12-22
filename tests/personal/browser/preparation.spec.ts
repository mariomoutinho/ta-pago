import { test, expect, type Page } from '@playwright/test';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import type { Server } from 'node:http';
import { createDb } from '../../../server/db';
import { createTestApp, provisionBrowserPersonal } from '../fixtures';
import { copyPreparedWorkout } from '../../../shared/workouts';

const folder = mkdtempSync(path.join(tmpdir(), 'tapago-preparation-')), url = `file:${folder}/test.db`, db = createDb(url), base = 'http://127.0.0.1:3228', headers = { 'X-Requested-With': 'TaPago' };
let server: Server, sequence = 0;
test.beforeAll(async () => { writeFileSync(path.join(folder, 'test.db'), ''); execFileSync(process.execPath, [path.resolve('node_modules/prisma/build/index.js'), 'migrate', 'deploy'], { env: { ...process.env, PERSONAL_DATABASE_URL: url }, stdio: 'pipe' }); process.env.PERSONAL_APP_ORIGINS = base; server = createTestApp(db).listen(3228, '127.0.0.1'); });
test.afterAll(async () => { await new Promise<void>(resolve => server.close(() => resolve())); await db.$disconnect(); rmSync(folder, { recursive: true, force: true }); });
async function later(page: Page) { const button = page.getByRole('button', { name: 'Agora não', exact: true }); await button.waitFor({ state: 'visible', timeout: 2000 }).catch(() => {}); if (await button.isVisible()) await button.click(); }

for (const theme of ['light', 'dark']) test(`mover combinação e exercício individual cria seções visíveis e persiste em ${theme}`, async ({ page, browser }) => {
  test.setTimeout(120000); page.setDefaultTimeout(15000);
  const suffix = ++sequence;
  await provisionBrowserPersonal(db, page.request, base, { headers, data: { name: 'Professor etapas', email: `stage-move-${suffix}@example.test`, password: 'teste123', role: 'personal' } });
  const exercises = [];
  for (let index = 1; index <= 5; index++) exercises.push(await (await page.request.post(base + '/api/exercises', { headers, data: { name: `Etapa ${index}`, category: 'Musculação' } })).json());
  const template = await (await page.request.post(base + '/api/workout-templates', { headers, data: { name: 'Mover etapas', exercises: exercises.map((exercise, index) => ({ exerciseId: exercise.id, stage: index === 0 ? 'preparation' : 'main', ...(index === 1 || index === 2 ? { groupId: 'stage-group', groupCompletionMode: 'individual', combination: { method: 'bi-set', name: 'Par', sets: 2, restSeconds: 60, internalRestSeconds: 0 } } : {}), series: [{ sets: 2, repetitions: '10', load: 20, restSeconds: 0 }] })) } })).json();
  await page.addInitScript(value => localStorage.setItem('tapago.theme', value), theme); await page.setViewportSize({ width: 1280, height: 1000 });
  await page.goto(base + '/treinos-preparados'); await later(page); await page.getByRole('button', { name: 'Editar treino Mover etapas', exact: true }).click();
  await page.getByRole('checkbox', { name: 'Selecionar Etapa 2 + Etapa 3', exact: true }).check();
  await page.getByRole('button', { name: 'Mover para etapa', exact: true }).click();
  let fail = true;
  await page.route(`**/api/workout-templates/${template.id}`, route => { if (fail && route.request().method() === 'PUT') { fail = false; return route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ error: 'Falha sintética ao mover' }) }); } return route.continue(); });
  await page.getByRole('button', { name: 'Aquecimento', exact: true }).click();
  await expect(page.getByText('Falha sintética ao mover', { exact: true }).last()).toBeVisible();
  await page.getByRole('button', { name: 'Aquecimento', exact: true }).click();
  await expect(page.getByTestId('workout-stage-warmup')).toHaveText('Aquecimento');
  await expect(page.getByText('Exercícios movidos para Aquecimento.', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Mover Etapa 4 para etapa', exact: true }).click();
  await page.getByRole('button', { name: 'Aquecimento', exact: true }).click();
  await page.getByRole('button', { name: 'Ações de Etapa 4', exact: true }).click();
  await page.getByRole('button', { name: 'Mover para etapa', exact: true }).click();
  await page.getByRole('button', { name: 'Preparação', exact: true }).click();
  const saved = (await (await page.request.get(base + '/api/workout-templates')).json()).find((value: any) => value.id === template.id);
  expect(saved.exercises.map((item: any) => item.stage)).toEqual(['preparation', 'preparation', 'warmup', 'warmup', 'main']);
  expect(saved.exercises.find((item: any) => item.exerciseId === exercises[3].id).groupId ?? null).toBeNull();
  expect(saved.exercises.filter((item: any) => item.groupId).every((item: any) => item.combination.method === 'bi-set' && item.groupCompletionMode === 'individual' && item.series[0].load === 20)).toBe(true);
  await page.reload(); await page.getByRole('button', { name: 'Editar treino Mover etapas', exact: true }).click();
  for (const stage of ['preparation', 'warmup', 'main']) await expect(page.getByTestId('workout-stage-' + stage)).toBeVisible();
  await page.screenshot({ path: `data/move-stage-teacher-${theme}.png`, fullPage: true });
  const pupilContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
  try {
    const pupil = await pupilContext.newPage(); await pupil.addInitScript(value => localStorage.setItem('tapago.theme', value), theme);
    const account = (await (await pupil.request.post(base + '/api/auth/register', { headers, data: { name: 'Aluno etapas', email: `stage-pupil-${suffix}@example.test`, password: 'teste123', role: 'student' } })).json()).user;
    const owner = await db.workoutTemplate.findUniqueOrThrow({ where: { id: template.id } });
    const student = await db.student.create({ data: { personalId: owner.ownerId, accountId: account.id, name: 'Aluno etapas', mainGoal: '', startDate: '2026-01-01', linkStatus: 'active' } });
    expect((await page.request.post(base + `/api/students/${student.id}/workout-plans`, { headers, data: { title: 'Rotina etapas', objective: 'Treino', difficulty: 'Iniciante', startsAt: '2026-01-01', status: 'ativo', workouts: [copyPreparedWorkout(saved)] } })).status()).toBe(201);
    await pupil.goto(base + '/treinos'); await later(pupil); await pupil.getByRole('link', { name: 'Abrir rotina Rotina etapas', exact: true }).click(); await pupil.getByRole('button', { name: 'Mover etapas', exact: true }).click();
    await expect(pupil.getByTestId('student-stage-preparation')).toHaveText('Preparação');
    await expect(pupil.getByTestId('student-stage-warmup')).toHaveText('Aquecimento');
    await expect(pupil.getByTestId('student-preparation').getByRole('button', { name: 'Detalhes da preparação: Etapa 4', exact: true })).toBeVisible();
    await pupil.screenshot({ path: `data/move-stage-student-${theme}.png`, fullPage: true });
  } finally { await pupilContext.close(); }
});

for (const {theme,manual} of [{theme:'light',manual:false},{theme:'dark',manual:false},{theme:'dark',manual:true}]) test(`preparação individual, resumo, carrossel, recarga e desfazer em ${theme} ${manual?'sem cronômetro':'com cronômetro'}`, async ({ page, browser }) => {
  test.setTimeout(120000); page.setDefaultTimeout(15000);
  const teacher = await browser.newContext();
  try {
    const suffix = ++sequence;
    await provisionBrowserPersonal(db, teacher.request, base, { headers, data: { name: 'Professor etapas', email: `prep-owner-${suffix}@example.test`, password: 'teste123', role: 'personal' } });
    const student = await (await teacher.request.post(base + '/api/students', { headers, data: { name: 'Aluno preparação', startDate: '2026-01-01' } })).json();
    const account = (await (await page.request.post(base + '/api/auth/register', { headers, data: { name: 'Aluno preparação', email: `prep-student-${suffix}@example.test`, password: 'teste123', role: 'student' } })).json()).user;
    await db.student.update({ where: { id: student.id }, data: { accountId: account.id, linkStatus: 'active' } });
    const exercises = [];
    for (let index = 1; index <= 5; index++) exercises.push(await (await teacher.request.post(base + '/api/exercises', { headers, data: { name: index < 5 ? `Mobilidade ${index}` : 'Leg Press 45', category: index < 5 ? 'Mobilidade' : 'Musculação', videoUrl: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ' } })).json());
    const response = await teacher.request.post(base + `/api/students/${student.id}/workout-plans`, { headers, data: { title: 'Rotina preparação', objective: 'Mobilidade', difficulty: 'Iniciante', startsAt: '2026-01-01', status: 'ativo', workouts: [{ name: 'Treino de Pernas', exercises: exercises.map((exercise, index) => ({ exerciseId: exercise.id, stage: index < 4 ? 'preparation' : 'main', ...(index < 4 ? { groupId: 'prep', groupCompletionMode: 'individual', combination: { method: 'free', name: 'Mobilidade inicial', sets: 1, internalRestSeconds: 0, restSeconds: 0 } } : {}), series: [{ type: index < 4 ? 'repetitions-time' : 'repetitions-load', sets: index < 4 ? 1 : 3, repetitions: index === 0 ? '' : '10', durationSeconds: index === 0 ? 1 : null, load: index < 4 ? null : 20, restSeconds: manual&&index===4?60:0 }] })) }] } });
    expect(response.status(), await response.text()).toBe(201); const plan = await response.json(), workout = plan.workouts[0];
    await page.addInitScript(value => localStorage.setItem('tapago.theme', value), theme); await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(base + '/treinos'); await later(page); await page.getByRole('link', { name: 'Abrir rotina Rotina preparação', exact: true }).click(); await page.getByRole('button', { name: 'Treino de Pernas', exact: true }).click();
    const prep = page.getByTestId('student-preparation');
    await expect(prep).toBeVisible(); await expect(prep.getByRole('checkbox', { name: /^Registrar série de Mobilidade/ })).toHaveCount(4);
    const mainVideo = page.locator('iframe[title="Vídeo: Leg Press 45"]');
    await expect(mainVideo).toHaveCount(0);
    await page.getByRole('button', { name: 'Expandir Leg Press 45', exact: true }).click();
    await expect(mainVideo).toHaveCount(1);
    await page.getByRole('button', { name: 'Recolher Leg Press 45', exact: true }).click();
    await expect(mainVideo).toHaveCount(0);
    await expect(prep.getByRole('button', { name: 'Iniciar treino', exact: true })).toBeEnabled();
    const startBounds=await prep.getByRole('button',{name:'Iniciar treino',exact:true}).boundingBox(),firstBounds=await prep.getByTestId('preparation-row-'+workout.exercises[0].id).boundingBox();expect(startBounds!.y+startBounds!.height).toBeLessThanOrEqual(firstBounds!.y);
    await page.screenshot({ path: `data/preparation-before-${theme}.png`, fullPage: true });
    await prep.getByRole('button', { name: 'Iniciar treino', exact: true }).click();await page.getByRole('button',{name:manual?'Marcar séries sem cronômetro':'Usar cronômetro',exact:true}).click();
    const first = page.getByTestId('execution-panel-' + workout.exercises[0].id);
    await expect(first).toBeVisible(); await expect(first.getByRole('textbox', { name: 'Carga 1 (kg)', exact: true })).toHaveCount(0);
    if(manual)await expect(first.getByRole('button',{name:'Iniciar tempo',exact:true})).toHaveCount(0);else{await first.getByRole('button', { name: 'Iniciar tempo', exact: true }).click(); await expect(first.getByText('Tempo concluído. Registre a série quando terminar.', { exact: true })).toBeVisible();}
    await first.getByRole('button', { name: 'Registrar série de Mobilidade 1: 1 restantes', exact: true }).click(); await expect(page.getByTestId('execution-panel-' + workout.exercises[1].id)).toBeVisible();
    await page.screenshot({ path: `data/preparation-expanded-${theme}.png`, fullPage: true });
    await prep.getByRole('button', { name: 'Voltar à lista da preparação', exact: true }).click();
    let state = await (await page.request.get(base + `/api/me/workouts/${workout.id}/execution`)).json();
    expect(state.progress[workout.exercises[0].id].completedSets).toEqual([1]); expect(state.progress[workout.exercises[1].id]).toBeUndefined(); await expect(page.getByRole('timer')).toHaveCount(0);
    await page.reload(); await expect(prep.getByRole('checkbox', { name: 'Mobilidade 1: concluído', exact: true })).toBeChecked();
    await page.screenshot({ path: `data/preparation-partial-${theme}.png`, fullPage: true });
    for (let index = 2; index <= 4; index++) { await prep.getByRole('checkbox', { name: `Registrar série de Mobilidade ${index}: 1 restantes`, exact: true }).click(); if(index<4)await expect(prep.getByRole('checkbox', { name: `Mobilidade ${index}: concluído`, exact: true })).toBeChecked(); }
    await expect(prep.getByText('Preparação concluída', { exact: true })).toBeVisible(); await expect(page.getByRole('timer')).toHaveCount(0);
    await expect.poll(async()=>(await prep.boundingBox())!.height).toBeLessThan(110);await prep.screenshot({ path: `data/preparation-complete-${theme}.png` });
    await expect(prep.getByRole('button',{name:'Expandir preparação',exact:true})).toBeVisible(); await expect(prep.getByRole('checkbox', { name: 'Mobilidade 4: concluído', exact: true })).toBeHidden(); await prep.getByRole('button', { name: 'Expandir preparação', exact: true }).click();
    const completed = prep.getByRole('checkbox', { name: 'Mobilidade 4: concluído', exact: true });
    await expect(completed).toBeChecked(); await completed.click();
    await expect(prep.getByText('Preparação / Aquecimento', { exact: true })).toBeVisible();
    state = await (await page.request.get(base + `/api/me/workouts/${workout.id}/execution`)).json();
    expect(state.progress[workout.exercises[3].id].completedSets).toEqual([0]);
    expect(state.progress[workout.exercises[0].id].completedSets).toEqual([1]);
    await page.reload();
    const unchecked = prep.getByRole('checkbox', { name: 'Registrar série de Mobilidade 4: 1 restantes', exact: true });
    await expect(unchecked).not.toBeChecked(); await unchecked.click();
    await expect(prep.getByText('Preparação concluída', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Registrar série de Leg Press 45: 3 restantes', exact: true }).click();
    state = await (await page.request.get(base + `/api/me/workouts/${workout.id}/execution`)).json(); expect(state.progress[workout.exercises[4].id].completedSets).toEqual([1]);
    for (const width of [320, 1280]) { await page.setViewportSize({ width, height: 900 }); expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true); await page.screenshot({ path: `data/preparation-${theme}-${width}.png`, fullPage: true }); }
    const session = await db.trainingSession.findFirstOrThrow({ where: { accountId: account.id, status: 'IN_PROGRESS' } });
    const changed = copyPreparedWorkout(workout); changed.exercises[0].stage = 'warmup'; changed.exercises.slice(0, 4).forEach(item => { item.stage = 'warmup'; });
    const update = await teacher.request.put(base + `/api/workout-plans/${plan.id}`, { headers, data: { ...plan, workouts: [{ ...changed, id: workout.id, exercises: changed.exercises.map((item, index) => ({ ...item, id: workout.exercises[index].id })) }] } }); expect(update.status(), await update.text()).toBe(200);
    expect((await db.trainingSession.findUniqueOrThrow({ where: { id: session.id } })).prescription).toEqual(session.prescription);
    const conflict = await page.request.post(base + `/api/me/workout-exercises/${workout.exercises[4].id}/execution`, { headers, data: { sessionId: session.id, revision: plan.revision, version: state.progress[workout.exercises[4].id].version, action: 'start', operationId: 'conflict' } }); expect(conflict.status()).toBe(409);
  } finally { await teacher.close(); }
});

test('edição de bi-set para circuito persiste método e 15 s sem depender do botão geral', async ({ page }) => {
  test.setTimeout(120000); page.setDefaultTimeout(15000);
  const suffix = ++sequence;
  await provisionBrowserPersonal(db, page.request, base, { headers, data: { name: 'Professor métodos', email: `prep-method-${suffix}@example.test`, password: 'teste123', role: 'personal' } });
  const exercises = [];
  for (let index = 1; index <= 3; index++) exercises.push(await (await page.request.post(base + '/api/exercises', { headers, data: { name: `Método ${index}`, category: 'Musculação' } })).json());
  const template = await (await page.request.post(base + '/api/workout-templates', { headers, data: { name: 'Modelo métodos', exercises: exercises.slice(0, 2).map(exercise => ({ exerciseId: exercise.id, clientId: exercise.id, groupId: 'methods', groupCompletionMode: 'together', combination: { method: 'bi-set', name: 'Bi-set A', sets: 2, restSeconds: 60, internalRestSeconds: 0 }, series: [{ sets: 2, repetitions: '10', load: 20, restSeconds: 0 }] })) } })).json();
  await page.setViewportSize({ width: 1280, height: 900 }); await page.goto(base + '/treinos-preparados'); await later(page);
  const open = async () => { await page.getByRole('button', { name: 'Editar treino Modelo métodos', exact: true }).click(); await page.getByRole('button', { name: 'Ações de Método 1 + Método 2', exact: true }).click(); await page.getByRole('button', { name: 'Editar combinação', exact: true }).click(); };
  await open(); await page.getByRole('radio', { name: 'Tipo de combinação: Circuito', exact: true }).click(); await page.getByRole('textbox', { name: 'Intervalo entre exercícios (s)', exact: true }).fill('15');
  await page.getByRole('button', { name: 'Adicionar exercício ao grupo', exact: true }).click(); await page.getByRole('textbox', { name: 'Buscar exercícios...', exact: true }).fill('Método 3'); await page.getByRole('button', { name: 'Adicionar ao treino', exact: true }).click(); await page.getByRole('textbox', { name: 'Repetições de Método 3', exact: true }).fill('10');
  await page.getByRole('radio', { name: 'Etapa do treino: Preparação', exact: true }).click();
  await page.screenshot({ path: 'data/preparation-teacher-circuit.png', fullPage: true });
  let fail = true; await page.route(`**/api/workout-templates/${template.id}`, route => { if (fail && route.request().method() === 'PUT') { fail = false; return route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ error: 'Falha sintética ao salvar' }) }); } return route.continue(); });
  await page.getByRole('button', { name: 'Salvar combinação', exact: true }).click(); await expect(page.getByText('Falha sintética ao salvar', { exact: true }).first()).toBeVisible(); await expect(page.getByRole('textbox', { name: 'Intervalo entre exercícios (s)', exact: true })).toHaveValue('15');
  await page.getByRole('button', { name: 'Salvar combinação', exact: true }).click(); await expect(page.getByText('Alterações salvas.', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Detalhes de Método 1 + Método 2 + Método 3', exact: true }).click();
  await page.getByRole('button', { name: 'Ações de Método 3', exact: true }).click(); await page.getByRole('button', { name: 'Subir no grupo', exact: true }).click();
  await expect.poll(async () => (await (await page.request.get(base + '/api/workout-templates')).json()).find((value: any) => value.id === template.id).exercises[1].exerciseId).toBe(exercises[2].id);
  await page.getByRole('button', { name: 'Descer no grupo', exact: true }).click();
  await expect.poll(async () => (await (await page.request.get(base + '/api/workout-templates')).json()).find((value: any) => value.id === template.id).exercises[2].exerciseId).toBe(exercises[2].id);
  await page.getByRole('button', { name: 'Fechar menu', exact: true }).click();
  const saved = (await (await page.request.get(base + '/api/workout-templates')).json()).find((value: any) => value.id === template.id); expect(saved.exercises).toHaveLength(3); expect(saved.exercises.every((item: any) => item.combination.method === 'circuit' && item.combination.internalRestSeconds === 15 && item.stage === 'preparation')).toBe(true);
  await page.reload(); await page.getByRole('button', { name: 'Editar treino Modelo métodos', exact: true }).click(); await page.getByRole('button', { name: 'Ações de Método 1 + Método 2 + Método 3', exact: true }).click(); await page.getByRole('button', { name: 'Editar combinação', exact: true }).click(); await expect(page.getByRole('radio', { name: 'Tipo de combinação: Circuito', exact: true })).toBeChecked(); await expect(page.getByRole('textbox', { name: 'Intervalo entre exercícios (s)', exact: true })).toHaveValue('15');
  await page.screenshot({ path: 'data/preparation-teacher-reopened.png', fullPage: true });
  const pupilContext = await page.context().browser()!.newContext({ viewport: { width: 390, height: 844 } });
  try {
    const pupil = await pupilContext.newPage();
    const account = (await (await pupil.request.post(base + '/api/auth/register', { headers, data: { name: 'Aluno circuito', email: `prep-circuit-${suffix}@example.test`, password: 'teste123', role: 'student' } })).json()).user;
    const owner = await db.workoutTemplate.findUniqueOrThrow({ where: { id: template.id } });
    const student = await db.student.create({ data: { personalId: owner.ownerId, accountId: account.id, name: 'Aluno circuito', mainGoal: '', startDate: '2026-01-01', linkStatus: 'active' } });
    const plan = await (await page.request.post(base + `/api/students/${student.id}/workout-plans`, { headers, data: { title: 'Circuito copiado', objective: 'Treino', difficulty: 'Iniciante', startsAt: '2026-01-01', status: 'ativo', workouts: [copyPreparedWorkout(saved)] } })).json();
    await pupil.goto(base + '/treinos'); await later(pupil); await pupil.getByRole('link', { name: 'Abrir rotina Circuito copiado', exact: true }).click(); await pupil.getByRole('button', { name: 'Modelo métodos', exact: true }).click();
    const prep = pupil.getByTestId('student-preparation'); await expect(prep.getByText('Circuito · 2 séries', { exact: true })).toBeVisible(); await expect(prep.getByText('Intervalo: 15 s · Entre séries: 60 s', { exact: true })).toBeVisible();
    await prep.getByRole('button', { name: 'Iniciar treino', exact: true }).click();await pupil.getByRole('button',{name:'Usar cronômetro',exact:true}).click();
    await pupil.getByTestId('execution-panel-' + plan.workouts[0].exercises[0].id).getByRole('button', { name: 'Registrar série de Método 1: 2 restantes', exact: true }).click(); await expect(pupil.getByRole('timer')).toHaveCount(1); await pupil.getByTestId('pending-set-counter').filter({ visible: true }).first().click(); await expect(pupil.getByTestId('execution-panel-' + plan.workouts[0].exercises[1].id)).toBeVisible();
    await pupil.screenshot({ path: 'data/preparation-circuit-student.png', fullPage: true });
    await page.getByRole('radio', { name: 'Tipo de combinação: Tri-set', exact: true }).click(); await page.getByRole('button', { name: 'Salvar combinação', exact: true }).click();
    const copied = await db.workoutExercise.findFirstOrThrow({ where: { workoutId: plan.workouts[0].id } }); expect((copied.combination as any).method).toBe('circuit');
  } finally { await pupilContext.close(); }
  expect((await (await page.request.get(base + '/api/workout-templates')).json()).find((value: any) => value.id === template.id).exercises.every((item: any) => item.combination.method === 'tri-set' && item.combination.internalRestSeconds === 0)).toBe(true);
  await page.getByRole('button', { name: 'Ações de Método 1 + Método 2 + Método 3', exact: true }).click(); await page.getByRole('button', { name: 'Mover para etapa', exact: true }).click(); await page.getByRole('button', { name: 'Treino principal', exact: true }).click();
  expect((await (await page.request.get(base + '/api/workout-templates')).json()).find((value: any) => value.id === template.id).exercises.every((item: any) => item.stage === 'main')).toBe(true);
  for (const stage of ['Preparação', 'Aquecimento']) {
    await page.getByRole('button', { name: stage === 'Preparação' ? 'Adicionar preparação' : 'Adicionar aquecimento', exact: true }).click(); await page.getByRole('textbox', { name: 'Buscar exercícios...', exact: true }).fill('Método 3'); await page.getByRole('button', { name: 'Adicionar ao treino', exact: true }).click(); await page.getByRole('button', { name: 'Adicionar sem preset', exact: true }).click(); await expect(page.getByRole('radio', { name: 'Etapa do treino: ' + stage, exact: true })).toBeChecked(); await page.getByRole('textbox', { name: 'Série/repetições 1', exact: true }).fill('1/10'); await page.getByRole('button', { name: 'Confirmar prescrição', exact: true }).click(); await page.getByRole('button', { name: 'Fechar biblioteca', exact: true }).click();
  }
  await page.getByRole('button', { name: 'Salvar treino', exact: true }).click(); await page.reload();
  const final = (await (await page.request.get(base + '/api/workout-templates')).json()).find((value: any) => value.id === template.id);
  expect(final.exercises.map((item: any) => item.stage)).toEqual(['preparation', 'warmup', 'main', 'main', 'main']);
  await page.getByRole('button', { name: 'Editar treino Modelo métodos', exact: true }).click(); await page.screenshot({ path: 'data/preparation-teacher-sections.png', fullPage: true });
});
