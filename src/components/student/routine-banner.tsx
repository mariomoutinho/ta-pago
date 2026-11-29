import { Image, Platform, Text, View, type ViewStyle } from 'react-native';
import BicepsFlexed from 'lucide-react-native/icons/biceps-flexed';
import Dumbbell from 'lucide-react-native/icons/dumbbell';
import CalendarDays from 'lucide-react-native/icons/calendar-days';
import Target from 'lucide-react-native/icons/target';
import { FocusColors } from '@/constants/focus';
import { Fonts } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useAppColorScheme } from '@/hooks/theme-preference';

export function RoutineBanner({ title, detail, period, compact = false, photo = true, brand = false }: {
  title: string; detail: string; period?: string; compact?: boolean; photo?: boolean; brand?: boolean;
}) {
  const theme = useTheme(), dark = useAppColorScheme() === 'dark' || brand;
  const t = brand ? FocusColors.dark : theme;
  const gradient = `linear-gradient(110deg, ${t.background}, ${t.accentSoft})`;
  const fade = `linear-gradient(90deg, ${t.background} 5%, ${t.background}ED 55%, ${t.background}00 100%)`;
  const background = (value: string): ViewStyle & { backgroundImage?: string } => Platform.OS === 'web' ? { backgroundImage: value } : { experimental_backgroundImage: value };
  const Icon = compact ? BicepsFlexed : Dumbbell;
  return <View testID="student-routine-banner" style={[{ minHeight: compact ? 72 : 128, borderRadius: 16, borderWidth: 1, borderColor: `${t.accent}66`, backgroundColor: t.background, overflow: 'hidden', justifyContent: 'center', boxShadow: `0px 6px 24px ${t.accent}12` }, background(gradient)]}>
    {photo && <Image accessible={false} source={dark ? require('../../../assets/images/routine-dumbbells.png') : require('../../../assets/images/routine-dumbbells-light.png')} resizeMode="cover" style={{ position: 'absolute', right: 0, top: 0, width: '65%', height: '100%', opacity: dark ? 0.8 : 1 }} />}
    <View pointerEvents="none" style={[{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }, background(fade)]} />
    <View style={{ flexDirection: 'row', alignItems: 'center', padding: 14, gap: 12 }}>
      <View style={{ width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: t.accentSoft }}><Icon size={26} color={t.accent} strokeWidth={1.7} /></View>
      <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
        <Text style={{ fontFamily: Fonts.sans, fontWeight: '700', fontSize: compact ? 16 : 18, lineHeight: 23, color: t.text }}>{title}</Text>
        {!!period && <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}><CalendarDays size={13} color={t.textSecondary} /><Text style={{ flex: 1, fontFamily: Fonts.sans, fontSize: 11, lineHeight: 16, color: t.textSecondary }}>{period}</Text></View>}
        <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>{!compact && <Target size={13} color={t.textSecondary} />}<Text style={{ flex: 1, fontFamily: Fonts.sans, fontSize: 12, lineHeight: 17, color: t.textSecondary }}>{detail}</Text></View>
      </View>
    </View>
  </View>;
}
