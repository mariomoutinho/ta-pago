import { useRef, useState } from 'react';
import { Modal, Pressable, View, useWindowDimensions } from 'react-native';
import Info from 'lucide-react-native/icons/info';
import { useTheme } from '@/hooks/use-theme';
import { Label } from '@/components/personal/ui';

export function ContextualInfo({ label, text }: { label: string; text: string; context?: string }) {
  const t = useTheme(), { width, height } = useWindowDimensions(), anchor = useRef<View>(null);
  const [open, setOpen] = useState(false), [position, setPosition] = useState({ left: 8, top: 8 });
  return <View ref={anchor}><Pressable accessibilityRole="button" accessibilityLabel={label} aria-expanded={open} onPress={() => { anchor.current?.measureInWindow((x, y) => setPosition({ left: Math.max(8, Math.min(x - 220, width - 276)), top: Math.max(8, Math.min(y + 44, height - 160)) })); setOpen(v => !v); }} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}><Info size={16} color={t.accent} /></Pressable>
    <Modal transparent visible={open} animationType="fade" onRequestClose={() => setOpen(false)}><Pressable accessibilityLabel="Fechar informação" onPress={() => setOpen(false)} style={{ flex: 1 }}><View accessibilityLiveRegion="polite" style={{ position: 'absolute', ...position, width: Math.min(260, width - 16), borderRadius: 10, borderWidth: 1, borderColor: t.controlBorder, padding: 12, backgroundColor: t.backgroundSelected }}><Label size={12}>{text}</Label></View></Pressable></Modal>
  </View>;
}
