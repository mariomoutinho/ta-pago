import { Pressable, Text, View } from 'react-native';
import BicepsFlexed from 'lucide-react-native/icons/biceps-flexed';
import Play from 'lucide-react-native/icons/play';
import ChartNoAxesCombined from 'lucide-react-native/icons/chart-no-axes-combined';
import ClipboardCheck from 'lucide-react-native/icons/clipboard-check';
import { Fonts } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatDate } from '@/features/personal/api';
import { Label, Notice } from '@/components/personal/ui';
import { RoutineAction } from './routine-action';
import { RoutineBanner } from './routine-banner';
import { ExecutionHistory } from './execution-history';
import { executionSummary } from '../../../shared/load-evolution';
import type { Plan } from '../../../shared/workouts';

export function StudentRoutineDetails({ plan, openWorkout, openHistory }: {
  plan: Plan; openWorkout: (id: string | number) => void; openHistory: (id: string | number, tab: 'graficos' | 'feedbacks') => void;
}) {
  const t = useTheme();
  return <View style={{ gap: 18 }}>
    <RoutineBanner title={plan.title} period={`${formatDate(plan.startsAt)} – ${plan.endsAt ? formatDate(plan.endsAt) : 'Sem término definido'}`} detail={[plan.objective, plan.difficulty].filter(Boolean).join(' · ')} />
    {!!plan.instructions && <View style={{ gap: 4 }}><Label size={13} bold>Orientações</Label><Label size={13} muted>{plan.instructions}</Label></View>}
    <View style={{ gap: 12 }}>
      <Text accessibilityRole="header" style={{ fontFamily: Fonts.sans, fontSize: 16, lineHeight: 24, color: t.text, fontWeight: '700', paddingHorizontal: 4 }}>{plan.workouts.length > 1 ? 'Treinos da rotina' : 'Treino da rotina'}</Text>
      {!plan.workouts.length && <Notice>Esta rotina ainda não possui treinos.</Notice>}
      {plan.workouts.map((workout, index) => {
        const id = workout.id ?? index, summary = executionSummary(workout);
        return <View key={id} testID="student-routine-workout" style={{ padding: 12, borderRadius: 16, borderWidth: 1, borderColor: t.border, backgroundColor: t.background, gap: 10 }}>
          <Pressable accessibilityRole="button" accessibilityLabel={workout.name + (workout.subtitle ? ` · ${workout.subtitle}` : '')} onPress={() => openWorkout(id)} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, opacity: pressed ? 0.72 : 1 })}>
            <View style={{ width: 48, height: 48, borderRadius: 13, backgroundColor: t.accentSoft, alignItems: 'center', justifyContent: 'center' }}><BicepsFlexed size={28} strokeWidth={1.6} color={t.accent} /></View>
            <View style={{ flex: 1, minWidth: 0, gap: 2 }}><Label size={16} bold>{workout.name}</Label>
              {!!workout.subtitle && <Label size={12} muted>{workout.subtitle}</Label>}
              <Label size={12} muted>{workout.exercises.length} exercícios prescritos{workout.exercises.some(item => /mobilidade/i.test(item.exercise?.category ?? '')) ? ` · ${workout.exercises.filter(item => /mobilidade/i.test(item.exercise?.category ?? '')).length} mobilidades` : ''}</Label>
            </View>
          </Pressable>
          <ExecutionHistory>{summary.count && summary.lastDate ? `Executado ${summary.count} ${summary.count === 1 ? 'vez' : 'vezes'}, última execução em ${formatDate(summary.lastDate)}` : 'Treino ainda não realizado'}</ExecutionHistory>
          <RoutineAction primary icon={Play} onPress={() => openWorkout(id)}>Ver exercícios</RoutineAction>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {([['graficos', 'Evolução', ChartNoAxesCombined], ['feedbacks', 'Feedbacks', ClipboardCheck]] as const).map(([tab, label, Icon]) => <Pressable key={tab} accessibilityRole="button" accessibilityLabel={`${label} de ${workout.name}`} onPress={() => openHistory(id, tab)} style={({ pressed }) => ({ flex: 1, minWidth: 0, minHeight: 44, borderWidth: 1, borderColor: t.border, borderRadius: 9, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: t.backgroundElement, opacity: pressed ? 0.7 : 1 })}><Icon size={18} color={t.accent} strokeWidth={1.7} /><Label size={13} bold>{label}</Label></Pressable>)}
          </View>
        </View>;
      })}
    </View>
  </View>;
}
