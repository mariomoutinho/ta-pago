import { Pressable, View } from 'react-native';
import Check from 'lucide-react-native/icons/check';
import { Label } from '@/components/personal/ui';
import { useTheme } from '@/hooks/use-theme';
export function SetCounter({ name, remaining, disabled, register, stage, compact = false }: { name: string; remaining: number; disabled: boolean; register: () => void; stage?: { current: number; total: number }; compact?: boolean }) {
  const t = useTheme();
  return <Pressable accessibilityRole="button" accessibilityLabel={remaining ? stage ? `Registrar etapa ${stage.current} de ${stage.total} de ${name}: ${remaining} séries restantes` : `Registrar série de ${name}: ${remaining} restantes` : `${name}: concluído`} accessibilityState={{ disabled: disabled || !remaining }} disabled={disabled || !remaining} onPress={register}
    style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 8, borderWidth: 1, borderColor: remaining ? t.border : t.accent, backgroundColor: remaining ? t.backgroundElement : t.primaryAction, opacity: pressed ? 0.7 : disabled && remaining ? 0.6 : 1, alignItems: 'center', justifyContent: 'center' })}>
    {compact && remaining === 1 ? <View style={{ width: 17, height: 17, borderRadius: 4, borderWidth: 1, borderColor: t.accent }} /> : remaining ? <Label size={compact ? 13 : 18} bold>{remaining}</Label> : <Check size={compact ? 18 : 22} color={t.onPrimary} />}
  </Pressable>;
}
