import { useEffect, useRef, useState } from "react";
import { Platform, Pressable, View } from "react-native";
import Folder from "lucide-react-native/icons/folder";
import ChevronRight from "lucide-react-native/icons/chevron-right";
import Check from "lucide-react-native/icons/check";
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
import { CatalogDrag, CatalogDragRow, CatalogDropZone, useCatalogDragging } from './catalog-drag';

function FolderDestinations({ folders, current }: { folders: WorkoutFolder[]; current: string | null }) {
 const dragging = useCatalogDragging();
 if (!dragging || !current) return null;
 return <View style={{ gap: 10 }}><Label muted>Solte em outro destino</Label>
  {[{ id: null, name: 'Sem pasta' }, ...folders.filter(item => item.id !== current)].map(item => <CatalogDropZone key={item.id ?? 'root'} folderId={item.id} name={item.name}><Card><Label bold>{item.name}</Label></Card></CatalogDropZone>)}
 </View>;
}

function PreparedWorkoutForm({ template, done, cancel, clone = false, folderId = null }: {
 template?: WorkoutTemplate; done: () => void; cancel: () => void; clone?: boolean; folderId?: string | null;
}) {
 const [data, setData] = useState<WorkoutData>(() => identifyWorkout(template ? { ...copyPreparedWorkout(template), ...(clone ? { name: template.name.slice(0, 152) + " (clone)" } : { exercises: template.exercises }) } : {
  name: "", subtitle: "", instructions: "", exercises: [],
 }));
 const [revision, setRevision] = useState(clone ? undefined : template?.revision);
 const [savedExercises, setSavedExercises] = useState(template?.exercises);
 const [pending, setPending] = useState(false);
 const [focused, setFocused] = useState(false);
 const [discard, setDiscard] = useState(false);
 return <Card style={{ padding: 0, borderWidth: 0, backgroundColor: 'transparent' }}>
  {!focused && (clone||!template) && <Label size={24} bold>{clone ? "Clonar treino" : template ? "Editar treino" : "Criar treino"}</Label>}
  <SaveForm hideActions={focused} label="Salvar treino" cancel={() => setDiscard(true)} save={async options => {
   if (pending && !options?.composition) throw new Error("Confirme ou cancele a prescrição aberta antes de salvar.");
   const parsed = workoutTemplateSchema.safeParse({ ...data, revision, folderId: template?.folderId ?? folderId });
   if (!parsed.success) throw new Error(parsed.error.issues.map(issue => issue.message).join(" · "));
   await api(template && !clone ? `/workout-templates/${template.id}` : "/workout-templates", template && !clone ? "PUT" : "POST", parsed.data);
   done();
  }}>
   <WorkoutEditor persistExercises={template && !clone ? async exercises => {
    const parsed = workoutTemplateSchema.parse({ ...data, exercises, revision, folderId: template.folderId ?? null });
    const result = await api<{ revision: number }>('/workout-templates/' + template.id, 'PUT', parsed);
    setRevision(result.revision);
    setData(current => ({ ...current, exercises }));
    setSavedExercises(exercises);
   } : undefined} initialMetadataOpen={clone || !template} screenChanged={setFocused} workout={data} change={setData} pending={setPending} persistOrder={template && !clone && canPersistExerciseOrder(savedExercises, data.exercises) ? async items => {
    const result = await api<{ revision: number }>("/workout-templates/" + template.id + "/order", "PUT", { revision, ids: items.map(prescriptionKey) });
    setRevision(result.revision);
   } : undefined} />
  </SaveForm>
  {discard && <Confirm title="Descartar edição do treino?"
   description="As alterações ainda não foram salvas." onClose={() => setDiscard(false)} onConfirm={async () => cancel()} />}
 </Card>;
}

export function PreparedWorkouts({ select:selectOne, selectMany, selectionBusy=false, selectionLimit=30, folderId, openFolder, closeFolder }: {
 selectMany?: (models:WorkoutTemplate[])=>Promise<void>; selectionBusy?:boolean; selectionLimit?:number;
 select?: (workout: WorkoutData) => void; folderId?: string | null;
 openFolder?: (id: string) => void; closeFolder?: () => void;
}) {
 const select:((workout:WorkoutData)=>void)|undefined=selectOne??(selectMany?()=>{}:undefined);
 const t = useTheme();
 const { data, loading, error, reload } = useResource<WorkoutTemplate[]>("/workout-templates");
 const folders = useResource<WorkoutFolder[]>("/workout-templates/folders");
 const [localFolder, setLocalFolder] = useState<string | null>(null);
 const folder = folderId === undefined ? localFolder : folderId;
 const navigate = (id: string | null) => {
  setSearch(""); setExpanded(null); setMenu(null); setEditing(null); if(!selectMany)setSelected([]);
  if (id) { if (openFolder) openFolder(id); else setLocalFolder(id); }
  else if (closeFolder) closeFolder(); else setLocalFolder(null);
 };
 const [newFolder, setNewFolder] = useState(false);
 const [renameFolder, setRenameFolder] = useState<WorkoutFolder | null>(null);
 const [removeFolder, setRemoveFolder] = useState<WorkoutFolder | null>(null);
 const [folderName, setFolderName] = useState("");
 const [move, setMove] = useState<WorkoutTemplate[] | null>(null);
 const [destination, setDestination] = useState<string | null>(null);
 const [destinationSearch, setDestinationSearch] = useState('');
 const [clone, setClone] = useState(false);
 const [actionError, setActionError] = useState("");
 const [localBusy, setBusy] = useState(false);
 const busy=localBusy||selectionBusy;
 const [editing, setEditing] = useState<WorkoutTemplate | "new" | null>(null);
 const [remove, setRemove] = useState<WorkoutTemplate | null>(null);
 const [expanded, setExpanded] = useState<string | null>(null);
 const [search, setSearch] = useState("");
 const [success, setSuccess] = useState("");
 const [menu, setMenu] = useState<string | null>(null);
 const [selected, setSelected] = useState<string[]>([]);
 const [sort, setSort] = useState<'manual' | 'name'>('manual');
 const [optimistic, setOptimistic] = useState<WorkoutTemplate[] | null>(null);
 const [removeBatch, setRemoveBatch] = useState(false);
 const mutation = useRef(false);
 const models = optimistic ?? data ?? [];
 useEffect(() => { setSearch(""); setExpanded(null); setEditing(null); setMenu(null); }, [folder]);
 useEffect(() => { if(!selectMany)setSelected([]); }, [folder, search, sort,selectMany]);
 useEffect(() => { if (success) { const timer = setTimeout(() => setSuccess(""), 4000); return () => clearTimeout(timer); } }, [success]);
 const normalize = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
 const query = normalize(search.trim());
 const currentFolder = folders.data?.find(item => item.id === folder);
 const ready = !loading && !folders.loading && !error && !folders.error;
 const visibleFolders = (folders.data ?? []).filter(item => normalize(item.name).includes(query));
 const count = (id: string) => models.filter(item => item.folderId === id).length;
 const visible = models.filter(template => (folder ? template.folderId === folder : query || !template.folderId) && normalize(template.name).includes(query));
 if (sort === 'name') visible.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
 const manual = sort === 'manual' && !query;
 const run = async (action: () => Promise<void>) => {
  if (mutation.current) return;
  mutation.current = true;
  setBusy(true); setActionError("");
  try { await action(); } catch (error) { setActionError(message(error)); }
  finally { mutation.current = false; setBusy(false); }
 };
 const organize = (action: 'move' | 'reorder' | 'delete', ids: string[], destination: string | null) => run(async () => {
  const rows = ids.map(id => models.find(item => item.id === id)!);
  if (rows.some(row => !row)) throw new Error('Atualize o catálogo antes de continuar.');
  if (action === 'move' && rows.every(row => (row.folderId ?? null) === destination)) return;
  const top = Math.max(-1, ...models.filter(item => (item.folderId ?? null) === destination).map(item => item.position ?? 0)) + 1;
  const pending = models.flatMap(item => {
   const index = ids.indexOf(item.id);
   if (index < 0) return [item];
   if (action === 'delete') return [];
   return [{ ...item, folderId: destination, position: action === 'reorder' ? index : top + index }];
  }).sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
  setOptimistic(pending);
  try {
   await api('/workout-templates/organize', 'PUT', { action, folderId: destination, items: rows.map(({ id, revision }) => ({ id, revision })) });
   setSelected([]); setMove(null); await reload();
   setSuccess(action === 'reorder' ? 'Ordem dos treinos salva.' : action === 'delete' ? `${rows.length} treinos excluídos. Cópias dos alunos preservadas.` : `${rows.length} ${rows.length === 1 ? 'treino movido' : 'treinos movidos'} para ${destination ? 'a pasta ' + folders.data?.find(item => item.id === destination)?.name : 'Sem pasta'}.`);
  } catch (error) { setOptimistic(null); await reload(); throw error; }
  finally { setOptimistic(null); }
 });
 const openMove = (rows: WorkoutTemplate[]) => { setMove(rows); setDestination(rows[0]?.folderId ?? null); setDestinationSearch(''); setActionError(''); };
 return <CatalogDrag ids={visible.map(item => item.id)} labels={Object.fromEntries(visible.map(item => [item.id, item.name]))} selected={selected} disabled={busy || !!select || !!editing || !ready} manual={manual}
  move={(ids, dest) => void organize('move', ids, dest)} reorder={ids => void organize('reorder', ids, folder)}><View style={{ gap: 24, flexGrow: 1 }}>
  {!!folder && <View style={{ gap: 12 }}>
   <Label size={12} muted>Biblioteca / Catálogo de treinos / {currentFolder?.name ?? "Pasta"}</Label>
   <StudioAction label="Voltar ao catálogo" onPress={() => navigate(null)} style={{ alignSelf: "flex-start" }}>← Voltar ao catálogo</StudioAction>
  </View>}
  {!editing && (select ? <View style={{ gap: 12 }}><Label size={22} bold>{currentFolder?.name ?? "Catálogo de treinos"}</Label><Label muted>Selecione modelos para copiar. As prescrições do aluno serão independentes do catálogo.</Label></View> : <PageHeader title={currentFolder?.name ?? "Catálogo de treinos"}
   description="Organize, edite e gerencie seus treinos em pastas."
   note="Alterar um modelo não muda as prescrições já copiadas." />)}
  {!!currentFolder && <View style={{ flexDirection: "row", gap: 10, alignItems: "center" }}><Folder size={24} color={t.accent} /><Label muted>{count(currentFolder.id)} {count(currentFolder.id) === 1 ? "modelo" : "modelos"}</Label></View>}
  {!!success && <View accessibilityLiveRegion="polite"><Label size={13} muted>{success}</Label></View>}
  <Notice error>{error}</Notice>
  <Notice error>{actionError || folders.error}</Notice>
  {(error || folders.error) && <Button onPress={() => { void reload(); void folders.reload(); }}>Tentar novamente</Button>}
  {editing ? <PreparedWorkoutForm key={editing === "new" ? "new" : editing.id}
   template={editing === "new" ? undefined : editing} clone={clone} folderId={folder} cancel={() => setEditing(null)}
   done={() => { setEditing(null); setSuccess("Treino salvo."); void reload(); }} /> : <>
   <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 }}><View style={{ flex: 1, minWidth: 200 }}><SearchInput label={folder ? "Buscar treinos nesta pasta" : "Buscar pastas e treinos"} value={search} onChange={setSearch} /></View>
    {!select && !folder && <StudioAction disabled={busy || !ready} onPress={() => { setFolderName(''); setNewFolder(true); }}>Nova pasta</StudioAction>}
    {!select && ready && (!folder || currentFolder) && <StudioAction primary disabled={busy} label="Novo treino" onPress={() => { setClone(false); setEditing('new'); }}>+ Novo treino</StudioAction>}
   </View>
   {!select && <View style={{ gap: 10 }}>
    <Card style={{ padding: 12, gap: 4 }}><Label size={13} bold>Arraste para reordenar ou mover para uma pasta.</Label><Label size={12} muted>Você também pode selecionar vários treinos para mover juntos.</Label></Card>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}><Label size={12} muted>Ordenar:</Label>
     <Button variant={sort === 'manual' ? 'primary' : 'secondary'} disabled={busy} onPress={() => setSort('manual')}>Manual</Button><Button variant={sort === 'name' ? 'primary' : 'secondary'} disabled={busy} onPress={() => setSort('name')}>Nome (A–Z)</Button>
     {!manual && <Label size={12} muted>Para reordenar, use Manual e limpe a busca.</Label>}
    </View>
   </View>}
   {!!query && <StudioAction onPress={() => setSearch("")} style={{ alignSelf: "flex-start" }}>Limpar busca</StudioAction>}
   {(loading || folders.loading) && <WorkoutSkeleton />}
   {ready && folder && !currentFolder && <Empty title="Pasta não encontrada" description="Ela pode ter sido excluída ou não estar disponível para sua conta. Volte ao catálogo para continuar." />}
   {ready && !folder && <View style={{ gap: 12 }}>
    <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
     <Label size={19} bold>{query ? "Pastas encontradas" : "Suas pastas"}</Label>
     <Label size={12} muted>{visibleFolders.length} {visibleFolders.length === 1 ? 'pasta' : 'pastas'}</Label>
    </View>
    {visibleFolders.map(item => <CatalogDropZone key={item.id} folderId={item.id} name={item.name}><View style={{ borderRadius: 16, borderWidth: 1, borderColor: t.border, backgroundColor: t.background }}>
     <Pressable {...studioWebProps} accessibilityRole="button" accessibilityLabel={`Abrir pasta ${item.name}`} onPress={() => navigate(item.id)}
      style={({ pressed }) => ({ minWidth: 0, minHeight: 88, padding: 18, paddingRight: select ? 18 : 74, flexDirection: "row", alignItems: "center", gap: 14, opacity: pressed ? 0.7 : 1 })}>
      <Folder size={26} color={t.accent} strokeWidth={1.75} />
      <View style={{ flex: 1, minWidth: 0 }}><Label bold>{item.name}</Label><Label size={12} muted>{count(item.id)} {count(item.id) === 1 ? "modelo" : "modelos"}</Label></View>
      <ChevronRight size={18} color={t.textSecondary} />
     </Pressable>
     {!select && <View style={{ position: "absolute", right: 12, top: 22 }}><DropdownMenu label={item.name} open={menu === item.id} setOpen={value => setMenu(value ? item.id : null)}
      rename={() => { setFolderName(item.name); setRenameFolder(item); }} remove={() => setRemoveFolder(item)} /></View>}
    </View></CatalogDropZone>)}
    {!query && !visibleFolders.length && <Empty title="Nenhuma pasta ainda" description="Organize seus modelos criando uma pasta." />}
   </View>}
   {!select && <FolderDestinations folders={folders.data ?? []} current={folder} />}
   {ready && (!folder || currentFolder) && <View style={{ gap: 16 }}>
   <CatalogDropZone folderId={folder} name={currentFolder?.name ?? 'Sem pasta'} current={!!folder}><View style={{ paddingVertical: 8, flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 12 }}><Label size={19} bold>{query ? "Treinos encontrados" : folder ? "Modelos desta pasta" : "Treinos sem pasta"}</Label><Label size={12} muted>{visible.length} {visible.length === 1 ? "modelo" : "modelos"}</Label></View></CatalogDropZone>
   {!select && !!visible.length && <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
    <Button variant="secondary" disabled={busy} onPress={() => setSelected(visible.map(item => item.id))}>Selecionar todos</Button>
    {!!selected.length && <><Label size={12}>{selected.length} selecionados</Label><Button variant="secondary" disabled={busy} onPress={() => setSelected([])}>Limpar seleção</Button>
     <Button variant="secondary" disabled={busy} onPress={() => openMove(visible.filter(item => selected.includes(item.id)))}>Mover para pasta</Button>
     <Button variant="danger" disabled={busy} onPress={() => setRemoveBatch(true)}>Excluir selecionados</Button></>}
   </View>}
   {!visible.length && (!query || folder || !visibleFolders.length) && <Empty title={query ? "Nenhum resultado encontrado" : folder ? "Esta pasta está vazia" : "Nenhum treino sem pasta"}
    description={query ? "Tente outro nome ou limpe a busca." : select ? "Crie modelos na seção Catálogo de treinos da sua conta de personal." : folder ? "Crie um treino aqui ou mova um modelo do catálogo para esta pasta." : "Novos modelos criados no catálogo aparecerão aqui até serem movidos para uma pasta."} />}
   {selectMany&&<View style={{gap:8,padding:12,borderWidth:1,borderColor:t.accent,borderRadius:12,backgroundColor:t.accentSoft}}><Label size={13} bold>{selected.length} treino(s) selecionado(s)</Label>{!!selected.length&&<Label size={12} muted>{selected.map(id=>models.find(model=>model.id===id)?.name??'Modelo indisponível').join(' · ')}</Label>}<View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}><Button variant="secondary" disabled={busy||!selected.length} onPress={()=>setSelected([])}>Limpar seleção</Button><Button disabled={busy||!selected.length||selected.length>selectionLimit||selected.some(id=>!models.some(model=>model.id===id))} onPress={()=>void selectMany(selected.map(id=>models.find(model=>model.id===id)!))}>{busy?'Importando…':'Adicionar treinos à rotina'}</Button></View><Label size={11} muted>Seleção mantida entre pastas. Até {selectionLimit} treinos disponíveis nesta rotina.</Label></View>}
   {visible.map(template => {
    const unavailable = !template.exercises.length||template.exercises.some(item => !item.exercise || item.exercise.status !== "ativo" || item.alternativeExerciseId&&(!item.alternativeExercise||item.alternativeExercise.status!=="ativo"));
    return <CatalogDragRow key={template.id} id={template.id} name={template.name} disabled={busy || !!select} organize={() => openMove([template])}>{handle => <WorkoutTemplateCard name={template.name} subtitle={template.subtitle} count={template.exercises.length} selected={selected.includes(template.id)} folderName={folders.data?.find(item => item.id === template.folderId)?.name ?? 'Sem pasta'} controls={!select || selectMany ? <View style={{ flexDirection: 'row', alignItems: 'center' }}>
     <Pressable {...studioWebProps} accessibilityRole="checkbox" aria-checked={selected.includes(template.id)} accessibilityLabel={`Selecionar treino ${template.name}`} accessibilityState={{ checked: selected.includes(template.id), disabled: busy }} disabled={busy||!!selectMany&&(unavailable||!selected.includes(template.id)&&selected.length>=selectionLimit)} onPress={() => setSelected(items => items.includes(template.id) ? items.filter(id => id !== template.id) : [...items, template.id])} style={{ width: 36, height: 44, alignItems: 'center', justifyContent: 'center' }}><View style={{ width: 20, height: 20, borderRadius: 5, borderWidth: 1, borderColor: selected.includes(template.id) ? t.accent : t.controlBorder, backgroundColor: selected.includes(template.id) ? t.primaryAction : t.background }}>{selected.includes(template.id) && <Check size={18} color={t.onPrimary} />}</View></Pressable>{!select&&handle}
    </View> : undefined} actions={<>
      <StudioAction onPress={() => setExpanded(expanded === template.id ? null : template.id)}>
       {expanded === template.id ? "Recolher modelo" : "Ver modelo"}
      </StudioAction>
      {selectMany ? null : select ? <Button disabled={unavailable} label={`Usar treino ${template.name}`} onPress={() => select(copyPreparedWorkout(template))}>Usar este treino</Button> : <>
       <StudioAction label={`Editar treino ${template.name}`} onPress={() => { setClone(false); setSuccess(""); setEditing(template); }}>Editar</StudioAction>
       <DropdownMenu label={template.name} open={menu === template.id} setOpen={value => setMenu(value ? template.id : null)} remove={() => setRemove(template)}
        clone={() => { setClone(true); setEditing(template); }} move={() => openMove([template])}
        duplicate={() => void run(async () => { await api(`/workout-templates/${template.id}/duplicate`, "POST", {}); setSuccess("Treino duplicado."); await reload(); })} />
      </>}
     </>}>
     {Platform.OS !== 'web' && manual && !select && <View style={{ flexDirection: 'row', gap: 8 }}><Button variant="secondary" disabled={busy || visible.indexOf(template) === 0} onPress={() => { const ids = visible.map(item => item.id), at = ids.indexOf(template.id); [ids[at - 1], ids[at]] = [ids[at], ids[at - 1]]; void organize('reorder', ids, folder); }}>Mover para cima</Button><Button variant="secondary" disabled={busy || visible.indexOf(template) === visible.length - 1} onPress={() => { const ids = visible.map(item => item.id), at = ids.indexOf(template.id); [ids[at + 1], ids[at]] = [ids[at], ids[at + 1]]; void organize('reorder', ids, folder); }}>Mover para baixo</Button></View>}
     {unavailable && <Notice>Este modelo contém exercício indisponível. Edite-o na seção Catálogo de treinos antes de usar.</Notice>}
     {expanded === template.id && <View style={{ gap: 12, paddingTop: 12 }}>
      {!!template.instructions && <Notice>{template.instructions}</Notice>}
      <CatalogExerciseList items={template.exercises} />
     </View>}
    </WorkoutTemplateCard>}</CatalogDragRow>;
   })}</View>}
  </>}
  {remove && <Confirm title="Excluir treino?" description="As cópias já salvas nos planos dos alunos serão preservadas."
   onClose={() => setRemove(null)} onConfirm={async () => {
    await api(`/workout-templates/${remove.id}`, "DELETE");
    setSuccess("Treino excluído."); await reload();
   }} />}
  {removeBatch && <Confirm title={`Excluir ${selected.length} treinos?`} description="Os modelos selecionados serão excluídos juntos. As cópias nos planos dos alunos serão preservadas." onClose={() => setRemoveBatch(false)} onConfirm={async () => {
   const rows = visible.filter(item => selected.includes(item.id));
   await api('/workout-templates/organize', 'PUT', { action: 'delete', folderId: null, items: rows.map(({ id, revision }) => ({ id, revision })) });
   setSelected([]); await reload(); setSuccess('Treinos excluídos. Cópias dos alunos preservadas.');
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
  {move && <Dialog title={`Mover para pasta: ${move.length === 1 ? move[0].name : move.length + ' treinos'}`} onClose={() => { if (!busy) setMove(null); }}>
   <Notice error>{actionError}</Notice>
   {(folders.data?.length ?? 0) > 8 && <SearchInput label="Buscar pasta de destino" value={destinationSearch} onChange={setDestinationSearch} />}
   {[{ id: null, name: "Sem pasta" }, ...(folders.data ?? []).filter(item => normalize(item.name).includes(normalize(destinationSearch)))].map(item => <Button key={item.id ?? "root"} variant={destination === item.id ? "primary" : "secondary"} disabled={busy} label={`Mover para ${item.name}`} onPress={() => setDestination(item.id)}>
    {item.name}{move.every(row => (row.folderId ?? null) === item.id) ? " (pasta atual)" : ""}{destination === item.id ? " ✓" : ""}
   </Button>)}
   <Button disabled={busy || move.every(row => destination === (row.folderId ?? null))} onPress={() => void organize('move', move.map(item => item.id), destination)}>Confirmar movimentação</Button>
   <Button variant="secondary" disabled={busy} onPress={() => setMove(null)}>Cancelar</Button>
  </Dialog>}
  {!select && !editing && <View style={{ marginTop: "auto", paddingTop: 64 }}><Label size={11} muted>Tá Pago Personal · Presença. Evolução. Resultado.</Label></View>}
 </View></CatalogDrag>;
}
