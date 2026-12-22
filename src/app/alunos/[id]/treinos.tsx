import { usePreventRemove } from 'expo-router/react-navigation';
import { router, useNavigation, useLocalSearchParams, type Href } from 'expo-router';
import { WorkoutPlans } from '@/components/workouts/plans';
import { useStudentDashboard } from '@/components/personal/student-dashboard-layout';
import { useProfessionalNavigation } from '@/components/studio/navigation-guard';
export default function StudentWorkouts() {
 const { id, rotina, treino, editar, adicionar, grupo } = useLocalSearchParams<{id:string;rotina?:string;treino?:string;editar?:string;adicionar?:string;grupo?:string}>();
 const dashboard=useStudentDashboard(),navigation=useNavigation();
 const guard=useProfessionalNavigation();
 usePreventRemove(!!dashboard?.dirty&&!guard?.hasEditor,({data})=>dashboard?.request(()=>navigation.dispatch(data.action)));
 const navigate=(planId?:string,workoutId?:string,editor=false,picker=false,groupId?:string)=>{if(planId===rotina&&workoutId===treino&&editor===(editar==='1')&&picker===(adicionar==='1')&&groupId===grupo)return;const action=()=>router.push({pathname:'/alunos/'+id+'/treinos',params:{...(planId?{rotina:planId}:{}),...(workoutId?{treino:workoutId}:{}),...(editor?{editar:'1'}:{}),...(picker?{adicionar:'1'}:{}),...(groupId?{grupo:groupId}:{})}} as Href);if(dashboard)dashboard.request(action);else action();};
 return <WorkoutPlans studentId={id} studentName={dashboard?.student.name} hideRoutineBack route={{planId:rotina,workoutId:treino,editor:editar==='1',picker:adicionar==='1',groupId:grupo,selectEditor:(plan,workout,picker,groupId)=>navigate(plan,workout,true,picker,groupId),selectPlan:planId=>navigate(planId),selectWorkout:workoutId=>navigate(rotina,workoutId)}}/>;
}
