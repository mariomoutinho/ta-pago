import { useState } from 'react';
import { View } from 'react-native';
import { Button, Choices, Dialog, Field, Label, Notice } from '@/components/personal/ui';
import { alternativeConfigurationSchema, type Exercise, type Prescription } from '../../../shared/workouts';
import { ExerciseMediaPreview } from './exercise-media-preview';

export function AlternativeConfigurationDialog({item,exercise,save,close}:{item:Prescription;exercise:Exercise;save:(config:NonNullable<Prescription['alternativeConfiguration']>)=>void;close:()=>void}){
 const same=item.alternativeExerciseId===exercise.id, initial=same?item.alternativeConfiguration:null;
 const [instructions,setInstructions]=useState(initial?.instructions??''),[custom,setCustom]=useState(initial?.custom??false),[repetitions,setRepetitions]=useState(initial?.repetitions??''),[load,setLoad]=useState(initial?.load==null?'':String(initial.load)),[duration,setDuration]=useState(initial?.durationSeconds==null?'':String(initial.durationSeconds)),[error,setError]=useState('');
 return <Dialog title="Configurar alternativa" onClose={close} closeOnBackdrop><View style={{gap:12}}>
  <Label size={12} muted>Principal: {item.exercise?.name}</Label><Label bold size={18}>{exercise.name}</Label><ExerciseMediaPreview exercise={exercise}/>
  <Choices label="Parâmetros da alternativa" value={custom?'custom':'inherit'} onChange={value=>setCustom(value==='custom')} options={[{value:'inherit',label:'Usar séries, repetições e tempos do principal'},{value:'custom',label:'Personalizar repetições, carga e tempo'}]}/>
  <Label size={12} muted>As séries e os intervalos permanecem os mesmos. A carga do exercício principal nunca é copiada.</Label>
  {custom&&<View style={{gap:4}}><Field label="Repetições da alternativa" value={repetitions} onChangeText={setRepetitions} placeholder="Ex.: 8–12"/><Field label="Carga da alternativa (kg)" value={load} onChangeText={setLoad} keyboardType="decimal-pad"/><Field label="Tempo da alternativa (s)" value={duration} onChangeText={setDuration} keyboardType="number-pad"/></View>}
  <Field label="Orientações da alternativa" multiline value={instructions} onChangeText={setInstructions} placeholder="Ex.: usar quando o equipamento principal estiver ocupado."/>
  {item.dropSet&&<Notice error>A alternativa não pode herdar cargas das etapas de drop-set. Prescreva essa substituição fora do drop-set.</Notice>}
  <Notice error>{error}</Notice><Button disabled={!!item.dropSet} onPress={()=>{const parsed=alternativeConfigurationSchema.safeParse({instructions,custom,repetitions,load:load.trim()?Number(load.replace(',','.')):null,durationSeconds:duration.trim()?Number(duration):null});if(!parsed.success){setError('Confira repetições, carga não negativa e tempo inteiro em segundos.');return;}save(parsed.data);}}>Confirmar alternativa</Button>
 </View></Dialog>;
}
