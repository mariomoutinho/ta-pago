import { test, expect } from '@playwright/test';
import { mkdtempSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import type { Server } from 'node:http';
import { createDb } from '../../../server/db';
import { randomBytes, scryptSync } from 'node:crypto';
import { createTestApp, provisionPersonal, authorizeFixtureAdmin } from '../fixtures';
import { INITIAL_PASSWORD_PREFIX } from '../../../shared/password';

const folder = mkdtempSync(path.join(tmpdir(), 'tapago-login-')), url = `file:${folder}/test.db`, db = createDb(url), base = 'http://127.0.0.1:3251';
process.env.PERSONAL_APP_ORIGINS = base;
process.env.PERSONAL_ENROLLMENT_ORIGIN = base;
const headers = { 'X-Requested-With': 'TaPago' }, pass = 'Senha Sintética 123';
const fixtureHash = (value: string) => { const salt = randomBytes(16).toString('hex'); return salt + ':' + scryptSync(value, salt, 64).toString('hex'); };
let server: Server;
test.beforeAll(async () => {
  writeFileSync(path.join(folder, 'test.db'), '');
  execFileSync(process.execPath, [path.resolve('node_modules/prisma/build/index.js'), 'migrate', 'deploy'], { env: { ...process.env, PERSONAL_DATABASE_URL: url }, stdio: 'pipe' });
  const teacher = await provisionPersonal(db, { name: 'Professor de revisão', email: 'teacher-login@example.test', password: pass });
  const admin = await provisionPersonal(db, { name: 'Administrador de revisão', email: 'admin-login@example.test', password: pass }); authorizeFixtureAdmin(admin.id);
  await db.user.create({ data: { name: 'Aluno de revisão', email: 'student-login@example.test', role: 'student', passwordHash: fixtureHash(pass) } });
  const pin = await db.user.create({ data: { name: 'Primeiro acesso', email: 'pin-login@example.test', role: 'student', passwordHash: INITIAL_PASSWORD_PREFIX + fixtureHash('4827') } });
  await db.student.create({ data: { personalId: teacher.id, accountId: pin.id, name: 'Primeiro acesso', email: pin.email, linkStatus: 'active', mainGoal: '', startDate: '2026-12-01' } });
  server = createTestApp(db).listen(3251, '127.0.0.1');
  mkdirSync('data/login-review', { recursive: true });
});
test.afterAll(async () => { await new Promise<void>(resolve => server.close(() => resolve())); await db.$disconnect(); rmSync(folder, { recursive: true, force: true }); });

for (const theme of ['dark', 'light']) test(`login Google: senha sem restrição visual e início pelo botão em ${theme}`, async ({ page }) => {
  await page.addInitScript(value => localStorage.setItem('tapago.theme', value), theme);
  await page.route('**/api/auth/google/settings', route => route.fulfill({ json: { enabled: true } }));
  await page.route('**/api/auth/google/start?*', route => route.fulfill({ contentType: 'text/html; charset=utf-8', body: '<p>Autorização Google simulada</p>' }));
  await page.goto(base+'/entrar');
  await expect(page.getByText('Digite sua senha.',{exact:true})).toBeVisible();
  await expect(page.getByText(/4 dígitos/)).toHaveCount(0);
  const button = page.getByRole('button',{name:'Continuar com Google',exact:true});
  await expect(button).toBeVisible();
  for (const width of [320,390,1440]) {
    await page.setViewportSize({width,height:900});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  }
  await page.setViewportSize({width:390,height:844});
  await button.scrollIntoViewIfNeeded();
  await page.screenshot({path:`data/login-review/google-${theme}.png`,animations:'disabled'});
  const started = page.waitForRequest(request => new URL(request.url()).pathname === '/api/auth/google/start');
  await button.click();
  const target = new URL((await started).url());
  expect(target.searchParams.get('returnTo')).toBe('/');
  await expect(page.getByText('Autorização Google simulada',{exact:true})).toBeVisible();
});
test('login Google fica oculto sem configuração e informa cancelamento sem expor detalhes', async ({ page }) => {
  await page.route('**/api/auth/google/settings', route => route.fulfill({ json: { enabled: false } }));
  await page.goto(base+'/entrar?googleError=1');
  await expect(page.getByText('Não foi possível entrar com Google. Tente novamente ou use sua senha.',{exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'Continuar com Google',exact:true})).toHaveCount(0);
});

for (const theme of ['dark', 'light']) test(`login: composição, contas lembradas e responsividade ${theme}`, async ({ page }) => {
  test.setTimeout(180000);
  await page.addInitScript(theme => localStorage.setItem('tapago.theme', theme), theme);
  await page.goto(base + '/entrar');
  await page.getByRole('button', { name: 'Pausar mensagens', exact: true }).click();
  const email = page.getByLabel('E-mail', { exact: true }), password = page.getByLabel('Senha', { exact: true });
  await expect(email).toHaveAttribute('autocomplete', 'username'); await expect(password).toHaveAttribute('autocomplete', 'current-password');
  await expect(page.getByText('Presença. Evolução. Resultado.', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Esqueceu sua senha?' })).toHaveCount(0);
  for (const [width, height] of [[1648, 928], [1366, 768], [1920, 1080], [1280, 720], [1440, 900], [390, 844], [320, 640], [768, 1000]]) {
    await page.setViewportSize({ width, height });
    await expect.poll(async () => (await page.getByTestId('login-hero-card').boundingBox())!.height).toBeLessThan(width >= 1000 ? 400 : 280);
    await page.evaluate(() => document.querySelectorAll('div').forEach(el => { if (el.scrollTop) el.scrollTop = 0; }));
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), { message: `Sem overflow em ${width}` }).toBe(true);
    await expect(page.getByTestId('login-dumbbell-art')).toBeVisible();
    await page.screenshot({ path: `data/login-review/${theme}-${width}.png` });
    if (width < 500) await page.screenshot({ path: `data/login-review/${theme}-${width}-full.png`, fullPage: true });
  }
  await page.setViewportSize({ width: 1648, height: 928 });
  await page.getByTestId('login-hero-card').screenshot({ path: `data/login-review/${theme}-hero.png` });
  await page.getByRole('tab', { name: 'Mostrar mensagem 2 de 3' }).click();
  await expect(page.getByRole('tab', { name: 'Mostrar mensagem 2 de 3' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByText('Alunos, treinos\ne avaliações.', { exact: true })).toBeVisible();
  await page.getByRole('tab', { name: 'Mostrar mensagem 1 de 3' }).click();
  await page.evaluate(() => localStorage.setItem('tapago.login.emails.v1', JSON.stringify(['teacher-login@example.test', 'student-login@example.test'])));
  await page.reload();
  await page.getByRole('button', { name: 'Selecionar conta lembrada' }).click();
  await page.screenshot({ path: `data/login-review/${theme}-remembered.png` });
  await page.getByRole('button', { name: 'Usar acesso teacher-login@example.test', exact: true }).click();
  await expect(email).toHaveValue('teacher-login@example.test');
  await password.fill('Senha incorreta'); await page.getByRole('button', { name: 'Mostrar senha', exact: true }).click();
  await expect(password).toHaveJSProperty('type', 'text'); await expect(password).toHaveValue('Senha incorreta');
  await page.getByRole('button', { name: 'Ocultar senha', exact: true }).click();
  await password.focus(); await page.screenshot({ path: `data/login-review/${theme}-password-focus.png` });
  await page.getByRole('button', { name: 'Entrar', exact: true }).click(); await expect(page.getByRole('alert')).toBeVisible();
  await page.screenshot({ path: `data/login-review/${theme}-error.png` });
  await page.getByRole('button', { name: 'Selecionar conta lembrada' }).click();
  await page.getByRole('button', { name: 'Esquecer e-mail teacher-login@example.test', exact: true }).click();
  await expect(email).toHaveValue(''); await expect(password).toHaveValue('');
  await page.getByRole('button', { name: 'Esquecer e-mail student-login@example.test', exact: true }).click();
  await expect(page.getByText('Contas lembradas neste dispositivo')).toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 420 }); await password.focus();
  await page.getByRole('button', { name: 'Entrar', exact: true }).scrollIntoViewIfNeeded();
  await expect(page.getByRole('button', { name: 'Entrar', exact: true })).toBeInViewport();
});

for (const [kind, role] of [['teacher', 'personal'], ['admin', 'personal'], ['student', 'student'], ['pin', 'student']] as const) test(`login preserva autenticação e redirecionamento: ${kind}`, async ({ page }) => {
  await page.goto(base + '/entrar');
  await page.getByLabel('E-mail', { exact: true }).fill(`${kind}-login@example.test`);
  await page.getByLabel('Senha', { exact: true }).fill(kind === 'pin' ? '4827' : pass);
  await page.getByLabel('Senha', { exact: true }).press('Enter');
  await expect(page).not.toHaveURL(/\/entrar$/);
  const status = await (await page.request.get(base + '/api/auth/status')).json();
  expect(status.user.role).toBe(role); expect(status.user.isAdmin).toBe(kind === 'admin');
  if (kind === 'pin') await expect(page.getByText('Seu primeiro acesso', { exact: true })).toBeVisible();
});

test('login: criação de aluno, submissão única e armazenamento seguro web', async ({ page }) => {
  await page.addInitScript(() => {
    const memory = window as unknown as { saved: unknown[] }; memory.saved = [];
    Object.defineProperty(window, 'PasswordCredential', { configurable: true, value: class { id: string; password: string; type = 'password'; constructor(data: { id: string; password: string }) { this.id = data.id; this.password = data.password; } } });
    Object.defineProperty(navigator, 'credentials', { configurable: true, value: { store: async (value: unknown) => { memory.saved.push(value); return value; }, get: async () => null } });
  });
  await page.goto(base + '/entrar'); await page.getByRole('button', { name: 'Criar minha conta', exact: true }).click();
  await expect(page.getByLabel('Senha', { exact: true })).toHaveAttribute('autocomplete', 'new-password');
  await page.getByLabel('Seu nome', { exact: true }).fill('Aluno Cadastro Sintético');
  await page.getByLabel('E-mail', { exact: true }).fill('signup-login@example.test');
  await page.getByLabel('Senha', { exact: true }).fill(pass); await page.getByRole('button', { name: 'Criar conta', exact: true }).click();
  await expect(page).not.toHaveURL(/\/entrar$/); expect((await (await page.request.get(base + '/api/auth/status')).json()).user.role).toBe('student');
  await page.request.post(base + '/api/auth/logout', { headers, data: {} }); await page.goto(base + '/entrar');
  await page.getByLabel('E-mail', { exact: true }).fill('student-login@example.test'); await page.getByLabel('Senha', { exact: true }).fill(pass);
  await page.getByRole('checkbox', { name: 'Lembrar e-mail e senha' }).click();
  let release!: () => void, requests = 0;
  const gate = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/api/auth/login', async route => { requests++; await gate; await route.continue(); });
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Aguarde…', exact: true })).toBeDisabled();
  await page.locator('form').evaluate(form => { form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
  await page.screenshot({ path: 'data/login-review/loading.png' }); release();
  await expect(page).not.toHaveURL(/\/entrar$/); expect(requests).toBe(1);
  const storage = await page.evaluate(() => ({ local: JSON.stringify(localStorage), session: JSON.stringify(sessionStorage) }));
  expect(storage.local).toContain('student-login@example.test'); expect(storage.local).not.toContain(pass); expect(storage.session).not.toContain(pass);
});

test('login respeita movimento reduzido e preserva navegação manual do carrossel', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); await page.goto(base + '/entrar');
  await expect(page.getByRole('button', { name: 'Pausar mensagens' })).toHaveCount(0);
  await page.getByRole('tab', { name: 'Mostrar mensagem 3 de 3' }).click();
  await expect(page.getByRole('tab', { name: 'Mostrar mensagem 3 de 3' })).toHaveAttribute('aria-selected', 'true');
});
