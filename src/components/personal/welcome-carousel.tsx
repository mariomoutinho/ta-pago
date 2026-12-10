import { useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo, AppState, Animated, Easing, Image, PanResponder, Platform, Pressable, Text, View, useWindowDimensions, type ViewStyle } from 'react-native';
import Pause from 'lucide-react-native/icons/pause';
import Play from 'lucide-react-native/icons/play';
import { useTheme } from '@/hooks/use-theme';
import { Fonts } from '@/constants/theme';
import { LoginVisual } from '@/constants/login';
import { IlluminatedBorder } from '../studio/illuminated-border';
import { studioWebProps } from '../studio/controls';

const slides = [
  { eyebrow: 'ACOMPANHAMENTO DE VERDADE', title: 'Cada presença.\nUma conquista.', description: 'O seu próximo passo começa aqui.' },
  { eyebrow: 'TUDO CONECTADO', title: 'Alunos, treinos\ne avaliações.', description: 'No mesmo lugar. Mais perto de quem acompanha você.' },
  { eyebrow: 'CADA PASSO CONTA', title: 'Evolução que vai\nalém dos números.', description: 'Seu ritmo, sua trajetória, suas conquistas.' },
];

export function WelcomeCarousel() {
  const t = useTheme(), { width: screenWidth, height } = useWindowDimensions();
  const compact = screenWidth < LoginVisual.breakpoint, short = compact && height < 620;
  const [offset] = useState(() => new Animated.Value(0)), [width, setWidth] = useState(0), [active, setActive] = useState(0);
  const [foreground, setForeground] = useState(AppState.currentState === 'active'), [paused, setPaused] = useState(false), [hovered, setHovered] = useState(false), [reduced, setReduced] = useState(false);
  useEffect(() => { const app = AppState.addEventListener('change', state => setForeground(state === 'active')); return () => app.remove(); }, []);
  useEffect(() => {
    let current = true;
    void AccessibilityInfo.isReduceMotionEnabled().then(value => { if (current) setReduced(value); });
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => { current = false; sub.remove(); };
  }, []);
  useEffect(() => {
    if (!width || !foreground || paused || hovered || reduced) return;
    const timer = setInterval(() => setActive(index => (index + 1) % slides.length), LoginVisual.rotationMs);
    return () => clearInterval(timer);
  }, [width, foreground, paused, hovered, reduced]);
  useEffect(() => {
    const animation = Animated.timing(offset, { toValue: -active * width, duration: reduced ? 0 : LoginVisual.transitionMs, easing: Easing.inOut(Easing.cubic), useNativeDriver: Platform.OS !== 'web' });
    animation.start(); return () => animation.stop();
  }, [active, width, offset, reduced]);
  const swipe = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, gesture) => Math.abs(gesture.dx) > 12 && Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.5,
    onPanResponderRelease: (_, gesture) => { if (Math.abs(gesture.dx) > 35) { setPaused(true); setActive(index => (index + (gesture.dx < 0 ? 1 : slides.length - 1)) % slides.length); } },
  }), []);
  const web = Platform.OS === 'web' ? { backgroundImage: `radial-gradient(ellipse at 94% 65%, ${t.brand}32, transparent 52%), linear-gradient(135deg, ${t.accentSoft}, ${t.background} 60%)` } as ViewStyle : {};
  return <View testID="login-hero-card" accessibilityLabel="Apresentação do Tá Pago" onPointerEnter={() => setHovered(true)} onPointerLeave={() => setHovered(false)} style={{ borderRadius: LoginVisual.cardRadius, borderWidth: 1, borderColor: `${t.accent}55`, backgroundColor: t.background, overflow: 'hidden', ...web, paddingTop: short ? 12 : compact ? 18 : 28, boxShadow: `inset 0 1px 0 ${t.brand}18, 0 14px 40px ${t.shadow}` }}>
    <View pointerEvents="none" accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ position: 'absolute', right: compact ? -22 : -36, top: short ? -6 : compact ? 0 : 10, bottom: 0, width: compact ? '43%' : '44%', justifyContent: 'center' }}>
      <Image testID="login-dumbbell-art" source={require('../../../assets/images/login-dumbbell-hero.png')} resizeMode="contain" style={{ width: '100%', height: '100%', opacity: .95 }}/>
    </View>
    <View pointerEvents="none" style={{ marginLeft: compact ? 20 : 38, marginBottom: compact ? 8 : 14, width: compact ? 34 : 46, height: 5, borderRadius: 4, backgroundColor: t.brand, boxShadow: `0 0 12px ${t.brand}50` }}/>
    <View onLayout={event => setWidth(event.nativeEvent.layout.width)} style={{ overflow: 'hidden', width: '100%' }} {...swipe.panHandlers}>
      <Animated.View style={{ flexDirection: 'row', width: (width || 280) * slides.length, transform: [{ translateX: offset }] }}>
        {slides.map((slide, index) => <View key={slide.eyebrow} aria-hidden={active !== index} accessibilityElementsHidden={active !== index} importantForAccessibility={active === index ? 'auto' : 'no-hide-descendants'} style={{ width: width || 280, paddingLeft: compact ? 20 : 38, paddingRight: (width || 280) * (compact ? .35 : .32), minHeight: short ? 60 : compact ? 95 : 208, justifyContent: 'center' }}>
          {!short && <Text style={{ fontFamily: Fonts.sans, fontSize: compact ? 9 : 12, fontWeight: '700', color: t.accent, letterSpacing: compact ? 1 : 1.8, marginBottom: compact ? 6 : 16 }}>{slide.eyebrow}</Text>}
          <Text accessibilityRole="header" style={{ fontFamily: Fonts.sans, fontSize: short ? 18 : compact ? 22 : screenWidth < 1400 ? 30 : 38, lineHeight: short ? 23 : compact ? 27 : screenWidth < 1400 ? 37 : 45, fontWeight: '800', color: t.text, marginBottom: compact ? 4 : 16 }}>{slide.title}</Text>
          {!short && <Text style={{ fontFamily: Fonts.sans, fontSize: compact ? 11 : 16, lineHeight: compact ? 16 : 24, color: t.textSecondary }}>{slide.description}</Text>}
        </View>)}
      </Animated.View>
    </View>
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: compact ? 8 : 24, paddingRight: compact ? 6 : 14, paddingBottom: compact ? 0 : 12 }}>
      <View accessibilityRole="tablist" accessibilityLabel="Mensagens de apresentação" style={{ flexDirection: 'row' }}>
        {slides.map((slide, index) => <Pressable {...studioWebProps} key={slide.eyebrow} accessibilityRole="tab" accessibilityLabel={`Mostrar mensagem ${index + 1} de ${slides.length}`} accessibilityState={{ selected: active === index }} aria-selected={active === index} onFocus={() => setPaused(true)} onPress={() => { setPaused(true); setActive(index); }} style={{ width: active === index ? 62 : 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ height: active === index ? 7 : 8, width: active === index ? 36 : 8, borderRadius: 5, backgroundColor: active === index ? t.brand : t.textMuted, boxShadow: active === index ? `inset 0 1px 0 ${t.warning}80, 0 0 10px ${t.brand}25` : undefined }}/>
        </Pressable>)}
      </View>
      {!reduced && <Pressable {...studioWebProps} accessibilityRole="button" accessibilityLabel={paused ? 'Retomar mensagens' : 'Pausar mensagens'} onPress={() => setPaused(value => !value)} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 8 }}>{paused ? <Play size={14} color={t.textSecondary}/> : <Pause size={14} color={t.textSecondary}/>}</Pressable>}
    </View>
    <IlluminatedBorder radius={LoginVisual.cardRadius}/>
  </View>;
}
