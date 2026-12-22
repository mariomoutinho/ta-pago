import { useEffect, useState, type ReactNode } from "react";
import { Modal, Platform, Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { Badge, Button, Card, Confirm, Label, Notice, s } from "@/components/personal/ui";
import { useTheme } from "@/hooks/use-theme";
import type { Prescription, SeriesRow } from "../../../shared/workouts";
import { combineExercises, detachExercise, detachSelectedExercises, exerciseBlocks, exerciseKey, insertExerciseInGroup, removeExercises, reorderGroupExercises, separateExercises } from "../../../shared/workout-groups";
import { WorkoutScreen } from "./workout-screen";
import { ExerciseCheckbox } from "./exercise-checkbox";
import { ExerciseExpansion } from "./exercise-expansion";
import { SortableExercises } from "./sortable-exercises";
import ChevronDown from 'lucide-react-native/icons/chevron-down';
import { studioWebProps } from '@/components/studio/controls';
import Trash2 from 'lucide-react-native/icons/trash-2';
import { ExerciseThumbnail } from './exercise-library';
import { MethodConfigurator, DropSetConfigurator } from './method-configurator';
import { combinationTitle, groupCompletionMode, methodErrors, methodNames, type Combination } from '../../../shared/training-methods';
import { GroupCompletionDialog } from './group-completion-dialog';
import { prescriptionSummary } from '../../../shared/prescription-summary';
import { MethodRulesButton } from './method-info';
import { EditorPreferences, useEditorPreferences } from './editor-preferences';
import Layers from 'lucide-react-native/icons/layers';
import { PresetPicker } from './preset-picker';
import { moveToStage, organizeStages, stageNames, workoutStage, type WorkoutStage } from '../../../shared/workout-stages';
import { initialSeries } from '../../../shared/series';
export type WorkoutChange = "order" | "combine" | "separate" | "delete" | "duplicate" | "membership" | "edit";
// React Native Web filters the HTML title prop, so attach it to the host element.
function exerciseTitleRef(title: string) {
 return Platform.OS === 'web' ? (node: View | null) => {
  (node as unknown as HTMLElement | null)?.setAttribute('title', title);
 } : undefined;
}
let sequence = 0;
const nextOccurrenceKey = () => "local-" + Date.now() + "-" + ++sequence;
export function WorkoutExerciseList({ items, compact = false, highlightKey, disabled = false, change, itemMenu, editItem, editExercise, replaceItem, addToGroup, normalActions, details, unmountCollapsed = false, completion, finished, inline, summary, studentActions, collapseKey, editingChange }: {
 editingChange?: (value: boolean) => void;
 compact?: boolean; highlightKey?: string;
 summary?: (item: Prescription) => ReactNode;
 collapseKey?: number;
 finished?: (item: Prescription) => boolean;
 inline?: (item: Prescription) => ReactNode;
 studentActions?: (item: Prescription) => ReactNode;
 completion?: (item: Prescription) => ReactNode;
 unmountCollapsed?: boolean;
 items: Prescription[]; disabled?: boolean;
 change?: (next: Prescription[], operation: WorkoutChange) => Promise<void>;
 itemMenu?: (key: string, action: string) => void;
 editItem?: (key: string) => void;
 editExercise?: (key: string) => void;
 replaceItem?: (key: string) => void;
 addToGroup?: (groupId: string) => void;
 normalActions?: ReactNode;
 details: (item: Prescription, index: number) => ReactNode;
}) {
 const t = useTheme();
 const { width } = useWindowDimensions();
 const preferences = useEditorPreferences(!!change);
 const [preferencesOpen, setPreferencesOpen] = useState(false);
 const [configuring, setConfiguring] = useState<{ members: Prescription[]; method?: Combination['method'] } | null>(null);
 const [dropItem, setDropItem] = useState<Prescription | null>(null);
 const [moving, setMoving] = useState<Set<string> | null>(null);
 const [moveError, setMoveError] = useState('');
 const [moveBusy, setMoveBusy] = useState(false), [stageNotice, setStageNotice] = useState('');
 const [bulkPreset, setBulkPreset] = useState(false), [presetRows, setPresetRows] = useState<SeriesRow[] | null>(null), [presetError, setPresetError] = useState('');
 const configuringActive = !!configuring || !!dropItem;
 useEffect(() => { editingChange?.(configuringActive); }, [configuringActive, editingChange]);
 const blocks = exerciseBlocks(organizeStages(items)), ids = blocks.map(block => block.id);
 const [expanded, setExpanded] = useState<Set<string>>(new Set());
 useEffect(() => { if (collapseKey === 0) queueMicrotask(() => setExpanded(new Set())); }, [collapseKey]);
 const [selected, setSelected] = useState<Set<string>>(new Set());
 const [organizing, setOrganizing] = useState(false);
 const [menu, setMenu] = useState<{ block?: string; item?: string } | null>(null);
 const [destination, setDestination] = useState<{ groupId?: string; itemKey?: string } | null>(null);
 const [remove, setRemove] = useState<Set<string> | null>(null);
 const [marking, setMarking] = useState<{ keys: Set<string>; groupId?: string } | null>(null);
 const chosen = blocks.filter(block => selected.has(block.id));
 const selectedItems = items.filter(item => selected.has(exerciseKey(item)) || chosen.some(block => block.items.includes(item)));
 const all = ids.length > 0 && ids.every(id => expanded.has(id));
 const allSelected = items.length > 0 && selectedItems.length === items.length;
 const title = (block: typeof blocks[number]) => block.items.map(item => item.exercise?.name ?? "Exercício indisponível").join(" + ");
 const toggle = (key: string) => setExpanded(current => {
  const next = new Set(current);
  if (next.has(key)) next.delete(key);
  else {
   next.add(key);
  }
  return next;
 });
 const toggleSelection = (keys: string[]) => setSelected(current => { const next = new Set(current); const checked = keys.every(key => next.has(key)); keys.forEach(key => { if (checked) next.delete(key); else next.add(key); }); return next; });
 async function apply(next: Prescription[], operation: WorkoutChange) {
  await change?.(next, operation);
  if (operation !== "order") { setSelected(new Set()); setMenu(null); setDestination(null); }
 }
 async function reorder(from: number, to: number) {
  if (disabled || !change || from === to || to < 0 || to >= blocks.length) return;
  if (workoutStage(blocks[from].items[0]) !== workoutStage(blocks[to].items[0])) return;
  const next = [...blocks]; const [block] = next.splice(from, 1); next.splice(to, 0, block);
  await apply(next.flatMap(block => block.items), "order");
 }
 function combineSelection() {
  setMarking({ keys: new Set(selectedItems.map(exerciseKey)) });
 }
 function openStage(keys: Set<string>) { setMoveError(''); setStageNotice(''); setMoving(keys); }
 async function saveCombination(members: Prescription[]) {
  if (!configuring) return;
  const sourceKeys = new Set(configuring.members.map(exerciseKey));
  const retained = new Set(members.map(exerciseKey));
  const removed = configuring.members.filter(item => !retained.has(exerciseKey(item))).map(item => ({ ...item, groupId: null, combination: null, groupCompletionMode: null }));
  const first = configuring.members[0];
  const origin = first ? items.findIndex(item => exerciseKey(item) === exerciseKey(first)) : -1;
  const position = origin < 0 ? -1 : items.slice(0, origin).filter(item => !sourceKeys.has(exerciseKey(item))).length;
  const next = items.filter(item => !sourceKeys.has(exerciseKey(item)));
  next.splice(position < 0 ? next.length : position, 0, ...members, ...removed);
  await apply(organizeStages(next), 'combine'); setConfiguring(null);
 }
 function duplicate(item: Prescription) {
  const copy = { ...item, id: undefined, clientId: nextOccurrenceKey(), ...(item.combination ? { groupId: null, combination: null, groupCompletionMode: null } : {}), series: item.series.map(row => ({ ...row })) };
  const position = item.combination ? items.findLastIndex(member => member.groupId === item.groupId) : items.indexOf(item);
  const next = [...items]; next.splice(position + 1, 0, copy);
  void apply(next, "duplicate").catch(() => {});
 }
 function chooseDestination(item: Prescription, groupId: string) {
  const members = items.filter(member => member.groupId === groupId);
  if (members[0]?.combination) { setDestination(null); setConfiguring({ members: [...members, item] }); }
  else void apply(insertExerciseInGroup(items, item, groupId), 'membership').catch(() => {});
 }
 const menuBlock = blocks.find(block => block.id === menu?.block);
 const menuItem = items.find(item => exerciseKey(item) === menu?.item);
 const removeItems = items.filter(item => remove?.has(exerciseKey(item)));
 const openItemMenu = (key: string) => setMenu({ item: key });
 const itemHeader = (item: Prescription, handle?: ReactNode) => <View style={{ flexDirection: "row", alignItems: "center", gap: 2 }}>
  {change && handle}
  {change && <ExerciseCheckbox label={"Selecionar " + item.exercise?.name} checked={selected.has(exerciseKey(item))} disabled={disabled} toggle={() => toggleSelection([exerciseKey(item)])} />}
  {item.exercise && <ExerciseThumbnail exercise={item.exercise} size={36} />}
  <Pressable accessibilityRole="button" accessibilityLabel={"Detalhes de " + item.exercise?.name} ref={exerciseTitleRef(item.exercise?.name ?? 'Exercício indisponível')} aria-expanded={expanded.has(exerciseKey(item))} onPress={() => toggle(exerciseKey(item))} style={{ flex: 1, minWidth: 0, minHeight: 44, justifyContent: "center" }}><Text numberOfLines={2} style={{ fontSize: 13, fontWeight: '700', color: t.text }}>{item.exercise?.name ?? "Exercício indisponível"}</Text></Pressable>
  {change && <Button label={"Ações de " + item.exercise?.name} disabled={disabled} variant="secondary" onPress={() => openItemMenu(exerciseKey(item))}>⋯</Button>}
  <Pressable accessibilityRole="button" accessibilityLabel={(expanded.has(exerciseKey(item)) ? 'Recolher' : 'Expandir') + ' prescrição de ' + item.exercise?.name} aria-expanded={expanded.has(exerciseKey(item))} onPress={() => toggle(exerciseKey(item))} style={{ width: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}><ChevronDown color={t.accent} size={18} style={{ transform: [{ rotate: expanded.has(exerciseKey(item)) ? '180deg' : '0deg' }] }} /></Pressable>
 </View>;
 return <View style={{ gap: 10 }}>
  {stageNotice && <View accessibilityLiveRegion="polite"><Notice>{stageNotice}</Notice></View>}
  <View style={[{ gap: 8 }, (destination || configuring || dropItem) && { display: "none" }]}>
  {selectedItems.length === 0 ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>{normalActions}{change && !compact && <><Button disabled={disabled} variant="secondary" onPress={() => setConfiguring({ members: [] })}>Criar combinação</Button>{!ids.length && <Button label="Preferências do editor" variant="secondary" onPress={() => setPreferencesOpen(true)}>⚙</Button>}</>}</View> : change && <Card style={{ padding: 12, marginBottom: 0, backgroundColor: t.accentSoft }}>
   <Label bold>{selectedItems.length} exercício(s) selecionado(s)</Label>
   <View style={[s.row, { gap: 8, marginTop: 8 }]}>
    <Button label="Combinar selecionados" disabled={disabled || selectedItems.length < 2 || selectedItems.some(item => !!item.combination || !!item.dropSet)} onPress={combineSelection}>Combinar</Button>
    <Button disabled={disabled} variant="secondary" onPress={() => openStage(new Set(selectedItems.map(exerciseKey)))}>Mover para etapa</Button>
    <Button label="Excluir selecionados" disabled={disabled} variant="danger" onPress={() => setRemove(new Set(selectedItems.map(exerciseKey)))}>Excluir</Button>
    {selectedItems.some(item => item.groupId) && <Button disabled={disabled} variant="secondary" onPress={() => void apply(detachSelectedExercises(items, new Set(selectedItems.map(exerciseKey))), "separate").catch(() => {})}>Separar selecionados</Button>}
    <Button disabled={disabled} variant="secondary" onPress={() => setSelected(new Set())}>Limpar seleção</Button>
    <Button disabled={disabled || selectedItems.some(item => !!item.dropSet)} variant="secondary" onPress={() => setBulkPreset(true)}>Aplicar preset aos selecionados</Button>
   </View>
  </Card>}
  {compact && !!ids.length && <Button variant="secondary" onPress={() => setOrganizing(value => !value)}>{organizing ? "Concluir organização" : "Organizar exercícios"}</Button>}
  {!!ids.length && (!compact || organizing) && <View style={s.row}>
   {change && <View style={{ flexDirection: "row", alignItems: "center" }}><ExerciseCheckbox label="Selecionar todos os exercícios" checked={allSelected} mixed={selectedItems.length > 0 && !allSelected} disabled={disabled} toggle={() => setSelected(allSelected ? new Set() : new Set(items.map(exerciseKey)))} /><Label>Selecionar todos</Label></View>}
   <Button variant="secondary" onPress={() => setExpanded(all ? new Set() : new Set([...ids, ...items.map(exerciseKey)]))}>{all ? "Recolher todos" : "Expandir todos"}</Button>
   {change && !compact && <Button label="Preferências do editor" variant="secondary" onPress={() => setPreferencesOpen(true)}>⚙</Button>}
  </View>}
  <SortableExercises ids={ids} labels={Object.fromEntries(blocks.map(block => [block.id, title(block)]))} disabled={disabled || !change} reorder={(from, to) => void reorder(from, to).catch(() => {})}>{(key, handle) => {
   const block = blocks.find(block => block.id === key)!;
   const name = title(block), open = expanded.has(key), index = ids.indexOf(key);
   const keys = block.items.map(exerciseKey), checked = keys.every(key => selected.has(key));
   const done = !!finished && block.items.every(finished);
   const config = block.items[0].combination;
   const glowing = !!block.groupId && (open || checked), stage = workoutStage(block.items[0]);
   return <View>{(index === 0 || stage !== workoutStage(blocks[index - 1].items[0])) && <View testID={'workout-stage-' + stage} accessibilityRole="header" style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 12 }}><Label bold size={16}>{stageNames[stage]}</Label><View style={{ flex: 1, height: 1, backgroundColor: t.accent }} /></View>}<View testID={compact && keys.includes(highlightKey ?? '') ? 'composition-new-exercise' : undefined}><Card style={{ padding: compact ? 6 : 8, marginBottom: 4, borderRadius: 12, backgroundColor: done ? t.primaryAction : keys.includes(highlightKey ?? '') ? t.accentSoft : t.background, borderColor: block.groupId || keys.some(key => selected.has(key)) || keys.includes(highlightKey ?? '') ? t.accent : t.border, ...(glowing ? { boxShadow: `inset 0 6px 24px ${t.accentSoft}` } : {}) }}>
    <View style={{ flexDirection: "row", alignItems: "center", gap: 2 }}>
     {change && handle}
     {change && <ExerciseCheckbox label={"Selecionar " + name} checked={checked} mixed={!checked && keys.some(key => selected.has(key))} disabled={disabled} toggle={() => toggleSelection(keys)} />}
     {<View style={{ width: width < 430 ? 24 : 36, height: 36, overflow: 'hidden', borderRadius: 8, backgroundColor: t.accentSoft, alignItems: 'center', justifyContent: 'center' }}>{block.groupId ? <Layers size={20} color={t.accent} /> : block.items[0].exercise && <ExerciseThumbnail exercise={block.items[0].exercise} size={width < 430 ? 24 : 36} />}</View>}
     <Pressable accessibilityRole="button" accessibilityLabel={"Detalhes de " + name} ref={exerciseTitleRef(block.groupId ? (config?.name ?? combinationTitle(block.items)) + ' — ' + name : name)} aria-expanded={open} onPress={() => toggle(key)} style={{ flex: 1, minWidth: 0, minHeight: 44, justifyContent: "center" }}>
      {block.groupId ? <Text numberOfLines={2} style={{ color: done ? t.onPrimary : t.text, fontWeight: '700', fontSize: 15 }}>{config?.name ?? combinationTitle(block.items)}</Text> : block.items.map(item => <View key={exerciseKey(item)}><Text numberOfLines={2} style={{ color: done ? t.onPrimary : t.text, fontWeight: '700', fontSize: compact ? 12 : 14, lineHeight: compact ? 18 : 21 }}>{item.exercise?.name ?? "Exercício indisponível"}</Text></View>)}
     </Pressable>
     {completion&&<View>{block.items.map(item=><View key={exerciseKey(item)}>{completion(item)}</View>)}</View>}
     {change && compact && !organizing ? <Pressable accessibilityRole="button" accessibilityLabel={"Remover do treino: " + name} disabled={disabled} onPress={() => setRemove(new Set(keys))} style={{ width: 36, height: 44, alignItems: 'center', justifyContent: 'center' }}><Trash2 size={16} color={t.danger} /></Pressable> : change && <Pressable accessibilityRole="button" accessibilityLabel={"Ações de " + name} disabled={disabled} onPress={() => block.groupId ? setMenu({ block: key }) : openItemMenu(keys[0])} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}><Label size={22}>⋯</Label></Pressable>}
     <Pressable {...studioWebProps} accessibilityRole="button" accessibilityLabel={(open ? "Recolher " : "Expandir ") + name} accessibilityState={{ expanded: open }} aria-expanded={open} onPress={() => toggle(key)}
      style={({ pressed }) => ({ width: 44, height: 44, flexShrink: 0, borderRadius: 10, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.65 : 1 })}>
      <View style={{ width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: done ? '#ffffff22' : open ? t.accentSoft : t.backgroundElement }}>
       <ChevronDown size={20} strokeWidth={1.75} color={done ? '#FFFFFF' : open ? t.accent : t.textSecondary} style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }} />
      </View>
     </Pressable>
    </View>
    {change && <View style={{ alignSelf: 'flex-start' }}><Button label={'Mover ' + name + ' para etapa'} disabled={disabled} variant="secondary" onPress={() => openStage(new Set(keys))}>Etapa: {stageNames[stage]} ▾</Button></View>}
    {block.groupId ? <Label size={11} muted>{block.items.map(item => item.exercise?.name ?? 'Exercício').join(' + ')}</Label> : !summary && block.items.map(item => <Label key={exerciseKey(item)} size={11} muted>{item.alternativeExerciseId?'⇄ 1 alternativa · ':''}{item.dropSet ? 'Drop-set · ' : ''}{prescriptionSummary(item).columns.filter(Boolean).join(' · ')}</Label>)}
    {!!block.groupId && <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
     <Badge>{groupCompletionMode(block.items) === 'individual' ? 'Marcação individual' : 'Marcação conjunta'}</Badge>
     {config ? <><Badge>{methodNames[config.method]} · {block.items.length} exercícios · {config.sets} séries</Badge><Badge>Descanso: {config.restSeconds} s</Badge><Badge>{config.internalRestSeconds ? `Intervalo: ${config.internalRestSeconds} s` : 'Sem intervalo'}</Badge></> : <Label size={11} muted>Exercícios em sequência</Label>}
     <MethodRulesButton items={block.items} />
    </View>}
    {summary && !block.groupId && block.items.map(item => <View key={exerciseKey(item)}>
     {block.groupId && <Label size={12} bold>{item.exercise?.name}</Label>}
     {summary(item)}
    </View>)}
    {inline && block.items.map(item => <View key={exerciseKey(item)}>{inline(item)}</View>)}
    <ExerciseExpansion open={open} unmountOnClose={unmountCollapsed}>
     {block.groupId ? <>
      {(!config || preferences.preferences.contextualSummaries) && <Label size={12} muted>{config ? block.items.map((_, index) => `Exercício ${index + 1}`).join(config.internalRestSeconds ? ` → ${config.internalRestSeconds} s → ` : ' → ') + ` → Descanso: ${config.restSeconds} s` : 'Grupo combinado · prescrições individuais'}</Label>}
      {change && addToGroup && <Button disabled={disabled} variant="secondary" onPress={() => { setSelected(new Set()); if (config) setConfiguring({ members: block.items }); else addToGroup(block.groupId!); }}>Adicionar novo exercício ao grupo</Button>}
      {!!config && !!methodErrors(block.items).length && <Notice error>{methodErrors(block.items).join('\n')}</Notice>}
      <SortableExercises columns={!compact && width >= 1280 ? (width >= 1800 && block.items.length === 3 ? 3 : 2) : 1} ids={keys} labels={Object.fromEntries(block.items.map(item => [exerciseKey(item), item.exercise?.name ?? "Exercício"]))} disabled={disabled || !change} reorder={(from, to) => void apply(reorderGroupExercises(items, block.groupId!, from, to), "order").catch(() => {})}>{(memberKey, memberHandle) => {
       const member = block.items.find(item => exerciseKey(item) === memberKey)!;
       return <View testID="combined-exercise-prescription" style={{ marginTop: 6, padding: 8, borderWidth: 1, borderRadius: 10, borderColor: t.border, backgroundColor: t.backgroundElement }}>
        <Label size={11} muted>{String(block.items.indexOf(member) + 1).padStart(2, '0')}</Label>
        {itemHeader(member, memberHandle)}
        {replaceItem && <Button label={'Substituir exercício ' + member.exercise?.name} disabled={disabled} variant="secondary" onPress={() => replaceItem(memberKey)}>Substituir exercício</Button>}
        <Label size={11} muted>{prescriptionSummary(member).columns.slice(0, member.combination ? 2 : 3).filter(Boolean).join(' · ')}</Label>
        <ExerciseExpansion open={expanded.has(memberKey)} unmountOnClose={unmountCollapsed}>{details(member, items.indexOf(member))}</ExerciseExpansion>
       </View>;
      }}</SortableExercises>
     </> : details(block.items[0], items.indexOf(block.items[0]))}
     {studentActions && block.items.map(item => <View key={exerciseKey(item)}>{studentActions(item)}</View>)}
     {change && <View style={s.row}>
      <Button label={"Subir exercício " + (index + 1)} disabled={disabled || index === 0} variant="secondary" onPress={() => void reorder(index, index - 1).catch(() => {})}>↑</Button>
      <Button label={"Descer exercício " + (index + 1)} disabled={disabled || index === blocks.length - 1} variant="secondary" onPress={() => void reorder(index, index + 1).catch(() => {})}>↓</Button>
     </View>}
    </ExerciseExpansion>
   </Card></View></View>;
  }}</SortableExercises>
  </View>
  {(menuBlock || menuItem) && <ActionMenu title={menuBlock ? "Ações do bloco" : "Ações do exercício"} onClose={() => setMenu(null)}>
   <View style={{ gap: 12 }}>
    <Button disabled={disabled} variant="secondary" onPress={() => { openStage(new Set((menuBlock?.items ?? (menuItem ? [menuItem] : [])).map(exerciseKey))); setMenu(null); }}>Mover para etapa</Button>
    {menuBlock && <>
     <Button disabled={disabled} variant="secondary" onPress={() => { setMarking({ keys: new Set(menuBlock.items.map(exerciseKey)), groupId: menuBlock.groupId! }); setMenu(null); }}>Configurar marcação</Button>
     <Button disabled={disabled} variant="secondary" onPress={() => { setConfiguring({ members: menuBlock.items }); setMenu(null); }}>Editar combinação</Button>
     <Button disabled={disabled || items.length + menuBlock.items.length > 100} variant="secondary" onPress={() => { const groupId = nextOccurrenceKey(); const copies = menuBlock.items.map(item => ({ ...item, id: undefined, clientId: nextOccurrenceKey(), groupId, series: item.series.map(row => ({ ...row })) })); const next = [...items]; next.splice(items.indexOf(menuBlock.items.at(-1)!) + 1, 0, ...copies); void apply(next, 'duplicate').catch(() => {}); }}>Duplicar combinação</Button>
     <Button disabled={disabled} variant="secondary" onPress={() => void apply(separateExercises(items, new Set([menuBlock.id])), "separate").catch(() => {})}>Separar exercícios</Button>
     <Button disabled={disabled} variant="secondary" onPress={() => { setDestination({ groupId: menuBlock.groupId! }); setMenu(null); }}>Adicionar exercício existente ao grupo</Button>
     {addToGroup && <Button disabled={disabled} variant="secondary" onPress={() => { setMenu(null); setSelected(new Set()); if (menuBlock.items[0].combination) setConfiguring({ members: menuBlock.items }); else addToGroup(menuBlock.groupId!); }}>Adicionar novo exercício ao grupo</Button>}
     <Button disabled={disabled} variant="danger" onPress={() => { setRemove(new Set(menuBlock.items.map(exerciseKey))); setMenu(null); }}>Excluir bloco</Button>
    </>}
    {menuItem && <>
     {replaceItem && !itemMenu && <Button disabled={disabled} variant="secondary" onPress={() => { setMenu(null); replaceItem(exerciseKey(menuItem)); }}>Substituir exercício</Button>}
     {!menuItem.groupId && <Button disabled={disabled} variant="secondary" onPress={() => { setDropItem(menuItem); setMenu(null); }}>Configurar drop-set</Button>}
     {editItem && <Button disabled={disabled} variant="secondary" onPress={() => { setMenu(null); editItem(exerciseKey(menuItem)); }}>Editar prescrição</Button>}
     {editExercise && menuItem.exercise && <Button disabled={disabled} variant="secondary" onPress={() => { setMenu(null); editExercise(exerciseKey(menuItem)); }}>Editar exercício</Button>}
     <Button disabled={disabled || items.length >= 100} variant="secondary" onPress={() => duplicate(menuItem)}>{menuItem.combination ? 'Duplicar como exercício individual' : 'Duplicar exercício'}</Button>
     <Button disabled={disabled} variant="secondary" onPress={() => { setSelected(current => new Set([...current, exerciseKey(menuItem)])); setMenu(null); }}>Combinar com outros exercícios</Button>
     {menuItem.groupId ? <Button disabled={disabled} variant="secondary" onPress={() => { if (menuItem.combination) { setConfiguring({ members: items.filter(item => item.groupId === menuItem.groupId) }); setMenu(null); } else void apply(detachExercise(items, exerciseKey(menuItem)), "membership").catch(() => {}); }}>Remover do grupo</Button> : blocks.some(block => block.groupId) && <Button disabled={disabled || !!menuItem.dropSet} variant="secondary" onPress={() => { setDestination({ itemKey: exerciseKey(menuItem) }); setMenu(null); }}>Adicionar ao grupo</Button>}
     {!!menuItem.groupId && <View style={s.row}>{[-1, 1].map(step => { const members = items.filter(item => item.groupId === menuItem.groupId), index = members.indexOf(menuItem); return <Button key={step} disabled={disabled || index + step < 0 || index + step >= members.length} variant="secondary" onPress={() => void apply(reorderGroupExercises(items, menuItem.groupId!, index, index + step), 'order').catch(() => {})}>{step < 0 ? 'Subir no grupo' : 'Descer no grupo'}</Button>; })}</View>}
     {itemMenu && ["Trocar exercício", "Adicionar preset", "Salvar como preset", "Adicionar exercício alternativo"].map(action => <Button key={action} disabled={disabled} variant="secondary" onPress={() => { setMenu(null); setSelected(new Set()); itemMenu(exerciseKey(menuItem), action); }}>{action}</Button>)}
     <Button disabled={disabled} variant="danger" onPress={() => { setRemove(new Set([exerciseKey(menuItem)])); setMenu(null); }}>Excluir</Button>
    </>}
   </View>
  </ActionMenu>}
  {destination && <WorkoutScreen title="Adicionar ao grupo" backLabel="Voltar ao treino" back={() => setDestination(null)}><View style={{ gap: 8 }}>
   {destination.itemKey ? blocks.filter(block => block.groupId).map(block => <Button key={block.id} disabled={disabled} variant="secondary" onPress={() => chooseDestination(items.find(item => exerciseKey(item) === destination.itemKey)!, block.groupId!)}>{title(block)}</Button>) : items.filter(item => item.groupId !== destination.groupId && (!items.find(member => member.groupId === destination.groupId)?.combination || !item.groupId && !item.dropSet)).map(item => <Button key={exerciseKey(item)} disabled={disabled} variant="secondary" onPress={() => chooseDestination(item, destination.groupId!)}>{item.exercise?.name}</Button>)}
   {!destination.itemKey && !items.some(item => item.groupId !== destination.groupId) && <Label>Todos os exercícios deste treino já estão no grupo. Use a biblioteca para adicionar um novo.</Label>}
  </View></WorkoutScreen>}
  {moving && <ActionMenu title="Mover para etapa" onClose={() => { if (!moveBusy) setMoving(null); }}><Label size={12} muted>A etapa aparece como uma seção da ficha, antes do treino principal.</Label><Notice error>{moveError}</Notice>{Object.entries(stageNames).map(([value, label]) => <Button key={value} disabled={disabled || moveBusy} variant="secondary" onPress={async () => { setMoveError(''); setMoveBusy(true); try { await apply(moveToStage(items, moving, value as WorkoutStage), 'edit'); setMoving(null); setStageNotice('Exercícios movidos para ' + label + '.'); } catch (e) { setMoveError(e instanceof Error ? e.message : 'Não foi possível mover os exercícios.'); } finally { setMoveBusy(false); } }}>{label}</Button>)}</ActionMenu>}
  {configuring && <MethodConfigurator members={configuring.members} initialMethod={configuring.method} save={saveCombination} cancel={() => setConfiguring(null)} automaticTips={preferences.preferences.automaticTips} suggestions={preferences.preferences.suggestions} disableAutomaticTips={() => preferences.save({ ...preferences.preferences, automaticTips: false })} />}
  {dropItem && <DropSetConfigurator item={dropItem} cancel={() => setDropItem(null)} save={async item => { await apply(items.map(old => exerciseKey(old) === exerciseKey(item) ? item : old), 'edit'); setDropItem(null); }} />}
  {preferencesOpen && <EditorPreferences state={preferences} close={() => setPreferencesOpen(false)} />}
  {bulkPreset && <PresetPicker error={presetError} onClose={() => setBulkPreset(false)} create={() => { setBulkPreset(false); const item = selectedItems[0]; if (item) itemMenu?.(exerciseKey(item), 'Salvar como preset'); }} select={preset => { const item = selectedItems[0]; setPresetRows(preset.series.length ? preset.series : initialSeries({ ...item, ...(preset.configuration ?? {}), series: [] })); }} />}
  {presetRows && <Confirm title="Aplicar preset aos selecionados?" description="As linhas dos exercícios selecionados serão substituídas. Nos grupos, a quantidade de séries e os intervalos continuam definidos pela combinação. O preset global será preservado." onClose={() => setPresetRows(null)} onConfirm={async () => {
   if (selectedItems.some(item => item.combination && presetRows.length > item.combination.sets)) { setPresetError('O preset tem mais linhas que as séries da combinação. Revise o grupo.'); setPresetRows(null); return; }
   const keys = new Set(selectedItems.map(exerciseKey));
   await apply(items.map(item => keys.has(exerciseKey(item)) ? { ...item, series: presetRows.map((row, index) => ({ ...row, ...(item.combination ? { sets: index === 0 ? item.combination.sets - presetRows.length + 1 : 1 } : {}) })) } : item), 'edit');
   setPresetRows(null); setBulkPreset(false);
  }} />}
  {marking && <GroupCompletionDialog initial={marking.groupId ? groupCompletionMode(items.filter(item => item.groupId === marking.groupId)) : undefined} close={() => setMarking(null)} save={async mode => {
   const next = marking.groupId ? items.map(item => item.groupId === marking.groupId ? { ...item, groupCompletionMode: mode } : item) : combineExercises(items, marking.keys, nextOccurrenceKey(), mode);
   const issues = methodErrors(next); if (issues.length) throw new Error(issues.join('\n'));
   await apply(next, marking.groupId ? 'edit' : 'combine');
  }} />}
  {remove && <Confirm title="Excluir exercícios selecionados?" description={"Remover deste treino: " + removeItems.map(item => item.exercise?.name ?? "Exercício").join(", ") + ". Os exercícios da biblioteca serão preservados."} onClose={() => setRemove(null)} onConfirm={async () => { await apply(removeExercises(items, remove), "delete"); }} />}
 </View>;
}

function ActionMenu({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
 const t = useTheme();
 return <Modal transparent visible animationType="none" onRequestClose={onClose}>
  <Pressable accessibilityLabel="Fechar menu de ações" onPress={onClose} style={{ flex: 1, backgroundColor: "#00000066", padding: 16, alignItems: "center", justifyContent: "center" }}>
   <Pressable onPress={event => event.stopPropagation()} style={{ width: "100%", maxWidth: 420, maxHeight: "90%", padding: 16, borderRadius: 18, backgroundColor: t.background }}>
    <ScrollView><Label bold>{title}</Label>{children}<Button variant="secondary" onPress={onClose}>Fechar menu</Button></ScrollView>
   </Pressable>
  </Pressable>
 </Modal>;
}
