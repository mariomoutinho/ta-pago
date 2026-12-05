import { useState, type ReactNode } from "react";
import { Platform, Pressable, Text, View, type ViewStyle } from "react-native";
import { Fonts } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";

export const studioWebProps = Platform.OS === "web" ? { dataSet: { studioInteractive: "true" } } : {};
export function IconButton({ label, children, onPress, expanded, disabled = false, selected }: { label: string; children: ReactNode; onPress: () => void; expanded?: boolean; disabled?: boolean; selected?: boolean }) {
  const t = useTheme();
  const [focused, setFocused] = useState(false), [hovered, setHovered] = useState(false);
  return <Pressable {...studioWebProps} aria-expanded={expanded} aria-pressed={selected} disabled={disabled} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ expanded, disabled }}
    onPress={onPress} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} onHoverIn={() => setHovered(true)} onHoverOut={() => setHovered(false)}
    style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 10, borderWidth: 1, borderColor: focused ? t.focusRing : selected ? t.accent : t.controlBorder, alignItems: "center", justifyContent: "center", backgroundColor: selected ? t.accentSoft : pressed || hovered ? t.backgroundSelected : t.background, opacity: disabled ? 0.45 : pressed ? 0.8 : 1 })}>
    {children}
  </Pressable>;
}

export function StudioAction({ children, onPress, primary = false, label, disabled = false, expanded, style }: { children: ReactNode; onPress: () => void; primary?: boolean; label?: string; disabled?: boolean; expanded?: boolean; style?: ViewStyle }) {
  const t = useTheme();
  const [focused, setFocused] = useState(false), [hovered, setHovered] = useState(false);
  return <Pressable {...studioWebProps} aria-expanded={expanded} accessibilityRole="button" accessibilityLabel={label} disabled={disabled}
    onPress={onPress} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} onHoverIn={() => setHovered(true)} onHoverOut={() => setHovered(false)}
    style={({ pressed }) => [{ minHeight: 44, paddingHorizontal: 18, paddingVertical: 10, borderRadius: 10, borderWidth: 1, borderColor: focused || primary ? t.accent : t.border, backgroundColor: primary ? hovered || pressed ? t.primaryHover : t.primaryAction : hovered || pressed ? t.backgroundSelected : t.backgroundElement, alignItems: "center", justifyContent: "center", opacity: disabled ? 0.45 : pressed ? 0.8 : 1 }, style]}>
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 }}>
      {typeof children === "string" ? <Text style={{ fontFamily: Fonts.sans, fontSize: 13, fontWeight: "600", color: primary ? t.onPrimary : t.text }}>{children}</Text> : children}
    </View>
  </Pressable>;
}
