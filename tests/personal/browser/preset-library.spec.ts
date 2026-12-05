import { test, expect } from '@playwright/test';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import type { Server } from 'node:http';
import { createDb } from '../../../server/db';
import { createTestApp, provisionBrowserPersonal, authorizeFixtureAdmin } from '../fixtures';

const folder = mkdtempSync(path.join(tmpdir(), 'tapago-presets-ui-')), url = `file:${folder}/test.db`, db = createDb(url);
const base = 'http://127.0.0.1:3225', headers = { 'X-Requested-With': 'TaPago' };
let server: Server;
test.beforeEach(async ({ page }) => {
  await page.addLocatorHandler(page.getByRole('button', { name: 'Agora não', exact: true }), async locator => { await locator.click(); });
});
test.beforeAll(async () => {
  writeFileSync(path.join(folder, 'test.db'), '');
  execFileSync(process.execPath, [path.resolve('node_modules/prisma/build/index.js'), 'migrate', 'deploy'], { env: { ...process.env, PERSONAL_DATABASE_URL: url }, stdio: 'pipe' });
  process.env.PERSONAL_APP_ORIGINS = base;
  server = createTestApp(db).listen(3225, '127.0.0.1');
});
test.afterAll(async () => { await new Promise<void>(resolve => server.close(() => resolve())); await db.$disconnect(); rmSync(folder, { recursive: true, force: true }); });
async function login(page: import('@playwright/test').Page, suffix: string, admin = false) {
  const response = await provisionBrowserPersonal(db, page.request, base, { headers, data: { name: 'Profissional Presets', email: `preset-${suffix}@example.test`, password: 'senha-sintetica-12345', role: 'personal' } });
  if (admin) authorizeFixtureAdmin((await response.json()).user.id);
}
for (const theme of ['light', 'dark']) test(`biblioteca de presets responsiva e detalhada em ${theme}`, async ({ page }) => {
  test.setTimeout(180000);
  await page.addInitScript(value => localStorage.setItem('tapago.theme', value), theme);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await login(page, theme, theme === 'dark');
  const entries = [
    { name: 'Isometria 30-45', series: [{ type: 'repetitions-time', sets: 3, repetitions: '1', durationSeconds: 30, durationSecondsMax: 45 }] },
    { name: '3 vezes de 8 a 12', series: [{ sets: 3, repetitions: '8-12', restSeconds: 60 }] },
    { name: 'Pirâmide progressiva', series: [12, 10, 8, 6].map((repetitions, index) => ({ sets: 1, repetitions: String(repetitions), restSeconds: index * 30, load: index * 5 })) },
    { name: 'Um nome extenso para uma configuração de treino que precisa permanecer legível em qualquer tela do aplicativo', series: [{ type: 'running', sets: 1, repetitions: '', durationSeconds: 600, distance: 2.5, speed: 15, restSeconds: 0 }] },
  ];
  for (const data of [...entries].reverse()) expect((await page.request.post(base + '/api/prescription-presets', { headers, data })).ok()).toBe(true);
  await page.goto(base + '/presets');
  const cards = page.getByTestId('preset-card'), first = cards.filter({ hasText: entries[0].name });
  await expect(cards).toHaveCount(9);
  await expect(page.getByText('Preset salvo.', { exact: true })).toHaveCount(0);
  await expect(first.getByText('1 linha de séries', { exact: true })).toBeVisible();
  await expect(first.getByText('3', { exact: true })).toBeVisible();
  await expect(first.getByText('Duração', { exact: true })).toBeVisible();
  await expect(first.getByText('30–45 s', { exact: true })).toBeVisible();
  await expect(first.getByText('Repetições e tempo', { exact: true })).toBeVisible();
  const pyramid = cards.filter({ hasText: 'Pirâmide progressiva' });
  await expect(pyramid.getByText('4 linhas de séries', { exact: true })).toBeVisible();
  await expect(pyramid.getByText('4', { exact: true })).toBeVisible();
  await expect(pyramid.getByText('12 / 10 / 8 / 6', { exact: true })).toBeVisible();
  await pyramid.getByRole('button', { name: 'Expandir preset Pirâmide progressiva', exact: true }).click();
  await expect(pyramid.getByText('Configuração 4', { exact: true })).toBeVisible();
  await expect(pyramid.getByTestId('preset-details').getByText('15 kg', { exact: true })).toBeVisible();
  await expect(pyramid.getByRole('button', { name: 'Recolher preset Pirâmide progressiva' })).toHaveAttribute('aria-expanded', 'true');
  await pyramid.getByRole('button', { name: 'Recolher preset Pirâmide progressiva' }).click();
  await first.getByRole('button', { name: 'Expandir preset Isometria 30-45' }).focus();
  await page.keyboard.press('Enter');
  await expect(first.getByTestId('preset-details')).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(first.getByTestId('preset-details')).toHaveCount(0);
  await first.getByRole('button', { name: 'Editar preset Isometria 30-45' }).hover();
  await expect(first.getByRole('tooltip', { name: 'Editar preset', exact: true })).toBeVisible();
  await page.getByText('Seus presets', { exact: true }).click();
  await page.mouse.move(0, 0);
  for (const width of [1920, 1440, 1366, 1280, 1024, 768, 390]) {
    await page.setViewportSize({ width, height: 1000 });
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    for (const card of await cards.all()) {
      expect(await card.evaluate(node => node.scrollWidth <= node.clientWidth + 1)).toBe(true);
      await expect(card.getByTestId('preset-metric')).toHaveCount(4);
    }
    await first.scrollIntoViewIfNeeded();
    await page.screenshot({ path: `data/presets-${theme}-${width}.png`, animations: 'disabled' });
  }
  await page.setViewportSize({ width: 1440, height: 1000 });
  await first.scrollIntoViewIfNeeded();
  expect((await first.boundingBox())!.height).toBeLessThanOrEqual(110);
  await page.getByLabel('Buscar presets', { exact: true }).fill('3');
  await expect(cards.filter({ hasText: 'Isometria' })).toHaveCount(1);
  await expect(page.getByRole('button', { name: 'Personalizar preset 3/8', exact: true })).toBeVisible();
  await page.getByLabel('Buscar presets', { exact: true }).fill('nenhum-resultado-sintético');
  await expect(cards).toHaveCount(0);
  await expect(page.getByText('Nenhum preset padrão encontrado', { exact: true })).toBeVisible();
  await page.getByLabel('Buscar presets', { exact: true }).fill('');
  await expect(cards).toHaveCount(9);
  await expect(page.getByRole('button', { name: /^Editar preset default/ })).toHaveCount(0);
  await page.getByRole('button', { name: theme === 'light' ? 'Ativar tema escuro' : 'Ativar tema claro', exact: true }).click();
  await expect(page.getByRole('button', { name: theme === 'light' ? 'Ativar tema claro' : 'Ativar tema escuro', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Recolher menu lateral', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Expandir menu lateral', exact: true })).toBeVisible();
});

test('criação, edição, cópia, confirmação e falhas preservam presets e prescrições', async ({ page }) => {
  await login(page, 'crud');
  await page.goto(base + '/presets');
  await expect(page.getByText('Você ainda não possui presets personalizados.', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Criar preset', exact: true }).click();
  await page.getByLabel('Nome do preset', { exact: true }).fill('Preset de teste');
  await page.getByLabel('Série/repetições 1', { exact: true }).fill('3/8-12');
  await page.getByLabel('Intervalo 1', { exact: true }).fill('0');
  await page.route('**/api/prescription-presets', route => route.request().method() === 'POST' ? route.fulfill({ status: 500, json: { error: 'Falha sintética ao salvar' } }) : route.continue());
  await page.getByRole('button', { name: 'Salvar preset', exact: true }).click();
  await expect(page.getByText('Falha sintética ao salvar', { exact: true })).toBeVisible();
  await page.unroute('**/api/prescription-presets');
  await page.getByRole('button', { name: 'Salvar preset', exact: true }).click();
  await expect(page.getByText('Preset salvo.', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Fechar mensagem de sucesso' }).click();
  await expect(page.getByText('Preset salvo.', { exact: true })).toHaveCount(0);
  const card = page.getByTestId('preset-card').filter({ hasText: 'Preset de teste' });
  await expect(card.getByText('Sem descanso', { exact: true })).toBeVisible();
  const saved = (await (await page.request.get(base + '/api/prescription-presets')).json())[0];
  const exercise = await (await page.request.post(base + '/api/exercises', { headers, data: { name: 'Exercício sintético', category: 'Musculação', muscleGroup: 'Peitoral' } })).json();
  const template = await (await page.request.post(base + '/api/workout-templates', { headers, data: { name: 'Cópia prescrita', exercises: [{ exerciseId: exercise.id, series: saved.series }] } })).json();
  const before = (await (await page.request.get(base + '/api/workout-templates')).json()).find((item: { id: string }) => item.id === template.id);
  await page.getByRole('button', { name: 'Editar preset Preset de teste', exact: true }).click();
  await page.getByLabel('Nome do preset', { exact: true }).fill('Preset editado');
  await page.getByLabel('Série/repetições 1', { exact: true }).fill('5/15');
  await page.getByRole('button', { name: 'Salvar preset', exact: true }).click();
  await page.getByRole('button', { name: 'Excluir preset Preset editado', exact: true }).click();
  await expect(page.getByText('As prescrições existentes serão preservadas.', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Cancelar', exact: true }).click();
  await expect(page.getByText('Preset editado', { exact: true })).toBeVisible();
  await page.route('**/api/prescription-presets/*', route => route.fulfill({ status: 500, json: { error: 'Falha sintética ao excluir' } }));
  await page.getByRole('button', { name: 'Excluir preset Preset editado', exact: true }).click();
  await page.getByRole('button', { name: 'Confirmar', exact: true }).click();
  await expect(page.getByText('Falha sintética ao excluir', { exact: true })).toBeVisible();
  await page.unroute('**/api/prescription-presets/*');
  await page.getByRole('button', { name: 'Confirmar', exact: true }).click();
  await expect(page.getByText('Preset excluído.', { exact: true })).toBeVisible();
  const templates = await (await page.request.get(base + '/api/workout-templates')).json();
  expect(templates.find((item: { id: string }) => item.id === template.id).exercises).toEqual(before.exercises);
  await page.getByRole('button', { name: 'Personalizar preset 3/8', exact: true }).click();
  await page.getByLabel('Nome do preset', { exact: true }).fill('Cópia do padrão');
  await page.getByRole('button', { name: 'Salvar preset', exact: true }).click();
  await expect(page.getByText('Cópia do padrão', { exact: true })).toBeVisible();
  expect((await (await page.request.get(base + '/api/prescription-presets')).json())).toHaveLength(1);
});

test('carregamento, erro e nova tentativa não ocultam modelos padrão', async ({ page }) => {
  await login(page, 'load');
  await page.route('**/api/prescription-presets', async route => { await new Promise(resolve => setTimeout(resolve, 700)); await route.fulfill({ status: 500, json: { error: 'Falha sintética de carregamento' } }); });
  await page.goto(base + '/presets');
  await expect(page.getByText('Carregando presets…', { exact: true })).toBeVisible();
  await expect(page.getByText('Falha sintética de carregamento', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Personalizar preset 3/8', exact: true })).toBeVisible();
  await page.unroute('**/api/prescription-presets');
  await page.getByRole('button', { name: 'Tentar novamente', exact: true }).click();
  await expect(page.getByText('Você ainda não possui presets personalizados.', { exact: true })).toBeVisible();
});
