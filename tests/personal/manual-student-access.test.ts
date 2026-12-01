import { beforeAll, afterAll, expect, it } from "vitest";
import request from "supertest";
import fs from "node:fs";
import path from "node:path";
import { tmpdir } from "node:os";
import { execFileSync } from "node:child_process";
import { createDb } from "../../server/db";
import { createTestApp, provisionPersonal } from "./fixtures";

const folder = fs.mkdtempSync(path.join(tmpdir(), "manual-student-"));
const url = `file:${folder}/test.db`, db = createDb(url), app = createTestApp(db);
const owner = request.agent(app), other = request.agent(app);
const headers = { "X-Requested-With": "TaPago" };
let studentId: string;
let initialPassword: string;
beforeAll(async () => {
  fs.writeFileSync(path.join(folder, "test.db"), "");
  execFileSync(process.execPath, [path.resolve("node_modules/prisma/build/index.js"), "migrate", "deploy"], {
    env: { ...process.env, PERSONAL_DATABASE_URL: url }, stdio: "pipe",
  });
  for (const [agent, email] of [[owner, "manual-owner@example.test"], [other, "manual-other@example.test"]] as const) {
    await provisionPersonal(db, { name: "Professor Sintético", email, password: "teste123" });
    await agent.post("/api/auth/login").set(headers).send({ email, password: "teste123" }).expect(200);
  }
}, 60000);
afterAll(async () => { await db.$disconnect(); fs.rmSync(folder, { recursive: true, force: true }); });

it("salva grupo e cria acesso inicial numérico e vínculo em uma operação", async () => {
  const response = await owner.post("/api/students").set(headers).send({
    name: "Leo", email: "manual-leo@example.test", phone: "+5511999990000", sex: "Masculino",
    startDate: "2026-11-26", birthDate: "2000-01-01", trainingGroup: "Turma manhã", sendAccess: true,
  }).expect(201);
  studentId = response.body.id; initialPassword = response.body.access.password;
  expect(response.body.trainingGroup).toBe("Turma manhã");
  expect(response.body.mainGoal).toBe("");
  expect(initialPassword).toMatch(/^\d{4}$/);
  expect(response.body.accountId).toBeTruthy();
  expect(response.body.access.url).toContain('/entrar?email=manual-leo%40example.test');
  expect((await owner.get(`/api/students/${studentId}`).expect(200)).body.access).toBeUndefined();
  expect(await db.enrollmentRequest.findUnique({ where: { studentId } })).toBeNull();
  expect((await owner.get("/api/student-groups").expect(200)).body).toEqual(["Turma manhã"]);
  expect((await other.get("/api/student-groups").expect(200)).body).toEqual([]);
  await other.get(`/api/students/${studentId}`).expect(404);
});

it("recusa envio sem contatos e não deixa cadastro parcial", async () => {
  const before = await db.student.count();
  await owner.post("/api/students").set(headers).send({ name: "Aluno inválido", startDate: "2026-11-26", sendAccess: true }).expect(400);
  expect(await db.student.count()).toBe(before);
});

it("aceita senha inicial, permite trocar com senha atual e preserva sessões", async () => {
  const user = await db.user.findUniqueOrThrow({ where: { email: "manual-leo@example.test" } });
  expect((await db.student.findUniqueOrThrow({ where: { id: studentId } })).accountId).toBe(user.id);
  expect(user.passwordHash).toMatch(/^initial-pin:/);
  const pupil=request.agent(app), second=request.agent(app);
  const login=await pupil.post('/api/auth/login').set(headers).send({email:user.email,password:initialPassword}).expect(200);
  expect(login.body.user.passwordChangeSuggested).toBe(true);
  await second.post('/api/auth/login').set(headers).send({email:user.email,password:initialPassword}).expect(200);
  await request(app).put('/api/auth/password').set(headers).send({currentPassword:initialPassword,password:'senha-nova'}).expect(401);
  await pupil.put('/api/auth/password').set(headers).send({currentPassword:'incorreta',password:'senha-nova'}).expect(403);
  await pupil.put('/api/auth/password').set(headers).send({currentPassword:initialPassword,password:'1234'}).expect(400);
  await pupil.put('/api/auth/password').set(headers).send({currentPassword:initialPassword,password:'  Senha nova ç!  '}).expect(200);
  expect((await pupil.get('/api/auth/status').expect(200)).body.user.passwordChangeSuggested).toBe(false);
  expect((await second.get('/api/auth/status').expect(200)).body.user.id).toBe(user.id);
  await request(app).post('/api/auth/login').set(headers).send({email:user.email,password:initialPassword}).expect(401);
  await request(app).post('/api/auth/login').set(headers).send({email:user.email,password:'  Senha nova ç!  '}).expect(200);
  const access=await owner.post(`/api/students/${studentId}/access`).set(headers).send({}).expect(200);
  expect(access.body.password).toBeUndefined();
  await other.post(`/api/students/${studentId}/access`).set(headers).send({}).expect(404);
});

it('preserva conta existente e exige aceite do vínculo; convite legado continua válido',async()=>{
  const existing=request.agent(app);
  await existing.post('/api/auth/register').set(headers).send({name:'Existente',email:'existing-manual@example.test',password:'senha-existente',role:'student'}).expect(201);
  const before=await db.user.findUniqueOrThrow({where:{email:'existing-manual@example.test'}});
  const result=await owner.post('/api/students').set(headers).send({name:'Existente',email:before.email,phone:'+5511999990000',startDate:'2026-11-26',sendAccess:true}).expect(201);
  expect(result.body.access.password).toBeUndefined();expect(result.body.accountId).toBeNull();
  const code=new URL(result.body.access.url).searchParams.get('convite');
  expect((await request(app).get(`/api/public/student-access/${code}`).expect(200)).body.existingAccount).toBe(true);
  await request(app).post(`/api/public/student-access/${code}`).set(headers).send({password:'outra-senha'}).expect(409);
  await existing.post('/api/me/claim').set(headers).send({code}).expect(200);
  expect((await db.user.findUniqueOrThrow({where:{id:before.id}})).passwordHash).toBe(before.passwordHash);
});

it('reenvia acesso inicial de cadastro antigo e nunca gera conta profissional',async()=>{
  const result=await owner.post('/api/students').set(headers).send({name:'Aluno Antigo',email:'old-manual@example.test',phone:'+5511999990000',startDate:'2026-11-26'}).expect(201);
  const access=await owner.post(`/api/students/${result.body.id}/access`).set(headers).send({}).expect(200);
  expect(access.body.password).toMatch(/^\d{4}$/);
  await request(app).post('/api/auth/login').set(headers).send({email:access.body.email,password:access.body.password}).expect(200);
  const hash=(await db.user.findUniqueOrThrow({where:{email:'manual-owner@example.test'}})).passwordHash, count=await db.student.count();
  await owner.post('/api/students').set(headers).send({name:'Inválido',email:'manual-owner@example.test',phone:'+5511999990000',startDate:'2026-11-26',sendAccess:true}).expect(409);
  expect(await db.student.count()).toBe(count);expect((await db.user.findUniqueOrThrow({where:{email:'manual-owner@example.test'}})).passwordHash).toBe(hash);
});

it('preserva a ativação de convite legado para quem ainda não tem conta',async()=>{
  const student=await owner.post('/api/students').set(headers).send({name:'Convite Legado',email:'legacy-manual@example.test',startDate:'2026-11-26'}).expect(201);
  const invite=await owner.post(`/api/students/${student.body.id}/invite`).set(headers).send({}).expect(200);
  await request(app).post(`/api/public/student-access/${invite.body.code}`).set(headers).send({password:'senha-legada'}).expect(201);
  const login=await request(app).post('/api/auth/login').set(headers).send({email:'legacy-manual@example.test',password:'senha-legada'}).expect(200);
  expect(login.body.user.passwordChangeSuggested).toBe(false);
});
