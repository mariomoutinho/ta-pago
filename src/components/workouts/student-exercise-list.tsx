import { useState, type ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import ChevronDown from 'lucide-react-native/icons/chevron-down';
import { Label } from '@/components/personal/ui';
import { useTheme } from '@/hooks/use-theme';
import { Fonts } from '@/constants/theme';
import { exerciseBlocks, exerciseKey } from '../../../shared/workout-groups';
import { initialSeries } from '../../../shared/series';
import type { Prescription } from '../../../shared/workouts';
import { ExerciseExpansion } from './exercise-expansion';
import { combinationRestSeconds, combinationTitle, groupCompletionMode, methodNames } from '../../../shared/training-methods';

export function StudentExerciseList({ items, completion, groupCompletion, finished, pendingId, rest, details, undo }: {
  items: Prescription[]; completion: (item: Prescription) => ReactNode; finished: (item: Prescription) => boolean;
  groupCompletion: (items: Prescription[]) => ReactNode;
  pendingId?: string; rest: (item: Prescription) => ReactNode; details: (item: Prescription) => ReactNode; undo: (item: Prescription) => ReactNode;
}) {
  const t = useTheme(), blocks = exerciseBlocks(items);
  const [expanded, setExpanded] = useState<Set<string>>(new Set()), [hiddenRest, setHiddenRest] = useState<string | null>(null);
  const all = blocks.every(block => expanded.has(block.id));
  const toggle = (id: string) => setExpanded(previous => { const next = new Set(previous); if (next.has(id)) next.delete(id); else next.add(id); return next; });
  return <View style={{ gap: 10 }}>
    {!!items.length && <Pressable accessibilityRole="button" accessibilityLabel={all ? 'Recolher todos' : 'Expandir todos'} onPress={() => { setExpanded(all ? new Set() : new Set(blocks.map(block => block.id))); setHiddenRest(null); }} style={{ alignSelf: 'flex-start', minHeight: 44, paddingHorizontal: 14, borderRadius: 8, borderWidth: 1, borderColor: t.border, justifyContent: 'center', backgroundColor: t.backgroundElement }}><Label size={12} bold>{all ? 'Recolher todos' : 'Expandir todos'}</Label></Pressable>}
    {blocks.map(block => {
      const active = block.items.find(item => item.id === pendingId), showRest = !!active && hiddenRest !== pendingId;
      const open = expanded.has(block.id), done = block.items.every(finished), name = combinationTitle(block.items);
      const config = block.items[0].combination;
      const sharedCounter = !!block.groupId && groupCompletionMode(block.items) === 'together';
      return <View key={block.id} testID="student-execution-exercise" style={{ borderWidth: 1, borderColor: t.border, borderRadius: 10, padding: 8, gap: 0, backgroundColor: done ? t.primaryAction : t.background }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <Pressable accessibilityRole="button" accessibilityLabel={`Detalhes de ${name}`} aria-expanded={open} onPress={() => toggle(block.id)} style={{ flex: 1, minWidth: 0, minHeight: 44, justifyContent: 'center', gap: 2 }}><Text style={{ fontFamily: Fonts.sans, fontSize: 13, lineHeight: 19, color: done ? t.onPrimary : t.text, fontWeight: '700' }}>{name}</Text>{showRest && active && <Label size={11} muted>{initialSeries(active).map(row => `${row.sets} séries · ${row.repetitions} repetições`).join(' / ')}</Label>}</Pressable>
          <View>{sharedCounter ? groupCompletion(block.items) : !block.groupId && completion(block.items[0])}</View>
          <Pressable accessibilityRole="button" accessibilityLabel={`${showRest || open ? 'Recolher' : 'Expandir'} ${name}`} aria-expanded={showRest || open} onPress={() => { if (active) setHiddenRest(showRest ? pendingId! : null); else toggle(block.id); }} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}><ChevronDown size={18} color={done ? '#fff' : t.textSecondary} style={{ transform: [{ rotate: showRest || open ? '180deg' : '0deg' }] }} /></Pressable>
        </View>
        {block.groupId && <Label size={11} muted>{config ? `${methodNames[config.method]} · ${config.sets} séries · ` : ''}Descanso após {block.items.length === 2 ? 'os dois exercícios' : 'a sequência'}: {combinationRestSeconds(block.items)} s · {config?.internalRestSeconds ? `Intervalo interno: ${config.internalRestSeconds} s` : 'Sem intervalo entre exercícios'}</Label>}
        {showRest && active && rest(active)}
        {block.groupId && !sharedCounter ? <View style={{ gap: 8, paddingTop: 8 }}>{block.items.map(item => <View key={exerciseKey(item)} style={{ gap: 8 }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><View style={{ flex: 1 }}><Label bold size={13}>{item.exercise?.name}</Label></View>{completion(item)}</View><ExerciseExpansion open={open}>{details(item)}{undo(item)}</ExerciseExpansion></View>)}</View> : <ExerciseExpansion open={open}>{block.items.map(item => <View key={exerciseKey(item)} style={{ gap: 8 }}>{block.groupId && <Label bold>{item.exercise?.name}</Label>}{details(item)}{undo(item)}</View>)}</ExerciseExpansion>}
      </View>;
    })}
  </View>;
}
