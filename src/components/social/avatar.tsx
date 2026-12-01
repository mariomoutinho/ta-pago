import { View } from 'react-native';
import UserRound from 'lucide-react-native/icons/user-round';
import { useTheme } from '@/hooks/use-theme';
import { useAvatar } from '@/features/personal/avatar-state';
import { PrivatePhoto } from '@/components/student/private-photo';

export function UserAvatar({user,size=36,label}:{user:{id?:string;name:string;avatarUrl?:string|null};size?:number;label?:string}){
  const t=useTheme(),uri=useAvatar(user);
  const style={width:size,height:size,borderRadius:size/2,borderWidth:1,borderColor:t.border};
  return uri?<PrivatePhoto uri={uri} label={label??`Avatar de ${user.name}`} style={style}/>:<View accessibilityRole="image" accessibilityLabel={label??`Avatar de ${user.name}`} style={[style,{backgroundColor:t.backgroundElement,alignItems:'center',justifyContent:'center'}]}><UserRound size={Math.round(size*.48)} color={t.textSecondary} strokeWidth={1.5}/></View>;
}
