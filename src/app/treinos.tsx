import { Page } from "@/components/personal/shell";
import { WorkoutPlans } from "@/components/workouts/plans";
import { StudentPageHeader } from "@/components/student/page-header";
import { RoutineGlow } from "@/components/student/routine-glow";
import { Focus } from "@/constants/focus";
import { router, useLocalSearchParams } from "expo-router";
export default function MyWorkoutsPage() {
  const params = useLocalSearchParams<{ rotina?: string; treino?: string }>();
  const planId = typeof params.rotina === "string" ? params.rotina : undefined;
  const workoutId = typeof params.treino === "string" ? params.treino : undefined;
  const routineDetails = !!planId && !workoutId;
  const navigate = (plan?: string, workout?: string) => {
    if (plan === planId && workout === workoutId) return;
    router.push({ pathname: "/treinos", params: { ...(plan ? { rotina: plan } : {}), ...(workout ? { treino: workout } : {}) } });
  };
  return (
    <Page resetKey={`${planId ?? ""}/${workoutId ?? ""}`} contentStyle={{ paddingHorizontal: Focus.padding, paddingTop: 8, paddingBottom: 32 }}>
      {routineDetails && <RoutineGlow />}
      <StudentPageHeader title={routineDetails ? "Minha rotina" : "Meus treinos"}
        backLabel={routineDetails ? "Voltar às rotinas" : "Voltar ao meu início"}
        back={() => routineDetails ? navigate() : router.replace("/")} />
      <WorkoutPlans studentView hideRoutineBack={routineDetails} route={{ planId, workoutId, selectPlan: plan => navigate(plan), selectWorkout: workout => navigate(planId, workout) }} />
    </Page>
  );
}
