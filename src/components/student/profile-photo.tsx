import { useRef, useState, type ReactNode } from 'react';
import { Platform, Pressable, Text, View, useWindowDimensions } from 'react-native';
import ImageIcon from 'lucide-react-native/icons/image';
import Camera from 'lucide-react-native/icons/camera';
import Trash2 from 'lucide-react-native/icons/trash-2';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import { useSession } from '@/features/personal/auth';
import { api, message } from '@/features/personal/api';
import { avatarUrl, publishAvatar } from '@/features/personal/avatar-state';
import { useResource } from '@/features/personal/use-resource';
import { selectSessionPhoto } from '@/features/personal/session-photo';
import { Button, Dialog, Label, Notice } from '@/components/personal/ui';
import { useTheme } from '@/hooks/use-theme';
import { Fonts } from '@/constants/theme';
import { StudentIdentity } from './profile-visuals';
import { UserAvatar } from '@/components/social/avatar';
import { PrivatePhoto } from './private-photo';

type Profile = {bio:string;discoverable:boolean;notificationsEnabled:boolean;avatarAssetId:string|null};
type Me = {profile:Profile|null};
function PhotoAction({children,icon,danger=false,disabled,onPress}:{children:string;icon:ReactNode;danger?:boolean;disabled:boolean;onPress:()=>void}){
  const t=useTheme();
  return <Pressable accessibilityRole="button" accessibilityLabel={children} disabled={disabled} onPress={onPress} style={({pressed})=>({minHeight:46,borderWidth:1,borderColor:t.border,backgroundColor:t.background,borderRadius:10,paddingHorizontal:12,flexDirection:'row',alignItems:'center',gap:10,opacity:disabled?.5:pressed?.7:1})}>{icon}<Text style={{flex:1,fontFamily:Fonts.sans,fontSize:13,color:danger?t.accent:t.text}}>{children}</Text>{!danger&&<ChevronRight size={17} color={t.textSecondary}/>}</Pressable>;
}
export function StudentProfilePhoto(){
  const {user}=useSession(),me=useResource<Me>('/social/me'),t=useTheme(),{height}=useWindowDimensions();
  const [open,setOpen]=useState(false),[photo,setPhoto]=useState<Awaited<ReturnType<typeof selectSessionPhoto>>>(null),[busy,setBusy]=useState(false),[picking,setPicking]=useState(false),[error,setError]=useState(''),[expanded,setExpanded]=useState(false),[confirmation,setConfirmation]=useState<'discard'|'remove'|null>(null);
  const pending=useRef(false),selected=useRef(false);
  const asset=me.data?.profile?.avatarAssetId??null,current=user?avatarUrl(user.id,asset):null;
  const reset=()=>{setOpen(false);setPhoto(null);setError('');setExpanded(false);setConfirmation(null);};
  const requestClose=()=>{if(pending.current||selected.current)return;if(expanded){setExpanded(false);return;}if(photo){setConfirmation('discard');return;}reset();};
  async function pick(camera=false){
    if(pending.current||selected.current)return;selected.current=true;setPicking(true);setError('');
    try{const value=await selectSessionPhoto(camera);if(value)setPhoto(value);}catch(e){setError(message(e));}finally{selected.current=false;setPicking(false);}
  }
  async function persist(remove=false){
    if(!user||pending.current||selected.current||(!remove&&!photo))return;
    pending.current=true;setBusy(true);setError('');
    try{
      const latest=await api<Me>('/social/me');
      const uploaded=!remove&&photo?await api<{id:string}>('/social/assets','POST',photo):null;
      const next=remove?null:uploaded!.id;
      await api('/social/profile','PUT',{bio:latest.profile?.bio??'',discoverable:latest.profile?.discoverable??false,notificationsEnabled:latest.profile?.notificationsEnabled??true,avatarAssetId:next});
      publishAvatar(user.id,next);await me.reload();reset();
    }catch(e){setConfirmation(null);setError(message(e));}finally{pending.current=false;setBusy(false);}
  }
  const locked=busy||picking,preview=photo?.thumbnail??current;
  // Gallery is the portable web alternative to native camera capture.
  const cameraSupported=Platform.OS!=='web';
  return <StudentIdentity id={user?.id} name={user?.name??''} email={user?.email??''} avatarUrl={current} disabled={me.loading} onEdit={()=>setOpen(true)}>
    <Notice error>{me.error}</Notice>
    {open&&<Dialog title={expanded?'Fotografia do perfil':'Foto do perfil'} onClose={requestClose} closeOnBackdrop compact><View style={{gap:10}}>
      <Notice error>{error}</Notice>
      {expanded?<PrivatePhoto uri={photo?.image??(user?avatarUrl(user.id,asset,true):null)??''} label="Fotografia do perfil ampliada" resizeMode="contain" style={{width:'100%',height:Math.min(440,height*.62)}}/>:<>
        <Pressable accessibilityRole={preview?'button':undefined} accessibilityLabel={preview?'Ampliar foto do perfil':undefined} disabled={!preview||locked} onPress={()=>setExpanded(true)} style={{alignSelf:'center',marginBottom:8,borderRadius:72}}>
          {photo?<PrivatePhoto uri={photo.thumbnail} label="Prévia da foto do perfil" style={{width:140,height:140,borderRadius:70,borderWidth:1,borderColor:t.border}}/>:<UserAvatar user={{id:user?.id,name:user?.name??'',avatarUrl:current}} size={140} label="Prévia da foto do perfil"/>}
        </Pressable>
        {confirmation?<View style={{gap:12}}><Label size={15} bold>{confirmation==='remove'?'Remover foto do perfil?':'Descartar a nova fotografia?'}</Label><Label size={13} muted>{confirmation==='remove'?'Sua foto será desvinculada do perfil. Fotografias de treinos e publicações serão preservadas.':'A fotografia atual será mantida.'}</Label><Button disabled={locked} variant={confirmation==='remove'?'danger':'primary'} onPress={()=>confirmation==='remove'?void persist(true):reset()}>{busy?'Removendo…':confirmation==='remove'?'Confirmar remoção':'Descartar alteração'}</Button><Button disabled={locked} variant="secondary" onPress={()=>setConfirmation(null)}>Continuar editando</Button></View>:<>
          <PhotoAction disabled={locked} icon={<ImageIcon size={18} color={t.text}/>} onPress={()=>void pick()}>Escolher da galeria</PhotoAction>
          {cameraSupported&&<PhotoAction disabled={locked} icon={<Camera size={18} color={t.text}/>} onPress={()=>void pick(true)}>Tirar uma foto</PhotoAction>}
          {!!asset&&<PhotoAction disabled={locked} danger icon={<Trash2 size={18} color={t.accent}/>} onPress={()=>setConfirmation('remove')}>Remover foto</PhotoAction>}
          {!!photo&&<Button disabled={locked} onPress={()=>void persist()}>{busy?'Salvando…':'Salvar'}</Button>}
          {picking&&<Label size={12} muted>Preparando fotografia…</Label>}
        </>}
      </>}
    </View></Dialog>}
  </StudentIdentity>;
}
