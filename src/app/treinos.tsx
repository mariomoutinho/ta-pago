import { Page } from "@/components/personal/shell";
import { WorkoutPlans } from "@/components/workouts/plans";
import { StudentPageHeader } from "@/components/student/page-header";
import { RoutineGlow } from "@/components/student/routine-glow";
import { Focus } from "@/constants/focus";
import { router, useLocalSearchParams } from "expo-router";
export default function MyWorkoutsPage() {
  const params = useLocalSearchParams<{ rotina?: string; treino?: string; cargas?: string }>();
  const planId = typeof params.rotina === "string" ? params.rotina : undefined;
  const workoutId = typeof params.treino === "string" ? params.treino : undefined;
  const loadTab = workoutId && (params.cargas === 'graficos' || params.cargas === 'planilha') ? params.cargas : undefined;
  const routineDetails = !!planId && !workoutId;
  const navigate = (plan?: string, workout?: string, cargas?: 'graficos' | 'planilha') => {
    if (plan === planId && workout === workoutId && cargas === loadTab) return;
    const target = { pathname: '/treinos' as const, params: { ...(plan ? { rotina: plan } : {}), ...(workout ? { treino: workout } : {}), ...(cargas ? { cargas } : {}) } };
    router.push(target);
  };
  return (
    <Page resetKey={`${planId ?? ""}/${workoutId ?? ""}`} contentStyle={{ paddingHorizontal: Focus.padding, paddingTop: 8, paddingBottom: 32 }}>
      {(routineDetails || loadTab) && <RoutineGlow />}
      <StudentPageHeader title={loadTab ? loadTab === 'graficos' ? 'Evolução de cargas' : 'Planilha de cargas' : routineDetails ? 'Minha rotina' : 'Meus treinos'}
        backLabel={loadTab ? 'Voltar à rotina' : routineDetails ? 'Voltar às rotinas' : 'Voltar ao meu início'}
        back={() => loadTab ? navigate(planId) : routineDetails ? navigate() : router.replace('/')} />
      <WorkoutPlans studentView hideRoutineBack={routineDetails || !!loadTab} route={{ planId, workoutId, loadTab, selectHistory: (workout, tab) => navigate(planId, workout, tab), changeLoadTab: tab => router.setParams({ cargas: tab }), selectPlan: plan => navigate(plan), selectWorkout: workout => navigate(planId, workout) }} />
    </Page>
  );
}
