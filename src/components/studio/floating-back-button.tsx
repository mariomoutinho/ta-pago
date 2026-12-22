import { useEffect, useState } from 'react';
import { Keyboard, Platform, Pressable, Text, View, useWindowDimensions, type ViewStyle } from 'react-native';
import ArrowLeft from 'lucide-react-native/icons/arrow-left';
import Svg, { Defs, LinearGradient, RadialGradient, Stop, Rect, Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PageFloating } from '@/components/personal/shell';
import { useTheme } from '@/hooks/use-theme';
import { useThemePreference } from '@/hooks/theme-preference';
import { FloatingBack } from '@/constants/focus';
import { Fonts } from '@/constants/theme';
import { studioWebProps } from './controls';

export function FloatingBackButton({ label, onPress, disabled = false, priority = 10, placement = 'bottom' }: { label: string; onPress: () => void; disabled?: boolean; priority?: number; placement?: 'top' | 'bottom' }) {
  const t = useTheme(), { scheme } = useThemePreference(), { width } = useWindowDimensions(), insets = useSafeAreaInsets();
  const mobile = width < 1000, dark = scheme === 'dark', margin = mobile ? FloatingBack.mobileMargin : FloatingBack.desktopMargin;
  const [keyboard, setKeyboard] = useState(false), [hover, setHover] = useState(false), [focus, setFocus] = useState(false);
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setKeyboard(true)), hide = Keyboard.addListener('keyboardDidHide', () => setKeyboard(false));
    const viewport = typeof window !== 'undefined' ? window.visualViewport : null;
    const resized = () => { if (viewport) setKeyboard(window.innerHeight - viewport.height > 140); };
    viewport?.addEventListener('resize', resized);
    return () => { show.remove(); hide.remove(); viewport?.removeEventListener('resize', resized); };
  }, []);
  return <PageFloating priority={priority} reserveTop={placement === 'top' && !keyboard ? (mobile ? FloatingBack.mobileHeight : FloatingBack.desktopHeight) + margin * 2 + insets.top : 0}><View pointerEvents="box-none" style={{ position: 'absolute', left: Math.max(margin, insets.left), ...(placement === 'top' ? { top: margin + insets.top } : { bottom: margin + insets.bottom }), zIndex: FloatingBack.layer, display: keyboard ? 'none' : 'flex', maxWidth: width - margin * 2 }}>
    <View pointerEvents="none" style={{ position: 'absolute', left: '10%', right: '10%', bottom: -10, height: 24, borderRadius: FloatingBack.radius, opacity: FloatingBack.haloOpacity[scheme], ...(Platform.OS === 'web' ? { backgroundImage: `radial-gradient(ellipse, ${t.brand}A0, ${t.brand}20 50%, transparent 78%)`, filter: 'blur(8px)' } as ViewStyle : { backgroundColor: `${t.brand}45`, boxShadow: `0 4px 18px ${t.brand}60` }) }} />
    <Pressable {...studioWebProps} testID="floating-back-button" accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress} onHoverIn={() => setHover(true)} onHoverOut={() => setHover(false)} onFocus={() => setFocus(true)} onBlur={() => setFocus(false)}
      style={({ pressed }) => ({ minHeight: mobile ? FloatingBack.mobileHeight : FloatingBack.desktopHeight, paddingHorizontal: mobile ? 22 : 30, borderRadius: FloatingBack.radius, borderWidth: 1, borderColor: focus ? t.focusRing : `${t.accent}65`, backgroundColor: `${t.background}${Platform.OS === 'web' ? 'F2' : 'FA'}`, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, opacity: disabled ? .5 : 1, transform: [{ translateY: pressed ? 1 : hover ? -2 : 0 }], boxShadow: `0 14px 30px ${t.overlay}, 0 6px 16px ${t.brand}${dark ? '28' : '16'}, inset 0 1px 0 ${t.text}12, inset 0 -8px 18px ${t.brand}${dark ? '24' : '12'}`, ...(Platform.OS === 'web' ? { backdropFilter: `blur(${FloatingBack.blur}px) saturate(120%)`, WebkitBackdropFilter: `blur(${FloatingBack.blur}px) saturate(120%)`, backgroundImage: `radial-gradient(ellipse at 50% 120%, ${t.brand}${dark ? '42' : '22'}, transparent 75%), linear-gradient(180deg, ${t.backgroundElement}E8, ${t.background}F0)`, outline: focus ? `2px solid ${t.focusRing}` : undefined, outlineOffset: 4 } as ViewStyle : {}) })}>
      <View pointerEvents="none" style={{ position: 'absolute', inset: -1, borderRadius: FloatingBack.radius, overflow: 'hidden' }}>
        <Svg width="100%" height="100%" viewBox="0 0 240 60" preserveAspectRatio="none"><Defs>
          <LinearGradient id="floating-back-rim" x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor={t.accent} stopOpacity=".9"/><Stop offset=".3" stopColor={t.brand} stopOpacity=".15"/><Stop offset=".6" stopColor={t.brand} stopOpacity=".08"/><Stop offset="1" stopColor={t.accent} stopOpacity=".95"/></LinearGradient>
          <RadialGradient id="floating-back-inner" cx="50%" cy="110%" rx="65%" ry="100%"><Stop offset="0" stopColor={t.brand} stopOpacity={dark ? .28 : .14}/><Stop offset="1" stopColor={t.brand} stopOpacity="0"/></RadialGradient>
        </Defs><Rect x=".6" y=".6" width="238.8" height="58.8" rx="30" fill="url(#floating-back-inner)" stroke="url(#floating-back-rim)" strokeWidth="1.2"/><Path d="M8 43 C12 55 22 59 40 59 L200 59 C218 59 228 55 232 43" fill="none" stroke={t.accent} strokeWidth="1.5" opacity={dark ? .85 : .5}/></Svg>
      </View>
      <ArrowLeft size={20} strokeWidth={1.75} color={t.text}/><Text style={{ fontFamily: Fonts.sans, color: t.text, fontSize: 14, fontWeight: '600' }}>{label}</Text>
    </Pressable>
  </View></PageFloating>;
}
