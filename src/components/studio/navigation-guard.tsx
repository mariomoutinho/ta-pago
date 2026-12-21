import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Button, Dialog, Label, Notice } from '@/components/personal/ui';
import { installBrowserNavigationGuard } from './browser-navigation-guard';

export type EditorGuard = { dirty: boolean; save: () => Promise<boolean>; discard: () => void };
type NavigationGuard = { dirty: boolean; hasEditor: boolean; update: (id: string, entry: EditorGuard | null) => void; request: (action: () => void) => void; markSaved: () => void };
const Context = createContext<NavigationGuard | null>(null);
const CollectionContext = createContext<Map<string, { selected: string[]; scroll: number }> | null>(null);
export const useCollectionNavigationState = () => useContext(CollectionContext);
export const useProfessionalNavigation = () => useContext(Context);

/** Compartilha a proteção do editor entre retorno, abas, sidebar e histórico. */
export function ProfessionalNavigationProvider({ children }: { children: ReactNode }) {
  const editor = useRef<{ id: string; entry: EditorGuard } | null>(null);
  const [collections] = useState(() => new Map<string, { selected: string[]; scroll: number }>());
  const [dirty, setDirty] = useState(false), [hasEditor, setHasEditor] = useState(false);
  const [pending, setPending] = useState<(() => void) | null>(null), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const lock = useRef(false);
  const update = useCallback((id: string, entry: EditorGuard | null) => {
    if (!entry && editor.current?.id !== id) return;
    editor.current = entry ? { id, entry } : null; setDirty(!!entry?.dirty); setHasEditor(!!entry);
  }, []);
  const request = useCallback((action: () => void) => {
    if (editor.current?.entry.dirty) { setError(''); setPending(() => action); } else action();
  }, []);
  const markSaved = useCallback(() => { if (editor.current) editor.current.entry.dirty = false; setDirty(false); }, []);
  useEffect(() => installBrowserNavigationGuard(() => !!editor.current?.entry.dirty, request), [request]);
  useEffect(() => {
    if (!dirty || typeof window === 'undefined') return;
    const prevent = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', prevent); return () => window.removeEventListener('beforeunload', prevent);
  }, [dirty]);
  function leave() {
    const action = pending;
    if (editor.current) editor.current.entry.dirty = false;
    setPending(null);
    action?.();
  }
  return <Context.Provider value={{ dirty, hasEditor, update, request, markSaved }}><CollectionContext.Provider value={collections}>{children}</CollectionContext.Provider>
    {pending && <Dialog title="Você possui alterações não salvas." onClose={() => { if (!busy) setPending(null); }} closeOnBackdrop>
      <Label>Salve as alterações antes de voltar ou descarte somente o que ainda não foi salvo.</Label>
      <Notice error>{error}</Notice>
      <Button disabled={busy} onPress={async () => {
        if (lock.current) return; lock.current = true; setBusy(true); setError('');
        try { if (await editor.current?.entry.save()) leave(); else setError('Não foi possível salvar. Confira os campos ou confirme a prescrição aberta antes de tentar novamente.'); }
        finally { lock.current = false; setBusy(false); }
      }}>{busy ? 'Salvando…' : 'Salvar e voltar'}</Button>
      <Button disabled={busy} variant="danger" onPress={leave}>Descartar alterações</Button>
      <Button disabled={busy} variant="secondary" onPress={() => setPending(null)}>Continuar editando</Button>
    </Dialog>}
  </Context.Provider>;
}
