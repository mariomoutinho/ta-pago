import type { LucideIcon } from 'lucide-react-native';
import { Platform, Text, type ViewStyle } from 'react-native';
import { StudioAction } from '@/components/studio/controls';
import { Fonts } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export function PrescriptionAction({ title, icon: Icon, onPress, primary = false, accent = false, disabled = false, expanded, label, style }: {
  title: string; icon: LucideIcon; onPress: () => void; primary?: boolean; accent?: boolean; disabled?: boolean; expanded?: boolean; label?: string; style?: ViewStyle;
}) {
  const t = useTheme(), color = primary ? t.onPrimary : accent ? t.accent : t.text;
  const gradient: ViewStyle & { backgroundImage?: string } = primary && Platform.OS === 'web' ? { backgroundImage: `linear-gradient(110deg, ${t.primaryAction}, ${t.primaryHover})` } : {};
  return <StudioAction label={label ?? title} primary={primary} expanded={expanded} disabled={disabled} onPress={onPress} style={{ ...gradient, ...(accent ? { borderColor: t.accent, backgroundColor: t.accentSoft } : {}), ...style }}>
    <Icon size={18} strokeWidth={1.75} color={color} />
    <Text style={{ fontFamily: Fonts.sans, color, fontSize: 13, fontWeight: '600', flexShrink: 1 }}>{title}</Text>
  </StudioAction>;
}
