import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Platform, useColorScheme as useSystemColorScheme } from "react-native";
import { DarkTheme, DefaultTheme, ThemeProvider } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { Palette } from '@/constants/palette';
import { isCapacitor, readNativeSetting, writeNativeSetting } from '@/features/native/capacitor';

type ThemeMode = "light" | "dark";
type ThemePreference = { scheme: ThemeMode; toggleTheme: () => void };
const ThemePreferenceContext = createContext<ThemePreference | null>(null);
const storageKey = "tapago.theme";

export function AppThemeProvider({ children }: { children: ReactNode }) {
  const system = useSystemColorScheme();
  const [preference, setPreference] = useState<ThemeMode | null>(() => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      try { const saved = window.localStorage.getItem(storageKey); if (saved === 'light' || saved === 'dark') return saved; } catch { /* Sem armazenamento, usa o sistema. */ }
    }
    return null;
  });
  const changed = useRef(false);
  const writes = useRef(Promise.resolve());
  const scheme = preference ?? (system === "dark" ? "dark" : "light");
  useEffect(() => {
    let active = true;
    async function restore() {
      try {
        const stored = isCapacitor() ? await readNativeSetting(storageKey) : Platform.OS === "web" ? window.localStorage.getItem(storageKey) : await SecureStore.getItemAsync(storageKey);
        if (active && !changed.current && (stored === "light" || stored === "dark")) setPreference(stored);
      } catch { /* Sem armazenamento, a alternância continua funcionando nesta sessão. */ }
    }
    void restore();
    return () => { active = false; };
  }, []);
  useEffect(() => {
    if (Platform.OS === "web" && typeof document !== "undefined") {
      const root = document.documentElement, colors = Palette[scheme];
      root.style.colorScheme = scheme; root.dataset.theme = scheme;
      for (const [key, value] of Object.entries(colors)) root.style.setProperty('--'+key.replace(/[A-Z]/g, char=>'-'+char.toLowerCase()), value);
      root.style.backgroundColor = colors.canvas;
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', colors.canvas);
    }
  }, [scheme]);
  function toggleTheme() {
    const next = scheme === "dark" ? "light" : "dark";
    changed.current = true;
    setPreference(next);
    writes.current = writes.current.then(async () => {
      if (isCapacitor()) { await writeNativeSetting(storageKey, next); window.localStorage.setItem(storageKey, next); }
      else if (Platform.OS === "web") window.localStorage.setItem(storageKey, next);
      else await SecureStore.setItemAsync(storageKey, next);
    }).catch(() => {});
  }
  return <ThemePreferenceContext.Provider value={{ scheme, toggleTheme }}>
    <ThemeProvider value={{ ...(scheme === "dark" ? DarkTheme : DefaultTheme), colors: { ...(scheme === "dark" ? DarkTheme : DefaultTheme).colors, primary: Palette[scheme].accent, background: Palette[scheme].canvas, card: Palette[scheme].background, text: Palette[scheme].text, border: Palette[scheme].border, notification: Palette[scheme].brand } }}>{children}</ThemeProvider>
  </ThemePreferenceContext.Provider>;
}

export function useThemePreference() {
  const context = useContext(ThemePreferenceContext);
  if (!context) throw new Error("AppThemeProvider não disponível");
  return context;
}

export function useAppColorScheme(): ThemeMode {
  const context = useContext(ThemePreferenceContext);
  const system = useSystemColorScheme();
  return context?.scheme ?? (system === "dark" ? "dark" : "light");
}
