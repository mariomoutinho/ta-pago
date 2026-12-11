import { test, expect } from '@playwright/test';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import type { Server } from 'node:http';
import { createDb } from '../../../server/db';
import { createTestApp, provisionBrowserPersonal } from '../fixtures';
import { brazilToday } from '../../../shared/notifications';
const formatDate = (date: string) => date.slice(8, 10) + '/' + date.slice(5, 7) + '/' + date.slice(0, 4);
const folder = mkdtempSync(path.join(tmpdir(), 'tapago-load-browser-')), url = `file:${folder}/test.db`, db = createDb(url);
let server: Server, base: string;
test.beforeAll(async () => {
  writeFileSync(path.join(folder, 'test.db'), '');
  execFileSync(process.execPath, [path.resolve('node_modules/prisma/build/index.js'), 'migrate', 'deploy'], { env: { ...process.env, PERSONAL_DATABASE_URL: url }, stdio: 'pipe' });
  base = 'http://127.0.0.1:3198'; process.env.PERSONAL_APP_ORIGINS = base;
  server = createTestApp(db).listen(3198, '127.0.0.1');
});
test.afterAll(async () => { await new Promise<void>(resolve => server.close(() => resolve())); await db.$disconnect(); rmSync(folder, { recursive: true, force: true }); });

test('rotina, evolução e planilha usam sessões reais, isolam dados e respeitam temas e larguras', async ({ page, browser }) => {
  test.setTimeout(180000);
  const teacher = await browser.newContext(), headers = { 'X-Requested-With': 'TaPago' }, errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => localStorage.setItem('tapago.theme', 'dark'));
  const date = (offset: number) => { const d = new Date(brazilToday() + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + offset); return d.toISOString().slice(0, 10); };
  try {
    await provisionBrowserPersonal(db, teacher.request, base, { headers, data: { name: 'Professor cargas', email: 'loads-teacher@example.test', password: 'teste123', role: 'personal' } });
    const student = await (await teacher.request.post(base + '/api/students', { headers, data: { name: 'Aluno cargas', startDate: date(-60) } })).json();
    await page.request.post(base + '/api/auth/register', { headers, data: { name: 'Aluno cargas', email: 'loads-student@example.test', password: 'teste123', role: 'student' } });
    const invitation = await (await teacher.request.post(base + `/api/students/${student.id}/invite`, { headers })).json();
    expect((await page.request.post(base + '/api/me/claim', { headers, data: { code: invitation.code } })).status()).toBe(200);
    const names = ['Supino com Halteres', 'Desenvolvimento com Halteres', 'Tríceps Francês', 'Elevação Lateral', 'Crucifixo Inclinado'], exercises = [];
    for (const name of names) exercises.push(await (await teacher.request.post(base + '/api/exercises', { headers, data: { name, category: 'Musculação', muscleGroup: 'Peitoral' } })).json());
    const response = await teacher.request.post(base + `/api/students/${student.id}/workout-plans`, { headers, data: { title: 'Exemplo de Rotina', startsAt: date(-60), endsAt: date(30), objective: 'Adaptação', difficulty: 'Iniciante', status: 'ativo', workouts: [{ name: 'Peito Tríceps e Ombro', subtitle: 'Iniciação', exercises: exercises.map(ex => ({ exerciseId: ex.id, series: [{ type: 'repetitions-load', sets: 1, repetitions: '10', load: 8, restSeconds: 0 }] })) }] } });
    expect(response.status(), await response.text()).toBe(201);
    const plan = await response.json(), workout = plan.workouts[0], routineUrl = base + '/treinos?rotina=' + plan.id;
    await page.setViewportSize({ width: 390, height: 844 }); await page.goto(routineUrl);
    await expect(page.getByText('Treino ainda não realizado', { exact: true })).toBeVisible();
    // Fixtures apenas no banco isolado; a aplicação nunca recebe dados de demonstração.
    for (const [index, offset] of [-60, -28, -21, -14, -7, -1].entries()) {
      const loads = [6, 8, 8, 9, 10, 10];
      await db.workoutCompletion.create({ data: { workoutId: workout.id, completedOn: date(offset), loads: workout.exercises.map((item: any, i: number) => ({ prescriptionId: item.id, exerciseId: item.exerciseId, name: names[i], mode: 'repetitions-load', load: Math.max(0, loads[index] - i) })) } });
    }
    await page.setViewportSize({ width: 390, height: 844 }); await page.goto(routineUrl);
    await expect(page.getByText(`Executado 6 vezes, última execução em ${formatDate(date(-1))}`, { exact: true })).toBeVisible();
    for (const label of ['Feedbacks (0)', 'Concluir treino de hoje', 'Terminei: enviar feedback']) await expect(page.getByRole('button', { name: label, exact: true })).toHaveCount(0);
    const capture = async (name: string) => {
      await page.mouse.move(0, 0);
      await expect(page.getByRole('tab', { name: 'Início', exact: true })).toBeInViewport();
      const images = page.getByTestId('student-routine-banner').filter({ visible: true }).locator('img');
      if (await images.count()) await expect(images).toHaveJSProperty('complete', true);
      await page.screenshot({ path: `data/load-evolution-${name}.png`, fullPage: true });
    };
    await capture('routine-dark');
    for (const width of [320, 360, 390, 430, 768, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole('button', { name: 'Evolução de ' + workout.name, exact: true }).click();
    await expect(page).toHaveURL(new RegExp('cargas=graficos'));
    await expect(page.getByRole('tab', { name: 'Gráficos', exact: true })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('button', { name: 'Selecionar exercício', exact: true })).toContainText(names[0]);
    await expect(page.getByText('+25%', { exact: true })).toBeVisible();
    await capture('chart-dark');
    for (const width of [320, 360, 390, 430, 768, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole('radio', { name: '90 dias', exact: true }).click();
    await expect(page.getByText('+66,67%', { exact: true })).toBeVisible();
    await page.getByRole('radio', { name: 'Tudo', exact: true }).click();
    await page.getByRole('radio', { name: '30 dias', exact: true }).click();
    await page.getByRole('button', { name: 'Selecionar exercício', exact: true }).focus();
    await page.getByRole('button', { name: 'Selecionar exercício', exact: true }).press('Enter');
    await page.getByRole('radio', { name: names[1], exact: true }).click();
    await expect(page.getByRole('button', { name: 'Selecionar exercício', exact: true })).toContainText(names[1]);
    await page.getByRole('button', { name: `${formatDate(date(-1))}: 9 kg`, exact: true }).click();
    await expect(page.getByText(`${formatDate(date(-1))} · 9 kg`, { exact: true })).toBeVisible();
    await page.getByRole('tab', { name: 'Planilha', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Planilha de cargas', exact: true })).toBeVisible();
    await expect(page.getByText(`Último registro em ${formatDate(date(-1))}`, { exact: true })).toBeVisible();
    await capture('sheet-dark');
    await page.getByRole('button', { name: 'Histórico de ' + names[0], exact: true }).click();
    await expect(page.getByText(formatDate(date(-60)), { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Histórico de ' + names[0], exact: true }).click();
    for (const width of [320, 360, 390, 430, 768, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole('button', { name: 'Ativar tema claro', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Notificações', exact: true })).toHaveCSS('background-color', 'rgb(255, 249, 240)');
    await capture('sheet-light');
    await page.getByRole('tab', { name: 'Gráficos', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Selecionar exercício', exact: true })).toContainText(names[1]);
    await page.getByRole('button', { name: 'Selecionar exercício', exact: true }).click();
    await page.getByRole('radio', { name: names[0], exact: true }).click();
    await capture('chart-light');
    await page.reload(); await expect(page.getByRole('heading', { name: 'Evolução de cargas', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Voltar à rotina', exact: true }).click();
    await expect(page).toHaveURL(routineUrl); await capture('routine-light');
    await expect(page.getByRole('button', { name: 'Planilha de ' + workout.name, exact: true })).toHaveCount(0);
    await page.getByRole('button', { name: 'Feedbacks de ' + workout.name, exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Feedbacks do treino', exact: true })).toBeVisible();
    await expect(page.getByText('O aluno não deixou um comentário.', { exact: true })).toHaveCount(6);
    await page.getByRole('button', { name: 'Voltar à rotina', exact: true }).click();
    await page.getByRole('button', { name: 'Evolução de ' + workout.name, exact: true }).click();
    await page.getByRole('tab', { name: 'Planilha', exact: true }).click();
    await expect(page.getByRole('tab', { name: 'Planilha', exact: true })).toHaveAttribute('aria-selected', 'true');
    await page.getByRole('button', { name: 'Voltar à rotina', exact: true }).click();
    await page.getByRole('button', { name: 'Ver exercícios', exact: true }).click();
    await page.getByRole('button', { name: 'Feedbacks (0)', exact: true }).click();
    await expect(page.getByText('Nenhum feedback registrado para este treino.', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Fechar', exact: true }).click();
    await page.getByRole('button', { name: 'Iniciar treino', exact: true }).click();await page.getByRole('button',{name:'Usar cronômetro',exact:true}).click(); await page.clock.install();
    for (const name of names) {
      await page.getByRole('button', { name: 'Expandir ' + name, exact: true }).click();
      const load = page.getByLabel('Carga 1 (kg)', { exact: true }).filter({ visible: true }).last();
      await load.fill('12,5'); await load.blur();
      await expect(page.getByText('Carga salva.', { exact: true }).filter({ visible: true }).last()).toBeVisible();
      await page.getByRole('button', { name: `Registrar série de ${name}: 1 restantes`, exact: true }).click();
      await page.clock.fastForward(600);
    }
    await expect(page.getByText('Todas as séries realizadas', { exact: true })).toBeVisible(); await page.getByRole('button', { name: 'Adicionar feedback (opcional)' }).click();
    await page.getByLabel('Feedback ao professor (opcional)', { exact: true }).fill('Treino com novas cargas.');
    await page.getByRole('button', { name: 'Finalizar treino', exact: true }).click();
    await expect(page.getByText('Treino concluído!', { exact: true })).toBeVisible();

    await expect(page).toHaveURL(base + '/');
    await page.goto(routineUrl);
    await expect(page.getByText(`Executado 7 vezes, última execução em ${formatDate(brazilToday())}`, { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Evolução de ' + workout.name, exact: true }).click();
    await expect(page.getByText('12,5 kg', { exact: true }).first()).toBeVisible();
    expect(await db.workoutCompletion.count({ where: { workoutId: workout.id, completedOn: brazilToday() } })).toBe(1);
    const completed = await db.workoutCompletion.findFirstOrThrow({ where: { workoutId: workout.id, completedOn: brazilToday() } });
    expect((completed.loads as any[])).toHaveLength(5);
    expect((completed.loads as any[]).every(item => item.load === 12.5)).toBe(true);
    await page.getByRole('tab', { name: 'Perfil', exact: true }).click();
    const monthly = [-60, -28, -21, -14, -7, -1, 0].filter(offset => date(offset).slice(0, 7) === brazilToday().slice(0, 7)).length;
    await expect(page.getByTestId('student-month-total')).toHaveText(String(monthly));
    const historyUrl = base + `/treinos?rotina=${plan.id}&treino=${workout.id}&cargas=graficos`;
    const endpoint = '**/api/me/workouts/*/load-history';
    const record = { id: 'edge', prescriptionId: workout.exercises[0].id, exerciseId: workout.exercises[0].exerciseId, mode: 'repetitions-load', name: 'Exercício com nome extenso para verificar a apresentação responsiva de todas as colunas', points: [{ completionId: 'zero', date: brazilToday(), load: 0 }] };
    await page.route(endpoint, route => route.fulfill({ json: { workoutId: workout.id, exercises: [record] } }));
    await page.goto(historyUrl);
    await expect(page.getByText('Variação percentual indisponível: carga inicial igual a zero.', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: `${formatDate(brazilToday())}: 0 kg`, exact: true }).click();
    await expect(page.getByText(`${formatDate(brazilToday())} · 0 kg`, { exact: true })).toBeVisible();
    await page.getByRole('tab', { name: 'Planilha', exact: true }).click();
    await page.setViewportSize({ width: 320, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.unroute(endpoint);
    await page.route(endpoint, route => route.fulfill({ json: { workoutId: workout.id, exercises: [{ ...record, points: [{ completionId: 'old', date: date(-120), load: 0 }] }] } }));
    await page.goto(historyUrl);
    await expect(page.getByText('Nenhuma carga registrada neste período.', { exact: true })).toBeVisible();
    await page.getByRole('radio', { name: 'Tudo', exact: true }).click();
    await expect(page.getByRole('button', { name: `${formatDate(date(-120))}: 0 kg`, exact: true })).toBeVisible();
    await page.unroute(endpoint);
    await page.route(endpoint, route => route.fulfill({ json: { workoutId: workout.id, exercises: [] } }));
    await page.goto(historyUrl);
    await expect(page.getByText('Este treino ainda não possui exercícios.', { exact: true })).toBeVisible();
    await page.unroute(endpoint);
    await page.route(endpoint, route => route.fulfill({ status: 503, json: { error: 'Histórico temporariamente indisponível' } }));
    await page.goto(historyUrl);
    await expect(page.getByText('Histórico temporariamente indisponível', { exact: true })).toBeVisible();
    await page.unroute(endpoint);
    await page.getByRole('button', { name: 'Tentar carregar cargas', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Selecionar exercício', exact: true })).toBeVisible();
    let release!: () => void;
    const gate = new Promise<void>(resolve => { release = resolve; });
    await page.route(endpoint, async route => { await gate; await route.fulfill({ json: { workoutId: workout.id, exercises: [{ ...record, points: [] }] } }); });
    await page.goto(historyUrl);
    await expect(page.getByText('Carregando histórico de cargas…', { exact: true })).toBeVisible();
    release();
    await expect(page.getByText('Nenhuma carga registrada neste período.', { exact: true })).toBeVisible();
    await page.unroute(endpoint);
    const currentPlans = await (await page.request.get(base + '/api/me/workout-plans')).json();
    const multiple = { ...currentPlans[0], title: 'Rotina de fortalecimento com nome extenso e progressão individualizada', workouts: [
      { ...currentPlans[0].workouts[0], name: 'Treino de membros superiores com nome extenso para verificar a quebra de linhas' },
      { ...currentPlans[0].workouts[0], id: 'second-fixture-workout', name: 'Treino de membros inferiores' },
    ] };
    await page.route('**/api/me/workout-plans', route => route.fulfill({ json: [multiple] }));
    await page.goto(routineUrl);
    await expect(page.getByTestId('student-routine-workout').filter({ visible: true })).toHaveCount(2);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.unroute('**/api/me/workout-plans');
    await page.route('**/api/me/workout-plans', route => route.fulfill({ json: [{ ...multiple, workouts: [] }] }));
    await page.goto(routineUrl);
    await expect(page.getByText('Esta rotina ainda não possui treinos.', { exact: true })).toBeVisible();
    await page.unroute('**/api/me/workout-plans');
    expect(errors).toEqual([]);
  } finally { await teacher.close(); }
});
