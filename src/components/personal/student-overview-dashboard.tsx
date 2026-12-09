import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import type { LucideIcon } from 'lucide-react-native';
import Dumbbell from 'lucide-react-native/icons/dumbbell';
import CalendarDays from 'lucide-react-native/icons/calendar-days';
import ChartNoAxesColumn from 'lucide-react-native/icons/chart-no-axes-column';
import ClipboardList from 'lucide-react-native/icons/clipboard-list';
import TrendingUp from 'lucide-react-native/icons/trending-up';
import NotebookPen from 'lucide-react-native/icons/notebook-pen';
import History from 'lucide-react-native/icons/history';
import ChevronDown from 'lucide-react-native/icons/chevron-down';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import { useTheme } from '@/hooks/use-theme';
import { useResource } from '@/features/personal/use-resource';
import type { Student } from '@/features/personal/types';
import { formatDate } from '@/features/personal/api';
import { Fonts } from '@/constants/theme';
import { brazilToday } from '../../../shared/notifications';
import type { StudentCalendar } from '../../../shared/student-calendar';
import { formatWeeklyAverage } from '../../../shared/student-calendar';
import { WorkoutCalendar } from '../student/workout-calendar';
import { studioWebProps } from '../studio/controls';
import { Button, Dialog, Label, Notice } from './ui';

function Metric({ icon: Icon, value, label, detail, id }: { icon: LucideIcon; value: string; label: string; detail?: string; id: string }) {
  const t = useTheme();
  return <View testID={'student-metric-'+id} style={{ flex: 1, minWidth: 0, minHeight: 112, padding: 16, gap: 5, borderRadius: 13, borderWidth: 1, borderColor: `${t.accent}60`, backgroundColor: t.background, boxShadow: `inset 0 15px 30px ${t.brand}07` }}>
    <View style={{ width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: t.accentSoft, boxShadow: `0 0 12px ${t.brand}0D` }}><Icon size={21} color={t.accent}/></View>
    <Text testID={'student-metric-value-'+id} style={{ fontFamily: Fonts.sans, color: t.text, fontSize: id === 'last' || id === 'average' ? 18 : 24, lineHeight: 30, fontWeight: '700' }}>{value}</Text>
    <Label size={12} muted>{label}</Label>{detail && <Label size={10} muted>{detail}</Label>}
  </View>;
}

function StudentFrequencyDashboard({ student, onNavigate }: { student: Student; onNavigate: (tab: string) => void }) {
  const t = useTheme(), today = brazilToday();
  const [month, setMonth] = useState(today.slice(0,7)), [width, setWidth] = useState(0), [selected, setSelected] = useState<string | null>(null);
  const resource = useResource<StudentCalendar>(`/students/${student.id}/workout-calendar?month=${month}`);
  const reload = resource.reload;
  const observedRecords = useRef(student.records);
  useEffect(()=>{if(observedRecords.current !== student.records){observedRecords.current=student.records;void reload();}},[student.records,reload]);
  const visible = resource.data?.month === month ? resource.data : null, overview = resource.data?.overview;
  const wide = width >= 850, count = visible?.days.find(day=>day.date === selected)?.count ?? 0;
  return <>
    <View testID="student-frequency-dashboard" onLayout={event=>setWidth(event.nativeEvent.layout.width)} style={{ flexDirection: wide ? 'row' : 'column', alignItems: 'stretch', gap: 16 }}>
      <View testID="personal-attendance-calendar" style={{ flex: wide ? 1.25 : undefined, minWidth: 0, borderRadius: 14, borderWidth: 1, borderColor: t.border, backgroundColor: t.background, padding: 16 }}>
        <WorkoutCalendar embedded compact={wide} heading="Frequência de treinos" month={month} today={today} data={visible} selected={selected} error={!!resource.error}
          onMonthChange={value=>{setMonth(value);setSelected(null);}} onDayPress={date=>setSelected(date)}/>
        {!!resource.error && <><Notice error>{resource.error}</Notice><Button variant="secondary" onPress={()=>void resource.reload()}>Tentar carregar frequência</Button></>}
      </View>
      <View testID="student-metrics-grid" style={{ flex: wide ? 1 : undefined, gap: 12 }}>
        <View style={{ flex: 1, flexDirection: 'row', gap: 12 }}><Metric id="completed" icon={Dumbbell} value={visible ? String(visible.total) : '—'} label="Treinos concluídos no mês"/><Metric id="days" icon={CalendarDays} value={visible ? String(visible.days.length) : '—'} label="Dias treinados no mês"/></View>
        <View style={{ flex: 1, flexDirection: 'row', gap: 12 }}><Metric id="average" icon={ChartNoAxesColumn} value={overview ? `${formatWeeklyAverage(overview.weeklyAverage)} / semana` : '—'} label="Média nos últimos 28 dias" detail="Sessões concluídas ÷ 4"/><Metric id="last" icon={ClipboardList} value={overview ? overview.lastDate ? formatDate(overview.lastDate) : 'Sem registros' : '—'} label="Último treino registrado" detail={overview ? `Até ${formatDate(overview.asOf)}` : resource.error ? 'Dados indisponíveis' : 'Carregando…'}/></View>
      </View>
    </View>
    {selected && <Dialog title="Frequência do dia" onClose={()=>setSelected(null)} closeOnBackdrop><View style={{ gap: 12 }}><Label bold>{formatDate(selected)}</Label><Label>{count ? `${count} ${count === 1 ? 'treino concluído' : 'treinos concluídos'}` : selected > today ? 'Data futura.' : 'Nenhuma atividade concluída neste dia.'}</Label>{count > 0 && <Button variant="secondary" onPress={()=>{setSelected(null);onNavigate('Treinamentos');}}>Consultar registros do acompanhamento</Button>}<Button variant="secondary" onPress={()=>setSelected(null)}>Fechar frequência</Button></View></Dialog>}
  </>;
}

function DashboardSection({ title, description, icon: Icon, children, navigate }: { title: string; description: string; icon: LucideIcon; children?: ReactNode; navigate?: () => void }) {
  const t = useTheme(), [open, setOpen] = useState(false), [opened, setOpened] = useState(false);
  return <View style={{ borderWidth: 1, borderColor: t.border, borderRadius: 11, backgroundColor: t.background, overflow: 'hidden' }}>
    <Pressable {...studioWebProps} accessibilityRole="button" accessibilityLabel={title} aria-expanded={navigate ? undefined : open} onPress={()=>{if(navigate)navigate();else{setOpened(true);setOpen(value=>!value);}}} style={({pressed})=>({ paddingHorizontal: 14, paddingVertical: 9, minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: pressed ? t.backgroundSelected : 'transparent' })}>
      <View style={{ width: 34, height: 34, alignItems: 'center', justifyContent: 'center', borderRadius: 10, backgroundColor: t.accentSoft }}><Icon size={20} color={t.accent}/></View><View style={{ flex: 1, minWidth: 0 }}><Label size={13} bold>{title}</Label><Label size={11} muted>{description}</Label></View>{navigate ? <ChevronRight size={18} color={t.textSecondary}/> : <ChevronDown size={18} color={t.textSecondary} style={{ transform: [{rotate:open?'180deg':'0deg'}] }}/>}
    </Pressable>
    {!navigate && opened && <View style={{ display: open ? 'flex' : 'none', padding: 16, paddingTop: 4, gap: 12 }}>{children}</View>}
  </View>;
}

export function StudentOverviewDashboard({ student, onNavigate, onAddNote, notes, training, history }: { student: Student; onNavigate: (tab: string) => void; onAddNote: () => void; notes: ReactNode; training: ReactNode; history: ReactNode }) {
  return <View testID="student-overview-dashboard" style={{ gap: 16 }}>
    <StudentFrequencyDashboard key={student.id} student={student} onNavigate={onNavigate}/>
    <View style={{ gap: 8 }}>
      <DashboardSection title="Progresso do aluno" description="Evolução e desempenho registrados" icon={TrendingUp} navigate={()=>onNavigate('Evolução física')}/>
      <DashboardSection title="Registros de treino" description="Histórico de treinos e registros do acompanhamento" icon={ClipboardList}>{training}</DashboardSection>
      <DashboardSection title="Histórico e observações" description="Registros importantes, ocorrências e acompanhamento" icon={History}>{history}<Button variant="secondary" onPress={()=>onNavigate('Histórico e observações')}>Consultar histórico completo</Button></DashboardSection>
      <DashboardSection title="Anotações" description="Anotações rápidas e observações do profissional" icon={NotebookPen}>{notes}<Button variant="secondary" onPress={onAddNote}>Adicionar anotação</Button></DashboardSection>
    </View>
  </View>;
}
