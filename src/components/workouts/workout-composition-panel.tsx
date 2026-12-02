import { ScrollView, View } from 'react-native';
import type { ReactNode } from 'react';
import { Button, Label, Notice } from '@/components/personal/ui';
import { useTheme } from '@/hooks/use-theme';
export function WorkoutCompositionPanel({ name, count, busy, error, close, save, resume, view, children }: {
  name: string; count: number; busy: boolean; error: string; close: () => void; save: () => void; resume: () => void; view: () => void; children: ReactNode;
}) {
  const t = useTheme();
  return <View style={{ height: '100%', backgroundColor: t.backgroundElement, borderWidth: 1, borderColor: t.border, borderRadius: 12, overflow: 'hidden' }}>
    <View style={{ padding: 16, gap: 6 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><Label bold size={20}>Treino atual</Label><Button label="Fechar painel do treino" variant="secondary" disabled={busy} onPress={close}>×</Button></View>
      <Label muted size={12}>Exercícios já incluídos neste treino</Label>
      <Label size={12}>{name}</Label>
      <View style={{ alignSelf: 'flex-start', backgroundColor: t.accentSoft, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4 }}><Label size={12} bold>{count} {count === 1 ? 'exercício' : 'exercícios'}</Label></View>
    </View>
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 12, paddingBottom: 12 }}>{!count && <Label muted>Nenhum exercício incluído.</Label>}{children}</ScrollView>
    <View style={{ padding: 12, gap: 8, borderTopWidth: 1, borderTopColor: t.border }}>
      <Notice error>{error}</Notice>
      <Button disabled={busy || !count} onPress={save}>{busy ? 'Salvando…' : '✓ Salvar treino'}</Button>
      <View style={{ flexDirection: 'row', gap: 8 }}><View style={{ flex: 1 }}><Button disabled={busy} variant="secondary" onPress={resume}>Continuar editando</Button></View><View style={{ flex: 1 }}><Button disabled={busy} variant="secondary" onPress={view}>Ver treino</Button></View></View>
    </View>
  </View>;
}
