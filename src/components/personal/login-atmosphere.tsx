import { useId } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, RadialGradient, Stop, Path, Rect, Filter, FeGaussianBlur, G } from 'react-native-svg';
import { useTheme } from '@/hooks/use-theme';
import { LoginVisual } from '@/constants/login';

export function LoginAtmosphere({ compact }: { compact: boolean }) {
  const t = useTheme(), id = 'login-' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const paths = compact ? ['M -60 200 C170 -25 330 195 650 -25', 'M80 80 C270 30 450 140 690 310', 'M-80 950 C160 735 300 830 680 900'] : ['M450 255 C760 30 1030 225 1320 -15', 'M480 230 C820 0 1120 125 1540 310', 'M-30 855 C180 690 420 710 650 800'];
  return <View testID="login-atmosphere" pointerEvents="none" accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
    <Svg width="100%" height="100%" viewBox={compact ? '0 0 600 1000' : '0 0 1648 928'} preserveAspectRatio="none" aria-hidden>
      <Defs>
        <LinearGradient id={id + '-upper'} x1="20%" y1="30%" x2="100%" y2="0%"><Stop offset="0" stopColor={t.brand} stopOpacity="0"/><Stop offset=".28" stopColor={t.brand} stopOpacity=".12"/><Stop offset=".58" stopColor={t.brand} stopOpacity=".7"/><Stop offset=".78" stopColor={t.warning} stopOpacity="1"/><Stop offset=".88" stopColor={t.onPrimary} stopOpacity=".85"/><Stop offset="1" stopColor={t.brand} stopOpacity=".35"/></LinearGradient>
        <LinearGradient id={id + '-lower'} x1="0%" y1="100%" x2="100%" y2="65%"><Stop offset="0" stopColor={t.accent} stopOpacity=".9"/><Stop offset=".15" stopColor={t.onPrimary}/><Stop offset=".4" stopColor={t.brand} stopOpacity=".8"/><Stop offset=".75" stopColor={t.brand} stopOpacity=".1"/><Stop offset="1" stopColor={t.brand} stopOpacity="0"/></LinearGradient>
        <RadialGradient id={id + '-top'} cx="82%" cy="12%" rx="45%" ry="50%"><Stop stopColor={t.brand} stopOpacity={LoginVisual.atmosphereOpacity}/><Stop offset="1" stopColor={t.brand} stopOpacity="0"/></RadialGradient>
        <RadialGradient id={id + '-bottom'} cx="8%" cy="96%" rx="40%" ry="38%"><Stop stopColor={t.brand} stopOpacity=".16"/><Stop offset="1" stopColor={t.brand} stopOpacity="0"/></RadialGradient>
        <Filter id={id + '-wide'} x="-50%" y="-150%" width="200%" height="400%"><FeGaussianBlur stdDeviation="22"/></Filter>
        <Filter id={id + '-near'} x="-30%" y="-100%" width="160%" height="300%"><FeGaussianBlur stdDeviation="4"/></Filter>
      </Defs>
      <Rect width="100%" height="100%" fill={`url(#${id}-top)`}/><Rect width="100%" height="100%" fill={`url(#${id}-bottom)`}/>
      {paths.map((d, index) => <G key={d} fill="none" stroke={`url(#${id}-${index === 2 ? 'lower' : 'upper'})`}>
        <Path d={d} strokeWidth={index === 2 ? 40 : 32} opacity=".22" filter={Platform.OS === 'web' ? `url(#${id}-wide)` : undefined}/>
        <Path d={d} strokeWidth="7" opacity=".65" filter={Platform.OS === 'web' ? `url(#${id}-near)` : undefined}/>
        <Path d={d} strokeWidth={index === 1 ? 1.4 : 1.8}/>
      </G>)}
    </Svg>
  </View>;
}
