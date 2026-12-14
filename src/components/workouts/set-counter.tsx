import { Pressable, View } from 'react-native';
import Check from 'lucide-react-native/icons/check';
import { Label } from '@/components/personal/ui';
import { useTheme } from '@/hooks/use-theme';
export function SetCounter({ name, remaining, disabled, register, unregister, stage, pending = false, compact = false }: { name: string; remaining: number; disabled: boolean; register: () => void; unregister?: () => void; stage?: { current: number; total: number }; pending?: boolean; compact?: boolean }) {
  const t = useTheme();
  const blocked = disabled || !remaining && !unregister;
  return <Pressable accessibilityRole={unregister ? 'checkbox' : 'button'} aria-checked={unregister ? remaining === 0 : undefined} accessibilityLabel={remaining ? stage ? `Registrar etapa ${stage.current} de ${stage.total} de ${name}: ${remaining} séries restantes` : `Registrar série de ${name}: ${remaining} restantes` : `${name}: concluído`} testID={pending ? 'pending-set-counter' : undefined} accessibilityHint={pending ? 'Toque novamente para pular o descanso e marcar a série.' : undefined} accessibilityState={{ disabled: blocked, ...(unregister ? { checked: remaining === 0 } : {}) }} disabled={blocked} onPress={!remaining && unregister ? unregister : register}
    style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 8, borderWidth: 1, borderColor: remaining ? t.border : t.accent, backgroundColor: remaining ? t.backgroundElement : t.primaryAction, opacity: pressed ? 0.7 : disabled && remaining ? 0.6 : 1, alignItems: 'center', justifyContent: 'center' })}>
    {compact && remaining === 1 ? <View style={{ width: 17, height: 17, borderRadius: 4, borderWidth: 1, borderColor: t.accent }} /> : remaining ? <Label size={compact ? 13 : 18} bold>{remaining}</Label> : <Check size={compact ? 18 : 22} color={t.onPrimary} />}
  </Pressable>;
}
