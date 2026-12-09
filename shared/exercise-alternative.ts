import type { Prescription } from './workouts';
import { initialSeries } from './series';

/** Uma substituição mantém a posição, método, quantidade de séries e intervalos. */
export function performedPrescription(item:Prescription, exerciseId=item.exerciseId):Prescription {
  if(exerciseId===item.exerciseId)return item;
  if(exerciseId!==item.alternativeExerciseId||!item.alternativeExercise)throw new Error('Exercício alternativo não autorizado para esta prescrição.');
  if(item.dropSet)throw new Error('A alternativa não possui cargas por etapa de drop-set. Utilize o principal ou peça ao professor uma prescrição específica.');
  const config=item.alternativeConfiguration, override=config?.custom;
  const load=override?config.load:null;
  const saved=item.studentLoads?.alternative;
  return {...item,exerciseId,exercise:item.alternativeExercise,alternativeExercise:null,alternativeExerciseId:null,
    load,notes:config?.instructions??'',
    repetitions:override&&config.repetitions?config.repetitions:item.repetitions,
    durationSeconds:override&&config.durationSeconds!==null?config.durationSeconds:item.durationSeconds,
    series:initialSeries(item).map(row=>({...row,load,repetitions:override&&config.repetitions?config.repetitions:row.repetitions,...(override&&config.durationSeconds!==null?{durationSeconds:config.durationSeconds,durationSecondsMax:null}:{})})),
    studentLoads:saved?.exerciseId===exerciseId&&saved.prescription===JSON.stringify(item.alternativeConfiguration??null)?{prescription:saved.prescription,loads:saved.loads}:null};
}
