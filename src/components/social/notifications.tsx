import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { router, type Href } from 'expo-router';
import { Button, Label, Notice } from '@/components/personal/ui';
import { useTheme } from '@/hooks/use-theme';
import { useResource } from '@/features/personal/use-resource';
import { api, message } from '@/features/personal/api';
import type { SocialNotification } from '../../../shared/social';
import { SocialAvatar } from './ui';
export type SocialNews={items:SocialNotification[];unreadCount:number};
export function SocialNotificationList({resource,close}:{resource:ReturnType<typeof useResource<SocialNews>>;close:()=>void}){
  const t=useTheme(),[failure,setFailure]=useState('');
  async function read(ids:string[],then?:()=>void){setFailure('');try{await api('/social/notifications/read','POST',{ids});await resource.reload();then?.();}catch(e){setFailure(message(e));}}
  return <View style={{gap:10}}><View style={{flexDirection:'row',alignItems:'center',gap:8}}><View style={{flex:1}}><Label bold>Comunidade Tá Pago</Label><Label size={11} muted>{resource.data?.unreadCount??0} não lidas</Label></View>{!!resource.data?.unreadCount&&<Button variant="secondary" onPress={()=>void read(resource.data?.items.filter(n=>!n.readAt).map(n=>n.id)??[])}>Marcar como lidas</Button>}</View><Notice error>{failure||resource.error}</Notice>{resource.loading&&!resource.data?<Label muted>Carregando notificações…</Label>:resource.error?<Button onPress={()=>void resource.reload()}>Tentar novamente</Button>:!resource.data?.items.length?<Label size={12} muted>Você ainda não recebeu notificações sociais.</Label>:resource.data.items.map(n=><Pressable key={n.id} accessibilityRole="button" accessibilityLabel={n.content} onPress={()=>void read([n.id],()=>{close();router.push((/^\/social\/(?:amigos|comentarios\?publicacao=[a-zA-Z0-9_-]+)$/.test(n.url)?n.url:'/social/amigos') as Href);})} style={{flexDirection:'row',alignItems:'center',gap:10,minHeight:64,padding:10,borderWidth:1,borderColor:n.readAt?t.border:t.accent,borderRadius:12,backgroundColor:n.readAt?t.backgroundElement:t.accentSoft}}><SocialAvatar user={n.actor} size={30}/><View style={{flex:1}}><Label size={12}>{n.content}</Label><Label size={10} muted>{new Date(n.createdAt).toLocaleDateString('pt-BR')}</Label></View>{!n.readAt&&<View style={{width:7,height:7,borderRadius:4,backgroundColor:t.primaryAction}}/>}</Pressable>)}</View>;
}
