import { useState } from 'react';
import { Platform, Pressable, Text, View, type ViewStyle } from 'react-native';
import ChartNoAxesCombined from 'lucide-react-native/icons/chart-no-axes-combined';
import ClipboardCheck from 'lucide-react-native/icons/clipboard-check';
import ChevronDown from 'lucide-react-native/icons/chevron-down';
import Dumbbell from 'lucide-react-native/icons/dumbbell';
import TrendingUp from 'lucide-react-native/icons/trending-up';
import { Fonts } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useResource } from '@/features/personal/use-resource';
import { formatDate } from '@/features/personal/api';
import { Button, Dialog, Label, Notice } from '@/components/personal/ui';
import { RoutineBanner } from './routine-banner';
import { ExecutionHistory } from './execution-history';
import { LoadChart } from './load-chart';
import { brazilToday } from '../../../shared/notifications';
import { formatLoad, signedLoad, periodPoints, loadSummary, loadComparison, type LoadHistory, type LoadExercise, type LoadPeriod } from '../../../shared/load-evolution';
import type { WorkoutData } from '../../../shared/workouts';

export type LoadTab = 'graficos' | 'planilha';
export function LoadEvolution({ workout, tab, changeTab }: { workout: WorkoutData; tab: LoadTab; changeTab: (tab: LoadTab) => void }) {
  const t = useTheme(), resource = useResource<LoadHistory>(`/me/workouts/${workout.id}/load-history`);
  const [exerciseId, setExerciseId] = useState<string | null>(null), [period, setPeriod] = useState<LoadPeriod>('30'), [picker, setPicker] = useState(false), [expanded, setExpanded] = useState<string | null>(null);
  const exercises = resource.data?.exercises ?? [], chartExercises = exercises.filter(item => item.mode !== 'none'), exercise = chartExercises.find(item => item.id === exerciseId) ?? chartExercises[0];
  const points = exercise ? periodPoints(exercise.points, period, brazilToday()) : [], summary = loadSummary(points);
  const lastDate = exercises.flatMap(item => item.points.map(point => point.date)).sort().at(-1);
  const gradient = `linear-gradient(110deg, ${t.primaryAction}, ${t.primaryHover})`;
  const activeFill: ViewStyle & { backgroundImage?: string } = Platform.OS === 'web' ? { backgroundImage: gradient } : { experimental_backgroundImage: gradient };
  const tabStyle = (active: boolean): ViewStyle => ({ flex: 1, minHeight: 44, borderRadius: 9, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: active ? t.primaryAction : 'transparent' });
  return <View style={{ gap: 12 }}>
    <RoutineBanner title={workout.name} compact detail={tab === 'graficos' ? 'Acompanhe a evolução das cargas registradas' : 'Exercícios e alterações de carga'} brand={false} photo={tab === 'planilha'} />
    <View style={{ padding: 10, gap: 8, borderWidth: 1, borderColor: t.border, borderRadius: 16, backgroundColor: t.background }}>
      <View accessibilityRole="tablist" accessibilityLabel="Visualização de cargas" style={{ flexDirection: 'row', borderWidth: 1, borderColor: t.border, borderRadius: 10 }}>
        {([['graficos', 'Gráficos', ChartNoAxesCombined], ['planilha', 'Planilha', ClipboardCheck]] as const).map(([value, label, Icon]) => <Pressable key={value} accessibilityRole="tab" accessibilityLabel={label} aria-selected={tab === value} accessibilityState={{ selected: tab === value }} onPress={() => changeTab(value)} style={({ pressed }) => [tabStyle(tab === value), tab === value && activeFill, { opacity: pressed ? 0.7 : 1 }]}>
          <Icon size={18} color={tab === value ? '#FFFFFF' : t.textSecondary} strokeWidth={1.7} /><Text style={{ fontFamily: Fonts.sans, fontSize: 13, fontWeight: '600', color: tab === value ? '#FFFFFF' : t.text }}>{label}</Text>
        </Pressable>)}
      </View>
      {resource.loading ? <Notice>Carregando histórico de cargas…</Notice> : resource.error ? <><Notice error>{resource.error}</Notice><Button onPress={() => void resource.reload()}>Tentar carregar cargas</Button></> : !exercises.length ? <Notice>Este treino ainda não possui exercícios.</Notice> : tab === 'graficos' && !chartExercises.length ? <Notice>Este treino não possui exercícios com carga aplicável.</Notice> : tab === 'graficos' ? <>
        <View style={{ gap: 5 }}><Label size={12} muted>Exercício</Label><Pressable accessibilityRole="button" accessibilityLabel="Selecionar exercício" onPress={() => setPicker(true)} style={{ flexDirection: 'row', alignItems: 'center', minHeight: 44, gap: 8, borderWidth: 1, borderColor: t.border, borderRadius: 8, backgroundColor: t.backgroundElement, paddingHorizontal: 10, paddingVertical: 8 }}>
          <View style={{ flex: 1 }}><Label size={13}>{exercise?.name}</Label></View><ChevronDown size={16} color={t.textSecondary} />
        </Pressable></View>
        <View accessibilityRole="radiogroup" accessibilityLabel="Período" style={{ flexDirection: 'row', borderWidth: 1, borderRadius: 8, borderColor: t.border }}>
          {([['30', '30 dias'], ['90', '90 dias'], ['all', 'Tudo']] as const).map(([value, label]) => <Pressable key={value} accessibilityRole="radio" accessibilityLabel={label} aria-checked={period === value} accessibilityState={{ checked: period === value }} onPress={() => setPeriod(value)} style={[tabStyle(period === value), period === value && activeFill]}><Text style={{ fontFamily: Fonts.sans, color: period === value ? '#FFFFFF' : t.textSecondary, fontSize: 12, fontWeight: '600' }}>{label}</Text></Pressable>)}
        </View>
        <Label size={13} bold>{exercise?.name}</Label>
        <LoadChart key={`${exercise?.id}:${period}`} points={points} name={exercise?.name ?? ''} />
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {([{ title: 'Carga inicial', value: formatLoad(summary.initial), icon: Dumbbell }, { title: 'Carga atual', value: formatLoad(summary.current), icon: Dumbbell }, { title: 'Evolução', value: signedLoad(summary.percent, '%'), icon: TrendingUp }]).map(({ title, value, icon: Icon }) => <View key={title} style={{ flex: 1, minWidth: 0, paddingHorizontal: 4, paddingVertical: 8, borderWidth: 1, borderColor: t.border, borderRadius: 9, alignItems: 'center', gap: 4 }}><Icon size={16} color={t.accent} strokeWidth={1.7} /><Label size={10} muted>{title}</Label><Label size={15} bold>{value}</Label></View>)}
        </View>
        {summary.percent === null && <Label size={11} muted>{summary.initial === 0 ? 'Variação percentual indisponível: carga inicial igual a zero.' : 'São necessários dois registros válidos para calcular a evolução.'}</Label>}
      </> : <>
        <ExecutionHistory>{lastDate ? `Último registro em ${formatDate(lastDate)}` : 'Nenhuma carga registrada'}</ExecutionHistory>
        <View accessibilityRole="header" style={{ flexDirection: 'row', paddingHorizontal: 6 }}><TableCell flex={2.2} muted>Exercício</TableCell><TableCell muted>Antes</TableCell><TableCell muted>Atual</TableCell><TableCell flex={1} muted>Variação</TableCell></View>
        <View style={{ gap: 7 }}>{exercises.map(item => <LoadRow key={item.id} item={item} expanded={expanded === item.id} toggle={() => setExpanded(value => value === item.id ? null : item.id)} />)}</View>
      </>}
    </View>
    {picker && <Dialog title="Selecionar exercício" onClose={() => setPicker(false)}><View style={{ gap: 8 }}>{chartExercises.map(item => <Pressable key={item.id} accessibilityRole="radio" accessibilityLabel={item.name} accessibilityState={{ checked: exercise?.id === item.id }} onPress={() => { setExerciseId(item.id); setPicker(false); }} style={{ minHeight: 48, padding: 12, borderWidth: 1, borderColor: exercise?.id === item.id ? t.accent : t.border, borderRadius: 10 }}><Label>{item.name}</Label></Pressable>)}</View></Dialog>}
  </View>;
}
function TableCell({ children, flex = 0.85, muted = false, bold = false }: { children: string; flex?: number; muted?: boolean; bold?: boolean }) {
  const t = useTheme();
  return <Text style={{ flex, minWidth: 0, fontFamily: Fonts.sans, fontSize: bold ? 12 : 11, lineHeight: 17, color: muted ? t.textSecondary : t.text, fontWeight: bold ? '700' : '400', paddingRight: 3 }}>{children}</Text>;
}
function LoadRow({ item, expanded, toggle }: { item: LoadExercise; expanded: boolean; toggle: () => void }) {
  const t = useTheme(), result = loadComparison(item.points);
  return <View style={{ gap: 6 }}>
    <Pressable accessibilityRole="button" accessibilityLabel={`Histórico de ${item.name}`} aria-expanded={expanded} accessibilityState={{ expanded }} onPress={toggle} style={({ pressed }) => ({ minHeight: 44, paddingHorizontal: 7, paddingVertical: 9, borderWidth: 1, borderColor: expanded ? t.accent : t.border, borderRadius: 9, backgroundColor: t.backgroundElement, flexDirection: 'row', gap: 3, alignItems: 'center', opacity: pressed ? 0.7 : 1 })}>
      <TableCell flex={2.2} bold>{item.name}</TableCell><TableCell muted>{formatLoad(result.previous)}</TableCell><TableCell bold>{formatLoad(result.current)}</TableCell>
      <View style={{ flex: 1, minWidth: 0, borderRadius: 5, paddingHorizontal: 3, paddingVertical: 3, backgroundColor: result.delta === null ? 'transparent' : t.accentSoft }}><Text style={{ fontFamily: Fonts.sans, color: result.delta ? t.accent : t.textSecondary, fontSize: 11, fontWeight: '700' }}>{signedLoad(result.delta)}</Text></View>
    </Pressable>
    {expanded && <View style={{ padding: 10, gap: 8, borderLeftWidth: 2, borderColor: t.accent }}>
      {!item.points.length ? <Label size={12} muted>Sem registro de carga.</Label> : item.points.map((point, index) => <View key={point.completionId} style={{ flexDirection: 'row', gap: 8 }}><TableCell flex={1.5}>{formatDate(point.date)}</TableCell><TableCell bold>{formatLoad(point.load)}</TableCell><TableCell>{signedLoad(index ? point.load - item.points[index - 1].load : null)}</TableCell></View>)}
    </View>}
  </View>;
}
