import { useRef, useState } from 'react';
import { View } from 'react-native';
import { Button, Choices, Dialog, Field, Label, Notice } from '@/components/personal/ui';
import { api, message } from '@/features/personal/api';
import { activityModalities, localTrainingDate } from '../../../shared/training-session';
import { SessionFinalization } from './session-finalization';
import { ActivityDateField } from './activity-date-field';
export function RegisterActivity({ close, saved, initialDate }: { close: () => void; saved: () => void; initialDate?: string }) {
  const [modality,setModality] = useState('Corrida'), [name,setName] = useState(''), [date,setDate] = useState(() => initialDate ?? localTrainingDate(Date.now())), [time,setTime] = useState('08:00'), [duration,setDuration] = useState('30'), [comment,setComment] = useState(''), [busy,setBusy] = useState(false), [error,setError] = useState(''), [sessionId,setSessionId] = useState('');
  const lock = useRef(false), [requestId] = useState(() => `activity:${Date.now()}:${Math.random().toString(36).slice(2)}`);
  return <Dialog title="Registrar atividade" onClose={() => { if (!busy) close(); }} closeOnBackdrop><View style={{ gap: 10 }}>{sessionId ? <><Label>Atividade registrada. Você pode adicionar fotografias privadas.</Label><SessionFinalization alreadyCompleted sessionId={sessionId} name={name} finalized={async () => { saved(); }} /></> : <>
    <Choices label="Modalidade" value={modality} onChange={setModality} options={activityModalities.map(value => ({ value,label: value }))} /><Field label="Nome da atividade" value={name} onChangeText={setName} maxLength={160} /><ActivityDateField value={date} onChange={setDate} /><Field label="Horário (HH:MM)" value={time} onChangeText={setTime} /><Field label="Duração em minutos" keyboardType="numeric" value={duration} onChangeText={setDuration} /><Field label="Observações (opcional)" value={comment} onChangeText={setComment} maxLength={2000} />
    <Notice error>{error}</Notice><Button disabled={busy} onPress={async () => { if (lock.current) return; lock.current = true; setBusy(true); setError(''); try { if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time) || !Number.isFinite(Number(duration))) throw new Error('Confira a data, o horário e a duração.'); const result = await api<{ id: string }>('/me/training-sessions','POST',{ requestId,name,modality,startedAt: new Date(`${date}T${time}:00-03:00`).toISOString(),durationSeconds: Number(duration)*60,comment }); setSessionId(result.id); saved(); } catch(e) { setError(message(e)); } finally { lock.current = false; setBusy(false); } }}>Salvar atividade</Button>
  </>}<Button variant="secondary" onPress={close}>Voltar aos treinos</Button></View></Dialog>;
}
