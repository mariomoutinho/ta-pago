import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import ArrowRight from 'lucide-react-native/icons/arrow-right';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import Dumbbell from 'lucide-react-native/icons/dumbbell';
import CalendarDays from 'lucide-react-native/icons/calendar-days';
import { useTheme } from '@/hooks/use-theme';
import { Fonts } from '@/constants/theme';
import { Button, Label, Notice } from '@/components/personal/ui';
import { api, message } from '@/features/personal/api';
import { brazilToday } from '../../../shared/notifications';
import { type StudentCalendar } from '../../../shared/student-calendar';
import type { TrainingSession } from '../../../shared/training-session';
import { DailySessions } from './daily-sessions';
import { WorkoutCalendar } from './workout-calendar';
import { RegisterActivity } from './register-activity';
type Recommendation = { active: TrainingSession | null; recommendations: { planId: string; planTitle: string; workout: { id: string; name: string } | null; advancedToday: boolean }[] };
function useHomeData(month: string, today: string) {
  const [data,setData] = useState<StudentCalendar | null>(null), [recommendation,setRecommendation] = useState<Recommendation | null>(null), [error,setError] = useState(''), version = useRef(0);
  const loadedDay = useRef(today);
  const reload = useCallback(async () => {
    const current = ++version.current; setError('');
    const results = await Promise.allSettled([api<StudentCalendar>('/me/workout-calendar?month='+month),api<Recommendation>('/me/workout-recommendation')]);
    if (current !== version.current) return;
    if (results[0].status === 'fulfilled') setData(results[0].value); else setError(message(results[0].reason));
    if (results[1].status === 'fulfilled') setRecommendation(results[1].value); else setError(message(results[1].reason));
  },[month]);
  useFocusEffect(useCallback(() => { void reload(); return () => { version.current++; }; },[reload]));
  useEffect(() => { if (loadedDay.current !== today) { loadedDay.current = today;void reload(); } },[today,reload]);
  return { data: data?.month === month ? data : null,recommendation,error,reload };
}
export function StudentTrainingOverview({ refreshKey = '' }: { refreshKey?: string } = {}) {
  const t = useTheme();
  const [today,setToday] = useState(brazilToday), [month,setMonth] = useState(() => brazilToday().slice(0,7)), [selected,setSelected] = useState<string | null>(null), [register,setRegister] = useState<string | null>(null);
  const resource = useHomeData(month,today), recommendations = resource.recommendation?.recommendations ?? [], active = resource.recommendation?.active;
  const previousRefreshKey = useRef(refreshKey);
  const reloadOverview = resource.reload;
  useEffect(() => { if (previousRefreshKey.current !== refreshKey) { previousRefreshKey.current = refreshKey; void reloadOverview(); } }, [refreshKey, reloadOverview]);
  const pendingRecommendations = recommendations.filter(item => item.workout && !item.advancedToday);
  useEffect(() => { const timer = setInterval(() => setToday(brazilToday()),60000); return () => clearInterval(timer); },[]);
  const trained = new Map(resource.data?.days.map(day => [day.date,day]));
  const card = { borderRadius: 14,borderWidth: 1,borderColor: t.border,backgroundColor: t.background };
  return <View testID="student-training-overview" style={{ backgroundColor: t.canvas }}>
    <View style={{ gap: 8,marginTop: 12 }}>
      {active ? <Pressable accessibilityRole="button" accessibilityLabel={`Continuar ${active.name}`} onPress={() => router.push({ pathname: '/treinos',params: { rotina: active.planId!,treino: active.workoutId! } })} style={{ ...card,padding: 12,borderLeftWidth: 3,borderLeftColor: t.accent,flexDirection: 'row',alignItems: 'center',gap: 12 }}><Dumbbell color={t.accent} size={21} /><View style={{ flex: 1 }}><Label size={11} muted>Treino em andamento</Label><Label size={13} bold>Continuar {active.name}</Label></View><ChevronRight color={t.textSecondary} size={18} /></Pressable> : pendingRecommendations.length ? pendingRecommendations.map(item => item.workout && <Pressable key={item.planId} accessibilityRole="button" accessibilityLabel={`Treino do dia: ${item.workout.name}`} onPress={() => router.push({ pathname: '/treinos',params: { rotina: item.planId,treino: item.workout!.id } })} style={{ ...card,padding: 12,borderLeftWidth: 3,borderLeftColor: t.accent,flexDirection: 'row',alignItems: 'center',gap: 12 }}><CalendarDays color={t.accent} size={21} /><View style={{ flex: 1 }}><Label size={11} muted>Treino do dia{recommendations.length > 1 ? ` · ${item.planTitle}` : ''}</Label><Label size={13} bold>{item.workout.name}</Label></View><ChevronRight color={t.textSecondary} size={18} /></Pressable>) : <View style={{ ...card,padding: 12 }}><Label bold>{recommendations.some(item => item.workout) ? 'Treinos de hoje concluídos' : 'Nenhum treino programado'}</Label><Label size={12} muted>{recommendations.some(item => item.workout) ? 'Suas próximas pendências aparecerão aqui amanhã.' : 'Consulte suas rotinas ou fale com seu personal.'}</Label></View>}
    </View>
    <Pressable accessibilityRole="link" accessibilityLabel="Ver meus treinos" onPress={() => router.push('/treinos')} style={({ pressed }) => ({ marginTop: 12,minHeight: 48,borderRadius: 12,backgroundColor: t.primaryAction,paddingHorizontal: 16,flexDirection: 'row',alignItems: 'center',gap: 12,opacity: pressed ? 0.75 : 1 })}><Dumbbell size={22} color="#FFFFFF" /><Text style={{ color: '#FFFFFF',fontFamily: Fonts.sans,fontSize: 15,fontWeight: '700',flex: 1 }}>Meus treinos</Text><ArrowRight size={21} color="#FFFFFF" /></Pressable>
    <Notice error>{resource.error}</Notice>{resource.error && <Button variant="secondary" onPress={() => void resource.reload()}>Tentar carregar histórico</Button>}
    <WorkoutCalendar month={month} today={today} data={resource.data} selected={selected} onMonthChange={value => { setMonth(value); setSelected(null); }} onDayPress={(date,count) => { if (count) setSelected(date); else { setSelected(null); setRegister(date); } }} />
    {selected && !register && <DailySessions key={`${selected}:${trained.get(selected)?.count ?? 0}`} date={selected} changed={() => void resource.reload()} register={() => setRegister(selected)} close={() => setSelected(null)} />}
    <View style={{ ...card,marginTop: 12,minHeight: 55,paddingHorizontal: 14,paddingVertical: 8,flexDirection: 'row',alignItems: 'center',gap: 14 }}><Text testID="student-month-total" accessibilityLiveRegion="polite" style={{ fontFamily: Fonts.sans,color: t.text,fontSize: 26,fontWeight: '700' }}>{resource.data?.total ?? '—'}</Text><View style={{ flex: 1 }}><Label size={12} muted>treinos concluídos neste mês</Label><Label size={10} muted>{resource.data?.days.length ?? 0} dias treinados</Label></View></View>
    <View style={{ marginTop: 12 }}><Button variant="secondary" onPress={() => setRegister(brazilToday())}>Registrar atividade</Button></View>
    {register && <RegisterActivity initialDate={register} close={() => setRegister(null)} saved={() => void resource.reload()} />}
  </View>;
}
