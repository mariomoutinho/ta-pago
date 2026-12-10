import { prescriptionSchema, workoutSchema } from '../../shared/workouts';
export function trainingModel(ids: string[], name = 'Modelo completo') {
  const item = (at: number, stage: 'preparation'|'warmup'|'main' = 'main') => prescriptionSchema.parse({ exerciseId: ids[at % ids.length], stage, notes: 'Orientação preservada', series: [{ sets: 2, repetitions: '8-12', load: 12, restSeconds: 0 }] });
  const combined = (count: number, method: 'bi-set'|'tri-set'|'circuit', groupId: string) => Array.from({ length: count }, (_, index) => ({ ...item(index), groupId, combination: { method, sets: 2, name: method, internalRestSeconds: 0, restSeconds: 45 } }));
  return workoutSchema.parse({ name, subtitle: 'Força e mobilidade', instructions: 'Orientações do modelo', exercises: [item(0,'preparation'),item(1,'warmup'),{...item(0),alternativeExerciseId:ids[1],alternativeConfiguration:{custom:true,repetitions:'15',load:8,durationSeconds:null,instructions:'Alternativa orientada'}},...combined(2,'bi-set','bi'),...combined(3,'tri-set','tri'),...combined(3,'circuit','circuit')] });
}
