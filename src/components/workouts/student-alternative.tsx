import { useCallback, useEffect, useState, type ComponentProps } from 'react';
import { Pressable, View } from 'react-native';
import Repeat2 from 'lucide-react-native/icons/repeat-2';
import { Label } from '@/components/personal/ui';
import { useTheme } from '@/hooks/use-theme';
import { readWorkoutSession, writeWorkoutSession } from '@/features/personal/workout-session-storage';
import { performedPrescription } from '../../../shared/exercise-alternative';
import { ExerciseFlip } from './exercise-flip';
import { StudentPrescription } from './student-prescription';
import { ExerciseMediaPreview } from './exercise-media-preview';

export function StudentAlternative({completion,select,values,...props}:ComponentProps<typeof StudentPrescription>&{completion:(item:ComponentProps<typeof StudentPrescription>['item'])=>import('react').ReactNode;select:(id:string,exerciseId:string)=>void;values:(id:string,exerciseId:string,loads:string[])=>void}){
 const {item}=props,t=useTheme(),[flipped,setFlipped]=useState(false),[ready,setReady]=useState(false),[seenBack,setSeenBack]=useState(false),key=props.draftKey+'.alternative.'+item.id;
 const mainValues=useCallback((loads:string[])=>values(item.id!,item.exerciseId,loads),[values,item.id,item.exerciseId]);
 const altValues=useCallback((loads:string[])=>values(item.id!,item.alternativeExerciseId!,loads),[values,item.id,item.alternativeExerciseId]);
 useEffect(()=>{let live=true;void readWorkoutSession(key).then(raw=>{if(!live)return;const next=raw===item.alternativeExerciseId&&!item.dropSet;setFlipped(next);if(next)setSeenBack(true);select(item.id!,next?item.alternativeExerciseId!:item.exerciseId);setReady(true);}).catch(()=>setReady(true));return()=>{live=false;};},[key,item.id,item.exerciseId,item.alternativeExerciseId,item.dropSet,select]);
 if(!item.alternativeExercise||item.dropSet||!Object.hasOwn(item,'alternativeConfiguration'))return <StudentPrescription {...props}/>;
 const alternative=performedPrescription(item,item.alternativeExerciseId!);
 function turn(next:boolean){setFlipped(next);if(next)setSeenBack(true);select(item.id!,next?item.alternativeExerciseId!:item.exerciseId);void writeWorkoutSession(key,next?item.alternativeExerciseId!:null).catch(()=>{});}
 function face(back:boolean){const current=back?alternative:item;return <View style={{gap:10}}>
  <View style={{flexDirection:'row',alignItems:'center',gap:8}}><View style={{flex:1}}><Label bold>{current.exercise?.name}</Label><Label size={10} muted>{back?'Exercício alternativo':'Exercício principal prescrito'}</Label></View>{completion(current)}</View>
  <StudentPrescription {...props} item={current} performedExerciseId={current.exerciseId} onValues={back?altValues:mainValues} media={<>
   {props.mediaActive!==false&&flipped===back&&(!back||seenBack)&&<ExerciseMediaPreview exercise={current.exercise!} hero/>}
   <Pressable {...{dataSet:{flipToggle:'true'}}} accessibilityRole="button" accessibilityLabel={back?'Voltar ao principal':'Ver alternativa'} disabled={!ready} onPress={()=>turn(!back)} style={({pressed})=>({minHeight:44,borderRadius:24,borderWidth:1,borderColor:t.border,backgroundColor:t.accentSoft,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:8,opacity:pressed?.75:1})}><Repeat2 size={16} color={t.accent}/><Label size={12} bold>{back?'Voltar ao principal':'Ver alternativa'}</Label></Pressable>
  </>}/>
 </View>;}
 return <ExerciseFlip flipped={flipped} front={face(false)} back={face(true)}/>;
}
