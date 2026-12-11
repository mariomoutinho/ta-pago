import type { ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, Text, View, useWindowDimensions, type ViewStyle } from 'react-native';
import Dumbbell from 'lucide-react-native/icons/dumbbell';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import Ellipsis from 'lucide-react-native/icons/ellipsis';
import Pencil from 'lucide-react-native/icons/pencil';
import Home from 'lucide-react-native/icons/house';
import Target from 'lucide-react-native/icons/target';
import CalendarDays from 'lucide-react-native/icons/calendar-days';
import { useTheme } from '@/hooks/use-theme';
import { Fonts } from '@/constants/theme';
import { today, formatDate } from '@/features/personal/api';
import { AuroraLines, GlowingIcon } from '../studio/atmosphere';
import { IlluminatedBorder } from '../studio/illuminated-border';
import { IconButton, studioWebProps } from '../studio/controls';
import { Button, Label } from '../personal/ui';
import type { Plan, WorkoutData } from '../../../shared/workouts';
import { totalPrescribedSets } from '../../../shared/workout-progress';

export const routineStatus = (plan: Plan) => plan.status === 'rascunho' ? 'Rascunho' : plan.status === 'arquivado' ? 'Arquivada' : plan.startsAt > today() ? 'Futura' : plan.endsAt && plan.endsAt < today() ? 'Encerrada' : 'Atual';
export function TrainingSurface({ children, illuminated = false, curves = false, open, openLabel }: { children: ReactNode; illuminated?: boolean; curves?: boolean; open?: () => void; openLabel?: string }) {
  const t = useTheme();
  return <View style={{ position: 'relative', borderRadius: 16, overflow: 'hidden', borderWidth: 1, borderColor: illuminated ? `${t.accent}70` : t.border, backgroundColor: t.background, ...(Platform.OS === 'web' ? { backgroundImage: `radial-gradient(ellipse at ${illuminated ? '4% 5%' : '96% 95%'}, ${t.brand}${illuminated ? '1e' : '0b'}, transparent 60%), linear-gradient(120deg, ${t.backgroundElement}65, ${t.background} 70%)` } as ViewStyle : {}), boxShadow: `inset 0 1px 0 ${t.text}08, 0 10px 24px ${t.shadow}` }}>
    {curves && <View pointerEvents="none" style={{position:'absolute',right:0,top:0,bottom:0,width:'62%',opacity:.4}}><AuroraLines/></View>}{children}{open && <Pressable {...studioWebProps} accessibilityRole="button" accessibilityLabel={openLabel} onPress={open} style={[StyleSheet.absoluteFill, { zIndex: 1, borderRadius: 16 }]} />}{illuminated && <IlluminatedBorder radius={16}/>}</View>;
}
export function TrainingHeading({ name, embedded = false }: { name?: string; embedded?: boolean }) {
  const t = useTheme();
  const content=<View style={{ padding: 18, minHeight: 78, flexDirection: 'row', alignItems: 'center', gap: 14, borderBottomWidth: embedded?1:0, borderBottomColor:t.border }}>
    <GlowingIcon size={44}><Dumbbell size={24} color={t.accent}/></GlowingIcon><View style={{ flex: 1, gap: 5 }}><Text accessibilityRole="header" style={{ fontFamily: Fonts.sans, color: t.text, fontSize: 20, fontWeight: '700' }}>Área de treinos</Text><Label size={12} muted>Gerencie as rotinas, treinos e programas{name ? ' de '+name : ' deste aluno'}.</Label></View>
  </View>;
  return embedded?content:<TrainingSurface curves>{content}</TrainingSurface>;
}
export function TrainingAction({ icon: Icon, title, description, onPress, primary = false }: { icon: typeof Dumbbell; title: string; description: string; onPress: () => void; primary?: boolean }) {
  const t = useTheme(), {width}=useWindowDimensions(),compact=width<600;
  return <View style={{ flex: 1, minWidth: 220 }}><TrainingSurface illuminated={primary}><Pressable {...studioWebProps} accessibilityRole="button" accessibilityLabel={title} onPress={onPress} style={({ pressed }) => ({ minHeight: compact?76:78, flexDirection: 'row', alignItems: 'center', padding: compact?12:16, gap: 12, opacity: pressed ? .7 : 1 })}>
    <GlowingIcon size={compact?40:44}><Icon size={23} color={t.accent}/></GlowingIcon><View style={{ flex: 1, gap: 4 }}><Label size={14} bold>{title}</Label><Label size={11} muted>{description}</Label></View><ChevronRight size={17} color={t.textSecondary}/>
  </Pressable></TrainingSurface></View>;
}
export function RoutineBadge({ plan }: { plan: Plan }) {
  const t = useTheme(), status = routineStatus(plan), color = status === 'Atual' ? t.success : status === 'Rascunho' ? t.warning : status === 'Futura' ? t.accent : t.textSecondary;
  return <View style={{ alignSelf: 'flex-start', borderRadius: 16, paddingVertical: 5, paddingHorizontal: 10, backgroundColor: color + '15', borderWidth: 1, borderColor: color + '40' }}><Text style={{ fontFamily: Fonts.sans, fontSize: 11, fontWeight: '600', color }}>{status}</Text></View>;
}
export function RoutineCard({ plan, onOpen, onActions, onPublish, onEdit }: { plan: Plan; onOpen: () => void; onActions?: () => void; onPublish?: () => void; onEdit?:()=>void }) {
  const t = useTheme(), { width } = useWindowDimensions(), compact=width<800, Icon=/\bcasa\b/i.test(plan.title)?Home:Dumbbell;
  return <TrainingSurface illuminated={routineStatus(plan) === 'Atual'} curves={routineStatus(plan) === 'Atual'} open={onOpen} openLabel={'Abrir rotina pelo card '+plan.title}><View pointerEvents="box-none" style={{ zIndex: 2, flexDirection: 'row', flexWrap:'wrap', alignItems: 'center', padding: compact?12:14, gap:12, minHeight:76 }}>
    <View pointerEvents="none" style={{flex:1,minWidth:compact?0:300,flexDirection:'row',flexWrap:compact?'wrap':'nowrap',alignItems:'center',gap:12,minHeight:48}}>
    <GlowingIcon size={44}><Icon size={24} color={t.accent}/></GlowingIcon>
    <View style={{ flex: 1, minWidth:compact?120:220, gap: 7, paddingLeft:14,borderLeftWidth:1,borderLeftColor:t.border }}><Label size={18} bold>{plan.title}</Label>
      <View style={{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:12}}>
        <View style={{flexDirection:'row',alignItems:'center',gap:7}}><CalendarDays size={15} color={t.textSecondary}/><Label size={11} muted>{formatDate(plan.startsAt)} – {plan.endsAt ? formatDate(plan.endsAt) : 'Sem término definido'}</Label></View>
        <View style={{flexDirection:'row',alignItems:'center',gap:7}}><Target size={15} color={t.textSecondary}/><Label size={11} muted>{plan.objective} · {plan.difficulty}</Label></View>
        <View style={{flexDirection:'row',alignItems:'center',gap:7}}><Dumbbell size={15} color={t.textSecondary}/><Label size={11} muted>{plan.workouts.length} treino(s)</Label></View>
      </View>
    </View>
    <RoutineBadge plan={plan}/></View><View pointerEvents="box-none" style={{zIndex:2,flexDirection:'row',alignItems:'center',gap:8,marginLeft:'auto'}}>
      {onEdit&&<IconButton label={'Editar rotina '+plan.title} onPress={onEdit}><Pencil size={18} color={t.textSecondary}/></IconButton>}
      <IconButton selected label={'Abrir rotina '+plan.title} onPress={onOpen}><ChevronRight size={20} color={t.accent}/></IconButton>
      {onActions&&<IconButton label={'Opções da rotina '+plan.title} onPress={onActions}><Ellipsis size={20} color={t.textSecondary}/></IconButton>}
    </View>
  </View>{onPublish && <View pointerEvents="box-none" style={{ zIndex: 2, paddingHorizontal: 16, paddingBottom: 12, flexDirection: 'row', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}><Label size={11} muted>Rascunho: somente você vê estes treinos.</Label><Button onPress={onPublish} label={'Liberar rotina '+plan.title+' para o aluno'}>Liberar para o aluno</Button></View>}</TrainingSurface>;
}
export function RoutineHeader({ plan, edit, options }: { plan: Plan; edit?: () => void; options?: () => void }) {
  const t = useTheme();
  return <TrainingSurface illuminated curves><View style={{ padding: 20, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 14 }}>
    <GlowingIcon><CalendarDays size={25} color={t.accent}/></GlowingIcon><View style={{ flex: 1, minWidth: 180, gap: 5 }}><Label size={23} bold>{plan.title}</Label><Label size={12} muted>{formatDate(plan.startsAt)} — {plan.endsAt ? formatDate(plan.endsAt) : 'Sem término definido'}</Label><Label size={12} muted>{plan.objective} · {plan.difficulty} · {plan.workouts.length} treino(s)</Label></View>
    <RoutineBadge plan={plan}/><Label size={11} muted>{plan.status === 'arquivado' ? 'Oculta para o aluno' : plan.publishedAt ? 'Publicada' : 'Não publicada'}</Label>
    {edit && <IconButton label="Editar dados da rotina" onPress={edit}><Pencil size={19} color={t.accent}/></IconButton>}{options && <IconButton label="Opções desta rotina" onPress={options}><Ellipsis size={20} color={t.textSecondary}/></IconButton>}
  </View>{!!plan.instructions && <View style={{ padding: 20, paddingTop: 0 }}><Label size={12} muted>{plan.instructions}</Label></View>}</TrainingSurface>;
}
export function RoutineWorkoutRow({ workout, index, open, edit, feedbacks, handle, controls, highlighted }: { workout: WorkoutData; index: number; open: () => void; edit?: () => void; feedbacks: ReactNode; handle?: ReactNode; controls?: ReactNode; highlighted?: boolean }) {
  const t = useTheme();
  return <TrainingSurface illuminated={highlighted} open={open} openLabel={'Abrir treino '+workout.name}><View pointerEvents="box-none" style={{ zIndex: 2, minHeight: 92, padding: 14, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 }}>
    {handle && <View style={{zIndex:2}}>{handle}</View>}<View pointerEvents="none" style={{flex:1,minWidth:180,minHeight:60,flexDirection:'row',alignItems:'center',gap:12}}><View style={{ width: 38, height: 38, borderRadius: 10, backgroundColor: t.accentSoft, alignItems: 'center', justifyContent: 'center' }}><Label bold>{String.fromCharCode(65 + index)}</Label></View><View style={{ flex: 1, minWidth: 140, gap: 5 }}><Label size={16} bold>{workout.name}</Label>{!!workout.subtitle && <Label size={12} muted>{workout.subtitle}</Label>}<Label size={11} muted>{workout.exercises.length} exercícios · {totalPrescribedSets(workout.exercises)} séries</Label></View></View>
    <View pointerEvents="box-none" style={{zIndex:2,maxWidth:'100%',flexDirection:'row',alignItems:'center',flexWrap:'wrap',gap:12}}><Button variant="secondary" label={`Ver exercícios de ${workout.name}`} onPress={open}>Ver exercícios</Button>{feedbacks}{edit && <IconButton label={`Editar treino ${workout.name}`} onPress={edit}><Pencil size={18} color={t.accent}/></IconButton>}{controls}</View>
  </View></TrainingSurface>;
}
