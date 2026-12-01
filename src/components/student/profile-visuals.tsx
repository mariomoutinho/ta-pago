import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import Camera from 'lucide-react-native/icons/camera';
import Plus from 'lucide-react-native/icons/plus';
import { UserAvatar } from '@/components/social/avatar';
import Link from 'lucide-react-native/icons/link';
import { Card } from '@/components/personal/ui';
import { Fonts } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useAppColorScheme } from '@/hooks/theme-preference';

export function ProfileGlow() {
  const t = useTheme(), dark = useAppColorScheme() === 'dark';
  return <View pointerEvents="none" accessible={false} style={{ position: 'absolute',top: 0,left: 0,right: 0,height: 180,overflow: 'hidden' }}>
    <Svg width="100%" height="100%" viewBox="0 0 480 180" preserveAspectRatio="none" accessible={false}>
      <Defs><RadialGradient id="profile-halo" cx="100%" cy="6%" r="75%"><Stop offset="0" stopColor={t.brand} stopOpacity={dark ? 0.16 : 0.10} /><Stop offset="1" stopColor={t.brand} stopOpacity="0" /></RadialGradient><LinearGradient id="profile-ray" x1="1" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={t.brand} stopOpacity={dark ? 0.20 : 0.10} /><Stop offset="1" stopColor={t.brand} stopOpacity="0" /></LinearGradient></Defs>
      <Rect width="480" height="180" fill="url(#profile-halo)" /><Path d="M 466 -20 L 490 -20 L 354 116 L 338 116 Z M 294 -28 L 316 -28 L 254 36 L 236 36 Z" fill="url(#profile-ray)" />
    </Svg>
  </View>;
}

export function ProfileCard({ id,children }: { id: string;children: ReactNode }) {
  return <View testID={id}><Card style={{ padding: 16,borderRadius: 14,marginBottom: 0 }}><View style={{ gap: 10 }}>{children}</View></Card></View>;
}

export function StudentIdentity({ id,name,email,avatarUrl,onEdit,disabled,children }: { id?:string;name: string;email: string;avatarUrl?: string|null;onEdit:()=>void;disabled?:boolean;children?: ReactNode }) {
  const t = useTheme();
  return <View testID="student-profile-identity" style={{alignItems:'center',gap:5,paddingVertical:4}}>
    <Pressable accessibilityRole="button" accessibilityLabel={avatarUrl?'Alterar foto do perfil':'Adicionar foto do perfil'} disabled={disabled} onPress={onEdit} style={({pressed})=>({width:112,height:112,marginBottom:4,opacity:pressed?.8:1,borderRadius:56})}>
      <UserAvatar user={{id,name,avatarUrl}} size={112} label={avatarUrl?`Foto de perfil de ${name}`:'Ícone de perfil do aluno'}/>
      <View testID={avatarUrl?'avatar-camera':'avatar-add'} pointerEvents="none" style={{position:'absolute',right:0,bottom:0,width:32,height:32,borderRadius:16,borderWidth:2,borderColor:t.canvas??t.background,backgroundColor:t.primaryAction,alignItems:'center',justifyContent:'center'}}>{avatarUrl?<Camera size={17} color="#fff" strokeWidth={2}/>:<Plus size={19} color="#fff" strokeWidth={2}/>}</View>
    </Pressable>
    <Text style={{fontFamily:Fonts.sans,fontSize:20,lineHeight:26,fontWeight:'700',color:t.text,textAlign:'center',maxWidth:'100%'}}>{name}</Text>
    <Text style={{fontFamily:Fonts.sans,fontSize:12,lineHeight:17,color:t.textSecondary,textAlign:'center',maxWidth:'100%',...{overflowWrap:'anywhere'} as object}}>{email}</Text>
    {children}
  </View>;
}

export function ConnectTeacherButton({ expanded,onPress }: { expanded: boolean;onPress: () => void }) {
  const t = useTheme();
  return <Pressable testID="student-profile-connect" accessibilityRole="button" accessibilityLabel={expanded ? 'Fechar convite' : 'Conectar com outro professor'} aria-expanded={expanded} onPress={onPress} style={({ pressed })=>({ minHeight: 44,paddingHorizontal: 16,paddingVertical: 12,borderRadius: 10,borderWidth: 1,borderColor: t.border,backgroundColor: t.backgroundElement,flexDirection: 'row',alignItems: 'center',justifyContent: 'center',gap: 8,opacity: pressed ? 0.75 : 1 })}><Link size={16} strokeWidth={1.75} color={t.text} /><Text style={{ fontFamily: Fonts.sans,fontWeight: '600',fontSize: 13,color: t.text,flexShrink: 1,textAlign: 'center' }}>{expanded ? 'Fechar convite' : 'Conectar com outro professor'}</Text></Pressable>;
}
