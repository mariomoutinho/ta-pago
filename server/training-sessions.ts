import { Router } from 'express';
import { z } from 'zod';
import { createHash } from 'node:crypto';
import type { Db } from './db';
import { HttpError } from './evaluations';
import { activityEditSchema, activitySchema, completedWorkoutSchema, completeRemainingSchema, finalizeSessionSchema, localTrainingDate, recommendWorkout, sessionRequestSchema } from '../shared/training-session';
import { executionCommandSchema, type Prescription, type WorkoutData } from '../shared/workouts';
import { prescribedSets, exerciseFinished } from '../shared/workout-progress';
import { completeRemainingExecution, transitionExecution, undoBisetExecution, type ExecutionProgress } from '../shared/student-execution';
import { methodExecution } from '../shared/training-methods';
import { completionLoads } from '../shared/load-evolution';
import { completionSnapshot } from '../shared/workout-sessions';
import { calendarMonthSchema, monthRange } from '../shared/student-calendar';
import { validWorkoutJpeg, workoutJpegDimensions } from '../shared/workout-photo';

type Tx = Parameters<Parameters<Db['$transaction']>[0]>[0];
type Progress = Record<string, ExecutionProgress>;
const photoSelect = { id: true } as const;
const photoLinks = (id: string) => ({ id, url: `/api/me/session-photos/${id}`, thumbnail: `/api/me/session-photos/${id}?thumbnail=1` });
const serialize = (session: any) => ({ ...session, ...(session.prescription?.legacyStartUnknown ? { startedAt: null } : {}), activeKey: undefined, accountId: undefined, photos: session.photos?.map((p: { id: string }) => photoLinks(p.id)) });
const ownedWorkout = (accountId: string, id: string) => ({ id, deletedAt: null, plan: { status: 'ativo', publishedAt: { not: null }, student: { accountId, linkStatus: 'active' } } });
const signature = (item: Prescription) => createHash('sha256').update(JSON.stringify([item.series, item.sets, item.exerciseId, ...(item.combination || item.dropSet ? [item.combination ?? null, item.dropSet ?? null] : []), ...(item.groupCompletionMode ? [item.groupCompletionMode] : [])])).digest('hex');
const snapshotItems = (session: any): Prescription[] => (session.prescription as WorkoutData).exercises.map(item => ({ ...item, studentProgress: (session.progress as Progress)[item.id!] ?? null }));
const finished = (session: any) => { const items = snapshotItems(session); return items.length > 0 && items.every(item => !item.studentProgress?.pending && exerciseFinished(prescribedSets(item), item.studentProgress?.completedSets ?? [])); };

// Cada plano já pertence a um único vínculo Student; a sequência fica isolada nesse plano.
export async function reconcileSequence(tx: Tx, planId: string, today = localTrainingDate(Date.now())) {
  const plan = await tx.workoutPlan.findUniqueOrThrow({ where: { id: planId }, include: { workouts: { where: { deletedAt: null }, orderBy: [{ orderIndex: 'asc' }, { id: 'asc' }] } } });
  const ids = plan.workouts.map(w => w.id);
  const events = await tx.workoutCompletion.findMany({ where: { workoutId: { in: ids }, completedOn: { lte: today }, OR: [{ sessionId: null }, { trainingSession: { status: 'COMPLETED' } }] }, select: { id: true, workoutId: true, completedOn: true, createdAt: true, trainingSession: { select: { endedAt: true, startedAt: true } } }, orderBy: [{ completedOn: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }] });
  const recommendation = recommendWorkout(ids, events.map(event => ({ ...event, performedAt: event.trainingSession?.endedAt ?? event.trainingSession?.startedAt ?? event.createdAt })));
  // Não reaproveita o ponteiro antigo: toda conclusão válida, inclusive fora de ordem, conta.
  const state = { nextWorkoutId: recommendation?.workoutId ?? '', processed: events.map(event=>event.id), cycles: recommendation?.cycles ?? 0, lastAdvancedOn: events.at(-1)?.completedOn };
  if (JSON.stringify(plan.sequenceState) !== JSON.stringify(state)) await tx.workoutPlan.update({ where: { id: planId }, data: { sequenceState: state, updatedAt: plan.updatedAt } });
  return { planId, planTitle: plan.title, ...state, workout: plan.workouts.find(w => w.id === state.nextWorkoutId) ?? null };
}

export async function removeCalendarSession(tx: Tx, id: string, accountId: string, deleteFromFeed = false, deletedAt = new Date()) {
  const session = await tx.trainingSession.findFirst({ where: { id, accountId } });
  if (!session) throw new HttpError(404, 'Atividade indisponível');
  if (!['COMPLETED', 'ABANDONED'].includes(session.status)) throw new HttpError(409, 'Exclua apenas atividades concluídas.');
  if (deleteFromFeed) await tx.socialPost.updateMany({ where: { sessionId: id, authorId: accountId, deletedAt: null }, data: { deletedAt } });
  if (session.status === 'ABANDONED') return;
  await tx.trainingSession.update({ where: { id }, data: { status: 'ABANDONED', activeKey: null } });
  await tx.workoutCompletion.deleteMany({ where: { sessionId: id } });
  if (session.planId && await tx.workoutPlan.findUnique({ where: { id: session.planId } })) {
    await tx.workoutPlan.update({ where: { id: session.planId }, data: { sequenceState: { nextWorkoutId: '', processed: [], cycles: 0 } } });
    await reconcileSequence(tx, session.planId, localTrainingDate(deletedAt));
  }
}

/** Registro declarado pelo aluno, sem simular execução ou cargas das séries. */
export async function recordCompletedWorkout(tx: Tx, accountId: string, requestId: string, body: unknown, now: number, comment = '') {
  const data = completedWorkoutSchema.parse(body), start = new Date(data.startedAt), end = new Date(+start + data.durationSeconds * 1000);
  if (+end > now) throw new HttpError(400, 'Não registre um treino futuro.');
  const workout = await tx.workout.findFirst({ where: ownedWorkout(accountId, data.workoutId), include: { plan: true, exercises: { where: { deletedAt: null }, orderBy: { orderIndex: 'asc' }, include: { exercise: true, alternativeExercise: true } } } });
  if (!workout) throw new HttpError(404, 'Treino indisponível para sua conta.');
  const old = await tx.trainingSession.findUnique({ where: { accountId_requestId: { accountId, requestId } } });
  if (old) return old;
  const localDate = localTrainingDate(start);
  if (await tx.workoutCompletion.findFirst({ where: { workoutId: workout.id, completedOn: localDate } })) throw new HttpError(409, 'Este treino já está registrado nesse dia. Selecione a atividade existente para publicar.');
  const session = await tx.trainingSession.create({ data: { accountId, requestId, workoutId: workout.id, planId: workout.planId, name: workout.name, modality: 'Musculação', status: 'COMPLETED', startedAt: start, endedAt: end, durationSeconds: data.durationSeconds, localDate, comment, revision: workout.plan.revision, prescription: { name: workout.name, instructions: workout.instructions, recordedFromCalendar: true, exercises: workout.exercises.map(item => ({ ...item, studentProgress: null, studentLoads: null })) } as any } });
  await tx.workoutCompletion.create({ data: { workoutId: workout.id, sessionId: session.id, completedOn: localDate, loads: [] } });
  // Reprocessar por data permite inserir um evento anterior aos já existentes.
  await tx.workoutPlan.update({ where: { id: workout.planId }, data: { sequenceState: { nextWorkoutId: '', processed: [], cycles: 0 }, updatedAt: workout.plan.updatedAt } });
  await reconcileSequence(tx, workout.planId, localTrainingDate(now));
  return session;
}

export function trainingSessionRoutes(db: Db, now = Date.now, notify?: (owner: string) => Promise<unknown>) {
  const router = Router();
  router.use(['/me/training-sessions', '/me/session-photos', '/me/workout-recommendation', '/me/workout-calendar'], (_req, res, next) => { if (res.locals.user.role !== 'student') throw new HttpError(403, 'Acesso do aluno'); next(); });
  const account = (res: any) => res.locals.user.id as string;
  async function adoptLegacyProgress(accountId: string) {
    await db.$transaction(async tx => {
      if (await tx.trainingSession.findUnique({ where: { activeKey: accountId } })) return;
      const date = localTrainingDate(now());
      const workouts = await tx.workout.findMany({ where: { deletedAt: null,plan: { status: 'ativo',publishedAt: { not: null },student: { accountId,linkStatus: 'active' } },trainingSessions: { none: {} },completions: { none: { completedOn: date } } },include: { plan: true,exercises: { where: { deletedAt: null },orderBy: { orderIndex: 'asc' },include: { exercise: true } } },orderBy: { updatedAt: 'desc' } });
      for (const workout of workouts) {
        const progress: Progress = {};
        for (const item of workout.exercises) { const old = item.studentProgress as ExecutionProgress | null; if (old?.date === date && old.prescription === signature(item as unknown as Prescription) && (old.pending || old.completedSets.some(Boolean))) progress[item.id] = old; }
        if (!Object.keys(progress).length) continue;
        const source = { name: workout.name,instructions: workout.instructions,legacyStartUnknown: true,exercises: workout.exercises.map(item => ({ ...item,studentProgress: null })) };
        const session = { prescription: source,progress };
        await tx.trainingSession.create({ data: { accountId,activeKey: accountId,requestId: `legacy:${workout.id}:${date}`,workoutId: workout.id,planId: workout.planId,name: workout.name,revision: workout.plan.revision,startedAt: new Date(now()),localDate: date,status: finished(session) ? 'AWAITING_FINALIZATION' : 'IN_PROGRESS',prescription: source as any,progress } });
        break;
      }
    });
  }
  const ownedSession = async (tx: Tx, id: string, accountId: string) => {
    const session = await tx.trainingSession.findFirst({ where: { id, accountId }, include: { photos: { select: photoSelect } } });
    if (!session) throw new HttpError(404, 'Sessão não encontrada'); return session;
  };
  router.get('/me/workout-recommendation', async (_req, res) => {
    await adoptLegacyProgress(account(res));
    let active = await db.trainingSession.findUnique({ where: { activeKey: account(res) } });
    const plans = await db.workoutPlan.findMany({ where: { status: 'ativo', publishedAt: { not: null }, student: { accountId: account(res), linkStatus: 'active' } }, orderBy: [{ startsAt: 'desc' }, { id: 'asc' }], select: { id: true } });
    if (active?.planId && !plans.some(plan => plan.id === active!.planId)) {
      await db.trainingSession.updateMany({ where: { id: active.id, activeKey: account(res) }, data: { status: 'ABANDONED', activeKey: null, endedAt: new Date(now()) } });
      active = null;
    }
    const recommendations = await db.$transaction(async tx => { const values = []; for (const plan of plans) { const value = await reconcileSequence(tx, plan.id, localTrainingDate(now())); values.push({ planId: value.planId, planTitle: value.planTitle, workout: value.workout, advancedToday: value.lastAdvancedOn === localTrainingDate(now()) }); } return values; });
    res.json({ active: active ? serialize(active) : null, recommendations });
  });
  router.post('/me/workouts/:id/start', async (req, res) => {
    if (res.locals.user.role !== 'student') throw new HttpError(403, 'Acesso do aluno');
    const { requestId } = sessionRequestSchema.parse(req.body), accountId = account(res);
    await adoptLegacyProgress(accountId);
    const result = await db.$transaction(async tx => {
      const workout = await tx.workout.findFirst({ where: ownedWorkout(accountId, String(req.params.id)), include: { plan: true, exercises: { where: { deletedAt: null }, orderBy: { orderIndex: 'asc' }, include: { exercise: true, alternativeExercise: true } } } });
      if (!workout) throw new HttpError(404, 'Treino indisponível');
      const active = await tx.trainingSession.findUnique({ where: { activeKey: accountId } });
      if (active) { if (active.workoutId !== workout.id) throw new HttpError(409, 'Continue ou encerre a sessão em andamento antes de iniciar outro treino.'); return active; }
      const repeated = await tx.trainingSession.findUnique({ where: { accountId_requestId: { accountId, requestId } } });
      if (repeated) return repeated;
      if (!workout.exercises.length) throw new HttpError(409, 'Este treino não possui exercícios.');
      await reconcileSequence(tx, workout.planId, localTrainingDate(now()));
      const exercises = workout.exercises.map(item => ({ ...item, studentProgress: null }));
      return tx.trainingSession.create({ data: { accountId, workoutId: workout.id, planId: workout.planId, activeKey: accountId, requestId, name: workout.name, revision: workout.plan.revision, localDate: localTrainingDate(now()), startedAt: new Date(now()), prescription: { name: workout.name, instructions: workout.instructions, exercises } as any } });
    });
    res.json(serialize(result));
  });
  router.get('/me/workouts/:id/execution', async (req, res) => {
    if (res.locals.user.role !== 'student') throw new HttpError(403, 'Acesso do aluno');
    const workout = await db.workout.findFirst({ where: { id: String(req.params.id), deletedAt: null, plan: { status: 'ativo', publishedAt: { not: null }, student: { accountId: account(res) } } } });
    if (!workout) throw new HttpError(404, 'Treino não encontrado');
    await adoptLegacyProgress(account(res));
    const activeSession = await db.trainingSession.findUnique({ where: { activeKey: account(res) } });
    const session = activeSession?.workoutId === workout.id ? activeSession : null;
    const progress = (session?.progress ?? {}) as Progress;
    const pending = Object.entries(progress).find(([, p]) => p.pending);
    res.json({ session: session ? serialize(session) : null, activeSession: activeSession ? serialize(activeSession) : null, serverNow: now(), completed: false, progress, active: pending ? { workoutId: workout.id, planId: workout.planId, itemId: pending[0], pending: pending[1].pending } : null });
  });
  router.post('/me/workout-exercises/:id/execution', async (req, res) => {
    if (res.locals.user.role !== 'student') throw new HttpError(403, 'Acesso do aluno');
    const command = executionCommandSchema.parse(req.body);
    res.json(await db.$transaction(async tx => {
      const session = await tx.trainingSession.findUnique({ where: { activeKey: account(res) } });
      if (!session || command.sessionId !== session.id) throw new HttpError(409, 'Inicie ou retome a sessão correta antes de registrar séries.');
      const stored = (session.progress as Progress)[String(req.params.id)];
      if (stored?.lastOperation === command.operationId) return { progress: stored, ...(command.undoGroup ? { groupProgress: session.progress } : {}), serverNow: now(), sessionStatus: session.status };
      if (session.status !== 'IN_PROGRESS' && !(session.status === 'AWAITING_FINALIZATION' && command.action === 'undo')) throw new HttpError(409, 'Retome o treino antes de registrar séries.');
      const item = await tx.workoutExercise.findFirst({ where: { id: String(req.params.id), workout: ownedWorkout(account(res), session.workoutId!) }, include: { workout: { include: { plan: true } } } });
      if (!item || item.deletedAt) throw new HttpError(404, 'Exercício não encontrado');
      if (item.workout.plan.revision !== session.revision || command.revision !== session.revision) throw new HttpError(409, 'Prescrição alterada. Preserve ou encerre esta sessão antes de iniciar o treino atualizado.');
      const source = (session.prescription as unknown as WorkoutData).exercises.find(p => p.id === item.id)!;
      const progress = session.progress as Progress;
      if (command.action === 'start' && Object.entries(progress).some(([id, p]) => id !== item.id && p.pending)) throw new HttpError(409, 'Encerre ou cancele a série pendente primeiro.');
      const previous = progress[item.id] ?? { prescription: signature(source), date: session.localDate, completedSets: prescribedSets(source).map(() => 0), version: 0, loadSamples: [] };
      if (command.undoGroup) {
        let updated: Progress;
        try {
          if (previous.version !== command.version) throw new Error('Progresso atualizado em outra sessão. Atualize o treino.');
          const members = (session.prescription as unknown as WorkoutData).exercises.filter(p => !!source.groupId && p.groupId === source.groupId);
          updated = undoBisetExecution(members, progress, command, now());
          if (updated[item.id] === progress[item.id]) throw new Error('Selecione a última série do bi-set.');
        } catch (e) { throw new HttpError(409, (e as Error).message); }
        await tx.trainingSession.update({ where: { id: session.id }, data: { progress: updated, status: 'IN_PROGRESS' } });
        return { progress: updated[item.id], groupProgress: updated, serverNow: now(), sessionStatus: 'IN_PROGRESS' };
      }
      const saved = item.studentLoads as Prescription['studentLoads'];
      const loadHash = createHash('sha256').update(JSON.stringify([item.series, item.load])).digest('hex');
      const alternative=command.performedExerciseId&&command.performedExerciseId!==source.exerciseId;
      const loads = alternative ? saved?.alternative?.exerciseId===command.performedExerciseId&&saved?.alternative?.prescription===JSON.stringify(source.alternativeConfiguration??null)?saved?.alternative?.loads??[]:[] : saved?.prescription === loadHash ? saved.loads : [];
      const hasOther = (session.prescription as unknown as WorkoutData).exercises.some(p => p.id !== item.id && !exerciseFinished(prescribedSets(p), progress[p.id!]?.completedSets ?? []));
      let value: ExecutionProgress;
      const policy = methodExecution((session.prescription as unknown as WorkoutData).exercises, source, progress);
      if (command.action === 'start' && policy && !policy.allowed) throw new HttpError(409, 'Siga a ordem da série combinada.');
      if (command.action === 'undo' && policy && Object.values(progress).some(p => p.pending)) throw new HttpError(409, 'Encerre o descanso antes de desfazer.');
      if (command.action === 'undo' && policy) {
        const members = (session.prescription as unknown as WorkoutData).exercises.filter(p => p.groupId === source.groupId);
        const counts = members.map(p => (progress[p.id!]?.completedSets ?? []).reduce((n, v) => n + v, 0));
        const maximum = Math.max(...counts), last = members.findLastIndex((_, index) => counts[index] === maximum);
        if (members[last]?.id !== item.id) throw new HttpError(409, 'Desfaça a última série da sequência primeiro.');
      }
      try { value = transitionExecution(source, previous, command, now(), loads, hasOther, policy?.restSeconds); } catch (e) { throw new HttpError(409, (e as Error).message); }
      const updated = { ...progress, [item.id]: value };
      const status = finished({ ...session, progress: updated }) ? 'AWAITING_FINALIZATION' : 'IN_PROGRESS';
      await tx.trainingSession.update({ where: { id: session.id }, data: { progress: updated, status } });
      return { progress: value, serverNow: now(), sessionStatus: status };
    }));
  });
  // O endpoint antigo não pode contornar a sessão e criar progresso ou conclusões diárias.
  router.put('/me/workout-exercises/:id/progress', async (req, res) => { if (res.locals.user.role !== 'student') throw new HttpError(403,'Acesso do aluno'); if (!await db.workoutExercise.findFirst({ where: { id: String(req.params.id),workout: { plan: { student: { accountId: account(res) } } } } })) throw new HttpError(404,'Prescrição não encontrada'); throw new HttpError(409, 'Use os controles da sessão de treinamento.'); });
  router.post('/me/workouts/:id/completion', async (req, res) => { if (res.locals.user.role !== 'student') throw new HttpError(403,'Acesso do aluno'); if (!await db.workout.findFirst({ where: { id: String(req.params.id),plan: { student: { accountId: account(res) } } } })) throw new HttpError(404,'Treino não encontrado'); throw new HttpError(409, 'Finalize a sessão de treinamento pelo botão Finalizar treino.'); });
  router.post('/me/training-sessions/:id/:action', async (req, res, next) => {
    let created = false;
    const action = String(req.params.action); if (!['pause', 'resume', 'abandon', 'finalize', 'complete-remaining'].includes(action)) return next();
    const body = action === 'finalize' ? finalizeSessionSchema.parse(req.body) : action === 'complete-remaining' ? completeRemainingSchema.parse(req.body) : z.object({}).strict().parse(req.body);
    const result = await db.$transaction(async tx => {
      const session = await ownedSession(tx, String(req.params.id), account(res));
      if (action === 'finalize' && session.status === 'COMPLETED') return session;
      if (!session.activeKey) throw new HttpError(409, 'Esta sessão já foi encerrada.');
      const progress = JSON.parse(JSON.stringify(session.progress)) as Progress;
      if (action === 'complete-remaining') {
        const workout = session.workoutId ? await tx.workout.findFirst({ where: ownedWorkout(account(res), session.workoutId), include: { plan: true } }) : null;
        if (!workout || workout.plan.revision !== session.revision || (body as { revision: number }).revision !== session.revision) throw new HttpError(409, 'Prescrição alterada. Preserve ou encerre esta sessão antes de iniciar o treino atualizado.');
        const items = (session.prescription as unknown as WorkoutData).exercises;
        if (!items.length) throw new HttpError(409, 'Este treino não possui exercícios.');
        for (const item of items) progress[item.id!] = completeRemainingExecution(item, progress[item.id!] ?? { prescription: signature(item), date: session.localDate, completedSets: prescribedSets(item).map(() => 0), version: 0 });
        return tx.trainingSession.update({ where: { id: session.id }, data: { progress, status: 'AWAITING_FINALIZATION', pausedAt: null, pausedSeconds: session.pausedSeconds + (session.status === 'PAUSED' ? Math.max(0, Math.floor((now() - +session.pausedAt!) / 1000)) : 0) } });
      }
      if (action === 'pause') {
        if (session.status === 'PAUSED') return session;
        if (session.status !== 'IN_PROGRESS') throw new HttpError(409, 'Sessão pronta para finalizar.');
        for (const p of Object.values(progress)) if (p.pending && p.pending.pausedMs === null) { p.version++; p.pending.pausedMs = Math.max(0, p.pending.deadline - now()); (p.pending as any).sessionPaused = true; }
        return tx.trainingSession.update({ where: { id: session.id }, data: { status: 'PAUSED', pausedAt: new Date(now()), progress } });
      }
      if (action === 'resume') {
        if (session.status !== 'PAUSED') return session;
        for (const p of Object.values(progress)) if (p.pending && (p.pending as any).sessionPaused) { p.version++; p.pending.deadline = now() + (p.pending.pausedMs ?? 0); p.pending.pausedMs = null; delete (p.pending as any).sessionPaused; }
        return tx.trainingSession.update({ where: { id: session.id }, data: { status: 'IN_PROGRESS', pausedAt: null, pausedSeconds: session.pausedSeconds + Math.max(0, Math.floor((now() - +session.pausedAt!) / 1000)), progress } });
      }
      if (action === 'abandon') return tx.trainingSession.update({ where: { id: session.id }, data: { status: 'ABANDONED', activeKey: null, endedAt: new Date(now()) } });
      if (!finished(session)) throw new HttpError(409, 'Conclua todas as séries antes de finalizar.');
      const items = snapshotItems(session), comment = (body as { comment: string }).comment;
      const durationSeconds = (session.prescription as any).legacyStartUnknown ? null : Math.max(0, Math.floor((now() - +session.startedAt) / 1000) - session.pausedSeconds);
      const completed = await tx.trainingSession.update({ where: { id: session.id }, data: { status: 'COMPLETED', activeKey: null, endedAt: new Date(now()), durationSeconds, comment } });
      const completion = await tx.workoutCompletion.create({ data: { sessionId: session.id, workoutId: session.workoutId!, completedOn: session.localDate, createdAt: new Date(now()), loads: completionLoads(items, session.localDate), sessionSnapshot: completionSnapshot(items, session.localDate) } });
      if (comment) await tx.workoutFeedback.create({ data: { workoutId: session.workoutId!, completionId: completion.id, requestId: `session:${session.id}`, comment } });
      await reconcileSequence(tx, session.planId!, localTrainingDate(now()));
      created = true;
      return completed;
    });
    res.json(serialize(result));
    if (created && notify && result.planId) { const plan = await db.workoutPlan.findUnique({ where: { id: result.planId },select: { student: { select: { personalId: true } } } }); if (plan) void notify(plan.student.personalId).catch(() => console.error('Falha ao enviar novidade')); }
  });
  router.post('/me/training-sessions', async (req, res) => {
    const data = activitySchema.parse(req.body), start = new Date(data.startedAt);
    if (+start + data.durationSeconds * 1000 > now()) throw new HttpError(400, 'Não registre uma atividade futura.');
    const result = await db.trainingSession.upsert({ where: { accountId_requestId: { accountId: account(res), requestId: data.requestId } }, update: {}, create: { accountId: account(res), requestId: data.requestId, name: data.name, modality: data.modality, comment: data.comment, localDate: localTrainingDate(start), startedAt: start, endedAt: new Date(+start + data.durationSeconds * 1000), durationSeconds: data.durationSeconds, status: 'COMPLETED', prescription: { exercises: [] } } });
    res.json(serialize(result));
  });
  router.post('/me/training-sessions/from-completion/:id', async (req, res) => {
    z.object({}).strict().parse(req.body);
    const result = await db.$transaction(async tx => {
      const completion = await tx.workoutCompletion.findFirst({ where: { id: String(req.params.id), workout: { plan: { student: { accountId: account(res) } } } }, include: { workout: { select: { name: true, planId: true } } } });
      if (!completion) throw new HttpError(404, 'Atividade não encontrada');
      if (completion.sessionId) return ownedSession(tx, completion.sessionId, account(res));
      const session = await tx.trainingSession.create({ data: { accountId: account(res), requestId: `completion:${completion.id}`, workoutId: completion.workoutId, planId: completion.workout.planId, name: completion.workout.name, status: 'COMPLETED', startedAt: new Date(completion.completedOn + 'T12:00:00Z'), endedAt: completion.createdAt, localDate: completion.completedOn, durationSeconds: null, prescription: { exercises: [], legacyStartUnknown: true } } });
      await tx.workoutCompletion.update({ where: { id: completion.id }, data: { sessionId: session.id } });
      return session;
    });
    res.json(serialize(result));
  });
  router.put('/me/training-sessions/:id', async (req, res) => {
    const data = activityEditSchema.parse(req.body);
    const result = await db.$transaction(async tx => {
      const session = await ownedSession(tx, String(req.params.id), account(res));
      if (session.status !== 'COMPLETED') throw new HttpError(409, 'Edite apenas atividades concluídas.');
      if (!Object.keys(data).length) throw new HttpError(400, 'Informe os dados da atividade.');
      if (session.workoutId && ['modality', 'startedAt', 'durationSeconds'].some(key => key in data)) throw new HttpError(400, 'Neste treino, edite o nome, a data e as observações.');
      const changes: Record<string, unknown> = { ...data };
      if (data.localDate && data.localDate > localTrainingDate(now())) throw new HttpError(400, 'Não registre uma atividade futura.');
      if (session.workoutId && data.localDate && data.localDate !== session.localDate) {
        if (await tx.workoutCompletion.findFirst({ where: { workoutId: session.workoutId, completedOn: data.localDate, OR: [{ sessionId: null }, { sessionId: { not: session.id } }] } })) throw new HttpError(409, 'Este treino já está registrado nesse dia. Escolha outra data.');
        const delta = +new Date(data.localDate + 'T12:00:00Z') - +new Date(session.localDate + 'T12:00:00Z');
        if (!(session.prescription as { legacyStartUnknown?: boolean }).legacyStartUnknown) {
          const start = session.startedAt ? new Date(+session.startedAt + delta) : null;
          const end = session.endedAt ? new Date(+session.endedAt + delta) : null;
          const latest = end ?? start;
          if (latest && +latest > now()) throw new HttpError(400, 'Não registre uma atividade futura.');
          Object.assign(changes, { startedAt: start, endedAt: end });
        }
        await tx.workoutCompletion.updateMany({ where: { sessionId: session.id }, data: { completedOn: data.localDate } });
        if (session.planId) {
          const plan = await tx.workoutPlan.findUnique({ where: { id: session.planId } });
          if (plan) {
            await tx.workoutPlan.update({ where: { id: plan.id }, data: { sequenceState: { nextWorkoutId: '', processed: [], cycles: 0 }, updatedAt: plan.updatedAt } });
            await reconcileSequence(tx, plan.id, localTrainingDate(now()));
          }
        }
      }
      if (!session.workoutId) {
        const delta = data.localDate ? +new Date(data.localDate + 'T12:00:00Z') - +new Date(session.localDate + 'T12:00:00Z') : 0;
        const start = data.startedAt ? new Date(data.startedAt) : new Date(+session.startedAt! + delta);
        const duration = data.durationSeconds ?? session.durationSeconds!;
        if (data.localDate && localTrainingDate(start) !== data.localDate) throw new HttpError(400, 'Confira a data e o horário da atividade.');
        if (+start + duration * 1000 > now()) throw new HttpError(400, 'Não registre uma atividade futura.');
        Object.assign(changes, { startedAt: start, localDate: localTrainingDate(start), durationSeconds: duration, endedAt: new Date(+start + duration * 1000) });
      }
      const updated = await tx.trainingSession.update({ where: { id: session.id }, data: changes });
      await tx.socialPost.updateMany({ where: { sessionId: session.id, authorId: account(res), deletedAt: null }, data: { activityDate: updated.localDate, activityName: updated.name, modality: updated.modality } });
      return updated;
    });
    res.json(serialize(result));
  });
  router.delete('/me/training-sessions/:id', async (req, res) => {
    const data = z.object({ confirm: z.literal(true), deleteFromFeed: z.boolean().default(false) }).strict().parse(req.body);
    await db.$transaction(tx => removeCalendarSession(tx, String(req.params.id), account(res), data.deleteFromFeed, new Date(now())));
    res.json({ ok: true });
  });
  router.get('/me/training-sessions/:id', async (req, res) => {
    const session = await ownedSession(db, String(req.params.id), account(res));
    const completion = await db.workoutCompletion.findUnique({ where: { sessionId: session.id },select: { sessionSnapshot: true,feedbacks: { select: { comment: true } } } });
    const comment = [...new Set([session.comment,...(completion?.feedbacks.map(f => f.comment) ?? [])].filter(Boolean))].join('\n');
    const publications = await db.socialPost.findMany({ where: { sessionId: session.id, authorId: account(res), published: true, deletedAt: null }, select: { id: true, caption: true }, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] });
    res.json({ ...serialize(session),comment,editableComment: session.comment,publications,sessionSnapshot: completion?.sessionSnapshot ?? completionSnapshot(snapshotItems(session), session.localDate) });
  });
  router.get('/me/workout-calendar', async (req, res) => {
    const month = calendarMonthSchema.parse(req.query.month), range = monthRange(month), accountId = account(res);
    const sessions = await db.trainingSession.findMany({ where: { accountId, status: 'COMPLETED', localDate: { gte: range.start, lte: range.end } }, select: { id: true, localDate: true, modality: true, photos: { select: photoSelect } } });
    const legacy = await db.workoutCompletion.findMany({ where: { sessionId: null, completedOn: { gte: range.start, lte: range.end }, workout: { plan: { student: { accountId } } } }, select: { completedOn: true } });
    const days = new Map<string, { date: string; count: number; photos: ReturnType<typeof photoLinks>[]; totalPhotos: number }>();
    for (const record of [...sessions.map(s => ({ date: s.localDate, photos: s.photos })), ...legacy.map(s => ({ date: s.completedOn, photos: [] }))]) {
      const day = days.get(record.date) ?? { date: record.date, count: 0, photos: [], totalPhotos: 0 }; day.count++; day.totalPhotos += record.photos.length; day.photos.push(...record.photos.slice(0, Math.max(0, 3 - day.photos.length)).map(p => photoLinks(p.id))); days.set(record.date, day);
    }
    res.json({ month, days: [...days.values()].sort((a,b) => a.date.localeCompare(b.date)), total: sessions.length + legacy.length });
  });
  router.get('/me/workout-calendar/day', async (req, res) => {
    const date = z.iso.date().parse(req.query.date), accountId = account(res);
    const sessions = await db.trainingSession.findMany({ where: { accountId, status: 'COMPLETED', localDate: date }, include: { photos: { select: photoSelect } }, orderBy: { startedAt: 'asc' } });
    const legacy = await db.workoutCompletion.findMany({ where: { completedOn: date, sessionId: null, workout: { plan: { student: { accountId } } } }, include: { workout: { select: { name: true, planId: true } }, feedbacks: { select: { comment: true } } }, orderBy: { createdAt: 'asc' } });
    res.json([...sessions.map(serialize), ...legacy.map(c => ({ id: c.id, legacy: true, name: c.workout.name, modality: 'Musculação', localDate: c.completedOn, startedAt: null, endedAt: c.createdAt, durationSeconds: null, photos: [], comment: c.feedbacks.map(f => f.comment).join('\n'), sessionSnapshot: c.sessionSnapshot, loads: c.loads }))]);
  });
  const jpeg = z.string().startsWith('data:image/jpeg;base64,').max(350000);
  router.post('/me/training-sessions/:id/photos', async (req, res) => {
    const data = z.object({ requestId: z.string().min(8).max(100), image: jpeg, thumbnail: jpeg.max(35000) }).strict().parse(req.body);
    const image = Buffer.from(data.image.slice(23), 'base64'), thumbnail = Buffer.from(data.thumbnail.slice(23), 'base64');
    if (!validWorkoutJpeg(image) || !validWorkoutJpeg(thumbnail)) throw new HttpError(400, 'Fotografia inválida.');
    const dimensions = workoutJpegDimensions(thumbnail);
    if (!dimensions || dimensions.width > 256 || dimensions.height > 256) throw new HttpError(400, 'Envie uma miniatura reduzida de até 256 pixels.');
    const result = await db.$transaction(async tx => {
      const session = await ownedSession(tx, String(req.params.id), account(res));
      if (session.status !== 'COMPLETED') throw new HttpError(409, 'Finalize o treino antes de enviar a fotografia.');
      if ((session.photos.length >= 12) && !await tx.trainingSessionPhoto.findUnique({ where: { sessionId_requestId: { sessionId: session.id, requestId: data.requestId } } })) throw new HttpError(400, 'Limite de 12 fotografias por sessão.');
      return tx.trainingSessionPhoto.upsert({ where: { sessionId_requestId: { sessionId: session.id, requestId: data.requestId } }, create: { sessionId: session.id, requestId: data.requestId, image, thumbnail }, update: {}, select: photoSelect });
    });
    res.json(photoLinks(result.id));
  });
  router.get('/me/session-photos/:id', async (req, res) => {
    const small = req.query.thumbnail === '1';
    const photo = await db.trainingSessionPhoto.findFirst({ where: { id: String(req.params.id), session: { accountId: account(res) } }, select: { image: !small, thumbnail: small } });
    if (!photo) throw new HttpError(404, 'Fotografia não encontrada');
    res.setHeader('Content-Type', 'image/jpeg'); res.setHeader('Cache-Control', 'private, no-store'); res.send(Buffer.from((small ? photo.thumbnail : photo.image) as Uint8Array));
  });
  router.delete('/me/session-photos/:id', async (req, res) => { const result = await db.trainingSessionPhoto.deleteMany({ where: { id: String(req.params.id), session: { accountId: account(res) } } }); if (!result.count) throw new HttpError(404, 'Fotografia não encontrada'); res.json({ ok: true }); });
  return router;
}
