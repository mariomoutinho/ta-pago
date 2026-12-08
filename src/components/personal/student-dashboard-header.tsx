import { useId } from 'react';
import { Pressable, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Defs, LinearGradient, Stop, Rect, Path } from 'react-native-svg';
import LayoutGrid from 'lucide-react-native/icons/layout-grid';
import Dumbbell from 'lucide-react-native/icons/dumbbell';
import TrendingUp from 'lucide-react-native/icons/trending-up';
import ClipboardList from 'lucide-react-native/icons/clipboard-list';
import Link2 from 'lucide-react-native/icons/link-2';
import Link2Off from 'lucide-react-native/icons/link-2-off';
import Ellipsis from 'lucide-react-native/icons/ellipsis';
import Pencil from 'lucide-react-native/icons/pencil';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import { Fonts } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { Student } from '@/features/personal/types';
import { IconButton, studioWebProps } from '../studio/controls';
import { Label } from './ui';

export function StudentDashboardHeader({ student, tab, onNavigate, onOptions }: { student: Student; tab: string; onNavigate: (tab: string) => void; onOptions: () => void }) {
  const t = useTheme(), { width } = useWindowDimensions(), compact = width < 600, id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const linked = !!student.accountId && student.linkStatus === 'active', StatusIcon = linked ? Link2 : Link2Off;
  const active = tab === 'Avaliações' ? 'Avaliações' : ['Evolução física','Evolução técnica','Adaptação social'].includes(tab) ? 'Progresso' : tab === 'Treinos' ? 'Treinos' : 'Visão geral';
  const names = student.name.trim().split(/\s+/), initials = [names[0], names.length > 1 ? names.at(-1) : ''].map(name => name?.[0] ?? '').join('');
  return <View style={{ gap: 14, marginBottom: 16 }}>
    <View testID="student-profile-header" style={{ minHeight: compact ? 88 : 92, padding: compact ? 14 : 20, flexDirection: 'row', alignItems: 'center', gap: compact ? 12 : 18, borderRadius: 14, borderWidth: 1, borderColor: t.border, backgroundColor: t.background, overflow: 'hidden' }}>
      <View pointerEvents="none" accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ position: 'absolute', inset: 0 }}>
        <Svg width="100%" height="100%" viewBox="0 0 1000 110" preserveAspectRatio="none"><Defs><LinearGradient id={'profile-'+id} x1="0%" y1="100%" x2="100%" y2="0%"><Stop offset="0" stopColor={t.brand} stopOpacity={0}/><Stop offset=".7" stopColor={t.brand} stopOpacity={.1}/><Stop offset="1" stopColor={t.brand} stopOpacity={.02}/></LinearGradient></Defs><Rect width="1000" height="110" fill={'url(#profile-'+id+')'}/><Path d="M 430 130 Q 650 -40 1030 8" stroke={t.brand} strokeOpacity={.18} strokeWidth="1" fill="none"/></Svg>
      </View>
      <View accessibilityLabel={'Iniciais de '+student.name} style={{ width: compact ? 44 : 56, height: compact ? 44 : 56, borderRadius: 28, borderWidth: 1, borderColor: t.accent, backgroundColor: t.accentSoft, alignItems: 'center', justifyContent: 'center', boxShadow: `inset 0 0 14px ${t.brand}20` }}><Label size={compact ? 16 : 20} bold>{initials}</Label></View>
      <View style={{ flex: 1, minWidth: 0, gap: 6, borderLeftWidth: compact ? 0 : 1, borderColor: t.border, paddingLeft: compact ? 0 : 16 }}>
        <Text accessibilityRole="header" style={{ fontFamily: Fonts.sans, color: t.text, fontSize: compact ? 16 : 21, fontWeight: '700', textTransform: 'uppercase' }}>{student.name}</Text>
        <View style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 16, paddingVertical: 4, paddingHorizontal: 10, backgroundColor: linked ? t.successSoft : t.backgroundSelected }}><StatusIcon size={14} color={linked ? t.success : t.textSecondary}/><Text style={{ fontFamily: Fonts.sans, fontSize: 11, fontWeight: '600', color: linked ? t.success : t.textSecondary }}>{student.linkStatus === 'ended' ? 'Vínculo inativo' : linked ? 'Conta vinculada' : 'Conta não vinculada'}</Text></View>
      </View>
      <IconButton label="Opções do aluno" expanded={false} onPress={onOptions}><Ellipsis size={20} color={t.textSecondary}/></IconButton>
    </View>
    <View accessibilityRole="tablist" accessibilityLabel="Acompanhamento do aluno" style={{ flexDirection: 'row', gap: compact ? 5 : 8 }}>
      {([['Visão geral','Início',LayoutGrid],['Treinos','Treinos',Dumbbell],['Progresso','Evolução física',TrendingUp],['Avaliações','Avaliações',ClipboardList]] as const).map(([label, target, Icon])=><Pressable key={label} {...studioWebProps} accessibilityRole="tab" accessibilityLabel={label} aria-selected={active === label} accessibilityState={{ selected: active === label }} onPress={()=>onNavigate(target)} style={({pressed})=>({ flex: 1, minWidth: 0, minHeight: compact ? 50 : 44, flexDirection: compact ? 'column' : 'row', alignItems: 'center', justifyContent: 'center', gap: compact ? 3 : 10, paddingVertical: 7, paddingHorizontal: compact ? 2 : 10, borderRadius: 9, borderWidth: 1, borderColor: active === label ? t.accent : t.borderSubtle, backgroundColor: active === label ? t.accentSoft : t.backgroundElement, boxShadow: active === label ? `inset 0 -3px 12px ${t.brand}18, 0 2px 8px ${t.brand}12` : undefined, opacity: pressed ? .7 : 1 })}><Icon size={compact ? 17 : 18} color={active === label ? t.accent : t.textSecondary}/><Text style={{ fontFamily: Fonts.sans, fontSize: compact ? 10 : 13, fontWeight: '600', color: active === label ? t.accent : t.text }}>{label}</Text></Pressable>)}
    </View>
  </View>;
}

export function StudentDashboardOptions({ tabs, onNavigate, onEdit, onBack }: { tabs: string[]; onNavigate: (tab: string) => void; onEdit: () => void; onBack: () => void }) {
  const t = useTheme();
  return <View style={{ gap: 4 }}>{[['Editar cadastro',onEdit],...tabs.map(tab=>[tab === 'Visão geral' ? 'Dados do aluno e vínculo' : tab,()=>onNavigate(tab)] as const),['Todos os alunos',onBack]].map(([label, action])=><Pressable key={String(label)} accessibilityRole="button" accessibilityLabel={String(label)} onPress={action as () => void} style={({pressed})=>({ minHeight: 48, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 8, backgroundColor: pressed ? t.backgroundSelected : t.backgroundElement })}>{label === 'Editar cadastro' ? <Pencil size={18} color={t.accent}/> : <ChevronRight size={18} color={t.textSecondary}/>}<View style={{ flex: 1 }}><Label size={13}>{String(label)}</Label></View></Pressable>)}</View>;
}
