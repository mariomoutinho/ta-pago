import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, View, useWindowDimensions, type ViewStyle } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/hooks/use-theme';
import { LoginVisual } from '@/constants/login';
import { Page } from './shell';
import { Brand } from './brand';
import { LoginAtmosphere } from './login-atmosphere';
import { IlluminatedBorder } from '../studio/illuminated-border';

export function LoginPageLayout({ hero, children }: { hero: ReactNode; children: ReactNode }) {
  const t = useTheme(), { width, height } = useWindowDimensions(), insets = useSafeAreaInsets();
  const compact = width < LoginVisual.breakpoint, short = height < 740;
  return <SafeAreaView style={{ flex: 1, backgroundColor: t.canvas }}><KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <Page contentStyle={{ maxWidth: '100%', padding: 0, paddingTop: 0, paddingBottom: 0 }}>
      <View style={{ flex: 1, padding: compact ? 8 : 16 }}>
        <View style={{ flex: 1, minHeight: height - insets.top - insets.bottom - (compact ? 16 : 32), borderRadius: LoginVisual.frameRadius, backgroundColor: t.canvas, overflow: 'hidden' }}>
          <LoginAtmosphere compact={compact}/>
          <View style={{ flex: 1, width: '100%', maxWidth: LoginVisual.maxWidth, alignSelf: 'center', paddingHorizontal: compact ? width < 400 ? 12 : 20 : '5.3%', paddingTop: compact ? 18 : short ? 28 : 40, paddingBottom: compact ? 24 : 40 }}>
            <Brand auth compact={compact}/>
            <View style={{ flex: 1, flexDirection: compact ? 'column' : 'row', alignItems: compact ? 'stretch' : 'center', gap: compact ? 18 : 36, marginTop: compact ? 22 : 0 }}>
              <View style={{ width: compact ? '100%' : '44%', minWidth: 0 }}>{hero}</View>
              <View style={{ flex: compact ? undefined : 1, minWidth: 0 }}>{children}</View>
            </View>
          </View>
        </View>
      </View>
    </Page>
  </KeyboardAvoidingView></SafeAreaView>;
}

export function LoginAuthCard({ children }: { children: ReactNode }) {
  const t = useTheme(), { width, height } = useWindowDimensions(), compact = width < LoginVisual.breakpoint;
  const web = Platform.OS === 'web' ? { backgroundImage: `radial-gradient(ellipse at 5% 0%, ${t.brand}18, transparent 46%), radial-gradient(ellipse at 0% 100%, ${t.brand}12, transparent 35%), linear-gradient(145deg, ${t.backgroundElement}dd, ${t.background}f5 65%)` } as ViewStyle : {};
  return <View testID="login-auth-card" style={{ borderRadius: LoginVisual.cardRadius, borderWidth: 1, borderColor: t.border, backgroundColor: t.background, ...web, paddingHorizontal: compact ? 20 : height < 800 ? 30 : 44, paddingVertical: compact ? 20 : height < 800 ? 30 : 60, boxShadow: `inset 0 1px 0 ${t.text}08, -6px 12px 38px ${t.brand}0b, 0 20px 60px ${t.shadow}` }}>
    {children}<IlluminatedBorder radius={LoginVisual.cardRadius} strong/>
  </View>;
}
