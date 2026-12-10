import { View } from 'react-native';
import Dumbbell from 'lucide-react-native/icons/dumbbell';
import { GlowingIcon } from '@/components/studio/atmosphere';
import { Button, Label } from '@/components/personal/ui';
import { useTheme } from '@/hooks/use-theme';
import { totalPrescribedSets } from '../../../shared/workout-progress';
import type { WorkoutData } from '../../../shared/workouts';

export function WorkoutEditorHeader({workout,hidden,disabled,onMetadata,onPreview,save,saving}:{workout:WorkoutData;hidden:boolean;disabled:boolean;onMetadata:()=>void;onPreview:()=>void;save?:()=>void;saving?:boolean}){
 const t=useTheme();
 return <View style={hidden?{display:'none'}:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:8}}>
  <GlowingIcon><Dumbbell size={26} color={t.accent}/></GlowingIcon>
  <View style={{flex:1,minWidth:180}}><Label size={26} bold>{workout.name||'Novo treino'}</Label><Label size={12} muted>{workout.exercises.length} exercícios · {totalPrescribedSets(workout.exercises)} séries</Label>{!!workout.subtitle&&<Label size={12} muted>{workout.subtitle}</Label>}</View>
  <Button variant="secondary" onPress={onMetadata}>Dados e orientações do treino</Button>
  <Button variant="secondary" disabled={disabled} onPress={onPreview}>Visualizar treino</Button>
  {save&&<Button disabled={disabled||saving||hidden} onPress={save}>{saving?'Salvando…':'Salvar alterações'}</Button>}
 </View>;
}
