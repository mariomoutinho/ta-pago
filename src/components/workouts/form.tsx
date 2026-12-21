import { createContext, useContext, useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { View } from "react-native";
import { Button, Notice, s } from "@/components/personal/ui";
import { FormattedField } from "@/components/personal/formatted-field";
import { message } from "@/features/personal/api";
import { useIsFocused, usePreventRemove } from 'expo-router/react-navigation';
import { useNavigation } from 'expo-router';
import { useProfessionalNavigation } from '../studio/navigation-guard';
import { FloatingBackButton } from '../studio/floating-back-button';

type SaveOptions = { composition?: boolean; navigation?: boolean };
const SaveFormContext = createContext<{ busy: boolean; error: string; submit: (options?: SaveOptions) => Promise<boolean> } | null>(null);
export const useSaveForm = () => useContext(SaveFormContext);
function FormNavigation({ dirty, discard, label }: { dirty: boolean; discard: () => void; label?: string }) {
  const guard = useProfessionalNavigation(), form = useSaveForm(), id = useId(), navigation = useNavigation();
  const focused = useIsFocused(), update = guard?.update;
  useLayoutEffect(() => { if (form) update?.(id, focused ? { dirty, discard, save: () => form.submit({ navigation: true }) } : null); });
  useEffect(() => () => update?.(id, null), [update, id]);
  usePreventRemove(dirty && focused && !!guard, ({ data }) => guard?.request(() => navigation.dispatch(data.action)));
  return label ? <FloatingBackButton label={label} disabled={form?.busy} onPress={() => guard ? guard.request(discard) : discard()} /> : null;
}

export function SaveForm({
  children,
  save,
  cancel,
  label = "Salvar",
  hideActions = false,
  navigationGuard,
}: {
  children: ReactNode;
  save: (options?: SaveOptions) => Promise<void>;
  cancel: () => void;
  label?: string;
  hideActions?: boolean;
  navigationGuard?: { dirty: boolean; discard: () => void; label?: string };
}) {
  const guard = useProfessionalNavigation();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);
  async function submit(options?: SaveOptions) {
    if (lock.current) return false;
    lock.current = true; setBusy(true); setError('');
    try { await save(options); return true; }
    catch (e) { setError(message(e)); return false; }
    finally { lock.current = false; setBusy(false); }
  }
  return (
    <SaveFormContext.Provider value={{ busy, error, submit }}><View style={{ gap: 12 }}>
      {navigationGuard && <FormNavigation {...navigationGuard}/>}
      {children}
      <Notice error>{error}</Notice>
      <View style={[s.row, hideActions && { display: "none" }]}>
        <Button
          disabled={busy}
          onPress={() => void submit()}
        >
          {busy ? "Salvando…" : label}
        </Button>
        <Button disabled={busy} variant="secondary" onPress={() => navigationGuard ? guard ? guard.request(navigationGuard.discard) : navigationGuard.discard() : cancel()}>
          Cancelar
        </Button>
      </View>
    </View></SaveFormContext.Provider>
  );
}
export function TextFields<T extends object>({
  value,
  fields,
  change,
}: {
  value: T;
  fields: readonly (readonly [keyof T, string, "date"?])[];
  change: (next: T) => void;
}) {
  return (
    <>
      {fields.map(([key, label, format]) => (
        <FormattedField
          key={String(key)}
          label={label}
          format={format}
          value={String(value[key] ?? "")}
          multiline={/Orientações|Observações|Descrição/.test(label)}
          onChangeText={(text) => change({ ...value, [key]: text })}
        />
      ))}
    </>
  );
}
