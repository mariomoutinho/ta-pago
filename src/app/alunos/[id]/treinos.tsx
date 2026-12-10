import { usePreventRemove } from 'expo-router/react-navigation';
import { router, useNavigation, useLocalSearchParams, type Href } from 'expo-router';
import { WorkoutPlans } from '@/components/workouts/plans';
import { useStudentDashboard } from '@/components/personal/student-dashboard-layout';
export default function StudentWorkouts() {
 const { id, rotina, treino } = useLocalSearchParams<{id:string;rotina?:string;treino?:string}>();
 const dashboard=useStudentDashboard(),navigation=useNavigation();
 usePreventRemove(!!dashboard?.dirty,({data})=>dashboard?.request(()=>navigation.dispatch(data.action)));
 const navigate=(planId?:string,workoutId?:string)=>{if(planId===rotina&&workoutId===treino)return;const action=()=>router.push({pathname:'/alunos/'+id+'/treinos',params:{...(planId?{rotina:planId}:{}),...(workoutId?{treino:workoutId}:{})}} as Href);if(dashboard)dashboard.request(action);else action();};
 return <WorkoutPlans studentId={id} studentName={dashboard?.student.name} hideRoutineBack route={{planId:rotina,workoutId:treino,selectPlan:planId=>navigate(planId),selectWorkout:workoutId=>navigate(rotina,workoutId)}}/>;
}
