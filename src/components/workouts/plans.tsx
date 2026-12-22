import { WorkoutFeedbacks } from "./feedbacks";
import { useTheme } from "@/hooks/use-theme";
import { useEffect, useRef, useState } from "react";
import { Pressable, View } from "react-native";
import { useResource } from "@/features/personal/use-resource";
import { api, today } from "@/features/personal/api";
import {
  Button,
  Card,
  Confirm,
  Dialog,
  Label,
  Notice,
} from "@/components/personal/ui";
import { copyPreparedWorkout, type Plan, type PlanData } from "../../../shared/workouts";
import type { Program } from "@/features/personal/types";
import { PlanForm } from "./plan-form";
import { WorkoutWindow } from "./workout-window";
import { WorkoutScreen } from "./workout-screen";
import { WorkoutProgramList } from "@/components/student/program-list";
import { StudentRoutineDetails } from "@/components/student/routine-details";
import { StudentPageHeader } from "@/components/student/page-header";
import { PreparedWorkouts } from './prepared-workouts';
import { SortableExercises } from './sortable-exercises';
import { TrainingSurface, TrainingHeading, TrainingAction, RoutineHeader, RoutineWorkoutRow, RoutineCard } from './routine-dashboard';
import { useStudentDashboard } from '../personal/student-dashboard-layout';
import Plus from 'lucide-react-native/icons/plus';
import Layers from 'lucide-react-native/icons/layers';
import CalendarDays from 'lucide-react-native/icons/calendar-days';
import { LoadEvolution, type LoadTab } from '@/components/student/load-evolution';
import { WorkoutSessions } from '@/components/student/workout-sessions';
import { FloatingBackButton } from '../studio/floating-back-button';
import { useIsFocused } from 'expo-router/react-navigation';
export type WorkoutRoute = { planId?: string; workoutId?: string; editor?: boolean; picker?: boolean; groupId?: string; selectEditor?: (plan: string, workout?: string, picker?: boolean, groupId?: string) => void; loadTab?: LoadTab; feedbacks?: boolean; selectHistory?: (id: string, tab: 'graficos' | 'feedbacks') => void; changeLoadTab?: (tab: LoadTab) => void; selectPlan: (id?: string) => void; selectWorkout: (id?: string) => void };
function PlanDetails({ plan, edit, archive, remove, add, studentView, reload, editWorkout, route, highlighted=[] }: {
  highlighted?:string[];
  route?: WorkoutRoute;
  plan: Plan; edit?: () => void; archive?: () => void; remove?: () => void; add?: () => void;
  studentView: boolean; reload: () => Promise<void>;
  editWorkout?: (index: number, picker: boolean, groupId?: string) => void;
}) {
  const [localOpen, setLocalOpen] = useState<string | number | null>(null);
  const [localLoadTab, setLocalLoadTab] = useState<LoadTab | undefined>();
  const [localFeedbacks, setLocalFeedbacks] = useState(false);
  const open = route ? route.workoutId ?? null : localOpen;
  const setOpen = (id: string | number | null) => route ? route.selectWorkout(id === null ? undefined : String(id)) : setLocalOpen(id);
  const [menu, setMenu] = useState(false);
  const [ordering,setOrdering]=useState(false),[order,setOrder]=useState(plan.workouts.map((w,i)=>w.id??String(i))),[savingOrder,setSavingOrder]=useState(false),[orderError,setOrderError]=useState('');
  const orderLock=useRef(false);
  const reorder=(from:number,to:number)=>setOrder(ids=>{const next=[...ids];const [id]=next.splice(from,1);next.splice(to,0,id);return next;});
  const workoutIndex = plan.workouts.findIndex((workout, index) => open === (workout.id ?? index));
  if (workoutIndex >= 0) {
    const i = workoutIndex, w = plan.workouts[i];
    const loadTab = route ? route.loadTab : localLoadTab;
    if (studentView && (route ? route.feedbacks : localFeedbacks)) return <WorkoutSessions key={w.id ?? i} workout={w} />;
    if (studentView && loadTab) return <LoadEvolution key={w.id ?? i} workout={w} tab={loadTab} changeTab={tab => route?.changeLoadTab ? route.changeLoadTab(tab) : setLocalLoadTab(tab)} />;
    return <WorkoutWindow key={w.id ?? i} workout={w} close={() => setOpen(null)}
          reloadExercises={studentView ? undefined : reload}
          student={studentView ? { revision: plan.revision!, editable: plan.status === 'ativo' && plan.student?.linkStatus === 'active', reload } : undefined}
          addToGroup={editWorkout ? groupId => { editWorkout(i, true, groupId); } : undefined}
          saveExercises={studentView ? undefined : async (items, operation) => {
            if (operation === "order") {
              await api(`/workout-plans/${plan.id}/workouts/${w.id}/order`, "PUT", { revision: plan.revision, ids: items.map(item => item.id) });
            } else {
              await api(`/workout-plans/${plan.id}`, "PUT", { ...plan,
                workouts: plan.workouts.map((workout, wi) => wi === i ? { ...workout, exercises: items } : workout),
              });
            }
            await reload();
          }}
          saveSeries={studentView ? undefined : async (index, rows) => {
            await api(`/workout-plans/${plan.id}`, "PUT", { ...plan,
              workouts: plan.workouts.map((workout, wi) => wi !== i ? workout : { ...workout,
                exercises: workout.exercises.map((exercise, ei) => ei !== index ? exercise : { ...exercise, series: rows }),
              }),
            });
            await reload();
          }}
          edit={editWorkout ? () => { editWorkout(i, false); } : undefined}
          add={editWorkout ? () => { editWorkout(i, true); } : undefined} />;
  }
  if (studentView) return <StudentRoutineDetails plan={plan} openWorkout={id => { setLocalLoadTab(undefined); setLocalFeedbacks(false); setOpen(id); }} openHistory={(id, tab) => { if (route?.selectHistory) route.selectHistory(String(id), tab); else { setLocalFeedbacks(tab === 'feedbacks'); setLocalLoadTab(tab === 'graficos' ? tab : undefined); setOpen(id); } }} />;
  return <View style={{gap:16}}>
    <RoutineHeader plan={plan} edit={edit} options={edit?()=>setMenu(true):undefined}/>
    {edit&&add&&<View style={{flexDirection:'row',alignItems:'center',flexWrap:'wrap',gap:10}}><View style={{flex:1,minWidth:120}}><Label size={13} muted>{plan.workouts.length} treinos nesta rotina</Label></View><Button variant="secondary" onPress={()=>{setOrder(plan.workouts.map((w,i)=>w.id??String(i)));setOrdering(value=>!value);}}> {ordering?'Cancelar reordenação':'Reordenar treinos'} </Button><Button onPress={add}>+ Adicionar treino</Button></View>}
    {ordering&&<View style={{gap:8}}><Label size={12} muted>Arraste pela alça para mover. Pelo teclado, use Alt e as setas. Confirme para salvar a sequência.</Label><Notice error>{orderError}</Notice><Button disabled={savingOrder} onPress={async()=>{if(orderLock.current)return;orderLock.current=true;setSavingOrder(true);setOrderError('');try{await api('/workout-plans/'+plan.id,'PUT',{...plan,workouts:order.map(id=>plan.workouts.find((w,i)=>(w.id??String(i))===id)!)});setOrdering(false);await reload();}catch(e){setOrderError(e instanceof Error?e.message:'Não foi possível salvar a ordem.');}finally{setSavingOrder(false);orderLock.current=false;}}}>{savingOrder?'Salvando…':'Salvar ordem dos treinos'}</Button></View>}
    {!plan.workouts.length&&<Notice>Esta rotina ainda não possui treinos.</Notice>}
    <SortableExercises itemLabel="treino" ids={ordering?order:plan.workouts.map((w,i)=>w.id??String(i))} labels={Object.fromEntries(plan.workouts.map((w,i)=>[w.id??String(i),w.name]))} disabled={!ordering||savingOrder} reorder={reorder}>{(id,handle)=>{
      const i=plan.workouts.findIndex((w,wi)=>(w.id??String(wi))===id),w=plan.workouts[i];
      return <View style={{marginBottom:10}}><RoutineWorkoutRow highlighted={!!w.id&&highlighted.includes(w.id)} workout={w} index={i} handle={ordering?handle:undefined} open={()=>setOpen(w.id??i)} edit={!ordering&&editWorkout?()=>editWorkout(i,false):undefined} feedbacks={!ordering?<WorkoutFeedbacks workout={w} canSend={false} reload={reload} executionView/>:null}
/></View>;
    }}</SortableExercises>
    {menu && <Dialog title="Opções da rotina" onClose={() => setMenu(false)}>
      <View style={{ gap: 12 }}>
        <Button onPress={() => { setMenu(false); edit?.(); }}>Editar plano</Button>
        {archive && plan.status !== "arquivado" && <Button variant="secondary" onPress={() => { setMenu(false); archive(); }}>Arquivar plano</Button>}
        {remove && <Button variant="danger" onPress={() => { setMenu(false); remove(); }}>Excluir rotina</Button>}
      </View>
    </Dialog>}
  </View>;
}
export function WorkoutPlans({
  studentId,
  studentName,
  studentView = false,
  hideRoutineBack = false,
  route,
}: {
  route?: WorkoutRoute;
  studentId?: string;
  studentName?: string;
  studentView?: boolean;
  hideRoutineBack?: boolean;
}) {
  const { data, loading, error, reload } = useResource<Plan[]>(
    studentView ? "/me/workout-plans" : `/students/${studentId}/workout-plans`,
  );
  const t = useTheme();
  const dashboard=useStudentDashboard();
  const setDashboardDirty=dashboard?.setDirty;
  const [addChoice,setAddChoice]=useState<Plan|null>(null),[catalogPlan,setCatalogPlan]=useState<Plan|null>(null);
  const [importing,setImporting]=useState(false),[importError,setImportError]=useState('');const importLock=useRef(false);
  const [section, setSection] = useState("Rotinas de treino");
  const [filter, setFilter] = useState("Todas");
  const [localSelected, setLocalSelected] = useState<string | null>(null);
  const selected = route ? route.planId ?? null : localSelected;
  const plans = data?.filter((p) => (!studentId || p.studentId === studentId) && (!studentView || p.status === 'ativo' && !!p.publishedAt)) ?? [];
  const selectedPlan = plans.find(p => p.id === selected);
  const focusedPage = useIsFocused();
  const setSelected = (id: string | null) => route ? route.selectPlan(id ?? undefined) : setLocalSelected(id);
  const [actions, setActions] = useState<Plan | null>(null);
  const [initialGroup, setInitialGroup] = useState<string | undefined>();
  const [initialPicker, setInitialPicker] = useState(false);
  const [initialTemplatePicker, setInitialTemplatePicker] = useState(false);
  const [localInitialWorkout, setInitialWorkout] = useState<number | null>(null);
  const routeWorkoutIndex = selectedPlan?.workouts.findIndex(item => item.id === route?.workoutId) ?? -1;
  const initialWorkout = localInitialWorkout ?? (route?.editor && routeWorkoutIndex >= 0 ? routeWorkoutIndex : null);
  const [addingWorkout, setAddingWorkout] = useState(false);
  const [localEditing, setEditing] = useState<Plan | "new" | null>(null);
  const editing = localEditing ?? (route?.editor ? selectedPlan ?? null : null);
  const dirtyEditor=!!editing&&focusedPage;
  useEffect(()=>{setDashboardDirty?.(dirtyEditor);return()=>setDashboardDirty?.(false);},[dirtyEditor,setDashboardDirty]);
  const [programPicker, setProgramPicker] = useState(false);
  const [programData, setProgramData] = useState<PlanData | undefined>();
  const programs = useResource<Program[]>(programPicker ? "/programs" : null);
  const [archive, setArchive] = useState<Plan | null>(null);
  const [remove, setRemove] = useState<Plan | null>(null);
  const [publish, setPublish] = useState<Plan | null>(null);
  const [success, setSuccess] = useState("");
  const [highlighted,setHighlighted]=useState<string[]>([]);
  useEffect(()=>{if(!highlighted.length)return;const timer=setTimeout(()=>setHighlighted([]),8000);return()=>clearTimeout(timer);},[highlighted]);
  const [studentReloading, setStudentReloading] = useState(false);
  const closeEditor = () => { setEditing(null); setProgramData(undefined); setAddingWorkout(false); setInitialWorkout(null); setInitialPicker(false); setInitialTemplatePicker(false); setInitialGroup(undefined); route?.selectWorkout(undefined); void reload(); };
  const visible = plans.filter(p => {
    if (section === "Arquivadas") return p.status === "arquivado";
    if (p.status === "arquivado") return false;
    if (filter === "Rascunhos") return p.status === "rascunho";
    if (filter === "Atuais") return p.status === "ativo" && p.startsAt <= today() && (!p.endsAt || p.endsAt >= today());
    if (filter === "Futuras") return p.status === "ativo" && p.startsAt > today();
    if (filter === "Encerradas") return p.status === "ativo" && !!p.endsAt && p.endsAt < today();
    return true;
  });
  if (studentView && !selectedPlan) return <WorkoutProgramList plans={plans} loading={loading || studentReloading} error={error}
    open={id => setSelected(id)} retry={() => {
      setStudentReloading(true);
      void reload().finally(() => setStudentReloading(false));
    }} />;
  if (editing && studentId) return focusedPage ? <>
        <RoutineTrail plan={editing==="new"?undefined:editing} route={route}/>
        <WorkoutScreen
          hideHeader
          title={addingWorkout ? "Adicionar treino" : editing === "new" ? "Criar plano" : "Editar plano"}
          backLabel="Voltar à rotina"
          back={closeEditor}
        >
          <PlanForm
            initialData={programData}
            addingWorkout={addingWorkout}
            studentId={studentId}
            initialWorkout={initialWorkout}
            initialPicker={initialPicker || !!route?.picker}
            initialGroup={initialGroup ?? route?.groupId}
            initialTemplatePicker={initialTemplatePicker}
            plan={editing === "new" ? undefined : editing}
            cancel={closeEditor}
            exit={closeEditor}
            done={(saved) => {
              if (editing === "new") {
                setSection("Rotinas de treino");
                setFilter("Todas");
                setSelected(null);
              }
              setInitialWorkout(null); setInitialPicker(false); setInitialGroup(undefined);
              setInitialTemplatePicker(false);
              setEditing(null);
              route?.selectWorkout(undefined);
              setProgramData(undefined);
              setAddingWorkout(false);
              setSuccess(saved.status === "rascunho" ? "Rascunho salvo. O aluno ainda não vê os treinos. Toque em Liberar para o aluno quando estiver pronto." : saved.status === "ativo" ? "Rotina salva e liberada para o aluno." : "Plano arquivado salvo.");
              void reload();
            }}
          />
        </WorkoutScreen>
  </> : null;
  return (
    <View style={{ gap: 16 }}>
      {!studentView&&selectedPlan&&<RoutineTrail plan={selectedPlan} route={route}/>}
      <Notice>{success}</Notice>
      <Notice error>{error}</Notice>
      {loading && <Notice>Carregando rotinas…</Notice>}
      {!!selected&&!selectedPlan&&!loading&&!error&&<Notice error>Rotina não encontrada ou indisponível.</Notice>}
      {error && <Button onPress={() => void reload()}>Tentar novamente</Button>}
      {selectedPlan ? <>
        {!hideRoutineBack && !route?.workoutId && (studentView
          ? <StudentPageHeader title="Minha rotina" backLabel="Voltar às rotinas" back={() => setSelected(null)} />
          : <FloatingBackButton label="Voltar às rotinas" onPress={() => setSelected(null)} priority={1}/>)}
        <PlanDetails key={selectedPlan.id+"-"+selectedPlan.revision} route={route} plan={selectedPlan} highlighted={highlighted} studentView={studentView} reload={reload}
          editWorkout={studentView ? undefined : (index, picker, groupId) => {
            setInitialGroup(groupId);
            setInitialWorkout(index); setInitialPicker(picker); setEditing(selectedPlan);
            route?.selectEditor?.(selectedPlan.id, selectedPlan.workouts[index].id, picker, groupId);
          }}
          add={studentView?undefined:()=>setAddChoice(selectedPlan)} edit={studentView ? undefined : () => { setEditing(selectedPlan); route?.selectEditor?.(selectedPlan.id); }}
          archive={studentView ? undefined : () => setArchive(selectedPlan)} remove={studentView ? undefined : () => setRemove(selectedPlan)} />
      </> : <TrainingSurface>
        {!studentView&&<TrainingHeading name={studentName} embedded/>}
        <View style={{padding:16,gap:16}}>
        <View style={{ flexDirection: "row", gap: 6 }}>
          {["Rotinas de treino", "Arquivadas"].map(value => <Pressable key={value} accessibilityRole="tab" accessibilityLabel={value}
            aria-selected={section === value} onPress={() => setSection(value)}
            style={{ flex: 1, minHeight: 44, justifyContent: "center", alignItems: "center", borderRadius: 6,
              borderWidth:1,borderColor:section===value?t.accent:t.border,backgroundColor: section === value ? t.accentSoft : t.backgroundElement,boxShadow:section===value?`inset 0 -5px 15px ${t.brand}18`:undefined,
              borderBottomWidth: 3, borderBottomColor: section === value ? t.accent : "transparent" }}>
            <Label size={13} bold>{value}</Label>
          </Pressable>)}
        </View>
        <View style={{gap:16}}>
          {!studentView&&<View style={{flexDirection:'row',flexWrap:'wrap',gap:12}}><TrainingAction primary icon={Plus} title="Criar rotina" description="Monte uma nova rotina do zero" onPress={()=>setEditing('new')}/><TrainingAction icon={Layers} title="Usar treino" description="Aplique um treino já criado como rotina" onPress={()=>{setInitialTemplatePicker(true);setEditing('new');}}/><TrainingAction icon={CalendarDays} title="Usar rotina de Programas" description="Crie uma rotina a partir de um programa" onPress={()=>setProgramPicker(true)}/></View>}
          {section !== "Arquivadas" && <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {["Todas", "Atuais", "Futuras", "Encerradas", ...(!studentView ? ["Rascunhos"] : [])].map(value =>
              <Pressable key={value} accessibilityRole="button" accessibilityLabel={`Filtrar rotinas: ${value}`} aria-pressed={filter === value}
                onPress={() => setFilter(value)} style={{ minHeight: 36, paddingHorizontal: 10, justifyContent: "center", borderRadius: 5, backgroundColor: filter === value ? t.accentSoft : t.background }}>
                <Label size={12}>{value}</Label>
              </Pressable>)}
          </View>}
          {!loading && !error && !visible.length && <Notice>{section === "Arquivadas" ? "Nenhuma rotina arquivada." : "Nenhuma rotina neste filtro."}</Notice>}
          {visible.map(plan => <RoutineCard key={plan.id} plan={plan} onOpen={() => setSelected(plan.id)}
            onEdit={!studentView?()=>setEditing(plan):undefined}
            onPublish={!studentView && plan.status === "rascunho" ? () => setPublish(plan) : undefined}
            onActions={studentView ? undefined : () => setActions(plan)} />)}
        </View>
        </View>
      </TrainingSurface>}
      {addChoice&&<Dialog title="Adicionar treino à rotina" onClose={()=>setAddChoice(null)}><Label muted>Crie uma nova prescrição ou reutilize um treino do seu catálogo.</Label><View style={{gap:12,marginTop:16}}><TrainingAction primary icon={Plus} title="Criar treino do zero" description="Monte uma prescrição para esta rotina" onPress={()=>{const plan=addChoice;setAddChoice(null);setAddingWorkout(true);setInitialWorkout(plan.workouts.length);setEditing({...plan,workouts:[...plan.workouts,{name:'Treino '+String.fromCharCode(65+plan.workouts.length),subtitle:'',instructions:'',exercises:[]}]});}}/><TrainingAction icon={Layers} title="Usar treino do catálogo" description="Importe um treino que você já preparou" onPress={()=>{setCatalogPlan(addChoice);setImportError('');setAddChoice(null);}}/></View></Dialog>}
      {catalogPlan&&<Dialog title="Adicionar treinos do catálogo" onClose={()=>{if(!importing)setCatalogPlan(null);}}><Notice>Rotina: {catalogPlan.title}. As cópias serão adicionadas ao final, na ordem da seleção. A publicação atual será mantida. Nomes iguais ficam em treinos separados.</Notice><Notice error>{importError}</Notice><PreparedWorkouts selectionLimit={30-catalogPlan.workouts.length} selectionBusy={importing} selectMany={async models=>{if(importLock.current)return;importLock.current=true;setImporting(true);setImportError('');try{const saved=await api<Plan>('/workout-plans/'+catalogPlan.id+'/import','POST',{revision:catalogPlan.revision,items:models.map(model=>({id:model.id,revision:model.revision}))});setHighlighted(saved.workouts.filter(w=>!catalogPlan.workouts.some(old=>old.id===w.id)).flatMap(w=>w.id?[w.id]:[]));setCatalogPlan(null);setSuccess(models.length+' treino(s) adicionado(s) à rotina.');await reload();}catch(e){setImportError(e instanceof Error?e.message:'Não foi possível importar.');}finally{importLock.current=false;setImporting(false);}}}/></Dialog>}
      {programPicker && <Dialog title="Escolher rotina" onClose={() => setProgramPicker(false)}>
        <Notice error>{programs.error}</Notice>
        {programs.loading && <Notice>Carregando rotinas…</Notice>}
        {programs.error && <Button onPress={() => void programs.reload()}>Tentar novamente</Button>}
        {!programs.loading && !programs.error && !programs.data?.length && <Notice>Crie uma rotina com treinos na página Programas.</Notice>}
        {programs.data?.map(program => <Card key={program.id}>
          <Label bold>{program.name}</Label><Label muted>{program.workouts?.length ?? 0} treino(s)</Label>
          <Button disabled={!program.workouts?.length || program.workouts.some(w => w.exercises.some(e => !e.exercise || e.exercise.status !== "ativo" || e.alternativeExerciseId && (!e.alternativeExercise || e.alternativeExercise.status !== "ativo")))} label={`Usar rotina ${program.name}`} onPress={() => {
            setProgramData({ title: program.name, objective: program.description || "Adaptação", difficulty: "Iniciante", startsAt: today(), endsAt: null, instructions: program.sessions, status: "rascunho", workouts: program.workouts!.map(copyPreparedWorkout) });
            setProgramPicker(false); setEditing("new");
          }}>Usar esta rotina</Button>
        </Card>)}
      </Dialog>}
      {actions && <Dialog title={actions.title} onClose={() => setActions(null)}>
        <View style={{ gap: 12 }}>
          <Button variant="secondary" onPress={() => { setSelected(actions.id); setActions(null); }}>Ver treinos</Button>
          <Button onPress={() => { setEditing(actions); setActions(null); }}>Editar plano</Button>
          {actions.status !== "arquivado" && <Button variant="secondary" onPress={() => { setArchive(actions); setActions(null); }}>Arquivar plano</Button>}
          <Button variant="danger" onPress={() => { setRemove(actions); setActions(null); }}>Excluir rotina</Button>
        </View>
      </Dialog>}
      {archive && (
        <Confirm
          title="Arquivar plano?"
          description="A rotina ficará oculta para o aluno. Sessões em andamento desta rotina serão encerradas, preservando o progresso registrado e o histórico concluído."
          onClose={() => setArchive(null)}
          onConfirm={async () => {
            await api(`/workout-plans/${archive.id}`, "PUT", {
              ...archive,
              status: "arquivado",
            });
            setSuccess("Plano arquivado.");
            await reload();
          }}
        />
      )}
      {remove && <Confirm title="Excluir rotina?" description={`Excluir a rotina “${remove.title}”? Ela será removida das listas do professor e do aluno. Sessões em andamento serão encerradas; o histórico concluído, fotos e publicações serão preservados. Esta ação não pode ser desfeita pela interface.`}
        onClose={() => setRemove(null)} onConfirm={async () => {
          await api(`/workout-plans/${remove.id}`, 'DELETE', { revision: remove.revision });
          if (selected === remove.id) setSelected(null);
          setSuccess('Rotina excluída. Histórico preservado.');
          await reload();
        }} />}
      {publish && <Confirm
        title="Liberar rotina para o aluno?"
        description="O aluno vinculado poderá consultar todos os treinos desta rotina."
        onClose={() => setPublish(null)}
        onConfirm={async () => {
          await api(`/workout-plans/${publish.id}`, "PUT", { ...publish, status: "ativo" });
          setSuccess("Rotina liberada para o aluno.");
          await reload();
        }}
      />}
    </View>
  );
}

function RoutineTrail({plan,route}:{plan?:Plan;route?:WorkoutRoute}){const workout=plan?.workouts.find(w=>w.id===route?.workoutId);return <View accessibilityLabel="Navegação da rotina" style={{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:8}}><Pressable accessibilityRole="button" accessibilityLabel="Voltar às rotinas de treino" onPress={()=>route?.selectPlan()} style={{minHeight:44,justifyContent:'center'}}><Label size={12} muted>Rotinas de treino</Label></Pressable>{plan&&<><Label muted>/</Label><Pressable accessibilityRole="button" accessibilityLabel={'Voltar à rotina '+plan.title} onPress={()=>route?.selectWorkout()} style={{minHeight:44,justifyContent:'center'}}><Label size={12} bold>{plan.title}</Label></Pressable></>}{workout&&<><Label muted>/</Label><Label size={12}>{workout.name}</Label></>}</View>;}
