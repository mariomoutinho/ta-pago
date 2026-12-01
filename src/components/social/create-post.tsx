import { useRef, useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import Dumbbell from 'lucide-react-native/icons/dumbbell';
import Clipboard from 'lucide-react-native/icons/clipboard-list';
import Users from 'lucide-react-native/icons/users';
import CalendarDays from 'lucide-react-native/icons/calendar-days';
import CircleCheck from 'lucide-react-native/icons/circle-check';
import { Page } from '@/components/personal/shell';
import { Button, Field, Label, Notice } from '@/components/personal/ui';
import { useTheme } from '@/hooks/use-theme';
import { useSession } from '@/features/personal/auth';
import { useResource } from '@/features/personal/use-resource';
import { api, formatDate, message } from '@/features/personal/api';
import { selectSessionPhoto } from '@/features/personal/session-photo';
import { ActivityDateField } from '@/components/student/activity-date-field';
import { SOCIAL, socialModalities, visibilityOptions, type SocialPost } from '../../../shared/social';
import { localTrainingDate } from '../../../shared/training-session';
import { PostMediaEditor, type DraftPhoto } from './media-editor';
import { SocialAvatar, SocialHeading, SocialSelect, SocialSwitch as Switch, requestKey } from './ui';
type SessionOption={id:string;name:string;modality:string;localDate:string;status:string;workoutId:string|null;planId:string|null;photos:{id:string;url:string}[]};
type GroupOption={id:string;name:string};
type ChallengeOption={id:string;title:string;groupId:string};
function ToggleRow({label,description,value,changed,icon,disabled=false}:{label:string;description:string;value:boolean;changed:(value:boolean)=>void;icon:React.ReactNode;disabled?:boolean}){const t=useTheme();return <View style={{flexDirection:'row',gap:10,alignItems:'center',borderWidth:1,borderColor:t.border,borderRadius:10,backgroundColor:t.backgroundElement,paddingHorizontal:12,minHeight:48,paddingVertical:6}}>{icon}<View style={{flex:1}}><Label size={12} bold>{label}</Label><Label size={10} muted>{description}</Label></View><Switch accessibilityLabel={label} disabled={disabled} value={value} onValueChange={changed} trackColor={{false:t.controlBorder,true:t.primaryAction}} thumbColor="#fff"/></View>;}
export function CreatePostScreen(){
  const params=useLocalSearchParams<{editar?:string;sessao?:string;grupo?:string;desafio?:string}>(),post=useResource<SocialPost>(params.editar?`/social/posts/${params.editar}`:null),requested=useResource<SessionOption>(params.sessao?`/me/training-sessions/${params.sessao}`:null);
  if((params.editar&&post.loading)||(params.sessao&&requested.loading))return <Page><SocialHeading title="Nova publicação"/><Label muted>Carregando atividade…</Label></Page>;
  if(post.error||requested.error)return <Page><SocialHeading title="Nova publicação"/><Notice error>{post.error||requested.error}</Notice><Button onPress={()=>{void post.reload();void requested.reload();}}>Tentar novamente</Button></Page>;
  return <CreatePostForm key={params.editar??params.sessao??'new'} initial={post.data??undefined} initialSession={requested.data??undefined} initialGroup={params.grupo} initialChallenge={params.desafio}/>;
}
function CreatePostForm({initial,initialSession,initialGroup,initialChallenge}:{initial?:SocialPost;initialSession?:SessionOption;initialGroup?:string;initialChallenge?:string}){
  const [defaultStart]=useState(()=>new Date((initial?+new Date(initial.createdAt):Date.now())-30*60000));
  const t=useTheme(),{user}=useSession(),sessions=useResource<SessionOption[]>('/social/sessions'),groups=useResource<GroupOption[]>('/social/groups'),challenges=useResource<ChallengeOption[]>('/social/challenges'),me=useResource<{enabled:boolean;profile:{avatarAssetId:string|null}|null}>('/social/me');
  const [modality,setModality]=useState(initial?.modality??initialSession?.modality??'Musculação'),[selection,setSelection]=useState(initial?.sessionId??initialSession?.id??(initial?'social':'new')),[caption,setCaption]=useState(initial?.caption??''),[visibility,setVisibility]=useState(initial?.visibility??(initialGroup?'GROUP':'FRIENDS')),[groupId,setGroupId]=useState(initial?.groupId??initialGroup??''),[challengeId,setChallengeId]=useState(initial?.challengeId??initialChallenge??''),[photos,setPhotos]=useState<DraftPhoto[]>(()=>initial?.media.map(m=>({key:m.id,uri:m.url,...(m.assetId?{assetId:m.assetId}:{}),...(m.sessionPhotoId?{sessionPhotoId:m.sessionPhotoId}:{})}))??initialSession?.photos.map(p=>({key:p.id,uri:p.url,sessionPhotoId:p.id}))??[]);
  const [share,setShare]=useState(true),[saveCalendar,setSaveCalendar]=useState(initial?!!initial.sessionId:true),[name,setName]=useState(initial?.activityName||initial?.modality||initialSession?.name||'Musculação'),[date,setDate]=useState(()=>localTrainingDate(defaultStart)),[time,setTime]=useState(()=>new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(defaultStart)),[duration,setDuration]=useState('30'),[busy,setBusy]=useState(false),[error,setError]=useState(''),[progress,setProgress]=useState(''),[requestId]=useState(()=>requestKey('post')),lock=useRef(false),uploaded=useRef(new Map<string,string>());
  const linkedSession=useResource<SessionOption>(initial?.sessionId?`/me/training-sessions/${initial.sessionId}`:null);
  const pinned=initialSession??linkedSession.data;
  const sessionOptions=[...(pinned?[pinned]:[]),...(sessions.data??[]).filter(s=>s.id!==pinned?.id)];
  const selected=sessionOptions.find(s=>s.id===selection),pending=!!selected&&selected.status!=='COMPLETED';
  async function pick(camera=false,index?:number){setBusy(true);setError('');try{const photo=await selectSessionPhoto(camera);if(!photo)return;const item={key:photo.requestId,uri:photo.image,payload:photo};setPhotos(old=>index===undefined?[...old,item].slice(0,SOCIAL.mediaLimit):old.map((p,i)=>i===index?item:p));}catch(e){setError(message(e));}finally{setBusy(false);}}
  function selectSession(value:string){setSelection(value);const s=sessionOptions.find(s=>s.id===value);setSaveCalendar(value==='new'||!!s);setPhotos(old=>initial?old:[...(s?s.photos.map(p=>({key:p.id,uri:p.url,sessionPhotoId:p.id})):[]),...old.filter(p=>!p.sessionPhotoId)].slice(0,SOCIAL.mediaLimit));if(s)setModality(s.modality);}
  async function submit(){
    if(lock.current)return;lock.current=true;setBusy(true);setError('');
    try{
      if(pending)throw new Error('Finalize a sessão pelos controles do treino antes de compartilhar.');
      if(selection!=='new'&&selection!=='social'&&!selected)throw new Error('Aguarde o carregamento da atividade vinculada ou selecione outra atividade.');
      if(selection==='new'&&(!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)||!Number.isFinite(Number(duration.replace(',','.')))))throw new Error('Confira o horário e a duração.');
      const references=[];
      for(let i=0;i<photos.length;i++){const p=photos[i];if(p.sessionPhotoId){references.push({sessionPhotoId:p.sessionPhotoId});continue;}let assetId=p.assetId??uploaded.current.get(p.key);if(!assetId&&p.payload){setProgress(`Enviando fotografia ${i+1} de ${photos.length}…`);assetId=(await api<{id:string}>('/social/assets','POST',p.payload)).id;uploaded.current.set(p.key,assetId);}if(!assetId)throw new Error('Selecione novamente a fotografia.');references.push({assetId});}
      setProgress(initial?'Salvando publicação…':'Preparando publicação…');
      if(share&&!me.data?.enabled)await api('/social/profile','PUT',{});
      if(initial){await api(`/social/posts/${initial.id}`,'PUT',{caption,modality,visibility,groupId:visibility==='GROUP'?groupId:null,media:references,saveToCalendar:saveCalendar,sessionId:selected?.id??null,...(selection==='new'&&saveCalendar?{activity:{name,modality,startedAt:new Date(`${date}T${time}:00-03:00`).toISOString(),durationSeconds:Math.round(Number(duration.replace(',','.'))*60)}}:{})});}
      else await api('/social/posts','POST',{requestId,caption,modality,visibility:share?visibility:'PRIVATE',shareToFeed:share,saveToCalendar:saveCalendar,sessionId:selected?.id??null,groupId:share&&visibility==='GROUP'?groupId:null,challengeId:share&&visibility==='GROUP'?(challengeId||null):null,media:references,...(selection==='new'?{activity:{name,modality,startedAt:new Date(`${date}T${time}:00-03:00`).toISOString(),durationSeconds:Math.round(Number(duration.replace(',','.'))*60)}}:{})});
      router.replace((share?'/':'/perfil') as Href);
    }catch(e){setError(message(e));}finally{lock.current=false;setBusy(false);setProgress('');}
  }
  const sessionList=[{value:'social',label:'Sem vincular atividade'},{value:'new',label:'Registrar nova atividade'},...sessionOptions.filter(s=>s.modality===modality).map(s=>({value:s.id,label:`${s.name} · ${formatDate(s.localDate)}${s.status!=='COMPLETED'?' · Em andamento':''}`}))];
  if(initial?.sessionId&&!sessionList.some(s=>s.value===initial.sessionId))sessionList.push({value:initial.sessionId,label:initial.activityName});
  return <View style={{flex:1,backgroundColor:t.canvas}}><Page contentStyle={{paddingHorizontal:24,paddingTop:4,paddingBottom:24,gap:10}}><SocialHeading title={initial?'Editar publicação':'Nova publicação'}/><View style={{flexDirection:'row',gap:10,alignItems:'center',marginBottom:3}}><SocialAvatar user={{id:user?.id,name:user?.name??'',avatarUrl:me.data?.profile?.avatarAssetId?`/api/social/users/${user?.id}/avatar?v=${me.data.profile.avatarAssetId}`:null}} size={40}/><Label size={16} bold>{user?.name}</Label></View>
    <SocialSelect label="Tipo de atividade" value={modality} options={socialModalities.map(value=>({value,label:value}))} disabled={busy} onChange={v=>{if(v===modality)return;setModality(v);setName(v);setSelection(initial?'social':'new');setSaveCalendar(!initial);}} icon={<Dumbbell size={20} color={t.textSecondary}/>}/>
    <SocialSelect label="Treino ou atividade" value={selection} options={sessionList} disabled={busy} onChange={selectSession} icon={<Clipboard size={20} color={t.textSecondary}/>}/>
    {pending&&<View style={{gap:8}}><Label size={12} muted>Continue a sessão para registrar as séries e concluir o treino.</Label><Button variant="secondary" onPress={()=>router.push(`/treinos?rotina=${selected?.planId}&treino=${selected?.workoutId}` as Href)}>Abrir treino para finalizar</Button></View>}
    {selection==='new'&&<View><Field label="Nome da atividade" value={name} onChangeText={setName} maxLength={160}/><ActivityDateField value={date} onChange={setDate}/><Field label="Horário (HH:MM)" value={time} onChangeText={setTime}/><Field label="Duração em minutos" value={duration} onChangeText={setDuration} keyboardType="numeric"/></View>}
    <PostMediaEditor photos={photos} changed={setPhotos} pick={(camera,index)=>void pick(camera,index)} busy={busy}/>
    <View><Field label="Legenda" multiline maxLength={SOCIAL.captionLimit} value={caption} onChangeText={setCaption} style={{minHeight:84}} editable={!busy}/><View style={{alignItems:'flex-end',marginTop:-10,marginBottom:4}}><Label size={10} muted>{caption.length}/{SOCIAL.captionLimit}</Label></View></View>
    {!initial&&<ToggleRow label="Compartilhar no feed" description="Publicar para as pessoas que você escolher." value={share} changed={setShare} disabled={busy} icon={<Users size={20} color={t.textSecondary}/>}/>}
    {share&&<><SocialSelect label="Visibilidade" value={visibility} options={[...visibilityOptions]} onChange={setVisibility} disabled={busy}/>{visibility==='GROUP'&&<><SocialSelect label="Grupo da publicação" value={groupId} options={(groups.data??[]).map(g=>({value:g.id,label:g.name}))} onChange={v=>{setGroupId(v);setChallengeId('');}} disabled={busy}/>{!initial&&<SocialSelect label="Desafio (opcional)" value={challengeId} options={[{value:'',label:'Sem desafio'},...(challenges.data??[]).filter(c=>c.groupId===groupId).map(c=>({value:c.id,label:c.title}))]} onChange={setChallengeId} disabled={busy}/>}</>}</>}
    <ToggleRow label="Salvar no meu calendário" description={selected?'Usar a atividade existente, sem duplicar.':saveCalendar?'Registrar a atividade e suas fotografias.':'A publicação ficará somente no feed.'} value={saveCalendar} changed={value=>{setSaveCalendar(value);if(value&&selection==='social')setSelection('new');if(!value&&initial)setSelection('social');}} disabled={busy} icon={<CalendarDays size={20} color={t.textSecondary}/>}/>
    {!initial&&<ToggleRow label="Marcar treino concluído" description={selected?.status==='COMPLETED'?'Atividade já concluída no histórico.':pending?'Finalize na tela do treino.':selection==='new'&&saveCalendar?'Registro manual; não conclui séries nem avança sua rotina.':'Associe uma atividade para registrar a conclusão.'} value={selected?.status==='COMPLETED'||selection==='new'&&saveCalendar} changed={()=>{}} disabled icon={<CircleCheck size={20} color={t.textSecondary}/>}/>}
    {!me.data?.enabled&&share&&<Label size={11} muted>Ao publicar, seu perfil social será ativado. Seu calendário e os feedbacks privados não serão publicados.</Label>}
    </Page><View style={{paddingHorizontal:24,paddingTop:8,paddingBottom:10,borderTopWidth:1,borderColor:t.border,backgroundColor:t.canvas}}><Notice error>{error||sessions.error||linkedSession.error||groups.error||challenges.error}</Notice>{!!progress&&<Label size={12} muted>{progress}</Label>}
    <Button disabled={busy||pending} onPress={()=>void submit()}>{busy?'Salvando…':initial?'Salvar publicação':share?'Publicar':'Salvar atividade'}</Button>
  </View></View>;
}
