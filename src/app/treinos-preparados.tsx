import { Page } from "@/components/personal/shell";
import { PreparedWorkouts } from "@/components/workouts/prepared-workouts";
import { RoutineGlow } from '@/components/student/routine-glow';
import { useWindowDimensions } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';

export default function PreparedWorkoutsPage() {
  const { width } = useWindowDimensions();
  const { folder } = useLocalSearchParams<{ folder?: string }>();
  return <Page contentStyle={{ maxWidth: undefined, paddingHorizontal: width < 600 ? 16 : 28, paddingTop: width < 600 ? 24 : 28 }}><RoutineGlow /><PreparedWorkouts folderId={typeof folder === 'string' ? folder : null}
    openFolder={id => router.push({ pathname: '/treinos-preparados', params: { folder: id } })}
    closeFolder={() => router.replace('/treinos-preparados')} /></Page>;
}
