import { createContext, useContext, useRef, useState, type ReactNode } from "react";
import { View } from "react-native";
import { Button, Notice, s } from "@/components/personal/ui";
import { FormattedField } from "@/components/personal/formatted-field";
import { message } from "@/features/personal/api";

type SaveOptions = { composition?: boolean };
const SaveFormContext = createContext<{ busy: boolean; error: string; submit: (options?: SaveOptions) => Promise<boolean> } | null>(null);
export const useSaveForm = () => useContext(SaveFormContext);

export function SaveForm({
  children,
  save,
  cancel,
  label = "Salvar",
  hideActions = false,
}: {
  children: ReactNode;
  save: (options?: SaveOptions) => Promise<void>;
  cancel: () => void;
  label?: string;
  hideActions?: boolean;
}) {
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
      {children}
      <Notice error>{error}</Notice>
      <View style={[s.row, hideActions && { display: "none" }]}>
        <Button
          disabled={busy}
          onPress={() => void submit()}
        >
          {busy ? "Salvando…" : label}
        </Button>
        <Button disabled={busy} variant="secondary" onPress={cancel}>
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
