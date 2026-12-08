import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { Button, Label, Notice } from '@/components/personal/ui';
import { api, message } from '@/features/personal/api';
import { editorPreferencesSchema } from '../../../shared/training-methods';
import { ExerciseCheckbox } from './exercise-checkbox';
import { MethodInfo } from './method-info';
import { useSession } from '@/features/personal/auth';
type Preferences = ReturnType<typeof editorPreferencesSchema.parse>;
const listeners = new Map<string, Set<(value: Preferences) => void>>();

export function useEditorPreferences(enabled: boolean) {
  const { user } = useSession();
  const accountId = user?.id ?? '';
  const [stored, setStored] = useState(() => ({ accountId, value: editorPreferencesSchema.parse({}) }));
  const preferences = stored.accountId === accountId ? stored.value : editorPreferencesSchema.parse({});
  const setPreferences = useCallback((value: Preferences) => setStored({ accountId, value }), [accountId]);
  const [error, setError] = useState(''), [busy, setBusy] = useState(false);
  useEffect(() => { let active = true; const subscribers = listeners.get(accountId) ?? new Set(); listeners.set(accountId, subscribers); subscribers.add(setPreferences); if (enabled) void api('/editor-preferences').then(value => { if (active) setPreferences(editorPreferencesSchema.parse(value)); }).catch(e => { if (active) setError(message(e)); }); return () => { active = false; subscribers.delete(setPreferences); }; }, [enabled, accountId, setPreferences]);
  return { preferences, error, busy, save: async (next: typeof preferences) => {
    setBusy(true); setError('');
    try { const saved = editorPreferencesSchema.parse(await api('/editor-preferences', 'PUT', next)); listeners.get(accountId)?.forEach(listener => listener(saved)); }
    catch (e) { setError(message(e)); } finally { setBusy(false); }
  } };
}
export function EditorPreferences({ state, close }: { state: ReturnType<typeof useEditorPreferences>; close: () => void }) {
  return <MethodInfo title="Preferências do editor" close={close}>
    {([['automaticTips', 'Exibir dicas automaticamente'], ['contextualSummaries', 'Exibir resumos contextuais adicionais'], ['suggestions', 'Exibir sugestões de prescrição'], ['successNotifications', 'Exibir notificações de sucesso']] as const).map(([key, label]) => <View key={key} style={{ flexDirection: 'row', alignItems: 'center' }}><ExerciseCheckbox label={label} checked={state.preferences[key]} disabled={state.busy} toggle={() => void state.save({ ...state.preferences, [key]: !state.preferences[key] })} /><View style={{ flex: 1 }}><Label size={13}>{label}</Label></View></View>)}
    <Label muted size={12}>Erros e dados essenciais da prescrição permanecem sempre visíveis.</Label><Notice error>{state.error}</Notice><Button variant="secondary" onPress={close}>Concluir</Button>
  </MethodInfo>;
}
