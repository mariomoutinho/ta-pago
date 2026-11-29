import type { APIRequestContext } from "@playwright/test";
import { createApp } from "../../server/app";
import type { Db } from "../../server/db";
import { hashPassword } from "../../server/security";
import { prescribedSets } from '../../shared/workout-progress';
import type { WorkoutData } from '../../shared/workouts';
import type request from 'supertest';

export async function completeFixtureWorkout(agent: ReturnType<typeof request.agent>, workoutId: string) {
  const headers = { 'X-Requested-With': 'TaPago' };
  const plans = (await agent.get('/api/me/workout-plans')).body;
  const plan = plans.find((p: any) => p.workouts.some((w: any) => w.id === workoutId)), workout = plan.workouts.find((w: WorkoutData) => w.id === workoutId) as WorkoutData;
  const start = await agent.post(`/api/me/workouts/${workoutId}/start`).set(headers).send({ requestId: `fixture-session:${Date.now()}:${Math.random()}` });
  if (start.status !== 200) throw new Error(JSON.stringify(start.body));
  for (const item of workout.exercises) {
    let p: any = null;
    for (let n=0;n<prescribedSets(item).reduce((sum,count) => sum+count,0);n++) {
      const command = async (action: string) => { const result = await agent.post(`/api/me/workout-exercises/${item.id}/execution`).set(headers).send({ sessionId: start.body.id,revision: plan.revision,version: p?.version ?? 0,operationId: `fixture-series:${Math.random()}`,action,...(p?.pending ? { pendingId: p.pending.id } : {}) }); if (result.status !== 200) throw new Error(JSON.stringify(result.body)); p = result.body.progress; };
      await command('start'); if (p.pending) await command('finish');
    }
  }
  const final = await agent.post(`/api/me/training-sessions/${start.body.id}/finalize`).set(headers).send({});
  if (final.status !== 200) throw new Error(JSON.stringify(final.body)); return final.body;
}

// Contas sintéticas são provisionadas no banco de teste; nunca pelo cadastro público.
const authorizedPersonalIds: string[] = [];
const authorizedAdminIds: string[] = [];
export function createTestApp(db: Db, executionNow?: () => number) {
  return createApp(db, { authorizedPersonalIds, authorizedAdminIds, executionNow });
}
export function authorizeFixtureAdmin(id: string) { authorizedAdminIds.push(id); }
export function revokeFixtureAdmin(id: string) { const index = authorizedAdminIds.indexOf(id); if (index >= 0) authorizedAdminIds.splice(index, 1); }
type Account = { name: string; email: string; password: string };
export async function authorizeFixturePersonal(db: Db, id: string) {
  await db.user.update({ where: { id }, data: { role: "personal" } });
  authorizedPersonalIds.push(id);
}
export async function provisionPersonal(db: Db, account: Account) {
  const { password, ...data } = account;
  const user = await db.user.create({
    data: { ...data, role: "personal", passwordHash: await hashPassword(password) },
  });
  authorizedPersonalIds.push(user.id);
  return user;
}
export async function provisionBrowserPersonal(
  db: Db,
  client: APIRequestContext,
  base: string,
  options: { headers?: Record<string, string>; data: Account & { role: string } },
) {
  await provisionPersonal(db, options.data);
  return client.post(base + "/api/auth/login", {
    headers: options.headers,
    data: { email: options.data.email, password: options.data.password },
  });
}
