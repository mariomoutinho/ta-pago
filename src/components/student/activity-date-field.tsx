import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import CalendarDays from 'lucide-react-native/icons/calendar-days';
import ChevronLeft from 'lucide-react-native/icons/chevron-left';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import { Label } from '@/components/personal/ui';
import { useTheme } from '@/hooks/use-theme';
import { localTrainingDate } from '../../../shared/training-session';

const displayDate = (value: string) => value.split('-').reverse().join('/');
const monthDate = (month: string) => new Date(`${month}-01T12:00:00Z`);

export function ActivityDateField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const t = useTheme();
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(() => value.slice(0, 7));
  const [today, setToday] = useState(() => localTrainingDate(Date.now()));
  const first = monthDate(month);
  const count = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  const cells = Array.from({ length: Math.ceil((first.getUTCDay() + count) / 7) * 7 }, (_, i) => i - first.getUTCDay() + 1);
  const monthTitle = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(first);
  function moveMonth(offset: number) {
    const next = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + offset, 1, 12));
    setMonth(next.toISOString().slice(0, 7));
  }
  return <View style={{ gap: 7, marginBottom: 14 }}>
    <Label size={12} muted>Data (DD/MM/AAAA)</Label>
    <Pressable accessibilityRole="button" accessibilityLabel={`Escolher data: ${displayDate(value)}`} aria-expanded={open} onPress={() => { if (!open) { setMonth(value.slice(0, 7)); setToday(localTrainingDate(Date.now())); } setOpen(!open); }} style={{ minHeight: 44, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, borderColor: open ? t.accent : t.border, backgroundColor: t.background, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
      <Label>{displayDate(value)}</Label><CalendarDays size={18} color={t.accent} />
    </Pressable>
    {open && <View testID="activity-date-calendar" style={{ padding: 8, gap: 8, borderWidth: 1, borderColor: t.border, borderRadius: 12, backgroundColor: t.background }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Mês anterior da atividade" onPress={() => moveMonth(-1)} style={{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}><ChevronLeft size={18} color={t.text} /></Pressable>
        <View accessibilityLiveRegion="polite"><Label size={13} bold>{monthTitle}</Label></View>
        <Pressable accessibilityRole="button" accessibilityLabel="Próximo mês da atividade" onPress={() => moveMonth(1)} style={{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}><ChevronRight size={18} color={t.text} /></Pressable>
      </View>
      <View style={{ flexDirection: 'row' }}>{['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map(day => <View key={day} style={{ width: '14.285714%', alignItems: 'center' }}><Label size={10} muted>{day}</Label></View>)}</View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>{cells.map((day, i) => {
        if (day < 1 || day > count) return <View key={i} style={{ width: '14.285714%', height: 44 }} />;
        const date = `${month}-${String(day).padStart(2, '0')}`, selected = date === value, current = date === today;
        return <Pressable key={i} accessibilityRole="button" accessibilityLabel={`${displayDate(date)}${current ? ', hoje' : ''}`} accessibilityState={{ selected }} aria-pressed={selected} onPress={() => { onChange(date); setOpen(false); }} style={{ width: '14.285714%', minHeight: 44, borderRadius: 8, borderWidth: 1, borderColor: current ? t.accent : 'transparent', backgroundColor: selected ? t.primaryAction : 'transparent', justifyContent: 'center', alignItems: 'center' }}><Text style={{ fontSize: 13, fontWeight: selected || current ? '700' : '400', color: selected ? '#fff' : t.text }}>{day}</Text></Pressable>;
      })}</View>
      <Pressable accessibilityRole="button" accessibilityLabel="Selecionar hoje" onPress={() => { const current = localTrainingDate(Date.now()); onChange(current); setMonth(current.slice(0, 7)); setOpen(false); }} style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center' }}><Label size={13} bold>Hoje</Label></Pressable>
    </View>}
  </View>;
}
