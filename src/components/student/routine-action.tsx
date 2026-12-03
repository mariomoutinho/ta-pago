import { Platform, Pressable, Text, type AccessibilityRole, type AccessibilityState, type ViewStyle } from "react-native";
import ChevronRight from "lucide-react-native/icons/chevron-right";
import type { LucideIcon } from "lucide-react-native";
import { Fonts } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";

export function RoutineAction({ children, icon: Icon, onPress, primary = false, completion = false, completed = false, disabled = false, role = "button", state, centered = false }: {
  children: string; icon: LucideIcon; onPress: () => void; primary?: boolean; completion?: boolean;
  completed?: boolean; disabled?: boolean; role?: AccessibilityRole; state?: AccessibilityState;
  centered?: boolean;
}) {
  const t = useTheme();
  const color = primary ? "#FFFFFF" : completed ? t.success : t.text;
  const gradient = `linear-gradient(110deg, ${t.primaryAction}, ${t.primaryHover})`;
  const fill: ViewStyle & { backgroundImage?: string } = primary
    ? Platform.OS === "web" ? { backgroundImage: gradient } : { experimental_backgroundImage: gradient }
    : {};
  return <Pressable accessibilityRole={role} accessibilityLabel={children} accessibilityState={{ ...state, disabled }}
    disabled={disabled} onPress={onPress} style={({ pressed }) => [{
      minHeight: primary ? 52 : 48, paddingHorizontal: 16, paddingVertical: 12, borderRadius: 14,
      flexDirection: "row", alignItems: "center", justifyContent: centered ? "center" : undefined, gap: centered ? 8 : 12, borderWidth: 1,
      borderColor: primary ? t.accent : completed ? t.success : completion ? t.textSecondary : t.border,
      backgroundColor: primary ? t.primaryAction : completion ? t.background : t.backgroundElement,
      opacity: pressed ? 0.72 : disabled && !completed ? 0.55 : 1,
      ...(primary ? { boxShadow: `0px 4px 18px ${t.accent}30` } : {}),
    }, fill]}>
    <Icon size={22} strokeWidth={1.8} color={color} />
    <Text style={{ flex: centered ? undefined : 1, flexShrink: 1, minWidth: 0, textAlign: centered ? "center" : undefined, fontFamily: Fonts.sans, fontSize: 14, lineHeight: 20, fontWeight: "700", color }}>{children}</Text>
    {!completion && !centered && <ChevronRight size={21} strokeWidth={1.8} color={primary ? color : t.textSecondary} />}
  </Pressable>;
}
