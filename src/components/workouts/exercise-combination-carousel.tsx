import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Platform, Pressable, ScrollView, View, type ViewStyle, type GestureResponderEvent, type PointerEvent } from 'react-native';
import ChevronLeft from 'lucide-react-native/icons/chevron-left';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import { Label } from '@/components/personal/ui';
import { useTheme } from '@/hooks/use-theme';
import { useCarouselGuidance } from '@/features/personal/carousel-guidance';
import type { Prescription } from '../../../shared/workouts';
import { exerciseKey } from '../../../shared/workout-groups';
import { CarouselEdge, CarouselGestureHint } from './carousel-affordance';

export type ExecutionNavigation = { itemId: string; token: number };
type Pointer = { pointerType: string; clientX: number; clientY: number; pointerId: number; target: HTMLElement; currentTarget: HTMLElement; preventDefault: () => void };
const interactive = (target: HTMLElement) => !!target.closest('input, textarea, button, video, a, [role="button"], [contenteditable="true"]');

/** Os painéis ficam montados: navegar nunca registra séries nem descarta campos. */
export function ExerciseCombinationCarousel({ items, navigation, expectedId, control, render, surfaceColor }: {
  items: Prescription[]; navigation?: ExecutionNavigation; expectedId?: string; surfaceColor?: string;
  control: (item: Prescription) => ReactNode; render: (item: Prescription, context: string) => ReactNode;
}) {
  const t = useTheme(), scroll = useRef<ScrollView>(null), initialSync = useRef(false);
  const guidance = useCarouselGuidance();
  const [reduced, setReduced] = useState<boolean | undefined>();
  const [hint, setHint] = useState(false), [focusedControl, setFocusedControl] = useState<string>();
  const [dragging, setDragging] = useState(false);
  const [width, setWidth] = useState(0), [index, setIndex] = useState(() => Math.max(0, items.findIndex(item => exerciseKey(item) === expectedId)));
  const [offset, setOffset] = useState(0), [heights, setHeights] = useState<Record<string, number>>({});
  const offsetRef = useRef(0), indexRef = useRef(index), manual = useRef<number | null>(null);
  const hiddenLayout = useRef(false);
  const drag = useRef<{ x: number; y: number; offset: number; active: boolean } | undefined>(undefined);
  const multiple = items.length > 1;
  const peek = multiple ? Math.min(40, Math.max(28, width * .1)) : 0;
  const cardWidth = Math.min(380, Math.max(1, width - peek)), step = cardWidth + 10;
  const maximum = Math.max(0, items.length * step - 10 - width);
  const offsets = items.map((_, i) => Math.max(0, Math.min(maximum, i * step - (i ? Math.min(20, (width - cardWidth) / 2) : 0))));
  const before = multiple && offset > 2, after = multiple && offset < maximum - 2;
  const height = Math.max(0, ...items.map((item, i) => i * step >= offset - 1 && i * step + cardWidth <= offset + width + 1 ? heights[exerciseKey(item)] ?? 0 : 0), heights[exerciseKey(items[index] ?? items[0])] ?? 0);
  const keys = items.map(exerciseKey).join('|');
  const nearest = (x: number) => offsets.reduce((best, value, i) => Math.abs(value - x) < Math.abs(offsets[best] - x) - .5 ? i : best, Math.min(indexRef.current, items.length - 1));
  function go(next: number, animated = true) {
    initialSync.current = true;
    manual.current = null;
    const value = Math.max(0, Math.min(items.length - 1, next));
    indexRef.current = value; setIndex(value);
    scroll.current?.scrollTo({ x: offsets[value], animated: animated && reduced === false });
  }
  function learn() { setHint(false); guidance.learn(); }
  useEffect(() => {
    let live = true;
    void AccessibilityInfo.isReduceMotionEnabled().then(value => { if (live) setReduced(value); });
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => { live = false; sub.remove(); };
  }, []);
  useEffect(() => {
    if (!multiple || !width || !maximum || reduced !== false || !guidance.available) return;
    const timer = setTimeout(() => { if (guidance.offer()) setHint(true); }, 0);
    return () => clearTimeout(timer);
  }, [multiple, width, maximum, reduced, guidance, after]);
  useEffect(() => {
    if (!width) return;
    const found = keys.split('|').indexOf(navigation?.itemId ?? '');
    if (found < 0) return;
    const frame = requestAnimationFrame(() => go(found));
    return () => cancelAnimationFrame(frame);
    // Uma revisão de execução altera o foco; digitar ou deslizar não o altera.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navigation?.token, navigation?.itemId, keys]);
  useEffect(() => {
    if (!width) return;
    const frame = requestAnimationFrame(() => {
      if (!initialSync.current) {
        const found = keys.split('|').indexOf(expectedId ?? '');
        go(found < 0 ? indexRef.current : found, false);
      } else go(indexRef.current, false);
    });
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [width, keys]);

  const webEvents = Platform.OS === 'web' ? {
    tabIndex: 0 as const,
    onKeyDown: (event: { key: string; target: HTMLElement; preventDefault: () => void }) => {
      if (interactive(event.target)) return;
      if (event.key === 'ArrowRight' || event.key === 'ArrowLeft' || event.key === 'Home' || event.key === 'End') {
        event.preventDefault(); go(event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1 : index + (event.key === 'ArrowRight' ? 1 : -1));
      }
    },
    onTouchStart: (event: GestureResponderEvent) => { if (!interactive(event.target as unknown as HTMLElement)) manual.current = offsetRef.current; },
    onTouchEnd: () => { manual.current = null; },
    onWheel: (event: { deltaX: number; deltaY: number }) => { if (Math.abs(event.deltaX) > Math.abs(event.deltaY) && manual.current === null) manual.current = offsetRef.current; },
    onPointerDown: (nativeEvent: PointerEvent) => {
      const event = nativeEvent as unknown as Pointer;
      if (event.pointerType === 'mouse' && !interactive(event.target)) drag.current = { x: event.clientX, y: event.clientY, offset: offsetRef.current, active: false };
    },
    onPointerMove: (nativeEvent: PointerEvent) => {
      const event = nativeEvent as unknown as Pointer;
      const start = drag.current;
      if (!start) return;
      const dx = event.clientX - start.x, dy = event.clientY - start.y;
      if (!start.active && Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 8) { drag.current = undefined; return; }
      if (!start.active && Math.abs(dx) > 8) { start.active = true; setDragging(true); event.currentTarget.setPointerCapture(event.pointerId); }
      if (start.active) { event.preventDefault(); manual.current = start.offset; scroll.current?.scrollTo({ x: start.offset - dx, animated: false }); }
    },
    onPointerUp: (nativeEvent: PointerEvent) => { const event = nativeEvent as unknown as Pointer; if (drag.current?.active) { if (Math.abs(offsetRef.current - drag.current.offset) >= 20) learn(); go(nearest(Math.max(0, Math.min(maximum, drag.current.offset - event.clientX + drag.current.x)))); } drag.current = undefined; setDragging(false); manual.current = null; },
    onPointerCancel: () => { drag.current = undefined; setDragging(false); manual.current = null; },
  } : {};
  return <View testID="exercise-combination-carousel" accessibilityLabel="Exercícios da combinação" onLayout={event => {
    const measured = event.nativeEvent.layout.width;
    if (!measured) { hiddenLayout.current = true; return; }
    setWidth(measured);
    if (hiddenLayout.current) { hiddenLayout.current = false; go(indexRef.current, false); }
  }}
    {...webEvents} style={{ minWidth: 0, width: '100%', maxWidth: items.length * 390 - 10, overflow: 'hidden' }}>
    <ScrollView ref={scroll} testID="execution-carousel-viewport" horizontal showsHorizontalScrollIndicator={false}
      snapToOffsets={offsets} decelerationRate="fast" disableIntervalMomentum scrollEventThrottle={32}
      onScrollBeginDrag={() => { manual.current = offsetRef.current; }}
      onMomentumScrollEnd={() => { manual.current = null; }}
      onScroll={event => {
        if (hiddenLayout.current || event.nativeEvent.layoutMeasurement.width <= 0) return;
        const x = Math.max(0, Math.min(maximum, event.nativeEvent.contentOffset.x));
        offsetRef.current = x; setOffset(x);
        const next = nearest(x); indexRef.current = next; setIndex(next);
        if (manual.current !== null && Math.abs(x - manual.current) >= 20) { manual.current = null; learn(); }
      }}
      style={[{ height: height || undefined, flexGrow: 0, flexShrink: 0 }, Platform.OS === 'web' ? { scrollSnapType: dragging ? 'none' : 'x mandatory' } as ViewStyle : undefined]}
      contentContainerStyle={{ alignItems: 'flex-start', gap: 10, paddingVertical: 8 }}>
      {items.map((item, i) => {
        const hidden = i * step < offset - 1 || i * step + cardWidth > offset + width + 1;
        return <View key={exerciseKey(item)} testID={'execution-panel-' + exerciseKey(item)} accessibilityLabel={`${item.exercise?.name ?? 'Exercício'}, ${i + 1} de ${items.length}`}
          accessibilityElementsHidden={hidden} importantForAccessibility={hidden ? 'no-hide-descendants' : 'auto'} aria-hidden={hidden}
          {...(Platform.OS === 'web' ? { dataSet: { executionPanel: 'true', executionPosition: String(i + 1), executionVisible: String(!hidden) } } : {})}
          onLayout={event => { const h = Math.ceil(event.nativeEvent.layout.height) + 16; setHeights(old => old[exerciseKey(item)] === h ? old : { ...old, [exerciseKey(item)]: h }); }}
          style={[{ width: cardWidth, alignSelf: 'flex-start', borderRadius: 12, borderWidth: 1, borderColor: index === i ? t.accent : t.border, backgroundColor: t.background, padding: 12, gap: 10, boxShadow: index === i ? `0 2px 10px ${t.brand}22` : undefined }, Platform.OS === 'web' ? { scrollSnapAlign: i === 0 ? 'start' : i === items.length - 1 ? 'end' : 'center' } as ViewStyle : undefined]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><View style={{ flex: 1 }}><Label size={14} bold>{item.exercise?.name}</Label>{exerciseKey(item) === expectedId && <Label size={10} muted>Próximo na sequência</Label>}</View>{control(item)}</View>
          {render(item, `${index}:${navigation?.token ?? 0}`)}
        </View>;
      })}
    </ScrollView>
    {before && <CarouselEdge side="left" surface={surfaceColor ?? t.canvas} />}
    {after && <CarouselEdge side="right" surface={surfaceColor ?? t.canvas} />}
    {multiple && <CarouselGestureHint visible={hint && !guidance.learned && reduced === false} direction={after ? 'right' : 'left'} done={setHint} />}
    {multiple && ['previous', 'next'].map(direction => {
      const previous = direction === 'previous', Icon = previous ? ChevronLeft : ChevronRight, focused = focusedControl === direction;
      return <Pressable key={direction} accessibilityRole="button" accessibilityLabel={previous ? 'Exercício anterior da combinação' : 'Próximo exercício da combinação'}
        disabled={previous ? !before : !after} onPress={() => go(index + (previous ? -1 : 1))} onFocus={() => setFocusedControl(direction)} onBlur={() => setFocusedControl(undefined)}
        style={{ position: 'absolute', [previous ? 'left' : 'right']: 1, top: 80, width: focused ? 44 : 1, height: focused ? 44 : 1, opacity: focused ? 1 : 0, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: t.backgroundElement }}>
        <Icon size={18} color={t.accent} />
      </Pressable>;
    })}
  </View>;
}
