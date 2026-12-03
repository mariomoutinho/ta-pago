import { useState, type ReactNode } from 'react';
import { Platform, Pressable, Text, View, useWindowDimensions, type ViewStyle } from 'react-native';
import { router, type Href } from 'expo-router';
import type { LucideIcon } from 'lucide-react-native';
import Plus from 'lucide-react-native/icons/plus';
import ArrowUpRight from 'lucide-react-native/icons/arrow-up-right';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import Users from 'lucide-react-native/icons/users';
import UserRound from 'lucide-react-native/icons/user-round';
import List from 'lucide-react-native/icons/list';
import Play from 'lucide-react-native/icons/play';
import Grid2X2 from 'lucide-react-native/icons/grid-2x2';
import Flag from 'lucide-react-native/icons/flag';
import Check from 'lucide-react-native/icons/check';
import { useSession } from '@/features/personal/auth';
import { useResource } from '@/features/personal/use-resource';
import type { Student, Program } from '@/features/personal/types';
import { useTheme } from '@/hooks/use-theme';
import { Fonts } from '@/constants/theme';
import { Studio } from '@/constants/studio';
import { studioWebProps } from '@/components/studio/controls';
import { RoutineGlow } from '@/components/student/routine-glow';
import { Page } from './shell';
import { Button, Card, Dialog, Label, Notice } from './ui';
import { StudentForm } from './forms';

function gradient(value: string): ViewStyle & { backgroundImage?: string } {
  return Platform.OS === 'web' ? { backgroundImage: value } : { experimental_backgroundImage: value };
}
function DashboardSurface({ title, children, testID }: { title: string; children: ReactNode; testID: string }) {
  const t = useTheme();
  return <View testID={testID}><Card style={{ padding: 18, borderRadius: 18, marginBottom: 0, borderColor: `${t.brand}44`, boxShadow: `0 4px 18px ${t.shadow}`, ...gradient(`linear-gradient(145deg, ${t.backgroundElement}, ${t.background})`) }}>
    <Text accessibilityRole="header" style={{ color: t.text, fontFamily: Fonts.sans, fontSize: 20, fontWeight: '700', marginBottom: 16 }}>{title}</Text>
    {children}
  </Card></View>;
}
function DashboardChevron({ primary = false }: { primary?: boolean }) {
  const t = useTheme();
  return <View pointerEvents="none" style={{ width: 36, height: 36, borderRadius: 10, borderWidth: 1, borderColor: primary ? `${t.onPrimary}66` : t.border, backgroundColor: primary ? `${t.onPrimary}12` : t.backgroundSelected, alignItems: 'center', justifyContent: 'center' }}><ChevronRight size={20} strokeWidth={Studio.strokeWidth} color={primary ? t.onPrimary : t.textSecondary} /></View>;
}
function DashboardShortcut({ title, caption, icon: Icon, onPress, primary = false, tile = false }: { title: string; caption?: string; icon: LucideIcon; onPress: () => void; primary?: boolean; tile?: boolean }) {
  const t = useTheme(), [focused, setFocused] = useState(false), [hovered, setHovered] = useState(false);
  return <Pressable {...studioWebProps} accessibilityRole="button" accessibilityLabel={title} onPress={onPress} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} onHoverIn={() => setHovered(true)} onHoverOut={() => setHovered(false)}
    style={({ pressed }) => [{ flex: tile ? 1 : undefined, minHeight: tile ? 84 : 52, padding: tile ? 14 : 12, borderRadius: 13, borderWidth: 1, borderColor: focused ? t.focusRing : primary || !tile ? t.accent : t.border, backgroundColor: primary ? t.primaryAction : pressed || hovered ? t.backgroundSelected : t.background, flexDirection: 'row', alignItems: 'center', justifyContent: tile ? 'flex-start' : 'center', gap: tile ? 14 : 8, opacity: pressed ? 0.75 : 1 }, primary ? gradient(`linear-gradient(110deg, ${t.primaryAction}, ${t.primaryHover})`) : {}]}>
    <View style={tile ? { width: 48, height: 48, borderRadius: 12, borderWidth: 1, borderColor: `${t.brand}44`, backgroundColor: t.accentSoft, alignItems: 'center', justifyContent: 'center' } : undefined}><Icon size={tile ? 26 : 22} strokeWidth={Studio.strokeWidth} color={primary ? t.onPrimary : t.accent} /></View>
    <View style={{ flex: tile ? 1 : undefined, flexShrink: 1, minWidth: 0, gap: 3 }}><Text style={{ fontFamily: Fonts.sans, color: primary ? t.onPrimary : t.text, fontWeight: '700', fontSize: tile ? 15 : 14, lineHeight: 20 }}>{title}</Text>{!!caption && <Text style={{ fontFamily: Fonts.sans, color: t.textSecondary, fontSize: 12, lineHeight: 18 }}>{caption}</Text>}</View>
  </Pressable>;
}
export function PersonalDashboard() {
  const { user } = useSession(), t = useTheme(), { width } = useWindowDimensions();
  const students = useResource<Student[]>('/students');
  const [create, setCreate] = useState(false), [contentWidth, setContentWidth] = useState(0);
  const programs = useResource<Program[]>(create ? '/programs' : null);
  const active = (students.data ?? []).filter(x => x.status === 'ativo'), inactive = (students.data ?? []).filter(x => x.status === 'inativo'), paused = (students.data ?? []).filter(x => x.status === 'pausado');
  const ready = !!students.data && !students.error, count = (value: number) => ready ? String(value) : '—';
  const go = (path: string) => router.push(path as Href);
  const hour = Number(new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', hour: 'numeric', hourCycle: 'h23' }).format(new Date()));
  const greeting = hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite';
  const firstName = user?.name.trim().split(/\s+/)[0] ?? '';
  const twoPanels = contentWidth >= 780, columns = contentWidth >= 900 ? 3 : contentWidth >= 600 ? 2 : 1;
  const shortcuts = [
    { title: 'Prescrever treino', caption: 'Selecione um aluno', icon: List, path: '/alunos' },
    { title: 'Biblioteca de exercícios', caption: 'Exercícios e vídeos', icon: Play, path: '/exercicios' },
    { title: 'Programas', caption: 'Organize suas rotinas', icon: Grid2X2, path: '/programas' },
    { title: 'Catálogo de treinos', caption: 'Modelos para reutilizar', icon: List, path: '/treinos-preparados' },
    { title: 'Grupos e desafios', caption: 'Engajamento e evolução', icon: Flag, path: '/grupos' },
    { title: 'Modelos de avaliação', caption: 'Crie e reutilize avaliações', icon: Check, path: '/modelos' },
  ];
  return <Page contentStyle={{ paddingHorizontal: width < 600 ? 16 : 32, paddingTop: width >= Studio.breakpoint ? 32 : 24 }}>
    <RoutineGlow />
    <View testID="professional-dashboard" onLayout={event => setContentWidth(event.nativeEvent.layout.width)} style={{ gap: 20 }}>
      <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center', paddingHorizontal: 6, marginBottom: 2 }}><View style={{ width: 50, height: 50, borderRadius: 25, backgroundColor: t.accentSoft, alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontFamily: Fonts.sans, color: t.accent, fontSize: 26, fontWeight: '700' }}>{firstName.slice(0, 1).toUpperCase()}</Text></View><View style={{ flex: 1, minWidth: 0 }}><Text accessibilityRole="header" style={{ color: t.text, fontFamily: Fonts.sans, fontSize: width < 600 ? 24 : 28, fontWeight: '700', lineHeight: width < 600 ? 30 : 36 }}>{greeting}, {firstName}!</Text><Label muted>Seu dia de trabalho começa aqui.</Label></View></View>
      {!!students.error && <View style={{ gap: 8 }}><Notice error>{students.error}</Notice><Button variant="secondary" onPress={() => void students.reload()}>Tentar novamente</Button></View>}
      {students.loading && <Notice>Carregando seu painel…</Notice>}
      <View style={{ flexDirection: twoPanels ? 'row' : 'column', alignItems: 'flex-start', gap: 20 }}>
        <View style={{ flex: twoPanels ? 1 : undefined, width: twoPanels ? undefined : '100%', minWidth: 0 }}><DashboardSurface title="Seus alunos" testID="dashboard-students">
          <View style={{ flexDirection: contentWidth < 360 ? 'column' : 'row', gap: 12 }}><View style={{ flex: contentWidth < 360 ? undefined : 1, minWidth: 0 }}><DashboardShortcut title="Adicionar aluno" icon={Plus} primary onPress={() => setCreate(true)} /></View><View style={{ flex: contentWidth < 360 ? undefined : 1, minWidth: 0 }}><DashboardShortcut title="Link de cadastro" icon={ArrowUpRight} onPress={() => go('/alunos/link')} /></View></View>
          <Pressable {...studioWebProps} accessibilityRole="button" accessibilityLabel="Ver meus alunos" onPress={() => go('/alunos')} style={({ pressed }) => [{ marginTop: 14, minHeight: 74, borderRadius: 13, borderWidth: 1, borderColor: t.accent, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12, opacity: pressed ? 0.75 : 1 }, gradient(`linear-gradient(110deg, ${t.primaryAction}, ${t.primaryHover})`)]}>
            <View style={{ width: 42, height: 42, borderRadius: 12, backgroundColor: `${t.onPrimary}12`, alignItems: 'center', justifyContent: 'center' }}><Users size={26} strokeWidth={Studio.strokeWidth} color={t.onPrimary} /></View><View style={{ flex: 1, minWidth: 0, gap: 3 }}><Text style={{ fontFamily: Fonts.sans, color: t.onPrimary, fontSize: 16, lineHeight: 22, fontWeight: '700' }}>Meus alunos</Text><View accessibilityLiveRegion="polite" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{[['Ativos', active.length], ['Pausados', paused.length], ['Inativos', inactive.length]].map(([label, total]) => <Text key={label} style={{ fontFamily: Fonts.sans, color: t.onPrimary, fontSize: 12, lineHeight: 18 }}>{label}: {count(Number(total))}</Text>)}</View></View><DashboardChevron primary />
          </Pressable>
        </DashboardSurface></View>
        <View style={{ flex: twoPanels ? 1 : undefined, width: twoPanels ? undefined : '100%', minWidth: 0 }}><DashboardSurface title="Acompanhamento" testID="dashboard-monitoring">
          <View style={{ gap: 10 }}>{students.data?.slice(0, 5).map(student => <Pressable key={student.id} {...studioWebProps} accessibilityRole="button" accessibilityLabel={`Abrir acompanhamento de ${student.name}`} onPress={() => go(`/alunos/${student.id}`)} style={({ pressed }) => ({ minHeight: 72, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 13, borderWidth: 1, borderColor: t.border, backgroundColor: pressed ? t.backgroundSelected : t.background, opacity: pressed ? 0.75 : 1 })}><View style={{ width: 42, height: 42, borderRadius: 12, backgroundColor: t.accentSoft, alignItems: 'center', justifyContent: 'center' }}><UserRound size={24} strokeWidth={Studio.strokeWidth} color={t.accent} /></View><View style={{ flex: 1, minWidth: 0, gap: 3 }}><Text numberOfLines={2} style={{ fontFamily: Fonts.sans, color: t.text, fontSize: 14, fontWeight: '700', lineHeight: 19 }}>{student.name}</Text>{!!student.mainGoal?.trim() && <Text numberOfLines={2} style={{ fontFamily: Fonts.sans, color: t.textSecondary, fontSize: 12, lineHeight: 18 }}>{student.mainGoal}</Text>}</View><DashboardChevron /></Pressable>)}
            {students.loading ? <Label muted>Carregando acompanhamentos…</Label> : students.error ? <Label muted>Não foi possível carregar os acompanhamentos.</Label> : !students.data?.length && <Label muted>Cadastre um aluno para iniciar seu acompanhamento.</Label>}
          </View>
        </DashboardSurface></View>
      </View>
      <DashboardSurface title="Treinos" testID="dashboard-workouts"><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16 }}>{shortcuts.map(item => <View key={item.path} testID="dashboard-shortcut" style={{ width: (contentWidth - 36 - 16 * (columns - 1) - 2) / columns > 0 ? (contentWidth - 36 - 16 * (columns - 1) - 2) / columns : '100%', minWidth: 0 }}><DashboardShortcut tile title={item.title} caption={item.caption} icon={item.icon} onPress={() => go(item.path)} /></View>)}</View></DashboardSurface>
    </View>
    {create && <Dialog title="Cadastrar aluno" onClose={() => setCreate(false)}>{programs.error ? <><Notice error>{programs.error}</Notice><Button onPress={() => void programs.reload()}>Tentar novamente</Button></> : !programs.data ? <Notice>Carregando formulário…</Notice> : <StudentForm programs={programs.data} onSaved={student => { setCreate(false); go(`/alunos/${student.id}`); }} />}</Dialog>}
  </Page>;
}
