import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { router, useGlobalSearchParams, useLocalSearchParams, usePathname, type Href } from 'expo-router';
import { Page } from './shell';
import { Button, Confirm, Dialog, Notice } from './ui';
import { StudentDashboardHeader, StudentDashboardOptions } from './student-dashboard-header';
import { useResource } from '@/features/personal/use-resource';
import { useProfessionalBreadcrumb } from '../studio/professional-breadcrumb';
import type { Student } from '@/features/personal/types';
import { useProfessionalNavigation } from '../studio/navigation-guard';

export const studentDashboardSections = ['Visão geral','Avaliações','Evolução física','Treinos','Treinamentos','Evolução técnica','Adaptação social','Histórico e observações'];
type Dashboard = { student: Student; reload: () => Promise<void>; navigate: (tab: string) => void; dirty:boolean; setDirty: (dirty: boolean) => void; request: (action: () => void) => void };
const Context = createContext<Dashboard | null>(null);
export const useStudentDashboard = () => useContext(Context);

/** Uma única identificação e navegação para todas as rotas profissionais do aluno. */
export function StudentDashboardLayout({ children }: { children: ReactNode }) {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { secao, rotina, treino } = useGlobalSearchParams<{ secao?: string; rotina?: string; treino?: string }>();
  const pathname = usePathname(), { width } = useWindowDimensions();
  const resource = useResource<Student>(`/students/${id}`);
  const [options, setOptions] = useState(false), [dirty, setDirty] = useState(false);
  const [pending, setPending] = useState<(() => void) | null>(null);
  const guard = useProfessionalNavigation();
  const protectedDirty = guard?.hasEditor ? guard.dirty : dirty;
  const training = pathname.endsWith('/treinos');
  const request = (action: () => void) => { if (guard?.hasEditor) guard.request(action); else if (dirty) setPending(() => action); else action(); };
  const navigate = (tab: string) => request(() => router.push((tab === 'Treinos' ? `/alunos/${id}/treinos` : `/alunos/${id}?secao=${encodeURIComponent(tab === 'Início' ? 'Início' : tab)}`) as Href));
  useProfessionalBreadcrumb(resource.data?.name);
  useEffect(() => {
    if (!protectedDirty || typeof window === 'undefined') return;
    const prevent = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', prevent);
    return () => window.removeEventListener('beforeunload', prevent);
  }, [protectedDirty]);
  const student = resource.data?.id === id ? resource.data : null;
  return <Page resetKey={`${pathname}/${secao ?? ''}/${rotina ?? ''}/${treino ?? ''}`} contentStyle={{ maxWidth: '100%', padding: width < 600 ? 16 : 24, paddingTop: width < 600 ? 16 : 24 }}>
    {student ? <Context.Provider value={{ student, reload: resource.reload, navigate, dirty: protectedDirty, setDirty, request }}>
      <StudentDashboardHeader student={student} tab={training ? 'Treinos' : secao ?? 'Início'} onNavigate={navigate} onOptions={() => setOptions(true)}/>
      <View style={{ minWidth: 0 }}>{children}</View>
      {options && <Dialog title="Opções do aluno" onClose={() => setOptions(false)} closeOnBackdrop><StudentDashboardOptions tabs={studentDashboardSections} onNavigate={tab => { setOptions(false); navigate(tab); }} onEdit={() => { setOptions(false); request(() => router.push(`/alunos/${id}?secao=Visão%20geral&editar=1` as Href)); }} onBack={() => { setOptions(false); request(() => router.push('/alunos')); }}/></Dialog>}
    </Context.Provider> : <><Notice error>{resource.error}</Notice>{!resource.error && <Notice>Carregando acompanhamento…</Notice>}<Button onPress={() => void resource.reload()}>Tentar carregar aluno</Button></>}
    {pending && <Confirm title="Descartar alterações não salvas?" description="As alterações da prescrição ainda não foram salvas. Deseja sair do editor?" onClose={() => setPending(null)} onConfirm={async () => { const action = pending; setPending(null); setDirty(false); setTimeout(action,0); }}/>}
  </Page>;
}
