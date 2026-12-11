import { useState } from 'react';
import { Image, Pressable, View } from 'react-native';
import Play from 'lucide-react-native/icons/play';
import { Dialog, Label, Notice } from '@/components/personal/ui';
import { useTheme } from '@/hooks/use-theme';
import { exerciseVideoSource, exerciseVideoThumbnail } from '@/features/personal/exercise-video';
import type { Exercise } from '../../../shared/workouts';
import { ExerciseVideo } from './exercise-video';
import { useNativeExerciseVideo } from '@/hooks/use-native-exercise-video';
import { ExerciseVideoDialog } from './exercise-video-dialog';

export function ExerciseMediaPreview({ exercise, compact = false, hero=false }: { exercise: Exercise; compact?: boolean; hero?:boolean }) {
 const t = useTheme(), [open, setOpen] = useState(false), [failed, setFailed] = useState(false), [closed, setClosed] = useState(false);
 const video = exerciseVideoSource(exercise.videoUrl), thumbnail = exerciseVideoThumbnail(exercise.videoUrl) || exercise.imageUrl;
 const native = useNativeExerciseVideo(video?.kind==='file'?video.url:'');
 if (!exercise.videoUrl && !thumbnail) return null;
 if(hero&&video&&!closed)return <ExerciseVideo source={video} title={exercise.name} autoPlay onDismiss={()=>setClosed(true)}/>;
 return <View style={{ gap: 4 }}>
  <Pressable accessibilityRole="button" accessibilityLabel={'Visualizar vídeo de ' + exercise.name} disabled={native.busy} onPress={() => {if(native.path)void native.play();else setOpen(true);}} style={{ flexDirection: 'row', alignItems: 'center', alignSelf: hero?'stretch':'flex-start', minHeight: hero?130:48, gap: 8, borderRadius: 8, padding: 4, backgroundColor: t.backgroundElement }}>
   {!failed&&(thumbnail?<Image source={{ uri: thumbnail }} onError={() => setFailed(true)} style={{ width: hero?'100%':compact ? 36 : 76, height: hero?150:compact ? 30 : 48, borderRadius: 6 }} resizeMode="cover" />:video?.kind==='file'?<View pointerEvents="none" style={{width:hero?'100%':compact?36:76,height:hero?150:compact?30:48,borderRadius:6,overflow:'hidden'}}><ExerciseVideo source={video} title={exercise.name} preview onPreviewError={()=>setFailed(true)}/></View>:null)}<View pointerEvents="none" style={hero?{position:'absolute',left:'44%',padding:10,borderWidth:1,borderColor:t.accent,borderRadius:30,backgroundColor:t.background}:undefined}><Play color={t.accent} size={hero?24:compact ? 14 : 18} /></View>{!compact && !hero && <Label size={12}>{native.busy?'Carregando vídeo…':'Vídeo'}</Label>}
  </Pressable>
  <Notice error>{native.error}</Notice>
  {open && video && <ExerciseVideoDialog source={video} title={exercise.name} close={()=>setOpen(false)} />}
  {open && !video && <Dialog title={'Vídeo · '+exercise.name} onClose={()=>setOpen(false)} closeOnBackdrop>{thumbnail?<Image source={{uri:thumbnail}} style={{width:'100%',height:240}} resizeMode="contain"/>:<Notice error>Formato de vídeo indisponível.</Notice>}</Dialog>}
 </View>;
}
