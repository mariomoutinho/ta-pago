import { useRef, useState } from 'react';
import { ActivityIndicator, Pressable, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { Button, Dialog, Label, Notice } from '@/components/personal/ui';
import { useTheme } from '@/hooks/use-theme';
import { Fonts } from '@/constants/theme';
import { useResource } from '@/features/personal/use-resource';
import { api, message } from '@/features/personal/api';
import type { PrescriptionPreset } from '../../../shared/workouts';
import { defaultPrescriptionPresets } from '../../../shared/default-presets';
import { presetDetails, presetSummary } from '../../../shared/preset-summary';
import { normalizeExerciseSearch } from '../../../shared/exercise-search';
import { ExerciseExpansion } from './exercise-expansion';
import { IconButton, studioWebProps } from '@/components/studio/controls';
import Search from 'lucide-react-native/icons/search';
import UserRound from 'lucide-react-native/icons/user-round';
import Layers from 'lucide-react-native/icons/layers';
import Plus from 'lucide-react-native/icons/plus';
import ChevronDown from 'lucide-react-native/icons/chevron-down';
import Timer from 'lucide-react-native/icons/timer';
import Repeat2 from 'lucide-react-native/icons/repeat-2';

export function PresetPicker({ select, create, skip, onClose, error = '', disabled = false }: {
  select: (preset: PrescriptionPreset) => void | Promise<void>; create: () => void; skip?: () => void; onClose: () => void; error?: string; disabled?: boolean;
}) {
  const t = useTheme(), { width } = useWindowDimensions();
  const presets = useResource<PrescriptionPreset[]>('/prescription-presets');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'mine' | 'default'>('all');
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [applying, setApplying] = useState<string | null>(null);
  const [applyError, setApplyError] = useState('');
  const lock = useRef(false);
  const busy = disabled || applying !== null;
  const terms = normalizeExerciseSearch(query).trim().split(/\s+/).filter(Boolean);
  const matches = (preset: PrescriptionPreset) => terms.every(term => normalizeExerciseSearch(preset.name).includes(term));
  const sections = [
    { key: 'mine', title: 'Meus presets', icon: UserRound, items: (presets.data ?? []).filter(matches) },
    { key: 'default', title: 'Padrão', icon: Layers, items: defaultPrescriptionPresets().filter(matches) },
  ].filter(section => filter === 'all' || filter === section.key);
  async function apply(preset: PrescriptionPreset, personal: boolean) {
    if (lock.current || disabled) return;
    lock.current = true; setApplying(preset.id); setApplyError('');
    try {
      const available = personal ? (await api<PrescriptionPreset[]>('/prescription-presets')).find(value => value.id === preset.id) : defaultPrescriptionPresets().find(value => value.id === preset.id);
      if (!available) throw new Error('Este preset não está mais disponível. Atualize a lista e escolha outro.');
      await select(available);
    } catch (e) { setApplyError(message(e)); }
    finally { lock.current = false; setApplying(null); }
  }
  const controls = <View style={{ gap: 12 }}>
    <View style={{ flexDirection: width < 480 ? 'column' : 'row', gap: 12 }}>
      <View style={{ flex: width < 480 ? undefined : 1, flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44, borderWidth: 1, borderColor: t.controlBorder, borderRadius: 8, paddingHorizontal: 12, backgroundColor: t.backgroundElement }}>
        <Search size={17} color={t.textSecondary} />
        <TextInput autoFocus accessibilityLabel="Buscar preset pelo nome" placeholder="Buscar preset pelo nome..." placeholderTextColor={t.textSecondary} value={query} editable={!busy} onChangeText={setQuery} style={{ flex: 1, minWidth: 0, minHeight: 44, color: t.text, fontFamily: Fonts.sans, fontSize: 14 }} />
      </View>
      <View style={width < 480 ? { alignSelf: 'flex-end' } : undefined}><Button disabled={busy} variant="secondary" onPress={create}>Novo preset</Button></View>
    </View>
    <View accessibilityRole="tablist" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {([['all', 'Todos'], ['mine', 'Meus presets'], ['default', 'Padrão']] as const).map(([key, label]) => <Pressable {...studioWebProps} key={key} accessibilityRole="tab" accessibilityLabel={label} aria-selected={filter === key} accessibilityState={{ selected: filter === key, disabled: busy }} disabled={busy} onPress={() => setFilter(key)} style={({ pressed }) => ({ minHeight: 40, justifyContent: 'center', paddingHorizontal: width < 480 ? 12 : 18, borderRadius: 22, borderWidth: 1, borderColor: filter === key ? t.primaryAction : t.controlBorder, backgroundColor: filter === key ? t.primaryAction : pressed ? t.backgroundSelected : t.backgroundElement, opacity: busy ? 0.6 : 1 })}><Text style={{ color: filter === key ? t.onPrimary : t.text, fontFamily: Fonts.sans, fontSize: 13 }}>{label}</Text></Pressable>)}
    </View>
  </View>;
  return <Dialog title="Escolha um preset" subtitle="Configure a prescrição do exercício." presentation="preset" onClose={() => { if (!busy) onClose(); }} headerControls={controls} footer={skip && <Button disabled={busy} variant="secondary" onPress={skip}>Adicionar sem preset</Button>}>
    <View style={{ gap: 16 }}>
      <Notice error>{error || applyError || presets.error}</Notice>
      {presets.loading && <View style={{ flexDirection: 'row', gap: 8 }}><ActivityIndicator color={t.accent} /><Label muted>Carregando presets…</Label></View>}
      {(presets.error || applyError) && <Button disabled={busy} variant="secondary" onPress={() => { setApplyError(''); void presets.reload(); }}>Tentar novamente</Button>}
      {!presets.loading && !presets.error && filter !== 'default' && !presets.data?.length && !query.trim() && <Label muted>Você ainda não possui presets personalizados.</Label>}
      {!presets.loading && !presets.error && sections.every(section => !section.items.length) && <View style={{ gap: 8 }}><Label muted>Nenhum preset encontrado.</Label>{!!query && <Button variant="secondary" onPress={() => setQuery('')}>Limpar pesquisa</Button>}</View>}
      {sections.filter(section => section.items.length > 0).map(section => <View key={section.key} style={{ gap: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 4 }}><section.icon size={19} color={t.textSecondary} /><Label size={15} bold>{section.title}</Label></View>
        {section.items.map(preset => <View key={preset.id} testID={'preset-card-' + preset.id} style={{ borderWidth: 1, borderColor: t.border, borderRadius: 10, padding: width < 600 ? 10 : 12, backgroundColor: t.backgroundElement }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 }}>
            <View style={{ flex: 1, minWidth: 0, gap: 2 }}><Label size={14} bold>{preset.name}</Label><Label size={12} muted>{presetSummary(preset)}</Label></View>
            <IconButton label={`${expanded.has(preset.id) ? 'Recolher' : 'Expandir'} preset ${preset.name}`} expanded={expanded.has(preset.id)} onPress={() => setExpanded(current => { const next = new Set(current); if (next.has(preset.id)) next.delete(preset.id); else next.add(preset.id); return next; })}><ChevronDown size={18} color={t.textSecondary} style={{ transform: [{ rotate: expanded.has(preset.id) ? '180deg' : '0deg' }] }} /></IconButton>
            <Pressable {...studioWebProps} accessibilityRole="button" accessibilityLabel={`Usar preset ${preset.name}`} accessibilityState={{ disabled: busy, busy: applying === preset.id }} disabled={busy} onPress={() => void apply(preset, section.key === 'mine')} style={({ pressed }) => ({ width: 44, height: 44, flexShrink: 0, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? t.primaryHover : t.primaryAction, opacity: busy && applying !== preset.id ? 0.5 : 1 })}>{applying === preset.id ? <ActivityIndicator color={t.onPrimary} /> : <Plus size={21} color={t.onPrimary} />}</Pressable>
          </View>
          <ExerciseExpansion open={expanded.has(preset.id)}>
            <View style={{ padding: 12, borderRadius: 8, backgroundColor: t.background, gap: 12 }}>
              {presetDetails(preset).map((group, index) => <View key={index} style={{ gap: 8 }}>{!!group.title && <Label size={12} bold>{group.title}</Label>}<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>{group.parameters.map((parameter, index) => { const Icon = /intervalo/i.test(parameter.label) ? Timer : /repetições/i.test(parameter.label) ? Repeat2 : Layers; return <View key={parameter.label} style={{ flexGrow: 1, flexBasis: /orientações|observações/i.test(parameter.label) ? '100%' : width < 480 ? '40%' : '28%', minWidth: 90, gap: 3, paddingLeft: index ? 10 : 0, borderLeftWidth: index ? 1 : 0, borderLeftColor: t.borderSubtle }}><View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}><Icon size={14} color={t.textSecondary} /><Label size={11} muted>{parameter.label}</Label></View><Label size={14} bold>{parameter.value}</Label></View>; })}</View></View>)}
              {!presetDetails(preset).length && <Label muted>Nenhum parâmetro configurado.</Label>}
            </View>
          </ExerciseExpansion>
        </View>)}
      </View>)}
    </View>
  </Dialog>;
}
