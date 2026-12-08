import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import CalendarDays from 'lucide-react-native/icons/calendar-days';
import Dumbbell from 'lucide-react-native/icons/dumbbell';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import Check from 'lucide-react-native/icons/check';
import Clock from 'lucide-react-native/icons/clock';
import SquarePlus from 'lucide-react-native/icons/square-plus';
import Footprints from 'lucide-react-native/icons/footprints';
import Bike from 'lucide-react-native/icons/bike';
import Waves from 'lucide-react-native/icons/waves';
import PersonStanding from 'lucide-react-native/icons/person-standing';
import Activity from 'lucide-react-native/icons/activity';
import Music from 'lucide-react-native/icons/music';
import Trophy from 'lucide-react-native/icons/trophy';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { Fonts } from '@/constants/theme';
import { useAppColorScheme } from '@/hooks/theme-preference';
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
import { RoutineAction } from './routine-action';
import { router, type Href } from 'expo-router';
type Historical = TrainingSession & { legacy?: boolean; sessionSnapshot?: SessionSnapshot | null; editableComment?: string; publications?: { id: string; caption: string }[] };
export const sessionTime = (value: string | null) => value ? new Intl.DateTimeFormat('pt-BR',{ hour: '2-digit',minute: '2-digit',timeZone: 'America/Sao_Paulo' }).format(new Date(value)) : 'Horário de início não registrado';
const modalityIcons = { Musculação: Dumbbell, Corrida: Footprints, Caminhada: Footprints, Ciclismo: Bike, Natação: Waves, Alongamento: PersonStanding, Mobilidade: PersonStanding, Yoga: PersonStanding, Pilates: PersonStanding, Dança: Music, Esportes: Trophy };
function DailyActivityCard({ session, open }: { session: Historical; open: () => void }) {
  const t = useTheme(), [photoFailed, setPhotoFailed] = useState(false);
  const Icon = modalityIcons[session.modality as keyof typeof modalityIcons] ?? Activity;
  const completed = session.status === 'COMPLETED' || !!session.legacy;
  const photo = session.photos?.[0];
  return <Pressable testID="daily-activity-card" accessibilityRole="button" accessibilityLabel={`Consultar sessão ${session.name}`} accessibilityHint="Abre os detalhes, a edição e as fotografias da atividade." onPress={open} style={({ pressed }) => ({ flexDirection: 'row', gap: 8, alignItems: 'center', padding: 8, borderRadius: 12, borderWidth: 1, borderColor: t.border, backgroundColor: pressed ? t.backgroundSelected : t.backgroundElement, minHeight: 76, opacity: pressed ? 0.8 : 1 })}>
    <View style={{ width: 46, height: 46, borderRadius: 23, borderWidth: 1, borderColor: t.border, backgroundColor: t.accentSoft, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
      {photo && !photoFailed ? <PrivatePhoto uri={photo.thumbnail} label={`Foto de ${session.name}`} onError={() => setPhotoFailed(true)} style={{ width: 46, height: 46 }} /> : <Icon accessibilityLabel={`Atividade: ${session.modality || 'Sem categoria'}`} size={23} strokeWidth={1.8} color={t.accent} />}
    </View>
    <View style={{ flex: 1, minWidth: 0, gap: 4, borderLeftWidth: 2, borderLeftColor: t.accent, paddingLeft: 10, paddingVertical: 2 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><Text numberOfLines={2} style={{ flexShrink: 1, fontFamily: Fonts.sans, color: t.text, fontSize: 13, lineHeight: 18, fontWeight: '700' }}>{session.modality || 'Sem categoria'}</Text>{completed && <Check accessibilityLabel="Atividade concluída" size={15} strokeWidth={2} color={t.text} />}</View>
      {!!session.name.trim() && <Text numberOfLines={2} style={{ fontFamily: Fonts.sans, color: t.textSecondary, fontSize: 11, lineHeight: 15 }}>{session.name}</Text>}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><Clock size={12} strokeWidth={1.8} color={t.textSecondary} /><Text style={{ flex: 1, fontFamily: Fonts.sans, color: t.textSecondary, fontSize: 11, lineHeight: 15 }}>{sessionTime(session.startedAt)}{session.durationSeconds !== null ? ` · ${Math.floor(session.durationSeconds/60)} min` : ' · Duração não registrada'}</Text></View>
    </View>
    <View style={{ width: 28, height: 28, borderRadius: 8, borderWidth: 1, borderColor: t.border, backgroundColor: t.backgroundSelected, alignItems: 'center', justifyContent: 'center' }}><ChevronRight size={16} strokeWidth={1.8} color={t.textSecondary} /></View>
  </Pressable>;
}
function DailyActivitiesGlow() {
  const t = useTheme(), dark = useAppColorScheme() === 'dark';
  return <Svg width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 420 500" accessible={false}><Defs><RadialGradient id="daily-activities-glow" cx="0%" cy="0%" r="100%"><Stop offset="0" stopColor={t.brand} stopOpacity={dark ? 0.15 : 0.07} /><Stop offset="0.5" stopColor={t.brand} stopOpacity="0" /><Stop offset="1" stopColor={t.brand} stopOpacity={dark ? 0.06 : 0.03} /></RadialGradient></Defs><Rect width="420" height="500" fill="url(#daily-activities-glow)" /></Svg>;
}
export function DailySessions({ date, changed, register, close }: { date: string; changed: () => void; register: () => void; close: () => void }) {
  const t = useTheme(), resource = useResource<Historical[]>(`/me/workout-calendar/day?date=${date}`), [selected,setSelected] = useState<Historical | null>(null);
  const weekday = new Intl.DateTimeFormat('pt-BR',{ weekday: 'long',timeZone: 'UTC' }).format(new Date(date+'T12:00:00Z'));
  if (selected) return <SessionHistory key={selected.id} value={selected} close={() => setSelected(null)} dismiss={close} changed={() => { void resource.reload(); changed(); }} />;
  const count = resource.data?.length;
  return <Dialog title="Atividades do dia" presentation="activities" onClose={close} closeOnBackdrop
    decoration={<DailyActivitiesGlow />}
    headerIcon={<View style={{ width: 32, height: 32, borderRadius: 9, backgroundColor: t.accentSoft, alignItems: 'center', justifyContent: 'center' }}><Dumbbell size={20} strokeWidth={1.8} color={t.accent} /></View>}
    headerControls={<View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}><CalendarDays size={21} strokeWidth={1.8} color={t.accent} /><View style={{ flex: 1 }}><Label size={12} bold>{weekday}, {formatDate(date)}</Label><Label size={11} muted>{count === undefined ? 'Carregando atividades…' : `${count} ${count === 1 ? 'atividade realizada' : 'atividades realizadas'}`}</Label></View></View>}
    footer={<RoutineAction primary centered icon={SquarePlus} onPress={register}>Registrar mais atividades</RoutineAction>}>
    <View testID="daily-activities-list" style={{ gap: 8 }}><Notice error>{resource.error}</Notice>{resource.loading && <Label muted>Carregando atividades…</Label>}{resource.error && <Button onPress={() => void resource.reload()}>Tentar novamente</Button>}
      {!resource.loading && !resource.error && count === 0 && <Label muted>Nenhuma atividade registrada neste dia.</Label>}
      {resource.data?.map(session => <DailyActivityCard key={session.id} session={session} open={() => setSelected(session)} />)}
    </View>
  </Dialog>;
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
    <Label size={18} bold>{session.name}</Label><Label>{session.modality || 'Sem categoria'} · {formatDate(session.localDate)}</Label><Label size={12} muted>Início: {sessionTime(session.startedAt)}</Label><Label size={12} muted>Conclusão: {sessionTime(session.endedAt)}</Label><Label size={12} muted>{session.durationSeconds !== null ? `Duração: ${Math.floor(session.durationSeconds/60)} min` : 'Duração não registrada nesta sessão antiga.'}</Label>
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
