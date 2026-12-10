import { useState } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import ChevronDown from 'lucide-react-native/icons/chevron-down';
import Layers from 'lucide-react-native/icons/layers';
import { Label, Button } from '@/components/personal/ui';
import { studioWebProps } from '@/components/studio/controls';
import { Fonts } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { Prescription } from '../../../shared/workouts';
import { exerciseBlocks, exerciseKey } from '../../../shared/workout-groups';
import { prescriptionSummary } from '../../../shared/prescription-summary';
import { ExerciseExpansion } from './exercise-expansion';
import { PrescriptionView } from './exercise-view';
import { performedPrescription } from '../../../shared/exercise-alternative';
import { methodNames } from '../../../shared/training-methods';
import { stageNames,workoutStage } from '../../../shared/workout-stages';

/** Variante somente de leitura do catálogo; não interfere no editor nem na execução do aluno. */
export function CatalogExerciseList({ items }: { items: Prescription[] }) {
  const t = useTheme();
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [width, setWidth] = useState(0);
  const wide = width >= 850;
  const all = items.length > 0 && items.every(item => expanded.has(exerciseKey(item)));
  const toggle = (key: string) => setExpanded(current => { const next = new Set(current); if (next.has(key)) next.delete(key); else next.add(key); return next; });
  return <View testID="catalog-exercises" onLayout={event => setWidth(event.nativeEvent.layout.width)} style={{ gap: 10, minWidth: 0 }}>
    {!!items.length && <View style={{ alignItems: 'flex-start' }}><Button variant="secondary" onPress={() => setExpanded(all ? new Set() : new Set(items.map(exerciseKey)))}>{all ? 'Recolher todos' : 'Expandir todos'}</Button></View>}
    {!items.length && <Label muted>Este modelo ainda não tem exercícios.</Label>}
    {exerciseBlocks(items).map((block,blockIndex,blocks) => <View key={block.id} testID={block.groupId ? 'catalog-combined' : undefined} style={{ gap: 10, ...(block.groupId ? { padding: 10, borderWidth: 1, borderColor: t.accent, borderRadius: 12, backgroundColor: t.accentSoft } : {}) }}>
      {(blockIndex===0||workoutStage(block.items[0])!==workoutStage(blocks[blockIndex-1].items[0]))&&<Label size={12} bold>{stageNames[workoutStage(block.items[0])]}</Label>}
      {block.groupId && <Label size={12} bold>{block.items[0].combination?methodNames[block.items[0].combination.method]:'Combinação livre'} · {block.items.length} exercícios · prescrições individuais</Label>}
      {block.items.map(item => {
        const key = exerciseKey(item), open = expanded.has(key), name = item.exercise?.name ?? 'Exercício indisponível';
        const summary = prescriptionSummary(item);
        return <View key={key} testID="catalog-exercise-card" style={{ borderWidth: 1, borderColor: t.border, borderRadius: 10, backgroundColor: t.background, paddingHorizontal: wide ? 14 : 10, paddingVertical: 6, minWidth: 0 }}>
          <View testID="catalog-exercise-summary" style={{ flexDirection: 'row', alignItems: 'center', gap: wide ? 12 : 8, minHeight: wide ? 44 : 48 }}>
            <View style={{ width: 32, height: 32, borderRadius: 10, backgroundColor: t.accentSoft, alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><Text accessibilityLabel={`Exercício ${items.indexOf(item) + 1}`} style={{ fontFamily: Fonts.sans, fontSize: 13, fontWeight: '600', color: t.accent }}>{items.indexOf(item) + 1}</Text></View>
            <View style={{ flex: 1, minWidth: 0, gap: 6, flexDirection: wide ? 'row' : 'column', alignItems: wide ? 'center' : 'stretch' }}>
              <Text {...(Platform.OS === 'web' ? { title: name } : {})} style={{ flex: wide ? 1 : undefined, minWidth: 0, fontFamily: Fonts.sans, fontSize: 14, lineHeight: 20, fontWeight: '700', color: t.text }}>{name}</Text>
              <View style={{ flexDirection: 'row', flexWrap: wide ? 'nowrap' : 'wrap', alignItems: 'center', gap: wide ? 0 : 6 }}>
                <View style={{ width: wide ? 128 : undefined, paddingRight: wide ? 12 : 0 }}><View style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 5, backgroundColor: t.backgroundElement }}><Layers size={13} color={t.textSecondary} /><Text style={{ fontFamily: Fonts.sans, color: t.textSecondary, fontSize: 11, fontWeight: '600' }}>{summary.preset}</Text></View></View>
                {summary.columns.map((value, index) => <View key={index} style={{ width: wide ? [82, 136, 116][index] : undefined, paddingHorizontal: wide ? 10 : 0, borderLeftWidth: wide && index > 0 ? 1 : 0, borderColor: t.border }}><Text style={{ fontFamily: Fonts.sans, fontSize: 12, lineHeight: 18, color: t.text }}>{value}</Text></View>)}
              </View>
            </View>
            <Pressable {...studioWebProps} accessibilityRole="button" accessibilityLabel={(open ? 'Recolher ' : 'Expandir ') + name} accessibilityState={{ expanded: open }} aria-expanded={open} onPress={() => toggle(key)} style={({ pressed }) => ({ width: 44, height: 44, flexShrink: 0, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.65 : 1 })}>
              <View style={{ width: 32, height: 32, borderRadius: 9, backgroundColor: open ? t.accentSoft : t.backgroundElement, alignItems: 'center', justifyContent: 'center' }}><ChevronDown size={18} color={open ? t.accent : t.text} style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }} /></View>
            </Pressable>
          </View>
          <ExerciseExpansion open={open} unmountOnClose>
            <View style={{ borderTopWidth: 1, borderColor: t.border, paddingTop: 12, paddingBottom: 8, gap: 12 }}>
              {summary.details.map((group, index) => <View key={index} style={{ gap: 8 }}>
                {!!group.title && <Label size={12} bold>{group.title}</Label>}
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16 }}>{group.parameters.map(parameter => <View key={parameter.label} style={{ minWidth: 100, maxWidth: '100%', gap: 4 }}><Label size={11} muted>{parameter.label}</Label><Label size={13}>{parameter.value}</Label></View>)}</View>
              </View>)}
              {item.alternativeExercise&&<View style={{gap:8,padding:12,borderWidth:1,borderColor:t.accent,borderRadius:10}}><Label size={13} bold>Alternativa: {item.alternativeExercise.name}</Label><Label size={12} muted>{item.alternativeConfiguration?.instructions||'Mesma posição da prescrição, sem exercício adicional.'}</Label><PrescriptionView item={performedPrescription(item,item.alternativeExercise.id)} showExerciseDetails={false}/></View>}
              <PrescriptionView item={item} hideSeries hideParameters showExerciseDetails={!!(item.exercise?.imageUrl || item.exercise?.videoUrl)} />
            </View>
          </ExerciseExpansion>
        </View>;
      })}
    </View>)}
  </View>;
}
