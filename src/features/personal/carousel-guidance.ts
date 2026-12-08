import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { isCapacitor, readNativeSetting, writeNativeSetting } from '../native/capacitor';
import { useSession } from './auth';

// Mesmos adaptadores das preferências de tema; somente a compreensão do gesto é persistida.
const understood = new Set<string>(), offered = new Set<string>();
const listeners = new Set<() => void>();
export function useCarouselGuidance() {
  const { user } = useSession(), key = `tapago.carousel-gesture.${user?.id ?? 'anonymous'}`;
  const [ready, setReady] = useState<string>();
  const [, refresh] = useState(0);
  useEffect(() => {
    let live = true;
    const update = () => refresh(value => value + 1);
    listeners.add(update);
    void (async () => {
      try {
        const value = isCapacitor() ? await readNativeSetting(key) : Platform.OS === 'web' ? localStorage.getItem(key) : await SecureStore.getItemAsync(key);
        if (value === '1') understood.add(key);
      } catch { /* A orientação continua disponível em memória. */ }
      if (live) setReady(key);
    })();
    return () => { live = false; listeners.delete(update); };
  }, [key]);
  return {
    available: ready === key && !understood.has(key) && !offered.has(key),
    learned: understood.has(key),
    offer: () => { if (offered.has(key) || understood.has(key)) return false; offered.add(key); return true; },
    learn: () => {
      if (understood.has(key)) return;
      understood.add(key); listeners.forEach(listener => listener());
      void (async () => {
        try {
          if (isCapacitor()) await writeNativeSetting(key, '1');
          else if (Platform.OS === 'web') localStorage.setItem(key, '1');
          else await SecureStore.setItemAsync(key, '1');
        } catch { /* Sem armazenamento, não repete nesta sessão. */ }
      })();
    },
  };
}
