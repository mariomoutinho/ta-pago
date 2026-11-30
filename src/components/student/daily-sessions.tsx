import { useState } from 'react';
import { Pressable, View } from 'react-native';
import ChevronDown from 'lucide-react-native/icons/chevron-down';
import CalendarDays from 'lucide-react-native/icons/calendar-days';
import { Button, Dialog, Label, Notice } from '@/components/personal/ui';
import { api, formatDate, message } from '@/features/personal/api';
import { useResource } from '@/features/personal/use-resource';
import { useTheme } from '@/hooks/use-theme';
import type { TrainingSession } from '../../../shared/training-session';
import type { SessionSnapshot, WorkoutSession } from '../../../shared/workout-sessions';
import { formatLoad } from '../../../shared/load-evolution';
import { PrivatePhoto } from './private-photo';
import { selectSessionPhoto } from '@/features/personal/session-photo';
import { CompletionDialog } from '../workouts/completion-dialog';
type Historical = TrainingSession & { legacy?: boolean; sessionSnapshot?: SessionSnapshot | null };
export const sessionTime = (value: string | null) => value ? new Intl.DateTimeFormat('pt-BR',{ hour: '2-digit',minute: '2-digit',timeZone: 'America/Sao_Paulo' }).format(new Date(value)) : 'Horário de início não registrado';
export function DailySessions({ date, changed, register }: { date: string; changed: () => void; register: () => void }) {
  const t = useTheme(), resource = useResource<Historical[]>(`/me/workout-calendar/day?date=${date}`), [open,setOpen] = useState(true), [selected,setSelected] = useState<Historical | null>(null);
  const weekday = new Intl.DateTimeFormat('pt-BR',{ weekday: 'long',timeZone: 'UTC' }).format(new Date(date+'T12:00:00Z'));
  return <View style={{ marginTop: 12,borderRadius: 14,borderWidth: 1,borderColor: t.accent,backgroundColor: t.background,overflow: 'hidden' }}>
    <Pressable accessibilityRole="button" accessibilityLabel={`Treinos de ${formatDate(date)}`} aria-expanded={open} onPress={() => setOpen(v => !v)} style={{ padding: 12,flexDirection: 'row',gap: 10,alignItems: 'center',minHeight: 54 }}><CalendarDays size={22} color={t.accent} /><View style={{ flex: 1 }}><Label size={13} bold>{weekday}, {formatDate(date)}</Label><Label size={11} muted>{resource.data?.length ?? '…'} atividades realizadas</Label></View><ChevronDown color={t.textSecondary} size={18} style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }} /></Pressable>
    {open && <View style={{ padding: 8,paddingTop: 0,gap: 6 }}><Notice error>{resource.error}</Notice>{resource.loading && <Label muted>Carregando atividades…</Label>}{resource.error && <Button onPress={() => void resource.reload()}>Tentar novamente</Button>}{resource.data?.map(session => <Pressable key={session.id} accessibilityRole="button" accessibilityLabel={`Consultar sessão ${session.name}`} onPress={() => setSelected(session)} style={{ flexDirection: 'row',gap: 12,alignItems: 'center',padding: 10,borderRadius: 10,borderWidth: 1,borderColor: t.border,backgroundColor: t.backgroundElement,minHeight: 68 }}>
      {!!session.photos?.length && <PrivatePhoto uri={session.photos[0].thumbnail} label={`Foto de ${session.name}`} style={{ width: 44,height: 44,borderRadius: 22 }} />}
      <View style={{ flex: 1,gap: 2,borderLeftWidth: 2,borderColor: t.accent,paddingLeft: 10 }}><Label size={13} bold>{session.modality} · ✓</Label><Label size={11} muted>{session.name}</Label><Label size={11} muted>{sessionTime(session.startedAt)}{session.durationSeconds !== null ? ` · ${Math.floor(session.durationSeconds/60)} min` : ' · Duração não registrada'}</Label></View><Label>›</Label>
    </Pressable>)}<Button variant="secondary" onPress={register}>Registrar mais atividades</Button></View>}
    {selected && <SessionHistory key={selected.id} value={selected} close={() => setSelected(null)} changed={() => { void resource.reload(); changed(); }} />}
  </View>;
}
function SessionHistory({ value, close, changed }: { value: Historical; close: () => void; changed: () => void }) {
  const resource = useResource<Historical>(value.legacy ? null : `/me/training-sessions/${value.id}`), session = value.legacy ? value : resource.data;
  const [error,setError] = useState(''), [busy,setBusy] = useState(false);
  const [pending,setPending] = useState<Awaited<ReturnType<typeof selectSessionPhoto>>>(null);
  const [shareCompletion,setShareCompletion] = useState<string | null>(null);
  async function addPhoto() {
    setBusy(true); setError('');
    try { const photo = pending ?? await selectSessionPhoto(); if (!photo) return; setPending(photo); await api(`/me/training-sessions/${value.id}/photos`,'POST',photo); setPending(null); await resource.reload(); changed(); }
    catch(e) { setError(message(e)); } finally { setBusy(false); }
  }
  if (shareCompletion && session?.workoutId) return <CompletionDialog workout={{ id: session.workoutId,name: session.name,subtitle: '',instructions: '',exercises: session.prescription.exercises }} completionId={shareCompletion} close={() => setShareCompletion(null)} reload={async () => { await resource.reload(); changed(); }} recording={false} error="" retry={() => {}} totalSets={session.sessionSnapshot?.exercises.reduce((sum,item)=>sum+item.sets.length,0) ?? 0} returnLabel="Voltar ao histórico" />;
  return <Dialog title="Histórico da sessão" onClose={close}><View style={{ gap: 12 }}><Notice error>{resource.error || error}</Notice>{!session ? <Label muted>Carregando sessão…</Label> : <>
    <Label size={18} bold>{session.name}</Label><Label>{session.modality} · {formatDate(session.localDate)}</Label><Label size={12} muted>Início: {sessionTime(session.startedAt)}</Label><Label size={12} muted>Conclusão: {sessionTime(session.endedAt)}</Label><Label size={12} muted>{session.durationSeconds !== null ? `Duração: ${Math.floor(session.durationSeconds/60)} min` : 'Duração não registrada nesta sessão antiga.'}</Label>
    {session.sessionSnapshot?.exercises.map(item => <View key={item.prescriptionId} style={{ gap: 3 }}><Label bold>{item.name}</Label>{item.sets.map((set,i) => <Label key={i} size={12}>Série {i+1}: {set.repetitions !== null ? `${set.repetitions} repetições` : `repetições realizadas não registradas (prescrição: ${set.prescribedRepetitions})`}{set.load !== null ? ` · ${formatLoad(set.load)}` : ''}</Label>)}</View>)}
    <Label size={12}>{session.comment || 'O aluno não deixou um comentário.'}</Label>
    {!session.sessionSnapshot?.exercises.length && <Label size={12} muted>Detalhes das séries não registrados nesta sessão.</Label>}
    {!value.legacy && <Button disabled={busy} variant="secondary" onPress={() => void addPhoto()}>{pending ? 'Tentar enviar fotografia' : 'Adicionar fotografia'}</Button>}
    {!value.legacy && session.workoutId && <Button disabled={busy} variant="secondary" onPress={async () => { setBusy(true);setError('');try { const records=await api<WorkoutSession[]>(`/me/workouts/${session.workoutId}/sessions`);const record=records.find(s=>s.trainingSession?.id===session.id);if(!record)throw new Error('Sessão ainda não disponível. Tente novamente.');setShareCompletion(record.id); }catch(e){setError(message(e));}finally{setBusy(false);} }}>Compartilhar com grupo (opcional)</Button>}
    {session.photos?.map((photo,i) => <View key={photo.id} style={{ gap: 6 }}><PrivatePhoto uri={photo.url} label={`Fotografia privada ${i+1}`} style={{ width: '100%',height: 240,borderRadius: 12 }} /><Button disabled={busy} variant="secondary" onPress={async () => { setBusy(true); setError(''); try { await api(`/me/session-photos/${photo.id}`,'DELETE'); await resource.reload(); changed(); } catch(e) { setError(message(e)); } finally { setBusy(false); } }}>Excluir fotografia {i+1}</Button></View>)}
  </>}<Button variant="secondary" onPress={close}>Fechar histórico</Button></View></Dialog>;
}
