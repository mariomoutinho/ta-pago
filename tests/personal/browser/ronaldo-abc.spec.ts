import { test, expect } from '@playwright/test';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import type { Server } from 'node:http';
import { createDb } from '../../../server/db';
import { createTestApp, provisionPersonal } from '../fixtures';
import { seedRonaldo, scenarioLabel } from '../../../server/scenarios/ronaldo-abc';
import { randomBytes, createHash } from 'node:crypto';
import { brazilToday } from '../../../shared/notifications';

const localReview = process.env.RONALDO_LOCAL_REVIEW === '1';
const newToken = () => randomBytes(32).toString('hex');
const sessionKey = (value: string) => createHash('sha256').update(value).digest('hex');
const folder = localReview ? null : mkdtempSync(path.join(tmpdir(), 'tapago-abc-browser-'));
const db = createDb(folder ? `file:${folder}/test.db` : undefined);
let server: Server | undefined, token: string, planId: string, base: string;
test.beforeAll(async () => {
  base = localReview ? 'http://localhost:3003' : 'http://127.0.0.1:3196';
  if (folder) {
    writeFileSync(path.join(folder, 'test.db'), '');
    execFileSync(process.execPath, [path.resolve('node_modules/prisma/build/index.js'), 'migrate', 'deploy'], { env: { ...process.env, PERSONAL_DATABASE_URL: `file:${folder}/test.db` }, stdio: 'pipe' });
    const teacher = await provisionPersonal(db, { name: 'Professor ABC', email: 'abc-browser-teacher@example.test', password: 'teste123' });
    const account = await db.user.create({ data: { name: 'Ronaldo', email: 'abc-browser-student@example.test', passwordHash: 'unused', role: 'student' } });
    const student = await db.student.create({ data: { name: 'Ronaldo', personalId: teacher.id, accountId: account.id, linkStatus: 'active', mainGoal: '', startDate: brazilToday() } });
    await seedRonaldo(db, { studentId: student.id, accountId: account.id, confirmedTestProfile: true });
    process.env.PERSONAL_APP_ORIGINS = base; server = createTestApp(db).listen(3196, '127.0.0.1');
  }
  const plans = await db.workoutPlan.findMany({ where: { instructions: { contains: scenarioLabel }, student: { name: 'Ronaldo', account: { role: 'student' } } }, include: { student: true } });
  if (plans.length !== 1) throw new Error('Cenário Ronaldo ausente ou ambíguo.');
  planId = plans[0].id; token = newToken();
  // Sessão temporária apenas para QA local, removida no finally; nenhuma senha é alterada.
  await db.session.create({ data: { id: sessionKey(token), userId: plans[0].student.accountId!, expiresAt: new Date(Date.now() + 15 * 60000) } });
});
test.afterAll(async () => {
  if (token) await db.session.deleteMany({ where: { id: sessionKey(token) } });
  if (server) await new Promise<void>(resolve => server!.close(() => resolve()));
  await db.$disconnect(); if (folder) rmSync(folder, { recursive: true, force: true });
});
test('ABC longitudinal integra rotina, gráficos, planilha, feedbacks, mobilidade e calendário', async ({ page, context }) => {
  test.setTimeout(180000);
  await context.addCookies([{ name: 'tapago_session', value: token, url: base, httpOnly: true, sameSite: 'Lax' }]);
  await page.addInitScript(() => localStorage.setItem('tapago.theme', 'dark'));
  await page.setViewportSize({ width: 390, height: 1200 });
  const routine = `${base}/treinos?rotina=${planId}`;
  const plan = await db.workoutPlan.findUniqueOrThrow({ where: { id: planId }, include: { workouts: { orderBy: { orderIndex: 'asc' }, include: { exercises: { orderBy: { orderIndex: 'asc' }, include: { exercise: true } } } } } });
  const workout = plan.workouts[0], errors: string[] = []; page.on('pageerror', error => errors.push(error.message));
  const shot = async (name: string) => {
    await page.mouse.move(0, 0);
    await expect(page.getByRole('tab', { name: 'Início', exact: true })).toBeInViewport();
    await page.screenshot({ path: `data/ronaldo-abc-${name}.png`, animations: 'disabled' });
  };
  for (const theme of ['dark', 'light']) {
    await page.goto(routine);
    if (theme === 'light') await page.getByRole('button', { name: 'Ativar tema claro', exact: true }).click();
    await expect(page.getByTestId('student-routine-workout').filter({ visible: true })).toHaveCount(3);
    await expect(page.getByRole('button', { name: /^Planilha de / })).toHaveCount(0);
    const banner = page.getByTestId('student-routine-banner').filter({ visible: true });
    await expect(banner.locator('img')).toHaveAttribute('src', theme === 'light' ? /routine-dumbbells-light/ : /routine-dumbbells\./);
    await expect(banner.locator('img')).toHaveJSProperty('complete', true);
    await page.setViewportSize({ width: 390, height: 1600 });
    await shot('routine-' + theme);
    for (const width of [320, 390, 768, 1440]) { await page.setViewportSize({ width, height: 1200 }); expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true); }
    await page.setViewportSize({ width: 390, height: 1200 });
    await page.getByRole('button', { name: 'Evolução de ' + workout.name, exact: true }).click();
    await expect(page.getByRole('tab', { name: 'Gráficos', exact: true })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('button', { name: 'Selecionar exercício', exact: true })).toContainText(workout.exercises[4].exercise.name);
    await page.getByRole('radio', { name: '90 dias', exact: true }).click();
    await page.getByRole('radio', { name: 'Tudo', exact: true }).click();
    await page.getByRole('radio', { name: '30 dias', exact: true }).click();
    await page.getByRole('button', { name: 'Selecionar exercício', exact: true }).click();
    await expect(page.getByRole('radio', { name: workout.exercises[0].exercise.name, exact: true })).toHaveCount(0);
    await page.getByRole('radio', { name: workout.exercises[5].exercise.name, exact: true }).click();
    await shot('chart-' + theme);
    await page.getByRole('tab', { name: 'Planilha', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Histórico de ' + workout.exercises[0].exercise.name, exact: true })).toBeVisible();
    await shot('sheet-' + theme);
    await page.getByRole('button', { name: 'Histórico de ' + workout.exercises[4].exercise.name, exact: true }).click();
    await expect(page.getByText(plan.startsAt.split('-').reverse().join('/'), { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Voltar à rotina', exact: true }).click();
    await page.getByRole('button', { name: 'Feedbacks de ' + workout.name, exact: true }).click();
    const sessions = await (await page.request.get(base + `/api/me/workouts/${workout.id}/sessions`)).json();
    await expect(page.getByRole('button', { name: /^Sessão de / })).toHaveCount(sessions.length);
    await expect(page.getByText('O aluno não deixou um comentário.', { exact: true }).first()).toBeVisible();
    const date = sessions[0].completedOn.split('-').reverse().join('/');
    await page.getByRole('button', { name: `Sessão de ${date}`, exact: true }).click();
    await expect(page.getByText('3 séries concluídas', { exact: true }).first()).toBeVisible();
    await page.getByRole('button', { name: `Sessão de ${date}`, exact: true }).click();
    await shot('feedbacks-' + theme);
    await page.reload(); await expect(page.getByRole('heading', { name: 'Feedbacks do treino', exact: true })).toBeVisible();
  }
  await page.goto(`${routine}&treino=${workout.id}`);
  expect((await page.request.get(base + `/api/me/workouts/${workout.id}/execution`)).status()).toBe(200);
  await expect(page.getByRole('button', { name: `Registrar série de ${workout.exercises[0].exercise.name}: 1 restantes`, exact: true })).toBeDisabled();
  if (localReview) {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({ path: 'data/student-rest-ronaldo-initial-dark.png' });
    await page.getByRole('button', { name: 'Ativar tema claro', exact: true }).click();
    await page.screenshot({ path: 'data/student-rest-ronaldo-initial-light.png' });
    await page.getByRole('button', { name: 'Ativar tema escuro', exact: true }).click();
    await page.setViewportSize({ width: 390, height: 1200 });
  }
  await page.getByRole('button', { name: /^Expandir .*Circundução/ }).click();
  await expect(page.getByText('Grupo combinado · prescrições individuais', { exact: true })).toBeVisible();
  await shot('mobility');
  if (!localReview) {
    await page.getByRole('button', { name: 'Iniciar treino', exact: true }).click();await page.getByRole('button',{name:'Usar cronômetro',exact:true}).click();
    await page.clock.install();
    // Conclusão real apenas no banco descartável. Não altera o histórico local de Ronaldo.
    for (const [i, item] of workout.exercises.entries()) {
      if (i >= 4) {
        await page.getByRole('button', { name: 'Expandir ' + item.exercise.name, exact: true }).click();
        if (i !== 10) {
          const load = page.getByLabel('Carga 1 (kg)', { exact: true }).filter({ visible: true }).last();
          await load.fill('12,5'); await load.blur(); await expect(page.getByText('Carga salva.', { exact: true }).filter({ visible: true }).last()).toBeVisible();
        }
      }
      for (let set = 0; set < (i < 4 ? 1 : 3); set++) {
        const before = (await (await page.request.get(base + `/api/me/workouts/${workout.id}/execution`)).json()).progress[item.id];
        await page.getByRole('button', { name: new RegExp('^Registrar série de ' + item.exercise.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ':') }).click();
        await expect.poll(async () => JSON.stringify((await (await page.request.get(base + `/api/me/workouts/${workout.id}/execution`)).json()).progress[item.id])).not.toBe(JSON.stringify(before));
        if (i < 4) await expect(page.getByRole('timer')).toHaveCount(0);
        else if (i !== 10 || set < 2) {
          await expect(page.getByRole('timer')).toHaveAttribute('aria-label', i !== 10 && set === 2 ? `Descanso: 01:${i <= 6 ? '30' : '00'}` : 'Descanso: 01:00');
        }
        await page.clock.fastForward(91000);
      }
    }
    await expect(page.getByText('Todas as séries realizadas', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Adicionar feedback (opcional)' }).click();
    await page.getByLabel('Feedback ao professor (opcional)', { exact: true }).fill('Execução integrada de teste.');
    await page.getByRole('button', { name: 'Finalizar treino', exact: true }).click();
    await expect(page.getByText('Treino concluído!', { exact: true })).toBeVisible();
    expect(await db.workoutCompletion.count({ where: { workoutId: workout.id } })).toBe(23);
  }
  await page.goto(base);
  const calendar = await (await page.request.get(base + '/api/me/workout-calendar?month=' + brazilToday().slice(0, 7))).json();
  await expect(page.getByTestId('student-month-total')).toHaveText(String(calendar.total));
  await shot('calendar');
  expect(errors).toEqual([]);
});
