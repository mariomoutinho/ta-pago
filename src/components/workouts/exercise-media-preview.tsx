import { useState } from 'react';
import { Image, Linking, Pressable, View } from 'react-native';
import Play from 'lucide-react-native/icons/play';
import { Button, Dialog, Label, Notice } from '@/components/personal/ui';
import { useTheme } from '@/hooks/use-theme';
import { exerciseVideoSource, exerciseVideoThumbnail } from '@/features/personal/exercise-video';
import type { Exercise } from '../../../shared/workouts';
import { ExerciseVideo } from './exercise-video';

export function ExerciseMediaPreview({ exercise }: { exercise: Exercise }) {
  const t = useTheme(), [open, setOpen] = useState(false), [failed, setFailed] = useState(false), [error, setError] = useState('');
  const video = exerciseVideoSource(exercise.videoUrl), thumbnail = exerciseVideoThumbnail(exercise.videoUrl) || exercise.imageUrl;
  if (!exercise.videoUrl && !thumbnail) return null;
  return <View style={{ gap: 4 }}>
    <Pressable accessibilityRole="button" accessibilityLabel={'Visualizar vídeo de ' + exercise.name} onPress={() => setOpen(true)} style={{ flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', minHeight: 48, gap: 8, borderRadius: 8, padding: 4, backgroundColor: t.backgroundElement }}>
      {!!thumbnail && !failed && <Image source={{ uri: thumbnail }} onError={() => setFailed(true)} style={{ width: 76, height: 48, borderRadius: 6 }} resizeMode="cover" />}<Play color={t.accent} size={18} /><Label size={12}>Vídeo</Label>
    </Pressable>
    {open && <Dialog title={'Vídeo · ' + exercise.name} onClose={() => setOpen(false)} closeOnBackdrop>
      {video ? <ExerciseVideo source={video} title={exercise.name} /> : exercise.videoUrl ? <Button onPress={() => void Linking.openURL(exercise.videoUrl).catch(() => setError('Não foi possível abrir o vídeo.'))}>Abrir vídeo</Button> : thumbnail && <Image source={{ uri: thumbnail }} style={{ width: '100%', height: 240 }} resizeMode="contain" />}
      <Notice error>{error}</Notice><Button variant="secondary" onPress={() => setOpen(false)}>Fechar vídeo</Button>
    </Dialog>}
  </View>;
}
