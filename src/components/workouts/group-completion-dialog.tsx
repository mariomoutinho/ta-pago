import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Button, Dialog, Label, Notice } from '@/components/personal/ui';
import { useTheme } from '@/hooks/use-theme';
import { message } from '@/features/personal/api';
import type { GroupCompletionMode } from '../../../shared/training-methods';

export function GroupCompletionChoices({ value, change, disabled = false }: { value: GroupCompletionMode | null; change: (mode: GroupCompletionMode) => void; disabled?: boolean }) {
  const t = useTheme();
  return <View accessibilityRole="radiogroup" accessibilityLabel="Marcação da combinação" style={{ gap: 8 }}>
    {([{ value: 'individual', label: 'Cada exercício individualmente', description: 'O aluno marca cada exercício do grupo separadamente, mesmo sem descanso.' }, { value: 'together', label: 'Grupo como um exercício', description: 'No treino principal, um toque registra a série do grupo sem intervalo interno. Na preparação, as marcações continuam individuais.' }] as const).map(option => <Pressable key={option.value} accessibilityRole="radio" accessibilityLabel={option.label} accessibilityState={{ checked: value === option.value, disabled }} aria-checked={value === option.value} disabled={disabled} onPress={() => change(option.value)} style={{ minHeight: 64, borderRadius: 10, borderWidth: 1, borderColor: value === option.value ? t.accent : t.border, backgroundColor: value === option.value ? t.accentSoft : t.backgroundElement, padding: 12, gap: 4, opacity: disabled ? 0.6 : 1 }}>
      <Label bold size={13}>{option.label}</Label><Label muted size={12}>{option.description}</Label>
    </Pressable>)}
  </View>;
}

export function GroupCompletionDialog({ initial, save, close }: { initial?: GroupCompletionMode; save: (mode: GroupCompletionMode) => Promise<void>; close: () => void }) {
  const [mode, setMode] = useState<GroupCompletionMode | null>(initial ?? null), [busy, setBusy] = useState(false), [error, setError] = useState('');
  return <Dialog title="Como o aluno deve marcar a combinação?" onClose={() => { if (!busy) close(); }}>
    <View style={{ gap: 12 }}><GroupCompletionChoices value={mode} change={setMode} disabled={busy} /><Label muted size={12}>Essa escolha não altera os descansos prescritos.</Label><Notice error>{error}</Notice>
      <Button disabled={!mode || busy} onPress={async () => { if (!mode || busy) return; setBusy(true); setError(''); try { await save(mode); close(); } catch (e) { setError(message(e)); } finally { setBusy(false); } }}>{busy ? 'Salvando…' : 'Confirmar marcação'}</Button>
      <Button variant="secondary" disabled={busy} onPress={close}>Cancelar</Button>
    </View>
  </Dialog>;
}
