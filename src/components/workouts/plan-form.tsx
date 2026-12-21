import { useEffect, useRef, useState } from "react";
import { Pressable, View } from "react-native";
import {
  Button,
  Card,
  Choices,
  Confirm,
  Label,
  s,
} from "@/components/personal/ui";
import { api, today } from "@/features/personal/api";
import { planSchema, type Plan, type PlanData, type WorkoutData } from "../../../shared/workouts";
import { SaveForm, TextFields } from "./form";
import { identifyWorkout, prescriptionKey, move, WorkoutEditor } from "./workout-editor";
import { WorkoutScreen } from "./workout-screen";
import { PreparedWorkouts } from "./prepared-workouts";
import { canPersistExerciseOrder } from "../../../shared/workout-groups";
import { SortableExercises } from "./sortable-exercises";
import { studioWebProps } from "../studio/controls";
import { useProfessionalNavigation } from '../studio/navigation-guard';
export function PlanForm({
  studentId,
  plan,
  done,
  cancel,
  initialWorkout = null,
  initialPicker = false,
  initialGroup,
  initialTemplatePicker = false,
  addingWorkout = false,
  initialData,
  screenChanged,
  exit,
}: {
  exit?: () => void;
  initialData?: PlanData;
  addingWorkout?: boolean;
  screenChanged?: (active: boolean) => void;
  initialTemplatePicker?: boolean;
  initialWorkout?: number | null;
  initialPicker?: boolean;
  initialGroup?: string;
  studentId: string;
  plan?: Plan;
  done: (saved: Plan) => void;
  cancel: () => void;
}) {
  const navigationGuard = useProfessionalNavigation();
  const [data, setData] = useState<PlanData>(
    plan ? { ...plan, workouts: plan.workouts.map(identifyWorkout) } : initialData ? { ...initialData, workouts: initialData.workouts.map(identifyWorkout) } : {
      title: "",
      objective: "Adaptação",
      difficulty: "Iniciante",
      startsAt: today(),
      endsAt: null,
      instructions: "",
      status: "rascunho",
      workouts: [],
    },
  );
  const [baseline, setBaseline] = useState(() => JSON.stringify(data));
  const [workoutKeys, setWorkoutKeys] = useState(() => data.workouts.map((_, i) => 'workout-' + i));
  const nextKey = useRef(data.workouts.length);
  const appendWorkout = (workout: WorkoutData) => {
    setWorkoutKeys(keys => [...keys, 'workout-' + nextKey.current++]);
    setData(current => ({...current, workouts: [...current.workouts, workout]}));
    setOpen(data.workouts.length);
  };
  const [open, setOpen] = useState<number | null>(initialWorkout);
  const [savedWorkouts, setSavedWorkouts] = useState(plan?.workouts);
  const [remove, setRemove] = useState<number | null>(null);
  const [focused, setFocused] = useState(initialPicker);
  const [pending, setPending] = useState(initialPicker);
  const [templatePicker, setTemplatePicker] = useState(initialTemplatePicker);
  const [pickerWorkout, setPickerWorkout] = useState(initialPicker ? initialWorkout : null);
  const childScreen = focused || templatePicker;
  useEffect(() => { screenChanged?.(childScreen); }, [childScreen, screenChanged]);
  return (
    <SaveForm
      hideActions={focused || templatePicker || open!==null}
      label={addingWorkout ? "Salvar treino" : data.status === "rascunho" ? "Salvar rascunho" : data.status === "ativo" ? "Salvar e liberar para o aluno" : "Salvar plano arquivado"}
      cancel={cancel}
      navigationGuard={exit ? { dirty: pending || baseline !== JSON.stringify(data), discard: exit, label: 'Voltar à rotina' } : undefined}
      save={async options => {
        if (pending && !options?.composition)
          throw new Error(
            "Confirme ou cancele a prescrição aberta antes de salvar.",
          );
        const parsed = planSchema.safeParse(data);
        if (!parsed.success)
          throw new Error(
            parsed.error.issues
              .map((i) => `${i.path.join(".")}: ${i.message}`)
              .join(" · "),
          );
        const saved = await api<Plan>(
          plan
            ? `/workout-plans/${plan.id}`
            : `/students/${studentId}/workout-plans`,
          plan ? "PUT" : "POST",
          parsed.data,
        );
        setBaseline(JSON.stringify(data));
        navigationGuard?.markSaved();
        if (!options?.navigation) done(saved);
      }}
    >
      <View style={addingWorkout || focused || templatePicker ? { display: "none" } : undefined}><TextFields
        value={data}
        change={setData}
        fields={[
          ["title", "Nome do plano *"],
          ["objective", "Objetivo *"],
          ["startsAt", "Data de início (DD/MM/AAAA) *", "date"],
          ["endsAt", "Data de término (DD/MM/AAAA)", "date"],
          ["instructions", "Orientações gerais"],
        ]}
      />
      <Choices
        label="Dificuldade"
        value={data.difficulty}
        onChange={(v) =>
          setData({ ...data, difficulty: v as PlanData["difficulty"] })
        }
        options={["Iniciante", "Intermediário", "Avançado"].map((value) => ({
          value,
          label: value,
        }))}
      />
      <Choices
        label="Status do plano"
        value={data.status}
        onChange={(v) => setData({ ...data, status: v as PlanData["status"] })}
        options={(plan?.publishedAt
          ? ["ativo", "arquivado"]
          : ["rascunho", "ativo", "arquivado"]
        ).map((value) => ({ value, label: value === "rascunho" ? "Rascunho — só você vê" : value === "ativo" ? "Ativo — liberar para o aluno" : "Arquivado" }))}
      />
      <Label muted>
        Ao salvar como ativo, o plano será disponibilizado à conta vinculada
        deste aluno. Todas as alterações abaixo são salvas juntas.
      </Label>
      {!data.workouts.length && (
        <Label>Este plano ainda não possui treinos.</Label>
      )}
      <Button disabled={pending || data.workouts.length >= 30} variant="secondary" onPress={() => setTemplatePicker(!templatePicker)}>
        {templatePicker ? "Fechar treinos do catálogo" : "Usar treino"}
      </Button>
      </View>
      {templatePicker && !pending && <WorkoutScreen floatingBack title="Escolher treino" backLabel="Voltar à rotina" back={() => setTemplatePicker(false)}><Card>
        <PreparedWorkouts select={workout => {
          appendWorkout(identifyWorkout(workout));
          setTemplatePicker(false);
        }} />
      </Card></WorkoutScreen>}
      <SortableExercises itemLabel="treino" ids={workoutKeys} labels={Object.fromEntries(workoutKeys.map((key,i)=>[key,data.workouts[i].name]))} disabled={pending || open!==null || templatePicker} reorder={(from,to)=>{setData(current=>({...current,workouts:move(current.workouts,from,to-from)}));setWorkoutKeys(keys=>move(keys,from,to-from));}}>{(key,handle)=>{const index=workoutKeys.indexOf(key),w=data.workouts[index];return (
        <Card key={key} style={(addingWorkout && index !== initialWorkout) || (focused && open !== index) || templatePicker ? { display: "none" } : focused ? { padding: 0, borderWidth: 0, marginBottom: 0, backgroundColor: "transparent" } : undefined}>
          <View style={focused||open===index ? { display: "none" } : undefined}>
          <View style={{flexDirection:'row',alignItems:'center',gap:12}}>{handle}<Pressable {...studioWebProps} accessibilityRole="button" accessibilityLabel={'Abrir treino no editor '+(w.name||'Novo treino')} disabled={pending} onPress={()=>setOpen(index)} style={{flex:1,minHeight:52,justifyContent:'center'}}><Label size={20} bold>{index + 1}. {w.name || "Novo treino"}</Label></Pressable></View>
          <View style={addingWorkout ? { display: "none" } : s.row}>
            <Button
              disabled={pending}
              variant="secondary"
              onPress={() => setOpen(open === index ? null : index)}
            >
              {open === index ? "Recolher treino" : "Editar treino"}
            </Button>
            <Button
              disabled={pending}
              variant="secondary"
              onPress={() => {
                const copy = {
                  ...identifyWorkout({ ...w, exercises: w.exercises.map(e => ({ ...e, id: undefined, clientId: undefined })) }),
                  id: undefined,
                  name: `${w.name} (cópia)`,

                };
                appendWorkout(copy);
              }}
            >
              Duplicar treino
            </Button>
            <Button
              disabled={pending}
              variant="danger"
              onPress={() => setRemove(index)}
            >
              Excluir treino
            </Button>
          </View>
          </View>
          {open === index && (
            <WorkoutEditor
              persistExercises={plan ? async exercises => {
                const parsed = planSchema.parse({ ...data, workouts: data.workouts.map((value, i) => i === index ? { ...value, exercises } : value) });
                const result = await api<typeof data>('/workout-plans/' + plan.id, 'PUT', parsed);
                setData(current => ({ ...current, revision: result.revision, workouts: result.workouts }));
                setBaseline(JSON.stringify({ ...data, revision: result.revision, workouts: result.workouts }));
                setSavedWorkouts(result.workouts);
              } : undefined}
              screenChanged={setFocused}
              workout={w}
              persistOrder={plan && w.id && canPersistExerciseOrder(savedWorkouts?.find(previous => previous.id === w.id)?.exercises, w.exercises) ? async items => {
                const result = await api<{ revision: number }>("/workout-plans/" + plan.id + "/workouts/" + w.id + "/order", "PUT", { revision: data.revision, ids: items.map(prescriptionKey) });
                setData(current => ({ ...current, revision: result.revision }));
                setBaseline(previous => { const saved = JSON.parse(previous) as PlanData; return JSON.stringify({ ...saved, revision: result.revision, workouts: saved.workouts.map(workout => workout.id !== w.id ? workout : { ...workout, exercises: items.map(item => workout.exercises.find(old => prescriptionKey(old) === prescriptionKey(item))!) }) }); });
              } : undefined}
              initialPicker={index === pickerWorkout}
              initialGroup={initialGroup}
              pending={(value) => { setPending(value); setPickerWorkout(null); }}
              change={(next) =>
                setData(current => ({
                  ...current,
                  workouts: current.workouts.map((x, i) => i === index ? next : x),
                }))
              }
            />
          )}
        </Card>
      );}}</SortableExercises>
      <View style={addingWorkout || focused || templatePicker ? { display: "none" } : undefined}><Button
        disabled={pending}
        variant="secondary"
        onPress={() => {
          appendWorkout({name: 'Treino '+String.fromCharCode(65+data.workouts.length), subtitle:'',instructions:'',exercises:[]});

        }}
      >
        + Adicionar treino
      </Button></View>
      {remove !== null && (
        <Confirm
          title="Excluir este treino?"
          description="Esta ação removerá o treino desta rotina ao salvar o plano."
          onClose={() => setRemove(null)}
          onConfirm={async () => {
            setData({
              ...data,
              workouts: data.workouts.filter((_, i) => i !== remove),
            });
            setWorkoutKeys(keys=>keys.filter((_,i)=>i!==remove));
            setOpen(null);
          }}
        />
      )}
    </SaveForm>
  );
}
