import { Choices } from '@/components/personal/ui';
import { stageNames, type WorkoutStage } from '../../../shared/workout-stages';

export function StageChoices({ value, change }: { value?: WorkoutStage | null; change: (stage: WorkoutStage) => void }) {
  return <Choices label="Etapa do treino" value={value ?? 'main'} options={Object.entries(stageNames).map(([value, label]) => ({ value, label }))} onChange={value => change(value as WorkoutStage)} />;
}
