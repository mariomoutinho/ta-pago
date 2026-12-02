import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { api, formatDate, message } from '@/features/personal/api';
import type { Student } from '@/features/personal/types';
import { brazilToday } from '../../../shared/notifications';
import type { StudentCalendar } from '../../../shared/student-calendar';
import { WorkoutCalendar } from '../student/workout-calendar';
import { Button, Dialog, Label, Notice } from './ui';

export function AttendanceCalendar({ student, studentView }: { student: Student; studentView: boolean }) {
  const today = brazilToday();
  const [month, setMonth] = useState(() => today.slice(0, 7));
  const [data, setData] = useState<StudentCalendar | null>(null);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  useFocusEffect(useCallback(() => {
    let current = true;
    setData(null); setError('');
    const path = studentView ? '/me/workout-calendar' : `/students/${student.id}/workout-calendar`;
    void api<StudentCalendar>(`${path}?month=${month}`).then(value => {
      if (current) setData(value);
    }).catch(e => { if (current) setError(message(e)); });
    return () => { current = false; };
  }, [month, student.id, studentView, retry]));
  const visible = data?.month === month ? data : null;
  const count = visible?.days.find(day => day.date === selected)?.count ?? 0;
  return <View testID="personal-attendance-calendar" style={{ marginBottom: 12, gap: 8 }}>
    <Label size={13} bold>Frequência de treinos</Label>
    <Notice error>{error}</Notice>
    {!!error && <Button variant="secondary" onPress={() => setRetry(value => value + 1)}>Tentar carregar frequência</Button>}
    <WorkoutCalendar month={month} today={today} data={visible} selected={selected}
      onMonthChange={value => { setMonth(value); setSelected(null); }} onDayPress={date => setSelected(date)} />
    <Label size={12} bold>{visible ? `${visible.total} ${visible.total === 1 ? 'treino concluído' : 'treinos concluídos'} neste mês · ${visible.days.length} ${visible.days.length === 1 ? 'dia treinado' : 'dias treinados'}` : error ? 'Frequência indisponível.' : 'Carregando frequência…'}</Label>
    <Label size={11} muted>{student.weeklyFrequency}× por semana planejados</Label>
    {selected && <Dialog title="Frequência do dia" onClose={() => setSelected(null)} closeOnBackdrop>
      <View style={{ gap: 12 }}><Label bold>{formatDate(selected)}</Label>
        <Label>{count ? `${count} ${count === 1 ? 'treino concluído' : 'treinos concluídos'}` : selected > today ? 'Data futura.' : 'Nenhuma atividade concluída neste dia.'}</Label>
        <Button variant="secondary" onPress={() => setSelected(null)}>Fechar frequência</Button>
      </View>
    </Dialog>}
  </View>;
}
