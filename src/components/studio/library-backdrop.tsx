import { View } from 'react-native';
import Svg, { Defs, RadialGradient, Stop, Rect, Path } from 'react-native-svg';
import { useTheme } from '@/hooks/use-theme';

/** Iluminação decorativa das bibliotecas, sem capturar foco ou interação. */
export function LibraryBackdrop() {
  const t = useTheme();
  return <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
    style={{ position: 'absolute', top: -56, right: 0, width: 720, maxWidth: '100%', height: 300, overflow: 'hidden' }}>
    <Svg width="100%" height="100%" viewBox="0 0 720 300">
      <Defs><RadialGradient id="libraryGlow" cx="90%" cy="0%" rx="70%" ry="95%">
        <Stop offset="0" stopColor={t.brand} stopOpacity={0.15} /><Stop offset="1" stopColor={t.brand} stopOpacity={0} />
      </RadialGradient></Defs>
      <Rect width="720" height="300" fill="url(#libraryGlow)" />
      <Path d="M 315 210 C 400 45 560 -10 720 -14" fill="none" stroke={t.brand} strokeOpacity={0.32} strokeWidth={1} />
    </Svg>
  </View>;
}
