import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { Field, Label, Notice } from '@/components/personal/ui';
import { api, message } from '@/features/personal/api';
import type { Prescription } from '../../../shared/workouts';
import { PrescriptionView } from './exercise-view';
import { initialSeries, seriesFields, seriesValue } from '../../../shared/series';
import { brazilToday } from '../../../shared/notifications';

export function StudentPrescription({ item, revision, editable, completedSets, progressBusy, savingChange, repetitions }: {
  item: Prescription; revision: number; editable: boolean; reload: () => Promise<void>;
  completedSets: number[]; progressBusy: boolean;
  savingChange?: (saving: boolean) => void;
  repetitions?: (id: string, row: number, value: string) => void;
}) {
  const rows=initialSeries(item),initial=rows.map((row,i)=>String(item.studentLoads?.loads[i]??row.load??''));
  const [values,setValues]=useState(initial),[error,setError]=useState(''),[status,setStatus]=useState('');
  const latest=useRef(initial),saved=useRef(JSON.stringify(initial)),focused=useRef(false),pending=useRef(0),queue=useRef(Promise.resolve());
  const snapshot=JSON.stringify(initial);
  useEffect(()=>{if(!focused.current&&!pending.current){const next=JSON.parse(snapshot) as string[];latest.current=next;saved.current=snapshot;setValues(next);}},[snapshot,revision]);
  function save(){
    focused.current=false;const raw=[...latest.current],key=JSON.stringify(raw);if(key===saved.current&&!error)return;
    let loads:(number|null)[];
    try{loads=raw.map(value=>{if(!value.trim())return null;if(!/^\d+(?:[.,]\d+)?$/.test(value.trim()))throw new Error('Informe cargas como 20 ou 12,5.');const n=Number(value.trim().replace(',','.'));if(!Number.isFinite(n)||n>1000000)throw new Error('Carga fora do limite permitido.');return n;});}catch(e){setError(message(e));return;}
    pending.current++;savingChange?.(true);setStatus('Salvando carga…');setError('');
    queue.current=queue.current.catch(()=>{}).then(async()=>{try{await api(`/me/workout-exercises/${item.id}/loads`,'PUT',{revision,loads});saved.current=key;setError('');setStatus('Carga salva.');}catch(e){setError(message(e));setStatus('Carga não salva. Toque no campo e saia novamente para tentar.');}finally{pending.current--;savingChange?.(pending.current>0);}});
  }
  return <View style={{gap:8}}>
    <PrescriptionView item={item} hideSeries />
    {item.combination ? <Label size={12} muted>Intervalo interno: {item.combination.internalRestSeconds} s · Descanso após a série combinada: {item.combination.restSeconds} s</Label> : item.series.length > 0 && item.restSeconds != null && <Label size={12} muted>Descanso após exercício: {item.restSeconds} s</Label>}
    {rows.some(row=>seriesFields(row.type??'repetitions-load').some(field=>field.key==='load'))&&<Label size={11} muted>Informe ou confirme a carga usada antes de registrar a série. O histórico é atualizado ao concluir o treino.</Label>}
    {rows.map((row,i)=>{
      const left=Math.max(0,row.sets-(completedSets[i]??0));
      return <View key={i} style={{gap:8,paddingVertical:10,borderBottomWidth:1,borderBottomColor:'#8885'}}>
        <View style={{flexDirection:'row',flexWrap:'wrap',gap:16}}>
          <View><Label size={12} bold>Séries restantes</Label><Label size={20} bold>{left} / {row.sets}</Label></View>
          {!!row.repetitions&&<View><Label size={12} bold>Repetições</Label><Label size={20}>{row.repetitions}</Label></View>}
        </View>
        {seriesFields(row.type??'repetitions-load').some(field=>field.key==='load') && <Field label={`Carga ${i+1} (kg)`} value={values[i]??''} keyboardType="decimal-pad" editable={editable}
          onFocus={()=>{focused.current=true;if(item.studentLoads?.date!==brazilToday())saved.current='';}} onBlur={save}
          onChangeText={value=>{const next=latest.current.map((v,j)=>j===i?value:v);latest.current=next;setValues(next);setStatus('');}} />}
        <View style={{flexDirection:'row',flexWrap:'wrap',gap:12}}>
          {seriesFields(row.type??'repetitions-load').filter(f=>!['combined','load','restSeconds'].includes(f.key)).map(f=><View key={f.key}><Label size={12} bold>{f.label}</Label><Label>{seriesValue(row,f.key)||'—'}</Label></View>)}
          {!item.combination && row.restSeconds!=null&&<Label size={12} muted>Descanso prescrito: {row.restSeconds} s</Label>}
        </View>
        {!!row.repetitions && <Field label={`Repetições realizadas ${i+1} (opcional)`} keyboardType="number-pad" editable={editable && !progressBusy} maxLength={5} onChangeText={value => repetitions?.(item.id!,i,value)} placeholder="Informe antes de registrar a série" />}
      </View>;
    })}
    <Notice error>{error}</Notice><Notice>{status}</Notice>
  </View>;
}
