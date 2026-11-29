import { View } from "react-native";
import Svg, { Defs, G, LinearGradient, Mask, Path, RadialGradient, Rect, Stop } from "react-native-svg";
import { Colors } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { useAppColorScheme } from "@/hooks/theme-preference";

export function RoutineGlow() {
  const t = useTheme();
  const dark = useAppColorScheme() === "dark";
  return <View pointerEvents="none" accessible={false} testID="student-routine-glow"
    style={{ position: "absolute", top: 0, left: 0, right: 0, height: 260, overflow: "hidden" }}>
    <Svg width="100%" height="100%" viewBox="0 0 480 260" preserveAspectRatio="none" accessible={false}>
      <Defs>
        <LinearGradient id="routine-fade" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="white" stopOpacity="0" />
          <Stop offset="0.22" stopColor="white" stopOpacity="1" />
          <Stop offset="1" stopColor="white" stopOpacity="0" />
        </LinearGradient>
        <Mask id="routine-glow-mask"><Rect width="480" height="260" fill="url(#routine-fade)" /></Mask>
        <RadialGradient id="routine-halo" cx="96%" cy="22%" r="72%">
          <Stop offset="0" stopColor={Colors.light.accent} stopOpacity={dark ? 0.58 : 0.32} />
          <Stop offset="0.4" stopColor={Colors.light.accent} stopOpacity={dark ? 0.22 : 0.12} />
          <Stop offset="1" stopColor={Colors.light.accent} stopOpacity="0" />
        </RadialGradient>
        <LinearGradient id="routine-arc" x1="1" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={t.accent} stopOpacity="0" />
          <Stop offset="0.5" stopColor={t.accent} stopOpacity={dark ? 0.75 : 0.55} />
          <Stop offset="1" stopColor={t.accent} stopOpacity="0" />
        </LinearGradient>
      </Defs>
      <G mask="url(#routine-glow-mask)">
      <Rect width="480" height="260" fill="url(#routine-halo)" />
      <Path d="M 510 12 C 398 13 324 43 260 116 S 185 213 128 248" fill="none" stroke="url(#routine-arc)" strokeWidth="10" opacity="0.08" />
      <Path d="M 510 12 C 398 13 324 43 260 116 S 185 213 128 248" fill="none" stroke="url(#routine-arc)" strokeWidth="1.3" />
      </G>
    </Svg>
  </View>;
}
