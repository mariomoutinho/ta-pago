import { orderSchema, ordered } from "./workout-order";
import { matchesExerciseSearch } from '../shared/exercise-search';
import { validateVideoOwner } from "./exercise-media";
import { validExerciseGroups } from "../shared/workout-groups";
import { Router } from "express";
import { createHash } from "node:crypto";
import { importWorkoutsSchema, copyPreparedWorkout, workoutSchema, studentLoadsSchema } from "../shared/workouts";
import { validateGroupPost } from './groups';
import { validWorkoutJpeg } from '../shared/workout-photo';
import type { Db } from "./db";
import { DbNull } from "@prisma/client/runtime/client";
import { HttpError } from "./evaluations";
import { exerciseSchema, exerciseFavoriteSchema, planSchema, workoutFeedbackSchema, prescriptionPresetSchema } from "../shared/workouts";
import { brazilToday } from "../shared/notifications";
import exerciseCatalog from "../shared/exercise-catalog.json";
import { buildLoadHistory } from '../shared/load-evolution';
import type { Prescription, WorkoutData } from '../shared/workouts';
import { editorPreferencesSchema } from '../shared/training-methods';

export const planInclude = {
  workouts: {
    where: { deletedAt: null },
    orderBy: { orderIndex: "asc" as const },
    include: {
      feedbacks: { orderBy: { createdAt: "desc" as const }, select: { id: true, comment: true, photo:true,groupId:true,completionId:true,createdAt: true } },
      completions: { orderBy: { completedOn: "desc" as const }, take: 30, select: { id: true, completedOn: true, createdAt: true } },
      _count: { select: { completions: true } },
      exercises: {
        where: { deletedAt: null },
        orderBy: { orderIndex: "asc" as const },
        include: { exercise: true, alternativeExercise: true },
      },
    },
  },
};
export function workoutRoutes(db: Db, notify?: (owner:string)=>Promise<unknown>) {
  const router = Router();
  router.get('/editor-preferences', async (_req, res) => {
    if (res.locals.user.role === 'student') throw new HttpError(403, 'Área profissional');
    const user = await db.user.findUniqueOrThrow({ where: { id: res.locals.user.id } });
    res.json(editorPreferencesSchema.parse(user.editorPreferences ?? {}));
  });
  router.put('/editor-preferences', async (req, res) => {
    if (res.locals.user.role === 'student') throw new HttpError(403, 'Área profissional');
    const data = editorPreferencesSchema.parse(req.body);
    await db.user.update({ where: { id: res.locals.user.id }, data: { editorPreferences: data } }); res.json(data);
  });
  const loadPrescription = (item: { series: unknown; load: number | null }) => createHash('sha256').update(JSON.stringify([item.series,item.load])).digest('hex');
  const progressPrescription=(item:{series:unknown;sets:number|null;exerciseId:string;combination?:unknown;dropSet?:unknown;groupCompletionMode?:string|null})=>createHash('sha256').update(JSON.stringify([item.series,item.sets,item.exerciseId,...(item.combination||item.dropSet?[item.combination??null,item.dropSet??null]:[]),...(item.groupCompletionMode?[item.groupCompletionMode]:[])])).digest('hex');
  router.put('/me/workout-exercises/:id/loads', async (req,res) => {
    if(res.locals.user.role!=='student')throw new HttpError(403,'Acesso do aluno');
    const data=studentLoadsSchema.parse(req.body);
    const saved=await db.$transaction(async tx=>{
      const item=await tx.workoutExercise.findFirst({where:{id:String(req.params.id),deletedAt:null,workout:{deletedAt:null,plan:{publishedAt:{not:null},status:'ativo',student:{accountId:res.locals.user.id,linkStatus:'active'}}}},include:{workout:{include:{plan:true}}}});
      if(!item)throw new HttpError(404,'Prescrição não encontrada');
      if(item.workout.plan.revision!==data.revision)throw new HttpError(409,'O professor atualizou o treino. Abra novamente antes de salvar.');
      if(data.loads.length!==Math.max(1,(item.series as unknown[]).length))throw new HttpError(400,'Quantidade de cargas inválida');
      const old=item.studentLoads as Prescription['studentLoads'];
      const alt=data.performedExerciseId&&data.performedExerciseId!==item.exerciseId;
      if(alt&&data.performedExerciseId!==item.alternativeExerciseId)throw new HttpError(400,'Alternativa não autorizada');
      const value=alt?{prescription:loadPrescription(item),date:brazilToday(),loads:old?.prescription===loadPrescription(item)?old.loads:[],alternative:{exerciseId:data.performedExerciseId!,prescription:JSON.stringify(item.alternativeConfiguration??null),loads:data.loads}}:{prescription:loadPrescription(item),date:brazilToday(),loads:data.loads,...(old?.alternative?{alternative:old.alternative}:{})};
      await tx.workoutExercise.update({where:{id:item.id},data:{studentLoads:value}});return value;
    });res.json(saved);
  });
  router.get("/me/workout-plans", async (_req, res) => {
    if (res.locals.user.role !== "student")
      throw new HttpError(403, "Acesso do aluno");
    const plans=await db.workoutPlan.findMany({
        where: {
          student: { accountId: res.locals.user.id },
          publishedAt: { not: null },
          status: "ativo",
        },
        include: {
          ...planInclude,
          student: {
            select: { name: true, linkStatus: true, personal: { select: { name: true } } },
          },
        },
        orderBy: { startsAt: "desc" },
      });
    for(const plan of plans)for(const workout of plan.workouts)for(const item of workout.exercises){
      const saved=item.studentLoads as {prescription?:string}|null;
      if(saved?.prescription!==loadPrescription(item))item.studentLoads=null;
      const progress=item.studentProgress as {date?:string;prescription?:string}|null;
      if(progress?.date!==brazilToday()||progress?.prescription!==progressPrescription(item))item.studentProgress=null;
    }
    res.json(plans.map(plan=>({...plan,workouts:plan.workouts.map(workout=>({...workout,executionSummary:{count:workout._count.completions,lastDate:workout.completions[0]?.completedOn??null}}))})));
  });
  router.get('/me/workouts/:id/load-history',async(req,res)=>{
    if(res.locals.user.role!=='student')throw new HttpError(403,'Acesso do aluno');
    const workout=await db.workout.findFirst({where:{id:String(req.params.id),deletedAt:null,plan:{publishedAt:{not:null},status:{in:['ativo','arquivado']},student:{accountId:res.locals.user.id}}},include:{exercises:{where:{deletedAt:null},orderBy:{orderIndex:'asc'},include:{exercise:true}}}});
    if(!workout)throw new HttpError(404,'Treino não encontrado');
    const sessions=await db.workoutCompletion.findMany({where:{workoutId:workout.id},select:{id:true,completedOn:true,loads:true},orderBy:[{completedOn:'asc'},{createdAt:'asc'},{id:'asc'}]});
    res.json(buildLoadHistory(workout as unknown as WorkoutData,sessions));
  });
  router.get('/me/workouts/:id/sessions',async(req,res)=>{
    if(res.locals.user.role!=='student')throw new HttpError(403,'Acesso do aluno');
    const workout=await db.workout.findFirst({where:{id:String(req.params.id),deletedAt:null,plan:{publishedAt:{not:null},status:{in:['ativo','arquivado']},student:{accountId:res.locals.user.id}}},select:{id:true}});
    if(!workout)throw new HttpError(404,'Treino não encontrado');
    const records = await db.workoutCompletion.findMany({where:{workoutId:workout.id},orderBy:[{completedOn:'desc'},{createdAt:'desc'},{id:'desc'}],select:{id:true,completedOn:true,createdAt:true,loads:true,sessionSnapshot:true,trainingSession:{select:{id:true,name:true,modality:true,startedAt:true,endedAt:true,durationSeconds:true,prescription:true,photos:{select:{id:true}}}},feedbacks:{orderBy:{createdAt:'asc'},select:{id:true,comment:true,createdAt:true}}}});
    res.json(records.map(record => ({ ...record, trainingSession: record.trainingSession ? { ...record.trainingSession,prescription:undefined,startedAt:(record.trainingSession.prescription as any)?.legacyStartUnknown ? null : record.trainingSession.startedAt,photos: record.trainingSession.photos.map(p => ({ id: p.id,url: `/api/me/session-photos/${p.id}`,thumbnail: `/api/me/session-photos/${p.id}?thumbnail=1` })) } : null })));
  });
  router.post("/me/workouts/:id/feedbacks", async (req, res) => {
    if (res.locals.user.role !== "student")
      throw new HttpError(403, "Somente o aluno pode enviar feedback");
    const data = workoutFeedbackSchema.parse(req.body);
    if(data.photo&&!validWorkoutJpeg(Buffer.from(data.photo.slice(23),'base64')))throw new HttpError(400,'Foto inválida');
    const result = await db.$transaction(async (tx) => {
      const workout = await tx.workout.findFirst({
        where: {
          id: String(req.params.id), deletedAt: null,
          plan: {
            publishedAt: { not: null }, status: "ativo",
            student: { accountId: res.locals.user.id, linkStatus: "active" },
          },
        },
        select:{id:true,plan:{select:{student:{select:{personalId:true}}}}},
      });
      if (!workout) throw new HttpError(404, "Treino indisponível para feedback");
      if(data.completionId && !await tx.workoutCompletion.findFirst({where:{id:data.completionId,workoutId:workout.id}}))throw new HttpError(400,'Sessão de treino inválida');
      if(data.groupId)await validateGroupPost(tx,data.groupId,res.locals.user.id,workout.plan.student.personalId);
      const existing=await tx.workoutFeedback.findUnique({where:{workoutId_requestId:{workoutId:workout.id,requestId:data.requestId}}});
      const feedback=await tx.workoutFeedback.upsert({
        where: { workoutId_requestId: { workoutId: workout.id, requestId: data.requestId } },
        create: { workoutId: workout.id, ...data }, update: {},
        select: { id: true, comment: true, photo:true,groupId:true,completionId:true,createdAt: true },
      });
      return {feedback,owner:workout.plan.student.personalId,created:!existing};
    });
    res.status(201).json(result.feedback);
    if(result.created&&notify)void notify(result.owner).catch(()=>console.error("Falha ao enviar novidade"));
  });
  // Aplicar o guard apenas às rotas deste módulo, sem interceptar as demais APIs.
  router.use(
    ["/prescription-presets", "/exercises", "/workout-plans", "/students/:studentId/workout-plans"],
    (_req, res, next) => {
      if (res.locals.user.role !== "personal")
        throw new HttpError(403, "Acesso exclusivo do personal");
      next();
    },
  );
  router.get("/prescription-presets", async (_req, res) => {
    res.json(await db.prescriptionPreset.findMany({ where: { ownerId: res.locals.user.id }, orderBy: { createdAt: "desc" } }));
  });
  router.post("/prescription-presets", async (req, res) => {
    const data = prescriptionPresetSchema.parse(req.body);
    const ownerId = res.locals.user.id;
    const presets = await db.prescriptionPreset.findMany({ where: { ownerId } });
    const duplicate = presets.find(p => p.name === data.name && JSON.stringify(p.series) === JSON.stringify(data.series) && JSON.stringify(p.configuration) === JSON.stringify(data.configuration));
    if (duplicate) { res.json(duplicate); return; }
    const { configuration, ...fields } = data;
    res.status(201).json(await db.prescriptionPreset.create({ data: { ...fields, ...(configuration ? { configuration } : {}), ownerId } }));
  });
  router.put("/prescription-presets/:id", async (req, res) => {
    const { configuration, ...data } = prescriptionPresetSchema.parse(req.body);
    const result = await db.prescriptionPreset.updateMany({ where: { id: String(req.params.id), ownerId: res.locals.user.id }, data: { ...data, configuration: configuration ?? DbNull } });
    if (!result.count) throw new HttpError(404, "Preset não encontrado");
    res.json({ ok: true });
  });
  router.delete("/prescription-presets/:id", async (req, res) => {
    const result = await db.prescriptionPreset.deleteMany({ where: { id: String(req.params.id), ownerId: res.locals.user.id } });
    if (!result.count) throw new HttpError(404, "Preset não encontrado");
    res.json({ ok: true });
  });
  const ensureExerciseCatalog = async (ownerId: string) => {
    return await db.$transaction(async tx => {
      const existing = await tx.exercise.findMany({ where: { ownerId }, select: { name: true } });
      const names = new Set(existing.map(e => e.name.trim().toLowerCase()));
      let count = 0;
      for (const entry of exerciseCatalog) {
        if (names.has(entry.name.toLowerCase())) continue;
        const id = createHash("sha256").update(ownerId + ":exercise-catalog-v1:" + entry.name).digest("hex");
        const found = await tx.exercise.findUnique({ where: { id } });
        if (found) continue;
        await tx.exercise.upsert({ where: { id }, create: { ...exerciseSchema.parse(entry), id, ownerId }, update: {} });
        count++;
      }
      return count;
    });
  };
  router.get("/exercises", async (req, res) => {
    await ensureExerciseCatalog(res.locals.user.id);
    const query = (key: string) =>
      typeof req.query[key] === "string"
        ? String(req.query[key]).slice(0, 160)
        : "";
    const exercises = await db.exercise.findMany({
        where: {
          ownerId: res.locals.user.id,
          ...(query("favorite") === "true" ? { favorite: true } : {}),
          ...(query("muscleGroup")
            ? { muscleGroup: query("muscleGroup") }
            : {}),
          ...(query("category") ? { category: query("category") } : {}),
        },
        orderBy: { name: "asc" },
      });
    const search = query('q');
    res.json(exercises.filter(exercise => matchesExerciseSearch(exercise.name, search)));
  });
  router.post("/exercises/catalog", async (_req, res) => {
    res.json({ added: await ensureExerciseCatalog(res.locals.user.id) });
  });
  router.post("/exercises", async (req, res) => {
    const data = exerciseSchema.parse(req.body);
    validateVideoOwner(data.videoUrl, res.locals.user.id);
    res
      .status(201)
      .json(
        await db.exercise.create({
          data: {
            ...data,
            ownerId: res.locals.user.id,
          },
        }),
      );
  });
  router.put("/exercises/:id/favorite", async (req, res) => {
    const data = exerciseFavoriteSchema.parse(req.body);
    const result = await db.exercise.updateMany({
      where: { id: String(req.params.id), ownerId: res.locals.user.id }, data,
    });
    if (!result.count) throw new HttpError(404, "Exercício não encontrado");
    res.json(await db.exercise.findUnique({ where: { id: String(req.params.id) } }));
  });
  router.put("/exercises/:id", async (req, res) => {
    const data = exerciseSchema.parse(req.body);
    validateVideoOwner(data.videoUrl, res.locals.user.id);
    const result = await db.exercise.updateMany({
      where: { id: String(req.params.id), ownerId: res.locals.user.id },
      data,
    });
    if (!result.count) throw new HttpError(404, "Exercício não encontrado");
    res.json(
      await db.exercise.findUnique({ where: { id: String(req.params.id) } }),
    );
  });
  router.get("/students/:studentId/workout-plans", async (req, res) => {
    const studentId = String(req.params.studentId);
    const student = await db.student.findFirst({
      where: {
        id: studentId,
        personalId: res.locals.user.id,
        linkStatus: { not: "ended" },
      },
    });
    if (!student) throw new HttpError(404, "Aluno não encontrado");
    res.json(
      await db.workoutPlan.findMany({
        where: { studentId, status: { not: 'excluido' } },
        include: planInclude,
        orderBy: { startsAt: "desc" },
      }),
    );
  });
  async function save(
    body: unknown,
    ownerId: string,
    studentId?: string,
    id?: string,
  ) {
    const { workouts, revision, ...data } = planSchema.parse(body);
    return db.$transaction(async (tx) => {
      const existing = id
        ? await tx.workoutPlan.findFirst({
            where: {
              id,
              status: { not: 'excluido' },
              student: { personalId: ownerId, linkStatus: { not: "ended" } },
            },
            include: planInclude,
          })
        : null;
      if (id && !existing) throw new HttpError(404, "Plano não encontrado");
      const student = await tx.student.findFirst({
        where: {
          id: existing?.studentId ?? studentId,
          personalId: ownerId,
          linkStatus: { not: "ended" },
        },
      });
      if (!student) throw new HttpError(404, "Aluno não encontrado");
      if (existing && revision !== existing.revision)
        throw new HttpError(
          409,
          "Plano atualizado em outra sessão. Feche e abra novamente antes de editar.",
        );
      if (existing?.publishedAt && data.status === "rascunho")
        throw new HttpError(
          400,
          "Arquive um plano publicado para preservar o histórico",
        );
      for (const w of workouts) {
        const old = existing?.workouts.find((x) => x.id === w.id);
        if (w.id && !old) throw new HttpError(400, "Treino inválido");
        for (const e of w.exercises) {
          const previous = old?.exercises.find((x) => x.id === e.id);
          if (e.id && !previous)
            throw new HttpError(400, "Prescrição inválida");
          if (e.alternativeExerciseId) {
            const alternative = await tx.exercise.findFirst({ where: { id: e.alternativeExerciseId, ownerId, status: "ativo" } });
            if (!alternative || alternative.id === e.exerciseId) throw new HttpError(400, "Alternativa indisponível");
          }
          const exercise = await tx.exercise.findFirst({
            where: { id: e.exerciseId, ownerId },
          });
          if (
            !exercise ||
            (exercise.status !== "ativo" &&
              previous?.exerciseId !== exercise.id)
          )
            throw new HttpError(400, "Exercício indisponível");
        }
      }
      const publishedAt =
        existing?.publishedAt ?? (data.status === "ativo" ? new Date() : null);
      const plan = existing
        ? await tx.workoutPlan.update({
            where: { id: existing.id, revision },
            data: { ...data, publishedAt, revision: { increment: 1 } },
          })
        : await tx.workoutPlan.create({
            data: { ...data, studentId: student.id, publishedAt },
          });
      const now = new Date();
      if (data.status === 'arquivado') await tx.trainingSession.updateMany({
        where: { planId: plan.id, activeKey: { not: null } },
        data: { status: 'ABANDONED', activeKey: null, endedAt: now },
      });
      // Remoções são lógicas; as relações e prescrições anteriores continuam íntegras.
      await tx.workout.updateMany({
        where: {
          planId: plan.id,
          deletedAt: null,
          id: { notIn: workouts.flatMap((w) => (w.id ? [w.id] : [])) },
        },
        data: { deletedAt: now },
      });
      for (const [orderIndex, w] of workouts.entries()) {
        const { id: workoutId, exercises, ...fields } = w;
        const workout = workoutId
          ? await tx.workout.update({
              where: { id: workoutId },
              data: { ...fields, orderIndex },
            })
          : await tx.workout.create({
              data: { ...fields, orderIndex, planId: plan.id },
            });
        await tx.workoutExercise.updateMany({
          where: {
            workoutId: workout.id,
            deletedAt: null,
            id: { notIn: exercises.flatMap((e) => (e.id ? [e.id] : [])) },
          },
          data: { deletedAt: now },
        });
        for (const [position, e] of exercises.entries()) {
          const { id: prescriptionId, clientId: _clientId, ...fields } = e;
          if (prescriptionId)
            await tx.workoutExercise.update({
              where: { id: prescriptionId },
              data: { ...fields, alternativeConfiguration: fields.alternativeConfiguration ?? DbNull, combination: fields.combination ?? DbNull, dropSet: fields.dropSet ?? DbNull, groupId: fields.groupId ?? null, groupCompletionMode: fields.groupCompletionMode ?? null, orderIndex: position },
            });
          else
            await tx.workoutExercise.create({
              data: { ...fields, alternativeConfiguration: fields.alternativeConfiguration ?? DbNull, combination: fields.combination ?? DbNull, dropSet: fields.dropSet ?? DbNull, groupId: fields.groupId ?? null, groupCompletionMode: fields.groupCompletionMode ?? null, orderIndex: position, workoutId: workout.id },
            });
        }
      }
      return tx.workoutPlan.findUniqueOrThrow({
        where: { id: plan.id },
        include: planInclude,
      });
    });
  }
  router.post("/students/:studentId/workout-plans", async (req, res) => {
    res
      .status(201)
      .json(
        await save(req.body, res.locals.user.id, String(req.params.studentId)),
      );
  });
  router.put("/workout-plans/:id/workouts/:workoutId/order", async (req, res) => {
    const { revision, ids } = orderSchema.parse(req.body);
    const result = await db.$transaction(async tx => {
      const plan = await tx.workoutPlan.findFirst({ where: { id: String(req.params.id), status: { not: 'excluido' }, student: { personalId: res.locals.user.id, linkStatus: { not: "ended" } } }, include: planInclude });
      if (!plan) throw new HttpError(404, "Plano não encontrado");
      if (plan.revision !== revision) throw new HttpError(409, "Plano atualizado em outra sessão. Abra novamente.");
      const workout = plan.workouts.find(w => w.id === String(req.params.workoutId));
      if (!workout) throw new HttpError(404, "Treino não encontrado");
      const exercises = ordered(workout.exercises, ids, item => item.id);
      if (!validExerciseGroups(exercises)) throw new HttpError(400, "Mova o bloco combinado inteiro");
      await tx.workoutPlan.update({ where: { id: plan.id, revision }, data: { revision: { increment: 1 } } });
      for (const [orderIndex, item] of exercises.entries()) await tx.workoutExercise.update({ where: { id: item.id }, data: { orderIndex } });
      return { revision: revision + 1 };
    });
    res.json(result);
  });
  router.post('/workout-plans/:id/import',async(req,res)=>{
    const data=importWorkoutsSchema.parse(req.body),ownerId=res.locals.user.id;
    const plan=await db.workoutPlan.findFirst({where:{id:String(req.params.id),status:{not:'excluido'},student:{personalId:ownerId,linkStatus:{not:'ended'}}},include:planInclude});
    if(!plan)throw new HttpError(404,'Rotina não encontrada');
    if(plan.revision!==data.revision)throw new HttpError(409,'Rotina atualizada. Abra novamente antes de importar.');
    const models=await db.workoutTemplate.findMany({where:{ownerId,id:{in:data.items.map(item=>item.id)}}});
    const copies=data.items.map(item=>{const model=models.find(model=>model.id===item.id);if(!model)throw new HttpError(404,'Modelo indisponível');if(model.revision!==item.revision)throw new HttpError(409,'Modelo atualizado. Abra novamente o catálogo.');const copy=copyPreparedWorkout(workoutSchema.parse(model));if(!copy.exercises.length)throw new HttpError(400,'O modelo precisa ter exercícios.');return {...copy,name:item.name??copy.name};});
    res.json(await save({...plan,workouts:[...plan.workouts,...copies]},ownerId,undefined,plan.id));
  });
  router.put("/workout-plans/:id", async (req, res) => {
    res.json(
      await save(
        req.body,
        res.locals.user.id,
        undefined,
        String(req.params.id),
      ),
    );
  });
  router.delete('/workout-plans/:id', async (req, res) => {
    if (Object.keys(req.body ?? {}).some(key => key !== 'revision')) throw new HttpError(400, 'Informe somente a revisão da rotina');
    await db.$transaction(async tx => {
      const plan = await tx.workoutPlan.findFirst({ where: { id: String(req.params.id), status: { not: 'excluido' }, student: { personalId: res.locals.user.id, linkStatus: { not: 'ended' } } } });
      if (!plan) throw new HttpError(404, 'Rotina não encontrada');
      if (plan.revision !== req.body?.revision) throw new HttpError(409, 'Rotina atualizada em outra sessão. Abra novamente antes de excluir.');
      // Exclusão lógica: mantém conclusões, sessões, fotos e publicações vinculadas.
      await tx.workoutPlan.update({ where: { id: plan.id, revision: plan.revision }, data: { status: 'excluido', revision: { increment: 1 } } });
      await tx.trainingSession.updateMany({ where: { planId: plan.id, activeKey: { not: null } }, data: { status: 'ABANDONED', activeKey: null, endedAt: new Date() } });
    });
    res.json({ ok: true });
  });
  return router;
}
