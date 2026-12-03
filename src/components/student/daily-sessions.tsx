import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import CalendarDays from 'lucide-react-native/icons/calendar-days';
import { Button, Dialog, Label, Notice } from '@/components/personal/ui';
import { DeletePublication } from '@/components/social/delete-publication';
import { api, formatDate, message } from '@/features/personal/api';
import { useResource } from '@/features/personal/use-resource';
import { useTheme } from '@/hooks/use-theme';
import type { TrainingSession } from '../../../shared/training-session';
import type { SessionSnapshot, WorkoutSession } from '../../../shared/workout-sessions';
import { formatLoad } from '../../../shared/load-evolution';
import { PrivatePhoto } from './private-photo';
import { selectSessionPhoto } from '@/features/personal/session-photo';
import { CompletionDialog } from '../workouts/completion-dialog';
import { EditActivity } from './edit-activity';
import { router, type Href } from 'expo-router';
type Historical = TrainingSession & { legacy?: boolean; sessionSnapshot?: SessionSnapshot | null; editableComment?: string; publications?: { id: string; caption: string }[] };
export const sessionTime = (value: string | null) => value ? new Intl.DateTimeFormat('pt-BR',{ hour: '2-digit',minute: '2-digit',timeZone: 'America/Sao_Paulo' }).format(new Date(value)) : 'Horário de início não registrado';
export function DailySessions({ date, changed, register, close }: { date: string; changed: () => void; register: () => void; close: () => void }) {
  const t = useTheme(), resource = useResource<Historical[]>(`/me/workout-calendar/day?date=${date}`), [selected,setSelected] = useState<Historical | null>(null);
  const weekday = new Intl.DateTimeFormat('pt-BR',{ weekday: 'long',timeZone: 'UTC' }).format(new Date(date+'T12:00:00Z'));
  if (selected) return <SessionHistory key={selected.id} value={selected} close={() => setSelected(null)} dismiss={close} changed={() => { void resource.reload(); changed(); }} />;
  return <Dialog title="Atividades do dia" onClose={close} closeOnBackdrop><View style={{ gap: 12 }}>
    <View style={{ flexDirection: 'row',gap: 10,alignItems: 'center' }}><CalendarDays size={22} color={t.accent} /><View><Label size={13} bold>{weekday}, {formatDate(date)}</Label><Label size={11} muted>{resource.data?.length ?? '…'} atividades realizadas</Label></View></View>
    <View style={{ gap: 6 }}><Notice error>{resource.error}</Notice>{resource.loading && <Label muted>Carregando atividades…</Label>}{resource.error && <Button onPress={() => void resource.reload()}>Tentar novamente</Button>}{resource.data?.map(session => <Pressable key={session.id} accessibilityRole="button" accessibilityLabel={`Consultar sessão ${session.name}`} onPress={() => setSelected(session)} style={{ flexDirection: 'row',gap: 12,alignItems: 'center',padding: 10,borderRadius: 10,borderWidth: 1,borderColor: t.border,backgroundColor: t.backgroundElement,minHeight: 68 }}>
      {!!session.photos?.length && <PrivatePhoto uri={session.photos[0].thumbnail} label={`Foto de ${session.name}`} style={{ width: 44,height: 44,borderRadius: 22 }} />}
      <View style={{ flex: 1,gap: 2,borderLeftWidth: 2,borderColor: t.accent,paddingLeft: 10 }}><Label size={13} bold>{session.modality} · ✓</Label><Label size={11} muted>{session.name}</Label><Label size={11} muted>{sessionTime(session.startedAt)}{session.durationSeconds !== null ? ` · ${Math.floor(session.durationSeconds/60)} min` : ' · Duração não registrada'}</Label></View><Label>›</Label>
    </Pressable>)}<Button variant="secondary" onPress={register}>Registrar mais atividades</Button></View>
  </View></Dialog>;
}
function SessionHistory({ value, close, dismiss, changed }: { value: Historical; close: () => void; dismiss: () => void; changed: () => void }) {
  const [session, setSession] = useState(value), [editing, setEditing] = useState(false);
  const [error,setError] = useState(''), [busy,setBusy] = useState(false);
  const [pending,setPending] = useState<Awaited<ReturnType<typeof selectSessionPhoto>>>(null);
  const [shareCompletion,setShareCompletion] = useState<string | null>(null);
  const [deletingPublication,setDeletingPublication] = useState<string | null>(null);
  const [removingActivity,setRemovingActivity] = useState(false);
  useEffect(() => { let current = true; if (!value.legacy) void api<Historical>(`/me/training-sessions/${value.id}`).then(result => { if (current) setSession(result); }).catch(e => { if (current) setError(message(e)); }); return () => { current = false; }; }, [value.id, value.legacy]);
  async function refresh(id = session.id) { setSession(await api<Historical>(`/me/training-sessions/${id}`)); changed(); }
  if (deletingPublication) return <DeletePublication postId={deletingPublication} hasActivity close={() => setDeletingPublication(null)} deleted={calendarRemoved => {
    setSession(current => ({ ...current, publications: current.publications?.filter(post => post.id !== deletingPublication) }));
    setDeletingPublication(null); changed(); if (calendarRemoved) dismiss();
  }} />;
  async function materialize() {
    if (!session.legacy) return session;
    const result = await api<Historical>(`/me/training-sessions/from-completion/${session.id}`, 'POST', {});
    const detail = await api<Historical>(`/me/training-sessions/${result.id}`); setSession(detail); changed(); return detail;
  }
  async function addPhoto() {
    setBusy(true); setError('');
    try { const photo = pending ?? await selectSessionPhoto(); if (!photo) return; setPending(photo); const record = await materialize(); await api(`/me/training-sessions/${record.id}/photos`,'POST',photo); setPending(null); await refresh(record.id); }
    catch(e) { setError(message(e)); } finally { setBusy(false); }
  }
  async function removeActivity(deleteFromFeed: boolean) {
    setBusy(true); setError('');
    try {
      const record = await materialize();
      await api(`/me/training-sessions/${record.id}`, 'DELETE', { confirm: true, deleteFromFeed });
      changed(); dismiss();
    } catch (failure) { setError(message(failure)); } finally { setBusy(false); }
  }
  if (removingActivity) return <Dialog title="Excluir atividade do calendário?" onClose={() => { if (!busy) setRemovingActivity(false); }}><View style={{ gap: 12 }}>
    <Notice error>{error}</Notice>
    <Label>Deseja excluir também as publicações desta atividade no feed?</Label>
    <Label size={12} muted>A atividade será removida do calendário e das estatísticas. A exclusão do feed afeta somente as publicações vinculadas a esta atividade.</Label>
    <Button disabled={busy} variant="secondary" onPress={() => void removeActivity(false)}>Excluir só do calendário</Button>
    <Button disabled={busy} variant="danger" onPress={() => void removeActivity(true)}>Excluir do calendário e do feed</Button>
    <Button disabled={busy} variant="secondary" onPress={() => setRemovingActivity(false)}>Cancelar</Button>
  </View></Dialog>;
  if (shareCompletion && session?.workoutId) return <CompletionDialog workout={{ id: session.workoutId,name: session.name,subtitle: '',instructions: '',exercises: session.prescription.exercises }} completionId={shareCompletion} close={() => setShareCompletion(null)} reload={async () => { await refresh(); }} recording={false} error="" retry={() => {}} totalSets={session.sessionSnapshot?.exercises.reduce((sum,item)=>sum+item.sets.length,0) ?? 0} returnLabel="Voltar ao histórico" />;
  return <Dialog title={editing ? 'Editar atividade' : 'Histórico da sessão'} onClose={() => { if (!busy) dismiss(); }} closeOnBackdrop><View style={{ gap: 12 }}><Notice error>{error}</Notice>{editing ? <EditActivity key={session.id} session={session} cancel={() => setEditing(false)} saved={async () => { await refresh(); setEditing(false); }} /> : <>
    <Label size={18} bold>{session.name}</Label><Label>{session.modality} · {formatDate(session.localDate)}</Label><Label size={12} muted>Início: {sessionTime(session.startedAt)}</Label><Label size={12} muted>Conclusão: {sessionTime(session.endedAt)}</Label><Label size={12} muted>{session.durationSeconds !== null ? `Duração: ${Math.floor(session.durationSeconds/60)} min` : 'Duração não registrada nesta sessão antiga.'}</Label>
    {session.sessionSnapshot?.exercises.map(item => <View key={item.prescriptionId} style={{ gap: 3 }}><Label bold>{item.name}</Label>{item.sets.map((set,i) => <Label key={i} size={12}>Série {i+1}: {set.repetitions !== null ? `${set.repetitions} repetições` : `repetições realizadas não registradas (prescrição: ${set.prescribedRepetitions})`}{set.load !== null ? ` · ${formatLoad(set.load)}` : ''}</Label>)}</View>)}
    <Button disabled={busy} variant="danger" onPress={() => setRemovingActivity(true)}>Excluir atividade do calendário</Button>
    <Label size={12}>{session.comment || 'O aluno não deixou um comentário.'}</Label>
    {!!session.publications?.length && <View style={{ gap: 8 }}><Label bold>Publicações desta atividade</Label>{session.publications.map((post, index) => <View key={post.id} style={{ gap: 6 }}><Label size={12}>{post.caption || 'Publicação sem legenda'}</Label><Button disabled={busy} variant="danger" onPress={() => setDeletingPublication(post.id)}>{session.publications!.length > 1 ? `Excluir publicação ${index + 1}` : 'Excluir publicação'}</Button></View>)}</View>}
    {!session.sessionSnapshot?.exercises.length && <Label size={12} muted>Detalhes das séries não registrados nesta sessão.</Label>}
    <Button disabled={busy} variant="secondary" onPress={async () => { setBusy(true);setError('');try { await materialize(); setEditing(true); } catch(e) { setError(message(e)); } finally { setBusy(false); } }}>Editar atividade</Button>
    <Button disabled={busy} variant="secondary" onPress={() => void addPhoto()}>{pending ? 'Tentar enviar fotografia' : 'Adicionar fotografia'}</Button>
    <Button disabled={busy} variant="secondary" onPress={async () => { setBusy(true);setError('');try { const record=await materialize();dismiss();router.push(`/social/nova?sessao=${record.id}` as Href); } catch(e) { setError(message(e)); } finally { setBusy(false); } }}>Compartilhar no feed</Button>
    {!session.legacy && session.workoutId && <Button disabled={busy} variant="secondary" onPress={async () => { setBusy(true);setError('');try { const records=await api<WorkoutSession[]>(`/me/workouts/${session.workoutId}/sessions`);const record=records.find(s=>s.trainingSession?.id===session.id);if(!record)throw new Error('Sessão ainda não disponível. Tente novamente.');setShareCompletion(record.id); }catch(e){setError(message(e));}finally{setBusy(false);} }}>Compartilhar com grupo (opcional)</Button>}
    {session.photos?.map((photo,i) => <View key={photo.id} style={{ gap: 6 }}><PrivatePhoto uri={photo.url} label={`Fotografia privada ${i+1}`} style={{ width: '100%',height: 240,borderRadius: 12 }} /><Button disabled={busy} variant="secondary" onPress={async () => { setBusy(true); setError(''); try { await api(`/me/session-photos/${photo.id}`,'DELETE'); await refresh(); } catch(e) { setError(message(e)); } finally { setBusy(false); } }}>Excluir fotografia {i+1}</Button></View>)}
  </>}<Button variant="secondary" onPress={close}>Fechar histórico</Button></View></Dialog>;
}
