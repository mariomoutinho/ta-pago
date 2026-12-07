import { useBottomNavigationInset } from '@/components/student/navigation-inset';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import Dumbbell from 'lucide-react-native/icons/dumbbell';
import Clipboard from 'lucide-react-native/icons/clipboard-list';
import Users from 'lucide-react-native/icons/users';
import CalendarDays from 'lucide-react-native/icons/calendar-days';
import { Page } from '@/components/personal/shell';
import { Button, Field, Label, Notice } from '@/components/personal/ui';
import { FormattedField } from '@/components/personal/formatted-field';
import { useTheme } from '@/hooks/use-theme';
import { useSession } from '@/features/personal/auth';
import { useResource } from '@/features/personal/use-resource';
import { api, formatDate, message } from '@/features/personal/api';
import { selectSessionPhoto } from '@/features/personal/session-photo';
import { ActivityDateField } from '@/components/student/activity-date-field';
import { SOCIAL, socialModalities, visibilityOptions, type SocialPost } from '../../../shared/social';
import { localTrainingDate } from '../../../shared/training-session';
import type { Plan } from '../../../shared/workouts';
import { PostMediaEditor, type DraftPhoto } from './media-editor';
import { SocialAvatar, SocialHeading, SocialSelect, SocialSwitch as Switch, requestKey } from './ui';
type SessionOption={id:string;name:string;modality:string;localDate:string;status:string;workoutId:string|null;planId:string|null;startedAt?:string|null;durationSeconds?:number|null;photos:{id:string;url:string}[]};
type GroupOption={id:string;name:string};
type ChallengeOption={id:string;title:string;groupId:string};
function ToggleRow({label,description,value,changed,icon,disabled=false}:{label:string;description:string;value:boolean;changed:(value:boolean)=>void;icon:React.ReactNode;disabled?:boolean}){const t=useTheme();return <View style={{flexDirection:'row',gap:10,alignItems:'center',borderWidth:1,borderColor:t.border,borderRadius:10,backgroundColor:t.backgroundElement,paddingHorizontal:12,minHeight:48,paddingVertical:6}}>{icon}<View style={{flex:1}}><Label size={12} bold>{label}</Label><Label size={10} muted>{description}</Label></View><Switch accessibilityLabel={label} disabled={disabled} value={value} onValueChange={changed} trackColor={{false:t.controlBorder,true:t.primaryAction}} thumbColor="#fff"/></View>;}
export function CreatePostScreen(){
  const params=useLocalSearchParams<{editar?:string;sessao?:string;grupo?:string;desafio?:string}>(),post=useResource<SocialPost>(params.editar?`/social/posts/${params.editar}`:null),requested=useResource<SessionOption>(params.sessao?`/me/training-sessions/${params.sessao}`:null);
  if((params.editar&&post.loading&&!post.data)||(params.sessao&&requested.loading&&!requested.data))return <Page><SocialHeading title="Nova publicação"/><Label muted>Carregando atividade…</Label></Page>;
  if((post.error&&!post.data)||(requested.error&&!requested.data))return <Page><SocialHeading title="Nova publicação"/><Notice error>{post.error||requested.error}</Notice><Button onPress={()=>{void post.reload();void requested.reload();}}>Tentar novamente</Button></Page>;
  return <CreatePostForm key={params.editar??params.sessao??'new'} initial={post.data??undefined} initialSession={requested.data??undefined} initialGroup={params.grupo} initialChallenge={params.desafio}/>;
}
function FormContent({ embedded, children }: { embedded: boolean; children: ReactNode }) {
  return embedded ? <View style={{ gap: 10 }}>{children}</View> : <Page contentStyle={{paddingHorizontal:24,paddingTop:4,paddingBottom:24,gap:10}}>{children}</Page>;
}
export function CreatePostForm({initial,initialSession,initialGroup,initialChallenge,initialDate,embedded=false,defaultShare=true,onSubmitted,onBusyChange}:{initial?:SocialPost;initialSession?:SessionOption;initialGroup?:string;initialChallenge?:string;initialDate?:string;embedded?:boolean;defaultShare?:boolean;onSubmitted?:()=>void;onBusyChange?:(busy:boolean)=>void}){
  const navigationInset=useBottomNavigationInset();
  const [defaultStart]=useState(()=>new Date((initial?+new Date(initial.createdAt):Date.now())-30*60000));
  const t=useTheme(),{user}=useSession(),sessions=useResource<SessionOption[]>('/social/sessions'),groups=useResource<GroupOption[]>('/social/groups'),challenges=useResource<ChallengeOption[]>('/social/challenges'),me=useResource<{enabled:boolean;profile:{avatarAssetId:string|null}|null}>('/social/me');
  const [modality,setModality]=useState(initial?.modality??initialSession?.modality??(embedded?'Corrida':'Musculação')),[selection,setSelection]=useState(initial?.sessionId??initialSession?.id??(initial?'social':'new')),[caption,setCaption]=useState(initial?.caption??''),[visibility,setVisibility]=useState(initial?.visibility??(initialGroup?'GROUP':'FRIENDS')),[groupId,setGroupId]=useState(initial?.groupId??initialGroup??''),[challengeId,setChallengeId]=useState(initial?.challengeId??initialChallenge??''),[photos,setPhotos]=useState<DraftPhoto[]>(()=>initial?.media.map(m=>({key:m.id,uri:m.url,...(m.assetId?{assetId:m.assetId}:{}),...(m.sessionPhotoId?{sessionPhotoId:m.sessionPhotoId}:{})}))??initialSession?.photos.map(p=>({key:p.id,uri:p.url,sessionPhotoId:p.id}))??[]);
  const [share,setShare]=useState(defaultShare),[saveCalendar,setSaveCalendar]=useState(initial?!!initial.sessionId:true),[name,setName]=useState(initial?.activityName||initial?.modality||initialSession?.name||(embedded?'Corrida':'Musculação')),[date,setDate]=useState(()=>initialDate??localTrainingDate(defaultStart)),[time,setTime]=useState(()=>embedded?'08:00':new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(defaultStart)),[duration,setDuration]=useState('30'),[busy,setBusy]=useState(false),[error,setError]=useState(''),[progress,setProgress]=useState(''),[requestId]=useState(()=>requestKey('post')),lock=useRef(false),uploaded=useRef(new Map<string,string>());
  useEffect(() => { onBusyChange?.(busy); }, [busy, onBusyChange]);
  const plans=useResource<Plan[]>(user?.role==='student'&&!initial?'/me/workout-plans':null);
  const [workoutId,setWorkoutId]=useState('');
  const workouts=(plans.data??[]).filter(p=>p.status==='ativo'&&p.publishedAt&&(!p.student?.linkStatus||p.student.linkStatus==='active')).flatMap(p=>p.workouts.map(w=>({id:w.id!,name:w.name,plan:p.title})));
  const linkedSession=useResource<SessionOption>(selection!=='workout'&&selection!=='new'&&selection!=='social'?`/me/training-sessions/${selection}`:null);
  const pinned=initialSession??linkedSession.data;
  const sessionOptions=[...(pinned?[pinned]:[]),...(sessions.data??[]).filter(s=>s.id!==pinned?.id)];
  const selected=sessionOptions.find(s=>s.id===selection),pending=!!selected&&selected.status!=='COMPLETED';
  async function pick(camera=false,index?:number){setBusy(true);setError('');try{const photo=await selectSessionPhoto(camera);if(!photo)return;const item={key:photo.requestId,uri:photo.image,payload:photo};setPhotos(old=>index===undefined?[...old,item].slice(0,SOCIAL.mediaLimit):old.map((p,i)=>i===index?item:p));}catch(e){setError(message(e));}finally{setBusy(false);}}
  function selectSession(value:string){setSelection(value);if(value==='workout'){setModality('Musculação');setSaveCalendar(true);}const s=sessionOptions.find(s=>s.id===value);if(initial)setSaveCalendar(value==='new'||!!s);else if(value==='social')setSaveCalendar(false);setPhotos(old=>initial?old:[...(s?s.photos.map(p=>({key:p.id,uri:p.url,sessionPhotoId:p.id})):[]),...old.filter(p=>!p.sessionPhotoId)].slice(0,SOCIAL.mediaLimit));if(s)setModality(s.modality);}
  async function submit(){
    if(lock.current)return;lock.current=true;setBusy(true);setError('');
    try{
      if(selection==='workout'&&!saveCalendar)throw new Error('Mantenha o calendário ativado para vincular o treino.');
      if(!share&&!saveCalendar)throw new Error('Escolha o feed, o calendário ou ambos.');
      if(pending)throw new Error('Finalize a sessão pelos controles do treino antes de compartilhar.');
      if(selection==='workout'&&!workouts.some(w=>w.id===workoutId))throw new Error('Selecione o treino realizado na sua rotina.');
      if(selection!=='workout'&&selection!=='new'&&selection!=='social'&&!selected)throw new Error('Aguarde o carregamento da atividade vinculada ou selecione outra atividade.');
      if((selection==='new'||selection==='workout')&&(!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)||!Number.isFinite(Number(duration.replace(',','.')))||Number(duration.replace(',','.'))<=0||Number(duration.replace(',','.'))>1440))throw new Error('Confira o horário e a duração.');
      const references=[];
      for(let i=0;i<photos.length;i++){const p=photos[i];if(p.sessionPhotoId){references.push({sessionPhotoId:p.sessionPhotoId});continue;}let assetId=p.assetId??uploaded.current.get(p.key);if(!assetId&&p.payload){setProgress(`Enviando fotografia ${i+1} de ${photos.length}…`);assetId=(await api<{id:string}>('/social/assets','POST',p.payload)).id;uploaded.current.set(p.key,assetId);}if(!assetId)throw new Error('Selecione novamente a fotografia.');references.push({assetId});}
      setProgress(initial?'Salvando publicação…':'Preparando publicação…');
      if(share&&!me.data?.enabled)await api('/social/profile','PUT',{});
      if(initial){await api(`/social/posts/${initial.id}`,'PUT',{caption,modality,visibility,groupId:visibility==='GROUP'?groupId:null,media:references,saveToCalendar:saveCalendar,sessionId:selected?.id??null,...(selection==='new'&&saveCalendar?{activity:{name,modality,startedAt:new Date(`${date}T${time}:00-03:00`).toISOString(),durationSeconds:Math.round(Number(duration.replace(',','.'))*60),comment:caption}}:{})});}
      else await api('/social/posts','POST',{requestId,caption,modality,visibility:share?visibility:'PRIVATE',shareToFeed:share,saveToCalendar:saveCalendar,sessionId:selected?.id??null,groupId:share&&visibility==='GROUP'?groupId:null,challengeId:share&&visibility==='GROUP'?(challengeId||null):null,media:references,...(selection==='workout'?{completedWorkout:{workoutId,startedAt:new Date(`${date}T${time}:00-03:00`).toISOString(),durationSeconds:Math.round(Number(duration.replace(',','.'))*60)}}:{}),...(selection==='new'?{activity:{name,modality,startedAt:new Date(`${date}T${time}:00-03:00`).toISOString(),durationSeconds:Math.round(Number(duration.replace(',','.'))*60),comment:caption}}:{})});
      if(onSubmitted)onSubmitted();else router.replace((share?'/':'/perfil') as Href);
    }catch(e){setError(message(e));}finally{lock.current=false;setBusy(false);setProgress('');}
  }
  const sessionList=[{value:'social',label:'Sem vincular atividade'},{value:'new',label:'Registrar nova atividade'},...(!initial&&user?.role==='student'?[{value:'workout',label:'Vincular treino da minha rotina'}]:[]),...sessionOptions.filter(s=>s.modality===modality).map(s=>({value:s.id,label:`${s.name} · ${formatDate(s.localDate)}${s.status!=='COMPLETED'?' · Em andamento':''}`}))];
  if(initial?.sessionId&&!sessionList.some(s=>s.value===initial.sessionId))sessionList.push({value:initial.sessionId,label:initial.activityName});
  return <View style={{flex:embedded?undefined:1,backgroundColor:t.canvas}}><FormContent embedded={embedded}>{!embedded&&<><SocialHeading title={initial?'Editar publicação':'Nova publicação'}/><View style={{flexDirection:'row',gap:10,alignItems:'center',marginBottom:3}}><SocialAvatar user={{id:user?.id,name:user?.name??'',avatarUrl:me.data?.profile?.avatarAssetId?`/api/social/users/${user?.id}/avatar?v=${me.data.profile.avatarAssetId}`:null}} size={40}/><Label size={16} bold>{user?.name}</Label></View></>}
    {!initial&&<View style={{gap:8}}><Label bold>Onde salvar</Label><Label size={11} muted>Escolha o feed, o calendário ou ambos.</Label>{!initial&&<ToggleRow label="Compartilhar no feed" description="Publicar para as pessoas que você escolher." value={share} changed={setShare} disabled={busy} icon={<Users size={20} color={t.textSecondary}/>}/>}<ToggleRow label="Salvar no meu calendário" description={selected?'Usar a atividade existente, sem duplicar.':saveCalendar?'Registrar a atividade e suas fotografias.':'A publicação ficará somente no feed.'} value={saveCalendar} changed={value=>{setSaveCalendar(value);if(value&&selection==='social')setSelection('new');if(!value&&initial)setSelection('social');}} disabled={busy} icon={<CalendarDays size={20} color={t.textSecondary}/>}/></View>}
    {!initial&&user?.role==='student'&&selection!=='workout'&&<Button variant="secondary" disabled={busy} onPress={()=>selectSession('workout')}>Vincular ao treino</Button>}
    <SocialSelect label="Tipo de atividade" value={modality} options={socialModalities.map(value=>({value,label:value}))} disabled={busy} onChange={v=>{if(v===modality)return;setModality(v);setName(v);setSelection(initial?'social':'new');if(initial)setSaveCalendar(false);}} icon={<Dumbbell size={20} color={t.textSecondary}/>}/>
    <SocialSelect label="Treino ou atividade" value={selection} options={sessionList} disabled={busy} onChange={selectSession} icon={<Clipboard size={20} color={t.textSecondary}/>}/>
    {selected&&<View style={{gap:4}}><Label size={12} bold>{selected.name} · {formatDate(selected.localDate)}</Label><Label size={11} muted>{linkedSession.data?.startedAt?new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',hour:'2-digit',minute:'2-digit'}).format(new Date(linkedSession.data.startedAt)):'Horário registrado no histórico'}{linkedSession.data?.durationSeconds!=null?` · ${Math.floor(linkedSession.data.durationSeconds/60)} min`:''}</Label><Label size={11} muted>A atividade existente será reutilizada sem criar outro registro.</Label></View>}
    {pending&&<View style={{gap:8}}><Label size={12} muted>Continue a sessão para registrar as séries e concluir o treino.</Label><Button variant="secondary" onPress={()=>router.push(`/treinos?rotina=${selected?.planId}&treino=${selected?.workoutId}` as Href)}>Abrir treino para finalizar</Button></View>}
    {selection==='workout'&&<View style={{gap:8}}><SocialSelect label="Treino da minha rotina" value={workoutId} options={workouts.map(w=>({value:w.id,label:w.plan+' — '+w.name}))} onChange={setWorkoutId} disabled={busy} icon={<Dumbbell size={20} color={t.textSecondary}/>}/><Label size={11} muted>Registre o treino que você já realizou, sem marcar cada série. Informe o horário e a duração. As cargas e repetições não serão preenchidas automaticamente.</Label>{plans.loading&&<Label muted>Carregando seus treinos…</Label>}{!plans.loading&&!plans.error&&!workouts.length&&<Label muted>Nenhum treino de rotina ativa disponível.</Label>}{plans.error&&<><Notice error>{plans.error}</Notice><Button variant="secondary" onPress={()=>void plans.reload()}>Tentar carregar treinos</Button></>}</View>}
    {(selection==='new'||selection==='workout')&&<View>{selection==='new'&&<Field label="Nome da atividade" value={name} editable={!busy} onChangeText={setName} maxLength={160}/>} <ActivityDateField value={date} onChange={setDate} disabled={busy}/><FormattedField format="time" label="Horário (HH:MM)" value={time} editable={!busy} onChangeText={setTime}/><Field label="Duração em minutos" value={duration} editable={!busy} onChangeText={setDuration} keyboardType="numeric"/></View>}
    <Label size={12} muted>Fotografias (opcional)</Label>
    <PostMediaEditor photos={photos} changed={setPhotos} pick={(camera,index)=>void pick(camera,index)} busy={busy}/>
    <View><Field label="Descrição da atividade" placeholder="Conte como foi sua atividade (opcional)" multiline maxLength={SOCIAL.captionLimit} value={caption} onChangeText={setCaption} style={{minHeight:84}} editable={!busy}/><View style={{alignItems:'flex-end',marginTop:-10,marginBottom:4}}><Label size={10} muted>{caption.length}/{SOCIAL.captionLimit}</Label></View></View>

    {share&&<><SocialSelect label="Visibilidade" value={visibility} options={[...visibilityOptions]} onChange={setVisibility} disabled={busy}/>{visibility==='GROUP'&&<><SocialSelect label="Grupo da publicação" value={groupId} options={(groups.data??[]).map(g=>({value:g.id,label:g.name}))} onChange={v=>{setGroupId(v);setChallengeId('');}} disabled={busy}/>{!initial&&<SocialSelect label="Desafio (opcional)" value={challengeId} options={[{value:'',label:'Sem desafio'},...(challenges.data??[]).filter(c=>c.groupId===groupId).map(c=>({value:c.id,label:c.title}))]} onChange={setChallengeId} disabled={busy}/>}</>}</>}
    {initial&&<ToggleRow label="Salvar no meu calendário" description={selected?'Usar a atividade existente, sem duplicar.':saveCalendar?'Registrar a atividade e suas fotografias.':'A publicação ficará somente no feed.'} value={saveCalendar} changed={value=>{setSaveCalendar(value);if(value&&selection==='social')setSelection('new');if(!value&&initial)setSelection('social');}} disabled={busy} icon={<CalendarDays size={20} color={t.textSecondary}/>}/>}
    {!me.data?.enabled&&share&&<Label size={11} muted>Ao publicar, seu perfil social será ativado. Seu calendário e os feedbacks privados não serão publicados.</Label>}
    </FormContent><View style={{paddingHorizontal:embedded?0:24,paddingTop:8,paddingBottom:embedded?10:10+navigationInset,borderTopWidth:1,borderColor:t.border,backgroundColor:t.canvas}}><Notice error>{error||sessions.error||linkedSession.error||groups.error||challenges.error}</Notice>{!!progress&&<Label size={12} muted>{progress}</Label>}
    <Button disabled={busy||pending||(!share&&!saveCalendar)} onPress={()=>void submit()}>{busy?'Salvando…':initial?'Salvar publicação':share?'Publicar':'Salvar atividade'}</Button>
  </View></View>;
}
