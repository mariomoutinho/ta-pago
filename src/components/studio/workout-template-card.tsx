import type { ReactNode } from "react";
import { Platform, Text, View, useWindowDimensions } from "react-native";
import { useTheme } from "@/hooks/use-theme";
import { Fonts } from "@/constants/theme";
import { Label } from "../personal/ui";
import { StudioIcon } from "./icons";
import { GlowingIcon } from './atmosphere';

export function WorkoutTemplateCard({ name, subtitle, count, series, actions, children, controls, selected = false, folderName }: { name: string; subtitle: string; count: number; series?: number; actions: ReactNode; children?: ReactNode; controls?: ReactNode; selected?: boolean; folderName?: string }) {
  const t = useTheme(), { width } = useWindowDimensions(), mobile = width < 760;
  return <View {...(Platform.OS === "web" ? { dataSet: { studioCard: "true", studioSelected: String(selected) } } : {})} style={{ borderWidth: 1, borderColor: selected ? t.accent : t.border, borderRadius: 12, backgroundColor: selected ? t.backgroundSelected : t.background, padding: mobile ? 12 : 10, gap: 8, ...(Platform.OS === 'web' ? { backgroundImage: `radial-gradient(ellipse at 2% 100%, ${t.brand}12, transparent 55%), linear-gradient(110deg, ${t.backgroundElement}80, ${t.background} 80%)` } as import('react-native').ViewStyle : {}) }}>
    <View style={{ flexDirection: mobile ? "column" : "row", alignItems: mobile ? "stretch" : "center", justifyContent: "space-between", gap: 12 }}>
      <View style={{ flexDirection: "row", alignItems: "center", flex: 1, minWidth: 0, gap: 10 }}>
        {controls}
        <GlowingIcon size={40}><StudioIcon name="dumbbell" accent /></GlowingIcon>
        <View style={{ gap: 2, flex: 1, minWidth: 0 }}><Text style={{ fontFamily: Fonts.sans, fontSize: 17, fontWeight: "700", color: t.text }}>{name}</Text>
          <Label size={12} muted>{subtitle ? subtitle + ' · ' : ''}{count} {count === 1 ? "exercício" : "exercícios"}{series !== undefined ? ` · ${series} séries` : ''}</Label>{!!folderName && <Label size={11} muted>{folderName}</Label>}</View>
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 10 }}>{actions}</View>
    </View>
    {children}
  </View>;
}

export function WorkoutSkeleton() {
  const t = useTheme();
  return <View accessibilityRole="progressbar" accessibilityLabel="Carregando treinos do catálogo" style={{ gap: 16 }}>
    {[0, 1, 2].map(index => <View key={index} style={{ borderWidth: 1, borderColor: t.border, borderRadius: 16, padding: 24, backgroundColor: t.background, flexDirection: "row", alignItems: "center", gap: 20 }}>
      <View style={{ width: 56, height: 56, borderRadius: 14, backgroundColor: t.backgroundElement }} />
      <View style={{ gap: 10, flex: 1 }}><View style={{ height: 16, width: "40%", borderRadius: 4, backgroundColor: t.backgroundElement }} /><View style={{ height: 12, width: "25%", borderRadius: 4, backgroundColor: t.backgroundElement }} /></View>
    </View>)}
  </View>;
}
