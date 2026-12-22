import { WorkoutEditorHeader } from './workout-editor-header';
import { AuroraLines } from '@/components/studio/atmosphere';
import { ExerciseAlternatives, AlternativeConfigurationDialog } from './exercise-alternatives';
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Platform, View, useWindowDimensions } from "react-native";
import { Button, Confirm, Dialog, Field, Label, Notice } from "@/components/personal/ui";
import { useCompositionWorkspace } from '@/components/personal/shell';
import { useTheme } from '@/hooks/use-theme';
import { WorkoutBuilderLayout } from './workout-builder-layout';
import { WorkoutCompositionPanel } from './workout-composition-panel';
import { WorkoutScreen } from "./workout-screen";
import { api, message } from "@/features/personal/api";
import { useResource } from "@/features/personal/use-resource";
import { prescriptionSchema, prescriptionSettingsSchema, type Exercise, type Prescription, type PrescriptionPreset, type WorkoutData } from "../../../shared/workouts";
import { TextFields, useSaveForm } from "./form";
import { ExerciseEditDialog, ExerciseLibrary } from "./exercise-library";
import { PrescriptionForm } from "./prescription-form";
import { PrescriptionView } from "./exercise-view";
import { SeriesEditor } from "./series-editor";
import { PrescriptionAction } from './prescription-action';
import PanelLeftClose from 'lucide-react-native/icons/panel-left-close';
import Layers from 'lucide-react-native/icons/layers';
import Check from 'lucide-react-native/icons/check';
import X from 'lucide-react-native/icons/x';
import { WorkoutExerciseList, type WorkoutChange } from "./workout-exercise-list";
import { insertExerciseInGroup } from "../../../shared/workout-groups";
import { WorkoutGuidance } from './workout-guidance';
import { EditorToast } from './editor-toast';
import { PrescriptionComments } from './prescription-comments';
import { organizeStages, type WorkoutStage } from '../../../shared/workout-stages';
export function move<T>(items: T[], index: number, step: number) {
 const next = [...items];
 if (index + step < 0 || index + step >= next.length) return next;
 const [item] = next.splice(index, 1); next.splice(index + step, 0, item);
 return next;
}
let sequence = 0;
export const prescriptionKey = (item: Prescription) => item.id ?? item.clientId!;
export function identifyWorkout(workout: WorkoutData): WorkoutData {
 return { ...workout, exercises: workout.exercises.map(item => ({ ...item, clientId: item.clientId ?? item.id ?? `draft-${Date.now()}-${++sequence}` })) };
}
export function WorkoutEditor({ workout, change, pending, initialPicker = false, initialGroup, persistOrder, persistExercises, screenChanged, initialMetadataOpen }: {
 persistExercises?: (items: Prescription[]) => Promise<void>;
 initialMetadataOpen?: boolean;
 screenChanged?: (active: boolean) => void;
 initialGroup?: string; initialPicker?: boolean; workout: WorkoutData; change: (w: WorkoutData) => void; pending: (value: boolean) => void;
 persistOrder?: (items: Prescription[]) => Promise<void>;
}) {
 const [alternative,setAlternative]=useState<{key:string;item:Prescription;exercise:Exercise}|null>(null);
 const latestWorkout = useRef(workout);
 const [metadataOpen, setMetadataOpen] = useState(initialMetadataOpen ?? !workout.name);
 const [methodEditor, setMethodEditor] = useState(false);
 const [preview, setPreview] = useState(false);
 useLayoutEffect(() => { latestWorkout.current = workout; }, [workout]);
 const [picker, setPicker] = useState<"add" | "group" | "replace" | "alternative" | null>(initialPicker ? initialGroup ? "group" : "add" : null);
 const [target, setTarget] = useState<string | null>(null);
 const [edit, setEdit] = useState<{ item: Prescription; key: string | null } | null>(null);
 const [exerciseEdit, setExerciseEdit] = useState<Exercise | null>(null);
 const [pickerGroup, setPickerGroup] = useState<string | undefined>(initialGroup);
 const [pickerStage, setPickerStage] = useState<WorkoutStage>('main');
 const [preset, setPreset] = useState<"save" | "load" | null>(null);
 const [name, setName] = useState("");
 const [replacement, setReplacement] = useState<Exercise | null>(null);
 const dirty = useRef(new Set<string>());
 const [hasDirty, setHasDirty] = useState(false);
 const [busy, setBusy] = useState(false);
 const lock = useRef(false);
 const [error, setError] = useState("");
 const [success, setSuccess] = useState("");
 const [panelOpen, setPanelOpen] = useState(true);
 const [addedKey, setAddedKey] = useState<string>();
 const [addedName, setAddedName] = useState('');
 const libraryScroll = useRef<{ node: HTMLElement; top: number } | null>(null);
 const libraryOpener = useRef<HTMLElement | null>(null);
 function rememberLibraryScroll() {
  if (Platform.OS !== 'web') return;
  libraryOpener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  let node = document.querySelector<HTMLInputElement>('input[aria-label="Buscar exercícios..."]')?.parentElement;
  while (node) {
   if (node.scrollHeight > node.clientHeight && /auto|scroll/.test(getComputedStyle(node).overflowY)) { libraryScroll.current = { node, top: node.scrollTop }; return; }
   node = node.parentElement;
  }
 }
 useLayoutEffect(() => {
  if (edit || !picker || (!libraryScroll.current && !libraryOpener.current)) return;
  const frame = requestAnimationFrame(() => { const saved = libraryScroll.current; if (saved?.node.isConnected) saved.node.scrollTop = saved.top; if (libraryOpener.current?.isConnected) libraryOpener.current.focus({ preventScroll: true }); });
  return () => cancelAnimationFrame(frame);
 }, [edit, picker]);
 const saveForm = useSaveForm();
 const theme = useTheme();
 const { width } = useWindowDimensions();
 const desktop = Platform.OS === 'web' && width >= 1280;
 const composing = desktop && (picker === 'add' || picker === 'group');
 useCompositionWorkspace(!edit && !preset && !exerciseEdit);
 useEffect(() => {
  if (!addedKey || !workout.exercises.some(item => prescriptionKey(item) === addedKey)) return;
  const frame = requestAnimationFrame(() => setPanelOpen(true));
  const timer = setTimeout(() => { setAddedKey(undefined); setAddedName(''); setSuccess(''); }, 7000);
  return () => { cancelAnimationFrame(frame); clearTimeout(timer); };
 }, [addedKey, workout.exercises]);
 const presets = useResource<PrescriptionPreset[]>(preset === "load" ? "/prescription-presets" : null);
 const focused = !!picker || !!edit || !!preset;
 useEffect(() => { screenChanged?.(focused || methodEditor || !!exerciseEdit); pending(focused || methodEditor || hasDirty || !!exerciseEdit); }, [focused, methodEditor, hasDirty, exerciseEdit, screenChanged, pending]);
 const active = workout.exercises.find(item => prescriptionKey(item) === target);
 const operationDisabled = hasDirty || busy || !!saveForm?.busy || !!edit || !!preset || !!exerciseEdit;
 const disabled = operationDisabled || !!picker;
 const update = (key: string, next: Prescription) => change({ ...workout, exercises: organizeStages(workout.exercises.map(item => prescriptionKey(item) === key ? next : item)) });
 const closeOperation = () => { setPicker(null); setPreset(null); setTarget(null); pending(false); };
 const closePreset = () => { if (composing) { setPreset(null); setTarget(null); pending(true); } else closeOperation(); };
 async function changeList(exercises: Prescription[], operation: WorkoutChange) {
  if (operationDisabled || lock.current) throw new Error('Aguarde o salvamento atual ou confirme a prescrição aberta.');
  if (operation !== "order" && !persistExercises) {
   change({ ...workout, exercises });
   setSuccess("Alterações prontas. Salve o formulário para gravar o treino.");
   return;
  }
  const before = workout;
  lock.current = true; setBusy(true); pending(true); setError(""); setSuccess("");
  if (operation === 'order') change({ ...workout, exercises });
  try { if (operation === 'order') await persistOrder?.(exercises); else await persistExercises?.(exercises); setSuccess(operation === 'order' ? persistOrder ? 'Ordem salva.' : 'Ordem alterada. Salve o formulário para gravar este rascunho.' : 'Alterações salvas.'); }
  catch (e) { if (operation === 'order') change({ ...latestWorkout.current, exercises: before.exercises }); setError(message(e)); throw e; }
  finally { lock.current = false; setBusy(false); pending(!!picker); }
 }
 function action(key: string, value: string) {
  const item = workout.exercises.find(item => prescriptionKey(item) === key);
  if (value === 'Adicionar preset' && item?.combination) { setEdit({ item, key }); pending(true); return; }
  setTarget(key); setError(""); setSuccess("");
  pending(true);
  if (value === "Trocar exercício") setPicker("replace");
  if (value === "Adicionar exercício alternativo") setPicker("alternative");
  if (value === "Adicionar preset") setPreset("load");
  if (value === "Salvar como preset") { setName(""); setPreset("save"); }
 }
 return <View style={{ gap: 12 }}>
  {!focused&&<View pointerEvents="none" style={{position:'absolute',top:-30,left:0,right:0,height:230}}><AuroraLines/></View>}
  <View style={[{ gap: 12 }, focused && { display: "none" }]}>
  <WorkoutEditorHeader workout={workout} hidden={methodEditor} disabled={disabled} onMetadata={()=>setMetadataOpen(value=>!value)} onPreview={()=>setPreview(true)} save={saveForm?()=>void saveForm.submit():undefined} saving={saveForm?.busy}/>
  <View style={metadataOpen ? { gap: 4 } : { display: 'none' }}><TextFields value={workout} change={change} fields={[["name", "Nome do treino *"], ["subtitle", "Subtítulo"], ["instructions", "Orientações do treino"]]} /></View>
  {!metadataOpen && <WorkoutGuidance instructions={workout.instructions} />}
  <Notice error>{error}</Notice><EditorToast message={success} />
  {!workout.exercises.length && <Label muted>Este treino ainda não possui exercícios.</Label>}
  <WorkoutExerciseList editingChange={setMethodEditor} items={workout.exercises} disabled={disabled} change={changeList} itemMenu={action} replaceItem={key => action(key, 'Trocar exercício')} editExercise={key => { const exercise = workout.exercises.find(item => prescriptionKey(item) === key)?.exercise; if (exercise) setExerciseEdit(exercise); }} editItem={key => { setEdit({ item: workout.exercises.find(item => prescriptionKey(item) === key)!, key }); pending(true); }} addToGroup={groupId => { setPanelOpen(true); setPickerGroup(groupId); setPicker("group"); pending(true); }} normalActions={!picker && !edit && <>
   <Button disabled={disabled} onPress={() => { setPanelOpen(true); setPickerStage('main'); setPickerGroup(undefined); setPicker('add'); pending(true); }}>+ Adicionar exercício</Button>
   {(['preparation', 'warmup'] as const).map(stage => <Button key={stage} disabled={disabled} variant="secondary" onPress={() => { setPanelOpen(true); setPickerStage(stage); setPickerGroup(undefined); setPicker('add'); pending(true); }}>{stage === 'preparation' ? 'Adicionar preparação' : 'Adicionar aquecimento'}</Button>)}
  </>} details={(item) => {
   const key = prescriptionKey(item);
   return <>
    <PrescriptionView item={{ ...item, notes: '' }} hideSeries />
    <SeriesEditor presentation="inline" beforeConfirm={<ExerciseAlternatives item={item} disabled={busy||!!picker||!!edit} choose={()=>action(key,'Adicionar exercício alternativo')} edit={()=>item.alternativeExercise&&setAlternative({key,item,exercise:item.alternativeExercise})} remove={()=>update(key,{...item,alternativeExerciseId:null,alternativeExercise:null,alternativeConfiguration:null})}/>} key={JSON.stringify([item.series, item.sets, item.repetitions, item.load, item.restSeconds])} item={item} draft disabled={busy || !!edit || !!picker || !!preset} onDirty={value => { if (value) dirty.current.add(key); else dirty.current.delete(key); setHasDirty(dirty.current.size > 0); pending(dirty.current.size > 0); }} save={async series => { update(key, { ...item, series }); }} />
    <PrescriptionComments name={item.exercise?.name ?? 'exercício'} value={item.notes} change={notes => update(key, { ...item, notes })} disabled={busy || !!edit || !!picker || !!preset} />
   </>;
  }} />
  </View>
  {preview && <Dialog title={workout.name || 'Visualizar treino'} onClose={() => setPreview(false)}><WorkoutGuidance instructions={workout.instructions} /><WorkoutExerciseList items={workout.exercises} details={item => <PrescriptionView item={item} />} unmountCollapsed /><Button variant="secondary" onPress={() => setPreview(false)}>Voltar ao treino</Button></Dialog>}
  {edit && <WorkoutScreen floatingBack prescription title={edit.key ? "Editar prescrição" : "Prescrever exercício"} backLabel={picker ? "Voltar à biblioteca" : "Voltar ao treino"} back={() => { setEdit(null); pending(!!picker); }}><PrescriptionForm choosePreset={!edit.key} item={edit.item} cancel={() => { setEdit(null); pending(!!picker); }} done={item => {
   if (edit.key) update(edit.key, item);
   else {
    const identified = identifyWorkout({ ...workout, exercises: [item] }).exercises[0];
    change({ ...workout, exercises: organizeStages(pickerGroup ? insertExerciseInGroup(workout.exercises, identified, pickerGroup) : [...workout.exercises, identified]) });
    setSuccess('Exercício adicionado ao treino. Escolha o próximo ou feche a biblioteca para voltar ao treino.');
    setAddedKey(prescriptionKey(identified)); setAddedName(item.exercise?.name ?? 'Exercício');
   }
   setEdit(null); pending(!!picker);
  }} /></WorkoutScreen>}
  {exerciseEdit && <ExerciseEditDialog exercise={exerciseEdit} exercises={workout.exercises.flatMap(item => item.exercise ? [item.exercise] : [])} close={() => setExerciseEdit(null)} done={exercise => {
    const current = latestWorkout.current;
    change({ ...current, exercises: current.exercises.map(item => ({ ...item, exercise: item.exerciseId === exercise.id ? exercise : item.exercise, alternativeExercise: item.alternativeExerciseId === exercise.id ? exercise : item.alternativeExercise })) });
    setExerciseEdit(null); setSuccess('Exercício salvo na biblioteca.');
   }} />}
  {picker ? <View style={edit || preset ? { display: 'none' } : undefined}><WorkoutBuilderLayout open={composing && panelOpen} panel={composing && <WorkoutCompositionPanel name={workout.name} count={workout.exercises.length} busy={operationDisabled} error={error || saveForm?.error || ''} close={() => setPanelOpen(false)} save={() => { void saveForm?.submit({ composition: true }); }} resume={() => {
   if (Platform.OS === 'web') { const input = document.querySelector<HTMLInputElement>('input[aria-label="Buscar exercícios..."]'); input?.focus({ preventScroll: true }); }
  }} view={closeOperation}>
   <WorkoutExerciseList replaceItem={key => action(key, 'Trocar exercício')} compact highlightKey={addedKey} items={workout.exercises} disabled={operationDisabled} change={changeList} itemMenu={action} editExercise={key => { const exercise = workout.exercises.find(item => prescriptionKey(item) === key)?.exercise; if (exercise) setExerciseEdit(exercise); }} addToGroup={groupId => { setPickerGroup(groupId); setPicker('group'); pending(true); }} editItem={key => { setEdit({ item: workout.exercises.find(item => prescriptionKey(item) === key)!, key }); pending(true); }} details={item => <View style={{ gap: 12, padding: 8 }}><PrescriptionView item={item} showExerciseDetails={false} /><Button variant="secondary" disabled={operationDisabled} label={'Editar prescrição de ' + item.exercise?.name} onPress={() => { setEdit({ item, key: prescriptionKey(item) }); pending(true); }}>Editar prescrição</Button></View>} />
  </WorkoutCompositionPanel>}><WorkoutScreen floatingBack hideHeader={picker === 'add' || picker === 'group'} title={picker === "add" || picker === "group" ? "Adicionar exercício" : picker === "replace" ? "Trocar exercício" : "Adicionar exercício alternativo"} backLabel="Voltar ao treino" back={closeOperation}><View style={{ gap: 12 }}>
   {composing && !!addedName ? <View accessibilityRole="alert" style={{ backgroundColor: theme.successSoft, borderColor: theme.success, borderWidth: 1, borderRadius: 10, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 12 }}><Check size={20} color={theme.success} /><View style={{ flex: 1 }}><Label bold>Exercício adicionado ao treino!</Label><Label size={12}>{addedName} foi incluído no seu treino. Você pode continuar selecionando os próximos.</Label></View><Button label="Fechar confirmação de exercício adicionado" variant="secondary" onPress={() => { setAddedName(''); setAddedKey(undefined); setSuccess(''); }}><X size={18} color={theme.text} /></Button></View> : <Notice>{success}</Notice>}
   <ExerciseLibrary selectionTitle={picker === 'replace' ? 'Substituir por este exercício' : 'Adicionar ao treino'} includedExerciseIds={picker === 'add' || picker === 'group' ? workout.exercises.flatMap(item => [item.exerciseId, ...(item.alternativeExerciseId ? [item.alternativeExerciseId] : [])]) : []} toolbar={<><PrescriptionAction icon={PanelLeftClose} title="Fechar biblioteca" disabled={operationDisabled} onPress={closeOperation} /><PrescriptionAction icon={Layers} title={`Treino atual (${workout.exercises.length})`} onPress={() => composing ? setPanelOpen(value => !value) : closeOperation()} /></>} selectionDisabled={operationDisabled} select={exercise => {
    if (operationDisabled) return;
    if (picker === "add" || picker === "group") { rememberLibraryScroll(); setSuccess(''); setEdit({ item: { ...prescriptionSchema.parse({ exerciseId: exercise.id, stage: picker === 'group' ? workout.exercises.find(item => item.groupId === pickerGroup)?.stage ?? 'main' : pickerStage, groupId: picker === "group" ? pickerGroup : null, groupCompletionMode: picker === "group" ? workout.exercises.find(item => item.groupId === pickerGroup)?.groupCompletionMode ?? null : null }), exercise }, key: null }); }
    else if (active && picker === "replace") setReplacement(exercise);
    else if (active) {
     if (exercise.id === active.exerciseId) { setError("Selecione uma alternativa diferente do exercício principal."); return; }
     setAlternative({key:target!,item:active,exercise}); closeOperation();
    }
   }} />
  </View></WorkoutScreen></WorkoutBuilderLayout></View> : null}
  {alternative&&<AlternativeConfigurationDialog item={alternative.item} exercise={alternative.exercise} close={()=>setAlternative(null)} save={config=>{const item=latestWorkout.current.exercises.find(item=>prescriptionKey(item)===alternative.key);if(item)update(alternative.key,{...item,alternativeExerciseId:alternative.exercise.id,alternativeExercise:alternative.exercise,alternativeConfiguration:config});setAlternative(null);setSuccess('Alternativa confirmada. Salve as alterações do treino.');}}/>}
  {replacement && active && <Confirm title="Trocar exercício?" description={"Substituir " + active.exercise?.name + " por " + replacement.name + "? A prescrição será mantida. Revise sua compatibilidade antes de salvar."} onClose={() => setReplacement(null)} onConfirm={async () => { update(target!, { ...active, exerciseId: replacement.id, exercise: replacement, alternativeExerciseId: null, alternativeExercise: null, alternativeConfiguration:null }); closeOperation(); }} />}
  {preset && active && <WorkoutScreen floatingBack title={preset === "save" ? "Salvar preset" : "Adicionar preset"} backLabel="Voltar ao treino" back={() => { if (!busy) closePreset(); }}>
   <Notice error>{error || presets.error}</Notice>
   {preset === "save" ? <><Field label="Nome do preset" value={name} onChangeText={setName} /><Button disabled={busy || !name.trim()} onPress={async () => {
    setBusy(true); setError("");
    try { await api("/prescription-presets", "POST", { name, series: active.series, configuration: prescriptionSettingsSchema.parse(active) }); closePreset(); setSuccess("Preset salvo."); }
    catch (e) { setError(message(e)); } finally { setBusy(false); }
   }}>Salvar preset</Button></> : <>
    {presets.loading && <Notice>Carregando presets…</Notice>}
    {!presets.loading && !presets.data?.length && <Notice>Nenhum preset cadastrado.</Notice>}
    {presets.error && <Button onPress={() => void presets.reload()}>Tentar novamente</Button>}
    <Label muted>Aplicar um preset substitui a configuração atual. Confira a prescrição antes de salvar.</Label>
    {presets.data?.map(value => <Button key={value.id} variant="secondary" onPress={() => { update(target!, { ...active, ...(value.configuration ?? {}), series: value.series.map(row => ({ ...row })) }); closePreset(); }}>{value.name}</Button>)}
   </>}
  </WorkoutScreen>}
 </View>;
}
