import { useState } from 'react';
import { LayoutAnimation, Platform, Pressable, View, type ViewStyle } from 'react-native';
import FileText from 'lucide-react-native/icons/file-text';
import ChevronDown from 'lucide-react-native/icons/chevron-down';
import { Label } from '@/components/personal/ui';
import { useTheme } from '@/hooks/use-theme';

export function WorkoutGuidance({ instructions }: { instructions: string }) {
  const t = useTheme(), [open, setOpen] = useState(false);
  if (!instructions.trim()) return null;
  return <View style={{ borderWidth: 1, borderColor: t.border, backgroundColor: t.backgroundElement, borderRadius: 10, overflow: 'hidden' }}>
    <Pressable accessibilityRole="button" accessibilityLabel="Orientações gerais" aria-expanded={open} onPress={() => { if (Platform.OS !== 'web') LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut); setOpen(value => !value); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, minHeight: 64 }}>
      <View style={{ width: 36, height: 36, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: t.accentSoft }}><FileText color={t.accent} size={23} strokeWidth={1.6} /></View>
      <View style={{ flex: 1, gap: 2 }}><Label size={13} bold>Orientações gerais</Label>{!open && <Label size={11} muted>Toque para visualizar</Label>}</View><ChevronDown size={18} color={t.textSecondary} style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }} />
    </Pressable>
    {Platform.OS === 'web' ? <View aria-hidden={!open} style={{ display: 'grid', visibility: open ? 'visible' : 'hidden', gridTemplateRows: open ? '1fr' : '0fr', transition: 'grid-template-rows 180ms ease' } as unknown as ViewStyle}><View style={{ overflow: 'hidden', minHeight: 0 }}><View style={{ paddingHorizontal: 12, paddingBottom: 12 }}><Label size={12}>{instructions}</Label></View></View></View> : open && <View style={{ paddingHorizontal: 12, paddingBottom: 12 }}><Label size={12}>{instructions}</Label></View>}
  </View>;
}
