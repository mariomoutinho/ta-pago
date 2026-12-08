import { useState } from 'react';
import { View } from 'react-native';
import { Button, Field, Notice } from '@/components/personal/ui';
import { FormattedField } from '@/components/personal/formatted-field';
import { api, message } from '@/features/personal/api';
import type { TrainingSession } from '../../../shared/training-session';
import { ActivityDateField } from './activity-date-field';
import { ActivityCategoryField } from './activity-category-field';

export function EditActivity({ session, saved, cancel }: { session: TrainingSession & { editableComment?: string }; saved: () => Promise<void>; cancel: () => void }) {
  const [name, setName] = useState(session.name), [comment, setComment] = useState(session.editableComment ?? session.comment);
  const [date, setDate] = useState(session.localDate), [modality, setModality] = useState(session.modality);
  const [time, setTime] = useState(() => session.startedAt ? new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(session.startedAt)) : '08:00');
  const [duration, setDuration] = useState(String((session.durationSeconds ?? 1800) / 60));
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  return <View style={{ gap: 10 }}>
    <Field label="Nome da atividade" value={name} onChangeText={setName} maxLength={160} editable={!busy} />
    <ActivityDateField value={date} onChange={setDate} disabled={busy} />
    {!session.workoutId && <><ActivityCategoryField value={modality} onChange={setModality} disabled={busy} /><FormattedField format="time" label="Horário (HH:MM)" value={time} onChangeText={setTime} editable={!busy} /><Field label="Duração em minutos" keyboardType="numeric" value={duration} onChangeText={setDuration} editable={!busy} /></>}
    <Field label="Observações (opcional)" value={comment} onChangeText={setComment} maxLength={2000} multiline editable={!busy} />
    <Notice error>{error}</Notice>
    <Button disabled={busy} onPress={async () => {
      setBusy(true); setError('');
      try {
        if (!session.workoutId && (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time) || !Number.isFinite(Number(duration)))) throw new Error('Confira o horário e a duração.');
        await api(`/me/training-sessions/${session.id}`, 'PUT', { name, comment, ...(session.workoutId ? { localDate: date } : { modality, startedAt: new Date(`${date}T${time}:00-03:00`).toISOString(), durationSeconds: Math.round(Number(duration) * 60) }) });
        await saved();
      } catch (e) { setError(message(e)); } finally { setBusy(false); }
    }}>{busy ? 'Salvando…' : 'Salvar alterações'}</Button>
    <Button disabled={busy} variant="secondary" onPress={cancel}>Cancelar edição</Button>
  </View>;
}
