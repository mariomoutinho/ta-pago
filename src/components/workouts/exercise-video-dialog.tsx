import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Modal, PanResponder, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import X from 'lucide-react-native/icons/x';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Label } from '@/components/personal/ui';
import { useTheme } from '@/hooks/use-theme';
import type { ExerciseVideoSource } from '@/features/personal/exercise-video';
import { ExerciseVideo } from './exercise-video';

export function ExerciseVideoDialog({ source, title, close }: { source: ExerciseVideoSource; title: string; close: () => void }) {
  const t = useTheme(), insets = useSafeAreaInsets(), { height } = useWindowDimensions();
  const aspectRatio = source.portrait ? 9 / 16 : 16 / 9;
  const [offset] = useState(() => new Animated.Value(0)), [opacity] = useState(() => new Animated.Value(1));
  const closing = useRef(false), reduced = useRef(false);
  useEffect(() => {
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled().then(value => { if (active) reduced.current = value; });
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', value => { reduced.current = value; });
    return () => { active = false; subscription.remove(); offset.stopAnimation(); opacity.stopAnimation(); };
  }, [offset, opacity]);
  const dismiss = useCallback(() => {
    if (closing.current) return;
    closing.current = true;
    if (reduced.current) { close(); return; }
    Animated.parallel([
      Animated.timing(offset, { toValue: -Math.min(height / 2, 300), duration: 180, easing: Easing.in(Easing.quad), useNativeDriver: true }),
      Animated.timing(opacity, { toValue: 0, duration: 180, useNativeDriver: true }),
    ]).start(({ finished }) => { if (finished) close(); });
  }, [height, close, offset, opacity]);
  const move = useCallback((dy: number) => { if (!closing.current) offset.setValue(Math.min(0, dy)); }, [offset]);
  const reset = useCallback(() => { if (!closing.current) Animated.spring(offset, { toValue: 0, useNativeDriver: true }).start(); }, [offset]);
  // PanResponder armazena os callbacks; as refs são lidas somente durante o gesto.
  // eslint-disable-next-line react-hooks/refs
  const pan = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, gesture) => gesture.dy < -12 && Math.abs(gesture.dy) > Math.abs(gesture.dx) * 1.5,
    onPanResponderMove: (_, gesture) => move(gesture.dy),
    onPanResponderRelease: (_, gesture) => {
      if (gesture.dy < -64 && Math.abs(gesture.dy) > Math.abs(gesture.dx) * 1.5) dismiss();
      else reset();
    },
    onPanResponderTerminate: reset,
  }), [dismiss, move, reset]);
  return <Modal transparent visible animationType="none" onRequestClose={dismiss}>
    <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: 12, paddingTop: Math.max(16, insets.top), paddingBottom: Math.max(16, insets.bottom), backgroundColor: t.overlay }}>
      <Pressable accessibilityLabel="Fechar vídeo pelo fundo" accessibilityRole="button" onPress={dismiss} style={StyleSheet.absoluteFill} />
      <Animated.View {...pan.panHandlers} testID="exercise-video-dialog" accessibilityViewIsModal style={{ width: '100%', maxWidth: Math.min(760, Math.max(160, (height - Math.max(16, insets.top) - Math.max(16, insets.bottom) - 100) * aspectRatio)), alignSelf: 'center', borderRadius: 16, overflow: 'hidden', backgroundColor: t.background, borderWidth: 1, borderColor: t.border, opacity, transform: [{ translateY: offset }] }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 14, paddingRight: 4, minHeight: 52 }}>
          <View style={{ flex: 1, minWidth: 0 }}><Label bold size={14}>{title}</Label></View>
          <Pressable accessibilityRole="button" accessibilityLabel="Fechar vídeo" onPress={dismiss} hitSlop={4} style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}><X size={23} color={t.text} /></Pressable>
        </View>
        <ExerciseVideo source={source} title={title} autoPlay onDismiss={dismiss} />
        <View style={{ padding: 12, alignItems: 'center' }}><Label size={12} muted>Arraste para cima para fechar</Label></View>
      </Animated.View>
    </View>
  </Modal>;
}
