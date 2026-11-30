import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import ArrowRight from 'lucide-react-native/icons/arrow-right';
import ChevronLeft from 'lucide-react-native/icons/chevron-left';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import Dumbbell from 'lucide-react-native/icons/dumbbell';
import CalendarDays from 'lucide-react-native/icons/calendar-days';
import { useTheme } from '@/hooks/use-theme';
import { Focus } from '@/constants/focus';
import { Fonts } from '@/constants/theme';
import { Button, Label, Notice } from '@/components/personal/ui';
import { api, message } from '@/features/personal/api';
import { useSession } from '@/features/personal/auth';
import { brazilToday } from '../../../shared/notifications';
import { calendarCells, shiftCalendarMonth, type StudentCalendar } from '../../../shared/student-calendar';
import type { TrainingSession } from '../../../shared/training-session';
import { DailySessions } from './daily-sessions';
import { PrivatePhoto } from './private-photo';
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
export function StudentHome() {
  const { width } = useWindowDimensions();
  const t = useTheme(), { user } = useSession();
  const [today,setToday] = useState(brazilToday), [month,setMonth] = useState(() => brazilToday().slice(0,7)), [selected,setSelected] = useState<string | null>(null), [register,setRegister] = useState<string | null>(null);
  const resource = useHomeData(month,today), recommendations = resource.recommendation?.recommendations ?? [], active = resource.recommendation?.active;
  const pendingRecommendations = recommendations.filter(item => item.workout && !item.advancedToday);
  useEffect(() => { const timer = setInterval(() => setToday(brazilToday()),60000); return () => clearInterval(timer); },[]);
  const title = new Intl.DateTimeFormat('pt-BR',{ month: 'long',year: 'numeric',timeZone: 'UTC' }).format(new Date(month+'-01T12:00:00Z')).replace(' de ',' ').replace(/^./,v => v.toUpperCase());
  const trained = new Map(resource.data?.days.map(day => [day.date,day])), cells = calendarCells(month);
  const card = { borderRadius: 14,borderWidth: 1,borderColor: t.border,backgroundColor: t.background };
  return <ScrollView style={{ backgroundColor: t.canvas }} contentContainerStyle={{ paddingHorizontal: Focus.padding,paddingTop: 8,paddingBottom: 32,flexGrow: 1 }}>
    <Text accessibilityRole="header" style={{ color: t.text,fontFamily: Fonts.sans,fontSize: 26,lineHeight: 34,fontWeight: '700' }}>Olá{user?.name ? `, ${user.name}` : ''}!</Text>
    <View style={{ gap: 8,marginTop: 12 }}>
      {active ? <Pressable accessibilityRole="button" accessibilityLabel={`Continuar ${active.name}`} onPress={() => router.push({ pathname: '/treinos',params: { rotina: active.planId!,treino: active.workoutId! } })} style={{ ...card,padding: 12,borderLeftWidth: 3,borderLeftColor: t.accent,flexDirection: 'row',alignItems: 'center',gap: 12 }}><Dumbbell color={t.accent} size={21} /><View style={{ flex: 1 }}><Label size={11} muted>Treino em andamento</Label><Label size={13} bold>Continuar {active.name}</Label></View><ChevronRight color={t.textSecondary} size={18} /></Pressable> : pendingRecommendations.length ? pendingRecommendations.map(item => item.workout && <Pressable key={item.planId} accessibilityRole="button" accessibilityLabel={`Treino do dia: ${item.workout.name}`} onPress={() => router.push({ pathname: '/treinos',params: { rotina: item.planId,treino: item.workout!.id } })} style={{ ...card,padding: 12,borderLeftWidth: 3,borderLeftColor: t.accent,flexDirection: 'row',alignItems: 'center',gap: 12 }}><CalendarDays color={t.accent} size={21} /><View style={{ flex: 1 }}><Label size={11} muted>Treino do dia{recommendations.length > 1 ? ` · ${item.planTitle}` : ''}</Label><Label size={13} bold>{item.workout.name}</Label></View><ChevronRight color={t.textSecondary} size={18} /></Pressable>) : <View style={{ ...card,padding: 12 }}><Label bold>{recommendations.some(item => item.workout) ? 'Treinos de hoje concluídos' : 'Nenhum treino programado'}</Label><Label size={12} muted>{recommendations.some(item => item.workout) ? 'Suas próximas pendências aparecerão aqui amanhã.' : 'Consulte suas rotinas ou fale com seu personal.'}</Label></View>}
    </View>
    <Pressable accessibilityRole="link" accessibilityLabel="Meus treinos" onPress={() => router.push('/treinos')} style={({ pressed }) => ({ marginTop: 12,minHeight: 48,borderRadius: 12,backgroundColor: t.accent,paddingHorizontal: 16,flexDirection: 'row',alignItems: 'center',gap: 12,opacity: pressed ? 0.75 : 1 })}><Dumbbell size={22} color="#FFFFFF" /><Text style={{ color: '#FFFFFF',fontFamily: Fonts.sans,fontSize: 15,fontWeight: '700',flex: 1 }}>Meus treinos</Text><ArrowRight size={21} color="#FFFFFF" /></Pressable>
    <Notice error>{resource.error}</Notice>{resource.error && <Button variant="secondary" onPress={() => void resource.reload()}>Tentar carregar histórico</Button>}
    <View testID="student-calendar" style={{ ...card,marginTop: 14,padding: 12 }}>
      <View style={{ flexDirection: 'row',alignItems: 'center',gap: 4 }}><Text accessibilityRole="header" accessibilityLiveRegion="polite" style={{ color: t.text,fontFamily: Fonts.sans,fontSize: 15,fontWeight: '700',flex: 1 }}>{title}</Text>
        {([-1,1] as const).map(direction => <Pressable key={direction} accessibilityRole="button" accessibilityLabel={direction === -1 ? 'Mês anterior' : 'Próximo mês'} disabled={direction === -1 && month === '1000-01' || direction === 1 && month === '9999-12'} onPress={() => { setMonth(v => shiftCalendarMonth(v,direction)); setSelected(null); }} style={{ width: 44,height: 44,alignItems: 'center',justifyContent: 'center' }}>{direction === -1 ? <ChevronLeft size={19} color={t.text} /> : <ChevronRight size={19} color={t.text} />}</Pressable>)}
      </View>
      {!resource.data ? <View style={{ minHeight: 240 }}><Label muted>Carregando histórico…</Label></View> : <>
        <View style={{ flexDirection: 'row',marginVertical: 8 }}>{['D','S','T','Q','Q','S','S'].map((day,i) => <Text key={i} style={{ flex: 1,textAlign: 'center',color: t.textSecondary,fontSize: 10 }}>{day}</Text>)}</View>
        <View style={{ gap: 4 }}>{Array.from({ length: cells.length/7 },(_,row) => <View key={row} style={{ flexDirection: 'row',gap: 4 }}>{cells.slice(row*7,row*7+7).map((date,i) => {
          const day = date ? trained.get(date) : null, future = !!date && date > today, count = future ? 0 : day?.count ?? 0, isToday = !!date && date === today, chosen = !!date && date === selected, photos = day?.photos ?? [];
          const dateLabel = date ? date.slice(8)+'/'+date.slice(5,7)+'/'+date.slice(0,4) : '';
          return <Pressable key={date ?? i} accessibilityRole={date ? 'button' : undefined} accessible={!!date} disabled={!date} accessibilityState={{ selected: chosen }} accessibilityLabel={date ? `${dateLabel}${isToday ? ', Hoje' : ''}, ${count ? `${count} ${count === 1 ? 'treino concluído' : 'treinos concluídos'}, ${day?.totalPhotos ?? 0} fotografias` : future ? 'Futuro' : 'Sem registro'}` : undefined} onPress={() => { if (!date) return; if (count) setSelected(date); else { setSelected(null); setRegister(date); } }} style={{ flex: 1,minWidth: 0,height: 44,borderRadius: 7,borderWidth: chosen ? 2 : 1,borderColor: chosen ? t.text : isToday ? t.accent : 'transparent',backgroundColor: !date ? 'transparent' : count && !future ? t.accent : t.backgroundSelected,opacity: future ? 0.4 : 1,alignItems: 'center',overflow: 'hidden',paddingTop: 2 }}>
            {!!date && <Text style={{ color: count && !future ? '#FFFFFF' : t.text,fontFamily: Fonts.sans,fontSize: 12,lineHeight: 16,fontWeight: count ? '700' : '500' }}>{Number(date.slice(-2))}{chosen ? ' ·' : ''}</Text>}
            {!!photos.length && !future && <View style={{ flexDirection: 'row',justifyContent: 'center',maxWidth: '100%',height: 20 }}>{photos.slice(0,3).map((photo,j) => <PrivatePhoto key={photo.id} uri={photo.thumbnail} label={`Fotografia ${j+1} do dia ${dateLabel}`} style={{ width: 16,height: 16,borderRadius: 8,borderWidth: 1,borderColor: '#FFFFFF',marginLeft: j ? -9 : 0 }} />)}{width >= 390 && (day?.totalPhotos ?? 0) > 3 && <Text style={{ color: '#FFFFFF',fontSize: 8,alignSelf: 'center' }}>+{day!.totalPhotos!-3}</Text>}</View>}
          </Pressable>;
        })}</View>)}</View>
        <View style={{ flexDirection: 'row',flexWrap: 'wrap',gap: 12,marginTop: 12 }}><Legend label="Treinou" color={t.accent} /><Legend label="Sem registro" color={t.backgroundSelected} /><Legend label="Hoje" color="transparent" outline /></View>
      </>}
    </View>
    {selected && !register && <DailySessions key={`${selected}:${trained.get(selected)?.count ?? 0}`} date={selected} changed={() => void resource.reload()} register={() => setRegister(selected)} close={() => setSelected(null)} />}
    <View style={{ ...card,marginTop: 12,minHeight: 55,paddingHorizontal: 14,paddingVertical: 8,flexDirection: 'row',alignItems: 'center',gap: 14 }}><Text testID="student-month-total" accessibilityLiveRegion="polite" style={{ fontFamily: Fonts.sans,color: t.text,fontSize: 26,fontWeight: '700' }}>{resource.data?.total ?? '—'}</Text><View style={{ flex: 1 }}><Label size={12} muted>treinos concluídos neste mês</Label><Label size={10} muted>{resource.data?.days.length ?? 0} dias treinados</Label></View></View>
    <View style={{ marginTop: 12 }}><Button variant="secondary" onPress={() => setRegister(brazilToday())}>Registrar atividade</Button></View>
    {register && <RegisterActivity initialDate={register} close={() => setRegister(null)} saved={() => void resource.reload()} />}
  </ScrollView>;
}
function Legend({ label,color,outline = false }: { label: string; color: string; outline?: boolean }) { const t = useTheme(); return <View style={{ flexDirection: 'row',alignItems: 'center',gap: 5 }}><View style={{ width: 8,height: 8,borderRadius: outline ? 2 : 4,backgroundColor: color,borderWidth: outline ? 1 : 0,borderColor: t.accent }} /><Text style={{ fontFamily: Fonts.sans,fontSize: 9,color: t.textSecondary }}>{label}</Text></View>; }
