import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Platform, Pressable, ScrollView, View } from 'react-native';
import ChevronLeft from 'lucide-react-native/icons/chevron-left';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import { Label } from '@/components/personal/ui';
import { useTheme } from '@/hooks/use-theme';
import type { Prescription } from '../../../shared/workouts';
import { exerciseKey } from '../../../shared/workout-groups';

export type ExecutionNavigation = { itemId: string; token: number };
/** Todos os painéis ficam montados; somente a janela visível determina a altura. */
export function ExerciseCombinationCarousel({ items, navigation, expectedId, control, render }: { items: Prescription[]; navigation?: ExecutionNavigation; expectedId?: string; control: (item: Prescription) => ReactNode; render: (item: Prescription, context: string) => ReactNode }) {
  const t = useTheme(), scroll = useRef<ScrollView>(null), reduced = useRef(false);
  const initialSync = useRef(false);
  const [width, setWidth] = useState(0), [index, setIndex] = useState(() => Math.max(0, items.findIndex(item => exerciseKey(item) === expectedId)));
  const [heights, setHeights] = useState<Record<string, number>>({});
  const cardWidth = Math.min(380, Math.max(1, width - 26)), step = cardWidth + 10;
  const visibleCount = Math.max(1, Math.floor((width + 10) / step));
  const activeHeights = items.slice(index, index + visibleCount).map(item => heights[exerciseKey(item)] ?? 0);
  const height = Math.max(...activeHeights, 0);
  const keys = items.map(exerciseKey).join('|');
  function go(next: number, animated = true) { initialSync.current = true; const value = Math.max(0, Math.min(items.length - 1, next)); scroll.current?.scrollTo({ x: value * step, animated: animated && !reduced.current }); }
  useEffect(() => { let live = true; void AccessibilityInfo.isReduceMotionEnabled().then(value => { if (live) reduced.current = value; }); const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', value => { reduced.current = value; }); return () => { live = false; sub.remove(); }; }, []);
  useEffect(() => { const found = keys.split('|').indexOf(navigation?.itemId ?? ''); if (found >= 0) { scroll.current?.scrollTo({ x: found * step, animated: !reduced.current }); } }, [navigation?.token, navigation?.itemId, step, keys]);
  useEffect(() => { if (!width || initialSync.current || !expectedId) return; initialSync.current = true; const found = keys.split('|').indexOf(expectedId); if (found >= 0) scroll.current?.scrollTo({x:found*step,animated:false}); }, [expectedId,keys,step,width]);
  return <View testID="exercise-combination-carousel" onLayout={e => setWidth(e.nativeEvent.layout.width)} style={{ minWidth: 0, gap: 4 }} {...(Platform.OS === 'web' ? { tabIndex: 0, onKeyDown: (e: { key: string; target: { tagName?: string }; preventDefault: () => void }) => { if (['INPUT', 'TEXTAREA', 'BUTTON', 'VIDEO'].includes(e.target.tagName ?? '')) return; if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); go(index + (e.key === 'ArrowRight' ? 1 : -1)); } } } : {})}>
    <ScrollView ref={scroll} testID="execution-carousel-viewport" horizontal pagingEnabled={Platform.OS === 'web'} showsHorizontalScrollIndicator={false} snapToInterval={step} decelerationRate="fast" disableIntervalMomentum scrollEventThrottle={32} onScroll={e => { const next = Math.max(0, Math.min(items.length - 1, Math.round(e.nativeEvent.contentOffset.x / step))); setIndex(next); }} style={{ height: height || undefined, flexGrow: 0, flexShrink: 0 }} contentContainerStyle={{ alignItems: 'flex-start', gap: 10, paddingVertical: 8, paddingRight: Math.max(0, width - cardWidth) }}>
      {items.map((item, i) => <View key={exerciseKey(item)} testID={'execution-panel-' + exerciseKey(item)} accessibilityElementsHidden={i < index || i >= index + visibleCount} importantForAccessibility={i < index || i >= index + visibleCount ? 'no-hide-descendants' : 'auto'} aria-hidden={i < index || i >= index + visibleCount} onLayout={e => { const h = Math.ceil(e.nativeEvent.layout.height) + 16; setHeights(old => old[exerciseKey(item)] === h ? old : { ...old, [exerciseKey(item)]: h }); }} style={{ width: cardWidth, alignSelf: 'flex-start', borderRadius: 12, borderWidth: 1, borderColor: index === i ? t.accent : t.border, backgroundColor: t.background, padding: 12, gap: 10, boxShadow: index === i ? `0 2px 10px ${t.brand}22` : undefined }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><View style={{ flex: 1 }}><Label size={14} bold>{item.exercise?.name}</Label>{exerciseKey(item) === expectedId && <Label size={10} muted>Próximo na sequência</Label>}</View>{control(item)}</View>
        {render(item, `${index}:${navigation?.token ?? 0}`)}
      </View>)}
    </ScrollView>
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
      <Pressable accessibilityRole="button" accessibilityLabel="Exercício anterior da combinação" disabled={!index} onPress={() => go(index - 1)} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', opacity: index ? 1 : 0.35 }}><ChevronLeft size={18} color={t.textSecondary} /></Pressable>
      {items.length <= 7 && items.map((item, i) => <Pressable key={exerciseKey(item)} accessibilityRole="button" accessibilityLabel={`Ver exercício ${i + 1} de ${items.length}`} accessibilityState={{ selected: i === index }} onPress={() => go(i)} style={{ width: 26, height: 44, alignItems: 'center', justifyContent: 'center' }}><View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: index === i ? t.accent : t.controlBorder }} /></Pressable>)}
      <Pressable accessibilityRole="button" accessibilityLabel="Próximo exercício da combinação" disabled={index === items.length - 1} onPress={() => go(index + 1)} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', opacity: index === items.length - 1 ? 0.35 : 1 }}><ChevronRight size={18} color={t.textSecondary} /></Pressable>
    </View><View accessibilityLiveRegion="polite" style={{ alignItems: 'center' }}><Label size={11} muted>Exercício {index + 1} de {items.length}</Label></View>
  </View>;
}
