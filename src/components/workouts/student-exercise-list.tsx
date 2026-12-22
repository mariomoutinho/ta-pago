import { useState, type ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import Layers from 'lucide-react-native/icons/layers';
import ChevronDown from 'lucide-react-native/icons/chevron-down';
import { Label } from '@/components/personal/ui';
import { useTheme } from '@/hooks/use-theme';
import { exerciseBlocks } from '../../../shared/workout-groups';
import type { Prescription } from '../../../shared/workouts';
import { ExerciseExpansion } from './exercise-expansion';
import { combinationRestSeconds, combinationTitle, combinedExecutionControl, methodNames, bisetUndoControl } from '../../../shared/training-methods';
import { ExerciseCombinationCarousel, type ExecutionNavigation } from './exercise-combination-carousel';
import { ContextualInfo } from './contextual-info';
import { ExerciseMediaPreview } from './exercise-media-preview';
import { prescriptionSummary } from '../../../shared/prescription-summary';

export function StudentExerciseList({ items, completion, summary, finished, pendingId, rest, details, undo, navigation, expected, initiallyOpen = false }: {
 initiallyOpen?: boolean;
 items: Prescription[]; completion: (item: Prescription) => ReactNode; finished: (item: Prescription) => boolean;
 summary: (items: Prescription[]) => ReactNode; navigation?: ExecutionNavigation; expected: (items: Prescription[]) => string | undefined;
 pendingId?: string; rest: (item: Prescription) => ReactNode; details: (item: Prescription, context?: string, mediaActive?: boolean) => ReactNode; undo: (item: Prescription | Prescription[]) => ReactNode;
}) {
 const t = useTheme(), blocks = exerciseBlocks(items);
 const [expanded, setExpanded] = useState<Set<string>>(() => new Set(initiallyOpen ? blocks.map(block => block.id) : []));
 const all = blocks.every(block => expanded.has(block.id));
 const toggle = (id: string) => setExpanded(previous => { const next = new Set(previous); if (next.has(id)) next.delete(id); else next.add(id); return next; });
 return <View style={{ gap: 12, minWidth: 0 }}>
  {!!items.length && <Pressable accessibilityRole="button" accessibilityLabel={all ? 'Recolher todos' : 'Expandir todos'} onPress={() => setExpanded(all ? new Set() : new Set(blocks.map(block => block.id)))} style={{ alignSelf: 'flex-start', minHeight: 44, paddingHorizontal: 14, borderRadius: 8, borderWidth: 1, borderColor: t.border, justifyContent: 'center', backgroundColor: t.backgroundElement }}><Label size={12} bold>{all ? 'Recolher todos' : 'Expandir todos'}</Label></Pressable>}
  {blocks.map(block => {
   const active = block.items.find(item => item.id === pendingId), open = expanded.has(block.id), done = block.items.every(finished), name = combinationTitle(block.items);
   const config = block.items[0].combination;
   const together = combinedExecutionControl(block.items);
   const info = `${config ? `${methodNames[config.method]} · ${config.sets} séries · ` : ''}Descanso após ${block.items.length === 2 ? 'os dois exercícios' : 'a sequência'}: ${combinationRestSeconds(block.items)} s · ${config?.internalRestSeconds ? `Intervalo interno: ${config.internalRestSeconds} s` : 'Sem intervalo entre exercícios'}`;
   return <View key={block.id} testID="student-execution-exercise" style={{ minWidth: 0, gap: 0 }}>
    <View style={{ borderWidth: 1, borderColor: done || block.groupId ? t.accent : t.border, borderRadius: 10, padding: 10, backgroundColor: done ? t.primaryAction : t.background, boxShadow: block.groupId && !done ? `inset 0 3px 18px ${t.accentSoft}` : undefined }}>
     <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      {!!block.groupId && <View style={{ width: 30, height: 34, alignItems: 'center', justifyContent: 'center', borderRadius: 8, backgroundColor: t.accentSoft }}><Layers size={19} color={t.accent} /></View>}
      {!block.groupId && block.items[0].exercise && <ExerciseMediaPreview exercise={block.items[0].exercise} compact />}
      <Pressable accessibilityRole="button" accessibilityLabel={`Detalhes de ${name}`} aria-expanded={open} onPress={() => toggle(block.id)} style={{ flex: 1, minWidth: 0, minHeight: 44, justifyContent: 'center' }}><Text style={{ fontSize: 14, lineHeight: 21, fontWeight: '700', color: done ? t.onPrimary : t.text }}>{name}{done ? ' · Concluído' : ''}</Text>{!block.groupId && <Text style={{ fontSize: 10, lineHeight: 15, color: done ? t.onPrimary : t.textSecondary }}>{prescriptionSummary(block.items[0]).columns.filter(Boolean).join(' · ')}</Text>}</Pressable>
      {block.groupId ? together && summary(block.items) : completion(block.items[0])}
      <Pressable accessibilityRole="button" accessibilityLabel={`${open ? 'Recolher' : 'Expandir'} ${name}`} aria-expanded={open} onPress={() => toggle(block.id)} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}><ChevronDown size={18} color={done ? t.onPrimary : t.textSecondary} style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }} /></Pressable>
     </View>
     {block.groupId && <View style={{ flexDirection: 'row', alignItems: 'center' }}><View style={{ flex: 1, gap: 3 }}><Text style={{ fontSize: 11, fontWeight: '700', color: done ? t.onPrimary : t.accent }}>{config ? methodNames[config.method] : 'Série combinada'}{together ? ' · Uma marcação por série' : ' · Marcação individual'}</Text><Text style={{ fontSize: 11, lineHeight: 16, color: done ? t.onPrimary : t.textSecondary }}>{info}</Text></View><View style={done ? { backgroundColor: t.accentSoft, borderRadius: 8 } : undefined}><ContextualInfo key={String(open)} label={'Sobre a execução de ' + name} text={info + (together ? '. Após realizar a sequência, toque no contador do grupo para registrar a série dos participantes.' : '. Registre cada exercício individualmente na ordem prescrita.')} context={String(open)} /></View></View>}
     {active && rest(active)}
     {bisetUndoControl(block.items) && undo(block.items)}
     {block.groupId && !together && !open && <View testID="individual-combination-controls" style={{ gap: 6, marginTop: 10 }}>
      {block.items.map(item => <View key={item.id ?? item.clientId} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48, padding: 6, borderRadius: 8, borderWidth: 1, borderColor: t.border, backgroundColor: t.backgroundElement }}>
       <Pressable accessibilityRole="button" accessibilityLabel={'Ver prescrição de ' + item.exercise?.name} onPress={() => toggle(block.id)} style={{ flex: 1, minWidth: 0, minHeight: 44, justifyContent: 'center' }}><Label bold size={12}>{item.exercise?.name ?? 'Exercício indisponível'}</Label></Pressable>
       {completion(item)}
      </View>)}
     </View>}
    </View>
    <ExerciseExpansion open={open}>
     {block.groupId ? <View style={{gap:8}}><ExerciseCombinationCarousel items={block.items} navigation={navigation} expectedId={expected(block.items)} control={together ? item => summary([item]) : completion} render={(item, context, active) => <>{details(item, `${open}:${context}`, open && active)}{!bisetUndoControl(block.items) && undo(item)}</>} /></View> : <View style={{ borderWidth: block.items[0].alternativeExercise&&!block.items[0].dropSet?0:1, borderColor: t.border, borderRadius: 12, padding: block.items[0].alternativeExercise&&!block.items[0].dropSet?0:12, gap: 10, backgroundColor: t.background }}>{details(block.items[0], String(open), open)}{undo(block.items[0])}</View>}
    </ExerciseExpansion>
   </View>;
  })}
 </View>;
}
