import { beforeAll, afterAll, it, expect } from "vitest";
import request from "supertest";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { createDb } from "../../server/db";
import { createTestApp as createApp, provisionPersonal } from "./fixtures";
import { copyPreparedWorkout, type WorkoutTemplate } from "../../shared/workouts";

const folder = mkdtempSync(path.join(tmpdir(), "tapago-templates-"));
const url = `file:${folder}/test.db`;
const db = createDb(url);
const app = createApp(db);
const personal = request.agent(app), other = request.agent(app), student = request.agent(app);
const header = { "X-Requested-With": "TaPago" };
let exerciseId: string, foreignId: string, archivedId: string;
const series = [{ sets: 3, repetitions: "8-12", load: 20, restSeconds: 60 }];
const payload = () => ({ name: "Treino preparado A", subtitle: "Força", instructions: "Controle o movimento", exercises: [{ exerciseId, series, notes: "Sem pressa" }] });
beforeAll(async () => {
  writeFileSync(path.join(folder, "test.db"), "");
  execFileSync(process.execPath, [path.resolve("node_modules/prisma/build/index.js"), "migrate", "deploy"], {
    env: { ...process.env, PERSONAL_DATABASE_URL: url }, stdio: "pipe",
  });
  for (const [agent, email, role] of [[personal, "templates-owner@example.com", "personal"], [other, "templates-other@example.com", "personal"], [student, "templates-student@example.com", "student"]] as const) {
    if (role === "personal") await provisionPersonal(db, { name: "Teste", email, password: "senha-ficticia-12345" });
    expect((await agent.post(role === "personal" ? "/api/auth/login" : "/api/auth/register").set(header).send({ name: "Teste", email, role, password: "senha-ficticia-12345" })).status).toBe(role === "personal" ? 200 : 201);
  }
  const exercise = { name: "Supino", muscleGroup: "Peitoral", category: "Musculação" };
  exerciseId = (await personal.post("/api/exercises").set(header).send(exercise)).body.id;
  foreignId = (await other.post("/api/exercises").set(header).send(exercise)).body.id;
  archivedId = (await personal.post("/api/exercises").set(header).send({ ...exercise, status: "arquivado" })).body.id;
}, 60000);
afterAll(async () => { await db.$disconnect(); rmSync(folder, { recursive: true, force: true }); });

it("cria treino sem aluno e persiste exercícios, ordem e séries", async () => {
  expect(await db.student.count()).toBe(0);
  const created = await personal.post("/api/workout-templates").set(header).send({ ...payload(), exercises: [...payload().exercises, { exerciseId, durationSeconds: 30 }] });
  expect(created.status).toBe(201);
  const read = (await personal.get("/api/workout-templates")).body.find((item: WorkoutTemplate) => item.id === created.body.id);
  expect(read.exercises[0].series).toEqual(series);
  expect(read.exercises[1].durationSeconds).toBe(30);
  expect(read.exercises[0].exercise.name).toBe("Supino");
  expect(await db.student.count()).toBe(0);
  expect(await db.workoutPlan.count()).toBe(0);
  expect((await student.get("/api/me/workout-plans")).body).toEqual([]);
});
it("isola modelos por proprietário e nega acesso a alunos e anônimos", async () => {
  const created = (await personal.post("/api/workout-templates").set(header).send(payload())).body;
  expect((await other.get("/api/workout-templates")).body).toEqual([]);
  expect((await request(app).get("/api/workout-templates")).status).toBe(401);
  expect((await student.get("/api/workout-templates")).status).toBe(403);
  expect((await student.post("/api/workout-templates").set(header).send(payload())).status).toBe(403);
  expect((await student.put(`/api/workout-templates/${created.id}`).set(header).send(created)).status).toBe(403);
  expect((await student.delete(`/api/workout-templates/${created.id}`).set(header)).status).toBe(403);
  expect((await other.put(`/api/workout-templates/${created.id}`).set(header).send(created)).status).toBe(404);
  expect((await other.delete(`/api/workout-templates/${created.id}`).set(header)).status).toBe(404);
});
it("rejeita exercícios alheios, arquivados, ausentes e prescrições inválidas", async () => {
  for (const data of [
    { ...payload(), name: " " },
    ...[foreignId, archivedId, "inexistente"].map(exerciseId => ({ ...payload(), exercises: [{ exerciseId }] })),
    { ...payload(), exercises: [{ exerciseId, load: -1 }] },
  ]) expect((await personal.post("/api/workout-templates").set(header).send(data)).status).toBe(400);
});
it("edita com revisão e impede sobrescrever uma versão mais nova", async () => {
  const template = (await personal.post("/api/workout-templates").set(header).send(payload())).body;
  const update = await personal.put(`/api/workout-templates/${template.id}`).set(header).send({ ...template, name: "Atualizado" });
  expect(update.status).toBe(200);
  expect(update.body.revision).toBe(2);
  expect((await personal.put(`/api/workout-templates/${template.id}`).set(header).send(template)).status).toBe(409);
  expect((await personal.put(`/api/workout-templates/${template.id}`).set(header).send({ ...update.body, exercises: [{ exerciseId: foreignId }] })).status).toBe(400);
});
it("copia para alunos com IDs novos e preserva cópias após edição ou exclusão do modelo", async () => {
  const created = (await personal.post("/api/workout-templates").set(header).send(payload())).body;
  const template: WorkoutTemplate = (await personal.get("/api/workout-templates")).body.find((item: WorkoutTemplate) => item.id === created.id);
  const first = copyPreparedWorkout(template), second = copyPreparedWorkout(template);
  first.exercises[0].series[0].load = 42;
  expect(template.exercises[0].series[0].load).toBe(20);
  expect(second.exercises[0].series[0].load).toBe(20);
  expect(first.id).toBeUndefined();
  const plans = [];
  for (const workout of [first, second]) {
    const target = (await personal.post("/api/students").set(header).send({ name: "Aluno de teste", mainGoal: "Força", startDate: "2026-10-23" })).body;
    const result = await personal.post(`/api/students/${target.id}/workout-plans`).set(header).send({
      title: "Rotina individual", objective: "Força", difficulty: "Iniciante", startsAt: "2026-10-23", workouts: [workout],
    });
    expect(result.status).toBe(201);
    plans.push(result.body);
  }
  expect(plans[0].workouts[0].id).not.toBe(plans[1].workouts[0].id);
  expect(plans[0].workouts[0].exercises[0].id).not.toBe(plans[1].workouts[0].exercises[0].id);
  expect((await personal.put(`/api/workout-templates/${created.id}`).set(header).send({ ...created, name: "Modelo alterado", exercises: [{ exerciseId, load: 100 }] })).status).toBe(200);
  expect((await personal.delete(`/api/workout-templates/${created.id}`).set(header)).status).toBe(200);
  const read = (await personal.get(`/api/students/${plans[0].studentId}/workout-plans`)).body[0];
  expect(read.workouts[0].name).toBe(template.name);
  expect(read.workouts[0].exercises[0].series[0].load).toBe(42);
  expect(read.status).toBe("rascunho");
  const published = await personal.put(`/api/workout-plans/${read.id}`).set(header).send({ ...read, status: "ativo" });
  expect(published.status).toBe(200);
  expect(published.body.publishedAt).not.toBeNull();
});
it("revalida disponibilidade ao salvar cópia de modelo desatualizado", async () => {
  const exercise = (await personal.post("/api/exercises").set(header).send({ name: "Remada", muscleGroup: "Dorsal", category: "Musculação" })).body;
  const created = (await personal.post("/api/workout-templates").set(header).send({ ...payload(), exercises: [{ exerciseId: exercise.id }] })).body;
  await personal.put(`/api/exercises/${exercise.id}`).set(header).send({ ...exercise, status: "arquivado" });
  const template: WorkoutTemplate = (await personal.get("/api/workout-templates")).body.find((item: WorkoutTemplate) => item.id === created.id);
  expect(template.exercises[0].exercise?.status).toBe("arquivado");
  const target = (await personal.post("/api/students").set(header).send({ name: "Aluno", mainGoal: "Força", startDate: "2026-10-23" })).body;
  expect((await personal.post(`/api/students/${target.id}/workout-plans`).set(header).send({ title: "Teste", objective: "Força", difficulty: "Iniciante", startsAt: "2026-10-23", workouts: [copyPreparedWorkout(template)] })).status).toBe(400);
});

it("reordena modelos com revisão, preserva prescrições e recusa IDs e proprietários inválidos", async () => {
  const data = { ...payload(), exercises: [1, 2, 3].map(load => ({ exerciseId, load, series, notes: "nota " + load })) };
  const created = (await personal.post("/api/workout-templates").set(header).send(data)).body;
  const ids = created.exercises.map((item: { clientId: string }) => item.clientId);
  const endpoint = "/api/workout-templates/" + created.id + "/order";
  expect((await other.put(endpoint).set(header).send({ revision: 1, ids })).status).toBe(404);
  expect((await student.put(endpoint).set(header).send({ revision: 1, ids })).status).toBe(403);
  for (const invalid of [[ids[0], ids[0], ids[2]], ["foreign", ids[1], ids[2]], ids.slice(1)])
    expect((await personal.put(endpoint).set(header).send({ revision: 1, ids: invalid })).status).toBe(409);
  const order = [ids[2], ids[0], ids[1]];
  expect((await personal.put(endpoint).set(header).send({ revision: 1, ids: order })).body.revision).toBe(2);
  expect((await personal.put(endpoint).set(header).send({ revision: 1, ids })).status).toBe(409);
  let read = (await personal.get("/api/workout-templates")).body.find((item: WorkoutTemplate) => item.id === created.id);
  expect(read.exercises.map((item: { load: number }) => item.load)).toEqual([3, 1, 2]);
  expect(read.exercises[0].series).toEqual(series);
  expect(read.exercises[0].notes).toBe("nota 3");
  expect((await personal.put(endpoint).set(header).send({ revision: 2, ids })).status).toBe(200);
  read = (await personal.get("/api/workout-templates")).body.find((item: WorkoutTemplate) => item.id === created.id);
  expect(read.exercises.map((item: { load: number }) => item.load)).toEqual([1, 2, 3]);
});
it("persiste alternativas privadas e presets completos sem duplicar o mesmo cadastro", async () => {
  const alt = (await personal.post("/api/exercises").set(header).send({ name: "Halteres", muscleGroup: "Peitoral", category: "Musculação" })).body;
  const result = await personal.post("/api/workout-templates").set(header).send({ ...payload(), exercises: [{ exerciseId, alternativeExerciseId: alt.id, notes: "Alternar se necessário" }] });
  expect(result.status).toBe(201);
  const read = (await personal.get("/api/workout-templates")).body.find((item: WorkoutTemplate) => item.id === result.body.id);
  expect(read.exercises).toHaveLength(1);
  expect(read.exercises[0].alternativeExercise.name).toBe("Halteres");
  for (const alternativeExerciseId of [foreignId, archivedId, exerciseId])
    expect((await personal.post("/api/workout-templates").set(header).send({ ...payload(), exercises: [{ exerciseId, alternativeExerciseId }] })).status).toBe(400);
  const preset = { name: "Completo", series, configuration: { sets: 3, repetitions: "12", load: 20, durationSeconds: 30, restSeconds: 60, rir: 2, rpe: 8, cadence: "3010", notes: "Controle" } };
  const first = await personal.post("/api/prescription-presets").set(header).send(preset);
  expect(first.status).toBe(201);
  expect((await personal.post("/api/prescription-presets").set(header).send(preset)).body.id).toBe(first.body.id);
  expect((await personal.get("/api/prescription-presets")).body[0].configuration).toEqual(preset.configuration);
  expect((await other.get("/api/prescription-presets")).body).toEqual([]);
});

it("persiste blocos combinados, impede fragmentar pela ordenação e preserva cópias independentes", async () => {
  const created = (await personal.post("/api/workout-templates").set(header).send({ ...payload(), exercises: [1, 2, 3].map(load => ({ exerciseId, load, groupId: load < 3 ? "dupla" : null, series, notes: "nota " + load })) })).body;
  expect(created.exercises).toHaveLength(3);
  const ids = created.exercises.map((item: { clientId: string }) => item.clientId);
  const endpoint = "/api/workout-templates/" + created.id + "/order";
  expect((await personal.put(endpoint).set(header).send({ revision: 1, ids: [ids[0], ids[2], ids[1]] })).status).toBe(400);
  expect((await personal.put(endpoint).set(header).send({ revision: 1, ids: [ids[2], ids[0], ids[1]] })).status).toBe(200);
  const read = (await personal.get("/api/workout-templates")).body.find((item: WorkoutTemplate) => item.id === created.id);
  expect(read.exercises.map((item: { load: number }) => item.load)).toEqual([3, 1, 2]);
  expect(read.exercises.slice(1).every((item: { groupId: string }) => item.groupId === "dupla")).toBe(true);
  const copy = copyPreparedWorkout(read);
  expect(copy.exercises[1].series).toEqual(series);
  expect(copy.exercises[1].groupId).toBe("dupla");
  const invalid = { ...read, exercises: [read.exercises[1]] };
  expect((await personal.put("/api/workout-templates/" + read.id).set(header).send(invalid)).status).toBe(400);
});

it("salva modelo vazio, lista, reabre, adiciona e remove exercícios", async () => {
  const created = await personal.post('/api/workout-templates').set(header).send({name:'Modelo para completar depois',exercises:[]});
  expect(created.status).toBe(201);
  expect((await personal.get('/api/workout-templates')).body.find((t: WorkoutTemplate)=>t.id===created.body.id).exercises).toEqual([]);
  const filled=await personal.put('/api/workout-templates/'+created.body.id).set(header).send({...payload(),revision:created.body.revision});
  expect(filled.status).toBe(200);
  const emptied=await personal.put('/api/workout-templates/'+created.body.id).set(header).send({...payload(),exercises:[],revision:filled.body.revision});
  expect(emptied.status).toBe(200);
  expect(emptied.body.exercises).toEqual([]);
});

it("importa 240 exercícios por professor sem duplicar nem sobrescrever dados próprios", async () => {
  const custom=await personal.post('/api/exercises').set(header).send({name:'Supino reto com barra',muscleGroup:'Peitoral',category:'Musculação',description:'Minha orientação',videoUrl:'https://example.com/video.mp4'});
  expect(custom.status).toBe(201);
  const otherBefore=(await other.get('/api/exercises')).body;
  expect((await request(app).post('/api/exercises/catalog').set(header).send({})).status).toBe(401);
  expect((await student.post('/api/exercises/catalog').set(header).send({})).status).toBe(403);
  const imported=await personal.get('/api/exercises');
  expect(imported.status).toBe(200);
  expect(imported.body.filter((e:any)=>e.name==='Rosca Bayesian')).toHaveLength(1);
  expect((await student.get('/api/exercises')).status).toBe(403);
  expect((await request(app).get('/api/exercises')).status).toBe(401);
  expect((await personal.post('/api/exercises/catalog').set(header).send({})).body.added).toBe(0);
  const all=(await personal.get('/api/exercises')).body;
  expect(all.find((e:{id:string})=>e.id===custom.body.id).description).toBe('Minha orientação');
  expect(all.find((e:{name:string})=>e.name==='Rosca Bayesian').muscleGroup).toBe('Bíceps');
  expect((await other.get('/api/exercises')).body).toEqual(otherBefore);
  const bayesian=all.find((e:any)=>e.name==='Rosca Bayesian');
  await personal.put('/api/exercises/'+bayesian.id).set(header).send({...bayesian,status:'arquivado',description:'Ajuste preservado'});
  const again=(await personal.get('/api/exercises')).body.filter((e:any)=>e.name==='Rosca Bayesian');
  expect(again).toHaveLength(1);expect(again[0].status).toBe('arquivado');expect(again[0].description).toBe('Ajuste preservado');
});

it("organiza pastas, move com revisão, duplica e isola o catálogo por professor", async () => {
  const endpoint='/api/workout-templates';
  const folder=await personal.post(endpoint+'/folders').set(header).send({name:'Adaptação'});
  expect(folder.status).toBe(201);
  expect((await personal.post(endpoint+'/folders').set(header).send({name:'Adaptação'})).status).toBe(409);
  expect((await student.get(endpoint+'/folders')).status).toBe(403);
  expect((await request(app).get(endpoint+'/folders')).status).toBe(401);
  expect((await other.get(endpoint+'/folders')).body).toEqual([]);
  const source=await personal.post(endpoint).set(header).send({...payload(),folderId:folder.body.id});
  expect(source.status).toBe(201);
  expect((await other.post(endpoint).set(header).send({name:'Invasão',exercises:[],folderId:folder.body.id})).status).toBe(404);
  const duplicate=await personal.post(endpoint+'/'+source.body.id+'/duplicate').set(header).send({});
  expect(duplicate.status).toBe(201);
  expect(duplicate.body.id).not.toBe(source.body.id);
  expect(duplicate.body.folderId).toBe(folder.body.id);
  expect(duplicate.body.exercises[0].clientId).not.toBe(source.body.exercises[0].clientId);
  expect((await other.post(endpoint+'/'+source.body.id+'/duplicate').set(header).send({})).status).toBe(404);
  expect((await student.post(endpoint+'/'+source.body.id+'/duplicate').set(header).send({})).status).toBe(403);
  const plansBefore = await db.workoutPlan.findMany({ orderBy: { id: 'asc' } });
  expect((await other.delete(endpoint+'/folders/'+folder.body.id).set(header)).status).toBe(404);
  expect((await other.put(endpoint+'/'+source.body.id+'/folder').set(header).send({folderId:null,revision:1})).status).toBe(404);
  const foreignFolder = (await other.post(endpoint+'/folders').set(header).send({name:'Privada'})).body;
  expect((await personal.put(endpoint+'/'+source.body.id+'/folder').set(header).send({folderId:foreignFolder.id,revision:1})).status).toBe(404);
  const move=await personal.put(endpoint+'/'+duplicate.body.id+'/folder').set(header).send({folderId:null,revision:1});
  expect(move.status).toBe(200);expect(move.body.revision).toBe(2);
  expect(move.body.exercises).toEqual(duplicate.body.exercises);
  expect(move.body.instructions).toBe(duplicate.body.instructions);
  expect((await personal.put(endpoint+'/'+duplicate.body.id+'/folder').set(header).send({folderId:folder.body.id,revision:1})).status).toBe(409);
  expect((await other.put(endpoint+'/folders/'+folder.body.id).set(header).send({name:'Alheia'})).status).toBe(404);
  expect((await personal.put(endpoint+'/folders/'+folder.body.id).set(header).send({name:'Avançados'})).status).toBe(200);
  expect((await personal.delete(endpoint+'/folders/'+folder.body.id).set(header)).status).toBe(200);
  const list=(await personal.get(endpoint)).body;
  expect(list.find((t:WorkoutTemplate)=>t.id===source.body.id).folderId).toBeNull();
  expect(list.find((t:WorkoutTemplate)=>t.id===duplicate.body.id).folderId).toBeNull();
  expect(list.find((t:WorkoutTemplate)=>t.id===source.body.id).exercises.map(({exercise, alternativeExercise, ...item}:WorkoutTemplate['exercises'][number])=>item)).toEqual(source.body.exercises);
  expect(await db.workoutPlan.findMany({ orderBy: { id: 'asc' } })).toEqual(plansBefore);
});

it("gerencia presets privados sem alterar cópias e nega acessos de terceiros", async () => {
  const endpoint='/api/prescription-presets';
  const created=await personal.post(endpoint).set(header).send({name:'Preset CRUD',series});
  expect(created.status).toBe(201);
  const url=endpoint+'/'+created.body.id;
  expect((await other.put(url).set(header).send({name:'Alheio',series})).status).toBe(404);
  expect((await student.put(url).set(header).send({name:'Alheio',series})).status).toBe(403);
  expect((await personal.put(url).set(header).send({name:'Preset atualizado',series:[{...series[0],sets:4}]})).status).toBe(200);
  expect((await personal.get(endpoint)).body.find((p:{id:string})=>p.id===created.body.id).series[0].sets).toBe(4);
  expect((await other.delete(url).set(header)).status).toBe(404);
  expect((await student.delete(url).set(header)).status).toBe(403);
  expect((await personal.delete(url).set(header)).status).toBe(200);
  expect((await personal.get(endpoint)).body.find((p:{id:string})=>p.id===created.body.id)).toBeUndefined();
});

it('organiza lotes atomicamente, persiste a ordem e preserva conteúdos e planos', async () => {
  const endpoint = '/api/workout-templates';
  const a = (await personal.post(endpoint + '/folders').set(header).send({ name: 'Lote A' })).body;
  const b = (await personal.post(endpoint + '/folders').set(header).send({ name: 'Lote B' })).body;
  const rows: WorkoutTemplate[] = [];
  for (const name of ['Lote um', 'Lote dois', 'Lote três']) rows.push((await personal.post(endpoint).set(header).send({ ...payload(), name, folderId: a.id })).body);
  const snapshot = await db.workoutPlan.findMany({ orderBy: { id: 'asc' } });
  const refs = (items: typeof rows) => items.map(({ id, revision }) => ({ id, revision }));
  const organize = (agent: typeof personal, body: object) => agent.put(endpoint + '/organize').set(header).send(body);
  expect((await organize(other, { action: 'move', folderId: b.id, items: refs(rows) })).status).toBe(404);
  expect((await organize(student, { action: 'move', folderId: b.id, items: refs(rows) })).status).toBe(403);
  const foreign = (await other.post(endpoint + '/folders').set(header).send({ name: 'Lote privado' })).body;
  expect((await organize(personal, { action: 'move', folderId: foreign.id, items: refs(rows) })).status).toBe(404);
  expect((await organize(personal, { action: 'move', folderId: b.id, items: [...refs(rows), refs(rows)[0]] })).status).toBe(400);
  expect((await organize(personal, { action: 'move', folderId: b.id, items: [refs(rows)[0], { ...refs(rows)[1], revision: 999 }] })).status).toBe(409);
  expect((await db.workoutTemplate.findUniqueOrThrow({ where: { id: rows[0].id } })).folderId).toBe(a.id);
  expect((await organize(personal, { action: 'reorder', folderId: a.id, items: refs(rows.slice(0, 1)) })).status).toBe(409);
  expect((await organize(personal, { action: 'reorder', folderId: a.id, items: refs([...rows].reverse()) })).status).toBe(200);
  let list = (await personal.get(endpoint)).body.filter((item: WorkoutTemplate) => item.folderId === a.id);
  expect(list.map((item: WorkoutTemplate) => item.id)).toEqual([...rows].reverse().map(item => item.id));
  const moving = list.slice(0, 2);
  expect((await organize(personal, { action: 'move', folderId: b.id, items: refs(moving) })).status).toBe(200);
  list = (await personal.get(endpoint)).body;
  for (const row of moving) {
    const read = list.find((item: WorkoutTemplate) => item.id === row.id);
    expect(read.folderId).toBe(b.id); expect(read.exercises).toEqual(row.exercises); expect(read.instructions).toBe(row.instructions);
  }
  const moved = list.filter((item: WorkoutTemplate) => item.folderId === b.id);
  expect((await organize(personal, { action: 'move', folderId: null, items: refs(moved) })).status).toBe(200);
  const root = (await personal.get(endpoint)).body.filter((item: WorkoutTemplate) => moved.some((row: WorkoutTemplate) => row.id === item.id));
  expect(root.every((item: WorkoutTemplate) => item.folderId === null)).toBe(true);
  expect((await organize(personal, { action: 'delete', folderId: null, items: [refs(root)[0], { ...refs(root)[1], revision: 999 }] })).status).toBe(409);
  expect(await db.workoutTemplate.findUnique({ where: { id: root[0].id } })).not.toBeNull();
  expect((await organize(personal, { action: 'delete', folderId: null, items: refs(root) })).status).toBe(200);
  expect(await db.workoutPlan.findMany({ orderBy: { id: 'asc' } })).toEqual(snapshot);
});
