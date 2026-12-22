import { StudentAlternative } from './student-alternative';
import { useMemo, useRef, useState } from "react";
import { View } from "react-native";
import { Button, Confirm, Label, Notice } from "@/components/personal/ui";
import { message } from "@/features/personal/api";
import type { Exercise, Prescription, WorkoutData, SeriesRow } from "../../../shared/workouts";
import { exerciseKey } from "../../../shared/workout-groups";
import { WorkoutScreen } from "./workout-screen";
import { SeriesEditor } from "./series-editor";
import { ExerciseDetails, PrescriptionView } from "./exercise-view";
import { PrescriptionForm } from "./prescription-form";
import { WorkoutExerciseList, type WorkoutChange } from "./workout-exercise-list";
import { StudentPrescription } from './student-prescription';
import { useStudentProgress } from './student-progress';
import { WorkoutFeedbacks } from './feedbacks';
import { ProfessionalExerciseSummary } from './professional-exercise-summary';
import { StudentPageHeader } from '@/components/student/page-header';
import { WorkoutGuidance } from './workout-guidance';
import { StudentWorkoutStages } from './student-workout-stages';
import { EditorToast } from './editor-toast';
import { ExerciseEditDialog, ExerciseLibrary } from './exercise-library';

export function WorkoutWindow({ workout, close, edit, add, saveSeries, saveExercises, addToGroup, reloadExercises, student }: {
 student?: { revision: number; editable: boolean; reload: () => Promise<void> };
 addToGroup?: (groupId: string) => void;
 saveSeries?: (index: number, rows: SeriesRow[]) => Promise<void>;
 saveExercises?: (items: Prescription[], operation: WorkoutChange) => Promise<void>;
 reloadExercises?: () => Promise<void>;
 workout: WorkoutData; close: () => void; edit?: () => void; add?: () => void;
}) {
 const [optimistic, setOptimistic] = useState<WorkoutData | null>(null);
 const [exerciseUpdates, setExerciseUpdates] = useState<Record<string, Exercise>>({});
 const base = optimistic ?? workout;
 const current = useMemo(() => Object.keys(exerciseUpdates).length === 0 ? base : ({ ...base, exercises: base.exercises.map(item => ({ ...item, exercise: exerciseUpdates[item.exerciseId] ?? item.exercise, alternativeExercise: item.alternativeExerciseId ? exerciseUpdates[item.alternativeExerciseId] ?? item.alternativeExercise : item.alternativeExercise })) }), [base, exerciseUpdates]);
 const savingLoads = useRef(new Set<string>());
 const [loadsBusy, setLoadsBusy] = useState(false);
 const progress=useStudentProgress(current,student,loadsBusy);
 const [editing, setEditing] = useState<string | null>(null);
 const [exerciseEdit, setExerciseEdit] = useState<Exercise | null>(null);
 const [replacing, setReplacing] = useState<string | null>(null);
 const [replacement, setReplacement] = useState<Exercise | null>(null);
 const openExercise = (key: string) => { const exercise = current.exercises.find(item => exerciseKey(item) === key)?.exercise; if (exercise) setExerciseEdit(exercise); };
 const [busy, setBusy] = useState(false);
 const lock = useRef(false);
 const dirty = useRef(new Set<string>());
 const [hasDirty, setHasDirty] = useState(false);
 const [error, setError] = useState("");
 const [success, setSuccess] = useState("");
 async function change(items: Prescription[], operation: WorkoutChange) {
  if (lock.current) throw new Error("Aguarde o salvamento atual.");
  lock.current = true; setBusy(true); setError(""); setSuccess("");
  setOptimistic({ ...current, exercises: items });
  try {
   await saveExercises?.(items, operation);
   setSuccess(operation === "order" ? "Ordem salva." : operation === "combine" ? "Exercícios combinados." : operation === "separate" ? "Exercícios separados." : operation === "delete" ? "Exercícios removidos deste treino." : "Treino atualizado.");
  } catch (e) { setOptimistic(null); setError(message(e)); throw e; }
  finally { setOptimistic(null); lock.current = false; setBusy(false); }
 }
 const replacementTarget = current.exercises.find(item => exerciseKey(item) === replacing);
 if (!student && replacementTarget) return <WorkoutScreen floatingBack title="Substituir exercício" backLabel="Voltar ao treino" back={() => { if (!busy) { setReplacing(null); setReplacement(null); } }}>
  <Notice>Escolha o exercício para substituir {replacementTarget.exercise?.name}. A posição na combinação e a prescrição serão mantidas.</Notice>
  <Notice error>{error}</Notice>
  <ExerciseLibrary selectionTitle="Substituir por este exercício" selectionDisabled={busy} includedExerciseIds={[replacementTarget.exerciseId]} select={setReplacement} />
  {replacement && <Confirm title="Substituir exercício?" description={'Substituir ' + replacementTarget.exercise?.name + ' por ' + replacement.name + '? Séries, carga, intervalos e posição serão mantidos. Revise a compatibilidade da prescrição.'} onClose={() => setReplacement(null)} onConfirm={async () => {
   await change(current.exercises.map(item => exerciseKey(item) === replacing ? { ...item, exerciseId: replacement.id, exercise: replacement, alternativeExerciseId: null, alternativeExercise: null, alternativeConfiguration: null } : item), 'edit');
   setReplacement(null); setReplacing(null);
  }} />}
 </WorkoutScreen>;
 return <WorkoutScreen floatingBack={!student} hideHeader={!!student} prescription={!!editing} title={editing ? "Editar prescrição" : current.name} backLabel={editing ? "Voltar ao treino" : "Voltar à rotina"} back={() => { if (!busy) { if (editing) setEditing(null); else close(); } }}>
  <View style={{ gap: 12 }}>
   {progress.header}
   {student && <StudentPageHeader compact title={current.name} back={close} backLabel="Voltar à rotina" />}
   {!student && !!current.subtitle && <Label bold>{current.subtitle}</Label>}
   <WorkoutGuidance instructions={[current.subtitle, current.instructions].filter(Boolean).join('\n\n')} />
   <Notice error>{error}</Notice>{!student && <EditorToast message={success} />}
   {progress.notice}
   {!current.exercises.length && <Notice>Este treino ainda não possui exercícios. Adicione exercícios pela biblioteca.</Notice>}
   {student ? !progress.hideExercises && <StudentWorkoutStages compactCompletion={item => progress.completion(item, true)} counts={progress.counts} startPreparation={progress.startPreparation} sessionRunning={progress.sessionRunning} busy={progress.busy} items={current.exercises} completion={progress.completion} summary={progress.summary} navigation={progress.navigation} expected={progress.expected} finished={progress.finished} pendingId={progress.pendingId} rest={progress.inline} undo={progress.undo} details={(item, context, mediaActive) => {const Component=item.alternativeExercise&&!item.dropSet?StudentAlternative:StudentPrescription;return <Component useTimer={progress.useTimer} mediaActive={mediaActive} completion={progress.completion} select={progress.selectAlternative} values={progress.alternativeValues} context={context} draftKey={progress.draftKey} sessionId={progress.sessionId} sessionRunning={progress.sessionRunning} repetitionValue={progress.repetitionValue} item={item} {...student} repetitions={progress.repetitions} completedSets={progress.counts(item)} progressBusy={progress.busy} savingChange={saving => { const key = exerciseKey(item); if(saving)savingLoads.current.add(key); else savingLoads.current.delete(key); setLoadsBusy(savingLoads.current.size>0); }} />;}} /> : <View style={editing ? { display: "none" } : undefined}><WorkoutExerciseList items={current.exercises} disabled={busy || hasDirty || !!editing} change={saveExercises ? change : undefined} replaceItem={saveExercises ? setReplacing : undefined} editItem={saveExercises ? setEditing : undefined} editExercise={saveExercises ? openExercise : undefined} addToGroup={addToGroup} normalActions={(edit || add) && <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
    {edit && <Button disabled={busy || hasDirty || !!editing} variant="secondary" onPress={edit}>Editar e reordenar</Button>}
    {add && <Button disabled={busy || hasDirty || !!editing} onPress={add}>Adicionar exercício</Button>}
   </View>} summary={!student ? item => <ProfessionalExerciseSummary item={item} workoutId={current.id ?? current.name} disabled={busy || hasDirty || !!editing} /> : undefined} details={(item, index) => saveSeries ? <>
    {item.exercise && <><ExerciseDetails exercise={item.exercise} compact /><Button variant="secondary" disabled={busy || hasDirty || !!editing} label={'Editar exercício ' + item.exercise.name} onPress={() => openExercise(exerciseKey(item))}>Editar exercício</Button></>}
    {!!item.notes && <Notice>{item.notes}</Notice>}
    {item.alternativeExercise && <Notice>{"Alternativa: " + item.alternativeExercise.name}</Notice>}
    <SeriesEditor item={item} disabled={busy || !!editing} onDirty={value => { const key = exerciseKey(item); if (value) dirty.current.add(key); else dirty.current.delete(key); setHasDirty(dirty.current.size > 0); }} save={rows => saveSeries(index, rows)} />
   </> : <PrescriptionView item={item} />} /></View>}
   {editing && <PrescriptionForm item={current.exercises.find(item => exerciseKey(item) === editing)!} cancel={() => setEditing(null)} done={async item => { await change(current.exercises.map(previous => exerciseKey(previous) === editing ? item : previous), "edit"); setEditing(null); }} />}
   {exerciseEdit && <ExerciseEditDialog exercise={exerciseEdit} exercises={current.exercises.flatMap(item => item.exercise ? [item.exercise] : [])} close={() => setExerciseEdit(null)} done={exercise => { setExerciseUpdates(previous => ({ ...previous, [exercise.id]: exercise })); setExerciseEdit(null); setSuccess('Exercício salvo na biblioteca.'); void reloadExercises?.(); }} />}
   {progress.dialog}
   <WorkoutFeedbacks workout={current} canSend={!!student?.editable} reload={student?.reload ?? (async()=>{})} executionView={!!student} />
   {progress.footer}
  </View>
 </WorkoutScreen>;
}
