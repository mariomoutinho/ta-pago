import { memo } from 'react';
import { Platform, Pressable, Text, View, type ViewStyle } from 'react-native';
import { router, usePathname, type Href } from 'expo-router';
import House from 'lucide-react-native/icons/house';
import Dumbbell from 'lucide-react-native/icons/dumbbell';
import UserRound from 'lucide-react-native/icons/user-round';
import Svg, { Defs, LinearGradient, RadialGradient, Stop, Rect, Path } from 'react-native-svg';
import { FocusNavigation } from '@/constants/focus';
import { Fonts } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useThemePreference } from '@/hooks/theme-preference';

const tabs = [{ href: '/', label: 'Início', icon: House }, { href: '/treinos', label: 'Treinos', icon: Dumbbell }, { href: '/perfil', label: 'Perfil', icon: UserRound }];

export const FloatingBottomNavigation = memo(function FloatingBottomNavigation({ bottom, onHeightChange }: {
  bottom: number; onHeightChange: (height: number) => void;
}) {
  const t = useTheme(), { scheme } = useThemePreference(), path = usePathname();
  const webGlass = Platform.OS === 'web' ? {
    backdropFilter: 'blur(18px) saturate(125%)', WebkitBackdropFilter: 'blur(18px) saturate(125%)',
  } as ViewStyle : undefined;
  return <View testID="floating-bottom-navigation" accessibilityRole="tablist" accessibilityLabel="Navegação do aluno"
    onLayout={event => onHeightChange(Math.ceil(event.nativeEvent.layout.height))}
    style={[{
      position: 'absolute', left: FocusNavigation.margin, right: FocusNavigation.margin, bottom,
      minHeight: FocusNavigation.height, borderRadius: FocusNavigation.radius, borderWidth: 1,
      borderColor: `${t.controlBorder}70`, backgroundColor: `${t.background}${Platform.OS === 'web' ? 'EE' : 'F2'}`,
      boxShadow: `0px 6px 22px ${t.shadow}, 0px 5px 16px ${t.brand}14`, overflow: 'hidden', zIndex: 10,
      flexDirection: 'row', alignItems: 'stretch', paddingHorizontal: 8, paddingVertical: 6,
    }, webGlass]}>
    <View pointerEvents="none" accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ position: 'absolute', inset: 0 }}>
      <Svg width="100%" height="100%" viewBox="0 0 360 64" preserveAspectRatio="none">
        <Defs>
          <RadialGradient id="navigation-halo" cx="18%" cy="100%" rx="65%" ry="110%">
            <Stop offset="0" stopColor={t.brand} stopOpacity={scheme === 'dark' ? .1 : .06} />
            <Stop offset=".6" stopColor={t.brand} stopOpacity={.02} />
            <Stop offset="1" stopColor={t.brand} stopOpacity={0} />
          </RadialGradient>
          <LinearGradient id="navigation-rim" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={t.brand} stopOpacity={0} />
            <Stop offset=".6" stopColor={t.brand} stopOpacity={.08} />
            <Stop offset="1" stopColor={t.brand} stopOpacity={scheme === 'dark' ? .65 : .4} />
          </LinearGradient>
        </Defs>
        <Rect width="360" height="64" rx="32" fill="url(#navigation-halo)" />
        <Path d="M 2 38 C 4 54 16 61 34 61 L 326 61 C 344 61 356 54 358 38" fill="none" stroke="url(#navigation-rim)" strokeWidth="6" opacity=".13" />
        <Path d="M 1 30 C 1 49 12 63 33 63 L 327 63 C 348 63 359 49 359 30" fill="none" stroke="url(#navigation-rim)" strokeWidth="1.4" />
      </Svg>
    </View>
    {tabs.map(({ href, label, icon: Icon }) => {
      const active = href === '/' ? path === '/' || path.startsWith('/social') : href === '/perfil' ? path === '/perfil' || path.startsWith('/acompanhamento') || path.startsWith('/grupos') : path.startsWith(href);
      const color = active ? t.accent : t.textSecondary;
      return <Pressable key={href} accessibilityRole="tab" accessibilityLabel={label} aria-selected={active} accessibilityState={{ selected: active }}
        onPress={() => router.push(href as Href)}
        {...(Platform.OS === 'web' ? { dataSet: { floatingNavigationTab: 'true' } } : {})}
        style={({ pressed }) => ({ flex: 1, minWidth: 48, minHeight: 50, alignItems: 'center', justifyContent: 'center', gap: 4, borderRadius: 25, opacity: pressed ? .65 : 1 })}>
        <Icon size={22} strokeWidth={1.75} color={color} />
        <Text style={{ fontFamily: Fonts.sans, fontSize: 11, lineHeight: 14, color, fontWeight: active ? '600' : '400' }}>{label}</Text>
      </Pressable>;
    })}
  </View>;
});
