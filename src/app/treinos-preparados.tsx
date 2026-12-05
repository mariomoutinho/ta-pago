import { Page } from "@/components/personal/shell";
import { PreparedWorkouts } from "@/components/workouts/prepared-workouts";
import { RoutineGlow } from '@/components/student/routine-glow';
import { useWindowDimensions } from 'react-native';

export default function PreparedWorkoutsPage() {
  const { width } = useWindowDimensions();
  return <Page contentStyle={{ maxWidth: undefined, paddingHorizontal: width < 600 ? 16 : 28, paddingTop: width < 600 ? 24 : 28 }}><RoutineGlow /><PreparedWorkouts /></Page>;
}
