import { test, expect } from '@playwright/test';
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import type { Server } from 'node:http';
import { createDb } from '../../../server/db';
import { createTestApp } from '../fixtures';

const folder = mkdtempSync(path.join(tmpdir(), 'tapago-daily-design-'));
const url = `file:${folder}/test.db`, db = createDb(url);
const base = 'http://127.0.0.1:3217', headers = { 'X-Requested-With': 'TaPago' };
let server: Server;
test.beforeAll(async () => {
  writeFileSync(path.join(folder, 'test.db'), '');
  execFileSync(process.execPath, [path.resolve('node_modules/prisma/build/index.js'), 'migrate', 'deploy'], { env: { ...process.env, PERSONAL_DATABASE_URL: url }, stdio: 'pipe' });
  process.env.PERSONAL_APP_ORIGINS = base;
  server = createTestApp(db, () => +new Date('2026-12-03T18:00:00Z')).listen(3217, '127.0.0.1');
});
test.afterAll(async () => {
  await new Promise<void>(resolve => server.close(() => resolve()));
  await db.$disconnect();
  if (!path.resolve(folder).startsWith(path.resolve(tmpdir()) + path.sep)) throw Error('Diretório de teste inválido');
  rmSync(folder, { recursive: true, force: true });
});

for (const theme of ['dark', 'light'] as const) test(`atividades do dia: redesign, responsividade e ações ${theme}`, async ({ page }) => {
  test.setTimeout(90000);
  await page.clock.setFixedTime(new Date('2026-12-03T18:00:00Z'));
  await page.emulateMedia({ colorScheme: theme });
  await page.setViewportSize({ width: 393, height: 852 });
  expect((await page.request.post(base + '/api/auth/register', { headers, data: { name: 'Atleta de teste', email: `daily-design-${theme}@example.test`, password: 'teste123', role: 'student' } })).status()).toBe(201);
  const names = ['Corrida na praia', 'Dança', 'Caminhada com um nome bastante extenso para verificar alinhamento e quebra de linha'];
  const modalities = ['Corrida', 'Dança', 'Caminhada'];
  const sessions: string[] = [];
  for (let i = 0; i < names.length; i++) {
    const response = await page.request.post(base + '/api/me/training-sessions', { headers, data: { requestId: `daily-design-${theme}-${i}`, name: names[i], modality: modalities[i], startedAt: `2026-12-01T${11 + i}:00:00Z`, durationSeconds: 1800 } });
    expect(response.status()).toBe(200); sessions.push((await response.json()).id);
  }
  expect((await page.request.post(base + `/api/me/training-sessions/${sessions[0]}/photos`, { headers, data: { requestId: `daily-photo-${theme}`, image: 'data:image/jpeg;base64,' + readFileSync('assets/demo-social/lucas.jpg').toString('base64'), thumbnail: 'data:image/jpeg;base64,' + readFileSync('assets/demo-social/lucas-thumb.jpg').toString('base64') } })).status()).toBe(200);
  await page.goto(base + '/perfil');
  const calendar = page.getByTestId('student-calendar');
  const day = () => calendar.getByRole('button', { name: /^01\/12\/2026, / });
  await day().click();
  const panel = page.getByTestId('dialog-panel');
  await expect(panel.getByText('terça-feira, 01/12/2026', { exact: true })).toBeVisible();
  await expect(panel.getByText('3 atividades realizadas', { exact: true })).toBeVisible();
  await expect(panel.getByTestId('daily-activity-card')).toHaveCount(3);
  await expect(panel.getByRole('img', { name: 'Foto de Corrida na praia', exact: true })).toBeVisible();
  await expect(panel.getByText('08:00 · 30 min', { exact: true })).toBeVisible();
  expect(await panel.getByText('›', { exact: true }).count()).toBe(0);
  await page.screenshot({ path: `data/daily-activities-${theme}.png`, animations: 'disabled' });
  const originalColor = await panel.evaluate(el => getComputedStyle(el).backgroundColor);
  await page.emulateMedia({ colorScheme: theme === 'dark' ? 'light' : 'dark' });
  await expect.poll(() => panel.evaluate(el => getComputedStyle(el).backgroundColor)).not.toBe(originalColor);
  await expect(panel.getByText('3 atividades realizadas', { exact: true })).toBeVisible();
  await page.emulateMedia({ colorScheme: theme });
  await panel.getByRole('button', { name: 'Consultar sessão Corrida na praia', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Editar atividade', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Adicionar fotografia', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Excluir atividade do calendário', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Fechar histórico', exact: true }).click();
  await panel.getByRole('button', { name: 'Registrar mais atividades', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Escolher data: 01/12/2026', exact: true })).toBeVisible();
  await page.getByRole('radio', { name: 'Outra atividade', exact: true }).click();
  await page.getByLabel('Nome da atividade', { exact: true }).fill('Novo registro pelo modal');
  await page.getByRole('button', { name: 'Salvar atividade', exact: true }).click();
  await expect(panel.getByText('4 atividades realizadas', { exact: true })).toBeVisible();
  await expect(day()).toHaveAccessibleName(/^01\/12\/2026, 4 treinos concluídos/);
  await page.getByTestId('dialog-backdrop').click({ position: { x: 2, y: 2 } });
  await expect(panel).toHaveCount(0);
  await expect(calendar).toBeVisible();
  // Muitas atividades em uma tela baixa: cabeçalho e ação permanecem fora da rolagem.
  for (let i = 0; i < 12; i++) expect((await page.request.post(base + '/api/me/training-sessions', { headers, data: { requestId: `daily-many-${theme}-${i}`, name: `Atividade extra ${i}`, modality: 'Mobilidade', startedAt: '2026-12-01T15:00:00Z', durationSeconds: 600 } })).status()).toBe(200);
  await page.reload(); await page.setViewportSize({ width: 320, height: 568 }); await day().click();
  await expect(panel.getByTestId('daily-activity-card')).toHaveCount(16);
  await expect(panel.getByRole('button', { name: 'Fechar', exact: true })).toBeVisible();
  await expect(panel.getByRole('button', { name: 'Registrar mais atividades', exact: true })).toBeVisible();
  const box = (await panel.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0); expect(box.x + box.width).toBeLessThanOrEqual(320);
  expect(box.y).toBeGreaterThanOrEqual(0); expect(box.y + box.height).toBeLessThanOrEqual(568);
  expect(await panel.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  await panel.getByRole('button', { name: 'Consultar sessão Atividade extra 11', exact: true }).scrollIntoViewIfNeeded();
  await expect(panel.getByRole('button', { name: 'Fechar', exact: true })).toBeInViewport();
  await expect(panel.getByRole('button', { name: 'Registrar mais atividades', exact: true })).toBeInViewport();
  await page.screenshot({ path: `data/daily-activities-many-${theme}.png`, animations: 'disabled' });
  await panel.getByRole('button', { name: 'Fechar', exact: true }).click();
  await expect(panel).toHaveCount(0);
  // Uma atividade removida enquanto a data está aberta deixa um estado vazio utilizável.
  await page.route('**/api/me/workout-calendar/day?date=2026-12-01', route => route.fulfill({ json: [] }));
  await day().click();
  await expect(panel.getByText('Nenhuma atividade registrada neste dia.', { exact: true })).toBeVisible();
  await expect(panel.getByRole('button', { name: 'Registrar mais atividades', exact: true })).toBeVisible();
});
