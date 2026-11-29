import { Image, Platform, Pressable, Text, View, type ViewStyle } from "react-native";
import BicepsFlexed from "lucide-react-native/icons/biceps-flexed";
import CalendarDays from "lucide-react-native/icons/calendar-days";
import Dumbbell from "lucide-react-native/icons/dumbbell";
import Play from "lucide-react-native/icons/play";
import Target from "lucide-react-native/icons/target";
import { Fonts } from "@/constants/theme";
import { ThemeOverrideContext, useTheme } from "@/hooks/use-theme";
import { useAppColorScheme } from "@/hooks/theme-preference";
import { formatDate } from "@/features/personal/api";
import { Label, Notice } from "@/components/personal/ui";
import { WorkoutFeedbacks } from "@/components/workouts/feedbacks";
import { RoutineAction } from "./routine-action";
import type { Plan } from "../../../shared/workouts";

export function StudentRoutineDetails({ plan, openWorkout, reload }: {
  plan: Plan; openWorkout: (id: string | number) => void; reload: () => Promise<void>;
}) {
  const t = useTheme();
  const dark = useAppColorScheme() === "dark";
  const banner = t;
  const gradient = `linear-gradient(110deg, ${banner.background} 5%, ${banner.accentSoft} 100%)`;
  const background: ViewStyle & { backgroundImage?: string } = Platform.OS === "web"
    ? { backgroundImage: gradient } : { experimental_backgroundImage: gradient };
  const fade = `linear-gradient(90deg, ${banner.background} 5%, ${banner.background}E6 35%, ${banner.background}00 100%)`;
  const fadeStyle: ViewStyle & { backgroundImage?: string } = Platform.OS === "web"
    ? { backgroundImage: fade } : { experimental_backgroundImage: fade };
  return <View style={{ gap: 20 }}>
    <ThemeOverrideContext.Provider value={banner}>
    <View testID="student-routine-banner" style={[{ position: "relative", overflow: "hidden", borderRadius: 18,
      borderWidth: 1, borderColor: `${banner.accent}66`, backgroundColor: banner.background, minHeight: 132,
      boxShadow: `0px 6px 28px ${banner.accent}0D`, justifyContent: "center" }, background]}>
      <Image source={dark ? require("../../../assets/images/routine-dumbbells.png") : require("../../../assets/images/routine-dumbbells-light.png")} accessible={false}
        resizeMode="cover" style={{ position: "absolute", right: 0, top: 0, height: "100%", width: "65%", opacity: dark ? 0.7 : 1 }} />
      <View pointerEvents="none" style={[{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }, fadeStyle]} />
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 16 }}>
        <View style={{ width: 46, height: 46, borderRadius: 13, backgroundColor: banner.accentSoft, alignItems: "center", justifyContent: "center" }}><Dumbbell size={27} color={banner.accent} strokeWidth={1.8} /></View>
        <View style={{ flex: 1, minWidth: 0, gap: 7 }}>
          <Text style={{ fontFamily: Fonts.sans, fontSize: 18, lineHeight: 24, fontWeight: "700", color: banner.text }}>{plan.title}</Text>
          <View style={{ flexDirection: "row", gap: 6, alignItems: "center" }}><CalendarDays size={14} color={banner.textSecondary} /><View style={{ flex: 1 }}><Label size={11} muted>{formatDate(plan.startsAt)} – {plan.endsAt ? formatDate(plan.endsAt) : "Sem término definido"}</Label></View></View>
          <View style={{ flexDirection: "row", gap: 6, alignItems: "center" }}><Target size={14} color={banner.textSecondary} /><View style={{ flex: 1 }}><Label size={12} muted>{[plan.objective, plan.difficulty].filter(Boolean).join(" · ")}</Label></View></View>
        </View>
      </View>
    </View>
    </ThemeOverrideContext.Provider>
    {!!plan.instructions && <View style={{ gap: 4 }}><Label size={13} bold>Orientações</Label><Label size={13} muted>{plan.instructions}</Label></View>}
    <View style={{ gap: 12 }}>
      <Text accessibilityRole="header" style={{ fontFamily: Fonts.sans, fontSize: 16, lineHeight: 24, color: t.text, fontWeight: "700", paddingHorizontal: 4 }}>{plan.workouts.length > 1 ? "Treinos da rotina" : "Treino da rotina"}</Text>
      {!plan.workouts.length && <Notice>Esta rotina ainda não possui treinos.</Notice>}
      {plan.workouts.map((workout, index) => <View key={workout.id ?? index} testID="student-routine-workout" style={{ padding: 14, borderRadius: 18, borderWidth: 1, borderColor: t.border, backgroundColor: t.background, gap: 12 }}>
        <Pressable accessibilityRole="button" accessibilityLabel={workout.name + (workout.subtitle ? ` · ${workout.subtitle}` : "")} onPress={() => openWorkout(workout.id ?? index)} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 13, marginBottom: 4, minHeight: 52, opacity: pressed ? 0.72 : 1 })}>
          <View style={{ width: 52, height: 52, borderRadius: 15, backgroundColor: t.accentSoft, alignItems: "center", justifyContent: "center" }}><BicepsFlexed size={29} strokeWidth={1.6} color={t.accent} /></View>
          <View style={{ flex: 1, minWidth: 0, gap: 2 }}><Label size={16} bold>{workout.name}</Label>
            {!!workout.subtitle && <Label size={12} muted>{workout.subtitle}</Label>}
            <Label size={12} muted>{workout.exercises.length} {workout.exercises.length === 1 ? "exercício prescrito" : "exercícios prescritos"}</Label>
          </View>
        </Pressable>
        <RoutineAction primary icon={Play} onPress={() => openWorkout(workout.id ?? index)}>Ver exercícios</RoutineAction>
        <WorkoutFeedbacks workout={workout} canSend={plan.status === "ativo" && plan.student?.linkStatus === "active"} reload={reload} routineStyle />
      </View>)}
    </View>
  </View>;
}
