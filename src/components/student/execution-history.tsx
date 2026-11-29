import { View } from 'react-native';
import CalendarDays from 'lucide-react-native/icons/calendar-days';
import { useTheme } from '@/hooks/use-theme';
import { Label } from '@/components/personal/ui';
export function ExecutionHistory({ children }: { children: string }) {
  const t = useTheme();
  return <View style={{ minHeight: 30, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, borderWidth: 1, borderColor: t.border, backgroundColor: t.backgroundElement, flexDirection: 'row', alignItems: 'center', gap: 7 }}>
    <CalendarDays size={13} strokeWidth={1.6} color={t.textSecondary} /><View style={{ flex: 1 }}><Label size={11} muted>{children}</Label></View>
  </View>;
}
