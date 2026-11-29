import { test, expect } from '@playwright/test';
import { randomBytes, createHash } from 'node:crypto';
import { createDb } from '../../../server/db';
import { brazilToday } from '../../../shared/notifications';
const enabled = process.env.RONALDO_LOCAL_REVIEW === '1', db = createDb(), base = 'http://localhost:3003';
let token: string, accountId: string, plan: any;
test.beforeAll(async () => { if (!enabled) return; plan = await db.workoutPlan.findFirstOrThrow({ where: { id: { startsWith: 'abc_test_' },student: { name: 'Ronaldo',linkStatus: 'active' } },include: { student: true,workouts: { where: { deletedAt: null },orderBy: { orderIndex: 'asc' } } } }); accountId = plan.student.accountId; token = randomBytes(32).toString('hex'); await db.session.create({ data: { id: createHash('sha256').update(token).digest('hex'),userId: accountId,expiresAt: new Date(Date.now()+600000) } }); });
test.afterAll(async () => { if (token) await db.session.deleteMany({ where: { id: createHash('sha256').update(token).digest('hex') } }); await db.$disconnect(); });
for (const theme of ['dark','light']) test(`Ronaldo local: calendário e sequência preservados ${theme}`,async ({ page,context }) => {
  test.skip(!enabled,'Revisão local somente quando solicitada por RONALDO_LOCAL_REVIEW=1.');
  await context.addCookies([{ name: 'tapago_session',value: token,url: base,httpOnly: true,sameSite: 'Lax' }]); await page.addInitScript(value => localStorage.setItem('tapago.theme',value),theme); await page.setViewportSize({ width: 390,height: 844 });
  const before = await db.workoutCompletion.count(); await page.goto(base);
  const calendar = await (await page.request.get(base+'/api/me/workout-calendar?month='+brazilToday().slice(0,7))).json();
  await expect(page.getByTestId('student-month-total')).toHaveText(String(calendar.total)); await page.screenshot({ path: `data/student-session-ronaldo-home-${theme}.png` });
  const recommendation = await (await page.request.get(base+'/api/me/workout-recommendation')).json(); expect(recommendation.recommendations.find((p: any) => p.planId === plan.id).workout.id).toBe(plan.workouts[1].id);
  await page.getByRole('button',{ name: /^13\/11\/2026,/ }).click(); await expect(page.getByText('3 atividades realizadas')).toBeVisible(); await page.getByRole('button',{ name: 'Consultar sessão Alongamento — FICTÍCIO' }).scrollIntoViewIfNeeded(); await page.screenshot({ path: `data/student-session-ronaldo-day-${theme}.png` });
  await page.goto(`${base}/treinos?rotina=${plan.id}&treino=${plan.workouts[1].id}`); await expect(page.getByRole('button',{ name: 'Iniciar treino',exact: true })).toBeVisible(); await page.screenshot({ path: `data/student-session-ronaldo-before-start-${theme}.png` });
  expect(await db.workoutCompletion.count()).toBe(before);
});
