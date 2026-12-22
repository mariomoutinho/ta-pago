import { useState, type ComponentProps } from 'react';
import { Pressable, View } from 'react-native';
import Flame from 'lucide-react-native/icons/flame';
import Dumbbell from 'lucide-react-native/icons/dumbbell';
import Check from 'lucide-react-native/icons/check';
import ChevronDown from 'lucide-react-native/icons/chevron-down';
import { Button, Label } from '@/components/personal/ui';
import { useTheme } from '@/hooks/use-theme';
import { exerciseBlocks, exerciseKey } from '../../../shared/workout-groups';
import { organizeStages, stageNames, workoutStage } from '../../../shared/workout-stages';
import { initialSeries } from '../../../shared/series';
import { methodNames, totalSets } from '../../../shared/training-methods';
import { StudentExerciseList } from './student-exercise-list';
import { ExerciseMediaPreview } from './exercise-media-preview';
import { ContextualInfo } from './contextual-info';
import { ExerciseCombinationCarousel } from './exercise-combination-carousel';
import { ExerciseExpansion } from './exercise-expansion';

type Props = ComponentProps<typeof StudentExerciseList> & {
  counts: (item: Props['items'][number]) => number[];
  startPreparation: () => Promise<boolean | undefined>;
  sessionRunning: boolean;
  busy: boolean;
  compactCompletion: Props['completion'];
};

export function StudentWorkoutStages(props: Props) {
  const { items, finished, counts, completion, details, undo, rest, expected, navigation } = props;
  const t = useTheme();
  const prep = organizeStages(items.filter(item => workoutStage(item) !== 'main')), main = items.filter(item => workoutStage(item) === 'main');
  const blocks = exerciseBlocks(prep), done = !!prep.length && prep.every(finished);
  const [collapsed, setCollapsed] = useState(done);
  const [wasDone,setWasDone]=useState(done);
  if(wasDone!==done){setWasDone(done);setCollapsed(done);}
  const [selection, setSelection] = useState<{ id: string; observed: typeof navigation; focus: NonNullable<typeof navigation> }>();
  const focus = selection && navigation === selection.observed ? selection.focus : navigation;
  const selected = selection ? (navigation !== selection.observed && prep.some(item => exerciseKey(item) === navigation?.itemId) ? navigation?.itemId : selection.id) : undefined;
  const activeId = props.pendingId ?? expected(prep), activeBlock = blocks.find(block => block.items.some(item => exerciseKey(item) === selected));
  const select = (id: string) => { setCollapsed(false); setSelection(previous => ({ id, observed: navigation, focus: { itemId: id, token: (previous?.focus.token ?? 0) + 1 } })); };
  return <View style={{ gap: 20, minWidth: 0 }}>
    {!!prep.length && <View testID="student-preparation" style={{ minWidth: 0, padding: 12, gap: 12, borderWidth: 1, borderColor: t.accent, borderRadius: 14, backgroundColor: t.background, boxShadow: `0 0 14px ${t.accentSoft}, inset 0 2px 12px ${t.accentSoft}` }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <View style={{ width: 34, height: 38, borderRadius: 9, backgroundColor: t.accentSoft, alignItems: 'center', justifyContent: 'center' }}><Flame color={t.accent} size={23} /></View>
        <Pressable accessibilityRole="button" accessibilityLabel={collapsed ? 'Expandir preparação' : 'Recolher preparação'} aria-expanded={!collapsed} onPress={() => setCollapsed(value => !value)} style={{ flex: 1, minHeight: 44, justifyContent: 'center' }}><Label bold size={14}>{done ? 'Preparação concluída' : 'Preparação / Aquecimento'}</Label>{!done&&<Label size={11} muted>Mobilidade e ativação antes do treino principal.</Label>}</Pressable>
        <ContextualInfo context={String(collapsed)} label="Sobre a preparação" text="Registre cada exercício individualmente. Os intervalos seguem a prescrição. Você pode consultar os detalhes e retornar à lista sem perder o progresso." />
        <ChevronDown color={t.accent} size={16} style={{ transform: [{ rotate: collapsed ? '0deg' : '180deg' }] }} />
      </View>
    {!!prep.length&&<View testID="preparation-start-control">{!done && <Button disabled={props.busy} onPress={async () => { if (await props.startPreparation()) { const target = activeId ?? prep.find(item => !finished(item))?.id; if (target) select(target); } }}>{props.sessionRunning ? 'Continuar treino' : 'Iniciar treino'}</Button>}</View>}
      <ExerciseExpansion open={!collapsed}>
        <View style={{ gap: 10 }}>
          {blocks.map((block, blockIndex) => {
            const config = block.items[0].combination;
            const completed = block.items.map(item => counts(item).reduce((sum, value) => sum + value, 0));
            const series = Math.min(...block.items.filter(item => !finished(item)).map(item => counts(item).reduce((sum, value) => sum + value, 0)));
            const current = Number.isFinite(series) ? series : Math.max(...completed);
            const max = Math.max(...block.items.map(totalSets));
            const progress = block.items.filter((item, index) => completed[index] > current || finished(item)).length;
            return <View key={block.id} style={{ gap: 6, borderRadius: 10, padding: 6, backgroundColor: t.backgroundElement }}>
              {(blockIndex === 0 || workoutStage(block.items[0]) !== workoutStage(blocks[blockIndex - 1].items[0])) && <View testID={'student-stage-' + workoutStage(block.items[0])} accessibilityRole="header" style={{ borderBottomWidth: 1, borderBottomColor: t.accent, paddingVertical: 6 }}><Label bold size={14}>{stageNames[workoutStage(block.items[0])]}</Label></View>}
              <Label size={12} bold>{config ? methodNames[config.method] : block.groupId ? 'Combinação livre' : 'Exercício individual'} · {max} {max === 1 ? 'série' : 'séries'}</Label>
              {config && <Label size={11} muted>{config.internalRestSeconds ? `Intervalo: ${config.internalRestSeconds} s` : 'Sem intervalo entre exercícios'}{config.restSeconds ? ` · Entre séries: ${config.restSeconds} s` : ''}</Label>}
              {max > 1 && <Label size={11} muted>Série {Math.min(current + 1, max)} de {max} · {progress} de {block.items.length} exercícios concluídos nesta série</Label>}
              <View accessibilityLabel="Progresso dos exercícios da preparação" style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 5 }}>
                {block.items.map((item, index) => <View key={exerciseKey(item)} style={{ flex: 1, flexDirection: 'row', alignItems: 'center' }}><View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: 1, borderColor: exerciseKey(item) === activeId ? t.accent : t.controlBorder, backgroundColor: completed[index] > current || finished(item) ? t.accentSoft : exerciseKey(item) === activeId ? t.accentSoft : t.background, alignItems: 'center', justifyContent: 'center' }}>{completed[index] > current || finished(item) ? <Check size={14} color={t.accent} /> : <Label size={11}>{index + 1}</Label>}</View>{index < block.items.length - 1 && <View style={{ flex: 1, height: 1, backgroundColor: t.controlBorder }} />}</View>)}
              </View>
              {block.items.map((item, index) => {
                const id = exerciseKey(item), active = id === activeId, row = initialSeries(item)[0];
                return <View key={id} testID={'preparation-row-' + id} style={{ borderWidth: 1, borderColor: active ? t.accent : t.border, borderRadius: 8, backgroundColor: active ? t.accentSoft : t.background, paddingHorizontal: 4, minHeight: 50, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Label size={12} muted>{index + 1}</Label>
                  {item.exercise && <ExerciseMediaPreview exercise={item.exercise} compact />}
                  <Pressable accessibilityRole="button" accessibilityLabel={'Detalhes da preparação: ' + item.exercise?.name} onPress={() => select(id)} style={{ flex: 1, minWidth: 0, minHeight: 44, justifyContent: 'center' }}><Label size={12} bold>{item.exercise?.name}</Label><Label size={10} muted>{row.repetitions ? `${row.repetitions} rep` : ''}{row.durationSeconds ? ` · ${row.durationSeconds} s` : ''}{id === props.pendingId ? ' · Aguardando intervalo' : finished(item) ? ' · Concluído' : ''}</Label></Pressable>
                  {props.compactCompletion(item)}
                </View>;
              })}
              {block.items.filter(item => exerciseKey(item) === props.pendingId).map(item => <View key={exerciseKey(item)}>{rest(item)}</View>)}
            </View>;
          })}
          {activeBlock && <View style={{ gap: 8 }}><Button variant="secondary" onPress={() => setSelection(undefined)}>Voltar à lista da preparação</Button>{activeBlock.groupId ? <ExerciseCombinationCarousel surfaceColor={t.background} items={activeBlock.items} navigation={focus} expectedId={selected} control={completion} render={(item, context, active) => <>{details(item, context, !collapsed && active)}{undo(item)}</>} /> : <View style={{ gap: 8 }}>{details(activeBlock.items[0], selected, !collapsed)}{completion(activeBlock.items[0])}{undo(activeBlock.items[0])}</View>}</View>}
        </View>
      </ExerciseExpansion>
    </View>}
    {!!main.length && <View style={{ gap: 12 }}>{<View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Dumbbell size={20} color={t.accent} /><Label bold size={17}>Treino principal</Label><View style={{ flex: 1, height: 1, backgroundColor: t.border }} /></View>}<StudentExerciseList {...props} items={main} /></View>}
  </View>;
}
