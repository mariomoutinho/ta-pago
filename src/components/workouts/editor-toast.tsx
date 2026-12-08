import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Label } from '@/components/personal/ui';
import { useTheme } from '@/hooks/use-theme';
import { useEditorPreferences } from './editor-preferences';

export function EditorToast({ message }: { message: string }) {
  const t = useTheme(), { preferences } = useEditorPreferences(true), [visible, setVisible] = useState(false);
  useEffect(() => { const show = setTimeout(() => setVisible(!!message), 0); const timer = setTimeout(() => setVisible(false), 4000); return () => { clearTimeout(show); clearTimeout(timer); }; }, [message]);
  if (!visible || !message || !preferences.successNotifications) return null;
  return <View pointerEvents="none" accessibilityLiveRegion="polite" style={{ position: 'absolute', bottom: 12, right: 12, left: 12, zIndex: 99, alignItems: 'flex-end' }}><View style={{ maxWidth: 420, padding: 10, borderRadius: 10, backgroundColor: t.successSoft, borderWidth: 1, borderColor: t.success }}><Label size={12}>{message}</Label></View></View>;
}
