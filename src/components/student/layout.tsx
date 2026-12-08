import { useEffect, useState, type ReactNode } from "react";
import { Pressable, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { router, useGlobalSearchParams, usePathname } from "expo-router";
import Bell from "lucide-react-native/icons/bell";
import Moon from "lucide-react-native/icons/moon";
import Sun from "lucide-react-native/icons/sun";
import { Focus, FocusColors, FocusNavigation } from "@/constants/focus";
import { ThemeOverrideContext, useTheme } from "@/hooks/use-theme";
import { useThemePreference } from "@/hooks/theme-preference";
import { Brand } from "@/components/personal/brand";
import { Button, Dialog, Label, Notice } from "@/components/personal/ui";
import { IconButton } from "@/components/studio/controls";
import { useResource } from "@/features/personal/use-resource";
import type { Plan } from "../../../shared/workouts";
import { SocialNotificationList, type SocialNews } from '../social/notifications';
import { FloatingBottomNavigation } from './floating-bottom-navigation';
import { BottomNavigationInsetContext } from './navigation-inset';

export function StudentLayout({ children }: { children: ReactNode }) {
  const { scheme, toggleTheme } = useThemePreference();
  const t = FocusColors[scheme], insets = useSafeAreaInsets();
  const [navigationHeight, setNavigationHeight] = useState<number>(FocusNavigation.height);
  const path = usePathname(), params = useGlobalSearchParams();
  const execution = path === '/treinos' && typeof params.treino === 'string' && !params.cargas && params.feedbacks !== '1';
  const navigationBottom = insets.bottom + FocusNavigation.bottomGap;
  const [notifications, setNotifications] = useState(false);
  const socialNews = useResource<SocialNews>('/social/notifications');
  const reloadNews = socialNews.reload;
  useEffect(() => { const timer = setInterval(() => void reloadNews(), 30000); return () => clearInterval(timer); }, [reloadNews]);
  return <ThemeOverrideContext.Provider value={t}>
    <BottomNavigationInsetContext.Provider value={navigationHeight + navigationBottom + FocusNavigation.contentGap}>
    <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: t.canvas }}>
      <View style={{ flex: 1, width: "100%", maxWidth: execution ? Focus.executionWidth : Focus.width, alignSelf: "center" }}>
        <View style={{ width: '100%', maxWidth: Focus.width, alignSelf: 'center', height: Focus.header, paddingHorizontal: Focus.padding, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
          <Pressable accessibilityRole="link" accessibilityLabel="Ir para o início" onPress={() => router.push("/")}><Brand compact student /></Pressable>
          <View style={{ flexDirection: "row", gap: 10 }}>
            <IconButton label={scheme === "dark" ? "Ativar tema claro" : "Ativar tema escuro"} onPress={toggleTheme}>{scheme === "dark" ? <Sun size={20} color={t.textSecondary} /> : <Moon size={20} color={t.textSecondary} />}</IconButton>
            <View><IconButton label="Notificações" expanded={notifications} onPress={() => { setNotifications(true);void socialNews.reload(); }}><Bell size={22} strokeWidth={1.75} color={t.text} /></IconButton>{!!socialNews.data?.unreadCount&&<View testID="social-unread-indicator" accessibilityLabel={`${socialNews.data.unreadCount} notificações não lidas`} style={{position:'absolute',right:6,top:5,width:8,height:8,borderRadius:4,backgroundColor:t.primaryAction}}/>}</View>
          </View>
        </View>
        <View style={{ flex: 1 }}>{children}</View>
        <View pointerEvents="box-none" style={{ position: 'absolute', bottom: 0, left: 0, right: 0, alignItems: 'center' }}><View pointerEvents="box-none" style={{ width: '100%', maxWidth: Focus.width, height: navigationHeight + navigationBottom }}><FloatingBottomNavigation bottom={navigationBottom} onHeightChange={setNavigationHeight} /></View></View>
      </View>
      {notifications && <StudentNotifications socialNews={socialNews} close={() => setNotifications(false)} />}
    </SafeAreaView>
    </BottomNavigationInsetContext.Provider>
  </ThemeOverrideContext.Provider>;
}

function StudentNotifications({ close, socialNews }: { close: () => void; socialNews: ReturnType<typeof useResource<SocialNews>> }) {
  const t = useTheme();
  const plans = useResource<Plan[]>("/me/workout-plans");
  return <Dialog title="Notificações" onClose={close}>
    <View style={{ gap: 16 }}>
      <SocialNotificationList resource={socialNews} close={close}/>
      <Label muted>Publicações do seu professor</Label>
      <Notice error>{plans.error}</Notice>
      {plans.loading ? <Label>Carregando publicações…</Label> : plans.error ? <Button onPress={() => void plans.reload()}>Tentar novamente</Button> : !plans.data?.length ? <Label>Nenhum treino publicado por enquanto.</Label> : plans.data.map(plan => <Pressable key={plan.id} accessibilityRole="link" onPress={() => { close(); router.push("/treinos"); }} style={{ padding: 16, borderWidth: 1, borderRadius: 12, borderColor: t.border, gap: 4 }}>
        <Label bold>{plan.title}</Label><Label muted>{plan.publishedAt ? new Date(plan.publishedAt).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" }) : "Treino disponível"}</Label>
      </Pressable>)}
    </View>
  </Dialog>;
}
