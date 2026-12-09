import { useRef, useState, type ReactNode } from "react";
import { TextInput, View } from "react-native";
import { useTheme } from "@/hooks/use-theme";
import { api, message } from "@/features/personal/api";
import { Button, Choices, Confirm, Dialog, Field, Label, Notice } from "@/components/personal/ui";
import { seriesSchema, type Prescription, type SeriesRow } from "../../../shared/workouts";
import { initialSeries, parseSeriesDuration, seriesFields, seriesTypes, seriesValue, type SeriesType } from "../../../shared/series";
import { PresetPicker } from "./preset-picker";
import Plus from 'lucide-react-native/icons/plus';
import Copy from 'lucide-react-native/icons/copy';
import Bookmark from 'lucide-react-native/icons/bookmark';
import Save from 'lucide-react-native/icons/save';
import CircleCheck from 'lucide-react-native/icons/circle-check';
import { PrescriptionAction } from './prescription-action';
import { totalSets } from '../../../shared/training-methods';
type Row = { type: SeriesType; values: Record<string, string> };
function SeriesAction({ modern, title, icon, onPress, primary = false, disabled = false }: Parameters<typeof PrescriptionAction>[0] & { modern: boolean }) {
 return modern ? <PrescriptionAction title={title} icon={icon} onPress={onPress} primary={primary} disabled={disabled} /> : <Button onPress={onPress} disabled={disabled} variant={primary ? 'primary' : 'secondary'}>{title}</Button>;
}
const display = (rows: SeriesRow[]): Row[] => rows.map(r => ({ type: r.type ?? "repetitions-load", values: Object.fromEntries(seriesFields(r.type ?? "repetitions-load").map(f => [f.key, seriesValue(r, f.key)])) }));
function parse(rows: Row[]) {
 return seriesSchema.parse(rows.map(row => {
  const parts = (row.values.combined ?? "1/").split(/\s*[/x×]\s*/i);
  const values = Object.fromEntries(seriesFields(row.type).filter(f => f.key !== "combined").map(f => [f.key, f.numeric ? row.values[f.key]?.trim() ? Number(row.values[f.key].replace(",", ".")) : null : row.values[f.key] ?? ""]));
  return { type: row.type, sets: parts.length === 2 ? Number(parts[0]) : NaN, repetitions: parts[1] ?? "", load: null, restSeconds: null, ...values, ...(seriesFields(row.type).some(f => f.key === 'durationSeconds') ? parseSeriesDuration(row.values.durationSeconds ?? '') : {}) };
 }));
}
export function SeriesEditor({ beforeConfirm, item, save, onDirty, draft = false, disabled = false, saveLabel, initialSavingPreset = false, presetTools = true, presetOnly = false, onPresetSaved, onPresetCancel, presentation }: { beforeConfirm?:ReactNode; item: Prescription; save: (series: SeriesRow[]) => Promise<void>; onDirty?: (dirty: boolean) => void; draft?: boolean; disabled?: boolean; saveLabel?: string; initialSavingPreset?: boolean; presetTools?: boolean; presetOnly?: boolean; onPresetSaved?: () => void; onPresetCancel?: () => void; presentation?: 'prescription'|'inline' }) {
 const t = useTheme();
 const modern = !!presentation, dense=presentation==='inline';
 const [rows, setRows] = useState<Row[]>(() => display(initialSeries(item)));
 const [saving, setBusy] = useState(false);
 const busy = disabled || saving;
 const [error, setError] = useState("");
 const [success, setSuccess] = useState("");
 const [preset, setPreset] = useState<"save" | "load" | null>(initialSavingPreset ? "save" : null);
 const [name, setName] = useState("");
 const [returnToPicker, setReturnToPicker] = useState(false);
 const [adaptation, setAdaptation] = useState<SeriesRow[] | null>(null);
 const operationLock = useRef(false);
 const [typePicker, setTypePicker] = useState<number | "add" | null>(null);
 const [chosenType, setChosenType] = useState<SeriesType>(rows[0].type);
 const change = (next: Row[]) => { onDirty?.(true); setRows(next); setSuccess(""); setError(""); };
 async function run(action: () => Promise<void>) {
  if (operationLock.current) return;
  operationLock.current = true;
  setBusy(true); setError(""); setSuccess("");
  try { await action(); }
  catch (e) { setError(e instanceof Error && e.name === "ZodError" ? "Confira os campos: série/rep (ex.: 3/15 ou 3x15), tempo em segundos (ex.: 30 ou 30-45), intervalo inteiro e valores não negativos. Nas faixas, o tempo final deve ser maior ou igual ao inicial." : message(e)); }
  finally { operationLock.current = false; setBusy(false); }
 }
 const chooseType = (type: SeriesType) => {
  const source = typePicker === "add" ? undefined : rows[typePicker ?? 0];
  const values = Object.fromEntries(seriesFields(type).map(f => [f.key, source?.values[f.key] ?? (f.key === "combined" ? "1/1" : "")]));
  const next = { type, values };
  change(typePicker === "add" ? [...rows, next] : rows.map((row, i) => i === typePicker ? next : row)); setTypePicker(null);
 };
 return <View style={{ gap: modern && !dense ? 20 : 10 }}>
  <View style={preset === "load" ? { display: "none" } : { gap: modern && !dense ? 22 : 8 }}>
   {rows.map((row, index) => <View key={index} style={{ gap: modern && !dense ? 10 : 4 }}>
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
     <Label size={modern && !dense ? 13 : 11} muted>{seriesTypes.find(type => type.value === row.type)?.label}</Label>
     <Button label={`Alterar tipo da série ${index + 1}`} variant="secondary" disabled={busy} onPress={() => { setChosenType(row.type); setTypePicker(index); }}>Tipo</Button>
    </View>
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: modern && !dense ? 16 : 6, alignItems: "flex-end" }}>
     {seriesFields(row.type).filter(field => !item.combination || field.key !== 'restSeconds').map(field => <View key={field.key} style={{ flex: 1, minWidth: field.key === "notes" ? 170 : modern && !dense ? 140 : 74, gap: modern && !dense ? 8 : 4 }}>
      <Label size={modern && !dense ? 13 : 11} bold>{field.label}</Label>
      <TextInput accessibilityLabel={`${field.key === "combined" ? "Série/repetições" : field.label.replace(/ \(.*\)/, "")} ${index + 1}`} value={row.values[field.key] ?? ""} placeholder={field.key === 'durationSeconds' ? 'Ex.: 30 ou 30-45' : undefined} placeholderTextColor={t.textSecondary} editable={!busy} keyboardType={field.numeric ? "decimal-pad" : "default"} multiline={field.key === "notes"}
       onChangeText={value => change(rows.map((r, i) => i === index ? { ...r, values: { ...r.values, [field.key]: value } } : r))}
       style={{ minHeight: modern && !dense ? 46 : 44, padding: modern && !dense ? 12 : 8, fontSize: modern && !dense ? 15 : 13, borderWidth: 1, borderRadius: modern && !dense ? 10 : 8, borderColor: t.controlBorder, color: t.text, backgroundColor: t.backgroundElement }} />
     </View>)}
     {(!modern || rows.length > 1) && <Button label={`Excluir série ${index + 1}`} variant="secondary" disabled={busy || rows.length === 1} onPress={() => change(rows.filter((_, i) => i !== index))}>×</Button>}
    </View>
   </View>)}
   <View style={{ flexDirection: "row", flexWrap: "wrap", gap: modern && !dense ? 12 : 6 }}>
    <SeriesAction modern={modern} icon={Plus} title="Adicionar série" primary={!modern} disabled={busy || rows.length >= 50} onPress={() => { setChosenType(rows[rows.length - 1].type); setTypePicker("add"); }} />
    <SeriesAction modern={modern} icon={Copy} title="Replicar séries" disabled={busy || rows.length >= 50} onPress={() => { const last = rows[rows.length - 1]; change([...rows, { ...last, values: { ...last.values } }]); }} />
    {presetTools && !presetOnly && <SeriesAction modern={modern} icon={Bookmark} title="Adicionar preset" disabled={busy} onPress={() => setPreset("load")} />}
    {presetTools && !presetOnly && <SeriesAction modern={modern} icon={Save} title="Salvar como preset" disabled={busy} onPress={() => setPreset(preset === "save" ? null : "save")} />}
   </View>
   {preset === "save" && <View style={{ gap: 6 }}>
    <Field label="Nome do preset" value={name} onChangeText={setName} maxLength={160} />
    <Button disabled={busy || !name.trim()} onPress={() => void run(async () => { await api("/prescription-presets", "POST", { name: name.trim(), series: parse(rows) }); setPreset(returnToPicker ? 'load' : null); setReturnToPicker(false); setName(""); setSuccess("Preset salvo."); onPresetSaved?.(); })}>Salvar preset</Button>
    {(onPresetCancel || returnToPicker) && <Button variant="secondary" disabled={busy} onPress={() => { if (onPresetCancel) onPresetCancel(); else { setPreset('load'); setReturnToPicker(false); } }}>Voltar à seleção de presets</Button>}
   </View>}
   {item.combination && <Label size={11} muted>Intervalo interno: {item.combination.internalRestSeconds} s · Descanso após a série combinada: {item.combination.restSeconds} s. Ajuste em Editar combinação.</Label>}
   <Notice error>{error}</Notice><Notice>{success}</Notice>
   {beforeConfirm}
   {!presetOnly && <View style={modern && !dense ? { paddingTop: 24, borderTopWidth: 1, borderTopColor: t.border } : undefined}>
    <SeriesAction modern={modern} icon={CircleCheck} primary disabled={busy} title={busy ? "Salvando…" : saveLabel ?? (draft ? "Confirmar séries" : "Salvar prescrição")} onPress={() => void run(async () => { const parsed = parse(rows); if (item.combination && totalSets({ series: parsed, sets: null }) !== item.combination.sets) throw new Error('A quantidade de séries deve coincidir com o grupo. Revise a prescrição ou edite a combinação.'); await save(parsed); onDirty?.(false); setSuccess(draft ? "Séries confirmadas. Salve o formulário para gravar." : "Prescrição salva."); })} />
   </View>}
  </View>
  {preset === "load" && <PresetPicker error={error} onClose={() => setPreset(null)} create={() => { setReturnToPicker(true); setPreset("save"); }} select={p => {
    const additions = p.series.length ? p.series : initialSeries({ ...item, ...(p.configuration ?? {}), series: [] });
    if (item.combination) { setAdaptation(additions); return; }
    if (rows.length + additions.length > 50) { setError("Limite de 50 linhas por exercício."); return; }
    change([...rows, ...display(additions)]); setPreset(null);
   }} />}
  {typePicker !== null && <Dialog title="Selecione o tipo da série" onClose={() => setTypePicker(null)}>
   <Choices label="Tipo da série" value={chosenType} options={seriesTypes} onChange={value => setChosenType(value as SeriesType)} />
   <Button onPress={() => chooseType(chosenType)}>Confirmar tipo</Button>
  </Dialog>}
  {adaptation && <Confirm title="Adaptar preset à combinação?" description="O preset substituirá as linhas deste exercício. Séries e intervalos seguirão a configuração do grupo; repetições e cargas do preset serão preservadas. O preset original não será alterado." onClose={() => setAdaptation(null)} onConfirm={async () => {
   if (adaptation.length > item.combination!.sets) { setError('O preset possui mais linhas do que as séries do grupo. Revise a combinação.'); setAdaptation(null); return; }
   change(display(adaptation.map((row, index) => ({ ...row, sets: index === 0 ? item.combination!.sets - adaptation.length + 1 : 1 })))); setAdaptation(null); setPreset(null);
  }} />}
 </View>;
}
