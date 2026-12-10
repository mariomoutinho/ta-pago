import { Image, Text, View } from "react-native";
import { Label, s } from "./ui";
import { useAppColorScheme } from "@/hooks/theme-preference";
import { useTheme } from "@/hooks/use-theme";
import { Fonts } from '@/constants/theme';

export function Brand({ compact = false, iconOnly = false, studio = false, student = false, auth = false }: { compact?: boolean; iconOnly?: boolean; studio?: boolean; student?: boolean; auth?: boolean }) {
  const t = useTheme();
  const dark = useAppColorScheme() === "dark";
  const size = auth ? compact ? 44 : 64 : compact ? 36 : 48;
  return <View style={[s.row, { flexWrap: "nowrap", gap: 10 }]}>
    <View style={{ width: size, height: size, backgroundColor: dark ? "#000" : t.background, borderRadius: 12, overflow: "hidden" }}>
      <Image source={dark ? require("../../../assets/branding/logo-dark.png") : require("../../../assets/branding/logo-light.png")} accessibilityLabel="Logo Tá Pago" style={{ width: size, height: size }} resizeMode="contain" />
    </View>
    {!iconOnly && (auth ? <View style={{ gap: 3, flexShrink: 1 }}><Text style={{ fontFamily: Fonts.sans, color: t.text, fontSize: compact ? 21 : 28, fontWeight: '800' }}>TÁ PAGO <Text style={{ color: t.accent, fontSize: compact ? 11 : 15, fontWeight: '700' }}>PERSONAL</Text></Text><Label size={compact ? 11 : 15} muted>Presença. Evolução. Resultado.</Label></View> : <View>
      <Label size={student ? 22 : compact ? 18 : 21} bold>TÁ PAGO{!studio && !student && <Label size={10}> PERSONAL</Label>}</Label>
      {student || studio ? <Text style={{ fontSize: 9, fontWeight: "600", letterSpacing: 1.3, color: t.accent }}>{student ? "ALUNO" : "PERSONAL"}</Text> : !compact && <Label size={11} muted>Presença. Evolução. Resultado.</Label>}
    </View>)}
  </View>;
}
