import { z } from "zod";
import { dateSchema } from "./validation";
import { validExerciseGroups } from "./workout-groups";
import { combinationSchema, dropSetSchema, methodErrors } from './training-methods';
export { combinationSchema, dropSetSchema, editorPreferencesSchema } from './training-methods';
const text = z.string().trim().max(10000).default("");
const name = z.string().trim().min(1, "Informe o nome").max(160);
const url = z
  .union([
    z.literal(""),
    z.url().refine((v) => /^https?:\/\//i.test(v), "Use URL http ou https"),
  ])
  .default("");
const number = z
  .number()
  .finite()
  .min(0, "Não use números negativos")
  .max(1000000)
  .nullable()
  .default(null);
export const exerciseSchema = z.object({
  name: z.string().trim().min(1, "Informe o nome do exercício").max(160),
  muscleGroup: z.string().trim().max(160).default(""),
  category: z.string().trim().min(1, "Informe a categoria do exercício: selecione na lista ou digite uma categoria").max(160),
  equipment: text,
  description: text,
  imageUrl: url,
  videoUrl: url,
  notes: text,
  status: z.enum(["ativo", "arquivado"]).default("ativo"),
});
export const exerciseFavoriteSchema = z.object({ favorite: z.boolean() });
export const seriesRowSchema = z.object({
  type: z.enum(["repetitions-load", "repetitions-load-time", "repetitions-time", "time-incline", "running", "notes", "cadence"]).optional(),
  sets: z.number().int().min(1).max(100),
  repetitions: z.string().trim().regex(/^(?:\d+(?:\s*[-–]\s*\d+)?)?$/, "Informe repetições como 15 ou 8-12"),
  load: number,
  restSeconds: number.refine(v => v === null || Number.isInteger(v)),
  durationSeconds: z.number().int().min(0).max(1000000).nullable().optional(),
  durationSecondsMax: z.number().int().min(0).max(1000000).nullable().optional(),
  incline: z.number().finite().min(0).max(1000000).nullable().optional(),
  distance: z.number().finite().min(0).max(1000000).nullable().optional(),
  speed: z.number().finite().min(0).max(1000000).nullable().optional(),
  notes: z.string().trim().max(10000).optional(),
  cadence: z.string().trim().max(10000).optional(),
}).superRefine((row, ctx) => {
  if (row.durationSecondsMax != null && (row.durationSeconds == null || row.durationSecondsMax < row.durationSeconds))
    ctx.addIssue({ code: "custom", path: ["durationSecondsMax"], message: "Informe o tempo como 30 ou uma faixa crescente, como 30-45" });
  if ((!row.type || row.type.startsWith("repetitions")) && !row.repetitions && !(row.type === 'repetitions-time' && (row.durationSeconds ?? 0) > 0))
    ctx.addIssue({ code: "custom", path: ["repetitions"], message: "Informe as repetições" });
});
export const seriesSchema = z.array(seriesRowSchema).min(1).max(50);
export const prescriptionSettingsSchema = z.object({
  sets: number, repetitions: z.string().trim().max(100).default(""), load: number,
  durationSeconds: number, restSeconds: number, rir: number, rpe: number,
  cadence: text, notes: text,
});
export const prescriptionPresetSchema = z.object({ name, series: z.array(seriesRowSchema).max(50), configuration: prescriptionSettingsSchema.nullable().default(null) });
export type SeriesRow = z.infer<typeof seriesRowSchema>;
export type PrescriptionPreset = z.infer<typeof prescriptionPresetSchema> & { id: string };
export const alternativeConfigurationSchema = z.object({
  instructions: text, custom: z.boolean().default(false), repetitions: z.string().trim().regex(/^(?:\d+(?:\s*[-–]\s*\d+)?)?$/).default(''),
  load: number, durationSeconds: number.refine(v=>v===null||Number.isInteger(v)),
}).strict();
export const prescriptionSchema = z.object({
  stage: z.enum(['preparation', 'warmup', 'main']).nullable().optional(),
  groupCompletionMode: z.enum(['individual', 'together']).nullable().optional(),
  combination: combinationSchema.nullable().optional(),
  dropSet: dropSetSchema.nullable().optional(),
  groupId: z.string().min(1).max(100).nullable().optional(),
  clientId: z.string().min(1).max(100).optional(),
  alternativeExerciseId: z.string().min(1).nullable().default(null),
  alternativeConfiguration: alternativeConfigurationSchema.nullable().optional(),
  series: z.array(seriesRowSchema).max(50).default([]),
  id: z.string().optional(),
  exerciseId: z.string().min(1),
  sets: number.refine(
    (v) => v === null || Number.isInteger(v),
    "Séries devem ser inteiras",
  ),
  repetitions: z
    .string()
    .trim()
    .max(100)
    .regex(/^(?:\d+(?:\s*[-–]\s*\d+)?)?$/, "Use repetições como 10 ou 8-12")
    .default(""),
  load: number,
  durationSeconds: number.refine((v) => v === null || Number.isInteger(v)),
  restSeconds: number.refine((v) => v === null || Number.isInteger(v)),
  rir: number.refine((v) => v === null || v <= 10),
  rpe: number.refine((v) => v === null || v <= 10),
  cadence: text,
  notes: text,
});
export const workoutSchema = z.object({
  id: z.string().optional(),
  name,
  subtitle: text,
  instructions: text,
  exercises: z.array(prescriptionSchema).max(100).refine(validExerciseGroups, "Mantenha os exercícios combinados juntos, em blocos de pelo menos dois").superRefine((items, ctx) => methodErrors(items).forEach(message => ctx.addIssue({ code: 'custom', message }))).default([]),
});
export const workoutTemplateSchema = workoutSchema.omit({ id: true }).extend({
  folderId: z.string().min(1).max(191).nullable().default(null),
  exercises: z.array(prescriptionSchema.omit({ id: true })).max(100).refine(validExerciseGroups, "Bloco combinado inválido").superRefine((items, ctx) => methodErrors(items).forEach(message => ctx.addIssue({ code: 'custom', message }))).default([]),
  revision: z.number().int().positive().optional(),
});
export const workoutFolderSchema = z.object({ name });
export const workoutFolderMoveSchema = z.object({ folderId: z.string().min(1).max(191).nullable(), revision: z.number().int().positive() });
export const catalogOrganizeSchema = z.object({
  action: z.enum(['move', 'reorder', 'delete']),
  folderId: z.string().min(1).max(191).nullable(),
  items: z.array(z.object({ id: z.string().min(1).max(191), revision: z.number().int().positive() }).strict()).min(1).max(2000),
}).strict();
export type WorkoutFolder = { id: string; name: string };
export type WorkoutTemplate = WorkoutData & { id: string; revision: number; folderId?: string | null; position?: number };
/** Copia somente a prescrição, sem IDs ou feedbacks do treino de origem. */
export function copyPreparedWorkout(template: WorkoutData): WorkoutData {
 const clean=workoutSchema.parse(template);
 return {...clean,id:undefined,exercises:clean.exercises.map(({id:_id,clientId:_clientId,...item},index)=>({...JSON.parse(JSON.stringify(item)),exercise:template.exercises[index].exercise,alternativeExercise:template.exercises[index].alternativeExercise}))};
}
export const importWorkoutsSchema=z.object({revision:z.number().int().positive(),items:z.array(z.object({id:z.string().min(1),revision:z.number().int().positive(),name:z.string().trim().min(1).max(160).optional()}).strict()).min(1).max(30)}).strict().superRefine((data,ctx)=>{if(new Set(data.items.map(item=>item.id)).size!==data.items.length)ctx.addIssue({code:'custom',message:'Selecione cada modelo apenas uma vez.'});});
export const planSchema = z
  .object({
    title: name,
    objective: name,
    difficulty: z.enum(["Iniciante", "Intermediário", "Avançado"]),
    startsAt: dateSchema,
    endsAt: z
      .union([dateSchema, z.literal(""), z.null()])
      .default(null)
      .transform((v) => v || null),
    instructions: text,
    status: z.enum(["rascunho", "ativo", "arquivado"]).default("rascunho"),
    revision: z.number().int().positive().optional(),
    workouts: z.array(workoutSchema).max(30).default([]),
  })
  .superRefine((p, ctx) => {
    if (p.endsAt && p.endsAt < p.startsAt)
      ctx.addIssue({
        code: "custom",
        path: ["endsAt"],
        message: "Término anterior ao início",
      });
    if (
      p.status === "ativo" &&
      (!p.workouts.length || p.workouts.some((w) => !w.exercises.length))
    )
      ctx.addIssue({
        code: "custom",
        message: "Adicione treinos com exercícios antes de ativar",
      });
    const ids = [
      ...p.workouts.flatMap((w) => (w.id ? [w.id] : [])),
      ...p.workouts.flatMap((w) =>
        w.exercises.flatMap((e) => (e.id ? [e.id] : [])),
      ),
    ];
    if (new Set(ids).size !== ids.length)
      ctx.addIssue({ code: "custom", message: "Itens duplicados" });
  });
export type ExerciseData = z.infer<typeof exerciseSchema>;
export type Exercise = ExerciseData & { id: string; favorite?: boolean };
export type Prescription = z.infer<typeof prescriptionSchema> & {
  studentLoads?: { prescription: string; date?: string; loads: (number | null)[]; alternative?: { exerciseId:string; prescription:string; loads:(number|null)[] } } | null;
  studentProgress?: { prescription: string; date: string; completedSets: number[]; version: number; dropStage?: number; loadSamples?: (number | null)[][]; repetitionSamples?: (number | null)[][]; executionSamples?: (ExecutionSample|null)[][]; pending?: PendingSet | null; lastOperation?: string } | null;
  exercise?: Exercise;
  alternativeExercise?: Exercise | null;
};
export type WorkoutData = Omit<z.infer<typeof workoutSchema>, "exercises"> & {
  exercises: Prescription[];
  feedbacks?: WorkoutFeedback[];
  completions?: { id: string; completedOn: string; createdAt: string }[];
  executionSummary?: { count: number; lastDate: string | null };
};
export type PlanData = Omit<z.infer<typeof planSchema>, "workouts"> & {
  workouts: WorkoutData[];
};
export type Plan = PlanData & {
  id: string;
  studentId: string;
  publishedAt: string | null;
  student?: { name: string; linkStatus?: string; personal: { name: string } };
};

export const workoutFeedbackSchema = z.object({
  completionId: z.string().min(1).max(191).nullable().optional(),
  requestId: z.string().trim().min(8).max(100),
  comment: z.string().trim().max(2000, "Use até 2000 caracteres").default(''),
  photo: z.union([z.literal(''),z.string().max(350000).regex(/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/)]).default(''),
  groupId: z.string().min(1).max(191).nullable().default(null),
}).refine(d=>!!d.comment||!!d.photo,'Escreva um comentário ou selecione uma foto');
export type WorkoutFeedback = { id: string; comment: string; photo?: string; groupId?: string | null; completionId?: string | null; createdAt: string };

export const studentLoadsSchema = z.object({
  performedExerciseId: z.string().min(1).max(191).optional(),
  revision: z.number().int().positive(),
  loads: z.array(z.number().finite().min(0).max(1000000).nullable()).min(1).max(50),
}).strict();

export const studentProgressSchema = z.object({
  revision: z.number().int().positive(),
  version: z.number().int().min(0),
  completedSets: z.array(z.number().int().min(0).max(100)).min(1).max(50),
}).strict();

export type ExecutionSample = { performedExerciseId:string; name:string; alternativeExerciseId:string|null; load:number|null; repetitions:number|null; durationSeconds:number|null; prescribedRepetitions:string; completedAt:string; row:number; set:number };
export type PendingSet = { id: string; row: number; next: number[]; load: number | null; repetitions?: number | null; execution?:ExecutionSample; durationMs: number; deadline: number; pausedMs: number | null; kind: 'series' | 'exercise' };
export const executionCommandSchema = z.object({
  skipRest: z.boolean().optional(),
  performedExerciseId: z.string().min(1).max(191).optional(),
  load: z.number().finite().min(0).max(1000000).nullable().optional(),
  sessionId: z.string().min(8).max(100).optional(),
  repetitions: z.number().int().min(0).max(10000).nullable().optional(),
  revision: z.number().int().positive(), version: z.number().int().min(0),
  operationId: z.string().min(8).max(100),
  action: z.enum(['start', 'pause', 'resume', 'finish', 'cancel', 'undo']),
  undoGroup: z.array(z.object({ id: z.string().min(1).max(100), version: z.number().int().min(0) }).strict()).length(2).optional(),
  pendingId: z.string().min(8).max(100).optional(),
}).strict();
