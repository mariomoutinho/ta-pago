import { useState } from 'react';
import { Pressable, View } from 'react-native';
import CircleCheck from 'lucide-react-native/icons/circle-check';
import ChevronDown from 'lucide-react-native/icons/chevron-down';
import { Button, Label, Notice } from '@/components/personal/ui';
import { formatDate } from '@/features/personal/api';
import { useResource } from '@/features/personal/use-resource';
import { useTheme } from '@/hooks/use-theme';
import { RoutineBanner } from './routine-banner';
import { formatLoad } from '../../../shared/load-evolution';
import type { WorkoutSession } from '../../../shared/workout-sessions';
import type { WorkoutData } from '../../../shared/workouts';
import { PrivatePhoto } from './private-photo';
import { sessionTime } from './daily-sessions';

export function WorkoutSessions({ workout }: { workout: WorkoutData }) {
  const t = useTheme(), resource = useResource<WorkoutSession[]>(`/me/workouts/${workout.id}/sessions`);
  const [expanded, setExpanded] = useState<string | null>(null);
  return <View style={{ gap: 12 }}>
    <RoutineBanner compact photo={false} title={workout.name} detail="Histórico de sessões concluídas" />
    {resource.loading && <Notice>Carregando sessões…</Notice>}
    {!!resource.error && <><Notice error>{resource.error}</Notice><Button onPress={() => void resource.reload()}>Tentar novamente</Button></>}
    {!resource.loading && !resource.error && !resource.data?.length && <Notice>Nenhuma sessão concluída para este treino.</Notice>}
    {resource.data?.map(session => {
      const open = expanded === session.id;
      const weekday = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', timeZone: 'UTC' }).format(new Date(session.completedOn + 'T12:00:00Z'));
      const comments = session.feedbacks.filter(feedback => !!feedback.comment);
      const exercises = session.sessionSnapshot?.version === 1 ? session.sessionSnapshot.exercises : [];
      return <View key={session.id} style={{ borderWidth: 1, borderColor: t.border, borderRadius: 14, backgroundColor: t.background, overflow: 'hidden' }}>
        <Pressable accessibilityRole="button" accessibilityLabel={`Sessão de ${formatDate(session.completedOn)}`} aria-expanded={open} onPress={() => setExpanded(open ? null : session.id)} style={{ padding: 14, gap: 8, minHeight: 60 }}>
          <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}><CircleCheck size={22} color={t.accent} /><View style={{ flex: 1 }}><Label bold>{weekday.charAt(0).toUpperCase() + weekday.slice(1)}, {formatDate(session.completedOn)}</Label></View><ChevronDown size={18} color={t.textSecondary} style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }} /></View>
          <Label size={13} muted>{comments.length ? comments.map(feedback => feedback.comment).join('\n') : 'O aluno não deixou um comentário.'}</Label>
        </Pressable>
        {open && <View style={{ padding: 14, paddingTop: 0, gap: 12 }}>
          {session.trainingSession && <><Label bold>{session.trainingSession.name}</Label><Label size={12} muted>{session.trainingSession.modality} · {sessionTime(session.trainingSession.startedAt)} – {sessionTime(session.trainingSession.endedAt)}{session.trainingSession.durationSeconds !== null ? ` · ${Math.floor(session.trainingSession.durationSeconds/60)} min` : ''}</Label>{session.trainingSession.photos.map((photo,i) => <PrivatePhoto key={photo.id} uri={photo.thumbnail} label={`Fotografia privada ${i+1}`} style={{ width: 128,height: 128,borderRadius: 12 }} />)}</>}
          <Label size={12} muted>Registro da conclusão: {new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Sao_Paulo' }).format(new Date(session.createdAt))}</Label>
          {exercises.map(exercise => <View key={exercise.prescriptionId} style={{ gap: 4 }}><Label bold>{exercise.name}</Label><Label size={12} muted>{exercise.sets.length} {exercise.sets.length === 1 ? 'série concluída' : 'séries concluídas'}</Label>{exercise.sets.map((set, i) => <Label key={i} size={12}>Série {i + 1}: {set.performedName && set.performedExerciseId!==exercise.exerciseId ? set.performedName+' · Alternativa · ':''}{set.repetitions !== null ? `${set.repetitions} repetições` : `repetições realizadas não registradas (prescrição: ${set.prescribedRepetitions || '—'})`}{set.load !== null ? ` · ${formatLoad(set.load)}` : ''}</Label>)}</View>)}
          {!exercises.length && <><Label size={12} muted>Detalhes das séries não registrados nesta sessão.</Label>{session.loads.map(load => <Label key={load.prescriptionId + load.mode} size={12}>{load.name}: {formatLoad(load.load)} (maior carga registrada)</Label>)}</>}
        </View>}
      </View>;
    })}
  </View>;
}
