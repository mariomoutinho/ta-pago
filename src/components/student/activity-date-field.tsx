import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import CalendarDays from 'lucide-react-native/icons/calendar-days';
import ChevronLeft from 'lucide-react-native/icons/chevron-left';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import { Label } from '@/components/personal/ui';
import { SelectField } from '@/components/personal/select-field';
import { useTheme } from '@/hooks/use-theme';
import { localTrainingDate } from '../../../shared/training-session';

const displayDate = (value: string) => value.split('-').reverse().join('/');
const monthDate = (month: string) => new Date(`${month}-01T12:00:00Z`);

export function ActivityDateField({ value, onChange, label = 'Data (DD/MM/AAAA)', disabled = false, birthDate = false }: { value: string; onChange: (value: string) => void; label?: string; disabled?: boolean; birthDate?: boolean }) {
  const t = useTheme();
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(() => (value || localTrainingDate(Date.now())).slice(0, 7));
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
    <Label size={12} muted>{label}</Label>
    <Pressable accessibilityRole="button" accessibilityLabel={birthDate ? `Escolher data de nascimento: ${value ? displayDate(value) : 'não informada'}` : `Escolher data: ${displayDate(value)}`} accessibilityState={{ disabled, expanded: open }} disabled={disabled} aria-expanded={open} onPress={() => { if (!open) { setMonth((value || localTrainingDate(Date.now())).slice(0, 7)); setToday(localTrainingDate(Date.now())); } setOpen(!open); }} style={{ minHeight: 44, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, borderColor: open ? t.accent : t.border, backgroundColor: t.background, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
      <Label>{value ? displayDate(value) : 'DD/MM/AAAA'}</Label><CalendarDays size={18} color={t.accent} />
    </Pressable>
    {open && <View testID="activity-date-calendar" style={{ padding: 8, gap: 8, borderWidth: 1, borderColor: t.border, borderRadius: 12, backgroundColor: t.background }}>
      {birthDate && <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={{ flex: 1 }}><SelectField label="Mês de nascimento" value={month.slice(5, 7)} options={Array.from({ length: 12 }, (_, index) => ({ value: String(index + 1).padStart(2, '0'), label: new Intl.DateTimeFormat('pt-BR', { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2000, index, 1))) }))} onChange={selected => setMonth(`${month.slice(0, 4)}-${selected}`)} disabled={disabled} /></View>
        <View style={{ flex: 1 }}><SelectField label="Ano de nascimento" value={month.slice(0, 4)} options={Array.from({ length: Number(today.slice(0, 4)) - 1899 }, (_, index) => { const year = String(Number(today.slice(0, 4)) - index); return { value: year, label: year }; })} onChange={selected => setMonth(`${selected}-${month.slice(5, 7)}`)} disabled={disabled} /></View>
      </View>}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Mês anterior da atividade" onPress={() => moveMonth(-1)} style={{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}><ChevronLeft size={18} color={t.text} /></Pressable>
        <View accessibilityLiveRegion="polite"><Label size={13} bold>{monthTitle}</Label></View>
        <Pressable accessibilityRole="button" accessibilityLabel="Próximo mês da atividade" onPress={() => moveMonth(1)} style={{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}><ChevronRight size={18} color={t.text} /></Pressable>
      </View>
      <View style={{ flexDirection: 'row' }}>{['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map(day => <View key={day} style={{ width: '14.285714%', alignItems: 'center' }}><Label size={10} muted>{day}</Label></View>)}</View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>{cells.map((day, i) => {
        if (day < 1 || day > count) return <View key={i} style={{ width: '14.285714%', height: 44 }} />;
        const date = `${month}-${String(day).padStart(2, '0')}`, selected = date === value, current = date === today, unavailable = disabled || birthDate && date > today;
        return <Pressable key={i} accessibilityRole="button" accessibilityLabel={`${displayDate(date)}${current ? ', hoje' : ''}`} accessibilityState={{ selected, disabled: unavailable }} disabled={unavailable} aria-pressed={selected} onPress={() => { onChange(date); setOpen(false); }} style={{ width: '14.285714%', minHeight: 44, borderRadius: 8, borderWidth: 1, borderColor: current ? t.accent : 'transparent', backgroundColor: selected ? t.primaryAction : 'transparent', justifyContent: 'center', alignItems: 'center', opacity: unavailable ? 0.4 : 1 }}><Text style={{ fontSize: 13, fontWeight: selected || current ? '700' : '400', color: selected ? t.onPrimary : t.text }}>{day}</Text></Pressable>;
      })}</View>
      {birthDate ? <Pressable accessibilityRole="button" accessibilityLabel="Limpar data de nascimento" disabled={disabled} onPress={() => { onChange(''); setOpen(false); }} style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center' }}><Label size={13} bold>Não informar</Label></Pressable> : <Pressable accessibilityRole="button" accessibilityLabel="Selecionar hoje" disabled={disabled} onPress={() => { const current = localTrainingDate(Date.now()); onChange(current); setMonth(current.slice(0, 7)); setOpen(false); }} style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center' }}><Label size={13} bold>Hoje</Label></Pressable>}
    </View>}
  </View>;
}
