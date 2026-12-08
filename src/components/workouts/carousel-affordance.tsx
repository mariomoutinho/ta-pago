import { useEffect, useId, useState } from 'react';
import { Animated, Platform, View } from 'react-native';
import Hand from 'lucide-react-native/icons/hand';
import Svg, { Defs, LinearGradient, Stop, Rect, Path } from 'react-native-svg';
import { useTheme } from '@/hooks/use-theme';

export function CarouselEdge({ side, surface }: { side: 'left' | 'right'; surface: string }) {
  const t = useTheme(), id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  return <View testID={'carousel-edge-' + side} pointerEvents="none" accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
    style={{ position: 'absolute', [side]: 0, top: 8, bottom: 8, width: 22, overflow: 'hidden', borderRadius: 12 }}>
    <Svg width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 22 100">
      <Defs>
        <LinearGradient id={'fade-' + id} x1={side === 'right' ? '0%' : '100%'} x2={side === 'right' ? '100%' : '0%'} y1="0" y2="0">
          <Stop offset="0" stopColor={surface} stopOpacity={0} /><Stop offset="1" stopColor={surface} stopOpacity={.94} />
        </LinearGradient>
        <LinearGradient id={'glow-' + id} x1={side === 'right' ? '0%' : '100%'} x2={side === 'right' ? '100%' : '0%'} y1="0" y2="0">
          <Stop offset="0" stopColor={t.brand} stopOpacity={0} /><Stop offset=".6" stopColor={t.brand} stopOpacity={.09} /><Stop offset="1" stopColor={t.brand} stopOpacity={.02} />
        </LinearGradient>
      </Defs>
      <Rect width="22" height="100" fill={'url(#fade-' + id + ')'} />
      <Rect width="22" height="100" fill={'url(#glow-' + id + ')'} />
    </Svg>
  </View>;
}

export function CarouselGestureHint({ visible, direction, done }: { visible: boolean; direction: 'left' | 'right'; done: (visible: boolean) => void }) {
  const t = useTheme(), [opacity] = useState(() => new Animated.Value(0)), [movement] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!visible) return;
    opacity.setValue(0); movement.setValue(0);
    const animation = Animated.parallel([
      Animated.sequence([Animated.timing(opacity, { toValue: 1, duration: 220, useNativeDriver: Platform.OS !== 'web' }), Animated.delay(1700), Animated.timing(opacity, { toValue: 0, duration: 500, useNativeDriver: Platform.OS !== 'web' })]),
      Animated.sequence([Animated.delay(220), Animated.timing(movement, { toValue: 6, duration: 700, useNativeDriver: Platform.OS !== 'web' })]),
    ]);
    animation.start(({ finished }) => { if (finished) done(false); });
    return () => animation.stop();
  }, [visible, opacity, movement, done]);
  if (!visible) return null;
  return <Animated.View testID="carousel-gesture-hint" pointerEvents="none" accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
    style={{ position: 'absolute', [direction]: 2, top: 78, width: 24, height: 46, alignItems: 'center', justifyContent: 'center', opacity, transform: [{ translateX: movement.interpolate({ inputRange: [0, 6], outputRange: direction === 'right' ? [0, -6] : [0, 6] }) }], borderRadius: 12, backgroundColor: `${t.accentSoft}D0`, boxShadow: `0 0 12px ${t.brand}22` }}>
    <Svg width="22" height="14" viewBox="0 0 22 14" style={{ transform: [{ scaleX: direction === 'right' ? 1 : -1 }] }}><Path d="M 20 11 Q 10 1 3 7 M 3 7 L 8 6 M 3 7 L 5 12" fill="none" stroke={t.accent} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></Svg>
    <Hand size={17} strokeWidth={1.5} color={t.textSecondary} />
  </Animated.View>;
}
