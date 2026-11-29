import { orderSchema, ordered } from "./workout-order";
import { validateVideoOwner } from "./exercise-media";
import { validExerciseGroups } from "../shared/workout-groups";
import { Router } from "express";
import { createHash } from "node:crypto";
import { studentLoadsSchema, studentProgressSchema, executionCommandSchema } from "../shared/workouts";
import { prescribedSets } from '../shared/workout-progress';
import { validateGroupPost } from './groups';
import { validWorkoutJpeg } from '../shared/workout-photo';
import type { Db } from "./db";
import { DbNull } from "@prisma/client/runtime/client";
import { HttpError } from "./evaluations";
import { exerciseSchema, exerciseFavoriteSchema, planSchema, workoutFeedbackSchema, prescriptionPresetSchema } from "../shared/workouts";
import { brazilToday } from "../shared/notifications";
import exerciseCatalog from "../shared/exercise-catalog.json";
import { calendarMonthSchema, monthRange } from "../shared/student-calendar";
import { buildLoadHistory, captureLoadSamples, completionLoads } from '../shared/load-evolution';
import type { Prescription, WorkoutData } from '../shared/workouts';
import { completionSnapshot } from '../shared/workout-sessions';
import { transitionExecution } from '../shared/student-execution';
import { exerciseFinished } from '../shared/workout-progress';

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
export function workoutRoutes(db: Db, notify?: (owner:string)=>Promise<unknown>, executionNow = Date.now) {
  const router = Router();
  router.get('/me/workout-calendar', async (req,res) => {
    if(res.locals.user.role!=='student')throw new HttpError(403,'Acesso do aluno');
    const month=calendarMonthSchema.parse(req.query.month),range=monthRange(month);
    const records=await db.workoutCompletion.groupBy({by:['completedOn'],where:{completedOn:{gte:range.start,lte:range.end},workout:{plan:{student:{accountId:res.locals.user.id}}}},_count:{id:true},orderBy:{completedOn:'asc'}});
    const days=records.map(record=>({date:record.completedOn,count:record._count.id}));
    res.json({month,days,total:days.reduce((sum,day)=>sum+day.count,0)});
  });
  const loadPrescription = (item: { series: unknown; load: number | null }) => createHash('sha256').update(JSON.stringify([item.series,item.load])).digest('hex');
  const progressPrescription=(item:{series:unknown;sets:number|null;exerciseId:string})=>createHash('sha256').update(JSON.stringify([item.series,item.sets,item.exerciseId])).digest('hex');
  const currentProgress = (item: { studentProgress: unknown; series: unknown; sets: number | null; exerciseId: string }) => {
    const value = item.studentProgress as Prescription['studentProgress'];
    return value?.date === brazilToday() && value.prescription === progressPrescription(item) ? value : null;
  };
  router.get('/me/workouts/:id/execution', async(req,res)=>{
    if(res.locals.user.role!=='student')throw new HttpError(403,'Acesso do aluno');
    const workout = await db.workout.findFirst({where:{id:String(req.params.id),deletedAt:null,plan:{publishedAt:{not:null},status:{in:['ativo','arquivado']},student:{accountId:res.locals.user.id}}}});
    if(!workout)throw new HttpError(404,'Treino não encontrado');
    const items = await db.workoutExercise.findMany({where:{deletedAt:null,workout:{deletedAt:null,plan:{student:{accountId:res.locals.user.id}}}},include:{workout:{select:{planId:true,plan:{select:{status:true,publishedAt:true,student:{select:{linkStatus:true}}}}}}}});
    const active = items.find(item=>item.workout.plan.status==='ativo'&&!!item.workout.plan.publishedAt&&item.workout.plan.student.linkStatus==='active'&&!!currentProgress(item)?.pending);
    const completed = !!await db.workoutCompletion.findUnique({where:{workoutId_completedOn:{workoutId:workout.id,completedOn:brazilToday()}}});
    res.json({serverNow:executionNow(),completed,progress:Object.fromEntries(items.filter(item=>item.workoutId===workout.id).map(item=>[item.id,currentProgress(item)])),active:active?{workoutId:active.workoutId,planId:active.workout.planId,itemId:active.id,pending:currentProgress(active)!.pending}:null});
  });
  router.post('/me/workout-exercises/:id/execution', async(req,res)=>{
    if(res.locals.user.role!=='student')throw new HttpError(403,'Acesso do aluno');
    const command=executionCommandSchema.parse(req.body);
    res.json(await db.$transaction(async tx=>{
      const item=await tx.workoutExercise.findFirst({where:{id:String(req.params.id),deletedAt:null,workout:{deletedAt:null,plan:{status:'ativo',publishedAt:{not:null},student:{accountId:res.locals.user.id,linkStatus:'active'}}}},include:{workout:{include:{plan:true}}}});
      if(!item)throw new HttpError(404,'Prescrição não encontrada');
      if(item.workout.plan.revision!==command.revision)throw new HttpError(409,'Treino atualizado. Abra novamente.');
      if(await tx.workoutCompletion.findUnique({where:{workoutId_completedOn:{workoutId:item.workoutId,completedOn:brazilToday()}}}))throw new HttpError(409,'Sessão já finalizada. O histórico foi preservado.');
      const all=await tx.workoutExercise.findMany({where:{deletedAt:null,workout:{deletedAt:null,plan:{status:'ativo',publishedAt:{not:null},student:{accountId:res.locals.user.id,linkStatus:'active'}}}}});
      if(command.action==='start' && all.some(other=>other.id!==item.id && currentProgress(other)?.pending))throw new HttpError(409,'Há um descanso em outro exercício. Encerre ou cancele essa marcação primeiro.');
      const previous=currentProgress(item)??{date:brazilToday(),prescription:progressPrescription(item),completedSets:prescribedSets(item as any).map(()=>0),loadSamples:[],version:0};
      const saved=item.studentLoads as Prescription['studentLoads'];
      const loads=saved?.date===brazilToday()&&saved.prescription===loadPrescription(item)?saved.loads:[];
      const hasOther=all.some(other=>other.workoutId===item.workoutId&&other.id!==item.id&&!exerciseFinished(prescribedSets(other as any),currentProgress(other)?.completedSets??[]));
      try {
        const serverNow=executionNow(), progress=transitionExecution(item as unknown as Prescription,previous,command,serverNow,loads,hasOther);
        await tx.workoutExercise.update({where:{id:item.id},data:{studentProgress:progress}});
        return {progress,serverNow};
      } catch(error) { throw new HttpError(409,(error as Error).message); }
    }));
  });
  router.put('/me/workout-exercises/:id/progress',async(req,res)=>{
    if(res.locals.user.role!=='student')throw new HttpError(403,'Acesso do aluno');
    const data=studentProgressSchema.parse(req.body);
    res.json(await db.$transaction(async tx=>{
      const item=await tx.workoutExercise.findFirst({where:{id:String(req.params.id),deletedAt:null,workout:{deletedAt:null,plan:{status:'ativo',publishedAt:{not:null},student:{accountId:res.locals.user.id,linkStatus:'active'}}}},include:{workout:{include:{plan:true}}}});
      if(!item)throw new HttpError(404,'Prescrição não encontrada');
      if(item.workout.plan.revision!==data.revision)throw new HttpError(409,'Treino atualizado. Abra novamente.');
      const prescription=progressPrescription(item),date=brazilToday();const stored=item.studentProgress as NonNullable<Prescription['studentProgress']>|null;
      const old=stored?.date===date&&stored.prescription===prescription?stored:null;
      if(old?.pending)throw new HttpError(409,'Encerre ou cancele o descanso pendente primeiro.');
      if(await tx.workoutCompletion.findUnique({where:{workoutId_completedOn:{workoutId:item.workoutId,completedOn:date}}}))throw new HttpError(409,'Sessão já finalizada. O histórico foi preservado.');
      if((old?.version??0)!==data.version)throw new HttpError(409,'Progresso atualizado em outra sessão. Reabra o treino.');
      const sets=prescribedSets(item as any);
      if(sets.length!==data.completedSets.length||sets.some((total,i)=>data.completedSets[i]>total))throw new HttpError(400,'Quantidade de séries inválida');
      const saved=item.studentLoads as Prescription['studentLoads'];
      const loads=saved?.date===date && saved.prescription===loadPrescription(item) ? saved.loads : [];
      const value={prescription,date,completedSets:data.completedSets,version:data.version+1,
        loadSamples:captureLoadSamples(old?.completedSets??[],data.completedSets,old?.loadSamples??[],loads)};
      await tx.workoutExercise.update({where:{id:item.id},data:{studentProgress:value}});return value;
    }));
  });
  router.put('/me/workout-exercises/:id/loads', async (req,res) => {
    if(res.locals.user.role!=='student')throw new HttpError(403,'Acesso do aluno');
    const data=studentLoadsSchema.parse(req.body);
    const saved=await db.$transaction(async tx=>{
      const item=await tx.workoutExercise.findFirst({where:{id:String(req.params.id),deletedAt:null,workout:{deletedAt:null,plan:{publishedAt:{not:null},status:'ativo',student:{accountId:res.locals.user.id,linkStatus:'active'}}}},include:{workout:{include:{plan:true}}}});
      if(!item)throw new HttpError(404,'Prescrição não encontrada');
      if(item.workout.plan.revision!==data.revision)throw new HttpError(409,'O professor atualizou o treino. Abra novamente antes de salvar.');
      if(data.loads.length!==Math.max(1,(item.series as unknown[]).length))throw new HttpError(400,'Quantidade de cargas inválida');
      const value={prescription:loadPrescription(item),date:brazilToday(),loads:data.loads};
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
          status: { in: ["ativo", "arquivado"] },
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
    const sessions=await db.workoutCompletion.findMany({where:{workoutId:workout.id},select:{id:true,completedOn:true,loads:true},orderBy:{completedOn:'asc'}});
    res.json(buildLoadHistory(workout as unknown as WorkoutData,sessions));
  });
  router.get('/me/workouts/:id/sessions',async(req,res)=>{
    if(res.locals.user.role!=='student')throw new HttpError(403,'Acesso do aluno');
    const workout=await db.workout.findFirst({where:{id:String(req.params.id),deletedAt:null,plan:{publishedAt:{not:null},status:{in:['ativo','arquivado']},student:{accountId:res.locals.user.id}}},select:{id:true}});
    if(!workout)throw new HttpError(404,'Treino não encontrado');
    res.json(await db.workoutCompletion.findMany({where:{workoutId:workout.id},orderBy:{completedOn:'desc'},select:{id:true,completedOn:true,createdAt:true,loads:true,sessionSnapshot:true,feedbacks:{orderBy:{createdAt:'asc'},select:{id:true,comment:true,createdAt:true}}}}));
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
  router.post("/me/workouts/:id/completion",async(req,res)=>{
    if(res.locals.user.role!=="student")throw new HttpError(403,"Acesso exclusivo do aluno");
    const result=await db.$transaction(async tx=>{
      const workout=await tx.workout.findFirst({where:{id:String(req.params.id),deletedAt:null,plan:{publishedAt:{not:null},status:"ativo",student:{accountId:res.locals.user.id,linkStatus:"active"}}},select:{id:true,plan:{select:{student:{select:{personalId:true}}}}}});
      if(!workout)throw new HttpError(404,"Treino indisponível");
      const completedOn=brazilToday();
      const existing=await tx.workoutCompletion.findUnique({where:{workoutId_completedOn:{workoutId:workout.id,completedOn}}});
      const items=await tx.workoutExercise.findMany({where:{workoutId:workout.id,deletedAt:null},include:{exercise:true}});
      const valid=items.map(item=>({...item,studentProgress:(item.studentProgress as Prescription['studentProgress'])?.prescription===progressPrescription(item)?item.studentProgress:null}));
      if(valid.some(item=>(item.studentProgress as Prescription['studentProgress'])?.date===completedOn&&(item.studentProgress as Prescription['studentProgress'])?.pending))throw new HttpError(409,'Há uma série pendente de confirmação.');
      const loads=completionLoads(valid as unknown as Prescription[],completedOn);
      const sessionSnapshot=completionSnapshot(valid as unknown as Prescription[],completedOn);
      const completion=await tx.workoutCompletion.upsert({where:{workoutId_completedOn:{workoutId:workout.id,completedOn}},create:{workoutId:workout.id,completedOn,loads,sessionSnapshot},update:{}});
      return {completion,owner:workout.plan.student.personalId,created:!existing};
    });
    res.status(201).json(result.completion);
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
    res.json(
      await db.exercise.findMany({
        where: {
          ownerId: res.locals.user.id,
          ...(query("favorite") === "true" ? { favorite: true } : {}),
          ...(query("q") ? { name: { contains: query("q") } } : {}),
          ...(query("muscleGroup")
            ? { muscleGroup: query("muscleGroup") }
            : {}),
          ...(query("category") ? { category: query("category") } : {}),
        },
        orderBy: { name: "asc" },
      }),
    );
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
        where: { studentId },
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
              data: { ...fields, groupId: fields.groupId ?? null, orderIndex: position },
            });
          else
            await tx.workoutExercise.create({
              data: { ...fields, groupId: fields.groupId ?? null, orderIndex: position, workoutId: workout.id },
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
      const plan = await tx.workoutPlan.findFirst({ where: { id: String(req.params.id), student: { personalId: res.locals.user.id, linkStatus: { not: "ended" } } }, include: planInclude });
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
  return router;
}
