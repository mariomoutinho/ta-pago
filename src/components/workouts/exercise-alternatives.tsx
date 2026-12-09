import { useState } from 'react';
import { View, useWindowDimensions } from 'react-native';
import ArrowLeftRight from 'lucide-react-native/icons/arrow-left-right';
import Plus from 'lucide-react-native/icons/plus';
import Pencil from 'lucide-react-native/icons/pencil';
import Trash from 'lucide-react-native/icons/trash-2';
import Smartphone from 'lucide-react-native/icons/smartphone';
import Ellipsis from 'lucide-react-native/icons/ellipsis';
import { IconButton } from '@/components/studio/controls';
import { Confirm, Dialog, Label, Notice } from '@/components/personal/ui';
import { PremiumSurface } from '@/components/studio/atmosphere';
import { useTheme } from '@/hooks/use-theme';
import type { Prescription } from '../../../shared/workouts';
import { ExerciseThumbnail } from './exercise-library';
import { ExerciseMediaPreview } from './exercise-media-preview';
import { PrescriptionAction } from './prescription-action';

export function ExerciseAlternatives({item,choose,edit,remove,disabled=false}:{item:Prescription;choose:()=>void;edit:()=>void;remove:()=>void;disabled?:boolean}){
 const t=useTheme(), {width}=useWindowDimensions(),[confirm,setConfirm]=useState(false),[menu,setMenu]=useState(false),mobile=width<768;
 return <PremiumSurface style={{padding:mobile?12:16,borderColor:t.accent,borderRadius:12}}><View testID="exercise-alternatives" style={{gap:12}}>
  <View style={{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:10}}><ArrowLeftRight size={21} color={t.accent}/><Label bold>{mobile?'Alternativa':'Exercício alternativo'}</Label>{!mobile&&<View style={{flex:1,minWidth:140}}><Label size={12} muted>O aluno poderá alternar entre o principal e o alternativo no treino.</Label></View>}<PrescriptionAction disabled={disabled||!!item.dropSet} title={item.alternativeExercise?'Alterar alternativa':'Adicionar alternativa'} icon={Plus} onPress={choose}/></View>
  {item.dropSet&&<Notice>Alternativas em drop-set precisam de cargas próprias por etapa. Prescreva a substituição separadamente.</Notice>}
  {item.alternativeExercise&&<View style={{gap:10,padding:10,borderWidth:1,borderColor:t.border,borderRadius:10,backgroundColor:t.background,flexDirection:'row',alignItems:'center',flexWrap:'wrap'}}>
   <View style={{flexDirection:'row',alignItems:'center',gap:12,flex:1,minWidth:mobile?180:240}}><ExerciseThumbnail exercise={item.alternativeExercise} size={48}/><View style={{flex:1,minWidth:0}}><Label bold>{item.alternativeExercise.name}</Label>{!!item.alternativeConfiguration?.instructions&&<Label size={12} muted>{item.alternativeConfiguration.instructions}</Label>}</View></View>
   {mobile?<IconButton label="Ações da alternativa" disabled={disabled} onPress={()=>setMenu(true)}><Ellipsis size={19} color={t.text}/></IconButton>:<View style={{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:8}}><Smartphone size={15} color={t.accent}/><Label size={11}>Aparece no app do aluno</Label><IconButton label="Editar alternativa" tooltip="Editar configurações da alternativa" disabled={disabled} onPress={edit}><Pencil size={17} color={t.text}/></IconButton><IconButton label="Trocar alternativa" tooltip="Alterar exercício alternativo" disabled={disabled} onPress={choose}><ArrowLeftRight size={17} color={t.text}/></IconButton><ExerciseMediaPreview exercise={item.alternativeExercise} compact/><IconButton label="Remover alternativa" tooltip="Remover associação da alternativa" danger disabled={disabled} onPress={()=>setConfirm(true)}><Trash size={17} color={t.danger}/></IconButton></View>}
  </View>}
  {menu&&<Dialog title="Ações da alternativa" onClose={()=>setMenu(false)}><View style={{gap:8}}><PrescriptionAction title="Editar alternativa" icon={Pencil} onPress={()=>{setMenu(false);edit();}}/><PrescriptionAction title="Trocar alternativa" icon={ArrowLeftRight} onPress={()=>{setMenu(false);choose();}}/>{item.alternativeExercise&&<ExerciseMediaPreview exercise={item.alternativeExercise}/>}<PrescriptionAction title="Remover alternativa" icon={Trash} onPress={()=>{setMenu(false);setConfirm(true);}}/></View></Dialog>}
  {confirm&&<Confirm title="Remover alternativa?" description="Remove somente a associação desta prescrição. O exercício da biblioteca e os registros anteriores serão preservados." onClose={()=>setConfirm(false)} onConfirm={async()=>{remove();setConfirm(false);}}/>}
 </View></PremiumSurface>;
}

export { AlternativeConfigurationDialog } from './alternative-configuration-dialog';
