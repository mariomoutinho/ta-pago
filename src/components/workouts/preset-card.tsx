import { useState } from 'react';
import { View } from 'react-native';
import type { LucideIcon } from 'lucide-react-native';
import Layers from 'lucide-react-native/icons/layers';
import Dumbbell from 'lucide-react-native/icons/dumbbell';
import Repeat2 from 'lucide-react-native/icons/repeat-2';
import Timer from 'lucide-react-native/icons/timer';
import Pencil from 'lucide-react-native/icons/pencil';
import Trash2 from 'lucide-react-native/icons/trash-2';
import Copy from 'lucide-react-native/icons/copy';
import ChevronDown from 'lucide-react-native/icons/chevron-down';
import ChevronUp from 'lucide-react-native/icons/chevron-up';
import { useTheme } from '@/hooks/use-theme';
import { Label } from '../personal/ui';
import { IconButton } from '../studio/controls';
import { presetDetails, presetIndicators } from '../../../shared/preset-summary';
import type { PrescriptionPreset } from '../../../shared/workouts';

function PresetMetric({ label, value, icon: Icon, horizontal }: { label: string; value: string; icon: LucideIcon; horizontal: boolean }) {
  const t = useTheme();
  return <View testID="preset-metric" style={{ flex: 1, minWidth: 0, gap: 6, paddingHorizontal: horizontal ? 14 : 10, paddingVertical: 4, borderLeftWidth: 1, borderColor: t.border }}>
    <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
      <Icon size={16} strokeWidth={1.75} color={t.accent} /><View style={{ flex: 1 }}><Label size={11} muted>{label}</Label></View>
    </View>
    <Label size={13} bold>{value}</Label>
  </View>;
}

export function PresetCard({ preset, edit, remove, copy }: { preset: PrescriptionPreset; edit?: () => void; remove?: () => void; copy?: () => void }) {
  const t = useTheme();
  const [expanded, setExpanded] = useState(false), [width, setWidth] = useState(0), [hovered, setHovered] = useState(false);
  const horizontal = width >= 900;
  const compact = width < 500;
  const summary = presetIndicators(preset), details = presetDetails(preset);
  const metrics = [
    { label: 'Séries', value: summary.sets, icon: Dumbbell },
    { label: summary.effortLabel, value: summary.effort, icon: summary.effortLabel === 'Duração' ? Timer : Repeat2 },
    { label: 'Tipo', value: summary.type, icon: Layers },
    { label: 'Descanso', value: summary.rest, icon: Timer },
  ];
  const toggle = !!details.length && <IconButton label={`${expanded ? 'Recolher' : 'Expandir'} preset ${preset.name}`} tooltip={expanded ? 'Recolher configurações' : 'Ver configurações'} expanded={expanded} onPress={() => setExpanded(value => !value)}>
      {expanded ? <ChevronUp size={18} strokeWidth={1.75} color={t.textSecondary} /> : <ChevronDown size={18} strokeWidth={1.75} color={t.textSecondary} />}
    </IconButton>;
  const actions = <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
    {!compact && toggle}
    {edit && <IconButton label={`Editar preset ${preset.name}`} tooltip="Editar preset" onPress={edit}><Pencil size={18} strokeWidth={1.75} color={t.textSecondary} /></IconButton>}
    {remove && <IconButton label={`Excluir preset ${preset.name}`} tooltip="Excluir preset" danger onPress={remove}><Trash2 size={18} strokeWidth={1.75} color={t.danger} /></IconButton>}
    {copy && <IconButton label={`Personalizar preset ${preset.name}`} tooltip="Personalizar cópia" onPress={copy}><Copy size={18} strokeWidth={1.75} color={t.textSecondary} /></IconButton>}
  </View>;
  return <View testID="preset-card" onLayout={event => setWidth(event.nativeEvent.layout.width)} onPointerEnter={() => setHovered(true)} onPointerLeave={() => setHovered(false)}
    style={{ gap: 16, padding: 16, borderWidth: 1, borderColor: hovered ? t.controlBorder : t.border, borderRadius: 16, backgroundColor: t.background }}>
    <View style={{ flexDirection: horizontal ? 'row' : 'column', alignItems: horizontal ? 'center' : 'stretch', gap: 16 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, flex: horizontal ? 1.5 : undefined, minWidth: 0 }}>
        <View style={{ width: compact ? 40 : 48, height: compact ? 40 : 48, borderRadius: 12, backgroundColor: t.accentSoft, alignItems: 'center', justifyContent: 'center' }}><Layers size={24} strokeWidth={1.75} color={t.accent} /></View>
        <View style={{ flex: 1, minWidth: 0, borderLeftWidth: 2, borderColor: t.accent, paddingLeft: 14, gap: 2 }}>
          <Label size={15} bold>{preset.name}</Label><Label size={12} muted>{preset.series.length} {preset.series.length === 1 ? 'linha de séries' : 'linhas de séries'}</Label>
        </View>
        {!horizontal && actions}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: horizontal ? 'nowrap' : 'wrap', flex: horizontal ? 3 : undefined, rowGap: 14 }}>
        {metrics.map(metric => <View key={metric.label} style={{ width: horizontal ? '25%' : '50%', minWidth: 0 }}><PresetMetric {...metric} horizontal={horizontal} /></View>)}
      </View>
      {horizontal && <View style={{ width: 148, alignItems: 'flex-end' }}>{actions}</View>}
    </View>
    {compact && !!details.length && <View style={{ alignItems: 'flex-end' }}>{toggle}</View>}
    {expanded && <View testID="preset-details" style={{ gap: 14, paddingTop: 16, borderTopWidth: 1, borderColor: t.border }}>
      {details.map((group, index) => <View key={index} style={{ gap: 8 }}>
        <Label size={13} bold>{group.title || (preset.series.length ? 'Configuração da série' : 'Configuração geral')}</Label>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
          {group.parameters.map((parameter, parameterIndex) => <View key={parameterIndex} style={{ minWidth: 120, flexShrink: 1, gap: 2 }}><Label size={11} muted>{parameter.label}</Label><Label size={13}>{parameter.value}</Label></View>)}
        </View>
      </View>)}
    </View>}
  </View>;
}
