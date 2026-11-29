import { Page } from "@/components/personal/shell";
import { WorkoutPlans } from "@/components/workouts/plans";
import { StudentPageHeader } from "@/components/student/page-header";
import { RoutineGlow } from "@/components/student/routine-glow";
import { Focus } from "@/constants/focus";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from 'react';
import { useSession } from '@/features/personal/auth';
import { Button } from '@/components/personal/ui';
import { RegisterActivity } from '@/components/student/register-activity';
export default function MyWorkoutsPage() {
  const { user } = useSession();
  const [register,setRegister] = useState(false);
  const params = useLocalSearchParams<{ rotina?: string; treino?: string; cargas?: string; feedbacks?: string }>();
  const planId = typeof params.rotina === "string" ? params.rotina : undefined;
  const workoutId = typeof params.treino === "string" ? params.treino : undefined;
  const loadTab = workoutId && (params.cargas === 'graficos' || params.cargas === 'planilha') ? params.cargas : undefined;
  const routineDetails = !!planId && !workoutId;
  const feedbacks = !!workoutId && params.feedbacks === '1';
  const execution = !!workoutId && !loadTab && !feedbacks;
  const navigate = (plan?: string, workout?: string, view?: 'graficos' | 'planilha' | 'feedbacks') => {
    const target = { pathname: '/treinos' as const, params: { ...(plan ? { rotina: plan } : {}), ...(workout ? { treino: workout } : {}), ...(view === 'feedbacks' ? { feedbacks: '1' } : view ? { cargas: view } : {}) } };
    router.push(target);
  };
  return (
    <Page resetKey={`${planId ?? ""}/${workoutId ?? ""}`} contentStyle={{ paddingHorizontal: Focus.padding, paddingTop: 8, paddingBottom: 32 }}>
      {(routineDetails || loadTab || feedbacks) && <RoutineGlow />}
      {!execution && <StudentPageHeader title={feedbacks ? 'Feedbacks do treino' : loadTab ? loadTab === 'graficos' ? 'Evolução de cargas' : 'Planilha de cargas' : routineDetails ? 'Minha rotina' : 'Meus treinos'}
        backLabel={loadTab || feedbacks ? 'Voltar à rotina' : routineDetails ? 'Voltar às rotinas' : 'Voltar ao meu início'}
        back={() => loadTab || feedbacks ? navigate(planId) : routineDetails ? navigate() : router.replace('/')} />}
      <WorkoutPlans studentView hideRoutineBack={routineDetails || !!loadTab || feedbacks || execution} route={{ planId, workoutId, loadTab: feedbacks ? undefined : loadTab, feedbacks, selectHistory: (workout, tab) => navigate(planId, workout, tab), changeLoadTab: tab => router.setParams({ cargas: tab }), selectPlan: plan => navigate(plan), selectWorkout: workout => navigate(planId, workout) }} />
      {!planId && user?.role === 'student' && <Button variant="secondary" onPress={() => setRegister(true)}>Registrar atividade</Button>}
      {register && <RegisterActivity close={() => setRegister(false)} saved={() => {}} />}
    </Page>
  );
}
