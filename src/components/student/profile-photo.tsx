import { useState } from 'react';
import { View } from 'react-native';
import { useSession } from '@/features/personal/auth';
import { api, message } from '@/features/personal/api';
import { useResource } from '@/features/personal/use-resource';
import { selectSessionPhoto } from '@/features/personal/session-photo';
import { Button, Dialog, Label, Notice } from '@/components/personal/ui';
import { StudentIdentity } from './profile-visuals';
import { PrivatePhoto } from './private-photo';

type Profile = {bio:string;discoverable:boolean;notificationsEnabled:boolean;avatarAssetId:string|null};
type Me = {profile:Profile|null};
export function StudentProfilePhoto(){
  const {user}=useSession(),me=useResource<Me>('/social/me');
  const [open,setOpen]=useState(false),[photo,setPhoto]=useState<Awaited<ReturnType<typeof selectSessionPhoto>>>(null),[remove,setRemove]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[saved,setSaved]=useState(false);
  const asset=me.data?.profile?.avatarAssetId;
  const current=asset&&user?`/api/social/users/${user.id}/avatar?v=${encodeURIComponent(asset)}`:null;
  const preview=remove?null:photo?.thumbnail??current;
  const close=()=>{if(!busy){setOpen(false);setPhoto(null);setRemove(false);setError('');}};
  async function save(){
    setBusy(true);setError('');
    try{
      // Read the current preferences so changing a photo never resets them.
      const latest=await api<Me>('/social/me');
      const uploaded=photo?await api<{id:string}>('/social/assets','POST',photo):null;
      await api('/social/profile','PUT',{bio:latest.profile?.bio??'',discoverable:latest.profile?.discoverable??false,notificationsEnabled:latest.profile?.notificationsEnabled??true,avatarAssetId:remove?null:uploaded?.id??asset??null});
      await me.reload();setOpen(false);setPhoto(null);setRemove(false);setSaved(true);
    }catch(e){setError(message(e));}finally{setBusy(false);}
  }
  return <StudentIdentity name={user?.name??''} email={user?.email??''} avatarUrl={current}>
    <Button variant="secondary" disabled={me.loading} onPress={()=>{setSaved(false);setOpen(true);}}>{asset?'Alterar foto do perfil':'Adicionar foto do perfil'}</Button>
    <Notice error>{me.error}</Notice>{saved&&<Label size={12}>Foto do perfil atualizada.</Label>}
    {open&&<Dialog title="Foto do perfil" onClose={close} closeOnBackdrop><View style={{gap:12}}>
      <Notice error>{error}</Notice>
      {preview?<PrivatePhoto uri={preview} label="Prévia da foto do perfil" style={{width:144,height:144,borderRadius:72,alignSelf:'center'}}/>:<Label muted>Nenhuma foto de perfil selecionada.</Label>}
      <Button variant="secondary" disabled={busy} onPress={async()=>{setError('');try{const selected=await selectSessionPhoto();if(selected){setPhoto(selected);setRemove(false);}}catch(e){setError(message(e));}}}>Escolher fotografia</Button>
      {(asset||photo)&&!remove&&<Button variant="secondary" disabled={busy} onPress={()=>{setPhoto(null);setRemove(true);}}>Remover foto do perfil</Button>}
      <Button disabled={busy||(!photo&&!remove)} onPress={()=>void save()}>{busy?'Salvando foto…':'Salvar foto do perfil'}</Button>
      <Button variant="secondary" disabled={busy} onPress={close}>Cancelar</Button>
    </View></Dialog>}
  </StudentIdentity>;
}
