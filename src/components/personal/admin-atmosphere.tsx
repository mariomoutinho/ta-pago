import { useId, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, RadialGradient, Stop, Path, Rect, Filter, FeGaussianBlur, G } from 'react-native-svg';
import { useTheme } from '@/hooks/use-theme';

/** Arte estática, sem eventos, com IDs isolados por instância. */
export function AdminAtmosphere() {
  const t = useTheme(), id = 'admin-' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const paths = ['M 310 110 C 590 24 760 165 1020 -65', 'M 400 92 C 640 38 850 155 1190 246'];
  return <View pointerEvents="none" accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}>
    <Svg width="100%" height="310" viewBox="0 0 1100 310" preserveAspectRatio="none" aria-hidden>
      <Defs>
        <LinearGradient id={id + '-line'} x1="310" y1="100" x2="1100" y2="40" gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor={t.brand} stopOpacity="0"/><Stop offset=".28" stopColor={t.brand} stopOpacity=".08"/><Stop offset=".58" stopColor={t.brand} stopOpacity=".7"/><Stop offset=".72" stopColor={t.warning} stopOpacity=".95"/><Stop offset=".85" stopColor={t.brand} stopOpacity=".55"/><Stop offset="1" stopColor={t.brand} stopOpacity="0"/>
        </LinearGradient>
        <RadialGradient id={id + '-ambient'} cx="76%" cy="24%" rx="52%" ry="55%"><Stop offset="0" stopColor={t.brand} stopOpacity=".12"/><Stop offset="1" stopColor={t.brand} stopOpacity="0"/></RadialGradient>
        <Filter id={id + '-wide'} x="-40%" y="-150%" width="200%" height="400%"><FeGaussianBlur stdDeviation="17"/></Filter>
        <Filter id={id + '-near'} x="-30%" y="-100%" width="180%" height="300%"><FeGaussianBlur stdDeviation="3"/></Filter>
      </Defs>
      <Rect width="1100" height="310" fill={`url(#${id}-ambient)`}/>
      {paths.map(d => <G key={d} fill="none" stroke={`url(#${id}-line)`}>
        <Path d={d} strokeWidth="25" opacity=".17" filter={Platform.OS === 'web' ? `url(#${id}-wide)` : undefined}/>
        <Path d={d} strokeWidth="5" opacity=".5" filter={Platform.OS === 'web' ? `url(#${id}-near)` : undefined}/>
        <Path d={d} strokeWidth="1.2"/>
      </G>)}
    </Svg>
  </View>;
}

/** Reflexo descontínuo acompanha os cantos, sem máscara CSS nem captura de cliques. */
export function AdminSurfaceReflection() {
  const t = useTheme(), id = 'reflection-' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const [size, setSize] = useState({ width: 0, height: 0 });
  return <View onLayout={event => { const { width, height } = event.nativeEvent.layout; setSize({ width, height }); }} pointerEvents="none" accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[StyleSheet.absoluteFill, { zIndex: 1 }]}>
    {size.width > 0 && size.height > 0 && <Svg width="100%" height="100%" viewBox={`0 0 ${size.width} ${size.height}`} aria-hidden>
      <Defs><LinearGradient id={id} x1="0%" y1="0%" x2="100%" y2="100%"><Stop offset="0" stopColor={t.accent} stopOpacity=".6"/><Stop offset=".15" stopColor={t.brand} stopOpacity="0"/><Stop offset=".65" stopColor={t.brand} stopOpacity="0"/><Stop offset=".88" stopColor={t.accent} stopOpacity=".3"/><Stop offset="1" stopColor={t.brand} stopOpacity="0"/></LinearGradient></Defs>
      <Rect x=".6" y=".6" width={size.width - 1.2} height={size.height - 1.2} rx="14" fill="none" stroke={`url(#${id})`} strokeWidth="1.2"/>
    </Svg>}
  </View>;
}
