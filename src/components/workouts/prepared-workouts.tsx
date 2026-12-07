import { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import Folder from "lucide-react-native/icons/folder";
import ChevronRight from "lucide-react-native/icons/chevron-right";
import { useTheme } from "@/hooks/use-theme";
import { Button, Card, Confirm, Dialog, Empty, Field, Label, Notice } from "@/components/personal/ui";
import { useResource } from "@/features/personal/use-resource";
import { api, message } from "@/features/personal/api";
import { copyPreparedWorkout, workoutTemplateSchema, type WorkoutData, type WorkoutTemplate, type WorkoutFolder } from "../../../shared/workouts";
import { identifyWorkout, prescriptionKey, WorkoutEditor } from "./workout-editor";
import { SaveForm } from "./form";
import { canPersistExerciseOrder } from "../../../shared/workout-groups";
import { CatalogExerciseList } from "./catalog-exercise-list";
import { PageHeader } from "../studio/page-header";
import { SearchInput } from "../studio/search-input";
import { StudioAction, studioWebProps } from "../studio/controls";
import { WorkoutTemplateCard, WorkoutSkeleton } from "../studio/workout-template-card";
import { DropdownMenu } from "../studio/dropdown-menu";

function PreparedWorkoutForm({ template, done, cancel, clone = false, folderId = null }: {
  template?: WorkoutTemplate; done: () => void; cancel: () => void; clone?: boolean; folderId?: string | null;
}) {
  const [data, setData] = useState<WorkoutData>(() => identifyWorkout(template ? { ...copyPreparedWorkout(template), ...(clone ? { name: template.name.slice(0, 152) + " (clone)" } : { exercises: template.exercises }) } : {
    name: "", subtitle: "", instructions: "", exercises: [],
  }));
  const [revision, setRevision] = useState(clone ? undefined : template?.revision);
  const [pending, setPending] = useState(false);
  const [focused, setFocused] = useState(false);
  const [discard, setDiscard] = useState(false);
  return <Card style={focused ? { padding: 0, borderWidth: 0, backgroundColor: 'transparent' } : undefined}>
    {!focused && <Label size={20} bold>{clone ? "Clonar treino" : template ? "Editar treino" : "Criar treino"}</Label>}
    <SaveForm hideActions={focused} label="Salvar treino" cancel={() => setDiscard(true)} save={async options => {
      if (pending && !options?.composition) throw new Error("Confirme ou cancele a prescrição aberta antes de salvar.");
      const parsed = workoutTemplateSchema.safeParse({ ...data, revision, folderId: template?.folderId ?? folderId });
      if (!parsed.success) throw new Error(parsed.error.issues.map(issue => issue.message).join(" · "));
      await api(template && !clone ? `/workout-templates/${template.id}` : "/workout-templates", template && !clone ? "PUT" : "POST", parsed.data);
      done();
    }}>
      <WorkoutEditor screenChanged={setFocused} workout={data} change={setData} pending={setPending} persistOrder={template && !clone && canPersistExerciseOrder(template.exercises, data.exercises) ? async items => {
        const result = await api<{ revision: number }>("/workout-templates/" + template.id + "/order", "PUT", { revision, ids: items.map(prescriptionKey) });
        setRevision(result.revision);
      } : undefined} />
    </SaveForm>
    {discard && <Confirm title="Descartar edição do treino?"
      description="As alterações ainda não foram salvas." onClose={() => setDiscard(false)} onConfirm={async () => cancel()} />}
  </Card>;
}

export function PreparedWorkouts({ select, folderId, openFolder, closeFolder }: {
  select?: (workout: WorkoutData) => void; folderId?: string | null;
  openFolder?: (id: string) => void; closeFolder?: () => void;
}) {
  const t = useTheme();
  const { data, loading, error, reload } = useResource<WorkoutTemplate[]>("/workout-templates");
  const folders = useResource<WorkoutFolder[]>("/workout-templates/folders");
  const [localFolder, setLocalFolder] = useState<string | null>(null);
  const folder = folderId === undefined ? localFolder : folderId;
  const navigate = (id: string | null) => {
    setSearch(""); setExpanded(null); setMenu(null); setEditing(null);
    if (id) { if (openFolder) openFolder(id); else setLocalFolder(id); }
    else if (closeFolder) closeFolder(); else setLocalFolder(null);
  };
  const [newFolder, setNewFolder] = useState(false);
  const [renameFolder, setRenameFolder] = useState<WorkoutFolder | null>(null);
  const [removeFolder, setRemoveFolder] = useState<WorkoutFolder | null>(null);
  const [folderName, setFolderName] = useState("");
  const [move, setMove] = useState<WorkoutTemplate | null>(null);
  const [destination, setDestination] = useState<string | null>(null);
  const [clone, setClone] = useState(false);
  const [actionError, setActionError] = useState("");
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<WorkoutTemplate | "new" | null>(null);
  const [remove, setRemove] = useState<WorkoutTemplate | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [success, setSuccess] = useState("");
  const [menu, setMenu] = useState<string | null>(null);
  useEffect(() => { setSearch(""); setExpanded(null); setEditing(null); setMenu(null); }, [folder]);
  useEffect(() => { if (success) { const timer = setTimeout(() => setSuccess(""), 4000); return () => clearTimeout(timer); } }, [success]);
  const normalize = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const query = normalize(search.trim());
  const currentFolder = folders.data?.find(item => item.id === folder);
  const ready = !loading && !folders.loading && !error && !folders.error;
  const visibleFolders = (folders.data ?? []).filter(item => normalize(item.name).includes(query));
  const count = (id: string) => (data ?? []).filter(item => item.folderId === id).length;
  const visible = (data ?? []).filter(template => (folder ? template.folderId === folder : query || !template.folderId) && normalize(template.name).includes(query));
  const run = async (action: () => Promise<void>) => {
    if (busy) return;
    setBusy(true); setActionError("");
    try { await action(); } catch (error) { setActionError(message(error)); }
    finally { setBusy(false); }
  };
  return <View style={{ gap: 28, flexGrow: 1 }}>
    {!!folder && <View style={{ gap: 12 }}>
      <Label size={12} muted>Biblioteca / Catálogo de treinos / {currentFolder?.name ?? "Pasta"}</Label>
      <StudioAction label="Voltar ao catálogo" onPress={() => navigate(null)} style={{ alignSelf: "flex-start" }}>← Voltar ao catálogo</StudioAction>
    </View>}
    {select ? <View style={{ gap: 12 }}><Label size={22} bold>{currentFolder?.name ?? "Catálogo de treinos"}</Label><Label muted>Selecione um treino para copiar para o plano deste aluno. Você poderá ajustar a cópia antes de salvar.</Label></View> : <PageHeader title={currentFolder?.name ?? "Catálogo de treinos"}
      description="Monte treinos com sua biblioteca e reutilize nos planos dos alunos."
      note="Alterar um modelo não muda as prescrições já copiadas."
      action={!editing && ready && (!folder || currentFolder) ? <StudioAction primary label="+ Criar treino" onPress={() => { setClone(false); setEditing("new"); }}>+ Criar treino</StudioAction> : undefined} />}
    {!!currentFolder && <View style={{ flexDirection: "row", gap: 10, alignItems: "center" }}><Folder size={24} color={t.accent} /><Label muted>{count(currentFolder.id)} {count(currentFolder.id) === 1 ? "modelo" : "modelos"}</Label></View>}
    {!!success && <View accessibilityLiveRegion="polite"><Label size={13} muted>{success}</Label></View>}
    <Notice error>{error}</Notice>
    <Notice error>{actionError || folders.error}</Notice>
    {(error || folders.error) && <Button onPress={() => { void reload(); void folders.reload(); }}>Tentar novamente</Button>}
    {editing ? <PreparedWorkoutForm key={editing === "new" ? "new" : editing.id}
      template={editing === "new" ? undefined : editing} clone={clone} folderId={folder} cancel={() => setEditing(null)}
      done={() => { setEditing(null); setSuccess("Treino salvo."); void reload(); }} /> : <>
      <SearchInput label={folder ? "Buscar treinos nesta pasta" : "Buscar pastas e treinos"} value={search} onChange={setSearch} />
      {!!query && <StudioAction onPress={() => setSearch("")} style={{ alignSelf: "flex-start" }}>Limpar busca</StudioAction>}
      {(loading || folders.loading) && <WorkoutSkeleton />}
      {ready && folder && !currentFolder && <Empty title="Pasta não encontrada" description="Ela pode ter sido excluída ou não estar disponível para sua conta. Volte ao catálogo para continuar." />}
      {ready && !folder && <View style={{ gap: 12 }}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
          <Label size={19} bold>{query ? "Pastas encontradas" : "Suas pastas"}</Label>
          {!select && <StudioAction onPress={() => { setFolderName(""); setNewFolder(true); }}>Nova pasta</StudioAction>}
        </View>
        {visibleFolders.map(item => <View key={item.id} style={{ borderRadius: 16, borderWidth: 1, borderColor: t.border, backgroundColor: t.background }}>
          <Pressable {...studioWebProps} accessibilityRole="button" accessibilityLabel={`Abrir pasta ${item.name}`} onPress={() => navigate(item.id)}
            style={({ pressed }) => ({ minWidth: 0, minHeight: 88, padding: 18, paddingRight: select ? 18 : 74, flexDirection: "row", alignItems: "center", gap: 14, opacity: pressed ? 0.7 : 1 })}>
            <Folder size={26} color={t.accent} strokeWidth={1.75} />
            <View style={{ flex: 1, minWidth: 0 }}><Label bold>{item.name}</Label><Label size={12} muted>{count(item.id)} {count(item.id) === 1 ? "modelo" : "modelos"}</Label></View>
            <ChevronRight size={18} color={t.textSecondary} />
          </Pressable>
          {!select && <View style={{ position: "absolute", right: 12, top: 22 }}><DropdownMenu label={item.name} open={menu === item.id} setOpen={value => setMenu(value ? item.id : null)}
            rename={() => { setFolderName(item.name); setRenameFolder(item); }} remove={() => setRemoveFolder(item)} /></View>}
        </View>)}
        {!query && !visibleFolders.length && <Empty title="Nenhuma pasta ainda" description="Organize seus modelos criando uma pasta." />}
      </View>}
      {ready && (!folder || currentFolder) && <View style={{ gap: 16 }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 12 }}><Label size={19} bold>{query ? "Treinos encontrados" : folder ? "Modelos desta pasta" : "Treinos sem pasta"}</Label><Label size={12} muted>{visible.length} {visible.length === 1 ? "modelo" : "modelos"}</Label></View>
      {!visible.length && (!query || folder || !visibleFolders.length) && <Empty title={query ? "Nenhum resultado encontrado" : folder ? "Esta pasta está vazia" : "Nenhum treino sem pasta"}
        description={query ? "Tente outro nome ou limpe a busca." : select ? "Crie modelos na seção Catálogo de treinos da sua conta de personal." : folder ? "Crie um treino aqui ou mova um modelo do catálogo para esta pasta." : "Novos modelos criados no catálogo aparecerão aqui até serem movidos para uma pasta."} />}
      {visible.map(template => {
        const unavailable = template.exercises.some(item => !item.exercise || item.exercise.status !== "ativo");
        return <WorkoutTemplateCard key={template.id} name={template.name} subtitle={template.subtitle} count={template.exercises.length} actions={<>
            <StudioAction onPress={() => setExpanded(expanded === template.id ? null : template.id)}>
              {expanded === template.id ? "Recolher modelo" : "Ver modelo"}
            </StudioAction>
            {select ? <Button disabled={unavailable} label={`Usar treino ${template.name}`} onPress={() => select(copyPreparedWorkout(template))}>Usar este treino</Button> : <>
              <StudioAction label={`Editar treino ${template.name}`} onPress={() => { setClone(false); setSuccess(""); setEditing(template); }}>Editar</StudioAction>
              <DropdownMenu label={template.name} open={menu === template.id} setOpen={value => setMenu(value ? template.id : null)} remove={() => setRemove(template)}
                clone={() => { setClone(true); setEditing(template); }} move={() => { setDestination(template.folderId ?? null); setActionError(""); setMove(template); }}
                duplicate={() => void run(async () => { await api(`/workout-templates/${template.id}/duplicate`, "POST", {}); setSuccess("Treino duplicado."); await reload(); })} />
            </>}
          </>}>
          <Label size={12} muted>{folders.data?.find(item => item.id === template.folderId)?.name ?? "Sem pasta"}</Label>
          {unavailable && <Notice>Este modelo contém exercício indisponível. Edite-o na seção Catálogo de treinos antes de usar.</Notice>}
          {expanded === template.id && <View style={{ gap: 12, paddingTop: 12 }}>
            {!!template.instructions && <Notice>{template.instructions}</Notice>}
            <CatalogExerciseList items={template.exercises} />
          </View>}
        </WorkoutTemplateCard>;
      })}</View>}
    </>}
    {remove && <Confirm title="Excluir treino?" description="As cópias já salvas nos planos dos alunos serão preservadas."
      onClose={() => setRemove(null)} onConfirm={async () => {
        await api(`/workout-templates/${remove.id}`, "DELETE");
        setSuccess("Treino excluído."); await reload();
      }} />}
    {newFolder && <Dialog title="Criar pasta" onClose={() => setNewFolder(false)}><SaveForm label="Salvar pasta" cancel={() => setNewFolder(false)} save={async () => {
      await api<WorkoutFolder>("/workout-templates/folders", "POST", { name: folderName });
      await folders.reload(); setNewFolder(false); setSuccess("Pasta criada.");
    }}><Field label="Nome da pasta" value={folderName} onChangeText={setFolderName} /></SaveForm></Dialog>}
    {renameFolder && <Dialog title="Renomear pasta" onClose={() => setRenameFolder(null)}><SaveForm label="Salvar pasta" cancel={() => setRenameFolder(null)} save={async () => {
      await api(`/workout-templates/folders/${renameFolder.id}`, "PUT", { name: folderName });
      await folders.reload(); setRenameFolder(null); setSuccess("Pasta renomeada.");
    }}><Field label="Nome da pasta" value={folderName} onChangeText={setFolderName} /></SaveForm></Dialog>}
    {removeFolder && <Confirm title={`Excluir pasta ${removeFolder.name}?`} description={`Os ${count(removeFolder.id)} modelos desta pasta serão movidos para Treinos sem pasta. Nenhum modelo ou treino prescrito aos alunos será excluído.`}
      onClose={() => setRemoveFolder(null)} onConfirm={async () => {
        await api(`/workout-templates/folders/${removeFolder.id}`, "DELETE");
        await Promise.all([reload(), folders.reload()]); setSuccess("Pasta excluída. Modelos preservados.");
      }} />}
    {move && <Dialog title={`Mover para pasta: ${move.name}`} onClose={() => { if (!busy) setMove(null); }}>
      <Notice error>{actionError}</Notice>
      {[{ id: null, name: "Sem pasta" }, ...(folders.data ?? [])].map(item => <Button key={item.id ?? "root"} variant={destination === item.id ? "primary" : "secondary"} disabled={busy} label={`Mover para ${item.name}`} onPress={() => setDestination(item.id)}>
        {item.name}{(move.folderId ?? null) === item.id ? " (pasta atual)" : ""}{destination === item.id ? " ✓" : ""}
      </Button>)}
      <Button disabled={busy || destination === (move.folderId ?? null)} onPress={() => void run(async () => {
        await api(`/workout-templates/${move.id}/folder`, "PUT", { folderId: destination, revision: move.revision });
        setMove(null); setSuccess("Pasta do treino atualizada."); await reload();
      })}>Confirmar movimentação</Button>
    </Dialog>}
    {!select && !editing && <View style={{ marginTop: "auto", paddingTop: 64 }}><Label size={11} muted>Tá Pago Personal · Presença. Evolução. Resultado.</Label></View>}
  </View>;
}
