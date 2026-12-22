import { test, expect } from "@playwright/test";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import type { Server } from "node:http";
import { createDb } from "../../../server/db";
import { createTestApp as createApp, provisionBrowserPersonal, authorizeFixtureAdmin } from "../fixtures";
import { seed } from "../../../server/seed";
import { brazilToday } from "../../../shared/notifications";
const folder = mkdtempSync(path.join(tmpdir(), "tapago-browser-")),
  url = `file:${folder}/test.db`;
const db = createDb(url);

test('cadastro identifica categoria vazia sem acusar nome preenchido e permite salvar', async ({page}) => {
  const headers={'X-Requested-With':'TaPago'};
  await provisionBrowserPersonal(db,page.request,base,{headers,data:{name:'Professor cadastro',email:'exercise-form-validation@example.test',password:'senha-teste-123',role:'personal'}});
  await page.goto(base+'/exercicios');
  await page.getByRole('button',{name:'Criar exercício',exact:true}).click();
  const name=page.getByLabel('Nome do exercício *',{exact:true});
  await name.fill('Mobilidade de quadril com rotação');
  await page.getByRole('button',{name:'Salvar exercício',exact:true}).click();
  await expect(page.getByText('Informe a categoria do exercício: selecione na lista ou digite uma categoria',{exact:true})).toBeVisible();
  await expect(name).toHaveValue('Mobilidade de quadril com rotação');
  await page.getByLabel('Categoria *',{exact:true}).fill('Mobilidade');
  await page.getByRole('button',{name:'Salvar exercício',exact:true}).click();
  await expect(page.getByText('Exercício salvo.',{exact:true})).toBeVisible();
  const saved=await db.exercise.findFirstOrThrow({where:{name:'Mobilidade de quadril com rotação',owner:{email:'exercise-form-validation@example.test'}}});
  expect(saved.category).toBe('Mobilidade');
});

for (const [theme, typed] of [['light', false], ['dark', true]] as const) test(`bi-set do aluno registra o par com um toque e um descanso em ${theme}`, async ({ page, browser }) => {
  test.setTimeout(120000);
  const headers = { 'X-Requested-With': 'TaPago' }, teacher = await browser.newContext();
  await page.addInitScript(value => localStorage.setItem('tapago.theme', value), theme);
  try {
    await provisionBrowserPersonal(db, teacher.request, base, { headers, data: { name: 'Professor Bi-set', email: `pair-teacher-${theme}@example.test`, password: 'senha-ficticia-12345', role: 'personal' } });
    const student = await (await teacher.request.post(base + '/api/students', { headers, data: { name: 'Aluno Bi-set', mainGoal: '', startDate: '2026-12-01' } })).json();
    await page.request.post(base + '/api/auth/register', { headers, data: { name: 'Aluno Bi-set', email: `pair-student-${theme}@example.test`, password: 'senha-ficticia-12345', role: 'student' } });
    const invitation = await (await teacher.request.post(base + '/api/students/' + student.id + '/invite', { headers })).json();
    expect((await page.request.post(base + '/api/me/claim', { headers, data: { code: invitation.code } })).status()).toBe(200);
    const exercises = [];
    for (const name of ['Supino do par', 'Remada do par']) exercises.push(await (await teacher.request.post(base + '/api/exercises', { headers, data: { name, category: 'Musculação' } })).json());
    const config = { method: 'bi-set', name: 'Bi-set A', sets: 2, restSeconds: 45, internalRestSeconds: 0 };
    const response = await teacher.request.post(base + '/api/students/' + student.id + '/workout-plans', { headers, data: { title: 'Programa Bi-set', objective: 'Força', difficulty: 'Iniciante', startsAt: '2026-12-01', status: 'ativo', workouts: [{ name: 'Treino do par', exercises: exercises.map((exercise,index) => ({ exerciseId: exercise.id, groupId: 'pair', ...(typed ? { combination: config } : {}), series: [{ sets: 2, repetitions: '10', load: 20, restSeconds: index ? 75 : 30 }] })) }] } });
    expect(response.status(), await response.text()).toBe(201); const plan = await response.json(), workout = plan.workouts[0];
    await page.setViewportSize({ width: 390, height: 844 }); await page.goto(base + '/treinos');
    const dismiss=page.getByRole('button',{name:'Agora não',exact:true});if(await dismiss.isVisible())await dismiss.click();
    await page.getByRole('link', { name: 'Abrir rotina Programa Bi-set', exact: true }).click();
    await page.getByRole('button', { name: 'Treino do par', exact: true }).click();
    const card=page.getByTestId('student-execution-exercise'), name='Supino do par + Remada do par';
    const counter=(n:number)=>page.getByRole('button',{name:`Registrar s\u00e9rie de ${name}: ${n} restantes`,exact:true});
    await expect(card.getByText(name,{exact:true})).toBeVisible();
    await card.getByRole('button',{name:'Detalhes de '+name,exact:true}).click();
    await page.getByRole('button',{name:'Iniciar treino',exact:true}).click();await page.getByRole('button',{name:'Usar cronômetro',exact:true}).click();
    await expect(page.getByText('Treino principal',{exact:true})).toBeVisible();
    const progressHeader=page.getByTestId('workout-progress-header');
    await expect(progressHeader.getByText('0%',{exact:true})).toBeVisible();
    for(const width of [320,390,1280]){
      await page.setViewportSize({width,height:844});
      const before=(await progressHeader.boundingBox())!;
      await page.getByTestId('workout-complete-all').scrollIntoViewIfNeeded();
      const after=(await progressHeader.boundingBox())!;
      expect(Math.abs(after.y-before.y)).toBeLessThan(1);
      expect(after.y).toBeGreaterThanOrEqual(0);
      const footer=(await page.getByTestId('workout-complete-all').boundingBox())!;
      expect(footer.y).toBeGreaterThanOrEqual(after.y+after.height);
      expect(after.x).toBeGreaterThanOrEqual(0);expect(after.x+after.width).toBeLessThanOrEqual(width);
    }
    await page.setViewportSize({width:390,height:844});
    await expect(card.getByRole('button',{name:/^Registrar série de /})).toHaveCount(1);
    await counter(2).click();await expect(page.getByRole('timer')).toHaveCount(1);
    const execution=await(await page.request.get(base+'/api/me/workouts/'+workout.id+'/execution')).json();expect(execution.progress[workout.exercises[0].id].completedSets).toEqual([1]);expect(execution.progress[workout.exercises[1].id].pending.next).toEqual([1]);
    await page.getByTestId('pending-set-counter').filter({ visible: true }).first().click();await expect(counter(1)).toBeEnabled();
    await expect(progressHeader.getByText('50%',{exact:true})).toBeVisible();
    await counter(1).click();
    await expect(page.getByRole('timer')).toHaveCount(0);await expect(page.getByRole('button',{name:'Finalizar treino',exact:true})).toBeEnabled();
    await page.getByRole('button',{name:'Rever séries realizadas',exact:true}).click();
    await expect(card.getByRole('button',{name:name+': concluído',exact:true})).toBeVisible();
    expect(await card.locator(':scope > div').first().evaluate(element=>getComputedStyle(element).backgroundColor)).toBe('rgb(198, 61, 8)');
    await card.evaluate(element=>element.scrollIntoView({block:'center'}));
    await page.screenshot({path:`data/biset-restored-${theme}.png`,fullPage:true});
    await expect(progressHeader.getByText('100%',{exact:true})).toBeVisible();
    await page.getByRole('button',{name:'Voltar à rotina',exact:true}).click();
    await expect(progressHeader).not.toBeVisible();
  } finally { await teacher.close(); }
});

for (const theme of ['light', 'dark']) test(`métodos no editor: seleção, configuração, regras e responsividade em ${theme}`, async ({ page }) => {
  test.setTimeout(180000);
  page.on('pageerror', error => console.error('Editor:', error.message));
  await page.addInitScript(value => localStorage.setItem('tapago.theme', value), theme);
  const headers = { 'X-Requested-With': 'TaPago' };
  await provisionBrowserPersonal(db, page.request, base, { headers, data: { name: 'Personal métodos', email: `methods-${theme}@example.test`, role: 'personal', password: 'senha-ficticia-12345' } });
  const exercises = [];
  for (const name of ['Supino Reto com Halteres', 'Supino Inclinado com Halteres', 'Crucifixo Máquina', 'Elevação Frontal']) {
    const response = await page.request.post(base + '/api/exercises', { headers, data: { name, category: 'Musculação', muscleGroup: 'Peito' } }); expect(response.ok()).toBe(true); exercises.push(await response.json());
  }
  const response = await page.request.post(base + '/api/workout-templates', { headers, data: { name: 'Métodos de treino', subtitle: 'Segunda fase: A iniciação', exercises: exercises.map(exercise => ({ exerciseId: exercise.id, series: [{ sets: 3, repetitions: '8-12', load: 20, restSeconds: 60 }] })) } });
  expect(response.ok()).toBe(true); const template = await response.json();
  await page.goto(base + '/treinos-preparados');
  await page.getByRole('button', { name: 'Editar treino Métodos de treino', exact: true }).click();
  for (const width of [320, 360, 390, 430, 768, 1024, 1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 1000 });
    await expect(page.getByRole('checkbox', { name: 'Selecionar Supino Reto com Halteres', exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    if (width === 390) await page.screenshot({ path: `data/training-methods/methods-${theme}-mobile-collapsed.png`, fullPage: true });
  }
  await page.screenshot({ path: `data/training-methods/methods-${theme}-desktop-collapsed.png`, fullPage: true });
  for (const exercise of exercises.slice(0, 2)) await page.getByRole('checkbox', { name: 'Selecionar ' + exercise.name, exact: true }).check();
  await expect(page.getByRole('button', { name: 'Tri-set', exact: true })).toBeDisabled();
  await page.screenshot({ path: `data/training-methods/methods-${theme}-selection.png`, fullPage: true });
  await page.getByRole('button', { name: 'Bi-set', exact: true }).click();
  await page.getByLabel('Nome da combinação', { exact: true }).fill('Bi-set A');
  await page.getByLabel('Descanso após a série combinada (s)', { exact: true }).fill('45');
  await page.screenshot({ path: `data/training-methods/methods-${theme}-desktop-config.png`, fullPage: true });
  await page.getByRole('button', { name: 'Dicas de uso', exact: true }).click();
  await page.screenshot({ path: `data/training-methods/methods-${theme}-desktop-tips.png`, fullPage: true });
  await page.getByRole('button', { name: 'Fechar dicas', exact: true }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: `data/training-methods/methods-${theme}-mobile-config.png`, fullPage: true });
  await page.getByRole('button', { name: 'Salvar combinação', exact: true }).click();
  await page.getByRole('button', { name: 'Detalhes de Supino Reto com Halteres + Supino Inclinado com Halteres', exact: true }).click();
  await page.getByRole('button', { name: 'Regras de Bi-set A', exact: true }).click();
  await expect(page.getByText('Descanso após a série combinada: 45 s.', { exact: true })).toBeVisible();
  await page.screenshot({ path: `data/training-methods/methods-${theme}-mobile-rules.png`, fullPage: true });
  await page.getByRole('button', { name: 'Fechar painel', exact: true }).click();
  await page.getByText('Editar treino', { exact: true }).click();
  for (const width of [320, 390, 768, 1280, 1920]) {
    await page.setViewportSize({ width, height: 1000 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: `data/training-methods/methods-${theme}-expanded-${width}.png`, fullPage: true });
  }
  await page.getByRole('button', { name: 'Detalhes de Supino Reto com Halteres', exact: true }).click();
  await page.getByTestId('combined-exercise-prescription').first().scrollIntoViewIfNeeded();
  await page.screenshot({ path: `data/training-methods/methods-${theme}-desktop-prescription.png`, fullPage: true });
  await page.getByRole('button', { name: 'Salvar treino', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Editar treino Métodos de treino', exact: true })).toBeVisible();
  let saved = (await (await page.request.get(base + '/api/workout-templates')).json()).find((item: { id: string }) => item.id === template.id);
  expect(saved.exercises[0].combination).toMatchObject({ method: 'bi-set', restSeconds: 45, sets: 3 });
  expect(saved.exercises[0].series).toEqual(template.exercises[0].series);
  await page.getByRole('button', { name: 'Editar treino Métodos de treino', exact: true }).click();
  await page.getByRole('button', { name: 'Ações de Crucifixo Máquina', exact: true }).click();
  await page.getByRole('button', { name: 'Configurar drop-set', exact: true }).click();
  await page.getByLabel('Repetições da etapa 2', { exact: true }).fill('8');
  await page.getByLabel('Carga da etapa 2', { exact: true }).fill('15');
  await page.getByLabel('Redução percentual da etapa 2', { exact: true }).fill('25');
  await page.getByRole('button', { name: 'Salvar drop-set', exact: true }).click();
  await page.getByRole('button', { name: 'Preferências do editor', exact: true }).click();
  await page.getByRole('checkbox', { name: 'Exibir dicas automaticamente', exact: true }).check();
  await expect(page.getByRole('checkbox', { name: 'Exibir dicas automaticamente', exact: true })).toBeChecked();
  await page.getByRole('button', { name: 'Concluir', exact: true }).click();
  await page.getByRole('button', { name: 'Salvar treino', exact: true }).click();
  await page.reload();
  saved = (await (await page.request.get(base + '/api/workout-templates')).json()).find((item: { id: string }) => item.id === template.id);
  expect(saved.exercises[2].dropSet.stages[1]).toEqual({ repetitions: '8', load: 15, reductionPercent: 25 });
  expect((await (await page.request.get(base + '/api/editor-preferences')).json()).automaticTips).toBe(true);
});

test('criação direta, tri-set, circuito, duplicação e separação preservam prescrições', async ({ page }) => {
  test.setTimeout(180000);
  const headers = { 'X-Requested-With': 'TaPago' };
  await provisionBrowserPersonal(db, page.request, base, { headers, data: { name: 'Métodos diretos', email: 'direct-methods@example.test', password: 'teste123', role: 'personal' } });
  for (const name of ['Movimento método Alfa', 'Movimento método Beta', 'Movimento método Gama']) {
    expect((await page.request.post(base + '/api/exercises', { headers, data: { name, category: 'Força' } })).ok()).toBe(true);
  }
  await page.request.post(base + '/api/workout-templates', { headers, data: { name: 'Métodos diretos', exercises: [] } });
  await page.goto(base + '/treinos-preparados');
  const edit = () => page.getByRole('button', { name: 'Editar treino Métodos diretos', exact: true }).click();
  await edit(); await page.getByRole('button', { name: 'Criar combinação', exact: true }).click();
  const add = async (name: string) => {
    await page.getByRole('button', { name: 'Adicionar exercício ao grupo', exact: true }).click();
    await page.getByLabel('Buscar exercícios...', { exact: true }).fill(name);
    await page.getByRole('button', { name: 'Adicionar ao treino', exact: true }).click();
    await page.getByLabel('Repetições de ' + name, { exact: true }).fill('10');
    await page.getByLabel('Carga de ' + name, { exact: true }).fill('20');
  };
  await add('Movimento método Alfa'); await add('Movimento método Beta');
  await page.getByLabel('Nome da combinação', { exact: true }).fill('Sequência técnica');
  await page.getByRole('button', { name: 'Salvar combinação', exact: true }).click();
  const groupName = 'Movimento método Alfa + Movimento método Beta';
  await page.getByRole('button', { name: 'Ações de ' + groupName, exact: true }).click();
  await page.getByRole('button', { name: 'Editar combinação', exact: true }).click();
  await page.getByRole('radio', { name: 'Tipo de combinação: Tri-set', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Salvar combinação', exact: true })).toBeDisabled();
  await add('Movimento método Gama');
  await page.getByRole('button', { name: 'Salvar combinação', exact: true }).click();
  const name = groupName + ' + Movimento método Gama';
  await page.getByRole('button', { name: 'Ações de ' + name, exact: true }).click();
  await page.getByRole('button', { name: 'Editar combinação', exact: true }).click();
  await page.getByRole('radio', { name: 'Tipo de combinação: Circuito', exact: true }).click();
  await page.getByLabel('Intervalo entre exercícios (s)', { exact: true }).fill('15');
  await page.getByRole('button', { name: 'Salvar combinação', exact: true }).click();
  await page.getByRole('button', { name: 'Ações de ' + name, exact: true }).click();
  await page.getByRole('button', { name: 'Duplicar combinação', exact: true }).click();
  await page.getByRole('button', { name: 'Salvar treino', exact: true }).click();
  const read = async () => (await (await page.request.get(base + '/api/workout-templates')).json())[0];
  let saved = await read(); expect(saved.exercises).toHaveLength(6);
  expect(new Set(saved.exercises.map((item: { groupId: string }) => item.groupId)).size).toBe(2);
  expect(saved.exercises[0].combination).toMatchObject({ method: 'circuit', internalRestSeconds: 15 });
  await edit();
  await page.getByRole('button', { name: 'Ações de ' + name, exact: true }).first().click();
  await page.getByRole('button', { name: 'Separar exercícios', exact: true }).click();
  await page.getByRole('button', { name: 'Salvar treino', exact: true }).click();
  saved = await read(); expect(saved.exercises).toHaveLength(6);
  expect(saved.exercises.slice(0, 3).every((item: { combination: unknown; groupId: unknown }) => !item.combination && !item.groupId)).toBe(true);
  expect(saved.exercises.every((item: { repetitions: string; load: number }) => item.repetitions === '10' && item.load === 20)).toBe(true);
});

for (const theme of ['light', 'dark']) test(`editor mostra prescrições combinadas e salva comentários em ${theme}`, async ({ page }) => {
  await page.addInitScript(value => localStorage.setItem('tapago.theme', value), theme);
  const headers = { 'X-Requested-With': 'TaPago' };
  await provisionBrowserPersonal(db, page.request, base, { headers, data: { name: 'Editor combinado', email: `combined-editor-${theme}@example.test`, role: 'personal', password: 'senha-ficticia-12345' } });
  const exercises = [];
  for (const name of ['Leg press horizontal', 'Panturrilha no leg press horizontal']) {
    const response = await page.request.post(base + '/api/exercises', { headers, data: { name, muscleGroup: 'Pernas', category: 'Força' } });
    expect(response.ok()).toBe(true); exercises.push(await response.json());
  }
  const prescriptions = exercises.map((exercise, index) => ({ exerciseId: exercise.id, groupId: 'par', series: [{ sets: 3, repetitions: '12', load: 20 + index, restSeconds: 60 }], notes: `Orientação ${index + 1}` }));
  const response = await page.request.post(base + '/api/workout-templates', { headers, data: { name: 'Modelo combinado', exercises: prescriptions } });
  expect(response.ok()).toBe(true);
  const template = await response.json();
  const open = async () => {
    await page.getByRole('button', { name: 'Editar treino Modelo combinado', exact: true }).click();
    await page.getByRole('button', { name: 'Detalhes de Leg press horizontal + Panturrilha no leg press horizontal', exact: true }).click();
    for (const exercise of exercises) await page.getByRole('button', { name: 'Detalhes de ' + exercise.name, exact: true }).click();
  };
  await page.goto(base + '/treinos-preparados'); await open();
  const members = page.getByTestId('combined-exercise-prescription');
  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    for (let index = 0; index < 2; index++) {
      await expect(members.nth(index)).toBeVisible();
      await expect(members.nth(index).getByLabel('Carga 1', { exact: true })).toHaveValue(String(20 + index));
      await expect(members.nth(index).getByLabel('Comentários da prescrição de ' + exercises[index].name, { exact: true })).toHaveValue(`Orientação ${index + 1}`);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: `test-results/combined-editor-${theme}-${width}.png`, fullPage: true });
  }
  const comments = page.getByLabel('Comentários da prescrição de Leg press horizontal', { exact: true });
  await comments.fill('Movimento controlado.\nRespeite o intervalo.');
  const group = page.getByRole('button', { name: 'Detalhes de Leg press horizontal + Panturrilha no leg press horizontal', exact: true });
  await group.click(); await group.click();
  await expect(comments).toHaveValue('Movimento controlado.\nRespeite o intervalo.');
  await page.getByRole('button', { name: 'Salvar treino', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Editar treino Modelo combinado', exact: true })).toBeVisible();
  const saved = (await (await page.request.get(base + '/api/workout-templates')).json()).find((item: { id: string }) => item.id === template.id);
  expect(saved.exercises[0].notes).toBe('Movimento controlado.\nRespeite o intervalo.');
  expect(saved.exercises[1].notes).toBe('Orientação 2');
  expect(saved.exercises.map((item: { series: unknown }) => item.series)).toEqual(template.exercises.map((item: { series: unknown }) => item.series));
  await page.reload(); await open();
  await expect(comments).toHaveValue('Movimento controlado.\nRespeite o intervalo.');
});

for (const theme of ['light', 'dark']) test(`catálogo apresenta prescrições compactas e responsivas em ${theme}`, async ({ page }) => {
  test.setTimeout(180000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.addInitScript(value => localStorage.setItem('tapago.theme', value), theme);
  const headers = { 'X-Requested-With': 'TaPago' };
  await provisionBrowserPersonal(db, page.request, base, { headers, data: { name: 'Personal Catálogo', email: `catalog-summary-${theme}@example.test`, password: 'senha-sintetica-12345', role: 'personal' } });
  const post = async (endpoint: string, data: unknown) => {
    const response = await page.request.post(base + '/api' + endpoint, { headers, data });
    expect(response.ok(), await response.text()).toBe(true); return response.json();
  };
  const names = ['Supino Reto com Halteres', 'Supino Inclinado com Halteres', 'Crucifixo na Máquina', 'Desenvolvimento com Halteres', 'Elevação Lateral', 'Tríceps na Polia', 'Tríceps Francês'];
  const exercises = [];
  for (const name of names) exercises.push(await post('/exercises', { name, muscleGroup: 'Peitoral', category: 'Musculação' }));
  const preset = await post('/prescription-presets', { name: 'Hipertrofia de demonstração', series: [{ sets: 3, repetitions: '8-12', load: 20, restSeconds: 60 }] });
  const prescriptions = exercises.map((exercise, index) => ({ exerciseId: exercise.id, series: [{ sets: index === 4 ? 1 : 3, repetitions: index === 4 ? '15' : '8-12', load: index === 0 ? 20 : null, restSeconds: index === 4 ? 0 : 60 }], notes: index === 0 ? 'Controle o movimento e mantenha a postura.' : '', alternativeExerciseId: index === 0 ? exercises[2].id : null, cadence: index === 0 ? '3-1-1' : '' }));
  const template = await post('/workout-templates', { name: 'Peito Tríceps e Ombro', subtitle: 'Iniciação', instructions: 'Segunda fase: a iniciação. Priorize a execução técnica.', exercises: prescriptions });
  // Alterar ou remover um preset não deve alterar as cópias já prescritas.
  expect((await page.request.put(base + '/api/prescription-presets/' + preset.id, { headers, data: { ...preset, name: 'Preset alterado', series: [{ sets: 5, repetitions: '20', load: 40, restSeconds: 120 }] } })).ok()).toBe(true);
  expect((await page.request.delete(base + '/api/prescription-presets/' + preset.id, { headers })).ok()).toBe(true);
  await page.goto(base + '/treinos-preparados');
  await page.getByRole('button', { name: 'Ver modelo', exact: true }).click();
  const list = page.getByTestId('catalog-exercises'), cards = list.getByTestId('catalog-exercise-card');
  await expect(cards).toHaveCount(7);
  for (let index = 0; index < names.length; index++) {
    await expect(cards.nth(index).getByLabel('Exercício ' + (index + 1), { exact: true })).toBeVisible();
    await expect(cards.nth(index).getByText(names[index], { exact: true })).toBeVisible();
    await expect(cards.nth(index).getByText('Personalizado', { exact: true })).toBeVisible();
  }
  await expect(cards.first().getByText('3 séries', { exact: true })).toBeVisible();
  await expect(cards.first().getByText('8-12 repetições', { exact: true })).toBeVisible();
  await expect(cards.first().getByText('60 s descanso', { exact: true })).toBeVisible();
  await expect(cards.nth(4).getByText('1 série', { exact: true })).toBeVisible();
  await expect(cards.nth(4).getByText('Sem intervalo', { exact: true })).toBeVisible();
  await expect(list.getByText('Controle o movimento e mantenha a postura.', { exact: true })).toHaveCount(0);
  const alignModel = () => page.locator('[data-studio-card="true"]').filter({ hasText: 'Peito Tríceps e Ombro' }).evaluate(node => {
    let parent = node.parentElement;
    while (parent && !(/auto|scroll/.test(getComputedStyle(parent).overflowY) && parent.scrollHeight > parent.clientHeight)) parent = parent.parentElement;
    if (parent) parent.scrollTop += node.getBoundingClientRect().top - 110;
  });
  await alignModel();
  await page.screenshot({ path: `data/catalog-summary-${theme}-collapsed.png`, animations: 'disabled' });
  expect((await cards.first().boundingBox())!.height).toBeGreaterThanOrEqual(56);
  expect((await cards.first().boundingBox())!.height).toBeLessThanOrEqual(68);
  await cards.first().getByRole('button', { name: 'Expandir ' + names[0], exact: true }).click();
  await expect(cards.first().getByText('20 kg', { exact: true })).toBeVisible();
  await expect(cards.first().getByText('3-1-1', { exact: true })).toBeVisible();
  await expect(cards.first().getByText('Controle o movimento e mantenha a postura.', { exact: true })).toBeVisible();
  await expect(cards.first().getByText(/^Alternativa: Crucifixo na Máquina/)).toBeVisible();
  await page.screenshot({ path: `data/catalog-summary-${theme}-expanded.png`, animations: 'disabled' });
  await cards.first().getByRole('button', { name: 'Recolher ' + names[0], exact: true }).click();
  await list.getByRole('button', { name: 'Expandir todos', exact: true }).click();
  await expect(list.getByRole('button', { name: /^Recolher (?!todos)/ })).toHaveCount(7);
  await page.screenshot({ path: `data/catalog-summary-${theme}-all-expanded.png`, animations: 'disabled' });
  // A ação coletiva deve continuar consistente após recolher um membro.
  await cards.first().getByRole('button', { name: 'Recolher ' + names[0], exact: true }).click();
  await list.getByRole('button', { name: 'Expandir todos', exact: true }).click();
  await list.getByRole('button', { name: 'Recolher todos', exact: true }).click();
  for (const [width, height] of [[1280, 720], [1366, 768], [1440, 900], [1694, 896], [1920, 1080], [320, 780], [360, 780], [393, 852], [430, 852]]) {
    await page.setViewportSize({ width, height });
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await expect.poll(async () => cards.first().evaluate(node => node.scrollWidth <= node.clientWidth + 1)).toBe(true);
    if (width >= 1280) await alignModel(); else await cards.first().scrollIntoViewIfNeeded();
    await page.screenshot({ path: `data/catalog-summary-${theme}-${width}.png`, animations: 'disabled' });
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole('button', { name: theme === 'light' ? 'Ativar tema escuro' : 'Ativar tema claro', exact: true }).click();
  await expect(page.getByRole('button', { name: theme === 'light' ? 'Ativar tema claro' : 'Ativar tema escuro', exact: true })).toBeVisible();
  await expect(list.getByRole('button', { name: 'Expandir todos', exact: true })).toBeVisible();
  await page.getByRole('button', { name: theme === 'light' ? 'Ativar tema claro' : 'Ativar tema escuro', exact: true }).click();
  await page.getByRole('button', { name: 'Recolher menu lateral', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Expandir menu lateral', exact: true })).toBeVisible();
  await page.screenshot({ path: `data/catalog-summary-${theme}-sidebar-collapsed.png`, animations: 'disabled' });
  await page.getByRole('button', { name: 'Expandir menu lateral', exact: true }).click();
  const long = await post('/exercises', { name: 'Mobilidade de ombros e rotação torácica com bastão e controle do movimento em toda a amplitude prescrita', muscleGroup: 'Ombros', category: 'Mobilidade' });
  await post('/workout-templates', { name: 'Casos complementares', exercises: [
    { exerciseId: long.id, groupId: 'synthetic-combination', series: [{ type: 'repetitions-time', sets: 2, repetitions: '1', durationSeconds: 30, restSeconds: 0 }], notes: 'Orientação real da combinação.' },
    { exerciseId: exercises[1].id, groupId: 'synthetic-combination', series: [{ sets: 1, repetitions: '10', restSeconds: 0 }] },
    { exerciseId: exercises[2].id, series: [{ type: 'running', sets: 1, repetitions: '', durationSeconds: 600, distance: 2, speed: 12, restSeconds: 0 }] },
    { exerciseId: exercises[3].id, series: [] },
    { exerciseId: exercises[4].id, series: [{ sets: 2, repetitions: '12', load: 10, restSeconds: 30 }, { sets: 1, repetitions: '8', load: 20, restSeconds: 60 }] },
  ] });
  await post('/workout-templates', { name: 'Modelo vazio', exercises: [] });
  await page.reload();
  await page.getByRole('textbox', { name: 'Buscar pastas e treinos', exact: true }).fill('Casos complementares');
  await page.getByRole('button', { name: 'Ver modelo', exact: true }).click();
  await expect(cards).toHaveCount(5); await expect(list.getByTestId('catalog-combined')).toHaveCount(1);
  await expect(cards.first().getByText(long.name, { exact: true })).toBeVisible();
  await expect(cards.nth(2).getByText('600 s execução', { exact: true })).toBeVisible();
  await expect(cards.nth(2).getByText(/séries|repetições/)).toHaveCount(0);
  await list.getByRole('button', { name: 'Expandir todos', exact: true }).click();
  await expect(cards.first().getByText('30 s', { exact: true })).toBeVisible();
  await expect(cards.first().getByText('Orientação real da combinação.', { exact: true })).toBeVisible();
  await expect(cards.nth(2).getByText('2 km', { exact: true })).toBeVisible();
  await expect(cards.nth(4).getByText('Configuração 2', { exact: true })).toBeVisible();
  await page.screenshot({ path: `data/catalog-summary-${theme}-combined.png`, animations: 'disabled' });
  await page.setViewportSize({ width: 393, height: 852 }); await cards.first().scrollIntoViewIfNeeded();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: `data/catalog-summary-${theme}-long-mobile.png`, animations: 'disabled' });
  await page.getByRole('textbox', { name: 'Buscar pastas e treinos', exact: true }).fill('Modelo vazio');
  await page.getByRole('button', { name: 'Ver modelo', exact: true }).click();
  await expect(list.getByText('Este modelo ainda não tem exercícios.', { exact: true })).toBeVisible();
  // Ver modelo em outro cartão não herda a expansão anterior.
  await page.getByRole('textbox', { name: 'Buscar pastas e treinos', exact: true }).fill('Peito Tríceps e Ombro');
  await page.getByRole('button', { name: 'Ver modelo', exact: true }).click();
  await expect(list.getByRole('button', { name: /^Expandir (?!todos)/ })).toHaveCount(7);
  const saved = await (await page.request.get(base + '/api/workout-templates')).json();
  const original = saved.find((value: { id: string }) => value.id === template.id);
  expect(original.exercises[0].series[0]).toMatchObject({ sets: 3, repetitions: '8-12', load: 20, restSeconds: 60 });
  const reordered = await page.request.put(base + '/api/workout-templates/' + template.id + '/order', { headers, data: { revision: original.revision, ids: original.exercises.map((value: { clientId: string }) => value.clientId).reverse() } });
  expect(reordered.ok(), await reordered.text()).toBe(true);
  await page.reload(); await page.getByRole('textbox', { name: 'Buscar pastas e treinos', exact: true }).fill('Peito Tríceps e Ombro');
  await page.getByRole('button', { name: 'Ver modelo', exact: true }).click();
  await expect(cards.first().getByText('Tríceps Francês', { exact: true })).toBeVisible();
  await expect(cards.first().getByLabel('Exercício 1', { exact: true })).toBeVisible();
});

for (const theme of ['light', 'dark']) test(`seletor de presets compacto pesquisa, filtra, expande e adapta em ${theme}`, async ({ page }) => {
  test.setTimeout(150000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.addInitScript(value => localStorage.setItem('tapago.theme', value), theme);
  const headers = { 'X-Requested-With': 'TaPago' };
  await provisionBrowserPersonal(db, page.request, base, { headers, data: { name: 'Personal Presets', email: `preset-dialog-${theme}@example.test`, password: 'senha-sintetica-12345', role: 'personal' } });
  await page.request.post(base + '/api/exercises', { headers, data: { name: 'Supino demonstração de presets', muscleGroup: 'Peitoral', category: 'Musculação' } });
  const timed = await (await page.request.post(base + '/api/prescription-presets', { headers, data: { name: 'Alongamento fictício', series: [{ type: 'repetitions-time', sets: 2, repetitions: '1', durationSeconds: 30, load: null, restSeconds: 0 }] } })).json();
  const personal = await (await page.request.post(base + '/api/prescription-presets', { headers, data: { name: 'Hipertrofia tradicional', series: [{ sets: 3, repetitions: '8-12', load: 10, restSeconds: 60 }], configuration: { rir: 2, rpe: 8, cadence: '3-1-1', notes: 'Controle o movimento.' } } })).json();
  await page.goto(base + '/treinos-preparados');
  await page.getByRole('button', { name: 'Novo treino', exact: true }).click();
  await page.getByLabel('Nome do treino *', { exact: true }).fill('Modelo presets');
  await page.getByRole('button', { name: '+ Adicionar exercício', exact: true }).click();
  const librarySearch = page.getByLabel('Buscar exercícios...', { exact: true });
  await librarySearch.fill('Supino demonstração de presets');
  await page.getByRole('button', { name: 'Favoritar exercício Supino demonstração de presets', exact: true }).click();
  await page.getByRole('button', { name: 'Favoritos', exact: true }).click();
  await page.getByRole('button', { name: 'Grupos musculares', exact: true }).click();
  await page.getByRole('button', { name: 'Peitoral', exact: true }).click();
  await page.getByRole('button', { name: 'Categorias', exact: true }).click();
  await page.getByRole('button', { name: 'Musculação', exact: true }).click();
  const add = page.getByRole('button', { name: 'Adicionar ao treino', exact: true });
  await add.click();
  const dialog = page.getByTestId('dialog-panel'), search = page.getByRole('textbox', { name: 'Buscar preset pelo nome', exact: true });
  await expect(dialog.getByText('Configure a prescrição do exercício.', { exact: true })).toBeVisible();
  await expect(dialog.getByRole('tab', { name: 'Todos', exact: true })).toHaveAttribute('aria-selected', 'true');
  await expect(dialog.getByRole('button', { name: /^Recolher preset / })).toHaveCount(0);
  await expect(dialog.getByRole('button', { name: 'Ver preset', exact: true })).toHaveCount(0);
  const backgroundScroll = () => page.evaluate(() => [...document.querySelectorAll('div')].filter(node => !node.closest('[role="dialog"]') && /auto|scroll/.test(getComputedStyle(node).overflowY)).map(node => node.scrollTop));
  const beforeBackgroundScroll = await backgroundScroll();
  await page.mouse.move(5, 450); await page.mouse.wheel(0, 500);
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  expect(await backgroundScroll()).toEqual(beforeBackgroundScroll);
  await search.focus();
  for (let index = 0; index < 12; index++) { await page.keyboard.press('Tab'); expect(await dialog.evaluate(node => node.contains(document.activeElement))).toBe(true); }
  await page.screenshot({ path: `data/preset-dialog-${theme}-collapsed.png`, animations: 'disabled' });
  await dialog.getByRole('button', { name: 'Expandir preset Hipertrofia tradicional', exact: true }).click();
  const card = page.getByTestId('preset-card-' + personal.id);
  await expect(card.getByText('3 séries · 8-12 repetições · 60 s descanso', { exact: true })).toBeVisible();
  await expect(card.getByText('3-1-1', { exact: true })).toBeVisible();
  await expect(card.getByText('Controle o movimento.', { exact: true })).toBeVisible();
  await page.screenshot({ path: `data/preset-dialog-${theme}-expanded.png`, animations: 'disabled' });
  await dialog.getByRole('button', { name: 'Recolher preset Hipertrofia tradicional', exact: true }).click();
  await expect(card.getByText('Controle o movimento.', { exact: true })).toBeHidden();
  await dialog.getByRole('tab', { name: 'Meus presets', exact: true }).click();
  await expect(dialog.getByRole('button', { name: 'Usar preset 3/8', exact: true })).toHaveCount(0);
  await search.fill('  HIPERTROFIA   TRADICIONAL ');
  await expect(dialog.getByRole('button', { name: /^Usar preset / })).toHaveCount(1);
  await page.screenshot({ path: `data/preset-dialog-${theme}-mine-search.png`, animations: 'disabled' });
  await search.fill('nao existe');
  await expect(dialog.getByText('Nenhum preset encontrado.', { exact: true })).toBeVisible();
  await page.screenshot({ path: `data/preset-dialog-${theme}-empty.png`, animations: 'disabled' });
  await dialog.getByRole('button', { name: 'Limpar pesquisa', exact: true }).click();
  await search.fill('ficticio');
  await expect(page.getByTestId('preset-card-' + timed.id).getByText('2 séries · 1 repetição · 30 s de execução · sem intervalo', { exact: true })).toBeVisible();
  await search.fill(''); await dialog.getByRole('tab', { name: 'Padrão', exact: true }).click();
  await expect(dialog.getByRole('button', { name: 'Usar preset Hipertrofia tradicional', exact: true })).toHaveCount(0);
  await page.screenshot({ path: `data/preset-dialog-${theme}-default.png`, animations: 'disabled' });
  await dialog.getByRole('tab', { name: 'Todos', exact: true }).click();
  for (const [width, height] of [[1280, 720], [1366, 768], [1440, 900], [1728, 900], [1920, 1080], [320, 780], [360, 780], [393, 852], [430, 852]]) {
    await page.setViewportSize({ width, height });
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await expect.poll(async () => (await dialog.boundingBox())!.height).toBeLessThanOrEqual(height * 0.88 + 2);
    const bounds = (await dialog.boundingBox())!; expect(bounds.width).toBeLessThanOrEqual(720);
    const footer = (await dialog.getByRole('button', { name: 'Adicionar sem preset', exact: true }).boundingBox())!;
    expect(footer.y + footer.height).toBeLessThanOrEqual(height);
    await page.screenshot({ path: `data/preset-dialog-${theme}-${width}.png`, animations: 'disabled' });
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await dialog.getByRole('button', { name: 'Fechar Escolha um preset', exact: true }).click();
  await expect(librarySearch).toHaveValue('Supino demonstração de presets');
  await add.click(); await expect(search).toBeFocused(); await page.keyboard.press('Escape'); await expect(dialog).toHaveCount(0);
  await expect(add).toBeFocused();
  for (let index = 1; index <= 18; index++) await page.request.post(base + '/api/prescription-presets', { headers, data: { name: 'Preset fictício ' + index, series: [{ sets: 3, repetitions: '10', load: null, restSeconds: 45 }] } });
  await page.route('**/api/prescription-presets', async route => { await new Promise(resolve => setTimeout(resolve, 650)); await route.continue(); });
  await add.click();
  await expect(dialog.getByText('Carregando presets…', { exact: true })).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Usar preset Preset fictício 18', exact: true })).toBeVisible();
  await page.unroute('**/api/prescription-presets');
  expect(await dialog.evaluate(node => [...node.querySelectorAll('div')].some(element => element.scrollHeight > element.clientHeight + 5 && /auto|scroll/.test(getComputedStyle(element).overflowY)))).toBe(true);
  await page.screenshot({ path: `data/preset-dialog-${theme}-long-list.png`, animations: 'disabled' });
  await search.fill('3/8'); await dialog.getByRole('tab', { name: 'Padrão', exact: true }).click();
  await dialog.getByRole('button', { name: 'Usar preset 3/8', exact: true }).dblclick();
  await expect(dialog).toHaveCount(0);
  await expect(librarySearch).toHaveValue('Supino demonstração de presets');
  await expect(page.getByRole('complementary', { name: 'Composição do treino' }).getByText('1 exercício', { exact: true })).toBeVisible();
  for (const filter of ['Peitoral', 'Musculação', 'Favoritos']) await expect(page.getByRole('button', { name: 'Remover filtro ' + filter, exact: true })).toBeVisible();
  await page.screenshot({ path: `data/preset-dialog-${theme}-applied.png`, animations: 'disabled' });
});

test('presets criam sem incluir exercício, isolam contas e recuperam erros', async ({ page, browser }) => {
  test.setTimeout(150000);
  await page.setViewportSize({ width: 1440, height: 900 });
  const headers = { 'X-Requested-With': 'TaPago' };
  await provisionBrowserPersonal(db, page.request, base, { headers, data: { name: 'Personal Criação', email: 'preset-create-dialog@example.test', password: 'senha-sintetica-12345', role: 'personal' } });
  const foreign = await browser.newContext();
  try {
    await provisionBrowserPersonal(db, foreign.request, base, { headers, data: { name: 'Outra conta', email: 'preset-foreign-dialog@example.test', password: 'senha-sintetica-12345', role: 'personal' } });
    await foreign.request.post(base + '/api/prescription-presets', { headers, data: { name: 'Preset privado de outra conta', series: [{ sets: 4, repetitions: '12', load: null, restSeconds: 90 }] } });
  } finally { await foreign.close(); }
  await page.request.post(base + '/api/exercises', { headers, data: { name: 'Supino criação de preset', muscleGroup: 'Peitoral', category: 'Musculação' } });
  await page.goto(base + '/treinos-preparados'); await page.getByRole('button', { name: 'Novo treino', exact: true }).click();
  await page.getByLabel('Nome do treino *', { exact: true }).fill('Modelo de criação'); await page.getByRole('button', { name: '+ Adicionar exercício', exact: true }).click();
  await page.getByLabel('Buscar exercícios...', { exact: true }).fill('Supino criação de preset');
  await page.route('**/api/prescription-presets', route => route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ error: 'Consulta indisponível para teste' }) }));
  const add = page.getByRole('button', { name: 'Adicionar ao treino', exact: true }); await add.click();
  const dialog = page.getByTestId('dialog-panel');
  await expect(dialog.getByText('Consulta indisponível para teste', { exact: true })).toBeVisible();
  await page.unroute('**/api/prescription-presets'); await dialog.getByRole('button', { name: 'Tentar novamente', exact: true }).click();
  await expect(dialog.getByText('Você ainda não possui presets personalizados.', { exact: true })).toBeVisible();
  await expect(dialog.getByText('Preset privado de outra conta', { exact: true })).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Novo preset', exact: true }).click();
  await page.getByLabel('Nome do preset', { exact: true }).fill('Rascunho fictício cancelado');
  await page.getByRole('button', { name: 'Voltar à seleção de presets', exact: true }).click();
  await expect(dialog.getByText('Você ainda não possui presets personalizados.', { exact: true })).toBeVisible();
  await dialog.getByRole('button', { name: 'Novo preset', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Confirmar prescrição', exact: true })).toHaveCount(0);
  await page.getByLabel('Nome do preset', { exact: true }).fill('Preset criado no fluxo');
  await page.getByLabel('Série/repetições 1', { exact: true }).fill('4/12');
  await page.getByLabel('Intervalo 1', { exact: true }).fill('0');
  await page.getByRole('button', { name: 'Salvar preset', exact: true }).click();
  await expect(dialog.getByRole('button', { name: 'Usar preset Preset criado no fluxo', exact: true })).toBeVisible();
  await expect(page.getByRole('complementary', { name: 'Composição do treino' })).toBeHidden();
  const originals = await (await page.request.get(base + '/api/prescription-presets')).json(); expect(originals).toHaveLength(1);
  await page.route('**/api/prescription-presets', async route => { await new Promise(resolve => setTimeout(resolve, 400)); await route.continue(); });
  await dialog.getByRole('button', { name: 'Usar preset Preset criado no fluxo', exact: true }).dblclick();
  await expect(dialog).toHaveCount(0); await page.unroute('**/api/prescription-presets');
  await expect(page.getByRole('complementary', { name: 'Composição do treino' }).getByText('1 exercício', { exact: true })).toBeVisible();
  await add.click(); await dialog.getByRole('button', { name: 'Adicionar sem preset', exact: true }).click();
  await page.getByLabel('Série/repetições 1', { exact: true }).filter({ visible: true }).fill('2/15');
  await page.getByRole('button', { name: 'Confirmar prescrição', exact: true }).click();
  await expect(page.getByRole('complementary', { name: 'Composição do treino' }).getByText('2 exercícios', { exact: true })).toBeVisible();
  expect(await (await page.request.get(base + '/api/prescription-presets')).json()).toEqual(originals);
  await add.click();
  await expect(dialog.getByRole('button', { name: 'Usar preset Preset criado no fluxo', exact: true })).toBeVisible();
  await page.request.delete(base + '/api/prescription-presets/' + originals[0].id, { headers });
  await dialog.getByRole('button', { name: 'Usar preset Preset criado no fluxo', exact: true }).click();
  await expect(dialog.getByText('Este preset não está mais disponível. Atualize a lista e escolha outro.', { exact: true })).toBeVisible();
  await dialog.getByRole('button', { name: 'Fechar Escolha um preset', exact: true }).click();
  await expect(page.getByRole('complementary', { name: 'Composição do treino' }).getByText('2 exercícios', { exact: true })).toBeVisible();
  await page.getByRole('complementary', { name: 'Composição do treino' }).getByRole('button', { name: '✓ Salvar treino', exact: true }).click();
  await expect(page.getByText('Treino salvo.', { exact: true })).toBeVisible();
  const saved = (await (await page.request.get(base + '/api/workout-templates')).json())[0];
  expect(saved.exercises).toHaveLength(2); expect(saved.exercises[0].series[0]).toMatchObject({ sets: 4, repetitions: '12', restSeconds: 0 });
  expect(saved.exercises[1].series[0]).toMatchObject({ sets: 2, repetitions: '15' });
});

for (const theme of ['light', 'dark']) test(`painel de composição desktop preserva rascunho, grupos e salvamento em ${theme}`, async ({ page }) => {
  test.setTimeout(180000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.addInitScript(value => localStorage.setItem('tapago.theme', value), theme);
  const headers = { 'X-Requested-With': 'TaPago' };
  await provisionBrowserPersonal(db, page.request, base, { headers, data: { name: 'Professor Demonstração', email: `composition-${theme}@example.test`, password: 'senha-sintetica-12345', role: 'personal' } });
  const student = await (await page.request.post(base + '/api/students', { headers, data: { name: 'Ronaldo Demonstração', startDate: '2026-12-02' } })).json();
  const names = ['Mobilidade de ombros com bastão', 'Deslizamento de braços na parede', 'Supino reto com barra', 'Supino inclinado com halteres', 'Crucifixo máquina', 'Elevação lateral', 'Tríceps na polia'];
  const exercises = [];
  for (const name of names) exercises.push(await (await page.request.post(base + '/api/exercises', { headers, data: { name, muscleGroup: name.startsWith('Tríceps') ? 'Tríceps' : 'Peitoral', category: 'Musculação' } })).json());
  const endpoint = base + '/api/students/' + student.id + '/workout-plans';
  const response = await page.request.post(endpoint, { headers, data: { title: 'Rotina de demonstração', objective: 'Força', difficulty: 'Iniciante', startsAt: '2026-12-02', workouts: [{ name: 'Treino A — Peito, tríceps e ombros', exercises: exercises.slice(0, 6).map((exercise, index) => ({ exerciseId: exercise.id, groupId: index < 2 ? 'mobilidade-demo' : null, series: [{ sets: 3, repetitions: '10', load: 10, restSeconds: 60 }] })) }] } });
  expect(response.status(), await response.text()).toBe(201);
  const plan = await response.json();
  await page.goto(base + '/alunos/' + student.id + '/treinos?rotina=' + plan.id);
  await page.getByRole('button', { name: 'Ver exercícios de Treino A — Peito, tríceps e ombros', exact: true }).click();
  await page.getByRole('button', { name: 'Adicionar exercício', exact: true }).click();
  const panel = page.getByRole('complementary', { name: 'Composição do treino' });
  await expect(panel).toBeVisible();
  await page.screenshot({ path: `data/composition-${theme}-before.png`, animations: 'disabled' });
  const search = page.getByLabel('Buscar exercícios...', { exact: true });
  await search.fill('tri pol');
  const add = page.getByRole('button', { name: 'Expandir exercício Tríceps na polia', exact: true }).locator('..').locator('..').getByRole('button', { name: 'Adicionar ao treino', exact: true });
  await add.scrollIntoViewIfNeeded();
  const pageScroll = () => search.evaluate(input => { let node = input.parentElement; while (node) { if (node.scrollHeight > node.clientHeight && /auto|scroll/.test(getComputedStyle(node).overflowY)) return node.scrollTop; node = node.parentElement; } return 0; });
  const beforeScroll = await pageScroll();
  await add.click();
  await expect(panel).toBeHidden();
  await page.getByRole('button', { name: 'Usar preset 3/8', exact: true }).click();
  await expect(panel).toBeVisible();
  await expect.poll(async () => Math.round((await panel.boundingBox())!.width)).toBe(390);
  await expect.poll(pageScroll).toBeGreaterThanOrEqual(beforeScroll - 2);
  await expect(panel.getByText('7 exercícios', { exact: true })).toBeVisible();
  await expect(search).toHaveValue('tri pol');
  const panelColor = await panel.evaluate(node => getComputedStyle(node.firstElementChild!).backgroundColor);
  await page.getByRole('button', { name: theme === 'light' ? 'Ativar tema escuro' : 'Ativar tema claro', exact: true }).click();
  await expect.poll(() => panel.evaluate(node => getComputedStyle(node.firstElementChild!).backgroundColor)).not.toBe(panelColor);
  await page.getByRole('button', { name: theme === 'light' ? 'Ativar tema claro' : 'Ativar tema escuro', exact: true }).click();
  await expect(panel.getByRole('button', { name: 'Detalhes de Supino reto com barra', exact: true })).toBeVisible();
  await page.screenshot({ path: `data/composition-${theme}-seven.png`, animations: 'disabled' });
  await panel.getByRole('button', { name: 'Expandir Tríceps na polia', exact: true }).click();
  await expect(panel.getByRole('button', { name: 'Editar prescrição de Tríceps na polia', exact: true })).toBeVisible();
  await page.screenshot({ path: `data/composition-${theme}-expanded.png`, animations: 'disabled' });
  await panel.getByRole('button', { name: 'Editar prescrição de Tríceps na polia', exact: true }).click();
  await page.getByRole('button', { name: 'Opções adicionais', exact: true }).click();
  await page.getByLabel('Observações da prescrição', { exact: true }).fill('Controlar a fase excêntrica.');
  await page.screenshot({ path: `data/composition-${theme}-prescription.png`, animations: 'disabled' });
  await page.getByRole('button', { name: 'Confirmar prescrição', exact: true }).click();
  await expect(panel).toBeVisible(); await expect(search).toHaveValue('tri pol');
  await panel.getByRole('button', { name: 'Fechar painel do treino', exact: true }).click();
  await expect(panel).toBeHidden(); await expect(search).toHaveValue('tri pol');
  await page.screenshot({ path: `data/composition-${theme}-closed.png`, animations: 'disabled' });
  await page.getByRole('button', { name: 'Treino atual (7)', exact: true }).click();
  await expect(panel.getByText('7 exercícios', { exact: true })).toBeVisible();
  for (const [width, height] of [[1280, 720], [1366, 768], [1440, 900], [1728, 900], [1920, 1080]]) {
    await page.setViewportSize({ width, height });
    await expect(panel).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await expect.poll(async () => Math.round((await panel.boundingBox())!.width)).toBe(390);
    const bounds = await panel.boundingBox(); expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(width);
    await panel.getByRole('button', { name: '✓ Salvar treino', exact: true }).scrollIntoViewIfNeeded();
    await expect.poll(async () => { const box = await panel.getByRole('button', { name: '✓ Salvar treino', exact: true }).boundingBox(); return box!.y + box!.height; }).toBeLessThanOrEqual(height);
    if (width === 1280) expect(await panel.evaluate(node => [...node.querySelectorAll('div')].some(element => element.scrollHeight > element.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(element).overflowY)))).toBe(true);
    await page.screenshot({ path: `data/composition-${theme}-${width}.png`, animations: 'disabled' });
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(panel.getByText('Controlar a fase excêntrica.', { exact: true })).toBeVisible();
  await panel.getByRole('button', { name: 'Remover do treino: Tríceps na polia', exact: true }).click();
  await page.getByRole('button', { name: 'Cancelar', exact: true }).click();
  await expect(panel.getByText('7 exercícios', { exact: true })).toBeVisible();
  await panel.getByRole('button', { name: 'Remover do treino: Tríceps na polia', exact: true }).click();
  await page.getByRole('button', { name: 'Confirmar', exact: true }).click();
  await expect(panel.getByText('6 exercícios', { exact: true })).toBeVisible();
  // The library entry survives removal of its occurrence.
  await expect(page.getByRole('button', { name: 'Expandir exercício Tríceps na polia', exact: true })).toBeVisible();
  await add.click();
  await page.getByRole('button', { name: 'Usar preset 3/8', exact: true }).click();
  const handles = panel.getByRole('button', { name: /^Arrastar exercício / });
  await handles.first().focus(); await handles.first().press('Alt+ArrowDown');
  await page.screenshot({ path: `data/composition-${theme}-reordered.png`, animations: 'disabled' });
  await panel.getByRole('button', { name: 'Organizar exercícios', exact: true }).click();
  await panel.getByRole('checkbox', { name: 'Selecionar Crucifixo máquina', exact: true }).click();
  await panel.getByRole('checkbox', { name: 'Selecionar Elevação lateral', exact: true }).click();
  await panel.getByRole('button', { name: 'Combinar selecionados', exact: true }).click();
  await page.getByRole('radio', { name: 'Grupo como um exercício', exact: true }).click(); await page.getByRole('button', { name: 'Confirmar marcação', exact: true }).click();
  await page.screenshot({ path: `data/composition-${theme}-groups.png`, animations: 'disabled' });
  await panel.getByRole('button', { name: 'Ações de Tríceps na polia', exact: true }).click();
  await page.getByRole('button', { name: 'Salvar como preset', exact: true }).click();
  await page.getByLabel('Nome do preset', { exact: true }).fill('Preset de demonstração');
  await page.getByRole('button', { name: 'Salvar preset', exact: true }).click();
  await expect(panel).toBeVisible(); await expect(search).toHaveValue('tri pol');
  await panel.getByRole('button', { name: 'Ações de Tríceps na polia', exact: true }).click();
  await page.getByRole('button', { name: 'Adicionar preset', exact: true }).click();
  await page.getByRole('button', { name: 'Preset de demonstração', exact: true }).click();
  await expect(panel).toBeVisible(); await expect(search).toHaveValue('tri pol');
  await page.route('**/api/workout-plans/' + plan.id, route => route.request().method() === 'PUT' ? route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ error: 'Falha simulada de gravação' }) }) : route.continue());
  await panel.getByRole('button', { name: '✓ Salvar treino', exact: true }).click();
  await expect(panel.getByText('Falha simulada de gravação', { exact: true })).toBeVisible();
  await expect(panel.getByText('7 exercícios', { exact: true })).toBeVisible(); await expect(search).toHaveValue('tri pol');
  await page.unroute('**/api/workout-plans/' + plan.id);
  await panel.getByRole('button', { name: '✓ Salvar treino', exact: true }).click();
  await expect(panel).toHaveCount(0);
  const saved = (await (await page.request.get(endpoint)).json())[0].workouts[0];
  expect(saved.exercises).toHaveLength(7);
  expect(saved.exercises[0].exerciseId).toBe(exercises[2].id);
  expect(saved.exercises.slice(1, 3).map((item: any) => item.exerciseId)).toEqual(exercises.slice(0, 2).map(item => item.id));
  expect(saved.exercises[1].groupId).toBe(saved.exercises[2].groupId);
  expect(saved.exercises.find((item: any) => item.exerciseId === exercises[4].id).groupId).toBe(saved.exercises.find((item: any) => item.exerciseId === exercises[5].id).groupId);
  expect((await (await page.request.get(base + '/api/exercises')).json()).some((item: any) => item.id === exercises[6].id)).toBe(true);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Ver exercícios de Treino A — Peito, tríceps e ombros', exact: true })).toBeVisible();
});

test('painel em catálogo abre após confirmar, preserva celular e bloqueia gravação duplicada', async ({ page }) => {
  test.setTimeout(120000);
  await page.setViewportSize({ width: 1440, height: 900 });
  const headers = { 'X-Requested-With': 'TaPago' };
  await provisionBrowserPersonal(db, page.request, base, { headers, data: { name: 'Professor Painel', email: 'composition-catalog@example.test', password: 'senha-sintetica-12345', role: 'personal' } });
  for (let index = 1; index <= 7; index++) await page.request.post(base + '/api/exercises', { headers, data: { name: `Composição exemplo ${index}`, muscleGroup: 'Peitoral', category: 'Musculação' } });
  await page.goto(base + '/treinos-preparados');
  await page.getByRole('button', { name: 'Novo treino', exact: true }).click();
  await page.getByLabel('Nome do treino *', { exact: true }).fill('Modelo de composição');
  await page.getByRole('button', { name: '+ Adicionar exercício', exact: true }).click();
  const panel = page.getByRole('complementary', { name: 'Composição do treino' });
  const search = page.getByLabel('Buscar exercícios...', { exact: true });
  await search.fill('Composição exemplo 1');
  await page.getByRole('button', { name: 'Adicionar ao treino', exact: true }).click();
  await page.getByTestId('dialog-panel').getByRole('button', { name: 'Fechar Escolha um preset', exact: true }).click();
  await expect(panel).toBeHidden();
  await expect(search).toHaveValue('Composição exemplo 1');
  for (let index = 1; index <= 7; index++) {
    await search.fill(`Composição exemplo ${index}`);
    await page.getByRole('button', { name: 'Adicionar ao treino', exact: true }).click();
    await page.getByRole('button', { name: 'Usar preset 3/8', exact: true }).click();
    await expect(panel.getByText(`${index} ${index === 1 ? 'exercício' : 'exercícios'}`, { exact: true })).toBeVisible();
    await expect.poll(async () => Math.round((await panel.boundingBox())!.width)).toBe(390);
    if ([1, 3, 7].includes(index)) await page.screenshot({ path: `data/composition-catalog-${index}.png`, animations: 'disabled' });
  }
  const dragHandles = panel.getByRole('button', { name: /^Arrastar exercício / });
  await dragHandles.first().scrollIntoViewIfNeeded();
  const from = (await dragHandles.first().boundingBox())!, to = (await dragHandles.nth(1).boundingBox())!;
  await page.mouse.move(from.x + 20, from.y + 20); await page.mouse.down();
  await page.mouse.move(to.x + 20, to.y + 20, { steps: 12 }); await page.mouse.up();
  await expect(panel.getByRole('button', { name: /^Detalhes de Composição exemplo / }).first()).toHaveAttribute('aria-label', 'Detalhes de Composição exemplo 2');
  await page.screenshot({ path: 'data/composition-catalog-drag.png', animations: 'disabled' });
  await panel.getByRole('button', { name: 'Continuar editando', exact: true }).click();
  await expect(search).toBeFocused();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  expect(await page.locator('.workout-builder').evaluate(node => getComputedStyle(node).transitionDuration)).toBe('0s');
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(panel).toBeHidden(); await expect(search).toHaveValue('Composição exemplo 7');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: 'data/composition-mobile.png', animations: 'disabled' });
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(panel.getByText('7 exercícios', { exact: true })).toBeVisible();
  await panel.getByRole('button', { name: 'Ver treino', exact: true }).click();
  await expect(search).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Detalhes de Composição exemplo 7', exact: true })).toBeVisible();
  await page.getByRole('button', { name: '+ Adicionar exercício', exact: true }).click();
  let writes = 0;
  await page.route('**/api/workout-templates', async route => { if (route.request().method() === 'POST') { writes++; await new Promise(resolve => setTimeout(resolve, 350)); } await route.continue(); });
  await panel.getByRole('button', { name: '✓ Salvar treino', exact: true }).dblclick();
  await expect(page.getByText('Treino salvo.', { exact: true })).toBeVisible();
  expect(writes).toBe(1);
  const saved = (await (await page.request.get(base + '/api/workout-templates')).json()).find((item: any) => item.name === 'Modelo de composição');
  expect(saved.exercises).toHaveLength(7);
  await page.goto(base + '/exercicios'); await expect(panel).toHaveCount(0);
});

for (const theme of ['light', 'dark']) test(`redesign da biblioteca usa largura, filtros e ações compactas em ${theme}`, async ({ page }) => {
  test.setTimeout(120000);
  const headers = { 'X-Requested-With': 'TaPago' };
  await provisionBrowserPersonal(db, page.request, base, { headers, data: { name: 'Professor Biblioteca', email: `library-design-${theme}@example.test`, password: 'senha-sintetica-12345', role: 'personal' } });
  await page.addInitScript(value => localStorage.setItem('tapago.theme', value), theme);
  const exercise = await (await page.request.post(base+'/api/exercises',{headers,data:{name:'Prancha frontal para estabilidade e controle do tronco',muscleGroup:'Abdômen',category:'Funcional'}})).json();
  const video = await (await page.request.post(base+'/api/exercises',{headers,data:{name:'Prancha com vídeo',muscleGroup:'Abdômen',category:'Funcional',videoUrl:'https://www.youtube.com/watch?v=dQw4w9WgXcQ'}})).json();
  await page.setViewportSize({width:1440,height:1000});
  await page.goto(base+'/treinos-preparados');
  await page.getByRole('button',{name:'Novo treino',exact:true}).click();
  await page.getByLabel('Nome do treino *',{exact:true}).fill('Modelo biblioteca');
  await page.getByRole('button',{name:'+ Adicionar exercício',exact:true}).click();
  const library=page.getByTestId('exercise-library');
  const search=library.getByLabel('Buscar exercícios...',{exact:true});
  await search.fill('Prancha');
  await library.getByRole('button',{name:'Grupos musculares',exact:true}).click();
  await page.getByTestId('dialog-panel').getByRole('button',{name:'Abdômen',exact:true}).click();
  await library.getByRole('button',{name:'Categorias',exact:true}).click();
  await page.getByTestId('dialog-panel').getByRole('button',{name:'Funcional',exact:true}).click();
  await expect(library.getByTestId('library-exercise-'+exercise.id)).toBeVisible();
  await expect(library.getByTestId('library-play-'+exercise.id)).toHaveCount(0);
  await expect(library.getByTestId('library-play-'+video.id)).toBeVisible();
  await expect(page.locator('iframe')).toHaveCount(0);
  for(const width of [1920,1440,1366,1280,1024,768,390]) {
    await page.setViewportSize({width,height:1000});
    await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    const card=library.getByTestId('library-exercise-'+exercise.id);
    const box=await card.boundingBox();
    expect(box!.width).toBeGreaterThan(width===390 ? 280 : 500);
    if(width>=1280) {
      expect(box!.height).toBeLessThanOrEqual(112);
      const add=await card.getByRole('button',{name:'Adicionar ao treino',exact:true}).boundingBox();
      const favorite=await card.getByRole('button',{name:'Favoritar exercício '+exercise.name,exact:true}).boundingBox();
      expect(Math.abs(add!.y-favorite!.y)).toBeLessThan(8);
    }
    await page.screenshot({path:`data/library-redesign-${theme}-${width}.png`,animations:'disabled'});
  }
  await page.setViewportSize({width:1440,height:1000});
  const menuButton=library.getByRole('button',{name:'Ações do exercício '+exercise.name,exact:true});
  await menuButton.focus();
  await expect(menuButton).toBeFocused();
  await menuButton.press('Enter');
  await page.getByTestId('dialog-panel').getByRole('button',{name:'Editar exercício',exact:true}).press('Enter');
  await page.getByLabel('Descrição / instruções',{exact:true}).fill('Orientação sintética para revisão da biblioteca.');
  await page.getByRole('button',{name:'Salvar exercício',exact:true}).click();
  await expect(page.getByTestId('dialog-panel')).toHaveCount(0);
  expect((await (await page.request.get(base+'/api/exercises')).json()).find((item:any)=>item.id===exercise.id).description).toBe('Orientação sintética para revisão da biblioteca.');
  await page.route('**/api/exercises/'+exercise.id+'/favorite',route=>route.fulfill({status:500,json:{error:'Não foi possível salvar o favorito. Tente novamente.'}}));
  await library.getByRole('button',{name:'Favoritar exercício '+exercise.name,exact:true}).click();
  await expect(library.getByText('Não foi possível salvar o favorito. Tente novamente.',{exact:true})).toBeVisible();
  await expect(library.getByRole('button',{name:'Favoritar exercício '+exercise.name,exact:true})).toHaveAttribute('aria-pressed','false');
  await page.unroute('**/api/exercises/'+exercise.id+'/favorite');
  await library.getByRole('button',{name:'Favoritar exercício '+exercise.name,exact:true}).click();
  await library.getByRole('button',{name:'Favoritos',exact:true}).click();
  await expect(library.getByTestId('library-exercise-'+video.id)).toHaveCount(0);
  await library.getByRole('button',{name:'Adicionar ao treino',exact:true}).click();
  await page.getByTestId('dialog-panel').getByRole('button',{name:'Adicionar sem preset',exact:true}).click();
  await page.getByRole('button',{name:'Confirmar prescrição',exact:true}).click();
  await expect(library.getByRole('button',{name:'Treino atual (1)',exact:true})).toBeVisible();
  await expect(search).toHaveValue('Prancha');
  await expect(library.getByRole('button',{name:'Remover filtro Abdômen',exact:true})).toBeVisible();
  await expect(library.getByRole('button',{name:'Favoritos',exact:true})).toHaveAttribute('aria-pressed','true');
});

test('login persiste ao reabrir o navegador e só sai pela ação explícita', async ({ browser }) => {
  const headers = { 'X-Requested-With': 'TaPago' };
  const first = await browser.newContext();
  const registered = await first.request.post(base + '/api/auth/register', { headers, data: { name: 'Aluno Persistente', email: 'persistent-browser@example.test', password: 'senha-sintetica-12345', role: 'student' } });
  expect(registered.status()).toBe(201);
  const cookie = (await first.cookies()).find(c => c.name === 'tapago_session')!;
  expect(cookie.httpOnly).toBe(true);
  expect(cookie.expires).toBeGreaterThan(Date.now() / 1000 + 399 * 86400);
  const state = await first.storageState();
  await first.close();
  const reopened = await browser.newContext({ storageState: state });
  try {
    const page = await reopened.newPage();
    await page.goto(base + '/perfil');
    await expect(page.getByRole('button', { name: 'Sair da conta', exact: true })).toBeVisible();
    await page.reload();
    await expect(page.getByRole('button', { name: 'Sair da conta', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Sair da conta', exact: true }).click();
    await expect.poll(async () => (await (await reopened.request.get(base + '/api/auth/status')).json()).user).toBeNull();
    await page.reload();
    await expect(page.getByRole('button', { name: 'Sair da conta', exact: true })).toHaveCount(0);
  } finally { await reopened.close(); }
});

test('controle Focus registra séries, recupera descanso, conclui e entrega feedback ao professor', async ({ page, browser }) => {
  const headers = { 'X-Requested-With': 'TaPago' }, teacher = await browser.newContext();
  const errors: string[] = []; page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => localStorage.setItem('tapago.theme', 'dark'));
  try {
    await provisionBrowserPersonal(db, teacher.request, base, { headers, data: { name: 'Professor Execução', email: 'execution-teacher@example.test', password: 'senha-ficticia-12345', role: 'personal' } });
    const target = await (await teacher.request.post(base + '/api/students', { headers, data: { name: 'Aluno Execução', mainGoal: '', startDate: '2026-11-26' } })).json();
    await page.request.post(base + '/api/auth/register', { headers, data: { name: 'Aluno Execução', email: 'execution-student@example.test', password: 'senha-ficticia-12345', role: 'student' } });
    const invitation = await (await teacher.request.post(base + '/api/students/' + target.id + '/invite', { headers })).json();
    expect((await page.request.post(base + '/api/me/claim', { headers, data: { code: invitation.code } })).status()).toBe(200);
    const exercises = [];
    for (const name of ['Supino execução', 'Remada execução']) exercises.push(await (await teacher.request.post(base + '/api/exercises', { headers, data: { name, muscleGroup: 'Peitoral', category: 'Musculação' } })).json());
    const response = await teacher.request.post(base + '/api/students/' + target.id + '/workout-plans', { headers, data: { title: 'Programa Execução', objective: 'Força', difficulty: 'Iniciante', startsAt: '2026-11-26', status: 'ativo', workouts: [{ name: 'Treino execução', exercises: exercises.map((ex, i) => ({ exerciseId: ex.id, series: [{ sets: i ? 1 : 3, repetitions: '10', load: 20, restSeconds: i ? 90 : 60 }] })) }, { name: 'Treino sem descanso', exercises: [{ exerciseId: exercises[0].id, series: [{ sets: 2, repetitions: '10', restSeconds: 0 }] }] }] } });
    expect(response.status(), await response.text()).toBe(201); const plan = await response.json(), workout = plan.workouts[0];
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(base + '/treinos');
    await page.getByRole('link', { name: 'Abrir rotina Programa Execução', exact: true }).click();
    await page.getByRole('button', { name: 'Treino execução', exact: true }).click();
    const counter = (n: number) => page.getByRole('button', { name: `Registrar série de Supino execução: ${n} restantes`, exact: true });
    await page.getByRole('button', { name: 'Iniciar treino', exact: true }).click();await page.getByRole('button',{name:'Usar cronômetro',exact:true}).click();
    await expect(counter(3)).toBeEnabled();
    await page.screenshot({ path: 'data/student-execution-pending.png', animations: 'disabled' });
    for (const width of [320, 768, 1280]) {
      await page.setViewportSize({ width, height: 844 }); expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    }
    await page.setViewportSize({ width: 390, height: 844 }); await page.getByRole('button', { name: 'Ativar tema claro', exact: true }).click();
    await page.screenshot({ path: 'data/student-execution-light.png', animations: 'disabled' });
    await page.getByRole('button', { name: 'Ativar tema escuro', exact: true }).click();
    await page.clock.install(); await counter(3).click();
    await expect(page.getByRole('timer')).toHaveAttribute('aria-label', 'Descanso: 01:00');
    await expect(counter(3)).toBeEnabled(); await expect(page.getByText('0 de 4 séries realizadas', { exact: true })).toBeVisible();
    await page.screenshot({ path: 'data/student-execution-rest.png', animations: 'disabled' });
    await page.reload(); await expect(counter(3)).toBeEnabled(); await expect(page.getByRole('timer')).toBeVisible();
    await page.clock.fastForward(61000); await expect(counter(2)).toBeEnabled(); await expect(page.getByRole('timer')).toHaveCount(0);
    await counter(2).click(); await expect(page.getByRole('timer')).toBeVisible();
    await page.getByRole('button', { name: 'Desfazer', exact: true }).click();
    await expect(counter(2)).toBeEnabled(); await expect(page.getByRole('timer')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Expandir Supino execução', exact: true })).toBeVisible();
    await page.clock.fastForward(1000); await counter(2).click(); await expect(page.getByRole('timer')).toBeVisible();
    await page.clock.fastForward(61000); await expect(counter(1)).toBeEnabled(); await counter(1).click();
    await expect(counter(1)).toBeEnabled();
    await expect(page.getByRole('timer')).toHaveAttribute('aria-label', 'Descanso: 01:00');
    await expect(page.getByText('Descanso entre exercícios', { exact: true })).toBeVisible();
    const nextCounter = page.getByRole('button', { name: 'Registrar série de Remada execução: 1 restantes', exact: true });
    await expect(nextCounter).toBeDisabled();
    await expect(page.getByText('2 de 4 séries realizadas', { exact: true })).toBeVisible();
    await page.reload();
    await expect(nextCounter).toBeDisabled();
    await expect(page.getByRole('timer')).toHaveAttribute('aria-label', 'Descanso: 01:00');
    await page.screenshot({ path: 'data/student-execution-partial.png', animations: 'disabled' });
    await page.clock.fastForward(61000); await expect(nextCounter).toBeEnabled(); await nextCounter.click();
    await expect(page.getByRole('timer')).toHaveCount(0);
    await expect(page.getByText('Todas as séries realizadas', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Adicionar feedback (opcional)' }).click();
    const feedback = page.getByRole('textbox', { name: 'Feedback ao professor (opcional)', exact: true });
    await feedback.fill('Concluí as séries com boa técnica.');
    await expect(page.getByRole('button', { name: 'Finalizar treino', exact: true })).toBeEnabled();
    await page.screenshot({ path: 'data/student-execution-complete.png', animations: 'disabled' });
    await page.route('**/api/me/training-sessions/*/finalize', route => route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ error: 'Conexão interrompida' }) }));
    await page.getByRole('button', { name: 'Finalizar treino', exact: true }).click();
    await expect(page.getByText('Conexão interrompida', { exact: true })).toBeVisible(); await expect(feedback).toHaveValue('Concluí as séries com boa técnica.');
    await page.unroute('**/api/me/training-sessions/*/finalize'); await page.getByRole('button', { name: 'Finalizar treino', exact: true }).click();
    await expect(page).toHaveURL(base + '/');
    const completion = await db.workoutCompletion.findFirstOrThrow({ where: { workoutId: workout.id } });
    expect(await db.workoutCompletion.count({ where: { workoutId: workout.id } })).toBe(1);
    const saved = await db.workoutFeedback.findFirstOrThrow({ where: { workoutId: workout.id } }); expect(saved.completionId).toBe(completion.id);
    expect((await page.request.post(base + '/api/me/workouts/' + workout.id + '/feedbacks', { headers, data: { requestId: saved.requestId, comment: saved.comment, completionId: completion.id } })).status()).toBe(201);
    expect(await db.workoutFeedback.count({ where: { workoutId: workout.id } })).toBe(1);
    expect((await page.request.post(base + '/api/me/workouts/' + workout.id + '/feedbacks', { headers, data: { requestId: 'foreign-completion-test', comment: 'Inválido', completionId: 'foreign-id' } })).status()).toBe(400);
    await page.goto(base + '/perfil');
    await expect(page.getByTestId('student-month-total')).toHaveText('1');
    const teacherPage = await teacher.newPage(); await teacherPage.goto(base);
    const dismiss = teacherPage.getByRole('button', { name: 'Agora não', exact: true }); await teacherPage.addLocatorHandler(dismiss, async locator => { await locator.click(); });
    await teacherPage.getByRole('button', { name: /^Novidades/ }).click();
    await teacherPage.getByText('Aluno Execução enviou um feedback sobre Treino execução.', { exact: true }).click();
    await expect(teacherPage).toHaveURL(new RegExp('rotina=' + plan.id + '&treino=' + workout.id));
    await teacherPage.getByRole('button', { name: 'Feedbacks (1)', exact: true }).click();
    await expect(teacherPage.getByText(saved.comment, { exact: true })).toBeVisible(); await expect(teacherPage.getByText(/Sessão concluída em/)).toBeVisible();
    await teacherPage.getByText(saved.comment, { exact: true }).scrollIntoViewIfNeeded();
    await teacherPage.screenshot({ path: 'data/student-execution-teacher-feedback.png', animations: 'disabled' });
    await page.goto(base + '/treinos?rotina=' + plan.id + '&treino=' + plan.workouts[1].id);
    await page.getByRole('button', { name: 'Iniciar treino', exact: true }).click();await page.getByRole('button',{name:'Usar cronômetro',exact:true}).click();
    await expect(counter(2)).toBeEnabled(); await counter(2).click(); await expect(counter(1)).toBeEnabled(); await expect(page.getByRole('timer')).toHaveCount(0);
    await page.clock.fastForward(1000); await counter(1).click(); await expect(page.getByText('Todas as séries realizadas', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Finalizar treino', exact: true }).click(); await expect(page).toHaveURL(base + '/');
    await page.goto(base + '/perfil');
    await expect(page.getByTestId('student-month-total')).toHaveText('2');
    expect(await db.workoutFeedback.count({ where: { workoutId: plan.workouts[1].id } })).toBe(0);
    const month = completion.completedOn.slice(0, 7);
    const calendar = await (await page.request.get(base + '/api/me/workout-calendar?month=' + month)).json(); expect(calendar.days).toHaveLength(1); expect(calendar.days[0].count).toBe(2);
    expect(errors).toEqual([]);
  } finally { await teacher.close(); }
});
test("lista Focus usa prescrições reais, navega por URL e adapta temas e tamanhos", async ({page,browser}) => {
  const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
  page.on('console',entry=>{if(entry.type()==='error')errors.push(entry.text());});
  await page.addInitScript(()=>localStorage.setItem('tapago.theme','dark'));
  const headers={'X-Requested-With':'TaPago'},teacher=await browser.newContext();
  try {
    await provisionBrowserPersonal(db,teacher.request,base,{headers,data:{name:'Professor Lista',email:'program-list-teacher@example.test',password:'senha-ficticia-12345',role:'personal'}});
    const target=(await (await teacher.request.post(base+'/api/students',{headers,data:{name:'Aluno Lista',mainGoal:'Condicionamento',startDate:'2026-11-23'}})).json());
    const registered=await page.request.post(base+'/api/auth/register',{headers,data:{name:'Aluno Lista',email:'program-list-student@example.test',password:'senha-ficticia-12345',role:'student'}});expect(registered.status()).toBe(201);
    const invitation=await (await teacher.request.post(base+'/api/students/'+target.id+'/invite',{headers})).json();
    expect((await page.request.post(base+'/api/me/claim',{headers,data:{code:invitation.code}})).status()).toBe(200);
    const exercise=await (await teacher.request.post(base+'/api/exercises',{headers,data:{name:'Exercício da lista',muscleGroup:'Peitoral',category:'Musculação'}})).json();
    const create=async(studentId:string,title:string,startsAt:string,endsAt:string|null,objective:string,status='ativo')=>{
      const response=await teacher.request.post(base+'/api/students/'+studentId+'/workout-plans',{headers,data:{title,startsAt,endsAt,objective,difficulty:'Iniciante',status,workouts:[{name:'Rotina prescrita',exercises:[{exerciseId:exercise.id,sets:3,repetitions:'10'}]}]}});
      expect(response.status(),await response.text()).toBe(201);return response.json();
    };
    const first=await create(target.id,'Adaptação neuromuscular','2026-11-23','2026-12-27','Condicionamento físico');
    const second=await create(target.id,'Hipertrofia muscular','2026-12-28','2027-01-31','Ganho de massa muscular');
    const optional=await create(target.id,'Manutenção da força','2026-11-01',null,'Objetivo antigo');
    await db.workoutPlan.update({where:{id:optional.id},data:{objective:'',status:'arquivado'}});
    await create(target.id,'Rascunho privado','2026-11-23',null,'Não publicado','rascunho');
    const outsider=await (await teacher.request.post(base+'/api/students',{headers,data:{name:'Outro Aluno',mainGoal:'',startDate:'2026-11-23'}})).json();
    const foreign=await create(outsider.id,'Plano de outra conta','2026-11-23',null,'Privado');
    await page.setViewportSize({width:390,height:844});await page.goto(base);
    await page.getByRole('link',{name:'Meus treinos',exact:true}).click();
    await expect(page.getByRole('heading',{name:'Meus treinos',exact:true})).toBeVisible();
    const list=page.getByTestId('student-program-list').filter({visible:true});
    await expect(list.getByRole('link')).toHaveCount(3);
    await expect(list.getByText('23/11/2026 — 27/12/2026',{exact:true})).toBeVisible();
    await expect(list.getByText('Condicionamento físico',{exact:true})).toBeVisible();
    await expect(list.getByText('01/11/2026 — Sem término',{exact:true})).toBeVisible();
    await expect(list.getByText(/Rascunho privado|Plano de outra conta|Objetivo antigo|Invalid Date|undefined|null/)).toHaveCount(0);
    await expect(page.getByRole('tab',{name:'Treinos',exact:true})).toHaveAttribute('aria-selected','true');
    await expect(page.getByText('Rotinas liberadas pelo seu professor.',{exact:true})).toHaveCount(0);
    await expect(page.getByRole('button',{name:'Ver treino',exact:true})).toHaveCount(0);
    for(const [label,width,height] of [['mobile',390,844],['tablet',768,1024],['desktop',1280,900]] as const){
      await page.setViewportSize({width,height});await page.mouse.move(0,0);
      expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
      const bounds=await list.boundingBox();expect(bounds!.width).toBeLessThanOrEqual(432);
      await page.screenshot({path:'data/student-workouts-'+label+'-dark.png',animations:'disabled'});
    }
    await page.getByRole('button',{name:'Ativar tema claro',exact:true}).click();
    await expect(page.getByRole('button',{name:'Notificações',exact:true})).toHaveCSS('background-color','rgb(255, 249, 240)');
    await page.setViewportSize({width:390,height:844});await page.mouse.move(0,0);
    await page.screenshot({path:'data/student-workouts-mobile-light.png',animations:'disabled'});
    const row=page.getByRole('link',{name:'Abrir rotina '+first.title,exact:true});
    await row.focus();await expect(row).toBeFocused();await row.press('Enter');
    await expect(page).toHaveURL(base+'/treinos?rotina='+first.id);
    await expect(page.getByRole('button',{name:'Rotina prescrita',exact:true})).toBeVisible();
    await page.reload();await expect(page.getByRole('button',{name:'Rotina prescrita',exact:true})).toBeVisible();
    await page.getByRole('button',{name:'Rotina prescrita',exact:true}).click();
    await expect(page).toHaveURL(new RegExp('treino='+first.workouts[0].id));
    await expect(page.getByRole('button',{name:'Voltar à rotina',exact:true})).toBeVisible();
    await page.goBack();await expect(page.getByRole('button',{name:'Rotina prescrita',exact:true})).toBeVisible();
    await page.getByRole('button',{name:'Voltar às rotinas',exact:true}).click();
    await expect(page).toHaveURL(base+'/treinos');
    const right=page.getByRole('link',{name:'Abrir rotina '+second.title,exact:true});const rect=await right.boundingBox();await right.click({position:{x:rect!.width-6,y:rect!.height/2}});
    await expect(page).toHaveURL(base+'/treinos?rotina='+second.id);
    await page.goto(base+'/treinos?rotina='+foreign.id);await expect(page.getByText('Plano de outra conta',{exact:true})).toHaveCount(0);
    await expect(page.getByTestId('student-program-list').filter({visible:true}).getByRole('link')).toHaveCount(3);
    const longTitle='Preparação física com fortalecimento integrado e retorno progressivo às atividades habituais';
    await create(target.id,longTitle,'2026-11-24',null,'Desenvolvimento da resistência e do controle corporal em atividades com diferentes níveis de intensidade e duração');
    await page.goto(base+'/treinos');await page.setViewportSize({width:320,height:740});
    const longRow=page.getByRole('link',{name:'Abrir rotina '+longTitle,exact:true});await expect(longRow).toBeVisible();
    expect((await longRow.boundingBox())!.height).toBeGreaterThan(96);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    await page.emulateMedia({reducedMotion:'reduce'});await expect(longRow).toHaveCSS('transition-property','none');
    await page.screenshot({path:'data/student-workouts-mobile-320-long.png',animations:'disabled'});
    const last=page.getByTestId('student-program-list').filter({visible:true}).getByRole('link').last();await last.scrollIntoViewIfNeeded();
    const lastBounds=await last.boundingBox(),navigation=await page.getByRole('tablist').boundingBox();expect(lastBounds!.y+lastBounds!.height).toBeLessThanOrEqual(navigation!.y);
    await page.getByRole('button',{name:'Voltar ao meu início',exact:true}).click();await expect(page).toHaveURL(base+'/');
    await expect(page.getByRole('heading',{name:'Olá, Aluno Lista!'})).toBeVisible();expect(errors).toEqual([]);
  } finally {await teacher.close();}
});

test("lista Focus apresenta skeleton, estado vazio e nova tentativa após erro", async ({page}) => {
  const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
  const headers={'X-Requested-With':'TaPago'};
  expect((await page.request.post(base+'/api/auth/register',{headers,data:{name:'Aluno Sem Prescrição',email:'program-list-empty@example.test',password:'senha-ficticia-12345',role:'student'}})).status()).toBe(201);
  let release!:()=>void;const waiting=new Promise<void>(resolve=>{release=resolve;});
  await page.route('**/api/me/workout-plans',async route=>{await waiting;await route.continue();});
  await page.setViewportSize({width:390,height:844});await page.goto(base+'/treinos');
  await expect(page.getByRole('progressbar',{name:'Carregando treinos'})).toBeVisible();
  await page.screenshot({path:'data/student-workouts-loading.png',animations:'disabled'});release();
  await expect(page.getByText('Você ainda não possui treinos prescritos.',{exact:true})).toBeVisible();
  await page.screenshot({path:'data/student-workouts-empty.png',animations:'disabled'});
  await page.unroute('**/api/me/workout-plans');
  await page.route('**/api/me/workout-plans',route=>route.fulfill({status:503,json:{error:'Falha sintética'}}));
  await page.reload();await expect(page.getByRole('alert')).toHaveText('Não foi possível carregar os treinos.');
  await page.screenshot({path:'data/student-workouts-error.png',animations:'disabled'});
  await page.unroute('**/api/me/workout-plans');await page.getByRole('button',{name:'Tentar novamente',exact:true}).click();
  await expect(page.getByText('Você ainda não possui treinos prescritos.',{exact:true})).toBeVisible();
  expect(errors).toEqual([]);
});
test("Focus do aluno mostra calendário, temas, perfil e estados de carregamento", async ({page}) => {
  const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
  await page.clock.setFixedTime(new Date('2026-11-26T15:00:00Z'));
  await page.addInitScript(()=>localStorage.setItem('tapago.theme','dark'));
  const headers={'X-Requested-With':'TaPago'};
  expect((await page.request.post(base+'/api/auth/register',{headers,data:{name:'Atleta Focus',email:'focus-browser@example.test',password:'senha-ficticia-12345',role:'student'}})).status()).toBe(201);
  let fail=false;
  await page.route('**/api/me/workout-calendar?*',route=>{
    if(fail)return route.fulfill({status:503,json:{error:'Histórico indisponível'}});
    const month=new URL(route.request().url()).searchParams.get('month');
    const days=month==='2026-11'?[2,4,6,9,11,13,16,18,20,23,25].map(day=>({date:'2026-11-'+String(day).padStart(2,'0'),count:1})):[];
    return route.fulfill({json:{month,days,total:days.length}});
  });
  await page.setViewportSize({width:390,height:896});await page.goto(base);
  await expect(page.getByRole('heading',{name:'Olá, atleta!'})).toBeVisible();
  await expect(page.getByTestId('student-month-total')).toHaveText('11');
  await expect(page.getByLabel('26/11/2026, Hoje, Sem registro',{exact:true})).toBeVisible();
  await expect(page.getByLabel('27/11/2026, Futuro',{exact:true})).toBeVisible();
  await expect(page.getByRole('tab',{name:'Início',exact:true})).toHaveAttribute('aria-selected','true');
  await page.screenshot({path:'data/student-focus-390.png'});
  await page.getByRole('button',{name:'Próximo mês',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Dezembro 2026'})).toBeVisible();
  await expect(page.getByTestId('student-month-total')).toHaveText('0');
  await page.getByRole('button',{name:'Mês anterior',exact:true}).click();
  await expect(page.getByTestId('student-month-total')).toHaveText('11');
  await page.getByRole('button',{name:'Ativar tema claro',exact:true}).click();
  await expect(page.getByRole('button',{name:'Ativar tema escuro',exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'Notificações',exact:true})).toHaveCSS('background-color','rgb(255, 249, 240)');
  await page.screenshot({path:'data/student-focus-light-390.png',animations:'disabled'});
  await page.getByRole('button',{name:'Notificações',exact:true}).click();
  await expect(page.getByText('Nenhum treino publicado por enquanto.',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Fechar',exact:true}).click();
  await page.getByRole('link',{name:'Meus treinos',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Meus treinos',exact:true})).toBeVisible();
  await page.getByRole('tab',{name:'Perfil',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Meu perfil',exact:true})).toBeVisible();
  await expect(page.getByLabel('Código de convite',{exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'Sair da conta',exact:true})).toBeVisible();
  fail=true;await page.getByRole('tab',{name:'Início',exact:true}).click();
  await expect(page.getByRole('button',{name:'Tentar carregar histórico',exact:true})).toBeVisible();
  fail=false;await page.getByRole('button',{name:'Tentar carregar histórico',exact:true}).click();
  await expect(page.getByTestId('student-month-total').filter({visible:true})).toHaveText('11');
  for(const width of [320,1280]){await page.setViewportSize({width,height:896});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);}
  expect(errors).toEqual([]);
});
test("administração lista perfis e restringe professores comuns", async ({page}) => {
  const headers={"X-Requested-With":"TaPago"};
  await provisionBrowserPersonal(db,page.request,base,{headers,data:{name:"Admin Navegador",email:"admin-browser@example.test",role:"personal",password:"senha-ficticia-12345"}});
  const account=await db.user.findUniqueOrThrow({where:{email:"admin-browser@example.test"}});
  authorizeFixtureAdmin(account.id);
  await page.goto(base+"/administracao");
  await expect(page.getByRole('heading',{name:'Administração',exact:true})).toBeVisible();
  await page.getByRole('textbox',{name:'Buscar nome ou e-mail'}).fill('admin-browser@example.test');
  await expect(page.getByText('Admin Navegador',{exact:true}).last()).toBeVisible();
  await expect(page.getByText('Conta com login',{exact:true})).toBeVisible();
  await page.getByRole('button', { name: 'Adicionar professor', exact: true }).click();
  await page.getByLabel('Nome do professor', { exact: true }).fill('Professor Criado');
  await page.getByLabel('E-mail do professor', { exact: true }).fill('created-professor@example.test');
  await page.getByLabel('Nova senha', { exact: true }).fill('NovaSenha123!');
  await page.getByLabel('Confirmar nova senha', { exact: true }).fill('NovaSenha123!');
  await page.getByRole('button', { name: 'Cadastrar professor', exact: true }).click();
  await expect(page.getByText('Professor cadastrado com acesso autorizado.', { exact: true })).toBeVisible();
  await page.getByRole('textbox', { name: 'Buscar nome ou e-mail' }).fill('created-professor@example.test');
  await page.getByRole('button', { name: 'Redefinir senha de Professor Criado', exact: true }).click();
  await page.getByLabel('Nova senha', { exact: true }).fill('OutraSenha123!');
  await page.getByLabel('Confirmar nova senha', { exact: true }).fill('OutraSenha123!');
  await page.getByRole('button', { name: 'Salvar nova senha', exact: true }).click();
  await expect(page.getByText('Senha redefinida. As sessões anteriores foram encerradas.', { exact: true })).toBeVisible();
  const synthetic = await db.student.create({ data: { name: 'Aluno Excluir Navegador', personalId: account.id, startDate: '2026-11-27', mainGoal: '' } });
  await page.getByRole('textbox', { name: 'Buscar nome ou e-mail' }).fill(synthetic.name);
  await page.getByRole('button', { name: 'Excluir aluno Aluno Excluir Navegador', exact: true }).click();
  await page.getByRole('button', { name: 'Cancelar', exact: true }).click();
  expect(await db.student.findUnique({ where: { id: synthetic.id } })).not.toBeNull();
  await page.getByRole('button', { name: 'Excluir aluno Aluno Excluir Navegador', exact: true }).click();
  await page.getByRole('button', { name: 'Confirmar', exact: true }).click();
  await expect(page.getByText('Aluno excluído.', { exact: true })).toBeVisible();
  expect(await db.student.findUnique({ where: { id: synthetic.id } })).toBeNull();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('textbox', { name: 'Buscar nome ou e-mail' }).fill('created-professor@example.test');
  await expect(page.getByText('Professor Criado', { exact: true })).toBeVisible();
  await page.screenshot({ path: 'data/admin-actions-mobile.png', fullPage: true });
  await provisionBrowserPersonal(db,page.request,base,{headers,data:{name:"Professor Sem Admin",email:"ordinary-browser@example.test",role:"personal",password:"senha-ficticia-12345"}});
  await page.goto(base+"/administracao");
  await expect(page.getByRole('heading',{name:'Administração',exact:true})).toHaveCount(0);
  expect((await page.request.get(base+'/api/admin/profiles')).status()).toBe(403);
});
process.env.PERSONAL_MEDIA_DIRECTORY = path.join(folder, "media");
process.env.PERSONAL_PUSH_DIRECTORY = path.join(folder, "push");
let server: Server;
let base: string;
test.beforeEach(async({page},info)=>{
  await page.addInitScript(()=>{(window as any).__whatsappDrafts=[];window.open=(()=>({closed:false,opener:null,close(){this.closed=true;},location:{replace(url:string){(window as any).__whatsappDrafts.push(url);}}})) as any;});
    if(!info.title.includes('convite inicial')&&!info.title.includes('controle Focus'))await page.addLocatorHandler(page.getByRole('button',{name:'Agora não',exact:true}),async locator=>{await locator.click();});
});

test("convite inicial pede permissão por um toque e respeita a escolha ao recarregar",async({page})=>{
  await provisionBrowserPersonal(db,page.request,base,{headers:{"X-Requested-With":"TaPago"},data:{name:"Personal Convite",email:"offer-browser@example.test",password:"senha-ficticia-12345"}});
  await page.goto(base+'/');
  await expect(page.getByText('Receber notificações?',{exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'Permitir notificações',exact:true})).toBeVisible();
  expect(await page.evaluate(()=>Notification.permission)).toBe('default');
  await page.getByRole('button',{name:'Agora não',exact:true}).click();
  await page.reload();
  await expect(page.getByRole('button',{name:'Novidades',exact:true})).toBeVisible();
  await expect(page.getByText('Receber notificações?',{exact:true})).toHaveCount(0);
});

test("avisos mostram treino concluído, marcam leitura e registram worker sem cache", async ({ page, context }) => {
  const headers = { "X-Requested-With": "TaPago" };
  await provisionBrowserPersonal(db,page.request,base,{headers,data:{name:"Personal Avisos",email:"notice-browser@example.test",role:"personal",password:"senha-ficticia-12345"}});
  let unread=0;
  const item={id:'news-fixture',kind:'workout_completed',title:'Aluno Sintético concluiu Treino A.',createdAt:'2026-11-01T12:00:00.000Z',url:'/alunos/cadastros',read:false};
  await page.route("**/api/notifications/summary",route=>route.fulfill({json:{pending:0,unread}}));
  await page.route("**/api/notifications/feed",route=>route.fulfill({json:unread?[item]:[{...item,read:true}]}));
  await page.route("**/api/notifications/read",route=>{unread=0;return route.fulfill({json:{ok:true}});});
  await page.setViewportSize({width:390,height:844});
  await page.goto(base+"/");
  await page.getByRole("button",{name:"Novidades",exact:true}).click();
  await expect(page.getByText("Tudo em dia",{exact:true})).toBeVisible();
  unread=1;
  await page.getByRole("button",{name:"Atualizar novidades",exact:true}).click();
  await expect(page.getByTestId('news-unread-dot')).toBeVisible();
  await page.getByRole("button",{name:"Não lida: Aluno Sintético concluiu Treino A.",exact:true}).click();
  await expect(page).toHaveURL(base+"/alunos/cadastros");
  await page.getByRole("button",{name:"Novidades",exact:true}).click();
  await expect(page.getByText("Tudo em dia",{exact:true})).toBeVisible();
  await expect(page.getByTestId('news-unread-dot')).toHaveCount(0);
  await context.grantPermissions(["notifications"]);
  await page.evaluate(async()=>{await navigator.serviceWorker.register('/notifications-sw.js');await navigator.serviceWorker.ready;});
  const cdp=await context.newCDPSession(page);
  const registered=new Promise<string>(resolve=>cdp.on('ServiceWorker.workerRegistrationUpdated',event=>{
    const found=event.registrations.find((registration:any)=>registration.scopeURL===base+'/');if(found)resolve(found.registrationId);
  }));
  await cdp.send('ServiceWorker.enable');
  const registration=await page.evaluate(async()=>({scope:(await navigator.serviceWorker.ready).scope,cache:await caches.keys()}));
  expect(registration.scope).toBe(base+'/');expect(registration.cache).toEqual([]);
  await cdp.send('ServiceWorker.deliverPushMessage',{origin:base,registrationId:await registered,data:''});
  await expect.poll(()=>page.evaluate(async()=> (await (await navigator.serviceWorker.ready).getNotifications()).length)).toBeGreaterThan(0);
  const notice=await page.evaluate(async()=>{
    const registration=await navigator.serviceWorker.ready;
    const notifications=await registration.getNotifications();const title=notifications[0]?.title;notifications.forEach(notification=>notification.close());return title;
  });
  expect(notice).toBe('Novidade no Tá Pago');await cdp.detach();
});

test('destino da notificação abre aceite do cadastro e continua após login',async({page})=>{
 const headers={'X-Requested-With':'TaPago'},email='notification-click@example.test',password='senha-ficticia-12345';
 await provisionBrowserPersonal(db,page.request,base,{headers,data:{name:'Personal Clique',email,password,role:'personal'}});
 const enrollment={id:'click-fixture',kind:'enrollment',title:'Aluno Sintético enviou um cadastro.',createdAt:'2026-11-01T12:00:00.000Z',url:'/alunos/cadastros',read:false};
 let news=enrollment;
 await page.route('**/api/notifications/feed',route=>route.fulfill({json:[news]}));
 await page.route('**/api/notifications/read',route=>route.fulfill({json:{ok:true}}));
 await page.route('**/api/enrollment/requests',route=>route.fulfill({json:[{id:'click-fixture',name:'Aluno do Aviso',email:'notice-student@example.test',phone:'11999990000',goals:['Outro'],status:'pending',createdAt:'2026-11-01T12:00:00.000Z',studentId:null},{id:'other-fixture',name:'Outro Cadastro',email:'other-notice@example.test',phone:'11999990001',goals:['Outro'],status:'pending',createdAt:'2026-11-01T11:00:00.000Z',studentId:null}]}));
 await page.goto(base+'/notificacao?aviso=click-fixture');
 await expect(page).toHaveURL(base+'/alunos/cadastros?cadastro=click-fixture');
 await expect(page.getByRole('heading',{name:'Cadastros recebidos',exact:true})).toBeVisible();
 await expect(page.getByText('Aluno do Aviso',{exact:true})).toBeVisible();
 await expect(page.getByText('Outro Cadastro',{exact:true})).toHaveCount(0);
 await expect(page.getByRole('button',{name:'Aprovar',exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:'Recusar',exact:true})).toBeVisible();
 const student=await(await page.request.post(base+'/api/students',{headers,data:{name:'Aluno Destino',startDate:'2026-11-01',mainGoal:'Mobilidade'}})).json();
 news={...enrollment,id:'completion-fixture',kind:'workout_completed',url:`/alunos/${student.id}`};
 await page.goto(base+'/notificacao?aviso=completion-fixture');await expect(page).toHaveURL(base+`/alunos/${student.id}`);
 await expect(page.getByRole('tab',{name:'Visão geral',exact:true})).toHaveAttribute('aria-selected','true');
 news=enrollment;
 await page.request.post(base+'/api/auth/logout',{headers,data:{}});
 await page.goto(base+'/notificacao?aviso=click-fixture');
 await page.getByLabel('E-mail',{exact:true}).fill(email);await page.getByLabel('Senha',{exact:true}).fill(password);
 await page.getByRole('button',{name:'Entrar',exact:true}).click();
 await expect(page).toHaveURL(base+'/alunos/cadastros?cadastro=click-fixture');
 await expect(page.getByRole('heading',{name:'Cadastros recebidos',exact:true})).toBeVisible();
});

test('convite inicial no APK usa ponte nativa para ativar, testar e desativar notificações',async({page})=>{
 await provisionBrowserPersonal(db,page.request,base,{headers:{'X-Requested-With':'TaPago'},data:{name:'Personal Android',email:'native-browser@example.test',password:'senha-ficticia-12345',role:'personal'}});
 await page.addInitScript(()=>{
  Object.defineProperty(navigator,'userAgent',{value:navigator.userAgent+' TaPagoAndroid/1.1.0'});
  let state={supported:true,nativeApp:true,enabled:false,wanted:false,blocked:false,permission:false,installation:'01234567-89ab-cdef-0123-456789abcdef',token:'synthetic-native-browser-token:1234567890'};
  const bridge={onmessage:null as ((event:MessageEvent<string>)=>void)|null,postMessage(value:string){
   const request=JSON.parse(value);let result={...state};
   if(request.action==='pushEnable'){state.permission=true;result={...state};}
   if(request.action==='pushConfirm'){state.enabled=true;state.wanted=true;result={...state};}
   if(request.action==='pushDisable'){state={...state,enabled:false,wanted:false};}
   setTimeout(()=>bridge.onmessage?.(new MessageEvent('message',{data:JSON.stringify({id:request.id,result})})),0);
  }};Object.defineProperty(window,'TaPagoAndroid',{value:bridge});
 });
 let subscriptions=0,unsubscriptions=0,tests=0;
 await page.route('**/api/notifications/android/subscribe',async route=>{expect(route.request().postDataJSON().installation).toBe('01234567-89ab-cdef-0123-456789abcdef');subscriptions++;await route.fulfill({json:{binding:'0123456789abcdef0123456789abcdef'}});});
 await page.route('**/api/notifications/android/unsubscribe',async route=>{unsubscriptions++;await route.fulfill({json:{ok:true}});});
 await page.route('**/api/notifications/android/test',async route=>{tests++;await route.fulfill({json:{ok:true}});});
 await page.goto(base+'/');await page.getByRole('button',{name:'Permitir notificações',exact:true}).click();
 await page.getByRole('button',{name:'Novidades',exact:true}).click();await page.getByRole('button',{name:'Notificações neste aparelho',exact:true}).click();
 await expect(page.getByText('Notificações ativadas neste aparelho.',{exact:true})).toBeVisible();expect(subscriptions).toBeGreaterThan(0);
 await page.getByRole('button',{name:'Testar alerta com app fechado',exact:true}).click();await expect.poll(()=>tests).toBe(1);
 await page.getByRole('button',{name:'Desativar neste aparelho',exact:true}).click();await expect.poll(()=>unsubscriptions).toBe(1);
 await expect(page.getByRole('button',{name:'Ativar notificações neste aparelho',exact:true})).toBeVisible();
});

test("analisar cadastros abre diretamente aprovação e recusa sem mostrar o link", async ({ page }) => {
  const headers={"X-Requested-With":"TaPago"};
  await provisionBrowserPersonal(db,page.request,base,{headers,data:{name:"Personal Revisão",email:"review-browser@example.test",role:"personal",password:"senha-ficticia-12345"}});
  let status="pending",received=false;
  await page.clock.install();
  await page.route("**/api/notifications/summary",route=>route.fulfill({json:{pending:status==="pending"?1:0,unread:1}}));
  await page.route("**/api/notifications/feed",route=>route.fulfill({json:received?[{id:'review-fixture',kind:'enrollment',title:'Aluno Revisão enviou um cadastro.',createdAt:'2026-11-01T12:00:00.000Z',url:'/alunos/cadastros?cadastro=review-fixture',read:false}]:[]}));
  await page.route("**/api/notifications/read",route=>route.fulfill({json:{ok:true}}));
  await page.route("**/api/enrollment/requests",route=>route.fulfill({json:[{id:"review-fixture",name:"Aluno Revisão",email:"review@example.test",phone:"00000000000",goals:["Outro"],status,createdAt:"2026-11-01T12:00:00.000Z",studentId:null}]}));
  await page.route("**/api/enrollment/requests/review-fixture/status",route=>{status=route.request().postDataJSON().status;return route.fulfill({json:{ok:true}});});
  await page.route("**/api/enrollment/requests/review-fixture/access",route=>route.fulfill({json:{name:'Aluno Revisão',email:'review@example.test',phone:'11999990000',url:base+'/ativar?convite='+'a'.repeat(64),linked:false}}));
  await page.setViewportSize({width:390,height:740});
  await page.goto(base+"/");
  await page.getByRole("button",{name:"Novidades, 1 não lidas",exact:true}).click();
  await expect(page.getByText("Nenhuma novidade por enquanto.",{exact:true})).toBeVisible();
  received=true;await page.clock.runFor(16000);
  await page.getByRole("button",{name:"Não lida: Aluno Revisão enviou um cadastro.",exact:true}).click();
  await expect(page).toHaveURL(base+"/alunos/cadastros?cadastro=review-fixture");
  await expect(page.getByText("Cadastros recebidos",{exact:true})).toBeVisible();
  await expect(page.getByLabel("URL de cadastro",{exact:true})).toHaveCount(0);
  await expect(page.getByRole("radio",{name:"Seção: Link",exact:true})).toHaveCount(0);
  for(const name of ["Aprovar","Recusar"]){
    const button=page.getByRole("button",{name,exact:true});await expect(button).toBeVisible();
    const bounds=await button.boundingBox();expect(bounds!.y+bounds!.height).toBeLessThanOrEqual(740);
  }
  await page.getByRole("button",{name:"Recusar",exact:true}).click();
  await page.getByRole("button",{name:"Confirmar",exact:true}).click();
  await expect(page.getByText("Nenhum cadastro aguardando aprovação.",{exact:true})).toBeVisible();
  status="pending";await page.reload();
  await page.getByRole("button",{name:"Aprovar",exact:true}).click();
  await expect(page.getByText("Aluno aprovado.",{exact:true})).toBeVisible();
  await expect(page.getByText("Nenhum cadastro aguardando aprovação.",{exact:true})).toBeVisible();
});

test("cadastro salva exercício sem preencher grupo muscular", async ({ page }) => {
  const headers = { "X-Requested-With": "TaPago" };
  await provisionBrowserPersonal(db, page.request, base, { headers, data: {
    name: "Professor Grupo Opcional", email: "optional-muscle@example.test", role: "personal", password: "senha-ficticia-12345",
  } });
  await page.goto(base + "/exercicios");
  await page.getByRole("button", { name: "Criar exercício", exact: true }).click();
  await expect(page.getByLabel("Grupo muscular (opcional)", { exact: true })).toHaveValue("");
  await page.getByRole("button", { name: "Listar Grupo muscular", exact: true }).click();
  await page.getByRole("button", { name: "Grupo muscular: Peitoral", exact: true }).click();
  await expect(page.getByLabel("Grupo muscular (opcional)", { exact: true })).toHaveValue("Peitoral");
  await page.getByLabel("Grupo muscular (opcional)", { exact: true }).fill("");
  await page.getByLabel("Nome do exercício *", { exact: true }).fill("Mobilidade sem grupo");
  await page.getByLabel("Categoria *", { exact: true }).fill("Mobilidade");
  const saved = page.waitForResponse(r => r.url().endsWith('/api/exercises') && r.request().method() === 'POST');
  await page.getByRole("button", { name: "Salvar exercício", exact: true }).click();
  const response = await saved;
  expect(response.status()).toBe(201);
  expect((await response.json()).muscleGroup).toBe("");
  await expect(page.getByRole("button", { name: "Expandir exercício Mobilidade sem grupo", exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: "Expandir exercício Mobilidade sem grupo", exact: true })).toBeVisible();
});

test("upload de MP4 salva e reproduz no player próprio sem iframe do YouTube", async ({ page }) => {
  const headers = { "X-Requested-With": "TaPago" };
  await provisionBrowserPersonal(db, page.request, base, { headers, data: {
    name: "Personal Upload", email: "upload-browser@example.test", role: "personal", password: "senha-ficticia-12345",
  } });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(base + "/exercicios");
  await page.getByRole("button", { name: "Criar exercício", exact: true }).click();
  await page.getByLabel("Nome do exercício *", { exact: true }).fill("Vídeo próprio sintético");
  await page.getByLabel("Grupo muscular (opcional)", { exact: true }).fill("Geral");
  await page.getByLabel("Categoria *", { exact: true }).fill("Mobilidade");
  await page.getByRole("radio", { name: "Vídeo do exercício: Enviar vídeo", exact: true }).click();
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Selecionar vídeo do dispositivo", exact: true }).click();
  await (await chooser).setFiles(path.resolve("tests/personal/fixtures/exercise.mp4"));
  await expect(page.getByText("exercise.mp4", { exact: true })).toBeVisible();
  await page.getByRole("radio", { name: "Vídeo do exercício: Enviar vídeo", exact: true }).click();
  await expect(page.getByText("exercise.mp4", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Salvar exercício", exact: true }).click();
  const thumbnail = page.getByLabel("Miniatura: Vídeo próprio sintético", { exact: true });
  await expect(thumbnail).toBeVisible();
  await expect.poll(() => thumbnail.evaluate((element: HTMLVideoElement) =>
    element.readyState >= 2 && element.videoWidth > 0 && element.currentTime > 0 && element.paused && element.muted && !element.controls,
  )).toBe(true);
  await page.getByRole("button", { name: "Expandir exercício Vídeo próprio sintético", exact: true }).click();
  const video = page.getByLabel("Vídeo: Vídeo próprio sintético", { exact: true });
  await expect(video).toHaveAttribute("src", /\/api\/exercise-videos\/.+\.mp4$/);
  await expect(page.locator("iframe")).toHaveCount(0);
  expect(await video.evaluate((element: HTMLVideoElement) => element.muted)).toBe(true);
  await video.evaluate(async (element: HTMLVideoElement) => { await element.play(); });
  await expect.poll(() => video.evaluate((element: HTMLVideoElement) => element.currentTime)).toBeGreaterThan(0.2);
  await video.evaluate((element: HTMLVideoElement) => { element.muted=false;element.volume=1; });
  await expect.poll(()=>video.evaluate((element:HTMLVideoElement)=>element.muted&&element.volume===0)).toBe(true);
  await page.reload();
  await expect.poll(() => thumbnail.evaluate((element: HTMLVideoElement) => element.readyState >= 2 && element.currentTime > 0 && element.paused)).toBe(true);
  await page.getByRole("button", { name: "Expandir exercício Vídeo próprio sintético", exact: true }).click();
  await expect(video).toBeVisible();
});

test('busca por trechos separados encontra rosca direta e tríceps máquina', async ({ page }) => {
  const headers = { 'X-Requested-With': 'TaPago' };
  await provisionBrowserPersonal(db, page.request, base, { headers, data: { name: 'Professor Trechos', email: 'term-search@example.test', password: 'senha-ficticia-12345' } });
  const names = ['Rosca Direta com Halteres', 'Rosca Direta na polia baixa', 'Rosca Direta com barra'];
  for (const name of [...names, 'Rosca Martelo de teste', 'Tríceps na máquina de teste']) await page.request.post(base+'/api/exercises', { headers, data: { name, muscleGroup: 'Braços', category: 'Musculação' } });
  await page.goto(base+'/exercicios');
  const search = page.getByLabel('Buscar exercícios...', { exact: true });
  for (const value of ['ros di', '  DI   RÓS  ']) {
    await search.fill(value);
    for (const name of names) await expect(page.getByRole('button', { name: `Expandir exercício ${name}`, exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Expandir exercício Rosca Martelo de teste', exact: true })).toHaveCount(0);
  }
  await search.fill('tri ma');
  await expect(page.getByRole('button', { name: 'Expandir exercício Tríceps na máquina de teste', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Expandir exercício Rosca Direta com Halteres', exact: true })).toHaveCount(0);
  await search.fill('ros inexistente');
  await expect(page.getByRole('button', { name: 'Expandir exercício Rosca Direta com Halteres', exact: true })).toHaveCount(0);
});

test('busca da biblioteca encontra exercícios com ou sem acentos e preserva os nomes', async ({ page }) => {
  const headers = { 'X-Requested-With': 'TaPago' };
  await provisionBrowserPersonal(db, page.request, base, { headers, data: { name: 'Professor Busca', email: 'accent-search@example.test', password: 'senha-ficticia-12345' } });
  for (const name of ['Tríceps extensão busca fácil', 'Triceps extensao busca facil']) {
    expect((await page.request.post(base+'/api/exercises', { headers, data: { name, muscleGroup: 'Tríceps', category: 'Musculação' } })).status()).toBe(201);
  }
  await page.goto(base+'/exercicios');
  const search = page.getByLabel('Buscar exercícios...', { exact: true });
  for (const value of ['triceps extensao busca facil', 'TRÍCEPS EXTENSÃO BUSCA FÁCIL', '  tríceps extensão busca fácil  ', 'tri\u0301ceps extensa\u0303o busca fa\u0301cil']) {
    await search.fill(value);
    for (const name of ['Tríceps extensão busca fácil', 'Triceps extensao busca facil']) await expect(page.getByRole('button', { name: `Expandir exercício ${name}`, exact: true })).toBeVisible();
  }
  await search.fill('nenhum exercício com este nome');
  await expect(page.getByRole('button', { name: 'Expandir exercício Tríceps extensão busca fácil', exact: true })).toHaveCount(0);
});

test("favoritos da biblioteca persistem após recarga e combinam com a busca", async ({ page }) => {
  const headers = { "X-Requested-With": "TaPago" };
  await provisionBrowserPersonal(db, page.request, base, { headers, data: {
    name: "Personal Favoritos", email: "favorites-browser@example.test", password: "senha-ficticia-12345",
  } });
  for (const name of ["Agachamento favorito", "Remada comum"]) {
    await page.request.post(base + "/api/exercises", { headers, data: { name, muscleGroup: "Geral", category: "Musculação" } });
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(base + "/exercicios");
  await page.getByRole("button", { name: "Favoritar exercício Agachamento favorito", exact: true }).click();
  await expect(page.getByRole("button", { name: "Remover dos favoritos Agachamento favorito", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.reload();
  await expect(page.getByRole("button", { name: "Remover dos favoritos Agachamento favorito", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Favoritos", exact: true }).click();
  await expect(page.getByRole("button", { name: "Expandir exercício Remada comum", exact: true })).toHaveCount(0);
  await page.getByLabel("Buscar exercícios...", { exact: true }).fill("remada");
  await expect(page.getByText("Nenhum favorito neste filtro", { exact: true })).toBeVisible();
  await page.getByLabel("Buscar exercícios...", { exact: true }).fill("");
  await page.getByRole("button", { name: "Remover dos favoritos Agachamento favorito", exact: true }).click();
  await expect(page.getByText("Nenhum favorito neste filtro", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: "Favoritar exercício Agachamento favorito", exact: true })).toHaveAttribute("aria-pressed", "false");
});

test("cadastro simplificado mostra somente os campos pedidos e prepara acesso no WhatsApp", async ({ page }) => {
  await provisionBrowserPersonal(db, page.request, base, { headers: { "X-Requested-With": "TaPago" }, data: {
    name: "Professor Cadastro", email: "simple-registration@example.test", password: "teste123",
  } });
  await page.goto(base + "/");
  await page.getByRole("button", { name: "Adicionar aluno", exact: true }).click();
  for (const text of ["Acompanhamento", "Saúde e segurança", "Objetivo principal", "Status", "Programa vigente", "Início do acompanhamento"]) {
    await expect(page.getByRole("textbox", { name: new RegExp(text) })).toHaveCount(0);
  }
  await expect(page.getByRole("button", { name: "País / DDI", exact: true })).toContainText("Brasil +55");
  await expect(page.getByRole("img", { name: "Bandeira do Brasil", exact: true })).toBeVisible();
  await expect(page.getByLabel("Número com DDI", { exact: true })).toHaveValue("");
  await expect(page.getByText("+55", { exact: true })).toBeVisible();
  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(page.getByRole("button", { name: "Salvar", exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.screenshot({ path: `data/student-registration-${width}.png`, animations: "disabled" });
  }
  await page.getByRole("button", { name: "Selecione grupo", exact: true }).click();
  await page.getByRole("radio", { name: "Criar novo grupo", exact: true }).click();
  await page.getByLabel("Nome do novo grupo", { exact: true }).fill("Turma especial");
  await page.getByLabel("Nome completo", { exact: true }).fill("Aluno Cadastro");
  await page.getByLabel("E-mail", { exact: true }).fill("simple-student@example.test");
  await page.getByLabel("Número com DDI", { exact: true }).fill("+5511999990000");
  await page.getByRole("button", { name: "Gênero", exact: true }).click();
  await page.getByRole("radio", { name: "Prefiro não informar", exact: true }).click();
  await page.getByRole("checkbox", { name: "Enviar informações de acesso ao aluno", exact: true }).click();
  const response = page.waitForResponse((r) => r.url().endsWith("/api/students") && r.request().method() === "POST");
  await page.getByRole("button", { name: "Salvar", exact: true }).click();
  const created = await (await response).json();
  await page.waitForURL(`**/alunos/${created.id}`);
  expect(created.trainingGroup).toBe("Turma especial");
  const drafts = await page.evaluate(() => (window as any).__whatsappDrafts as string[]);
  expect(drafts).toHaveLength(1);
  expect(drafts[0]).toContain("https://wa.me/5511999990000?");
  expect(decodeURIComponent(drafts[0])).toContain(`Senha inicial: ${created.access.password}`);
  expect(decodeURIComponent(drafts[0])).toContain('Login: simple-student@example.test');
  expect(decodeURIComponent(drafts[0])).toContain(created.access.url);
  expect(created.access.password).toMatch(/^\d{4}$/);
  expect((await page.request.get(base + "/api/student-groups")).ok()).toBe(true);
});

for (const theme of ['dark', 'light']) test(`convite inicial com senha numérica permite troca e configurações da conta ${theme}`, async ({ page }) => {
  await page.addInitScript(value => localStorage.setItem('tapago.theme', value), theme);
  await page.setViewportSize({width:390,height:844});
  const headers={'X-Requested-With':'TaPago'};
  await provisionBrowserPersonal(db,page.request,base,{headers,data:{name:'Professor Acesso',email:`pin-teacher-${theme}@example.test`,password:'senha-professor-123',role:'personal'}});
  const response=await page.request.post(base+'/api/students',{headers,data:{name:'Aluno Primeiro Acesso',email:`pin-pupil-${theme}@example.test`,phone:'+5511999990000',startDate:'2026-11-26',sendAccess:true}});
  expect(response.status()).toBe(201);const student=await response.json();expect(student.access.password).toMatch(/^\d{4}$/);
  await page.request.post(base+'/api/auth/logout',{headers});
  await page.goto(student.access.url);await expect(page.getByLabel('E-mail',{exact:true})).toHaveValue(student.email);
  await page.getByLabel('Senha',{exact:true}).fill(student.access.password);await page.getByRole('button',{name:'Entrar',exact:true}).click();
  await expect(page.getByText('Seu primeiro acesso',{exact:true})).toBeVisible();
  await page.screenshot({path:`data/student-initial-password-${theme}.png`});
  if(theme==='dark'){
    await page.getByLabel('Senha atual',{exact:true}).fill(student.access.password);
    await page.getByLabel('Nova senha',{exact:true}).fill('senha-nova-123');
    await page.getByLabel('Confirmar nova senha',{exact:true}).fill('senha-nova-123');
    await page.getByRole('button',{name:'Salvar nova senha',exact:true}).click();
    await expect(page.getByText('Seu primeiro acesso',{exact:true})).toHaveCount(0);
  }else await page.getByRole('button',{name:'Agora não',exact:true}).click();
  await page.goto(base+'/perfil');await page.getByRole('button',{name:'Configurações da conta',exact:true}).click();
  await page.getByLabel('Senha atual',{exact:true}).fill('senha-incorreta');
  await page.getByLabel('Nova senha',{exact:true}).fill('senha-final-123');await page.getByLabel('Confirmar nova senha',{exact:true}).fill('diferente');
  await page.getByRole('button',{name:'Salvar nova senha',exact:true}).click();await expect(page.getByText('As senhas não coincidem.',{exact:true})).toBeVisible();
  await page.getByLabel('Confirmar nova senha',{exact:true}).fill('senha-final-123');await page.getByRole('button',{name:'Salvar nova senha',exact:true}).click();await expect(page.getByText('A senha atual está incorreta.',{exact:true})).toBeVisible();
  await page.getByLabel('Senha atual',{exact:true}).fill(theme==='dark'?'senha-nova-123':student.access.password);await page.getByRole('button',{name:'Salvar nova senha',exact:true}).click();
  await expect(page.getByText('Senha alterada com sucesso. Você continua conectado.',{exact:true})).toBeVisible();await page.getByRole('button',{name:'Concluir',exact:true}).click();
  expect((await (await page.request.get(base+'/api/auth/status')).json()).user).toMatchObject({id:student.accountId,passwordChangeSuggested:false});
  await page.reload();await expect(page.getByRole('button',{name:'Configurações da conta',exact:true})).toBeVisible();
});

for (const theme of ['dark', 'light']) test(`cadastro manual seleciona nascimento no calendário e salva data ISO ${theme}`, async ({ page }) => {
  await page.addInitScript(value => localStorage.setItem('tapago.theme', value), theme);
  await provisionBrowserPersonal(db, page.request, base, { headers: { "X-Requested-With": "TaPago" }, data: {
    name: "Personal Máscaras", email: `mask-personal-${theme}@example.test`, role: "personal", password: "senha-ficticia-12345",
  } });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(base + "/");
  await page.getByRole("button", { name: "Adicionar aluno", exact: true }).click();
  const birth = page.getByRole('button', { name: /^Escolher data de nascimento:/ });
  const phone = page.getByLabel("Número com DDI", { exact: true });
  await expect(birth).toContainText('DD/MM/AAAA');
  await expect(phone).toHaveValue("");
  await expect(page.getByLabel("Início do acompanhamento *", { exact: true })).toHaveCount(0);
  await page.getByLabel("Nome completo", { exact: true }).fill("Aluno Máscara");
  await page.getByLabel("E-mail", { exact: true }).fill(`mascara-manual-${theme}@example.test`);
  await page.getByRole("button", { name: "Selecione grupo", exact: true }).click();
  await page.getByRole("radio", { name: "Online", exact: true }).click();
  await birth.click();
  const calendar = page.getByTestId('activity-date-calendar');
  await expect(calendar.getByRole('button', { name: /, hoje$/ })).toBeVisible();
  await page.getByRole('button', { name: 'Ano de nascimento', exact: true }).click();
  await page.getByRole('radio', { name: '2000', exact: true }).click();
  await page.getByRole('button', { name: 'Mês de nascimento', exact: true }).click();
  await page.getByRole('radio', { name: 'fevereiro', exact: true }).click();
  await expect(calendar.getByRole('button', { name: '29/02/2000', exact: true })).toBeVisible();
  await expect(calendar.getByRole('button', { name: '30/02/2000', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Ano de nascimento', exact: true }).click();
  await page.getByRole('radio', { name: '1990', exact: true }).click();
  await page.getByRole('button', { name: 'Mês de nascimento', exact: true }).click();
  await page.getByRole('radio', { name: 'agosto', exact: true }).click();
  await calendar.getByRole('button', { name: '25/08/1990', exact: true }).click();
  await phone.pressSequentially("11912345678");
  await expect(birth).toContainText('25/08/1990');
  await expect(phone).toHaveValue("11912345678");
  await birth.click();
  await expect(calendar.getByRole('button', { name: '25/08/1990', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.screenshot({path:`data/student-birth-calendar-${theme}.png`});
  await page.getByRole('button', { name: 'Limpar data de nascimento', exact: true }).click();
  await expect(birth).toContainText('DD/MM/AAAA');
  await birth.click();
  await page.getByRole('button', { name: 'Ano de nascimento', exact: true }).click();
  await page.getByRole('radio', { name: '1990', exact: true }).click();
  await page.getByRole('button', { name: 'Mês de nascimento', exact: true }).click();
  await page.getByRole('radio', { name: 'agosto', exact: true }).click();
  await calendar.getByRole('button', { name: '25/08/1990', exact: true }).click();
  const savedResponse = page.waitForResponse(response => response.url().endsWith("/api/students") && response.request().method() === "POST");
  await page.getByRole("button", { name: "Salvar", exact: true }).click();
  const saved = await savedResponse;
  expect(saved.status()).toBe(201);
  expect(saved.request().postDataJSON().birthDate).toBe("1990-08-25");
  expect(saved.request().postDataJSON().phone).toBe("+5511912345678");
  const student = await saved.json();
  await page.waitForURL(`**/alunos/${student.id}`);
  await page.getByRole("button", { name: "Opções do aluno", exact: true }).click();
  await page.getByRole("button", { name: "Editar cadastro", exact: true }).click();
  await expect(page.getByLabel('Data de nascimento', { exact: true })).toHaveValue('25/08/1990');
  await expect(page.getByLabel("Telefone", { exact: true })).toHaveValue("(11) 9 1234 5678");
});

test("cadastro público cria somente aluno e não oferece perfil de personal", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(base + "/entrar");
  await page.getByRole("button", { name: "Criar minha conta", exact: true }).click();
  await expect(page.getByText("Cadastro para alunos. O acesso de personal depende de autorização.", { exact: true })).toBeVisible();
  await expect(page.getByRole("radio", { name: /personal/i })).toHaveCount(0);
  await page.getByLabel("Seu nome", { exact: true }).fill("Aluno de teste");
  await page.getByLabel("E-mail", { exact: true }).fill("signup-student-browser@example.test");
  await page.getByLabel("Senha", { exact: true }).fill("senha-ficticia-12345");
  const registration = page.waitForResponse(response => response.url().endsWith("/api/auth/register") && response.request().method() === "POST");
  await page.getByRole("button", { name: "Criar conta", exact: true }).click();
  const response = await registration;
  expect(response.status()).toBe(201);
  expect((await response.json()).user.role).toBe("student");
  const forged = await page.request.post(base + "/api/auth/register", { headers: { "X-Requested-With": "TaPago" }, data: {
    name: "Personal sem autorização", email: "forged-browser@example.test", role: "personal", password: "senha-ficticia-12345",
  } });
  expect(forged.status()).toBe(403);
});
test.beforeAll(async () => {
  writeFileSync(path.join(folder, "test.db"), "");
  execFileSync(
    process.execPath, [path.resolve("node_modules/prisma/build/index.js"), "migrate", "deploy"],
    { env: { ...process.env, PERSONAL_DATABASE_URL: url }, stdio: "pipe" },
  );
  await seed(db);
  process.env.PERSONAL_APP_ORIGINS = "http://127.0.0.1:3197";
  process.env.PERSONAL_ENROLLMENT_ORIGIN = "http://127.0.0.1:3197";
  process.env.PERSONAL_ENROLLMENT_KEY = "cd".repeat(32);
  server = createApp(db).listen(3197, "127.0.0.1");
  base = "http://127.0.0.1:3197";
});

test('calendário compartilhado preserva consulta e registro de atividades do aluno', async ({ page }) => {
  const headers = { 'X-Requested-With': 'TaPago' };
  await page.clock.setFixedTime(new Date('2026-11-30T15:00:00Z'));
  await page.request.post(base+'/api/auth/register', { headers, data: { name: 'Aluno Calendário', email: 'shared-calendar@example.test', password: 'senha-ficticia-12345', role: 'student' } });
  const activity = await page.request.post(base+'/api/me/training-sessions', { headers, data: { requestId: 'shared-calendar-activity', name: 'Caminhada do calendário', modality: 'Caminhada', startedAt: '2026-11-20T08:00:00-03:00', durationSeconds: 1800 } });
  expect(activity.status()).toBe(200);
  await page.goto(base+'/perfil');
  const calendar = page.getByTestId('student-calendar');
  await expect(page.getByTestId('student-month-total')).toHaveText('1');
  await calendar.getByRole('button', { name: '20/11/2026, 1 treino concluído, 0 fotografias', exact: true }).click();
  await expect(page.getByTestId('dialog-panel').getByText('Caminhada do calendário', { exact: true })).toBeVisible();
  await page.getByTestId('dialog-backdrop').click({ position: { x: 5, y: 5 } });
  await calendar.getByRole('button', { name: '21/11/2026, Sem registro', exact: true }).click();
  await expect(page.getByTestId('dialog-panel').getByText('Registrar atividade', { exact: true })).toBeVisible();
  await expect(page.getByTestId('dialog-panel').getByRole('button', { name: 'Escolher data: 21/11/2026', exact: true })).toBeVisible();
});

for (const theme of ['light', 'dark']) test(`professor consulta frequência mensal no calendário em ${theme}`, async ({ page }) => {
  const headers = { 'X-Requested-With': 'TaPago' };
  await page.addInitScript(value => localStorage.setItem('tapago.theme', value), theme);
  await page.setViewportSize({ width: 393, height: 852 });
  await provisionBrowserPersonal(db, page.request, base, { headers, data: { name: 'Professor Calendário', email: `calendar-${theme}@example.test`, role: 'personal', password: 'senha-ficticia-12345' } });
  const created = await page.request.post(base+'/api/students', { headers, data: { name: 'Aluno Calendário', email: `calendar-student-${theme}@example.test`, startDate: brazilToday(), trainingGroup: 'Online' } });
  expect(created.status()).toBe(201);
  const student = await created.json(), today = brazilToday(), label = today.slice(8)+'/'+today.slice(5,7)+'/'+today.slice(0,4);
  await db.trackingRecord.create({ data: { studentId: student.id, kind: 'training', date: today, data: { status: 'realizado' } } });
  await page.goto(base+'/alunos/'+student.id);
  const calendar = page.getByTestId('personal-attendance-calendar');
  await expect(page.getByTestId('student-metric-value-completed')).toHaveText('1');
  await expect(page.getByTestId('student-metric-value-days')).toHaveText('1');
  await calendar.getByRole('button', { name: `${label}, Hoje, 1 treino concluído`, exact: true }).click();
  await expect(page.getByTestId('dialog-panel').getByText('Frequência do dia', { exact: true })).toBeVisible();
  await expect(page.getByTestId('dialog-panel').getByText('1 treino concluído', { exact: true })).toBeVisible();
  await page.getByTestId('dialog-backdrop').click({ position: { x: 5, y: 5 } });
  await expect(page.getByTestId('dialog-panel')).toHaveCount(0);
  await calendar.getByRole('button', { name: 'Mês anterior', exact: true }).click();
  await expect(page.getByTestId('student-metric-value-completed')).toHaveText('0');
  await expect(page.getByTestId('student-metric-value-days')).toHaveText('0');
  await calendar.getByRole('button', { name: 'Próximo mês', exact: true }).click();
  await expect(calendar.getByRole('button', { name: new RegExp(`^${label}, Hoje, 1 treino`) })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await calendar.scrollIntoViewIfNeeded();
  await page.screenshot({ path: `data/personal-attendance-${theme}.png`, animations: 'disabled' });
});
test.afterAll(async () => {
  await new Promise<void>((r) => server?.close(() => r()));
  await db.$disconnect();
  rmSync(folder, { recursive: true, force: true });
});
for (const width of [390, 1280]) {
  test(`edição na biblioteca de treino mantém a posição em ${width}px`, async ({ page }) => {
    const headers = { "X-Requested-With": "TaPago" };
    await provisionBrowserPersonal(db, page.request, base, { headers, data: {
      name: "Personal Modal", email: `edit-modal-${width}@example.com`, role: "personal", password: "senha-ficticia-12345",
    } });
    for (let i = 0; i < 12; i++) {
      expect((await page.request.post(base + "/api/exercises", { headers, data: {
        name: `Exercício modal ${String(i).padStart(2, "0")}`, muscleGroup: "Peitoral", category: "Musculação",
      } })).status()).toBe(201);
    }
    await page.setViewportSize({ width, height: 900 });
    await page.goto(base + "/treinos-preparados");
    await page.getByRole("button", { name: "Novo treino", exact: true }).click();
    await page.getByLabel("Nome do treino *", { exact: true }).fill("Modelo em edição");
    await page.getByRole("button", { name: "+ Adicionar exercício", exact: true }).click();
    await page.getByLabel("Buscar exercícios...", { exact: true }).fill("modal");
    await page.getByRole("button", { name: "Expandir exercício Exercício modal 11", exact: true }).click();
    const edit = page.getByRole("button", { name: "Editar exercício", exact: true });
    await edit.scrollIntoViewIfNeeded();
    const before = await edit.boundingBox();
    expect(before).not.toBeNull();
    await edit.click();
    const input = page.getByLabel("Nome do exercício *", { exact: true });
    await expect(input).toBeInViewport();
    await expect(input).toHaveValue("Exercício modal 11");
    await input.fill("Alteração descartada");
    await page.getByRole("button", { name: "Fechar", exact: true }).click();
    await expect(edit).toBeInViewport();
    expect(Math.abs((await edit.boundingBox())!.y - before!.y)).toBeLessThan(3);
    await edit.click();
    await expect(input).toHaveValue("Exercício modal 11");
    await page.getByLabel("Grupo muscular (opcional)", { exact: true }).fill("Dorsal");
    await page.screenshot({ path: `test-results/exercise-edit-dialog-${width}.png`, fullPage: true, animations: "disabled" });
    await page.getByRole("button", { name: "Salvar exercício", exact: true }).click();
    await expect(input).toHaveCount(0);
    await expect(edit).toBeInViewport();
    expect(Math.abs((await edit.boundingBox())!.y - before!.y)).toBeLessThan(3);
    await expect(page.getByText("Escolha um preset", { exact: true })).toHaveCount(0);
    await expect(page.getByLabel("Buscar exercícios...", { exact: true })).toHaveValue("modal");
    const saved = await (await page.request.get(base + "/api/exercises")).json();
    expect(saved.find((e: { name: string }) => e.name === "Exercício modal 11").muscleGroup).toBe("Dorsal");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}

test("início do aluno conecta professor e mostra somente treinos liberados no celular", async ({ page, browser }) => {
  const headers = { "X-Requested-With": "TaPago" };
  const teacher = await browser.newContext();
  try {
    const registered = await provisionBrowserPersonal(db, teacher.request, base, { headers, data: {
      name: "Professor do Portal", email: "teacher-portal@example.com", role: "personal", password: "senha-ficticia-12345",
    } });
    expect(registered.status()).toBe(200);
    const student = await (await teacher.request.post(base + "/api/students", { headers, data: {
      name: "Aluno Portal", mainGoal: "Condicionamento", startDate: "2026-10-29",
    } })).json();
    const exercise = await (await teacher.request.post(base + "/api/exercises", { headers, data: {
      name: "Exercício Portal", muscleGroup: "Peitoral", category: "Musculação",
    } })).json();
    const draftResponse = await teacher.request.post(base + `/api/students/${student.id}/workout-plans`, { headers, data: {
      title: "Rotina do portal", objective: "Condicionamento", difficulty: "Iniciante", startsAt: "2026-10-29",
      workouts: [{ name: "Treino do portal", exercises: [{ exerciseId: exercise.id, sets: 3, repetitions: "10" }] }],
    } });
    expect(draftResponse.status()).toBe(201);
    const draft = await draftResponse.json();
    const invitation = await (await teacher.request.post(base + `/api/students/${student.id}/invite`, { headers })).json();
    expect((await page.request.post(base + "/api/auth/register", { headers, data: {
      name: "Aluno Portal", email: "student-portal@example.com", role: "student", password: "senha-ficticia-12345",
    } })).status()).toBe(201);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(base);
    await expect(page.getByRole("heading", { name: "Olá, atleta!" })).toBeVisible();
    await page.getByRole("tab", { name: "Perfil", exact: true }).click();
    await page.getByLabel("Código de convite", { exact: true }).fill(invitation.code);
    await page.getByRole("button", { name: "Aceitar convite", exact: true }).click();
    await expect(page.getByText("Professor do Portal", { exact: true })).toBeVisible();
    await expect(page.getByText(/Aguardando liberação do professor/)).toBeVisible();
    await expect(page.getByLabel("Código de convite", { exact: true })).toHaveCount(0);
    await page.getByRole("button", { name: "Conectar com outro professor", exact: true }).click();
    await expect(page.getByLabel("Código de convite", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Fechar convite", exact: true }).click();
    expect(await (await page.request.get(base + "/api/me/workout-plans")).json()).toEqual([]);
    await page.getByRole("button", { name: "Ver meus treinos", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Meus treinos" })).toBeVisible();
    await expect(page.getByText("Rotina do portal", { exact: true })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Criar rotina", exact: true })).toHaveCount(0);
    expect((await page.request.get(base + "/api/students")).status()).toBe(403);
    const published = await teacher.request.put(base + `/api/workout-plans/${draft.id}`, { headers, data: { ...draft, status: "ativo" } });
    expect(published.status()).toBe(200);
    await page.getByRole("button", { name: "Voltar ao meu início", exact: true }).click();
    await page.getByRole("tab", { name: "Perfil", exact: true }).click();
    await expect(page.getByText(/Consulte as rotinas e as orientações/)).toBeVisible();
    await page.screenshot({ path: "test-results/student-home-mobile.png", fullPage: true });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.getByRole("button", { name: "Ver meus treinos", exact: true }).click();
    await page.getByRole("link", { name: "Abrir rotina Rotina do portal", exact: true }).click();
    await expect(page.getByRole("button", { name: "Treino do portal", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "+ Adicionar treino", exact: true })).toHaveCount(0);
    await page.getByRole("button", { name: "Voltar ao meu início", exact: true }).click();
    await page.getByRole("tab", { name: "Perfil", exact: true }).click();
    await page.getByRole("button", { name: "Abrir meu acompanhamento", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Aluno Portal", exact: true })).toBeVisible();
    await page.reload();
    await expect(page.getByRole("heading", { name: "Aluno Portal", exact: true })).toBeVisible();
    await page.goto(base);
    await page.setViewportSize({ width: 320, height: 740 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.screenshot({ path: "test-results/student-home-desktop.png", fullPage: true });
  } finally {
    await teacher.close();
  }
});

test("cadastro, navegação, aluno persistente e layout móvel", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => {
    errors.push(e.message);
    console.log("BROWSER ERROR", e.message);
  });
  await page.goto(base);
  await page.getByRole("button", { name: "Criar minha conta" }).click();
  await page.getByLabel("Seu nome", { exact: true }).fill("Personal Teste");
  await page.getByLabel("E-mail", { exact: true }).fill("browser@example.com");
  await page.getByLabel("Senha", { exact: true }).fill("senha-ficticia-12345");
  await page.getByRole("button", { name: "Criar conta", exact: true }).click();
  await expect(
    page.getByText("Personal Teste", { exact: true }).first(),
  ).toBeVisible();
  await page.goto(base + "/alunos");
  await page
    .getByRole("button", { name: "Adicionar aluno", exact: true })
    .click();
  await page
    .getByLabel("Nome completo", { exact: true })
    .fill("Aluno Browser");
  await page.getByLabel("E-mail", { exact: true }).fill("aluno-browser@example.test");
  await page.getByRole("button", { name: "Selecione grupo", exact: true }).click();
  await page.getByRole("radio", { name: "Presencial", exact: true }).click();
  await page.getByRole("button", { name: "Salvar", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Aluno Browser" }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Aluno Browser" }),
  ).toBeVisible();
  await page.screenshot({
    path: "test-results/personal-desktop.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.screenshot({
    path: "test-results/personal-mobile.png",
    fullPage: true,
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  expect(errors).toEqual([]);
});

test("link local, formulário público em cinco etapas e aprovação", async ({
  page,
  browser,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await provisionBrowserPersonal(db, page.request, base, {
    headers: { "X-Requested-With": "TaPago" },
    data: {
      name: "Personal Cadastro",
      email: "enrollment-browser@example.com",
      password: "senha-ficticia-12345",
      role: "personal",
    },
  });
  await page.goto(base + "/alunos");
  await page
    .getByRole("button", { name: "Link de Cadastro", exact: true })
    .click();
  await page
    .getByLabel("Contato público para privacidade (e-mail ou telefone)")
    .fill("contato@example.com");
  await page
    .getByRole("button", { name: "Gerar meu link", exact: true })
    .click();
  await expect(page.getByLabel("URL de cadastro")).toBeVisible();
  const link = await page.getByLabel("URL de cadastro").inputValue();
  expect(link).toMatch(/^http:\/\/127.0.0.1:3197\/cadastro\/[a-f0-9]{64}$/);
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.getByRole("button", { name: "Copiar link", exact: true }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(link);
  await page.screenshot({
    path: "test-results/enrollment-link.png",
    fullPage: true,
  });
  const publicContext = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  const form = await publicContext.newPage();
  form.on("pageerror", (e) => errors.push(e.message));
  await form.goto(link);
  await expect(form.getByText("Boas-vindas!", { exact: false })).toBeVisible();
  await expect(form.getByLabel("Data de nascimento", { exact: true })).toHaveAttribute("placeholder", "__/__/____");
  await expect(form.getByLabel("WhatsApp *", { exact: true })).toHaveAttribute("placeholder", "(__) _ ____ ____");
  await form.getByLabel("Data de nascimento", { exact: true }).pressSequentially("25081990");
  await expect(form.getByLabel("Data de nascimento", { exact: true })).toHaveValue("25/08/1990");
  await form
    .getByLabel("Nome completo *", { exact: true })
    .fill("Aluno Público");
  await form.getByLabel("E-mail *", { exact: true }).fill("public@example.com");
  await form.getByLabel("WhatsApp *", { exact: true }).fill("11987654321");
  await expect(form.getByLabel("WhatsApp *", { exact: true })).toHaveValue("(11) 9 8765 4321");
  await form.getByRole("button", { name: "Avançar", exact: true }).click();
  await form
    .getByRole("checkbox", { name: "Hipertrofia", exact: true })
    .click();
  await form.getByRole("button", { name: "Avançar", exact: true }).click();
  await form
    .getByLabel("Disponibilidade em dias por semana *", { exact: true })
    .fill("2");
  await form.getByRole("button", { name: "Avançar", exact: true }).click();
  await form
    .getByLabel("Adaptações necessárias", { exact: true })
    .fill("Adaptar movimento de teste");
  const health = form.getByRole("checkbox", {
    name: "Autorizo o tratamento",
    exact: false,
  });
  await expect(health).not.toBeChecked();
  await health.click();
  await form.getByRole("button", { name: "Avançar", exact: true }).click();
  const consent = form.getByRole("checkbox", {
    name: "Li a política",
    exact: false,
  });
  await expect(form.getByText("25/08/1990", { exact: true })).toBeVisible();
  await expect(form.getByText("(11) 9 8765 4321", { exact: true })).toBeVisible();
  await expect(consent).not.toBeChecked();
  await consent.click();
  await form.screenshot({
    path: "test-results/enrollment-mobile.png",
    fullPage: true,
  });
  await db.enrollmentChallenge.updateMany({
    data: { createdAt: new Date(Date.now() - 3000) },
  });
  await form
    .getByRole("button", { name: "Concluir cadastro", exact: true })
    .click();
  await expect(
    form.getByText("Cadastro enviado!", { exact: true }),
  ).toBeVisible();
  expect(
    await form.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.reload();
  await page
    .getByRole("radio", { name: "Seção: Contatos", exact: true })
    .click();
  await expect(page.getByText("Aluno Público", { exact: true })).toBeVisible();
  await expect(
    page.getByText("Pendente", { exact: true }).last(),
  ).toBeVisible();
  await page.getByRole("button", { name: "Ver ficha", exact: true }).click();
  await expect(
    page.getByText("Adaptar movimento de teste", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Fechar", exact: true }).click();
  await page.getByRole("button", { name: "Aprovar", exact: true }).click();
  await expect(page.getByText("Ativo", { exact: true }).last()).toBeVisible();
  await expect.poll(()=>page.evaluate(()=>(window as any).__whatsappDrafts.length)).toBe(1);
  const draft=await page.evaluate(()=>(window as any).__whatsappDrafts[0] as string);
  expect(new URL(draft).pathname).toBe('/5511987654321');
  const draftText=new URL(draft).searchParams.get('text')!;
  expect(draftText).toContain('Login:');expect(draftText).toContain('/ativar?convite=');expect(draftText).toContain('48 horas');
  await page
    .getByRole("button", { name: "Abrir acompanhamento", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Aluno Público" }),
  ).toBeVisible();
  const activationUrl=draftText.match(/https?:\/\/\S+\/ativar\?convite=[a-f0-9]{64}/)![0];
  await form.goto(activationUrl);
  await expect(form.getByLabel('E-mail de acesso',{exact:true})).toBeVisible();
  await expect(form.getByText('Mínimo de 6 caracteres. Pode usar letras, números ou símbolos.',{exact:true})).toBeVisible();
  await form.getByLabel('Crie sua senha',{exact:true}).fill('abcde');
  await form.getByLabel('Confirme sua senha',{exact:true}).fill('abcde');
  await form.getByRole('button',{name:'Ativar meu acesso',exact:true}).click();
  await expect(form.getByText('Use pelo menos 6 caracteres na senha.',{exact:true})).toBeVisible();
  await form.getByLabel('Crie sua senha',{exact:true}).fill('abcdef');
  await form.getByLabel('Confirme sua senha',{exact:true}).fill('abcdef');
  await form.getByRole('button',{name:'Ativar meu acesso',exact:true}).click();
  await expect(form.getByRole('button',{name:'Ver meus treinos',exact:true})).toBeVisible();
  expect(errors).toEqual([]);
  await publicContext.close();
});

test("prescrição completa no mobile e leitura do aluno em conta própria", async ({
  page,
  browser,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const headers = { "X-Requested-With": "TaPago" };
  await provisionBrowserPersonal(db, page.request, base, {
    headers,
    data: {
      name: "Personal Treinos",
      email: "workout-browser@example.com",
      password: "senha-ficticia-12345",
      role: "personal",
    },
  });
  const created = await page.request.post(base + "/api/students", {
    headers,
    data: {
      name: "Aluno Treinos",
      mainGoal: "Força",
      startDate: "2026-10-01",
    },
  });
  const studentId = (await created.json()).id;
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(base + `/alunos/${studentId}`);
  await page
    .getByRole("button", { name: "Treinos", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Criar rotina", exact: true })
    .click();
  await page
    .getByLabel("Nome do plano *", { exact: true })
    .fill("Adaptação funcional");
  await page
    .getByRole("button", { name: "+ Adicionar treino", exact: true })
    .click();
  await page
    .getByRole("button", { name: "+ Adicionar exercício", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Criar exercício", exact: true })
    .click();
  await page
    .getByLabel("Nome do exercício *", { exact: true })
    .fill("Supino de teste");
  await page.getByRole("button", { name: "Listar Grupo muscular", exact: true }).click();
  await page.getByRole("button", { name: "Grupo muscular: Peitoral", exact: true }).click();
  await expect(page.getByLabel("Grupo muscular (opcional)", { exact: true })).toHaveValue("Peitoral");
  await page.getByRole("button", { name: "Listar Categoria", exact: true }).click();
  await page.getByRole("button", { name: "Categoria: Musculação", exact: true }).click();
  await expect(page.getByLabel("Categoria *", { exact: true })).toHaveValue("Musculação");
  await page
    .getByLabel("Vídeo (URL http/https)", { exact: true })
    .fill("https://www.youtube.com/watch?v=M7lc1UVf-VE");
  await page
    .getByRole("button", { name: "Salvar exercício", exact: true })
    .click();
  await page.getByRole("button", { name: "Adicionar sem preset", exact: true }).click();
  await page.getByLabel("Série/repetições 1", { exact: true }).fill("4/10");
  await page.getByLabel("Carga 1", { exact: true }).fill("60");
  await page.getByLabel("Intervalo 1", { exact: true }).fill("90");
  await page.getByRole("button", { name: "Opções adicionais", exact: true }).click();
  await page
    .getByLabel("Observações da prescrição", { exact: true })
    .fill("Controle o movimento");
  await page
    .getByRole("button", { name: "Confirmar prescrição", exact: true })
    .click();
  await page.getByRole("button", { name: "Fechar biblioteca", exact: true }).click();
  await page
    .getByRole("radio", { name: "Status do plano: Ativo — liberar para o aluno", exact: true })
    .click();
  await page.getByRole("button", { name: "Salvar e liberar para o aluno", exact: true }).click();
  await expect(
    page.getByText("Rotina salva e liberada para o aluno.", { exact: true }),
  ).toBeVisible();
  await page.reload();
  await page
    .getByRole("button", { name: "Treinos", exact: true })
    .click();
  await expect(
    page.getByText("Adaptação funcional", { exact: true }),
  ).toBeVisible();
  const invite = await page.request.post(
    base + `/api/students/${studentId}/invite`,
    { headers },
  );
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  const pupil = await context.newPage();
  pupil.on("pageerror", (e) => errors.push(e.message));
  await pupil.request.post(base + "/api/auth/register", {
    headers,
    data: {
      name: "Aluno Treinos",
      email: "workout-pupil@example.com",
      password: "senha-ficticia-12345",
      role: "student",
    },
  });
  await pupil.request.post(base + "/api/me/claim", {
    headers,
    data: { code: (await invite.json()).code },
  });
  await pupil.route("https://www.youtube-nocookie.com/embed/**", (route) =>
    route.fulfill({ contentType: "text/html", body: "Player de teste" }),
  );
  await pupil.goto(base + "/treinos");
  await pupil.getByRole("link", { name: "Abrir rotina Adaptação funcional", exact: true }).click();
  await pupil.getByRole("button", { name: "Terminei: enviar feedback", exact: true }).click();
  await pupil.getByLabel("Seu feedback", { exact: true }).fill("Treino concluído. A última série foi desafiadora.");
  await pupil.getByRole("button", { name: "Registrar feedback", exact: true }).click();
  await expect(pupil.getByText("Feedback registrado e disponível para o personal.", { exact: true })).toBeVisible();
  await pupil.reload();
  await pupil.getByRole("button", { name: "Feedbacks (1)", exact: true }).click();
  await expect(pupil.getByText("Treino concluído. A última série foi desafiadora.", { exact: true })).toBeVisible();
  await pupil.getByRole("button", { name: "Voltar aos treinos", exact: true }).click();
  await pupil.getByRole("button", { name: "Treino A", exact: true }).click();

  await pupil.getByRole("button", { name: "Detalhes de Supino de teste", exact: true }).click();
  await expect(
    pupil.getByText("Supino de teste", { exact: true }).first(),
  ).toBeVisible();
  await expect(
    pupil.getByTitle("Vídeo: Supino de teste", { exact: true }),
  ).toBeVisible();
  await expect(pupil.getByText("4 / 4", { exact: true })).toBeVisible();
  await expect(pupil.getByText("10", { exact: true })).toBeVisible();
  await expect(pupil.getByLabel("Carga 1 (kg)", { exact: true })).toHaveValue("60");
  await expect(pupil.getByText('Descanso prescrito: 90 s', { exact: true })).toBeVisible();
  await expect(
    pupil.getByText("Controle o movimento", { exact: true }),
  ).toBeVisible();
  await expect(
    pupil.getByRole("button", { name: "Editar plano", exact: true }),
  ).toHaveCount(0);
  expect(
    await pupil.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await pupil.screenshot({
    path: "test-results/workouts-mobile.png",
    fullPage: true,
  });
  await pupil.setViewportSize({ width: 1280, height: 900 });
  await pupil.screenshot({
    path: "test-results/workouts-desktop.png",
    fullPage: true,
  });
  await page.getByRole("button", { name: "Opções da rotina Adaptação funcional", exact: true }).click();
  await page.getByRole("button", { name: "Arquivar plano", exact: true }).click();
  await page.getByRole("button", { name: "Confirmar", exact: true }).click();
  await expect(page.getByText("Plano arquivado.", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Abrir rotina Adaptação funcional", exact: true })).toHaveCount(0);
  await page.getByRole("tab", { name: "Arquivadas", exact: true }).click();
  await expect(page.getByRole("button", { name: "Abrir rotina Adaptação funcional", exact: true })).toBeVisible();
  await page.screenshot({ path: "test-results/routines-mobile.png", fullPage: true });
  await page.getByRole("button", { name: "Abrir rotina Adaptação funcional", exact: true }).click();
  await expect(page.getByRole("button", { name: "Treino A", exact: true })).toBeVisible();
  await expect(page.getByText("Visibilidade para o aluno", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "+ Adicionar treino", exact: true }).click();
  await expect(page.getByRole("button", { name: "Salvar treino", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Cancelar", exact: true }).click();
  await page.getByRole("button", { name: "Confirmar", exact: true }).click();
  await page.getByRole("button", { name: "Reordenar treinos", exact: true }).click();
  await expect(page.getByRole("button", { name: "Subir treino 1", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Cancelar", exact: true }).click();
  await page.getByRole("button", { name: "Confirmar", exact: true }).click();
  await page.screenshot({ path: "test-results/routine-details-mobile.png", fullPage: true });
  await page.getByRole("button", { name: "Treino A", exact: true }).click();
  await expect(page.getByRole("button", { name: "Detalhes de Supino de teste", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Detalhes de Supino de teste", exact: true }).click();
  await page.getByLabel("Série/repetições 1", { exact: true }).fill("3/15");
  await page.getByLabel("Carga 1", { exact: true }).filter({ visible: true }).fill("15");
  await page.getByLabel("Intervalo 1", { exact: true }).fill("60");
  await page.getByRole("button", { name: "Replicar séries", exact: true }).click();
  await expect(page.getByLabel("Carga 2", { exact: true })).toHaveValue("15");
  await page.getByRole("button", { name: "Excluir série 2", exact: true }).click();
  await page.getByRole("button", { name: "Salvar como preset", exact: true }).click();
  await page.getByLabel("Nome do preset", { exact: true }).fill("Base de teste");
  await page.getByRole("button", { name: "Salvar preset", exact: true }).click();
  await expect(page.getByText("Preset salvo.", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Adicionar preset", exact: true }).click();
  await page.getByRole("button", { name: "Usar preset Base de teste", exact: true }).click();
  await expect(page.getByLabel("Série/repetições 2", { exact: true }).filter({ visible: true })).toHaveValue("3/15");
  await page.getByRole("button", { name: "Salvar prescrição", exact: true }).click();
  await expect(page.getByText("Prescrição salva.", { exact: true })).toBeVisible();
  await page.screenshot({ path: "test-results/series-mobile.png", fullPage: true });
  await page.getByRole("button", { name: "Voltar aos treinos", exact: true }).click();
  await page.getByRole("button", { name: "Treino A", exact: true }).click();
  await page.getByRole("button", { name: "Detalhes de Supino de teste", exact: true }).click();
  await expect(page.getByLabel("Série/repetições 2", { exact: true }).filter({ visible: true })).toHaveValue("3/15");
  await page.getByRole("button", { name: "Adicionar exercício", exact: true }).click();
  await expect(page.getByRole("button", { name: "Criar exercício", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Criar exercício", exact: true }).click();
  const exerciseName = page.getByLabel("Nome do exercício *", { exact: true });
  await exerciseName.click();
  await exerciseName.pressSequentially("Exercício novo");
  await expect(exerciseName).toHaveValue("Exercício novo");
  await page.getByLabel("Grupo muscular (opcional)", { exact: true }).fill("Pernas");
  await page.getByLabel("Categoria *", { exact: true }).fill("Força");
  await page.getByRole("button", { name: "Fechar biblioteca", exact: true }).click();
  await page.getByRole("button", { name: "Cancelar", exact: true }).click();
  await page.getByRole("button", { name: "Confirmar", exact: true }).click();
  await page.getByRole("button", { name: "Voltar aos treinos", exact: true }).click();
  await page.getByRole("button", { name: "Feedbacks (1)", exact: true }).click();
  await expect(page.getByText("Treino concluído. A última série foi desafiadora.", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Registrar feedback", exact: true })).toHaveCount(0);


  expect(errors).toEqual([]);
  await context.close();
});

test("vídeo YouTube aparece dentro da biblioteca sem navegar para outra página", async ({
  page,
}) => {
  const headers = { "X-Requested-With": "TaPago" };
  await provisionBrowserPersonal(db, page.request, base, {
    headers,
    data: {
      name: "Personal Vídeo",
      email: "video-browser@example.com",
      password: "senha-ficticia-12345",
      role: "personal",
    },
  });
  await page.request.post(base + "/api/exercises", {
    headers,
    data: {
      name: "Supino com vídeo",
      muscleGroup: "Peitoral",
      category: "Musculação",
      videoUrl: "https://www.youtube.com/watch?v=M7lc1UVf-VE",
    },
  });
  await page.route("https://www.youtube-nocookie.com/embed/**", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: '<button aria-label="Reproduzir">Reproduzir</button>',
    }),
  );
  await page.setViewportSize({ width: 390, height: 844 });
  const response = await page.goto(base + "/exercicios");
  expect(response?.headers()["content-security-policy"]).toContain(
    "https://www.youtube-nocookie.com",
  );
  const player = page.getByTitle("Vídeo: Supino com vídeo", { exact: true });
  await expect(player).toHaveCount(0);
  await page.getByRole("button", { name: "Expandir exercício Supino com vídeo", exact: true }).click();
  await expect(player).toBeVisible();
  await expect(player).toHaveAttribute(
    "src",
    `https://www.youtube-nocookie.com/embed/M7lc1UVf-VE?playsinline=1&rel=0&origin=${encodeURIComponent(base)}`,
  );
  await page
    .frameLocator('iframe[title="Vídeo: Supino com vídeo"]')
    .getByRole("button", { name: "Reproduzir" })
    .click();
  expect(page.url()).toBe(base + "/exercicios");
  expect(page.context().pages()).toHaveLength(1);
  await expect(
    page.getByRole("button", { name: "Abrir vídeo", exact: true }),
  ).toHaveCount(0);
  const bounds = await player.boundingBox();
  expect(bounds!.width).toBeLessThanOrEqual(390);
  expect(bounds!.height).toBeGreaterThanOrEqual(200);
  await page.getByRole("button", { name: "Recolher exercício Supino com vídeo", exact: true }).click();
  await expect(player).toHaveCount(0);
});

test("home organiza ações do personal, mostra dados reais e adapta larguras", async ({
  page,
}) => {
  const headers = { "X-Requested-With": "TaPago" };
  await provisionBrowserPersonal(db, page.request, base, {
    headers,
    data: {
      name: "Personal Painel",
      email: "dashboard-browser@example.com",
      password: "senha-ficticia-12345",
      role: "personal",
    },
  });
  await page.request.post(base + "/api/students", {
    headers,
    data: {
      name: "Aluno Painel",
      mainGoal: "Força",
      startDate: "2026-10-01",
      weeklyFrequency: 3,
    },
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(base);
  await expect(page.getByText("Ativos: 1", { exact: true })).toBeVisible();
  await page
    .getByRole("button", { name: "Adicionar aluno", exact: true })
    .click();
  await expect(
    page.getByLabel("Nome completo", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Fechar", exact: true }).click();
  await page
    .getByRole("button", { name: "Link de cadastro", exact: true })
    .click();
  await expect(page).toHaveURL(base + "/alunos/link");
  await page.goto(base);
  await page
    .getByRole("button", { name: "Biblioteca de exercícios", exact: true })
    .click();
  await expect(page).toHaveURL(base + "/exercicios");
  await page.goto(base);
  await page
    .getByRole("button", { name: "Prescrever treino", exact: true })
    .click();
  await expect(page).toHaveURL(base + "/alunos");
  await page.goto(base);
  await page.getByRole("button", { name: "Catálogo de treinos", exact: true }).click();
  await expect(page).toHaveURL(base + "/treinos-preparados");
  await expect(page.getByRole("link", { name: "Programas", exact: true })).toHaveCount(0);
  await page.goto(base);
  await expect(page).toHaveURL(base + "/");
  for (const width of [320, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(
      page.getByRole("button", { name: "Adicionar aluno", exact: true }),
    ).toBeVisible();
    await expect(page.getByText("Próximos cuidados", { exact: true })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Programas", exact: true })).toHaveCount(width < 900 ? 0 : 1);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
    if (width === 390 || width === 1280) {
      await page.screenshot({
        path: `test-results/dashboard-${width}.png`,
        fullPage: true,
      });
    }
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.reload();
  await expect(page.getByRole("link", { name: "Início", exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Abrir menu", exact: true })).toBeVisible();
  await page.screenshot({
    path: "test-results/dashboard-dark.png",
    fullPage: true,
  });
});

test("lista compacta busca nome, e-mail e telefone e filtra status", async ({
  page,
}) => {
  const headers = { "X-Requested-With": "TaPago" };
  await provisionBrowserPersonal(db, page.request, base, {
    headers,
    data: {
      name: "Personal Lista",
      email: "list-browser@example.com",
      password: "senha-ficticia-12345",
      role: "personal",
    },
  });
  for (const data of [
    {
      name: "Ágata Teste",
      email: "agata@example.com",
      phone: "(11) 99999-1234",
      status: "ativo",
    },
    {
      name: "Bruno Teste",
      email: "bruno@example.com",
      phone: "",
      status: "inativo",
    },
    {
      name: "Carla Teste",
      email: "carla@example.com",
      phone: "",
      status: "pausado",
    },
  ]) {
    expect(
      (
        await page.request.post(base + "/api/students", {
          headers,
          data: { ...data, mainGoal: "Força", startDate: "2026-10-01" },
        })
      ).ok(),
    ).toBe(true);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(base + "/alunos");
  const row = (name: string) =>
    page.getByRole("button", {
      name: `Abrir acompanhamento de ${name}`,
      exact: true,
    });
  await expect(row("Ágata Teste")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Filtrar alunos: Ativos", exact: true }),
  ).toBeVisible();
  for (const query of [
    "agata",
    "agata@example.com",
    "11999991234",
    "(11) 99999-1234",
  ]) {
    await page.getByLabel("Buscar aluno", { exact: true }).fill(query);
    await expect(row("Ágata Teste")).toBeVisible();
    await expect(row("Bruno Teste")).toHaveCount(0);
  }
  await page.getByLabel("Buscar aluno", { exact: true }).fill("");
  await page
    .getByRole("button", { name: "Filtrar alunos: Inativos", exact: true })
    .click();
  await expect(row("Bruno Teste")).toBeVisible();
  await expect(row("Ágata Teste")).toHaveCount(0);
  await page
    .getByRole("button", { name: "Filtrar alunos: Total de alunos", exact: true })
    .click();
  await page.screenshot({
    path: "test-results/students-list-mobile.png",
    fullPage: true,
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await row("Ágata Teste").click();
  await expect(
    page.getByRole("heading", { name: "Ágata Teste", exact: true }),
  ).toBeVisible();
  await page.goto(base + "/alunos");
  await page.getByLabel("Buscar aluno", { exact: true }).fill("Sem resultado");
  await expect(
    page.getByText("Nenhum aluno encontrado", { exact: true }),
  ).toBeVisible();
  await page.getByLabel("Buscar aluno", { exact: true }).fill("");
  await page.emulateMedia({ colorScheme: "dark" });
  await page.reload();
  await page.getByRole('button',{name:'Abrir menu',exact:true}).click();
  await expect(
    page.getByRole("link", { name: "Alunos", exact: true }),
  ).toHaveCSS("background-color", "rgb(61, 38, 28)");
  await page.getByRole('button',{name:'Fechar menu',exact:true}).click();
  await page.screenshot({
    path: "test-results/students-list-dark.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.screenshot({
    path: "test-results/students-list-desktop.png",
    fullPage: true,
  });
});

test("dashboard do aluno preserva navegação, opções e anotações", async ({ page }) => {
  const headers = { "X-Requested-With": "TaPago" };
  await provisionBrowserPersonal(db, page.request, base, { headers, data: {
    name: "Personal Perfil", email: "profile-browser@example.com", password: "senha-ficticia-12345", role: "personal",
  } });
  const response = await page.request.post(base + "/api/students", { headers, data: {
    name: "Aluno Perfil", mainGoal: "Condicionamento", startDate: "2026-10-01", weeklyFrequency: 3,
  } });
  const id = (await response.json()).id;
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(base + `/alunos/${id}`);
  await expect(page.getByRole("tab", { name: "Visão geral", exact: true })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByText("Sem registros", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Anotações", exact: true }).click();
  await page.getByRole("button", { name: "Adicionar anotação", exact: true }).click();
  await page.getByLabel("Observação profissional *", { exact: true }).fill("Revisar evolução no próximo encontro.");
  await page.getByRole("button", { name: "Salvar registro", exact: true }).click();
  await expect(page.getByText("Revisar evolução no próximo encontro.", { exact: true })).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Anotações", exact: true }).click();
  await expect(page.getByText("Revisar evolução no próximo encontro.", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Opções do aluno", exact: true }).click();
  await expect(page.getByRole("button", { name: "Editar cadastro", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Dados do aluno e vínculo", exact: true }).click();
  await expect(page.getByText("Condicionamento", { exact: true })).toBeVisible();
  await page.getByRole("tab", { name: "Visão geral", exact: true }).click();
  await page.getByRole("tab", { name: "Avaliações", exact: true }).click();
  await expect(page.getByRole("button", { name: "Nova avaliação", exact: true })).toBeVisible();
  await page.getByRole("tab", { name: "Visão geral", exact: true }).click();
  await page.emulateMedia({ colorScheme: "dark" });
  await page.reload();
  await expect(page.getByText("Frequência de treinos", { exact: true })).toBeVisible();
  await page.screenshot({ path: "test-results/profile-mobile.png", fullPage: true });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("personal prepara treino sem aluno e copia para o perfil sem alterar o modelo", async ({ page, browser }) => {
  const headers = { "X-Requested-With": "TaPago" };
  await provisionBrowserPersonal(db, page.request, base, { headers, data: {
    name: "Personal Modelos", email: "templates-browser@example.com", password: "senha-ficticia-12345", role: "personal",
  } });
  await page.request.post(base + "/api/exercises", { headers, data: {
    name: "Agachamento modelo", muscleGroup: "Inferiores", category: "Musculação",
  } });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(base + "/treinos-preparados");
  await page.getByRole("button", { name: "Novo treino", exact: true }).click();
  await page.getByLabel("Nome do treino *", { exact: true }).fill("Treino de força preparado");
  await page.getByRole("button", { name: "+ Adicionar exercício", exact: true }).click();
  await page.getByLabel('Buscar exercícios...', { exact: true }).fill('Agachamento modelo');
  await page.getByRole("button", { name: "Expandir exercício Agachamento modelo", exact: true }).click();
  await page.getByRole("button", { name: "Adicionar ao treino", exact: true }).click();
  await page.getByRole("button", { name: "Adicionar sem preset", exact: true }).click();
  await page.getByLabel("Série/repetições 1", { exact: true }).fill("3/12");
  await page.getByLabel("Carga 1", { exact: true }).fill("20");
  await page.getByLabel("Intervalo 1", { exact: true }).fill("2");
  await page.getByRole("button", { name: "Confirmar prescrição", exact: true }).click();
  await page.getByRole("button", { name: "Fechar biblioteca", exact: true }).click();
  await page.getByRole("button", { name: "Salvar treino", exact: true }).click();
  await expect(page.getByText("Treino salvo.", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText("Treino de força preparado", { exact: true })).toBeVisible();
  const templates = await (await page.request.get(base + "/api/workout-templates")).json();
  expect(templates).toHaveLength(1);
  expect(templates[0].exercises[0].series[0].sets).toBe(3);
  const created = await page.request.post(base + "/api/students", { headers, data: {
    name: "Aluno de modelo", mainGoal: "Força", startDate: "2026-10-23",
  } });
  const studentId = (await created.json()).id;
  await page.goto(base + `/alunos/${studentId}`);
  await page.getByRole("button", { name: "Treinos", exact: true }).click();
  await page.getByRole("button", { name: "Usar treino", exact: true }).click();
  await page.getByRole("button", { name: "Usar treino Treino de força preparado", exact: true }).click();
  await page.getByLabel("Nome do plano *", { exact: true }).fill("Plano individual do aluno");
  await page.getByLabel("Nome do treino *", { exact: true }).fill("Treino adaptado ao aluno");
  await page.getByRole("button", { name: "Salvar rascunho", exact: true }).click();
  await expect(page.getByText("Rascunho salvo. O aluno ainda não vê os treinos. Toque em Liberar para o aluno quando estiver pronto.", { exact: true })).toBeVisible();
  const plans = await (await page.request.get(base + `/api/students/${studentId}/workout-plans`)).json();
  expect(plans[0].workouts[0].name).toBe("Treino adaptado ao aluno");
  expect(plans[0].workouts[0].exercises[0].series[0].sets).toBe(3);
  expect(plans[0].status).toBe("rascunho");
  const invite = await (await page.request.post(base + '/api/students/' + studentId + '/invite', { headers })).json();
  const pupilContext = await browser.newContext({viewport:{width:390,height:844}});
  try {
    const pupil = await pupilContext.newPage();
    await pupil.request.post(base + '/api/auth/register', { headers, data: { name: 'Aluno Publicação', email: 'publication-pupil@example.test', password: 'abcdef', role: 'student' } });
    await pupil.request.post(base + '/api/me/claim', { headers, data: { code: invite.code } });
    expect(await (await pupil.request.get(base + '/api/me/workout-plans')).json()).toEqual([]);
    await page.getByRole('button', { name: 'Liberar rotina Plano individual do aluno para o aluno', exact: true }).click();
    await page.getByRole('button', { name: 'Cancelar', exact: true }).click();
    expect(await (await pupil.request.get(base + '/api/me/workout-plans')).json()).toEqual([]);
    await page.getByRole('button', { name: 'Liberar rotina Plano individual do aluno para o aluno', exact: true }).click();
    await page.getByRole('button', { name: 'Confirmar', exact: true }).click();
    await expect(page.getByText('Rotina liberada para o aluno.', { exact: true })).toBeVisible();
    await pupil.goto(base + '/treinos');
    await pupil.getByRole('link', { name: 'Abrir rotina Plano individual do aluno', exact: true }).click();
    await expect(pupil.getByRole('button', { name: 'Treino adaptado ao aluno', exact: true })).toBeVisible();
    expect((await (await pupil.request.get(base + '/api/me/workout-plans')).json())[0].publishedAt).toBeTruthy();
    await pupil.getByRole('button', { name: 'Treino adaptado ao aluno', exact: true }).click();
    await pupil.getByRole('button', { name: 'Expandir Agachamento modelo', exact: true }).click();
    await expect(pupil.getByRole('button', { name: 'Editar cargas', exact: true })).toHaveCount(0);
    await pupil.getByLabel('Carga 1 (kg)', { exact: true }).fill('12,5');
    await pupil.getByLabel('Carga 1 (kg)', { exact: true }).blur();
    await expect(pupil.getByText('Carga salva.', { exact: true })).toBeVisible();
    expect((await (await pupil.request.get(base + '/api/me/workout-plans')).json())[0].workouts[0].exercises[0].studentLoads.loads).toEqual([12.5]);
    expect((await (await page.request.get(base + '/api/students/' + studentId + '/workout-plans')).json())[0].workouts[0].exercises[0].series[0].load).toBe(20);
    await page.goto(base+'/grupos');
    await page.getByRole('button',{name:'Criar grupo',exact:true}).click();
    await page.getByLabel('Nome do grupo',{exact:true}).fill('Grupo Constância');
    await page.getByLabel('Descrição do grupo',{exact:true}).fill('Participação voluntária');
    await page.getByRole('button',{name:'Salvar grupo',exact:true}).click();
    await page.getByRole('button',{name:'Criar desafio',exact:true}).click();
    await page.getByLabel('Nome do desafio',{exact:true}).fill('Desafio de novembro');
    await page.getByLabel('Início do desafio',{exact:true}).fill('01/11/2026');
    await page.getByLabel('Término do desafio',{exact:true}).fill('30/11/2026');
    await page.getByLabel('Meta de treinos por participante',{exact:true}).fill('1');
    await page.getByRole('button',{name:'Salvar desafio',exact:true}).click();
    await expect(page.getByText('Desafio de novembro',{exact:true})).toBeVisible();
    const group=(await (await page.request.get(base+'/api/fitness-groups')).json())[0];
    expect((await pupil.request.get(base+'/api/fitness-groups/'+group.id)).status()).toBe(404);
    const groupPage=await pupilContext.newPage();
    await groupPage.goto(group.inviteUrl);
    await expect(groupPage.getByText('Grupo Constância',{exact:true})).toBeVisible();
    await groupPage.getByRole('button',{name:'Aceitar e participar do grupo',exact:true}).click();
    await expect(groupPage.getByText('Desafio de novembro',{exact:true})).toBeVisible();
    await pupil.getByRole('button', { name: 'Iniciar treino', exact: true }).click();await pupil.getByRole('button',{name:'Usar cronômetro',exact:true}).click();
    await pupil.evaluate(() => { (window as any).__restTones=0; const original=AudioContext.prototype.createOscillator; AudioContext.prototype.createOscillator=function(){ (window as any).__restTones++; return original.call(this); }; });
    await pupil.clock.install();
    const interval=pupil.getByRole('button', { name: 'Registrar série de Agachamento modelo: 3 restantes', exact: true });
    await interval.click();
    await expect(pupil.getByRole('timer')).toBeVisible();
    await pupil.clock.fastForward(2100);
    await expect(pupil.getByRole('button', { name: 'Registrar série de Agachamento modelo: 2 restantes', exact: true })).toBeEnabled();
    expect(await pupil.evaluate(() => (window as any).__restTones)).toBe(3);
    await pupil.getByRole('button', { name: 'Registrar série de Agachamento modelo: 2 restantes', exact: true }).click();
    await expect(pupil.getByRole('timer')).toBeVisible();
    await pupil.clock.fastForward(2100);
    await expect(pupil.getByRole('button', { name: 'Registrar série de Agachamento modelo: 1 restantes', exact: true })).toBeEnabled();
    expect(await pupil.evaluate(() => (window as any).__restTones)).toBe(6);
    await pupil.reload();
    await pupil.getByRole('button', { name: 'Expandir Agachamento modelo', exact: true }).click();
    await expect(pupil.getByLabel('Carga 1 (kg)', { exact: true })).toHaveValue('12.5');
    await expect(pupil.getByText('1 / 3', { exact: true })).toBeVisible();
    expect(await pupil.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    await pupil.screenshot({path:'test-results/student-progress-mobile.png',fullPage:true});
    await pupil.getByRole('button', { name: 'Registrar série de Agachamento modelo: 1 restantes', exact: true }).click();
    await expect(pupil.getByText('Todas as séries realizadas',{exact:true})).toBeVisible();
    await pupil.getByRole('button',{name:'Finalizar treino',exact:true}).click();
    await expect(pupil).toHaveURL(base+'/');
    await pupil.getByRole('button',{name:new RegExp('^'+brazilToday().split('-').reverse().join('/')+',')}).click();
    await pupil.getByRole('button',{name:'Consultar sessão Treino adaptado ao aluno',exact:true}).click();
    await pupil.getByRole('button',{name:'Compartilhar com grupo (opcional)',exact:true}).click();
    await pupil.getByLabel('Feedback ao professor (opcional)',{exact:true}).fill('Concluído com constância!');
    await pupil.getByRole('button',{name:'Adicionar foto ou compartilhar com grupo',exact:true}).click();
    const photoChooser=pupil.waitForEvent('filechooser');
    await pupil.getByRole('button',{name:'Adicionar foto',exact:true}).click();
    await (await photoChooser).setFiles('logotapago.png');
    await expect(pupil.getByRole('img',{name:'Foto selecionada',exact:true})).toBeVisible();
    await pupil.getByRole('radio',{name:'Compartilhar com: Grupo Constância',exact:true}).click();
    await pupil.screenshot({path:'test-results/student-completion-mobile.png',fullPage:true});
    await pupil.getByRole('button',{name:'Enviar feedback',exact:true}).click();
    await expect(pupil.getByText('Feedback enviado com sucesso.',{exact:true})).toBeVisible();
    await pupil.getByRole('button',{name:'Voltar ao histórico',exact:true}).click();
    await pupil.getByRole('button',{name:'Fechar histórico',exact:true}).click();
    const shared=await (await page.request.get(base+'/api/fitness-groups/'+group.id)).json();
    expect(shared.posts).toHaveLength(1);expect(shared.posts[0].photo).toMatch(/^data:image\/jpeg;base64,/);
    expect(shared.challenges[0].ranking[0].count).toBe(1);
    await page.getByRole('button',{name:'Atualizar grupo',exact:true}).click();
    await expect(page.getByText('Concluído com constância!',{exact:true})).toBeVisible();
    await expect(page.getByRole('img',{name:'Foto compartilhada no grupo',exact:true})).toBeVisible();
    await groupPage.getByRole('button',{name:'Sair do grupo',exact:true}).click();
    await groupPage.getByRole('button',{name:'Confirmar',exact:true}).click();
    await expect(groupPage.getByText('Você ainda não participa de grupos. Peça um convite ao seu personal.',{exact:true})).toBeVisible();
    expect((await (await page.request.get(base+'/api/fitness-groups/'+group.id)).json()).posts).toHaveLength(0);
    expect((await (await pupil.request.get(base+'/api/me/workout-plans')).json())[0].workouts[0].feedbacks[0].groupId).toBeNull();
    expect((await (await pupil.request.get(base+'/api/me/workout-plans')).json())[0].workouts[0].completions).toHaveLength(1);
    await pupil.goto(base+'/treinos?rotina='+plans[0].id+'&treino='+plans[0].workouts[0].id); await expect(pupil.getByRole('button',{name:'Iniciar treino',exact:true})).toBeVisible();
    await expect(pupil.getByRole('button',{name:'Registrar série de Agachamento modelo: 3 restantes',exact:true})).toBeDisabled();
    await expect(pupil.getByRole('button', { name: /Liberar rotina/ })).toHaveCount(0);
  } finally { await pupilContext.close(); }
  expect((await (await page.request.get(base + "/api/workout-templates")).json())[0].name).toBe("Treino de força preparado");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: "test-results/prepared-workout-mobile.png", fullPage: true });
});

test("editor compacto reordena, preserva formulários, integra ações e restaura ordem em falha", async ({ page }) => {
  const headers = { "X-Requested-With": "TaPago" };
  await provisionBrowserPersonal(db, page.request, base, { headers, data: { name: "Editor", email: "editor-browser@example.com", role: "personal", password: "senha-ficticia-12345" } });
  const exercises = [];
  for (const name of ["Primeiro", "Segundo", "Terceiro", "Alternativo"]) exercises.push(await (await page.request.post(base + "/api/exercises", { headers, data: { name, muscleGroup: "Pernas", category: "Força" } })).json());
  const template = await (await page.request.post(base + "/api/workout-templates", { headers, data: { name: "Modelo editor", exercises: exercises.slice(0, 3).map((ex, index) => ({ exerciseId: ex.id, sets: 3, repetitions: "12", load: index + 10, notes: "Preservar" })) } })).json();
  await page.goto(base + "/treinos-preparados");
  await page.getByRole("button", { name: "Editar treino Modelo editor", exact: true }).click();
  const details = (name: string) => page.getByRole("button", { name: "Detalhes de " + name, exact: true });
  const actions = (name: string) => page.getByRole("button", { name: "Ações de " + name, exact: true });
  const handle = (index: number) => page.getByRole("button", { name: "Arrastar exercício " + template.exercises[index].clientId, exact: true });
  for (const width of [360, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(details("Primeiro")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole("button", { name: "Editar prescrição", exact: true })).toHaveCount(0);
  await actions("Primeiro").click();
  await expect(page.getByRole("button", { name: "Trocar exercício", exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Trocar exercício", exact: true })).toHaveCount(0);
  await expect(details("Primeiro")).toHaveAttribute("aria-expanded", "false");
  await handle(2).focus();
  await page.keyboard.press("Alt+ArrowUp");
  await expect(page.getByText("Ordem salva.", { exact: true })).toBeVisible();
  expect(await page.getByRole("button", { name: /^Detalhes de / }).allTextContents()).toEqual(["Primeiro", "Terceiro", "Segundo"]);
  await handle(2).focus();
  await page.keyboard.press("Alt+ArrowUp");
  await expect(page.getByText("Ordem salva.", { exact: true })).toBeVisible();
  let saved = (await (await page.request.get(base + "/api/workout-templates")).json())[0];
  expect(saved.exercises.map((item: { load: number }) => item.load)).toEqual([12, 10, 11]);
  await expect(details("Terceiro")).toHaveAttribute("aria-expanded", "false");
  await page.reload(); await page.getByRole("button", { name: "Editar treino Modelo editor", exact: true }).click();
  expect(await page.getByRole("button", { name: /^Detalhes de / }).allTextContents()).toEqual(["Terceiro", "Primeiro", "Segundo"]);
  await page.route("**/api/workout-templates/*/order", route => route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ error: "Falha simulada" }) }));
  await handle(0).focus(); await page.keyboard.press("Alt+ArrowUp");
  await expect(page.getByText("Falha simulada", { exact: true })).toBeVisible();
  expect(await page.getByRole("button", { name: /^Detalhes de / }).allTextContents()).toEqual(["Terceiro", "Primeiro", "Segundo"]);
  await page.unroute("**/api/workout-templates/*/order");
  await details("Primeiro").click();
  await page.getByLabel("Carga 1", { exact: true }).filter({ visible: true }).fill("42");
  await details("Primeiro").click(); await details("Primeiro").click();
  await expect(page.getByLabel("Carga 1", { exact: true }).filter({ visible: true })).toHaveValue("42");
  await page.getByRole("button", { name: "Confirmar séries", exact: true }).click();
  await details("Primeiro").click();
  await actions("Primeiro").click(); await page.getByRole("button", { name: "Salvar como preset", exact: true }).click();
  await page.getByLabel("Nome do preset", { exact: true }).fill("Completo do editor");
  await page.getByRole("button", { name: "Salvar preset", exact: true }).click();
  await expect(page.getByText("Preset salvo.", { exact: true })).toBeVisible();
  await actions("Segundo").click(); await page.getByRole("button", { name: "Adicionar preset", exact: true }).click();
  await page.getByRole("button", { name: "Completo do editor", exact: true }).click();
  await actions("Primeiro").click(); await page.getByRole("button", { name: "Adicionar exercício alternativo", exact: true }).click();
  await page.getByRole("button", { name: "Expandir exercício Alternativo", exact: true }).click();
  await page.getByRole("button", { name: "Recolher exercício Alternativo", exact: true }).locator("..").locator("..").getByRole("button", { name: "Adicionar ao treino", exact: true }).click();
  await actions("Segundo").click(); await page.getByRole("button", { name: "Trocar exercício", exact: true }).click();
  await page.getByRole("button", { name: "Expandir exercício Alternativo", exact: true }).click();
  await page.getByRole("button", { name: "Recolher exercício Alternativo", exact: true }).locator("..").locator("..").getByRole("button", { name: "Adicionar ao treino", exact: true }).click();
  await page.getByRole("button", { name: "Confirmar", exact: true }).click();
  await actions("Terceiro").click(); await page.getByRole("button", { name: "Excluir", exact: true }).click();
  await page.getByRole("button", { name: "Cancelar", exact: true }).last().click(); await expect(details("Terceiro")).toBeVisible();
  await actions("Terceiro").click(); await page.getByRole("button", { name: "Excluir", exact: true }).click();
  await page.getByRole("button", { name: "Confirmar", exact: true }).click(); await expect(details("Terceiro")).toHaveCount(0);
  await page.getByRole("button", { name: "Expandir todos", exact: true }).click();
  await expect(page.getByRole("button", { name: "Confirmar séries", exact: true })).toHaveCount(2);
  await page.getByRole("button", { name: "Recolher todos", exact: true }).click();
  await page.getByRole("button", { name: "Salvar treino", exact: true }).click();
  await expect(page.getByText("Treino salvo.", { exact: true })).toBeVisible();
  saved = (await (await page.request.get(base + "/api/workout-templates")).json())[0];
  expect(saved.exercises).toHaveLength(2); expect(saved.exercises[0].alternativeExerciseId).toBe(exercises[3].id);
  expect(saved.exercises[1].exerciseId).toBe(exercises[3].id); expect(saved.exercises[1].series[0].load).toBe(42);
  const remainingLibrary = await (await page.request.get(base + "/api/exercises")).json();
  expect(remainingLibrary.filter((item: any) => exercises.some(exercise => exercise.id === item.id))).toHaveLength(4);
  await page.screenshot({ path: "test-results/workout-editor-390.png", fullPage: true });
});

test("handle reordena com mouse e toque prolongado sem expandir os cards", async ({ browser }) => {
  for (const touch of [false, true]) {
    const context = await browser.newContext({ hasTouch: touch, viewport: { width: touch ? 390 : 1280, height: 1000 } });
    const page = await context.newPage(), headers = { "X-Requested-With": "TaPago" };
    await provisionBrowserPersonal(db, page.request, base, { headers, data: { name: "Arraste", email: "drag-" + touch + "@example.com", role: "personal", password: "senha-ficticia-12345" } });
    const exercise = await (await page.request.post(base + "/api/exercises", { headers, data: { name: "Agachamento", muscleGroup: "Pernas", category: "Força" } })).json();
    const template = await (await page.request.post(base + "/api/workout-templates", { headers, data: { name: "Arrastar", exercises: [1, 2, 3].map(load => ({ exerciseId: exercise.id, load })) } })).json();
    await page.goto(base + "/treinos-preparados");
    await page.getByRole('button', { name: 'Agora não', exact: true }).click();
    await page.getByRole("button", { name: "Editar treino Arrastar", exact: true }).click();
    const handles = page.getByRole("button", { name: /^Arrastar exercício / });
    await handles.nth(2).scrollIntoViewIfNeeded();
    const from = (await handles.nth(2).boundingBox())!, to = (await handles.nth(0).boundingBox())!;
    const x = from.x + from.width / 2, y = from.y + from.height / 2, targetY = to.y + to.height / 2;
    if (touch) {
      const cdp = await context.newCDPSession(page);
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
      // Aguarda o limiar de 200ms do gesto de pressionar e segurar.
      await page.waitForTimeout(250);
      for (let step = 1; step <= 10; step++) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: y + (targetY - y) * step / 10 }] });
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    } else {
      await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x, targetY, { steps: 12 }); await page.mouse.up();
    }
    await expect(page.getByText("Ordem salva.", { exact: true })).toBeVisible();
    const saved = (await (await page.request.get(base + "/api/workout-templates")).json())[0];
    expect(saved.exercises.map((item: { load: number }) => item.load)).toEqual([3, 1, 2]);
    expect(await page.getByRole("button", { name: /^Detalhes de / }).first().getAttribute("aria-expanded")).toBe("false");
    await page.screenshot({ path: "test-results/workout-editor-drag-" + (touch ? "touch" : "mouse") + ".png", fullPage: true });
    await context.close();
  }
});

test("seleção em lote combina, arrasta e exclui na janela do aluno sem perder prescrições", async ({ page }) => {
  const headers = { "X-Requested-With": "TaPago" };
  await provisionBrowserPersonal(db, page.request, base, { headers, data: { name: "Personal Blocos", email: "bulk-browser@example.com", role: "personal", password: "senha-ficticia-12345" } });
  const exercises = [];
  for (const name of ["Supino bloco", "Remada bloco", "Agachamento bloco", "Prancha bloco"]) exercises.push(await (await page.request.post(base + "/api/exercises", { headers, data: { name, muscleGroup: "Corpo inteiro", category: "Força" } })).json());
  const student = await (await page.request.post(base + "/api/students", { headers, data: { name: "Aluno Blocos", mainGoal: "Força", startDate: "2026-10-24" } })).json();
  const plan = await (await page.request.post(base + "/api/students/" + student.id + "/workout-plans", { headers, data: { title: "Plano Blocos", objective: "Força", difficulty: "Iniciante", startsAt: "2026-10-24", workouts: [{ name: "Treino Blocos", exercises: exercises.map((exercise, index) => ({ exerciseId: exercise.id, sets: 3, repetitions: "12", load: index + 10, notes: "Preservar " + index })) }] } })).json();
  await page.goto(base + "/alunos/" + student.id);
  await page.getByRole("button", { name: "Treinos", exact: true }).click();
  await page.getByRole("button", { name: "Abrir rotina Plano Blocos", exact: true }).click();
  const openWorkout = () => page.getByRole("button", { name: "Treino Blocos", exact: true }).click();
  await openWorkout();
  const select = (name: string) => page.getByRole("checkbox", { name: "Selecionar " + name, exact: true });
  await select("Supino bloco").check(); await select("Agachamento bloco").check();
  await expect(page.getByText("2 exercício(s) selecionado(s)", { exact: true })).toBeVisible();
  await page.route("**/api/workout-plans/" + plan.id, route => route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ error: "Falha simulada ao combinar" }) }));
  await page.getByRole("button", { name: "Combinar selecionados", exact: true }).click();
  await page.getByRole('radio', { name: 'Grupo como um exercício', exact: true }).click(); await page.getByRole('button', { name: 'Confirmar marcação', exact: true }).click();
  await expect(page.getByTestId('dialog-panel').getByText("Falha simulada ao combinar", { exact: true })).toBeVisible();
  await page.getByTestId('dialog-panel').getByRole('button', { name: 'Cancelar', exact: true }).click();
  await expect(page.getByRole("button", { name: /^Detalhes de / })).toHaveCount(4);
  await expect(select("Supino bloco")).toBeChecked();
  await page.unroute("**/api/workout-plans/" + plan.id);
  await page.getByRole("button", { name: "Combinar selecionados", exact: true }).click();
  await page.getByRole('radio', { name: 'Grupo como um exercício', exact: true }).click(); await page.getByRole('button', { name: 'Confirmar marcação', exact: true }).click();
  await expect(page.getByText("Exercícios combinados.", { exact: true })).toBeVisible();
  const getPlan = async () => (await (await page.request.get(base + "/api/students/" + student.id + "/workout-plans")).json())[0];
  let saved = await getPlan();
  let items = saved.workouts[0].exercises;
  expect(items.map((item: { load: number }) => item.load)).toEqual([10, 12, 11, 13]);
  expect(items[0].groupId).toBe(items[1].groupId);
  expect(items.map((item: { id: string }) => item.id)).toEqual([plan.workouts[0].exercises[0].id, plan.workouts[0].exercises[2].id, plan.workouts[0].exercises[1].id, plan.workouts[0].exercises[3].id]);
  const groupedTitle = "Supino bloco + Agachamento bloco";
  for (const width of [360, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: 1000 });
    await expect(select(groupedTitle)).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
  await page.setViewportSize({ width: 1280, height: 1000 });
  const handle = page.getByRole("button", { name: "Arrastar exercício group:" + items[0].groupId, exact: true });
  const destination = page.getByRole("button", { name: "Arrastar exercício " + items[3].id, exact: true });
  const from = (await handle.boundingBox())!, to = (await destination.boundingBox())!;
  await page.mouse.move(from.x + 20, from.y + 20); await page.mouse.down(); await page.mouse.move(to.x + 20, to.y + 20, { steps: 15 });
  await expect(page.locator('strong').filter({ hasText: groupedTitle })).toBeVisible();
  await page.mouse.up();
  await expect(page.getByText("Ordem salva.", { exact: true })).toBeVisible();
  items = (await getPlan()).workouts[0].exercises;
  expect(items.map((item: { load: number }) => item.load)).toEqual([11, 13, 10, 12]);
  await page.screenshot({ path: "test-results/bulk-combined-1280.png", fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: "test-results/bulk-combined-390.png", fullPage: true });
  await page.reload(); await page.getByRole("button", { name: "Treinos", exact: true }).click(); await page.getByRole("button", { name: "Abrir rotina Plano Blocos", exact: true }).click(); await openWorkout();
  await expect(select(groupedTitle)).toBeVisible();
  await select(groupedTitle).check(); await select("Remada bloco").check();
  await page.getByRole("button", { name: "Excluir selecionados", exact: true }).click();
  await page.getByRole("button", { name: "Cancelar", exact: true }).click();
  expect((await getPlan()).workouts[0].exercises).toHaveLength(4);
  await page.getByRole("button", { name: "Excluir selecionados", exact: true }).click();
  await page.getByRole("button", { name: "Confirmar", exact: true }).click();
  await expect(page.getByText("Exercícios removidos deste treino.", { exact: true })).toBeVisible();
  saved = await getPlan(); expect(saved.workouts[0].exercises).toHaveLength(1); expect(saved.workouts[0].exercises[0].load).toBe(13);
  const remainingExercises = await (await page.request.get(base + "/api/exercises")).json();
  expect(remainingExercises.filter((item: { id: string }) => exercises.some(exercise => exercise.id === item.id))).toHaveLength(4);
  await page.screenshot({ path: "test-results/bulk-window-1280.png", fullPage: true });
});

test("modelo permite combinar, separar e salvar seleções sem gravar grupos incompletos", async ({ page }) => {
  const headers = { "X-Requested-With": "TaPago" };
  await provisionBrowserPersonal(db, page.request, base, { headers, data: { name: "Personal Seleção", email: "bulk-template@example.com", role: "personal", password: "senha-ficticia-12345" } });
  const exercise = await (await page.request.post(base + "/api/exercises", { headers, data: { name: "Exercício marcado", muscleGroup: "Pernas", category: "Força" } })).json();
  const created = await (await page.request.post(base + "/api/workout-templates", { headers, data: { name: "Modelo marcado", exercises: [1, 2, 3].map(load => ({ exerciseId: exercise.id, load })) } })).json();
  await page.setViewportSize({ width: 390, height: 844 }); await page.goto(base + "/treinos-preparados");
  const edit = () => page.getByRole("button", { name: "Editar treino Modelo marcado", exact: true }).click();
  await edit();
  await page.getByRole("checkbox", { name: "Selecionar todos os exercícios", exact: true }).check();
  await page.getByRole("button", { name: "Combinar selecionados", exact: true }).click();
  await page.getByRole('radio', { name: 'Grupo como um exercício', exact: true }).click(); await page.getByRole('button', { name: 'Confirmar marcação', exact: true }).click();
  await expect(page.getByRole("button", { name: /^Detalhes de / })).toHaveCount(1);
  await page.getByRole("button", { name: "Salvar treino", exact: true }).click();
  await expect(page.getByText("Treino salvo.", { exact: true })).toBeVisible();
  let saved = (await (await page.request.get(base + "/api/workout-templates")).json()).find((item: { id: string }) => item.id === created.id);
  expect(new Set(saved.exercises.map((item: { groupId: string }) => item.groupId)).size).toBe(1);
  expect(saved.exercises[0].groupId).toBeTruthy();
  await edit();
  await page.getByRole("checkbox", { name: "Selecionar todos os exercícios", exact: true }).check();
  await page.getByRole("button", { name: "Separar selecionados", exact: true }).click();
  await expect(page.getByRole("button", { name: /^Detalhes de / })).toHaveCount(3);
  const checkboxes = page.getByRole("checkbox", { name: "Selecionar Exercício marcado", exact: true });
  await checkboxes.nth(0).check(); await checkboxes.nth(2).check();
  await page.getByRole("button", { name: "Excluir selecionados", exact: true }).click();
  await page.getByRole("button", { name: "Confirmar", exact: true }).click();
  await page.getByRole("button", { name: "Salvar treino", exact: true }).click();
  await expect(page.getByText("Treino salvo.", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Salvar treino", exact: true })).toHaveCount(0);
  saved = (await (await page.request.get(base + "/api/workout-templates")).json()).find((item: { id: string }) => item.id === created.id);
  expect(saved.exercises).toHaveLength(1); expect(saved.exercises[0].load).toBe(2); expect(saved.exercises[0].groupId).toBeNull();
});

test("telas do treino preservam navegação, gerenciam grupos e adicionam pela biblioteca", async ({ page }) => {
  const headers = { "X-Requested-With": "TaPago" };
  await provisionBrowserPersonal(db, page.request, base, { headers, data: { name: "Personal Gestão", email: "group-management@example.com", role: "personal", password: "senha-ficticia-12345" } });
  const library = [];
  for (const name of ["Leg press", "Extensora", "Supino", "Remada"]) library.push(await (await page.request.post(base + "/api/exercises", { headers, data: { name, muscleGroup: "Corpo inteiro", category: "Força" } })).json());
  const student = await (await page.request.post(base + "/api/students", { headers, data: { name: "Aluno Gestão", mainGoal: "Força", startDate: "2026-10-24" } })).json();
  const created = await (await page.request.post(base + "/api/students/" + student.id + "/workout-plans", { headers, data: { title: "Rotina Gestão", objective: "Força", difficulty: "Iniciante", startsAt: "2026-10-24", workouts: [{ name: "Sessão Gestão", exercises: library.map((ex, index) => ({ exerciseId: ex.id, groupId: index < 3 ? "circuito" : null, sets: 3, repetitions: "12", load: index + 10, notes: "Nota " + index })) }] } })).json();
  await page.setViewportSize({ width: 1280, height: 1000 });
  await page.goto(base + "/alunos/" + student.id); await page.getByRole("button", { name: "Treinos", exact: true }).click(); await page.getByRole("button", { name: "Abrir rotina Rotina Gestão", exact: true }).click(); await page.getByRole("button", { name: "Sessão Gestão", exact: true }).click();
  await expect(page).toHaveURL(new RegExp("/alunos/" + student.id + "/treinos\\?rotina=" + created.id + "&treino=" + created.workouts[0].id));
  await expect(page.locator('[aria-modal="true"]')).toHaveCount(0);
  await expect(page).toHaveURL(/[?&]treino=/);
  const workoutUrl = page.url();
  await page.goBack(); await expect(page.getByText("Visibilidade para o aluno", { exact: true })).toBeVisible();
  await page.goForward(); await expect(page).toHaveURL(workoutUrl);
  await expect(page.getByRole("button", { name: "Detalhes de Remada", exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: "Detalhes de Remada", exact: true })).toBeVisible();
  const detail = (name: string) => page.getByRole("button", { name: "Detalhes de " + name, exact: true });
  const actions = (name: string) => page.getByRole("button", { name: "Ações de " + name, exact: true });
  const selected = (name: string) => page.getByRole("checkbox", { name: "Selecionar " + name, exact: true });
  await selected("Remada").check(); await expect(page.getByRole("button", { name: "Adicionar exercício", exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Combinar selecionados", exact: true })).toBeDisabled();
  await selected("Remada").uncheck(); await expect(page.getByRole("button", { name: "Adicionar exercício", exact: true })).toBeVisible();
  await detail("Leg press + Extensora + Supino").click();
  await selected("Extensora").check();
  const ids = created.workouts[0].exercises.map((item: { id: string }) => item.id);
  await page.getByRole("button", { name: "Arrastar exercício " + ids[2], exact: true }).scrollIntoViewIfNeeded();
  const from = (await page.getByRole("button", { name: "Arrastar exercício " + ids[2], exact: true }).boundingBox())!;
  const to = (await page.getByRole("button", { name: "Arrastar exercício " + ids[0], exact: true }).boundingBox())!;
  await page.mouse.move(from.x + 20, from.y + 20); await page.mouse.down(); await page.mouse.move(to.x + 20, to.y + 20, { steps: 12 }); await page.mouse.up();
  await expect(page.getByText("Ordem salva.", { exact: true })).toBeVisible();
  await expect(selected("Extensora")).toBeChecked();
  const getPlan = async () => (await (await page.request.get(base + "/api/students/" + student.id + "/workout-plans")).json())[0];
  expect((await getPlan()).workouts[0].exercises.map((item: { id: string }) => item.id)).toEqual([ids[2], ids[0], ids[1], ids[3]]);
  await page.getByRole("button", { name: "Limpar seleção", exact: true }).click();
  await actions("Leg press").click(); await page.getByRole("button", { name: "Remover do grupo", exact: true }).click();
  await expect(detail("Supino + Extensora")).toBeVisible();
  await actions("Supino + Extensora").click(); await page.getByRole("button", { name: "Adicionar exercício existente ao grupo", exact: true }).click(); await page.getByRole("button", { name: "Remada", exact: true }).click();
  await expect(detail("Supino + Extensora + Remada")).toBeVisible();
  await actions("Leg press").click(); await page.getByRole("button", { name: "Duplicar exercício", exact: true }).click();
  await expect(detail("Leg press")).toHaveCount(2);
  let saved = await getPlan(); expect(saved.workouts[0].exercises).toHaveLength(5);
  expect(new Set(saved.workouts[0].exercises.map((item: { id: string }) => item.id)).size).toBe(5);
  expect(saved.workouts[0].exercises[4].notes).toBe("Nota 0");
  await actions("Leg press").last().click(); await page.getByRole("button", { name: "Editar prescrição", exact: true }).click(); await page.getByRole("button", { name: "Opções adicionais", exact: true }).click(); await page.getByLabel("Observações da prescrição", { exact: true }).fill("Nota da cópia"); await page.getByRole("button", { name: "Confirmar prescrição", exact: true }).click();
  await expect(page.getByRole("button", { name: "Confirmar prescrição", exact: true })).toHaveCount(0);
  await actions("Supino + Extensora + Remada").click(); await page.getByRole("button", { name: "Adicionar novo exercício ao grupo", exact: true }).last().click();
  await expect(page.locator('[aria-modal="true"]')).toHaveCount(0);
  await expect(page.getByLabel("Nome do plano *", { exact: true })).toBeHidden();
  await page.getByRole("button", { name: "Expandir exercício Leg press", exact: true }).click();
  await page.getByRole("button", { name: "Recolher exercício Leg press", exact: true }).locator("..").locator("..").getByRole("button", { name: "Adicionar ao treino", exact: true }).click();
  await page.getByRole("button", { name: "Adicionar sem preset", exact: true }).click(); await page.getByLabel("Série/repetições 1", { exact: true }).and(page.locator("input:not([readonly])")).fill("2/15"); await page.getByRole("button", { name: "Confirmar prescrição", exact: true }).click(); await page.getByRole("button", { name: "Fechar biblioteca", exact: true }).click(); await page.getByRole("button", { name: "Salvar rascunho", exact: true }).click();
  await expect(page.getByText("Rascunho salvo. O aluno ainda não vê os treinos. Toque em Liberar para o aluno quando estiver pronto.", { exact: true })).toBeVisible();
  saved = await getPlan(); expect(saved.workouts[0].exercises).toHaveLength(6);
  expect(saved.workouts[0].exercises.filter((item: { groupId: string }) => item.groupId === "circuito")).toHaveLength(4);
  expect(saved.workouts[0].exercises[3].series[0].sets).toBe(2);
  expect(saved.workouts[0].exercises[5].notes).toBe("Nota da cópia");
  await page.reload(); await page.getByRole("button", { name: "Treinos", exact: true }).click(); await page.getByRole("button", { name: "Abrir rotina Rotina Gestão", exact: true }).click(); await page.getByRole("button", { name: "Sessão Gestão", exact: true }).click();
  await expect(detail("Supino + Extensora + Remada + Leg press")).toBeVisible();
  await page.screenshot({ path: "test-results/editor-final-desktop.png", fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 }); await page.screenshot({ path: "test-results/editor-final-mobile.png", fullPage: true });
});

test("datas do plano usam padrão brasileiro e salvam ISO com término opcional", async ({ page }) => {
  const headers = { "X-Requested-With": "TaPago" };
  await provisionBrowserPersonal(db, page.request, base, { headers, data: { name: "Personal Datas", email: "plan-dates@example.test", password: "teste123" } });
  const student = await (await page.request.post(base + "/api/students", { headers, data: { name: "Aluno Datas", startDate: "2026-11-26" } })).json();
  const endpoint = base + "/api/students/" + student.id + "/workout-plans";
  await page.goto(base + "/alunos/" + student.id + "/treinos");
  await page.getByRole("button", { name: "Criar rotina", exact: true }).click();
  const start = page.getByLabel("Data de início (DD/MM/AAAA) *", { exact: true });
  const end = page.getByLabel("Data de término (DD/MM/AAAA)", { exact: true });
  await expect(start).toHaveValue(/^\d{2}\/\d{2}\/\d{4}$/);
  await expect(end).toHaveAttribute("placeholder", "__/__/____");
  await page.getByLabel("Nome do plano *", { exact: true }).fill("Plano Datas");
  await start.fill("28102026");
  await expect(start).toHaveValue("28/10/2026");
  await end.fill("31022027");
  await page.getByRole("button", { name: "Salvar rascunho", exact: true }).click();
  await expect(page.getByText(/Data inválida/)).toBeVisible();
  await end.fill("27102026");
  await page.getByRole("button", { name: "Salvar rascunho", exact: true }).click();
  await expect(page.getByText(/Término anterior ao início/)).toBeVisible();
  await end.fill("28112026");
  await page.setViewportSize({ width: 390, height: 900 });
  await page.screenshot({ path: "data/plan-dates-390.png", animations: "disabled" });
  const response = page.waitForResponse(r => r.url() === endpoint && r.request().method() === "POST");
  await page.getByRole("button", { name: "Salvar rascunho", exact: true }).click();
  const saved = await (await response).json();
  expect(saved.startsAt).toBe("2026-10-28"); expect(saved.endsAt).toBe("2026-11-28");
  await page.goto(base + "/alunos/" + student.id + "/treinos?rotina=" + saved.id);
  await page.getByRole("button", { name: "Opções desta rotina", exact: true }).click();
  await page.getByRole("button", { name: "Editar plano", exact: true }).click();
  await expect(start).toHaveValue("28/10/2026"); await expect(end).toHaveValue("28/11/2026");
  await end.fill("");
  const updated = page.waitForResponse(r => r.url().endsWith(`/workout-plans/${saved.id}`) && r.request().method() === "PUT");
  await page.getByRole("button", { name: "Salvar rascunho", exact: true }).click();
  expect((await (await updated).json()).endsAt).toBeNull();
});

test("adicionar treino mostra somente a nova sessão e preserva a rotina", async ({ page }) => {
  const headers = { "X-Requested-With": "TaPago" };
  await provisionBrowserPersonal(db, page.request, base, { headers, data: { name: "Personal Sessão", email: "single-workout@example.com", role: "personal", password: "senha-ficticia-12345" } });
  const student = await (await page.request.post(base + "/api/students", { headers, data: { name: "Aluno Sessão", mainGoal: "Força", startDate: "2026-10-26" } })).json();
  const endpoint = base + "/api/students/" + student.id + "/workout-plans";
  const original = await (await page.request.post(endpoint, { headers, data: { title: "Rotina preservada", objective: "Força", difficulty: "Iniciante", startsAt: "2026-10-26", instructions: "Manter orientações", workouts: [{ name: "Treino existente", exercises: [] }] } })).json();
  await page.goto(base + "/alunos/" + student.id + "/treinos?rotina=" + original.id);
  await page.getByRole("button", { name: "+ Adicionar treino", exact: true }).click();
  await expect(page.getByLabel("Nome do plano *", { exact: true })).toBeHidden();
  await expect(page.getByText("Treino existente", { exact: true })).toBeHidden();
  await expect(page.getByRole("button", { name: "Duplicar treino", exact: true }).last()).toBeHidden();
  await page.getByLabel("Nome do treino *", { exact: true }).filter({ visible: true }).fill("Nova sessão isolada");
  await page.getByLabel("Subtítulo", { exact: true }).filter({ visible: true }).fill("Novo subtítulo");
  await page.getByRole("button", { name: "Salvar treino", exact: true }).click();
  await expect(page.getByRole("button", { name: "Ver exercícios", exact: true })).toHaveCount(2);
  const saved = (await (await page.request.get(endpoint)).json())[0];
  expect(saved.title).toBe(original.title);
  expect(saved.instructions).toBe(original.instructions);
  expect(saved.workouts[0]).toMatchObject({ id: original.workouts[0].id, name: "Treino existente" });
  expect(saved.workouts[1]).toMatchObject({ name: "Nova sessão isolada", subtitle: "Novo subtítulo" });
  await page.getByRole("button", { name: "+ Adicionar treino", exact: true }).click();
  await page.getByRole("button", { name: "Cancelar", exact: true }).click();
  await page.getByRole("button", { name: "Confirmar", exact: true }).click();
  expect((await (await page.request.get(endpoint)).json())[0].workouts).toHaveLength(2);
});

test("presets e séries por tipo preservam alongamento e campos configuráveis", async ({ page }) => {
  const headers = { "X-Requested-With": "TaPago" };
  await provisionBrowserPersonal(db, page.request, base, { headers, data: { name: "Personal Tipos", email: "typed-series@example.com", role: "personal", password: "senha-ficticia-12345" } });
  const exercise = await (await page.request.post(base + "/api/exercises", { headers, data: { name: "Alongamento teste", muscleGroup: "Peitoral", category: "Alongamento" } })).json();
  const student = await (await page.request.post(base + "/api/students", { headers, data: { name: "Aluno Tipos", mainGoal: "Mobilidade", startDate: "2026-10-26" } })).json();
  const endpoint = base + "/api/students/" + student.id + "/workout-plans";
  const original = await (await page.request.post(endpoint, { headers, data: { title: "Rotina tipos", objective: "Mobilidade", difficulty: "Iniciante", startsAt: "2026-10-26", workouts: [{ name: "Treino tipos", exercises: [] }] } })).json();
  await page.goto(base + "/alunos/" + student.id + "/treinos?rotina=" + original.id);
  await page.getByRole("button", { name: "Treino tipos", exact: true }).click();
  await page.getByRole("button", { name: "Adicionar exercício", exact: true }).click();
  await page.getByLabel('Buscar exercícios...', { exact: true }).fill('Alongamento teste');
  await page.getByRole("button", { name: "Expandir exercício Alongamento teste", exact: true }).click();
  await page.getByRole("button", { name: "Adicionar ao treino", exact: true }).click();
  await expect(page.getByText("Escolha um preset", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Adicionar sem preset", exact: true }).click();
  await expect(page.getByLabel("Carga 1", { exact: true })).toHaveCount(0);
  await page.getByLabel("Série/repetições 1", { exact: true }).fill("3x1");
  await page.getByLabel("Tempo 1", { exact: true }).fill("30-45");
  await page.getByRole("button", { name: "Adicionar série", exact: true }).click();
  await page.getByRole("radio", { name: "Tipo da série: Corrida", exact: true }).click();
  await page.getByRole("button", { name: "Confirmar tipo", exact: true }).click();
  await page.getByLabel("Distância 2", { exact: true }).fill("2.5");
  await page.getByLabel("Tempo 2", { exact: true }).fill("600");
  await page.getByLabel("Velocidade 2", { exact: true }).fill("15");
  await page.getByRole("button", { name: "Salvar como preset", exact: true }).click();
  await page.getByLabel("Nome do preset", { exact: true }).fill("Mobilidade e corrida");
  await page.getByRole("button", { name: "Salvar preset", exact: true }).click();
  await expect(page.getByText("Preset salvo.", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Confirmar prescrição", exact: true }).click();
  await page.getByRole("button", { name: "Fechar biblioteca", exact: true }).click();
  await page.getByRole("button", { name: "Salvar rascunho", exact: true }).click();
  await expect(page.getByText("Rascunho salvo. O aluno ainda não vê os treinos. Toque em Liberar para o aluno quando estiver pronto.", { exact: true })).toBeVisible();
  const saved = (await (await page.request.get(endpoint)).json())[0];
  expect(saved.workouts[0].exercises[0].series).toEqual([
    { type: "repetitions-time", sets: 3, repetitions: "1", load: null, restSeconds: null, durationSeconds: 30, durationSecondsMax: 45 },
    { type: "running", sets: 1, repetitions: "", load: null, restSeconds: null, durationSeconds: 600, distance: 2.5, speed: 15 },
  ]);
  await page.getByRole("button", { name: "Adicionar exercício", exact: true }).click();
  await page.getByLabel('Buscar exercícios...', { exact: true }).fill('Alongamento teste');
  await page.getByRole("button", { name: "Expandir exercício Alongamento teste", exact: true }).click();
  await page.getByRole("button", { name: "Adicionar ao treino", exact: true }).click();
  await page.getByLabel("Buscar preset pelo nome", { exact: true }).fill("Mobilidade e corrida");
  await page.getByRole("button", { name: "Expandir preset Mobilidade e corrida", exact: true }).click();
  await expect(page.getByTestId('dialog-panel').getByText('2.5 km', { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Usar preset Mobilidade e corrida", exact: true }).click();
  await page.getByRole("button", { name: "Fechar biblioteca", exact: true }).click();
  await expect(page.getByText('Escolha um preset', { exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Confirmar prescrição', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Ações de Alongamento teste', exact: true }).last().click();
  await page.getByRole('button', { name: 'Editar prescrição', exact: true }).click();
  await expect(page.getByLabel("Tempo 1", { exact: true }).filter({ visible: true })).toHaveValue("30-45");
  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: "test-results/series-types-mobile.png", fullPage: true });
});

for (const destination of ["aluno", "preparado"] as const) {
  test(`botão direto abre presets padrão e privados no treino ${destination}`, async ({ page }) => {
    if (destination === 'preparado') await page.addInitScript(() => localStorage.setItem('tapago.theme', 'dark'));
    const headers = { "X-Requested-With": "TaPago" };
    await provisionBrowserPersonal(db, page.request, base, { headers, data: { name: "Personal Direto", email: `direct-${destination}@example.com`, role: "personal", password: "senha-ficticia-12345" } });
    await page.request.post(base + "/api/exercises", { headers, data: { name: "Exercício direto", muscleGroup: "Peitoral", category: "Musculação" } });
    await page.request.post(base + "/api/exercises", { headers, data: { name: "Segundo exercício direto", muscleGroup: "Peitoral", category: "Musculação" } });
    await page.request.post(base + "/api/prescription-presets", { headers, data: { name: "Meu preset particular", series: [{ sets: 2, repetitions: "10", load: null, restSeconds: 30 }] } });
    let endpoint = base + "/api/workout-templates";
    if (destination === "aluno") {
      const student = await (await page.request.post(base + "/api/students", { headers, data: { name: "Aluno Direto", mainGoal: "Força", startDate: "2026-10-26" } })).json();
      endpoint = base + "/api/students/" + student.id + "/workout-plans";
      const plan = await (await page.request.post(endpoint, { headers, data: { title: "Rotina direta", objective: "Força", difficulty: "Iniciante", startsAt: "2026-10-26", workouts: [{ name: "Treino direto", exercises: [] }] } })).json();
      await page.goto(base + "/alunos/" + student.id + "/treinos?rotina=" + plan.id);
      await page.getByRole("button", { name: "Treino direto", exact: true }).click();
      await page.getByRole("button", { name: "Adicionar exercício", exact: true }).click();
    } else {
      await page.goto(base + "/treinos-preparados");
      await page.getByRole("button", { name: "Novo treino", exact: true }).click();
      await page.getByLabel("Nome do treino *", { exact: true }).fill("Modelo direto");
      await page.getByRole("button", { name: "+ Adicionar exercício", exact: true }).click();
    }
    await page.getByLabel('Buscar exercícios...', { exact: true }).fill('Exercício direto');
    await page.getByRole('button', { name: 'Expandir exercício Exercício direto', exact: true }).locator('..').locator('..').getByRole('button', { name: 'Adicionar ao treino', exact: true }).click();
    await expect(page.getByText("Escolha um preset", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Adicionar sem preset", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Novo preset", exact: true })).toBeVisible();
    for (const name of ["1/8 mobilidade", "2x15", "3/8", "3x8-12", "3x8-60", "Meu preset particular"]) {
      await expect(page.getByRole("button", { name: `Usar preset ${name}`, exact: true })).toBeVisible();
    }
    expect(await page.getByRole('button', { name: /^Usar preset / }).evaluateAll(buttons => buttons[0].getAttribute('aria-label'))).toBe('Usar preset Meu preset particular');
    await page.getByLabel("Buscar preset pelo nome", { exact: true }).fill("3/8");
    await page.getByRole("button", { name: "Expandir preset 3/8", exact: true }).click();
    await expect(page.getByTestId('dialog-panel').getByText('3 séries · 8 repetições', { exact: true })).toBeVisible();
    await page.screenshot({ path: `test-results/direct-presets-${destination}.png`, fullPage: true });
    await page.getByRole("button", { name: "Usar preset 3/8", exact: true }).click();
    await expect(page.getByText('Escolha um preset', { exact: true })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Confirmar prescrição', exact: true })).toHaveCount(0);
    await expect(page.getByLabel('Buscar exercícios...', { exact: true })).toBeVisible();
    await expect(page.getByLabel('Buscar exercícios...', { exact: true })).toHaveValue('Exercício direto');
    await page.getByLabel('Buscar exercícios...', { exact: true }).fill('Segundo exercício direto');
    await page.getByRole('button', { name: 'Adicionar ao treino', exact: true }).click();
    await page.getByRole('button', { name: 'Usar preset Meu preset particular', exact: true }).click();
    await expect(page.getByLabel('Buscar exercícios...', { exact: true })).toHaveValue('Segundo exercício direto');
    await page.getByRole('button', { name: 'Adicionar ao treino', exact: true }).click();
    await page.getByTestId('dialog-panel').getByRole('button', { name: 'Fechar Escolha um preset', exact: true }).click();
    await expect(page.getByLabel('Buscar exercícios...', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Fechar biblioteca', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Detalhes de Exercício direto', exact: true })).toHaveCount(1);
    await page.getByRole('button', { name: 'Ações de Exercício direto', exact: true }).click();
    await page.getByRole('button', { name: 'Editar prescrição', exact: true }).click();
    await expect(page.getByLabel("Série/repetições 1", { exact: true }).filter({ visible: true })).toHaveValue("3/8");
    for (const width of [390, 1280]) {
      await page.setViewportSize({ width, height: 1000 });
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await expect(page.getByRole('button', { name: 'Confirmar prescrição', exact: true })).toBeVisible();
      await page.screenshot({ path: `data/prescription-redesign-${destination}-${width}.png`, fullPage: true });
    }
    await page.getByRole('button', { name: 'Opções adicionais', exact: true }).click();
    await page.getByLabel('Observações da prescrição', { exact: true }).fill('Manter controle do movimento.');
    await page.getByRole("button", { name: "Confirmar prescrição", exact: true }).click();
    await page.getByRole("button", { name: destination === "aluno" ? "Salvar rascunho" : "Salvar treino", exact: true }).click();
    await expect(page.getByText(destination === "aluno" ? "Rascunho salvo. O aluno ainda não vê os treinos. Toque em Liberar para o aluno quando estiver pronto." : "Treino salvo.", { exact: true })).toBeVisible();
    const saved = (await (await page.request.get(endpoint)).json())[0];
    const exercises = destination === "aluno" ? saved.workouts[0].exercises : saved.exercises;
    expect(exercises).toHaveLength(2);
    expect(exercises[0].series[0]).toMatchObject({ sets: 3, repetitions: "8", type: "repetitions-load" });
    expect(exercises[1].series[0]).toMatchObject({ sets: 2, repetitions: '10', restSeconds: 30 });
    expect(exercises[0].notes).toBe('Manter controle do movimento.');
    expect((await (await page.request.get(base + "/api/prescription-presets")).json())).toHaveLength(1);
  });
}

test("Programas organiza rotinas com treinos e copia para o aluno sem alterar a origem", async ({ page }) => {
  const headers = { "X-Requested-With": "TaPago" };
  await provisionBrowserPersonal(db, page.request, base, { headers, data: { name: "Personal Rotinas", email: "program-routines-browser@example.com", role: "personal", password: "senha-ficticia-12345" } });
  await page.request.post(base + "/api/exercises", { headers, data: { name: "Supino da rotina", muscleGroup: "Peitoral", category: "Musculação" } });
  const legacy = await (await page.request.post(base + "/api/programs", { headers, data: { name: "Programa antigo", description: "Preservar descrição", cycleDays: 30, weeklyFrequency: 3, sessions: "Segunda e quarta" } })).json();
  await page.goto(base + "/programas");
  await page.getByRole("button", { name: "Abrir rotina Programa antigo", exact: true }).click();
  await expect(page.getByText("Segunda e quarta", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "+ Adicionar treino", exact: true }).click();
  await expect(page.getByLabel("Nome da rotina *", { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "+ Adicionar exercício", exact: true }).click();
  await page.getByLabel('Buscar exercícios...', { exact: true }).fill('Supino da rotina');
  await page.getByRole("button", { name: "Adicionar ao treino", exact: true }).click();
  await page.getByRole("button", { name: "Usar preset 3/8", exact: true }).click();
  await expect(page.getByRole('button', { name: 'Confirmar prescrição', exact: true })).toHaveCount(0);
  await expect(page.getByLabel('Buscar exercícios...', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Fechar biblioteca', exact: true }).click();
  await page.getByRole("button", { name: "Salvar treino", exact: true }).click();
  await expect(page.getByText("Rotina salva com sucesso.", { exact: true })).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Abrir rotina Programa antigo", exact: true }).click();
  await page.getByRole("button", { name: "Ver exercícios", exact: true }).click();
  await expect(page.getByText("3/8", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "+ Adicionar treino", exact: true }).click();
  await page.getByLabel("Nome do treino *", { exact: true }).fill("Treino B");
  await page.getByRole("button", { name: "Salvar treino", exact: true }).click();
  await expect(page.getByText("Rotina salva com sucesso.", { exact: true })).toBeVisible();
  const routine = (await (await page.request.get(base + "/api/programs")).json())[0];
  expect(routine.id).toBe(legacy.id); expect(routine.sessions).toBe("Segunda e quarta"); expect(routine.workouts).toHaveLength(2);
  const student = await (await page.request.post(base + "/api/students", { headers, data: { name: "Aluno Rotina", mainGoal: "Força", startDate: "2026-10-27" } })).json();
  await page.goto(base + "/alunos/" + student.id + "/treinos");
  await page.getByRole("button", { name: "Usar rotina de Programas", exact: true }).click();
  await page.getByRole("button", { name: "Usar rotina Programa antigo", exact: true }).click();
  await page.getByLabel("Nome do plano *", { exact: true }).fill("Rotina adaptada");
  await page.getByRole("button", { name: "Salvar rascunho", exact: true }).click();
  await expect(page.getByText("Rascunho salvo. O aluno ainda não vê os treinos. Toque em Liberar para o aluno quando estiver pronto.", { exact: true })).toBeVisible();
  const plans = await (await page.request.get(base + "/api/students/" + student.id + "/workout-plans")).json();
  expect(plans[0].workouts).toHaveLength(2); expect(plans[0].workouts[0].exercises[0].series[0].sets).toBe(3);
  expect((await (await page.request.get(base + "/api/programs")).json())[0].name).toBe("Programa antigo");
  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: "test-results/program-routine-mobile.png", fullPage: true });
});

test("Ver modelo recolhe vídeos e permite expandir exercícios e blocos sem alterar o treino", async ({ page }) => {
  const headers = { "X-Requested-With": "TaPago" };
  await provisionBrowserPersonal(db, page.request, base, { headers, data: { name: "Personal Prévia", email: "preview-collapse@example.com", role: "personal", password: "senha-ficticia-12345" } });
  const exercises = [];
  for (const name of ["Supino vídeo", "Crucifixo vídeo", "Remada vídeo"]) exercises.push(await (await page.request.post(base + "/api/exercises", { headers, data: { name, muscleGroup: "Peitoral", category: "Musculação", videoUrl: "https://www.youtube.com/watch?v=M7lc1UVf-VE" } })).json());
  const template = await (await page.request.post(base + "/api/workout-templates", { headers, data: { name: "Modelo compacto", exercises: exercises.map((exercise, i) => ({ exerciseId: exercise.id, groupId: i < 2 ? "dupla" : null, series: [{ sets: 3, repetitions: "8-12", load: null, restSeconds: 60 }] })) } })).json();
  await page.route("**/www.youtube-nocookie.com/**", route => route.fulfill({ contentType: "text/html", body: "<html><body>Player de teste</body></html>" }));
  await page.goto(base + "/treinos-preparados");
  await page.getByRole("button", { name: "Ver modelo", exact: true }).click();
  await expect(page.getByRole("button", { name: "Detalhes de Remada vídeo", exact: true })).toHaveAttribute("aria-expanded", "false");
  await expect(page.locator("iframe")).toHaveCount(0);
  await page.getByRole("button", { name: "Expandir Remada vídeo", exact: true }).click();
  await expect(page.getByTitle("Vídeo: Remada vídeo", { exact: true })).toBeVisible();
  await expect(page.getByText("3/8-12", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Recolher Remada vídeo", exact: true }).click();
  await expect(page.locator("iframe")).toHaveCount(0);
  await page.getByRole("button", { name: "Expandir todos", exact: true }).click();
  await expect(page.locator("iframe")).toHaveCount(3);
  await page.getByRole("button", { name: "Recolher todos", exact: true }).click();
  await expect(page.locator("iframe")).toHaveCount(0);
  await page.getByRole("button", { name: "Detalhes de Supino vídeo + Crucifixo vídeo", exact: true }).click();
  await page.getByRole("button", { name: "Detalhes de Supino vídeo", exact: true }).click();
  await expect(page.locator("iframe")).toHaveCount(1);
  await page.getByRole("button", { name: "Recolher modelo", exact: true }).click();
  await page.getByRole("button", { name: "Ver modelo", exact: true }).click();
  await expect(page.locator("iframe")).toHaveCount(0);
  await expect(page.getByRole("checkbox")).toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: "test-results/prepared-preview-collapsed-mobile.png", fullPage: true });
  const saved = (await (await page.request.get(base + "/api/workout-templates")).json())[0];
  expect(saved.revision).toBe(template.revision);
  expect(saved.exercises.map((item: { exerciseId: string }) => item.exerciseId)).toEqual(exercises.map(exercise => exercise.id));
});

for (const theme of ['light', 'dark']) test(`menu lateral separa navegação e conta em alturas reduzidas em ${theme}`, async ({ page }) => {
  test.setTimeout(90000);
  await page.addInitScript(value => localStorage.setItem('tapago.theme', value), theme);
  const login = await provisionBrowserPersonal(db, page.request, base, { headers: { 'X-Requested-With': 'TaPago' }, data: {
    name: 'Administrador de demonstração com nome extenso', email: `sidebar-height-${theme}@example.test`, role: 'personal', password: 'senha-ficticia-12345',
  } });
  authorizeFixtureAdmin((await login.json()).user.id);
  await page.setViewportSize({ width: 1536, height: 688 });
  await page.goto(base + '/treinos-preparados');
  const sidebar = page.getByTestId('professional-sidebar'), navigation = page.getByTestId('professional-sidebar-navigation'), account = page.getByTestId('professional-sidebar-account');
  const checkBounds = async () => {
    const nav = (await navigation.boundingBox())!, footer = (await account.boundingBox())!;
    expect(nav.height).toBeGreaterThan(40);
    expect(nav.y + nav.height + 10).toBeLessThanOrEqual(footer.y);
    expect(footer.y + footer.height).toBeLessThanOrEqual(page.viewportSize()!.height);
    const last = navigation.getByRole('link', { name: 'Presets', exact: true });
    await last.scrollIntoViewIfNeeded();
    const bounds = (await last.boundingBox())!;
    expect(bounds.y).toBeGreaterThanOrEqual(nav.y - 1);
    expect(bounds.y + bounds.height).toBeLessThanOrEqual(nav.y + nav.height + 1);
    expect(bounds.y + bounds.height).toBeLessThan(footer.y);
    await expect(account.getByRole('button', { name: 'Sair', exact: true })).toBeVisible();
  };
  // Inclui áreas úteis equivalentes a monitores com barras do navegador e zoom.
  for (const [width, height] of [[1920, 900], [1536, 688], [1280, 600], [1024, 480], [1280, 360]]) {
    await page.setViewportSize({ width, height });
    await checkBounds();
    await page.screenshot({ path: `data/sidebar-height-${theme}-${width}x${height}.png`, animations: 'disabled' });
  }
  await page.setViewportSize({ width: 1536, height: 688 });
  await page.getByRole('button', { name: 'Recolher menu lateral', exact: true }).click();
  await navigation.getByRole('link', { name: 'Exercícios', exact: true }).focus();
  await expect(sidebar.getByRole('tooltip')).toHaveText('Exercícios');
  const tooltip = (await sidebar.getByRole('tooltip').boundingBox())!, side = (await sidebar.boundingBox())!;
  expect(tooltip.x).toBeGreaterThanOrEqual(side.x + side.width);
  await page.getByRole('button', { name: 'Expandir menu lateral', exact: true }).click();
  for (const width of [768, 390]) {
    await page.setViewportSize({ width, height: 500 });
    await page.getByRole('button', { name: 'Abrir menu', exact: true }).click();
    await checkBounds();
    await navigation.getByRole('link', { name: 'Presets', exact: true }).click();
    await expect(page).toHaveURL(base + '/presets');
    await expect(sidebar).toHaveCount(0);
    await page.goto(base + '/treinos-preparados');
  }
});

test("Studio preserva temas, navegação lateral e drawer responsivo", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await provisionBrowserPersonal(db, page.request, base, { headers: { "X-Requested-With": "TaPago" }, data: { name: "Personal Tema", email: "theme-toggle@example.com", role: "personal", password: "senha-ficticia-12345" } });
  await page.goto(base);
  const card = page.getByRole("button", { name: "Programas", exact: true });
  await expect(card).toHaveCSS("background-color", "rgb(36, 34, 32)");
  await page.getByRole("button", { name: "Ativar tema claro", exact: true }).click();
  await expect(card).toHaveCSS("background-color", "rgb(255, 249, 240)");
  await page.reload();
  await expect(card).toHaveCSS("background-color", "rgb(255, 249, 240)");
  await page.getByRole("link", { name: "Catálogo de treinos", exact: true }).click();
  await expect(page.getByRole("button", { name: "Ativar tema escuro", exact: true })).toBeVisible();
  for (const width of [320, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    await expect.poll(async () => {
      const theme = (await page.getByRole("button", { name: "Ativar tema escuro", exact: true }).boundingBox())!;
      const news = (await page.getByRole("button", { name: "Novidades", exact: true }).boundingBox())!;
      return theme.x + theme.width <= news.x && Math.abs(theme.y - news.y) < 2;
    }).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  }
  await page.getByRole("button", { name: "Ativar tema escuro", exact: true }).click();
  await page.emulateMedia({ colorScheme: "light" });
  await page.reload();
  await expect(page.getByRole("button", { name: "Ativar tema claro", exact: true })).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.documentElement.style.colorScheme)).toBe("dark");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: "test-results/theme-toggle-mobile-dark.png", fullPage: true });
});

test("Studio navega, recolhe menu com tooltip e preserva aluno e notificações", async ({ page }) => {
  const errors: string[] = []; page.on("pageerror", error => errors.push(error.message));
  const headers = { "X-Requested-With": "TaPago" };
  await provisionBrowserPersonal(db, page.request, base, { headers, data: { name: "Professor Studio", email: "studio-nav@example.test", password: "teste123" } });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(base + "/treinos-preparados");
  await expect(page.getByTestId("professional-sidebar")).toHaveCSS("width", "244px");
  await expect(page.getByRole("img", { name: "Logo Tá Pago", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Catálogo de treinos", exact: true })).toHaveAttribute("aria-current", "page");
  await page.getByRole("button", { name: "Recolher menu lateral", exact: true }).click();
  await expect(page.getByTestId("professional-sidebar")).toHaveCSS("width", "76px");
  await page.getByRole("link", { name: "Exercícios", exact: true }).focus();
  await expect(page.getByText("Exercícios", { exact: true })).toBeVisible();
  await page.screenshot({ path: "test-results/studio-sidebar-collapsed.png", animations: "disabled" });
  await page.reload();
  await expect(page.getByTestId("professional-sidebar")).toHaveCSS("width", "76px");
  await page.getByRole("button", { name: "Expandir menu lateral", exact: true }).click();
  for (const [label, href] of [["Início", "/"], ["Alunos", "/alunos"], ["Programas", "/programas"], ["Exercícios", "/exercicios"], ["Avaliações", "/modelos"], ["Grupos e desafios", "/grupos"], ["Catálogo de treinos", "/treinos-preparados"]]) {
    await page.getByRole("link", { name: label, exact: true }).click();
    await expect(page).toHaveURL(base + href);
    await expect(page.getByRole("link", { name: label, exact: true })).toHaveAttribute("aria-current", "page");
  }
  await page.getByRole("button", { name: "Novidades", exact: true }).click();
  await expect(page.getByText("Tudo em dia", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Fechar", exact: true }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByTestId("professional-sidebar")).toHaveCount(0);
  await page.getByRole("button", { name: "Abrir menu", exact: true }).click();
  await page.screenshot({ path: "test-results/studio-drawer-390.png", animations: "disabled" });
  await page.getByRole("link", { name: "Alunos", exact: true }).click();
  await expect(page).toHaveURL(base + "/alunos");
  await expect(page.getByTestId("professional-sidebar")).toHaveCount(0);
  await page.getByRole("button", { name: "Abrir menu", exact: true }).click();
  await page.getByRole("button", { name: "Sair", exact: true }).click();
  await expect(page.getByRole("button", { name: "Entrar", exact: true })).toBeVisible();
  const signedUp = await page.request.post(base + "/api/auth/register", { headers, data: { name: "Aluno Studio", email: "studio-student@example.test", role: "student", password: "teste123" } });
  expect(signedUp.status()).toBe(201); await page.goto(base);
  await expect(page.getByTestId("professional-sidebar")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Abrir menu", exact: true })).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("Studio mantém modelos reais, busca, CRUD e layouts claro e escuro", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  const errors: string[] = []; page.on("pageerror", error => errors.push(error.message));
  page.on("console", entry => { if (entry.type() === "error") errors.push(entry.text()); });
  const headers = { "X-Requested-With": "TaPago" };
  await provisionBrowserPersonal(db, page.request, base, { headers, data: { name: "Professor Studio", email: "studio-models@example.test", password: "teste123" } });
  const exercise = await (await page.request.post(base + "/api/exercises", { headers, data: { name: "Supino Studio", muscleGroup: "Peitoral", category: "Musculação" } })).json();
  const template = await page.request.post(base + "/api/workout-templates", { headers, data: { name: "Anterior", subtitle: "Adaptação", instructions: "Manter orientação", exercises: [{ exerciseId: exercise.id, sets: 3, repetitions: "12", load: 10 }] } });
  expect(template.status()).toBe(201);
  await page.setViewportSize({ width: 1440, height: 900 });
  let release!: () => void;
  const held = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/api/workout-templates", async route => { await held; await route.continue(); });
  await page.goto(base + "/treinos-preparados");
  await expect(page.getByRole("progressbar", { name: "Carregando treinos do catálogo", exact: true })).toBeVisible();
  release();
  await expect(page.getByText("1 modelo", { exact: true })).toBeVisible();
  await page.unroute("**/api/workout-templates");
  for (const theme of ["dark", "light"]) {
    if (theme === "light") await page.getByRole("button", { name: "Ativar tema claro", exact: true }).click();
    for (const width of [1440, 1280, 768, 390, 320]) {
      await page.setViewportSize({ width, height: 900 });
      await expect(page.getByRole("button", { name: "Novo treino", exact: true })).toBeVisible();
      await expect(page.getByRole("button", { name: "Ver modelo", exact: true })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await page.screenshot({ path: `test-results/studio-${theme}-${width}.png`, fullPage: true, animations: "disabled" });
    }
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.getByRole("button", { name: "Novo treino", exact: true })).toHaveCSS("transition-duration", "0s");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.getByLabel("Buscar pastas e treinos", { exact: true }).fill("inexistente");
  await expect(page.getByText("Nenhum resultado encontrado", { exact: true })).toBeVisible();
  await expect(page.getByText("0 modelos", { exact: true })).toBeVisible();
  await page.getByLabel("Buscar pastas e treinos", { exact: true }).fill("ANTERIOR");
  await page.getByRole("button", { name: "Ver modelo", exact: true }).click();
  await expect(page.getByRole("button", { name: "Expandir Supino Studio", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Recolher modelo", exact: true }).click();
  await page.getByRole("button", { name: "Editar treino Anterior", exact: true }).click();
  await page.getByLabel("Nome do treino *", { exact: true }).fill("Anterior atualizado");
  await page.getByRole("button", { name: "Salvar treino", exact: true }).click();
  await expect(page.getByText("Treino salvo.", { exact: true })).toBeVisible();
  await page.getByLabel("Buscar pastas e treinos", { exact: true }).fill("");
  await page.getByRole("button", { name: "Novo treino", exact: true }).click();
  await page.getByLabel("Nome do treino *", { exact: true }).fill("Novo Studio");
  await page.getByRole("button", { name: "+ Adicionar exercício", exact: true }).click();
  await page.getByRole("button", { name: "Expandir exercício Supino Studio", exact: true }).click();
  await page.getByTestId('library-exercise-' + exercise.id).getByRole("button", { name: "Adicionar ao treino", exact: true }).click();
  await page.getByRole("button", { name: "Adicionar sem preset", exact: true }).click();
  await page.getByLabel("Série/repetições 1", { exact: true }).fill("3/12");
  await page.getByRole("button", { name: "Confirmar prescrição", exact: true }).click();
  await page.getByRole("button", { name: "Fechar biblioteca", exact: true }).click();
  await page.getByRole("button", { name: "Salvar treino", exact: true }).click();
  await expect(page.getByText("2 modelos", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Ações do treino Novo Studio", exact: true }).click();
  await expect(page.getByRole("menu")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toHaveCount(0);
  await page.getByRole("button", { name: "Ações do treino Novo Studio", exact: true }).click();
  await page.getByRole("menuitem", { name: "Excluir treino Novo Studio", exact: true }).click();
  await page.getByRole("button", { name: "Confirmar", exact: true }).click();
  await expect(page.getByText("1 modelo", { exact: true })).toBeVisible();
  await expect(page.getByText("Anterior atualizado", { exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});

test('professor vê séries e cronômetro com exercício recolhido sem alterar progresso do aluno', async ({ page }) => {
  const headers = { 'X-Requested-With': 'TaPago' };
  await provisionBrowserPersonal(db, page.request, base, { headers, data: { name: 'Professor Descanso', email: 'professional-rest@example.test', password: 'teste123' } });
  const student = await (await page.request.post(base + '/api/students', { headers, data: { name: 'Aluno Descanso', startDate: '2026-11-27' } })).json();
  const exercise = await (await page.request.post(base + '/api/exercises', { headers, data: { name: 'Supino cronômetro', muscleGroup: 'Peitoral', category: 'Musculação' } })).json();
  const response = await page.request.post(base + `/api/students/${student.id}/workout-plans`, { headers, data: { title: 'Rotina descanso', objective: 'Força', difficulty: 'Iniciante', startsAt: '2026-11-27', status: 'ativo', workouts: [{ name: 'Treino descanso', exercises: [{ exerciseId: exercise.id, series: [{ sets: 3, repetitions: '10', restSeconds: 60 }] }] }] } });
  expect(response.status(), await response.text()).toBe(201);
  const plan = await response.json(), workout = plan.workouts[0];
  await page.addInitScript(() => localStorage.setItem('tapago.theme', 'dark'));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.clock.install();
  await page.goto(base + `/alunos/${student.id}/treinos?rotina=${plan.id}&treino=${workout.id}`);
  const expand = page.getByRole('button', { name: 'Expandir Supino cronômetro', exact: true });
  await expect(expand).toHaveAttribute('aria-expanded', 'false');
  await expect(page.getByText('3 séries', { exact: true })).toBeVisible();
  const start = page.getByRole('button', { name: 'Iniciar descanso de 01:00 para Supino cronômetro', exact: true });
  await start.click();
  await expect(page.getByRole('timer')).toHaveAttribute('aria-label', 'Descanso: 01:00');
  await expect(expand).toHaveAttribute('aria-expanded', 'false');
  await page.clock.fastForward(10000);
  await expect(page.getByRole('timer')).toHaveAttribute('aria-label', 'Descanso: 00:50');
  await page.screenshot({ path: 'data/professional-collapsed-rest.png' });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await expand.click();
  await page.getByRole('button', { name: 'Recolher Supino cronômetro', exact: true }).click();
  await expect(page.getByRole('timer')).toBeVisible();
  await page.reload();
  await expect(page.getByRole('timer')).toHaveAttribute('aria-label', 'Descanso: 00:50');
  await page.clock.fastForward(51000);
  await expect(page.getByRole('timer')).toHaveCount(0);
  await expect(start).toBeEnabled();
  await start.click();
  await page.getByRole('button', { name: 'Cancelar descanso de Supino cronômetro', exact: true }).click();
  await expect(page.getByRole('timer')).toHaveCount(0);
  const saved = await db.workoutExercise.findUniqueOrThrow({ where: { id: workout.exercises[0].id } });
  expect(saved.studentProgress).toBeNull();
  expect(await db.workoutCompletion.count({ where: { workoutId: workout.id } })).toBe(0);
});

test("retorno às rotinas fica ao lado de Treinos no perfil profissional", async ({ page }) => {
  const headers = { "X-Requested-With": "TaPago" };
  await provisionBrowserPersonal(db, page.request, base, { headers, data: { name: "Professor Navegação", email: "routine-navigation@example.test", password: "teste123" } });
  const student = await (await page.request.post(base + '/api/students', { headers, data: { name: 'Aluno Navegação', startDate: '2026-11-27' } })).json();
  const response = await page.request.post(base + `/api/students/${student.id}/workout-plans`, { headers, data: { title: 'Rotina navegação', objective: 'Adaptação', difficulty: 'Iniciante', startsAt: '2026-11-27', status: 'rascunho', workouts: [{ name: 'Treino A', exercises: [] }] } });
  expect(response.status(), await response.text()).toBe(201);
  const plan = await response.json();
  expect(plan.id).toBeTruthy();
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(base + `/alunos/${student.id}/treinos?rotina=${plan.id}`);
  const back = page.getByRole('button', { name: '‹ Todas as rotinas', exact: true });
  const workouts = page.getByRole('button', { name: 'Treinos', exact: true });
  await expect(back).toBeVisible();
  expect(await back.evaluate(el => el.parentElement === [...document.querySelectorAll('[role="button"]')].find(button => button.textContent === 'Treinos')?.parentElement)).toBe(true);
  const backBox = await back.boundingBox();
  const workoutsBox = await workouts.boundingBox();
  expect(backBox!.y).toBe(workoutsBox!.y);
  expect(backBox!.x).toBeGreaterThan(workoutsBox!.x);
  await page.screenshot({ path: 'data/routine-navigation-desktop.png' });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(back).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await expect.poll(async () => (await back.boundingBox())!.y - (await workouts.boundingBox())!.y).toBe(0);
  await page.screenshot({ path: 'data/routine-navigation-mobile.png' });
  await back.click();
  await expect(page).toHaveURL(base + `/alunos/${student.id}/treinos`);
  await expect(back).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Abrir rotina Rotina navegação', exact: true })).toBeVisible();
});

test("salva treino vazio e disponibiliza catálogo automaticamente sem campo de equipamento", async ({ page }) => {
  const headers={"X-Requested-With":"TaPago"};
  await provisionBrowserPersonal(db,page.request,base,{headers,data:{name:"Professor Catálogo",email:"catalog-ui@example.test",password:"teste123"}});
  await page.setViewportSize({width:390,height:844});
  await page.goto(base+'/treinos-preparados');
  await page.getByRole('button',{name:'Novo treino',exact:true}).click();
  await page.getByLabel('Nome do treino *',{exact:true}).fill('Treino vazio para completar');
  await page.getByRole('button',{name:'Salvar treino',exact:true}).click();
  await expect(page.getByText('Treino salvo.',{exact:true})).toBeVisible();
  await page.reload();
  await expect(page.getByText('Treino vazio para completar',{exact:true})).toBeVisible();
  await page.goto(base+'/exercicios');
  await page.getByRole('button',{name:'Criar exercício',exact:true}).click();
  await expect(page.getByLabel('Equipamento',{exact:true})).toHaveCount(0);
  await page.getByRole('button',{name:'Cancelar',exact:true}).click();
  await expect(page.getByRole('button',{name:'Adicionar lista de 240 exercícios',exact:true})).toHaveCount(0);
  await page.getByLabel('Buscar exercícios...',{exact:true}).fill('Bayesian');
  await expect(page.getByRole('button',{name:'Expandir exercício Rosca Bayesian',exact:true})).toBeVisible();
  await page.reload();
  await page.getByLabel('Buscar exercícios...',{exact:true}).fill('Bayesian');
  await expect(page.getByRole('button',{name:'Expandir exercício Rosca Bayesian',exact:true})).toHaveCount(1);
  await page.getByRole('button', { name: 'Grupos musculares', exact: true }).click();
  await page.getByRole('button', { name: 'Bíceps', exact: true }).click();
  await page.getByRole('button', { name: 'Categorias', exact: true }).click();
  await page.getByRole('button', { name: 'Musculação', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Remover filtro Bíceps', exact: true })).toBeVisible();
  await page.screenshot({ path: 'data/exercise-filter-chips.png' });
  await page.getByRole('button', { name: 'Remover filtro Bíceps', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Remover filtro Musculação', exact: true })).toBeVisible();
  await expect(page.getByLabel('Buscar exercícios...', { exact: true })).toHaveValue('Bayesian');
  await page.getByRole('button', { name: 'Remover filtro Musculação', exact: true }).click();
  await page.getByRole('button', { name: 'Remover filtro Busca: Bayesian', exact: true }).click();
  await expect(page.getByLabel('Buscar exercícios...', { exact: true })).toHaveValue('');
  await expect(page.getByRole('button', { name: /^Remover filtro / })).toHaveCount(0);
});

test("catálogo cria pastas, clona, duplica, move e gerencia presets pela lateral", async ({ page }) => {
  const headers={"X-Requested-With":"TaPago"};
  await provisionBrowserPersonal(db,page.request,base,{headers,data:{name:'Professor Pastas',email:'folders-browser@example.test',password:'teste123'}});
  await page.setViewportSize({width:1280,height:900});
  await page.goto(base+'/treinos-preparados');
  await expect(page.getByRole('link',{name:'Catálogo de treinos',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Nova pasta',exact:true}).click();
  await page.getByLabel('Nome da pasta',{exact:true}).fill('Adaptação');
  await page.getByRole('button',{name:'Salvar pasta',exact:true}).click();
  await expect(page.getByRole('button',{name:'Abrir pasta Adaptação',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Abrir pasta Adaptação',exact:true}).click();
  await page.getByRole('button',{name:'Novo treino',exact:true}).click();
  await page.getByLabel('Nome do treino *',{exact:true}).fill('Treino da pasta');
  await page.getByRole('button',{name:'Salvar treino',exact:true}).click();
  await expect(page.getByText('Treino da pasta',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Ações do treino Treino da pasta',exact:true}).click();
  for(const action of ['Clonar','Duplicar','Mover para pasta','Excluir'])await expect(page.getByRole('menuitem',{name:action+' treino Treino da pasta',exact:true})).toBeVisible();
  await page.getByRole('menuitem',{name:'Duplicar treino Treino da pasta',exact:true}).click();
  await expect(page.getByText('Treino da pasta (cópia)',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Ações do treino Treino da pasta (cópia)',exact:true}).click();
  await page.getByRole('menuitem',{name:'Mover para pasta treino Treino da pasta (cópia)',exact:true}).click();
  await page.getByRole('button',{name:'Mover para Sem pasta',exact:true}).click();
  await page.getByRole('button',{name:'Confirmar movimentação',exact:true}).click();
  await expect(page.getByText('Treino da pasta (cópia)',{exact:true})).toHaveCount(0);
  if (new URL(page.url()).searchParams.has('folder')) await page.getByRole('button',{name:'Voltar ao catálogo',exact:true}).click();
  await expect(page.getByText('Treino da pasta (cópia)',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Ações do treino Treino da pasta (cópia)',exact:true}).click();
  await page.getByRole('menuitem',{name:'Clonar treino Treino da pasta (cópia)',exact:true}).click();
  await page.getByLabel('Nome do treino *',{exact:true}).fill('Treino clonado');
  await page.getByRole('button',{name:'Salvar treino',exact:true}).click();
  await expect(page.getByText('Treino clonado',{exact:true})).toBeVisible();
  await page.reload();
  await expect(page.getByText('Treino clonado',{exact:true})).toBeVisible();
  await page.getByRole('link',{name:'Presets',exact:true}).click();
  await page.getByRole('button',{name:'Criar preset',exact:true}).click();
  await page.getByLabel('Nome do preset',{exact:true}).fill('Meu preset');
  await page.getByLabel('Série/repetições 1',{exact:true}).fill('3/12');
  await page.getByRole('button',{name:'Salvar preset',exact:true}).click();
  await expect(page.getByText('Preset salvo.',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Editar preset Meu preset',exact:true}).click();
  await page.getByLabel('Nome do preset',{exact:true}).fill('Meu preset atualizado');
  await page.getByRole('button',{name:'Salvar preset',exact:true}).click();
  await page.getByRole('button',{name:'Excluir preset Meu preset atualizado',exact:true}).click();
  await page.getByRole('button',{name:'Confirmar',exact:true}).click();
  await expect(page.getByText('Preset excluído.',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:/^Personalizar preset /}).first().click();
  await page.getByLabel('Nome do preset',{exact:true}).fill('Meu preset personalizado');
  await page.getByRole('button',{name:'Salvar preset',exact:true}).click();
  await expect(page.getByText('Meu preset personalizado',{exact:true})).toBeVisible();
  await page.screenshot({path:'test-results/catalog-presets.png',fullPage:true});
  await page.goto(base+'/treinos-preparados');
  await page.setViewportSize({width:390,height:844});
  await page.getByRole('button',{name:'Ações do treino Treino clonado',exact:true}).click();
  for(const action of ['Clonar','Duplicar','Mover para pasta','Excluir'])await expect(page.getByRole('menuitem',{name:action+' treino Treino clonado',exact:true})).toBeVisible();
  await page.screenshot({path:'test-results/catalog-menu-mobile.png',fullPage:true});
});

test('login lembra acessos e alterna senha sem guardar senha no navegador do app',async({page})=>{
  const headers={'X-Requested-With':'TaPago'},email='remember-login@example.test',password='SenhaSomenteTeste987!';
  await provisionBrowserPersonal(db,page.request,base,{headers,data:{name:'Professor Acesso',email,password}});
  await page.request.post(base+'/api/auth/logout',{headers,data:{}});
  await page.addInitScript(()=>{
    const memory=window as any;
    memory.savedCredentials=[];
    memory.selectedCredential=null;
    Object.defineProperty(window,'PasswordCredential',{configurable:true,value:class {id:string;password:string;type='password';constructor(data:{id:string;password:string}){this.id=data.id;this.password=data.password;}}});
    Object.defineProperty(navigator,'credentials',{configurable:true,value:{store:async(value:any)=>{memory.savedCredentials.push(value);return value;},get:async()=>memory.selectedCredential}});
  });
  await page.setViewportSize({width:390,height:844});
  await page.goto(base+'/entrar');
  await expect(page.getByLabel('E-mail',{exact:true})).toHaveAttribute('autocomplete','username');
  await expect(page.getByLabel('Senha',{exact:true})).toHaveAttribute('autocomplete','current-password');
  await page.getByLabel('E-mail',{exact:true}).fill(email);
  await page.getByLabel('Senha',{exact:true}).fill(password);
  await expect(page.getByLabel('Senha',{exact:true})).toHaveAttribute('type','password');
  await page.getByRole('button',{name:'Mostrar senha',exact:true}).click();
  await expect(page.getByLabel('Senha',{exact:true})).toHaveJSProperty('type','text');
  await expect(page.getByLabel('Senha',{exact:true})).toHaveValue(password);
  await page.getByRole('button',{name:'Ocultar senha',exact:true}).click();
  await page.getByRole('checkbox',{name:'Lembrar e-mail e senha',exact:true}).click();
  await page.getByRole('button',{name:'Entrar',exact:true}).click();
  await expect(page).not.toHaveURL(/\/entrar$/);
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('tapago.login.emails.v1')??'[]'))).toEqual([email]);
  expect(await page.evaluate(()=>JSON.stringify(localStorage))).not.toContain(password);
  expect(await page.evaluate(()=>(window as any).savedCredentials.length)).toBe(1);
  await page.request.post(base+'/api/auth/logout',{headers,data:{}});
  await page.goto(base+'/entrar');
  await page.evaluate(({email,password})=>{(window as any).selectedCredential={id:email,password,type:'password'};},{email,password});
  await page.getByRole('button',{name:'Usar acesso '+email,exact:true}).click();
  await expect(page.getByLabel('Senha',{exact:true})).toHaveValue(password);
  await expect(page.getByLabel('Senha',{exact:true})).toHaveAttribute('type','password');
  await page.screenshot({path:'test-results/login-remember-eye-mobile.png',fullPage:true});
  await page.getByRole('button',{name:'Esquecer e-mail '+email,exact:true}).click();
  await expect(page.getByRole('button',{name:'Usar acesso '+email,exact:true})).toHaveCount(0);
  await expect(page.getByLabel('Senha',{exact:true})).toHaveValue('');
  await page.reload();
  await expect(page.getByRole('button',{name:'Usar acesso '+email,exact:true})).toHaveCount(0);
});

test('login só lembra após sucesso e continua sem gerenciador de senhas',async({page})=>{
  const headers={'X-Requested-With':'TaPago'},email='remember-fallback@example.test',password='SenhaSomenteTeste123!';
  await provisionBrowserPersonal(db,page.request,base,{headers,data:{name:'Professor Sem API',email,password}});
  await page.request.post(base+'/api/auth/logout',{headers,data:{}});
  await page.addInitScript(()=>{
    Object.defineProperty(window,'PasswordCredential',{configurable:true,value:undefined});
    Object.defineProperty(navigator,'credentials',{configurable:true,value:undefined});
  });
  await page.goto(base+'/entrar');
  await page.getByLabel('E-mail',{exact:true}).fill(email);
  await page.getByLabel('Senha',{exact:true}).fill('SenhaIncorreta');
  await page.getByRole('checkbox',{name:'Lembrar e-mail e senha',exact:true}).click();
  await page.getByRole('button',{name:'Entrar',exact:true}).click();
  await expect(page.getByRole('alert')).toBeVisible();
  expect(await page.evaluate(()=>localStorage.getItem('tapago.login.emails.v1'))).toBeNull();
  await page.getByLabel('Senha',{exact:true}).fill(password);
  await page.getByLabel('Senha',{exact:true}).press('Enter');
  await expect(page).not.toHaveURL(/\/entrar$/);
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('tapago.login.emails.v1')??'[]'))).toEqual([email]);
  await page.request.post(base+'/api/auth/logout',{headers,data:{}});
  await page.goto(base+'/entrar');
  await page.getByRole('button',{name:'Usar acesso '+email,exact:true}).click();
  await page.getByRole('checkbox',{name:'Lembrar e-mail e senha',exact:true}).click();
  await page.getByLabel('Senha',{exact:true}).fill(password);
  await page.getByRole('button',{name:'Entrar',exact:true}).click();
  await expect(page).not.toHaveURL(/\/entrar$/);
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('tapago.login.emails.v1')??'[]'))).toEqual([]);
});
