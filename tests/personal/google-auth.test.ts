import { afterAll, beforeAll, expect, it } from 'vitest';
import request from 'supertest';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createApp } from '../../server/app';
import { createDb } from '../../server/db';
import { hashPassword } from '../../server/security';
import { googleIdentity, googleReturnTo, googleSettings, type GoogleOptions } from '../../server/google-auth';

const folder = mkdtempSync(path.join(tmpdir(), 'tapago-google-')), url = `file:${folder}/test.db`, db = createDb(url);
const settings = { clientId: 'fixture.apps.googleusercontent.com', clientSecret: 'synthetic-oauth-secret', origin: 'http://localhost:3003' };
const profile = { sub: 'fixture-subject', email: 'synthetic.google.login@gmail.com', email_verified: true, name: 'Aluno Google sintético' };
const calls: { url: string; options?: RequestInit }[] = [];
const transport = (identity = profile, fail = false): typeof fetch => (async (url: string | URL | Request, options?: RequestInit) => {
  calls.push({ url: String(url), options });
  if (String(url) === 'https://oauth2.googleapis.com/token') return Response.json(fail ? { error: 'invalid_grant' } : { access_token: 'synthetic-access-token', token_type: 'Bearer' }, { status: fail ? 400 : 200 });
  if (String(url) === 'https://openidconnect.googleapis.com/v1/userinfo') return Response.json(identity);
  throw new Error('Destino externo inesperado');
}) as typeof fetch;
const build = (options: GoogleOptions = {}) => request.agent(createApp(db, { authorizedPersonalIds: [], authorizedAdminIds: [], google: { settings, request: transport(), ...options } }));
type Agent = ReturnType<typeof build>;
async function start(agent: Agent, returnTo = '/') {
  const response = await agent.get('/api/auth/google/start').query({ returnTo }).expect(302);
  const target = new URL(response.headers.location);
  expect(target.origin).toBe('https://accounts.google.com');
  expect(target.searchParams.get('scope')).toBe('openid email profile');
  expect(target.searchParams.get('code_challenge_method')).toBe('S256');
  expect(target.searchParams.get('code_challenge')).toHaveLength(43);
  expect(response.headers['set-cookie'][0]).toContain('HttpOnly');
  expect(response.headers['set-cookie'][0]).toContain('SameSite=Lax');
  return target.searchParams.get('state')!;
}
const callback = (agent: Agent, state: string) => agent.get('/api/auth/google/callback').query({ state, code: 'synthetic-code' });
beforeAll(() => {
  writeFileSync(path.join(folder, 'test.db'), '');
  execFileSync(process.execPath, [path.resolve('node_modules/prisma/build/index.js'), 'migrate', 'deploy'], { env: { ...process.env, PERSONAL_DATABASE_URL: url }, stdio: 'pipe' });
});
afterAll(async () => { await db.$disconnect(); rmSync(folder, { recursive: true, force: true }); });

it('desabilita sem credenciais válidas e não revela segredo na configuração pública', async () => {
  expect(googleSettings({ ...settings, clientId: '' })).toBeNull();
  expect(googleSettings({ ...settings, origin: 'http://attacker.example.test' })).toBeNull();
  const off = build({ settings: { ...settings, clientSecret: '' } });
  expect((await off.get('/api/auth/google/settings')).body).toEqual({ enabled: false });
  expect((await off.get('/api/auth/google/start')).headers.location).toBe('/entrar?googleError=1');
  expect((await build().get('/api/auth/google/settings')).body).toEqual({ enabled: true });
  const secure = await build({ settings: { ...settings, origin: 'https://app.example.test' } }).get('/api/auth/google/start');
  expect(secure.headers['set-cookie'][0]).toContain('__Host-tapago_google=');
  expect(secure.headers['set-cookie'][0]).toContain('Secure');
});
it('cria somente aluno, preserva destino, usa sessão HttpOnly e descarta credenciais Google', async () => {
  calls.length = 0;
  const agent = build(), state = await start(agent, '/treinos?rotina=fixture');
  const response = await callback(agent,state).expect(302);
  expect(response.headers.location).toBe('/treinos?rotina=fixture');
  const user = (await agent.get('/api/auth/status')).body.user;
  expect(user).toMatchObject({ email: profile.email, role: 'student', isAdmin: false });
  expect(user.googleSubject).toBeUndefined();
  const stored = await db.user.findUniqueOrThrow({ where: { googleSubject: profile.sub } });
  expect(stored.passwordHash).not.toContain('synthetic-access-token');
  expect((response.headers['set-cookie'] as unknown as string[]).some(value => value.startsWith('tapago_session=') && value.includes('HttpOnly'))).toBe(true);
  const body = calls[0].options!.body as URLSearchParams;
  expect(body.get('code_verifier')).toHaveLength(43);
  expect(body.get('redirect_uri')).toBe(settings.origin+'/api/auth/google/callback');
  expect(calls[1].options!.headers).toEqual({ Authorization: 'Bearer synthetic-access-token' });
  const again = build(), nextState = await start(again);
  await callback(again,nextState).expect(302);
  expect(await db.user.count({ where: { googleSubject: profile.sub } })).toBe(1);
});
it('vincula Gmail verificado a conta existente sem alterar senha ou papel e não concede acesso profissional', async () => {
  const passwordHash = await hashPassword('senha-anterior-123');
  const existing = await db.user.create({ data: { email: 'existing.google.login@gmail.com', name: 'Aluno existente', role: 'student', passwordHash } });
  const identity = { ...profile, sub: 'existing-sub', email: existing.email }, agent = build({ request: transport(identity) });
  await callback(agent,await start(agent)).expect(302);
  expect((await agent.get('/api/auth/status')).body.user.id).toBe(existing.id);
  expect((await db.user.findUniqueOrThrow({ where: { id: existing.id } })).passwordHash).toBe(passwordHash);
  const teacher = await db.user.create({ data: { email: 'teacher.google.login@gmail.com', name: 'Professor sem autorização', role: 'personal', passwordHash } });
  const blocked = build({ request: transport({ ...profile, sub: 'teacher-sub', email: teacher.email }) });
  expect((await callback(blocked,await start(blocked))).headers.location).toBe('/entrar?googleError=1');
  expect((await blocked.get('/api/auth/status')).body.user).toBeNull();
  expect((await db.user.findUniqueOrThrow({ where: { id: teacher.id } })).googleSubject).toBeNull();
  await db.user.update({where:{id:teacher.id},data:{professionalAuthorized:true}});
  const authorized = build({request:transport({...profile,sub:'teacher-sub',email:teacher.email})});
  await callback(authorized,await start(authorized)).expect(302);
  expect((await authorized.get('/api/auth/status')).body.user).toMatchObject({id:teacher.id,role:'personal',isAdmin:false});
});
it('rejeita state errado, callback sem cookie, cancelamento e falha do provedor sem criar sessão', async () => {
  calls.length = 0;
  const agent = build(), state = await start(agent);
  expect((await callback(agent,'0'.repeat(64))).headers.location).toBe('/entrar?googleError=1');
  expect(calls).toHaveLength(0);
  expect((await callback(agent,state)).headers.location).toBe('/entrar?googleError=1');
  const cancelled = build(); const cancelState = await start(cancelled);
  expect((await cancelled.get('/api/auth/google/callback').query({state:cancelState,error:'access_denied'})).headers.location).toBe('/entrar?googleError=1');
  const failed = build({ request: transport(profile,true) });
  expect((await callback(failed,await start(failed))).headers.location).toBe('/entrar?googleError=1');
  expect((await failed.get('/api/auth/status')).body.user).toBeNull();
});
it('não aceita e-mail não verificado, conta externa ao Gmail ou cadastro desabilitado', async () => {
  for (const email of ['fake@gmail.com.attacker.test','other@example.test']) expect(()=>googleIdentity({...profile,email})).toThrow();
  expect(()=>googleIdentity({...profile,email_verified:false})).toThrow();
  const blocked = build({ registrationEnabled: false, request: transport({...profile,sub:'no-register',email:'new.google.login@gmail.com'}) });
  expect((await callback(blocked,await start(blocked))).headers.location).toBe('/entrar?googleError=1');
  expect(await db.user.findUnique({where:{googleSubject:'no-register'}})).toBeNull();
});
it('bloqueia retornos externos e cookies expirados sem consumir o código Google', async () => {
  for (const value of ['//evil.test','/\\evil.test','https://evil.test','/api/auth/google/start','/\r\nevil']) expect(googleReturnTo(value,settings.origin)).toBe('/');
  const app=createApp(db,{google:{settings,request:transport()}});
  const raw=Buffer.from(JSON.stringify({state:'a'.repeat(64),verifier:'v'.repeat(43),created:Date.now()-600001,returnTo:'/'})).toString('base64url');
  calls.length=0;
  expect((await request(app).get('/api/auth/google/callback').set('Cookie','tapago_google='+raw).query({state:'a'.repeat(64),code:'expired-code'})).headers.location).toBe('/entrar?googleError=1');
  expect(calls).toHaveLength(0);
});
