import { createContext, useCallback, useContext, useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode, type Dispatch, type SetStateAction } from "react";
import { Platform, ScrollView, View, useWindowDimensions, type StyleProp, type ViewStyle } from "react-native";
import { useTheme } from "@/hooks/use-theme";
import { useSession } from "@/features/personal/auth";
import { ProfessionalLayout } from "../studio/professional-layout";
import { StudentLayout } from "../student/layout";
import { Studio } from "@/constants/studio";
import { useBottomNavigationInset } from '../student/navigation-inset';
import { useIsFocused } from 'expo-router/react-navigation';
export { Brand } from "./brand";
const WorkspaceContext = createContext<{ wide: boolean; setWide: (wide: boolean) => void } | null>(null);
const PageTopBarContext = createContext<Dispatch<SetStateAction<ReactNode>> | null>(null);
const FloatingContext = createContext<((id: string, content: ReactNode, priority: number, reserveTop: number) => void) | null>(null);
const ScrollContext = createContext<{ read: () => number; scroll: (y: number) => void } | null>(null);
export const usePageScroll = () => useContext(ScrollContext);
/** Camada fora do ScrollView, fixa na viewport útil e abaixo dos modais. */
export function PageFloating({ children, priority = 10, reserveTop = 0 }: { children: ReactNode; priority?: number; reserveTop?: number }) {
  const update = useContext(FloatingContext), id = useId();
  const focused = useIsFocused();
  useLayoutEffect(() => { update?.(id, focused ? children : null, priority, reserveTop); }, [update, id, children, priority, focused, reserveTop]);
  useLayoutEffect(() => () => update?.(id, null, priority, reserveTop), [update, id, priority, reserveTop]);
  return update ? null : <>{children}</>;
}
/** Conteúdo fixo acima da rolagem, dentro da safe area do layout. */
export function PageTopBar({ children }: { children: ReactNode }) {
  const setTopBar = useContext(PageTopBarContext);
  useLayoutEffect(() => {
    setTopBar?.(children);
    return () => setTopBar?.(null);
  }, [children, setTopBar]);
  return setTopBar ? null : <>{children}</>;
}
export function useCompositionWorkspace(active: boolean) {
  const setWide = useContext(WorkspaceContext)?.setWide;
  useEffect(() => { setWide?.(active); return () => setWide?.(false); }, [active, setWide]);
}
export function WorkspaceContent({ children, header }: { children: ReactNode; header?: ReactNode }) {
  const wide = useContext(WorkspaceContext)?.wide;
  return <View style={{ gap: 18, width: '100%', maxWidth: wide ? undefined : 960, alignSelf: 'center' }}>{!wide && header}{children}</View>;
}
export function PersonalShell({ children }: { children: ReactNode }) {
  const { user } = useSession();
  const t = useTheme();
  if (!user) return <View style={{ flex: 1, backgroundColor: t.backgroundElement }}>{children}</View>;
  if (user.role === "personal") return <ProfessionalLayout>{children}</ProfessionalLayout>;
  return <StudentLayout>{children}</StudentLayout>;
}

export function Page({
  children,
  resetKey,
  contentStyle,
}: {
  children: ReactNode;
  resetKey?: string | number;
  contentStyle?: StyleProp<ViewStyle>;
}) {
  const scrollRef = useRef<ScrollView>(null);
  const navigationInset = useBottomNavigationInset();
  const [wide, setWide] = useState(false);
  const [topBar, setTopBar] = useState<ReactNode>(null);
  const [floating, setFloating] = useState<Map<string, { node: ReactNode; priority: number; reserveTop: number }>>(() => new Map());
  const updateFloating = useCallback((id: string, node: ReactNode, priority: number, reserveTop: number) => setFloating(previous => {
    const next = new Map(previous); if (node) next.set(id, { node, priority, reserveTop }); else next.delete(id); return next;
  }), []);
  const scrollOffset = useRef(0);
  const [scrollApi] = useState(() => ({ read: () => scrollOffset.current, scroll: (y: number) => { requestAnimationFrame(() => scrollRef.current?.scrollTo({ y, animated: false })); } }));
  const activeFloating = [...floating.values()].sort((a, b) => a.priority - b.priority).at(-1);
  const overlay = activeFloating?.node, reservedTop = activeFloating?.reserveTop ?? 0;
  useEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [resetKey]);
  const { width } = useWindowDimensions();
  const { user } = useSession();
  const professional = user?.role === "personal";
  const t = useTheme();
  return (
    <PageTopBarContext.Provider value={setTopBar}><FloatingContext.Provider value={updateFloating}><ScrollContext.Provider value={scrollApi}><View style={{ flex: 1, backgroundColor: t.canvas ?? t.backgroundElement }}>
    {reservedTop > 0 && <View pointerEvents="none" style={{ height: reservedTop }} />}
    {topBar}
    <WorkspaceContext.Provider value={{ wide, setWide }}><ScrollView
      style={[{ backgroundColor: t.canvas ?? t.backgroundElement }, Platform.OS === 'web' && navigationInset > 0 ? { scrollPaddingBottom: navigationInset } as ViewStyle : undefined]}
      ref={scrollRef}
      onScroll={event => { scrollOffset.current = event.nativeEvent.contentOffset.y; }} scrollEventThrottle={64}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[{
        padding: width < 600 ? 20 : professional ? wide ? 24 : 48 : 32,
        paddingTop: professional && width >= 1000 ? wide ? 24 : 56 : width < 600 ? 24 : 32,
        paddingBottom: overlay && !reservedTop ? 130 : 60,
        width: "100%",
        maxWidth: professional ? wide ? undefined : Studio.contentWidth : 1240,
        alignSelf: "center",
        flexGrow: 1,
      }, contentStyle]}
    >
      {children}
      {navigationInset > 0 && <View pointerEvents="none" style={{ height: navigationInset }} />}
    </ScrollView></WorkspaceContext.Provider>
    {overlay}
    </View></ScrollContext.Provider></FloatingContext.Provider></PageTopBarContext.Provider>
  );
}
