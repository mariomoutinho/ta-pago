import { useId, type ReactNode } from 'react';
import { View, StyleSheet, type ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, RadialGradient, Stop, Rect, Path, Filter, FeGaussianBlur } from 'react-native-svg';
import { useTheme } from '@/hooks/use-theme';
import { useColorScheme } from '@/hooks/use-color-scheme';

/** Intensidades compartilhadas, sempre derivadas dos tokens do tema. */
export const Lighting = { ambient: 0.14, halo: 0.3, reflection: 0.6, quiet: 0.06 } as const;

export function SurfaceGradient({ colors, horizontal = false, reflection = false }: { colors:string[]; horizontal?:boolean; reflection?:boolean }) {
  const id=useId().replace(/:/g,'');
  return <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={reflection?{position:'absolute',top:0,left:0,right:0,height:1}:StyleSheet.absoluteFill}><Svg width="100%" height="100%"><Defs><LinearGradient id={id} x1="0%" y1="0%" x2={horizontal?'100%':'0%'} y2={horizontal?'0%':'100%'}>{colors.map((color,i)=><Stop key={i} offset={i/(colors.length-1)} stopColor={color}/>)}</LinearGradient></Defs><Rect width="100%" height="100%" fill={'url(#'+id+')'}/></Svg></View>;
}

export function AuroraLines() {
  const t = useTheme(), id = useId().replace(/:/g, ''), dark = useColorScheme() === 'dark';
  return <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}>
    <Svg width="100%" height="100%" viewBox="0 0 1200 350" preserveAspectRatio="xMaxYMin slice">
      <Defs>
        <LinearGradient id={id+'line'} x1="400" y1="300" x2="1200" y2="20" gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor={t.brand} stopOpacity="0"/><Stop offset=".35" stopColor={t.brand} stopOpacity=".15"/><Stop offset=".72" stopColor={t.brand} stopOpacity=".8"/><Stop offset=".88" stopColor={t.accent} stopOpacity="1"/><Stop offset="1" stopColor={t.brand} stopOpacity=".35"/>
        </LinearGradient>
        <RadialGradient id={id+'ambient'} cx="85%" cy="25%" rx="55%" ry="65%"><Stop offset="0" stopColor={t.brand} stopOpacity={dark ? Lighting.ambient : Lighting.quiet}/><Stop offset="1" stopColor={t.brand} stopOpacity="0"/></RadialGradient>
        <Filter id={id+'wide'} x="-40%" y="-100%" width="180%" height="300%"><FeGaussianBlur stdDeviation="14"/></Filter>
        <Filter id={id+'near'} x="-30%" y="-80%" width="160%" height="260%"><FeGaussianBlur stdDeviation="3"/></Filter>
      </Defs>
      <Rect width="1200" height="350" fill={'url(#'+id+'ambient)'}/>
      {['M370 300 C640 30 810 0 1030 65 C1100 88 1160 90 1230 75', 'M900 330 C1000 160 1100 55 1240 -10'].map(d=><Path key={d+'wide'} d={d} fill="none" stroke={'url(#'+id+'line)'} strokeWidth="26" opacity=".2" filter={'url(#'+id+'wide)'}/>)}
      {['M370 300 C640 30 810 0 1030 65 C1100 88 1160 90 1230 75', 'M900 330 C1000 160 1100 55 1240 -10'].map(d=><Path key={d+'near'} d={d} fill="none" stroke={'url(#'+id+'line)'} strokeWidth="5" opacity={Lighting.halo} filter={'url(#'+id+'near)'}/>)}
      {['M370 300 C640 30 810 0 1030 65 C1100 88 1160 90 1230 75', 'M900 330 C1000 160 1100 55 1240 -10'].map(d=><Path key={d} d={d} fill="none" stroke={'url(#'+id+'line)'} strokeWidth="1.4" opacity={dark ? .95 : .55}/>)}
    </Svg>
  </View>;
}

export function PremiumSurface({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  const t = useTheme();
  return <View style={[{ borderWidth: 1, borderColor: t.border, borderRadius: 18, backgroundColor: t.background, overflow: 'hidden' }, style]}>
    <SurfaceGradient colors={[t.brand+'16', t.background+'00', t.brand+'06']}/>
    <SurfaceGradient colors={[t.brand+'00',t.accent+'99',t.brand+'00']} horizontal reflection/>
    {children}
  </View>;
}

export function GlowingIcon({ children, size=62 }: { children: ReactNode; size?:number }) {
  const t = useTheme();
  return <PremiumSurface style={{ width: size, height: size, borderColor: t.accent, borderRadius: size<50?12:16, alignItems: 'center', justifyContent: 'center' }}>{children}</PremiumSurface>;
}
