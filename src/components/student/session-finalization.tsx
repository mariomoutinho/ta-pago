import { useRef, useState } from 'react';
import { Image, Pressable, View } from 'react-native';
import { router, type Href } from 'expo-router';
import CircleCheck from 'lucide-react-native/icons/circle-check';
import { Button, Choices, Field, Label, Notice } from '@/components/personal/ui';
import { api, message } from '@/features/personal/api';
import { selectSessionPhoto } from '@/features/personal/session-photo';
import { useTheme } from '@/hooks/use-theme';
import { CompletionDialog } from '../workouts/completion-dialog';
import type { WorkoutData } from '../../../shared/workouts';
import type { WorkoutSession } from '../../../shared/workout-sessions';
type Photo = NonNullable<Awaited<ReturnType<typeof selectSessionPhoto>>>;
export function SessionFinalization({ sessionId, name, finalized, persisted, alreadyCompleted = false, workout, reload, review }: { sessionId: string; name: string; finalized: () => Promise<void>; persisted?: () => void; alreadyCompleted?: boolean; workout?: WorkoutData; reload?: () => Promise<void>; review?: () => void }) {
  const t = useTheme(), [comment,setComment] = useState(''), [photos,setPhotos] = useState<Photo[]>([]), [busy,setBusy] = useState(false), [error,setError] = useState(''), [completed,setCompleted] = useState(alreadyCompleted);
  const lock = useRef(false), uploaded = useRef(new Set<string>());
  const [uploadedIds,setUploadedIds] = useState<string[]>([]);
  const [feedbackOpen,setFeedbackOpen] = useState(false);
  const [shareCompletion,setShareCompletion] = useState<string | null>(null);
  const [sharing, setSharing] = useState('private'), [caption, setCaption] = useState('');
  const publicationId = `session-completion:${sessionId}`;
  const sharedPhotos = useRef<string[]>([]), published = useRef(false);
  async function choosePhoto(camera = false) { if (busy) return; setBusy(true); setError(''); try { const photo = await selectSessionPhoto(camera); if (photo) setPhotos(values => [...values,photo]); } catch(e) { setError(message(e)); } finally { setBusy(false); } }
  async function save() {
    if (lock.current) return; lock.current = true; setBusy(true); setError('');
    try {
      if (!completed) { await api(`/me/training-sessions/${sessionId}/finalize`, 'POST', { comment }); setCompleted(true); persisted?.(); }
      for (const photo of photos) if (!uploaded.current.has(photo.requestId)) { const saved = await api<{id:string}>(`/me/training-sessions/${sessionId}/photos`, 'POST', photo); sharedPhotos.current.push(saved.id); uploaded.current.add(photo.requestId); setUploadedIds([...uploaded.current]); }
      if (sharing === 'feed' && !published.current) {
        await api('/social/profile', 'PUT', {});
        await api('/social/posts', 'POST', { requestId: publicationId, sessionId, modality: 'Musculação', caption, visibility: 'FRIENDS', shareToFeed: true, saveToCalendar: true, media: sharedPhotos.current.map(id => ({sessionPhotoId:id})) });
        published.current = true;
      }
      await finalized();
    } catch(e) { setError(message(e)); } finally { lock.current = false; setBusy(false); }
  }
  return <View style={{ gap: 12 }}>
    <View style={{ padding: 12, borderRadius: 14, borderWidth: 1, borderColor: t.accent, backgroundColor: t.accentSoft, alignItems: 'center', gap: 5 }}><CircleCheck size={32} color={t.accent} /><Label size={18} bold>{completed ? 'Treino concluído!' : 'Todas as séries realizadas'}</Label><Label size={13} muted>{completed ? `${name} registrado no seu histórico.` : 'Seu treino está pronto para ser finalizado.'}</Label></View>
    {!completed && <><Button variant="secondary" disabled={busy} onPress={() => setFeedbackOpen(v => !v)}>{feedbackOpen ? 'Recolher feedback' : comment ? 'Editar feedback' : 'Adicionar feedback (opcional)'}</Button>{feedbackOpen && <Field label="Feedback ao professor (opcional)" value={comment} onChangeText={setComment} multiline maxLength={2000} editable={!busy} />}</>}
    <View style={{ padding: 8, borderWidth: 1, borderColor: t.border, borderRadius: 12, backgroundColor: t.backgroundElement, gap: 6 }}><Label bold>Registre seu treino</Label><Label size={12} muted>Adicione uma foto do dia de hoje (opcional)</Label>
      <View style={{ flexDirection: 'row',alignItems: 'center',gap: 10 }}>
        {!!photos.length && <View style={{ flexDirection: 'row',flexWrap: 'wrap',gap: 4,maxWidth: '45%' }}>{photos.map((photo,i) => <View key={photo.requestId} style={{ width: 74,height: 82,justifyContent: 'center' }}><Image source={{ uri: photo.thumbnail }} accessibilityLabel={`Fotografia selecionada ${i+1}`} style={{ width: 68,height: 68,borderRadius: 34 }} />{!uploadedIds.includes(photo.requestId) && <Pressable accessibilityRole="button" accessibilityLabel={`Remover fotografia ${i+1}`} disabled={busy} onPress={() => setPhotos(values => values.filter(p => p.requestId !== photo.requestId))} style={{ position: 'absolute',top: 0,right: -6,width: 44,height: 44,alignItems: 'center',justifyContent: 'center' }}><View style={{ backgroundColor: t.primaryAction,borderRadius: 10,width: 20,height: 20,alignItems: 'center',justifyContent: 'center' }}><Label size={13}>×</Label></View></Pressable>}</View>)}</View>}
        <View style={{ flex: 1,gap: 6,flexDirection: photos.length ? 'column' : 'row' }}><Button label="Adicionar foto do treino" disabled={busy || photos.length >= 12} variant="secondary" onPress={() => void choosePhoto()}>Adicionar foto</Button><Button disabled={busy || photos.length >= 12} variant="secondary" onPress={() => void choosePhoto(true)}>Usar câmera</Button></View>
      </View>
      <Label size={11} muted>{sharing === 'feed' ? 'A publicação será compartilhada com seus amigos.' : 'Fotografias salvas somente no calendário e no acompanhamento.'}</Label>
    </View>
    <Choices label="Destino do registro" value={sharing} onChange={value => { if (!busy) setSharing(value); }} options={[{value:'private',label:'Salvar somente no calendário'},{value:'feed',label:'Publicar no feed'}]} />
    {sharing === 'feed' && <Field label="Legenda da publicação (opcional)" value={caption} onChangeText={setCaption} maxLength={500} multiline editable={!busy} />}
    <Notice error>{error}</Notice><Button disabled={busy} onPress={() => void save()}>{busy ? 'Salvando…' : completed ? error ? 'Tentar enviar fotos novamente' : photos.some(p => !uploadedIds.includes(p.requestId)) ? 'Salvar fotografias' : 'Fotos salvas' : 'Finalizar treino'}</Button>
    {!completed && review && <Button disabled={busy} variant="secondary" onPress={review}>Rever séries realizadas</Button>}
    {completed && <><Button variant="secondary" onPress={() => router.push(`/social/nova?sessao=${sessionId}` as Href)}>Compartilhar no feed (opcional)</Button><Button variant="secondary" onPress={() => router.replace('/treinos')}>Voltar à minha rotina</Button><Button variant="secondary" onPress={() => router.replace('/perfil')}>Voltar ao meu perfil</Button><Button variant="secondary" onPress={() => router.replace('/perfil')}>Ver calendário de treinos</Button></>}
    {completed && workout && <Button variant="secondary" disabled={busy} onPress={async () => { setBusy(true);setError('');try { const records=await api<WorkoutSession[]>(`/me/workouts/${workout.id}/sessions`);const record=records.find(s=>s.trainingSession?.id===sessionId);if(!record)throw new Error('Sessão ainda não disponível. Tente novamente.');setShareCompletion(record.id); }catch(e){setError(message(e));}finally{setBusy(false);} }}>Compartilhar com grupo (opcional)</Button>}
    {shareCompletion && workout && <CompletionDialog workout={workout} completionId={shareCompletion} close={() => setShareCompletion(null)} reload={reload ?? finalized} recording={false} error="" retry={() => {}} totalSets={workout.exercises.reduce((sum,item)=>sum+(item.series.length?item.series.reduce((n,r)=>n+r.sets,0):item.sets??1),0)} />}
  </View>;
}
