import { useEffect, useState } from 'react';
import { Image, Platform, type ImageStyle } from 'react-native';
import { apiBase } from '@/features/personal/api';
import { readSession } from '@/features/personal/session-storage';
export function PrivatePhoto({ uri, label, style, resizeMode = 'cover', onError }: { uri: string; label: string; style: ImageStyle; resizeMode?: 'cover' | 'contain'; onError?: () => void }) {
  const [token,setToken] = useState<string | null>(null);
  useEffect(() => { let active = true; if (Platform.OS !== 'web') void readSession().then(value => { if (active) setToken(value); }); return () => { active = false; }; },[]);
  return <Image source={{ uri: uri.startsWith('/') ? apiBase()+uri : uri, ...(token ? { headers: { Authorization: `Bearer ${token}` } } : {}) }} accessibilityLabel={label} style={style} resizeMode={resizeMode} onError={onError} />;
}
