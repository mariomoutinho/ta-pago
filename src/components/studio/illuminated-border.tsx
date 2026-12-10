import { useId, useState } from 'react';
import { Platform, StyleSheet, View, type ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Stop, Rect } from 'react-native-svg';
import { useTheme } from '@/hooks/use-theme';

/** Contorno vetorial medido em dp, com reflexos descontínuos e sem captura de eventos. */
export function IlluminatedBorder({ radius = 14, strong = false }: { radius?: number; strong?: boolean }) {
  const t = useTheme(), id = 'edge-' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const [size, setSize] = useState({ width: 0, height: 0 });
  const masked = Platform.OS === 'web' && typeof CSS !== 'undefined' && (CSS.supports('mask-composite', 'exclude') || CSS.supports('-webkit-mask-composite', 'xor'));
  if (masked) return <View pointerEvents="none" accessible={false} aria-hidden style={[StyleSheet.absoluteFill, {
    zIndex: 1, borderRadius: radius, padding: 1,
    backgroundImage: `linear-gradient(130deg, ${strong ? t.warning : t.accent}${strong ? 'f2' : '99'}, ${t.brand}${strong ? '2e' : '00'} 22%, ${t.brand}00 52%, ${t.accent}${strong ? '55' : '22'} 78%, ${strong ? t.warning : t.accent}${strong ? 'cc' : '55'})`,
    mask: 'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
    WebkitMask: 'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
    maskComposite: 'exclude', WebkitMaskComposite: 'xor',
  } as ViewStyle]}/>;
  return <View onLayout={event => { const { width, height } = event.nativeEvent.layout; setSize({ width, height }); }} pointerEvents="none" accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[StyleSheet.absoluteFill, { zIndex: 1 }]}>
    {size.width > 0 && size.height > 0 && <Svg width="100%" height="100%" viewBox={`0 0 ${size.width} ${size.height}`} aria-hidden>
      <Defs><LinearGradient id={id} x1="0%" y1="0%" x2="100%" y2="100%"><Stop offset="0" stopColor={strong ? t.warning : t.accent} stopOpacity={strong ? .95 : .6}/><Stop offset={strong ? '.28' : '.15'} stopColor={t.brand} stopOpacity={strong ? .18 : 0}/><Stop offset=".65" stopColor={t.brand} stopOpacity="0"/><Stop offset=".88" stopColor={t.accent} stopOpacity={strong ? .55 : .3}/><Stop offset="1" stopColor={t.brand} stopOpacity="0"/></LinearGradient></Defs>
      <Rect x=".6" y=".6" width={size.width - 1.2} height={size.height - 1.2} rx={radius} fill="none" stroke={`url(#${id})`} strokeWidth="1.2"/>
    </Svg>}
  </View>;
}
