import { useState } from "react";
import { View } from "react-native";
import Plus from 'lucide-react-native/icons/plus';
import CircleCheck from 'lucide-react-native/icons/circle-check';
import X from 'lucide-react-native/icons/x';
import { Button, Card, Confirm, Empty, Field, Label, Notice } from "@/components/personal/ui";
import { PageHeader } from "@/components/studio/page-header";
import { SearchInput } from "@/components/studio/search-input";
import { useResource } from "@/features/personal/use-resource";
import { api } from "@/features/personal/api";
import { prescriptionSchema, prescriptionPresetSchema, type PrescriptionPreset } from "../../../shared/workouts";
import { SeriesEditor } from "./series-editor";
import { defaultPrescriptionPresets } from "../../../shared/default-presets";
import { PresetCard } from './preset-card';
import { PrescriptionAction } from './prescription-action';
import { IconButton } from '../studio/controls';
import { LibraryBackdrop } from '../studio/library-backdrop';
import { useTheme } from '@/hooks/use-theme';

function PresetFeedback({ text, close }: { text: string; close: () => void }) {
  const t = useTheme();
  return <View accessibilityRole="alert" style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 16, paddingRight: 6, paddingVertical: 4, borderRadius: 10, borderWidth: 1, borderColor: t.success, backgroundColor: t.successSoft }}>
    <CircleCheck size={20} strokeWidth={1.75} color={t.success} /><View style={{ flex: 1 }}><Label size={13}>{text}</Label></View>
    <IconButton label="Fechar mensagem de sucesso" onPress={close}><X size={16} strokeWidth={1.75} color={t.textSecondary} /></IconButton>
  </View>;
}

function PresetForm({ preset, done, cancel }: { preset?: PrescriptionPreset; done: () => void; cancel: () => void }) {
  const [name, setName] = useState(preset?.name ?? "");
  const item = prescriptionSchema.parse({ exerciseId: "preset-editor", ...(preset?.configuration ?? {}), series: preset?.series ?? [] });
  return <Card><Label bold>{preset?.id ? "Editar preset" : "Criar preset"}</Label>
    <Field label="Nome do preset" value={name} onChangeText={setName} maxLength={160} />
    <SeriesEditor item={item} presentation="prescription" presetTools={false} saveLabel="Salvar preset" save={async series => {
      const parsed = prescriptionPresetSchema.safeParse({ name, series, configuration: preset?.configuration ?? null });
      if (!parsed.success) throw new Error(parsed.error.issues.map(issue => issue.message).join(" · "));
      await api(preset?.id ? `/prescription-presets/${preset.id}` : "/prescription-presets", preset?.id ? "PUT" : "POST", parsed.data);
      done();
    }} />
    <Button variant="secondary" onPress={cancel}>Cancelar</Button>
  </Card>;
}

export function PresetLibrary() {
  const { data, loading, error, reload } = useResource<PrescriptionPreset[]>("/prescription-presets");
  const [editing, setEditing] = useState<PrescriptionPreset | "new" | null>(null);
  const [remove, setRemove] = useState<PrescriptionPreset | null>(null);
  const [search, setSearch] = useState("");
  const [success, setSuccess] = useState("");
  const startEditing = (preset: PrescriptionPreset | 'new') => { setSuccess(''); setEditing(preset); };
  const visible = (data ?? []).filter(item => item.name.toLocaleLowerCase("pt-BR").includes(search.toLocaleLowerCase("pt-BR")));
  const defaults = defaultPrescriptionPresets().filter(item => item.name.toLocaleLowerCase("pt-BR").includes(search.toLocaleLowerCase("pt-BR")));
  return <View style={{ gap: 24 }}>
    <LibraryBackdrop />
    <PageHeader title="Presets" description="Crie configurações de séries para reutilizar nas prescrições."
      note="Alterar ou excluir um preset preserva as prescrições já salvas."
      action={!editing && <PrescriptionAction icon={Plus} title="Criar preset" primary onPress={() => startEditing('new')} />} />
    {!!success && <PresetFeedback text={success} close={() => setSuccess('')} />}<Notice error>{error}</Notice>
    {error && <Button onPress={() => void reload()}>Tentar novamente</Button>}
    {editing ? <PresetForm key={editing === "new" ? "new" : editing.id} preset={editing === "new" ? undefined : editing} cancel={() => setEditing(null)} done={() => { setEditing(null); setSuccess("Preset salvo."); void reload(); }} /> : <>
      <SearchInput label="Buscar presets" placeholder="Buscar presets..." value={search} onChange={setSearch} />
      <View accessibilityLabel="Seus presets" style={{ gap: 12 }}><Label size={19} bold>Seus presets</Label>
      {loading && <Label>Carregando presets…</Label>}
      {!loading && !error && !visible.length && <Empty title={search ? 'Nenhum preset encontrado' : 'Você ainda não possui presets personalizados.'} description={search ? 'Ajuste a busca para encontrar seus presets.' : 'Crie um preset ou personalize uma cópia dos modelos padrão.'} />}
      {visible.map(item => <PresetCard key={item.id} preset={item} edit={() => startEditing(item)} remove={() => { setSuccess(''); setRemove(item); }} />)}</View>
      <View accessibilityLabel="Presets padrão" style={{ gap: 12 }}><Label size={19} bold>Presets padrão</Label>
      {!defaults.length && <Empty title="Nenhum preset padrão encontrado" description="Ajuste a busca para consultar os modelos padrão." />}
      {defaults.map(item => <PresetCard key={item.id} preset={item} copy={() => startEditing({ ...item, id: '' })} />)}</View>
    </>}
    {remove && <Confirm title="Excluir preset?" description="As prescrições existentes serão preservadas." onClose={() => setRemove(null)} onConfirm={async () => {
      await api(`/prescription-presets/${remove.id}`, "DELETE"); setSuccess("Preset excluído."); setRemove(null); await reload();
    }} />}
  </View>;
}
