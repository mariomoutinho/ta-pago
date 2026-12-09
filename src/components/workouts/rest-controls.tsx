import { Pressable, Text, View } from 'react-native';
import Pause from 'lucide-react-native/icons/pause';
import Play from 'lucide-react-native/icons/play';
import FastForward from 'lucide-react-native/icons/fast-forward';
import Undo2 from 'lucide-react-native/icons/undo-2';
import { Label } from '@/components/personal/ui';
import { useTheme } from '@/hooks/use-theme';
import { Fonts } from '@/constants/theme';
import { formatRest } from '../../../shared/rest-timer';
import type { PendingSet } from '../../../shared/workouts';

export function RestControls({ pending, remainingMs, busy, act, hideUndo = false }: { pending: PendingSet; remainingMs: number; busy: boolean; act: (action: 'pause' | 'resume' | 'finish' | 'cancel') => void; hideUndo?: boolean }) {
  const t = useTheme(), paused = pending.pausedMs !== null, seconds = Math.ceil(remainingMs / 1000);
  return <View testID="student-rest-controls" style={{ gap: 8, paddingTop: 10, borderTopWidth: 1, borderColor: t.border }}>
    <Label size={12}>{pending.kind === 'exercise' ? 'Descanso entre exercícios' : 'Descanso entre séries'}</Label>
    <View accessibilityRole="timer" accessibilityLabel={`Descanso: ${formatRest(seconds)}`} style={{ alignItems: 'center' }}><Text style={{ fontFamily: Fonts.sans, color: t.text, fontSize: 38, lineHeight: 44, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{formatRest(seconds)}</Text></View>
    {paused && <View style={{ alignSelf: 'center', flexDirection: 'row', gap: 5, paddingVertical: 4, paddingHorizontal: 10, borderRadius: 12, backgroundColor: t.accentSoft }}><Pause size={12} color={t.accent} /><Text style={{ fontFamily: Fonts.sans, color: t.accent, fontSize: 11 }}>Descanso pausado</Text></View>}
    <View accessibilityRole="progressbar" accessibilityLabel="Tempo de descanso restante" accessibilityValue={{ min: 0, max: pending.durationMs, now: remainingMs }} style={{ height: 4, borderRadius: 2, overflow: 'hidden', backgroundColor: t.border }}><View style={{ height: 4, backgroundColor: t.accent, width: `${Math.min(100, remainingMs / pending.durationMs * 100)}%` }} /></View>
    <View style={{ flexDirection: 'row', gap: 6 }}>
      {([{ label: paused ? 'Retomar' : 'Pausar', action: paused ? 'resume' : 'pause', Icon: paused ? Play : Pause }, { label: 'Pular', action: 'finish', Icon: FastForward }, { label: 'Desfazer', action: 'cancel', Icon: Undo2 }] as const).filter(control=>!hideUndo||control.action!=='cancel').map(({ label, action, Icon }) => <Pressable key={action} accessibilityRole="button" accessibilityLabel={label} disabled={busy} onPress={() => act(action)} style={({ pressed }) => ({ flex: 1, minWidth: 0, minHeight: 44, borderWidth: 1, borderColor: paused && action === 'resume' ? t.accent : t.border, borderRadius: 7, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, backgroundColor: paused && action === 'resume' ? t.primaryAction : t.backgroundElement, opacity: busy ? 0.5 : pressed ? 0.7 : 1 })}><Icon size={14} color={paused && action === 'resume' ? '#fff' : t.accent} /><Text style={{ fontFamily: Fonts.sans, fontSize: 11, fontWeight: '600', color: paused && action === 'resume' ? '#fff' : t.text }}>{label}</Text></Pressable>)}
    </View>
    <Text style={{ fontFamily: Fonts.sans, color: t.textSecondary, fontSize: 10, textAlign: 'center', lineHeight: 15 }}>{paused ? 'O tempo permanecerá daqui até você retomar.' : 'Série pendente. A confirmação ocorre ao terminar ou pular o descanso.'}</Text>
  </View>;
}
