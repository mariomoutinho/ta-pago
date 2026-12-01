import { Pressable, ScrollView, View } from 'react-native';
import Camera from 'lucide-react-native/icons/camera';
import ImagePlus from 'lucide-react-native/icons/image-plus';
import Trash2 from 'lucide-react-native/icons/trash-2';
import ArrowLeft from 'lucide-react-native/icons/arrow-left';
import ArrowRight from 'lucide-react-native/icons/arrow-right';
import { useTheme } from '@/hooks/use-theme';
import { PrivatePhoto } from '@/components/student/private-photo';
import { Button, Label } from '@/components/personal/ui';
import { SOCIAL } from '../../../shared/social';
import { SocialIconButton } from './ui';
import type { selectSessionPhoto } from '@/features/personal/session-photo';
export type DraftPhoto={key:string;uri:string;assetId?:string;sessionPhotoId?:string;payload?:NonNullable<Awaited<ReturnType<typeof selectSessionPhoto>>>};
export function PostMediaEditor({photos,changed,pick,busy}:{photos:DraftPhoto[];changed:(photos:DraftPhoto[])=>void;pick:(camera?:boolean,index?:number)=>void;busy:boolean}){
  const t=useTheme();
  const move=(i:number,offset:number)=>{const result=[...photos];[result[i],result[i+offset]]=[result[i+offset],result[i]];changed(result);};
  return <View style={{gap:8}}>{!!photos[0]&&<View style={{borderRadius:10,overflow:'hidden'}}><Pressable accessibilityRole="button" accessibilityLabel="Substituir fotografia 1" disabled={busy} onPress={()=>pick(false,0)}><PrivatePhoto uri={photos[0].uri} label="Fotografia selecionada 1" style={{width:'100%',aspectRatio:1.9}}/></Pressable><View style={{position:'absolute',top:5,right:5,backgroundColor:'#00000088',borderRadius:22}}><SocialIconButton label="Remover fotografia 1" disabled={busy} onPress={()=>changed(photos.slice(1))}><Trash2 size={19} color="#fff"/></SocialIconButton></View></View>}
    {photos.length>1&&<ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:8}}>{photos.map((p,i)=><View key={p.key} style={{width:112,borderWidth:1,borderColor:t.border,borderRadius:10,padding:4,gap:3}}><Pressable accessibilityRole="button" accessibilityLabel={`Substituir fotografia ${i+1}`} disabled={busy} onPress={()=>pick(false,i)}><PrivatePhoto uri={p.uri} label={`Miniatura selecionada ${i+1}`} style={{width:'100%',height:58,borderRadius:6}}/></Pressable><View style={{flexDirection:'row',justifyContent:'space-between'}}><SocialIconButton label={`Mover fotografia ${i+1} para antes`} disabled={busy||i===0} onPress={()=>move(i,-1)}><ArrowLeft size={14} color={t.text}/></SocialIconButton><SocialIconButton label={`Mover fotografia ${i+1} para depois`} disabled={busy||i===photos.length-1} onPress={()=>move(i,1)}><ArrowRight size={14} color={t.text}/></SocialIconButton></View>{i>0&&<Button variant="secondary" disabled={busy} label={`Remover fotografia ${i+1}`} onPress={()=>changed(photos.filter((_,j)=>i!==j))}>Remover</Button>}</View>)}</ScrollView>}
    {photos.length<SOCIAL.mediaLimit&&<View style={{flexDirection:'row',gap:8}}><Pressable accessibilityRole="button" accessibilityLabel="Adicionar fotografias" disabled={busy} onPress={()=>pick()} style={{flex:1,minHeight:44,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:7,borderWidth:1,borderColor:t.border,borderRadius:9}}><ImagePlus size={18} color={t.text}/><Label size={12}>Escolher foto</Label></Pressable><Pressable accessibilityRole="button" accessibilityLabel="Usar câmera para publicação" disabled={busy} onPress={()=>pick(true)} style={{flex:1,minHeight:44,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:7,borderWidth:1,borderColor:t.border,borderRadius:9}}><Camera size={18} color={t.text}/><Label size={12}>Usar câmera</Label></Pressable></View>}
  </View>;
}
