import type { Prescription, PrescriptionPreset } from './workouts';
import { presetDetails, type PresetParameter } from './preset-summary';

/** A prescrição salva é a fonte de verdade; não tenta reencontrar presets por semelhança. */
export function prescriptionSummary(item: Prescription) {
  const configuration = { sets: item.sets, repetitions: item.repetitions, load: item.load, durationSeconds: item.durationSeconds, restSeconds: item.restSeconds, rir: item.rir, rpe: item.rpe, cadence: item.cadence, notes: '' };
  const source: PrescriptionPreset = { id: '', name: '', series: item.series, configuration: item.series.length ? { ...configuration, sets: null, repetitions: '', load: null, durationSeconds: null, restSeconds: null } : configuration };
  const groups = presetDetails(source);
  const values = (labels: string[]) => [...new Set(groups.flatMap(group => group.parameters.filter(parameter => labels.includes(parameter.label)).map(parameter => parameter.value)))];
  const sets = groups.flatMap(group => group.parameters.filter(parameter => parameter.label === 'Séries').map(parameter => Number(parameter.value))).reduce((sum, value) => sum + value, 0);
  const reps = values(['Repetições']);
  const times = values(['Tempo de execução', 'Tempo de execução (s)']);
  const rest = values(['Intervalo entre séries', 'Intervalo geral entre séries']);
  const columns = [
    sets ? `${sets} ${sets === 1 ? 'série' : 'séries'}` : '',
    reps.length ? `${reps.join(' / ')} ${reps.length === 1 && reps[0] === '1' ? 'repetição' : 'repetições'}` : times.length ? `${times.map(time => time.endsWith(' s') ? time : time + ' s').join(' / ')} execução` : '',
    rest.map(value => value === 'Sem intervalo' ? value : value + ' descanso').join(' / '),
  ];
  // Mantém configurações heterogêneas completas para não perder a relação entre seus valores.
  const repeatedLabels = ['Séries', 'Repetições', 'Intervalo entre séries', 'Intervalo geral entre séries', ...(!reps.length ? ['Tempo de execução', 'Tempo de execução (s)'] : [])];
  const details: { title: string; parameters: PresetParameter[] }[] = groups.map(group => ({ ...group, parameters: group.parameters.filter(parameter => item.series.length > 1 || !repeatedLabels.includes(parameter.label)) })).filter(group => group.parameters.length);
  return { preset: 'Personalizado', columns, details: item.series.length <= 1 && details.length ? [{ title: '', parameters: details.flatMap(group => group.parameters) }] : details };
}
