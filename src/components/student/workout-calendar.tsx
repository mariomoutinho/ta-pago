import { Pressable, Text, View, useWindowDimensions } from 'react-native';
import ChevronLeft from 'lucide-react-native/icons/chevron-left';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import CalendarDays from 'lucide-react-native/icons/calendar-days';
import { useTheme } from '@/hooks/use-theme';
import { Fonts } from '@/constants/theme';
import { Label } from '@/components/personal/ui';
import { calendarCells, shiftCalendarMonth, type StudentCalendar } from '../../../shared/student-calendar';
import { PrivatePhoto } from './private-photo';

export function WorkoutCalendar({ month, today, data, selected, onMonthChange, onDayPress, embedded = false, compact = false, heading, error = false }: {
  month: string; today: string; data: StudentCalendar | null; selected: string | null;
  onMonthChange: (month: string) => void; onDayPress: (date: string, count: number) => void;
  embedded?: boolean; compact?: boolean; heading?: string; error?: boolean;
}) {
  const t = useTheme(), { width } = useWindowDimensions();
  const title = new Intl.DateTimeFormat('pt-BR',{ month: 'long',year: 'numeric',timeZone: 'UTC' }).format(new Date(month+'-01T12:00:00Z')).replace(' de ',' ').replace(/^./,v => v.toUpperCase());
  const trained = new Map(data?.days.map(day => [day.date,day])), cells = calendarCells(month);
  const card = { borderRadius: 14,borderWidth: 1,borderColor: t.border,backgroundColor: t.background };
  return (
    <View testID="student-calendar" style={{ ...card,marginTop: embedded ? 0 : 14,padding: embedded ? 0 : 12, ...(embedded ? { borderWidth: 0, backgroundColor: 'transparent' } : {}) }}>
      <View style={{ flexDirection: 'row',alignItems: 'center',gap: 4 }}>{heading && <View style={{ width: 36, height: 36, marginRight: 8, alignItems: 'center', justifyContent: 'center', borderRadius: 10, backgroundColor: t.accentSoft }}><CalendarDays size={21} color={t.accent}/></View>}<View style={{ flex: 1 }}>{heading && <Label size={14} bold>{heading}</Label>}<Text accessibilityRole={heading ? undefined : 'header'} accessibilityLiveRegion="polite" style={{ color: heading ? t.textSecondary : t.text,fontFamily: Fonts.sans,fontSize: heading ? 12 : 15,fontWeight: '700' }}>{title}</Text></View>
        {([-1,1] as const).map(direction => <Pressable key={direction} accessibilityRole="button" accessibilityLabel={direction === -1 ? 'Mês anterior' : 'Próximo mês'} disabled={direction === -1 && month === '1000-01' || direction === 1 && month === '9999-12'} onPress={() => { onMonthChange(shiftCalendarMonth(month,direction)); }} style={{ width: 44,height: 44,alignItems: 'center',justifyContent: 'center' }}>{direction === -1 ? <ChevronLeft size={19} color={t.text} /> : <ChevronRight size={19} color={t.text} />}</Pressable>)}
      </View>
      {!data ? <View style={{ minHeight: compact ? 190 : 240, justifyContent: 'center' }}><Label muted>{error ? 'Frequência indisponível.' : 'Carregando histórico…'}</Label></View> : <>
        <View style={{ flexDirection: 'row',marginVertical: 8 }}>{['D','S','T','Q','Q','S','S'].map((day,i) => <Text key={i} style={{ flex: 1,textAlign: 'center',color: t.textSecondary,fontSize: 10 }}>{day}</Text>)}</View>
        <View style={{ gap: 4 }}>{Array.from({ length: cells.length/7 },(_,row) => <View key={row} style={{ flexDirection: 'row',gap: 4 }}>{cells.slice(row*7,row*7+7).map((date,i) => {
          const day = date ? trained.get(date) : null, future = !!date && date > today, count = future ? 0 : day?.count ?? 0, isToday = !!date && date === today, chosen = !!date && date === selected, photos = day?.photos ?? [];
          const dateLabel = date ? date.slice(8)+'/'+date.slice(5,7)+'/'+date.slice(0,4) : '';
          return <Pressable key={date ?? i} accessibilityRole={date ? 'button' : undefined} accessible={!!date} disabled={!date} accessibilityState={{ selected: chosen }} accessibilityLabel={date ? `${dateLabel}${isToday ? ', Hoje' : ''}, ${count ? `${count} ${count === 1 ? 'treino concluído' : 'treinos concluídos'}${day?.totalPhotos !== undefined ? ', '+day.totalPhotos+' fotografias' : ''}` : future ? 'Futuro' : 'Sem registro'}` : undefined} onPress={() => { if (!date) return; onDayPress(date, count); }} style={{ flex: 1,minWidth: 0,height: compact ? 28 : 44,borderRadius: 7,borderWidth: chosen ? 2 : 1,borderColor: chosen ? t.text : isToday ? t.accent : 'transparent',backgroundColor: !date ? 'transparent' : count && !future ? t.primaryAction : t.backgroundSelected,opacity: future ? 0.4 : 1,alignItems: 'center',justifyContent: compact ? 'center' : undefined,overflow: 'hidden',paddingTop: compact ? 0 : 2 }}>
            {!!date && <Text style={{ color: count && !future ? t.onPrimary : t.text,fontFamily: Fonts.sans,fontSize: compact ? 11 : 12,lineHeight: 16,fontWeight: count ? '700' : '500' }}>{Number(date.slice(-2))}{chosen ? ' ·' : ''}</Text>}
            {!!photos.length && !future && <View style={{ flexDirection: 'row',justifyContent: 'center',maxWidth: '100%',height: 20 }}>{photos.slice(0,3).map((photo,j) => <PrivatePhoto key={photo.id} uri={photo.thumbnail} label={`Fotografia ${j+1} do dia ${dateLabel}`} style={{ width: 16,height: 16,borderRadius: 8,borderWidth: 1,borderColor: '#FFFFFF',marginLeft: j ? -9 : 0 }} />)}{width >= 390 && (day?.totalPhotos ?? 0) > 3 && <Text style={{ color: '#FFFFFF',fontSize: 8,alignSelf: 'center' }}>+{day!.totalPhotos!-3}</Text>}</View>}
          </Pressable>;
        })}</View>)}</View>
        <View style={{ flexDirection: 'row',flexWrap: 'wrap',gap: 12,marginTop: 12 }}><Legend label="Treinou" color={t.accent} /><Legend label="Sem registro" color={t.backgroundSelected} /><Legend label="Hoje" color="transparent" outline /></View>
      </>}
    </View>
  );
}
function Legend({ label,color,outline = false }: { label: string; color: string; outline?: boolean }) { const t = useTheme(); return <View style={{ flexDirection: 'row',alignItems: 'center',gap: 5 }}><View style={{ width: 8,height: 8,borderRadius: outline ? 2 : 4,backgroundColor: color,borderWidth: outline ? 1 : 0,borderColor: t.accent }} /><Text style={{ fontFamily: Fonts.sans,fontSize: 9,color: t.textSecondary }}>{label}</Text></View>; }
