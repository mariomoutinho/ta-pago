import { useState, type ReactNode } from 'react';
import { Platform, Pressable, Text, View, type ViewStyle } from 'react-native';
import Check from 'lucide-react-native/icons/check';
import X from 'lucide-react-native/icons/x';
import ChevronDown from 'lucide-react-native/icons/chevron-down';
import { useTheme } from '@/hooks/use-theme';
import { Fonts } from '@/constants/theme';
import { LoginVisual } from '@/constants/login';
import { studioWebProps } from '../studio/controls';
import { Label } from './ui';

export function LoginButton({ children, onPress, disabled = false, secondary = false }: { children: string; onPress: () => void; disabled?: boolean; secondary?: boolean }) {
  const t = useTheme(), [focused, setFocused] = useState(false), [hovered, setHovered] = useState(false);
  const web = Platform.OS === 'web' ? { backgroundImage: secondary ? `linear-gradient(130deg, ${t.brand}10, transparent 70%)` : `linear-gradient(180deg, ${hovered ? t.primaryHover : t.primaryAction}, ${t.primaryHover})` } as ViewStyle : {};
  return <Pressable {...studioWebProps} accessibilityRole="button" accessibilityLabel={children} disabled={disabled} accessibilityState={{ disabled }} onPress={onPress} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} onHoverIn={() => setHovered(true)} onHoverOut={() => setHovered(false)} style={({ pressed }) => ({ minHeight: LoginVisual.buttonHeight, borderRadius: LoginVisual.fieldRadius, padding: 12, borderWidth: 1, borderColor: focused ? t.focusRing : secondary ? t.controlBorder : t.accent, backgroundColor: secondary ? t.backgroundElement : t.primaryAction, ...web, boxShadow: secondary ? `inset 0 1px 0 ${t.text}0b` : `inset 0 1px 1px ${t.warning}70, 0 5px 20px ${t.brand}22`, opacity: disabled ? .6 : pressed ? .8 : 1, alignItems: 'center', justifyContent: 'center' })}>
    <Text style={{ fontFamily: Fonts.sans, fontSize: 15, fontWeight: '700', color: secondary ? t.text : t.onPrimary }}>{children}</Text>
  </Pressable>;
}

export function RememberLogin({ checked, disabled, change }: { checked: boolean; disabled: boolean; change: () => void }) {
  const t = useTheme();
  return <Pressable {...studioWebProps} accessibilityRole="checkbox" accessibilityLabel="Lembrar e-mail e senha" accessibilityState={{ checked, disabled }} disabled={disabled} onPress={change} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44, alignSelf: 'flex-start' }}>
    <View style={{ width: 23, height: 23, borderRadius: 6, borderWidth: 1, borderColor: checked ? t.accent : t.controlBorder, backgroundColor: checked ? t.primaryAction : t.backgroundElement, alignItems: 'center', justifyContent: 'center', boxShadow: checked ? `inset 0 1px 1px ${t.warning}80, 0 2px 10px ${t.brand}12` : undefined }}>{checked && <Check size={17} color={t.onPrimary} strokeWidth={2.5}/>}</View><Label size={13}>Lembrar e-mail e senha</Label>
  </Pressable>;
}

export function RememberedAccounts({ accounts, busy, select, forget }: { accounts: string[]; busy: boolean; select: (email: string) => void; forget: (email: string) => void }) {
  const t = useTheme(), [expanded, setExpanded] = useState(false);
  return <View style={{ gap: 5, marginBottom: 14 }}><Label size={11} muted>Contas lembradas neste dispositivo</Label>
    {accounts.length > 1 && <Pressable {...studioWebProps} accessibilityRole="button" accessibilityLabel="Selecionar conta lembrada" aria-expanded={expanded} disabled={busy} onPress={() => setExpanded(value => !value)} style={{ minHeight: 44, borderRadius: 10, borderWidth: 1, borderColor: t.controlBorder, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><Label size={12}>{accounts.length} contas disponíveis</Label><ChevronDown size={17} color={t.textSecondary}/></Pressable>}
    {(accounts.length === 1 || expanded) && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{accounts.map(account => <View key={account} style={{ flexDirection: 'row', maxWidth: '100%', alignItems: 'center', borderRadius: 10, borderWidth: 1, borderColor: t.border, backgroundColor: t.backgroundElement }}>
      <Pressable {...studioWebProps} accessibilityRole="button" accessibilityLabel={'Usar acesso ' + account} disabled={busy} onPress={() => { select(account); setExpanded(false); }} style={{ minHeight: 44, minWidth: 0, flexShrink: 1, justifyContent: 'center', paddingLeft: 12, paddingRight: 4 }}><Text numberOfLines={1} style={{ fontFamily: Fonts.sans, color: t.textSecondary, fontSize: 12 }}>{account}</Text></Pressable>
      <Pressable {...studioWebProps} accessibilityRole="button" accessibilityLabel={'Esquecer e-mail ' + account} disabled={busy} onPress={() => forget(account)} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}><X size={15} color={t.textSecondary}/></Pressable>
    </View>)}</View>}
  </View>;
}

export function LoginHelp({ children }: { children: ReactNode }) {
  return <View style={{ marginBottom: 8 }}><Label size={11} muted>{children}</Label></View>;
}
