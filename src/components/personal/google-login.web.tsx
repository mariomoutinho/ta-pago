import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { api, apiBase } from '@/features/personal/api';
import { isCapacitor } from '@/features/native/capacitor';
import { useTheme } from '@/hooks/use-theme';
import { LoginVisual } from '@/constants/login';
import { studioWebProps } from '../studio/controls';

export function GoogleLogin({ disabled, returnTo }: { disabled: boolean; returnTo: string }) {
  const [enabled, setEnabled] = useState(false), [leaving, setLeaving] = useState(false), [focused, setFocused] = useState(false);
  const t = useTheme();
  useEffect(() => {
    if (isCapacitor() || /TaPagoAndroid\//.test(navigator.userAgent)) return;
    let active = true;
    void api<{ enabled: boolean }>('/auth/google/settings').then(value => { if (active) setEnabled(value.enabled); }).catch(() => {});
    return () => { active = false; };
  }, []);
  if (!enabled) return null;
  const blocked = disabled || leaving;
  return <View style={{ marginTop: 16, gap: 10 }}>
    <Text style={{ color: t.textSecondary, textAlign: 'center', fontSize: 12 }}>ou</Text>
    {/* Cores e símbolo originais da marca Google, conforme suas diretrizes oficiais. */}
    <Pressable {...studioWebProps} accessibilityRole="button" accessibilityLabel="Continuar com Google" disabled={blocked} accessibilityState={{ disabled: blocked }} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} onPress={() => {
      if (blocked) return;
      setLeaving(true);
      const url = new URL(apiBase() + '/api/auth/google/start', window.location.origin);
      url.searchParams.set('returnTo', returnTo);
      window.location.assign(url.toString());
    }} style={({ pressed }) => ({ minHeight: LoginVisual.buttonHeight, paddingHorizontal: 12, borderRadius: LoginVisual.fieldRadius, borderWidth: 1, borderColor: focused ? t.focusRing : '#747775', backgroundColor: '#FFFFFF', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, opacity: blocked ? .6 : pressed ? .8 : 1 })}>
      <Image source={require('../../../assets/branding/google-g.png')} style={{ width: 20, height: 20 }} contentFit="contain" accessible={false}/>
      <Text style={{ color: '#1F1F1F', fontFamily: 'Arial', fontSize: 14, fontWeight: '500' }}>Continuar com Google</Text>
    </Pressable>
  </View>;
}
