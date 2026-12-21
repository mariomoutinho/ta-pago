import { Page } from "@/components/personal/shell";
import { PreparedWorkouts } from "@/components/workouts/prepared-workouts";
import { AuroraLines } from '@/components/studio/atmosphere';
import { View, useWindowDimensions } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';

export default function PreparedWorkoutsPage() {
  const { width } = useWindowDimensions();
  const params = useLocalSearchParams<{ folder?: string; modelo?: string; clonar?: string; q?: string; ordem?: string }>();
  const folder = typeof params.folder === 'string' ? params.folder : null;
  const filters = { q: typeof params.q === 'string' ? params.q : '', ordem: params.ordem === 'name' ? 'name' : 'manual' };
  const collection = (id: string | null) => router.push({ pathname: '/treinos-preparados', params: { ...filters, ...(id ? { folder: id } : {}) } });
  return <Page contentStyle={{ maxWidth: undefined, paddingHorizontal: width < 600 ? 16 : 28, paddingTop: width < 600 ? 24 : 28 }}><View pointerEvents="none" style={{position:'absolute',top:0,left:0,right:0,height:260}}><AuroraLines/></View><PreparedWorkouts folderId={folder}
    modelId={typeof params.modelo === 'string' ? params.modelo : null} cloneModel={params.clonar === '1'}
    searchValue={filters.q} sortValue={filters.ordem === 'name' ? 'name' : 'manual'}
    searchChanged={q => router.setParams({ q })} sortChanged={ordem => router.setParams({ ordem })}
    openModel={(id, clone, origin) => router.push({ pathname: '/treinos-preparados', params: { ...filters, ...(origin ? { folder: origin } : {}), modelo: id, ...(clone ? { clonar: '1' } : {}) } })}
    closeModel={collection} openFolder={id => router.push({ pathname: '/treinos-preparados', params: { folder: id, ordem: filters.ordem } })}
    closeFolder={() => router.push('/treinos-preparados')} /></Page>;
}
