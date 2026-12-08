import { useMemo, useRef, useState, type ReactNode } from 'react';
import { Modal, PanResponder, Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Label } from '@/components/personal/ui';
import { useTheme } from '@/hooks/use-theme';
import { combinationRules, methodNames } from '../../../shared/training-methods';
import type { Prescription } from '../../../shared/workouts';
import { IconButton } from '../studio/controls';
import Info from 'lucide-react-native/icons/info';
type Anchor = { x: number; y: number; width: number; height: number };

/** Painel contextual no desktop; folha inferior no mobile, com retorno e gesto de fechamento. */
export function MethodInfo({ title, close, children, anchor }: { title: string; close: () => void; children: ReactNode; anchor?: Anchor }) {
  const t = useTheme(), { width, height } = useWindowDimensions(), insets = useSafeAreaInsets();
  const mobile = width < 768;
  const pan = useMemo(() => PanResponder.create({ onMoveShouldSetPanResponder: (_, g) => g.dy > 12 && Math.abs(g.dx) < 25, onPanResponderRelease: (_, g) => { if (g.dy > 55) close(); } }), [close]);
  return <Modal transparent visible animationType="fade" onRequestClose={close}>
    <View style={{ flex: 1, backgroundColor: t.overlay, justifyContent: mobile ? 'flex-end' : 'center', alignItems: mobile ? 'stretch' : 'flex-end', padding: mobile ? 0 : 24 }}>
      <Pressable accessibilityLabel="Fechar informações" onPress={close} style={{ position: 'absolute', inset: 0 }} />
      <View accessibilityViewIsModal style={{ backgroundColor: t.background, borderColor: t.border, borderWidth: 1, borderRadius: mobile ? 22 : 14, padding: 18, paddingBottom: Math.max(18, insets.bottom), maxHeight: '85%', width: mobile ? '100%' : 380, ...(!mobile && anchor ? { position: 'absolute', left: Math.max(24, Math.min(anchor.x, width - 404)), top: Math.max(24, Math.min(anchor.y + anchor.height + 6, height - 440)) } : {}) }}>
        {mobile && <View {...pan.panHandlers} accessibilityLabel="Arraste para baixo para fechar" style={{ height: 25, alignItems: 'center' }}><View style={{ width: 42, height: 4, borderRadius: 2, backgroundColor: t.controlBorder }} /></View>}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><View style={{ flex: 1 }}><Label bold size={17}>{title}</Label></View><Button label="Fechar painel" variant="secondary" onPress={close}>×</Button></View>
        <ScrollView style={{ marginTop: 12 }}><View style={{ gap: 12 }}>{children}</View></ScrollView>
      </View>
    </View>
  </Modal>;
}

export function MethodRulesButton({ items }: { items: Prescription[] }) {
  const t = useTheme(), control = useRef<View>(null), [open, setOpen] = useState(false), [anchor, setAnchor] = useState<Anchor>();
  const config = items[0].combination, name = config?.name ?? items.map(item => item.exercise?.name).join(' + ');
  return <View ref={control}><IconButton label={'Regras de ' + name} tooltip="Consultar a ordem, as séries e os intervalos do grupo." onPress={() => { control.current?.measureInWindow((x, y, width, height) => setAnchor({ x, y, width, height })); setOpen(true); }}><Info size={17} color={t.accent} /></IconButton>
    {open && <MethodInfo title={config ? 'Regras do ' + methodNames[config.method].toLowerCase() : items.map(item => item.exercise?.name ?? 'Exercício').join(' + ')} anchor={anchor} close={() => setOpen(false)}>{config ? combinationRules(config, items).map(rule => <Label key={rule} size={13}>{rule}</Label>) : <Label>Execute os exercícios em sequência e descanse somente após o último. Edite a combinação para personalizar o método.</Label>}</MethodInfo>}
  </View>;
}
