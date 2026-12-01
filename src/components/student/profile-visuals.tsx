import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import UserRound from 'lucide-react-native/icons/user-round';
import { PrivatePhoto } from './private-photo';
import Link from 'lucide-react-native/icons/link';
import { Card, Label } from '@/components/personal/ui';
import { Fonts } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useAppColorScheme } from '@/hooks/theme-preference';

export function ProfileGlow() {
  const t = useTheme(), dark = useAppColorScheme() === 'dark';
  return <View pointerEvents="none" accessible={false} style={{ position: 'absolute',top: 0,left: 0,right: 0,height: 180,overflow: 'hidden' }}>
    <Svg width="100%" height="100%" viewBox="0 0 480 180" preserveAspectRatio="none" accessible={false}>
      <Defs><RadialGradient id="profile-halo" cx="100%" cy="6%" r="75%"><Stop offset="0" stopColor={t.accent} stopOpacity={dark ? 0.16 : 0.10} /><Stop offset="1" stopColor={t.accent} stopOpacity="0" /></RadialGradient><LinearGradient id="profile-ray" x1="1" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={t.accent} stopOpacity={dark ? 0.20 : 0.10} /><Stop offset="1" stopColor={t.accent} stopOpacity="0" /></LinearGradient></Defs>
      <Rect width="480" height="180" fill="url(#profile-halo)" /><Path d="M 466 -20 L 490 -20 L 354 116 L 338 116 Z M 294 -28 L 316 -28 L 254 36 L 236 36 Z" fill="url(#profile-ray)" />
    </Svg>
  </View>;
}

export function ProfileCard({ id,children }: { id: string;children: ReactNode }) {
  return <View testID={id}><Card style={{ padding: 16,borderRadius: 14,marginBottom: 0 }}><View style={{ gap: 10 }}>{children}</View></Card></View>;
}

export function StudentIdentity({ name,email,avatarUrl,children }: { name: string;email: string;avatarUrl?: string|null;children?: ReactNode }) {
  const t = useTheme();
  return <ProfileCard id="student-profile-identity"><View style={{ flexDirection: 'row',alignItems: 'center',gap: 14 }}>
    {avatarUrl ? <PrivatePhoto uri={avatarUrl} label={`Foto de perfil de ${name}`} style={{width:64,height:64,borderRadius:32}}/> : <View accessibilityRole="image" accessibilityLabel="Ícone de perfil do aluno" style={{ width: 48,height: 48,borderRadius: 14,overflow: 'hidden',alignItems: 'center',justifyContent: 'center',backgroundColor: t.accentSoft }}>
      <Svg width="48" height="48" style={{ position: 'absolute',zIndex: 0 }} accessible={false}><Defs><LinearGradient id="profile-avatar" x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor={t.accent} stopOpacity="0.7" /><Stop offset="1" stopColor={t.accentSoft} /></LinearGradient></Defs><Rect width="48" height="48" rx="14" fill="url(#profile-avatar)" /></Svg><View style={{ zIndex: 1 }}><UserRound size={25} strokeWidth={1.5} color={t.text} stroke={t.text} /></View>
    </View>}
    <View style={{ flex: 1,minWidth: 0,borderLeftWidth: 1,borderColor: t.border,paddingLeft: 14,gap: 2 }}><Text style={{ fontFamily: Fonts.sans,fontSize: 18,lineHeight: 24,fontWeight: '700',color: t.text,flexShrink: 1 }}>{name}</Text><Label size={12} muted>{email}</Label></View>
  </View>{children}</ProfileCard>;
}

export function ConnectTeacherButton({ expanded,onPress }: { expanded: boolean;onPress: () => void }) {
  const t = useTheme();
  return <Pressable testID="student-profile-connect" accessibilityRole="button" accessibilityLabel={expanded ? 'Fechar convite' : 'Conectar com outro professor'} aria-expanded={expanded} onPress={onPress} style={({ pressed })=>({ minHeight: 44,paddingHorizontal: 16,paddingVertical: 12,borderRadius: 10,borderWidth: 1,borderColor: t.border,backgroundColor: t.backgroundElement,flexDirection: 'row',alignItems: 'center',justifyContent: 'center',gap: 8,opacity: pressed ? 0.75 : 1 })}><Link size={16} strokeWidth={1.75} color={t.text} /><Text style={{ fontFamily: Fonts.sans,fontWeight: '600',fontSize: 13,color: t.text,flexShrink: 1,textAlign: 'center' }}>{expanded ? 'Fechar convite' : 'Conectar com outro professor'}</Text></Pressable>;
}
