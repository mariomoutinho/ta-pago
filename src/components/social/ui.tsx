import type { ReactNode } from 'react';
import { Platform, Pressable, Switch, Text, View, type ViewStyle, type SwitchProps } from 'react-native';
import { router } from 'expo-router';
import ArrowLeft from 'lucide-react-native/icons/arrow-left';
import ChevronDown from 'lucide-react-native/icons/chevron-down';
import { Label, Dialog } from '@/components/personal/ui';
import { PrivatePhoto } from '@/components/student/private-photo';
import { useTheme } from '@/hooks/use-theme';
import { Fonts } from '@/constants/theme';
import type { SocialUser } from '../../../shared/social';
import { useState } from 'react';

export const requestKey = (prefix: string) => `${prefix}:${Date.now()}:${Math.random().toString(36).slice(2)}`;
export function SocialSwitch(props: SwitchProps) { return <Switch {...props} thumbColor="#fff" {...(Platform.OS==='web'?{activeThumbColor:'#fff'}:{})}/>; }
export function elapsed(value: string, now: number) { const seconds = Math.max(0, Math.floor((now - +new Date(value)) / 1000)); if (seconds < 60) return 'Agora'; const n = seconds < 3600 ? Math.floor(seconds / 60) : seconds < 86400 ? Math.floor(seconds / 3600) : Math.floor(seconds / 86400); const unit = seconds < 3600 ? 'minuto' : seconds < 86400 ? 'hora' : 'dia'; return `Há ${n} ${unit}${n > 1 ? 's' : ''}`; }
export function SocialAvatar({ user, size = 36, onPress }: { user: Pick<SocialUser, 'name' | 'avatarUrl'>; size?: number; onPress?: () => void }) {
  const t = useTheme();
  const body = user.avatarUrl ? <PrivatePhoto uri={user.avatarUrl} label={`Avatar de ${user.name}`} style={{ width: size, height: size, borderRadius: size / 2 }} /> : <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: t.accentSoft, alignItems: 'center', justifyContent: 'center' }}><Label size={Math.round(size * .43)} bold>{user.name.trim().slice(0, 1).toUpperCase() || 'T'}</Label></View>;
  return onPress ? <Pressable accessibilityRole="button" accessibilityLabel={`Ver perfil de ${user.name}`} onPress={onPress} style={{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}>{body}</Pressable> : body;
}
export function SocialCard({ children, style, testID }: { children: ReactNode; style?: ViewStyle; testID?: string }) { const t = useTheme(); return <View testID={testID} style={[{ borderRadius: 14, borderWidth: 1, borderColor: t.border, backgroundColor: t.backgroundElement, padding: 12, gap: 10 }, style]}>{children}</View>; }
export function SocialIconButton({ label, onPress, children, active = false, disabled = false }: { label: string; onPress: () => void; children: ReactNode; active?: boolean; disabled?: boolean }) { const t = useTheme(); return <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress} style={({ pressed }) => ({ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 10, backgroundColor: active ? t.accentSoft : 'transparent', opacity: disabled ? .45 : pressed ? .65 : 1 })}>{children}</Pressable>; }
export function SocialHeading({ title }: { title: string }) { const t = useTheme(); return <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center', marginBottom: 14 }}><SocialIconButton label="Voltar" onPress={() => router.canGoBack() ? router.back() : router.replace('/')}><ArrowLeft size={21} color={t.text} /></SocialIconButton><Text accessibilityRole="header" style={{ fontFamily: Fonts.sans, fontSize: 21, fontWeight: '700', color: t.text, flex: 1 }}>{title}</Text></View>; }
export function SocialSelect({ label, value, options, onChange, disabled = false, icon }: { label: string; value: string; options: { value: string; label: string }[]; onChange: (value: string) => void; disabled?: boolean; icon?: ReactNode }) {
  const t = useTheme(), [open, setOpen] = useState(false);
  return <><Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${options.find(v => v.value === value)?.label ?? 'Selecionar'}`} disabled={disabled} onPress={() => setOpen(true)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderColor: t.border, borderRadius: 10, backgroundColor: t.backgroundElement, paddingHorizontal: 12, minHeight: 48, opacity: disabled ? .65 : 1 }}>{icon}<View style={{ flex: 1 }}><Label size={10} muted>{label}</Label><Label size={13} bold>{options.find(v => v.value === value)?.label ?? 'Selecionar'}</Label></View><ChevronDown size={17} color={t.textSecondary} /></Pressable>{open && <Dialog title={label} onClose={() => setOpen(false)} closeOnBackdrop><View style={{ gap: 4 }}>{options.map(o => <Pressable key={o.value} accessibilityRole="radio" accessibilityLabel={o.label} accessibilityState={{ checked: value === o.value }} onPress={() => { onChange(o.value); setOpen(false); }} style={{ minHeight: 44, justifyContent: 'center', padding: 10, borderRadius: 8, backgroundColor: value === o.value ? t.accentSoft : t.background }}><Label size={13} bold={value === o.value}>{o.label}</Label></Pressable>)}</View></Dialog>}</>;
}
