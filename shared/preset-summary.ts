import type { PrescriptionPreset, SeriesRow } from './workouts';
import { seriesFields, seriesValue } from './series';

export type PresetParameter = { label: string; value: string };
const present = (value: unknown) => value !== null && value !== undefined && value !== '';
const interval = (value: number) => value === 0 ? 'Sem intervalo' : `${value} s`;
const plural = (value: number, singular: string, plural: string) => `${value} ${value === 1 ? singular : plural}`;
const repetitions = (row: SeriesRow) => seriesFields(row.type ?? 'repetitions-load').some(field => field.key === 'combined');

/** Descreve somente parâmetros armazenados e aplicáveis ao tipo da linha. */
export function presetDetails(preset: PrescriptionPreset): { title: string; parameters: PresetParameter[] }[] {
  const groups = preset.series.map((row, index) => ({
    title: preset.series.length > 1 ? `Configuração ${index + 1}` : '',
    parameters: seriesFields(row.type ?? 'repetitions-load').flatMap(field => {
      if (field.key === 'combined') return [{ label: 'Séries', value: String(row.sets) }, ...(row.repetitions ? [{ label: 'Repetições', value: row.repetitions }] : [])];
      const value = field.key === 'durationSeconds' ? seriesValue(row, field.key) : row[field.key];
      if (!present(value)) return [];
      const labels: Record<string, string> = { restSeconds: 'Intervalo entre séries', durationSeconds: 'Tempo de execução', load: 'Carga', incline: 'Inclinação', distance: 'Distância', speed: 'Velocidade' };
      const units: Record<string, string> = { durationSeconds: ' s', load: ' kg', incline: '%', distance: ' km', speed: ' km/h' };
      return [{ label: labels[field.key] ?? field.label, value: field.key === 'restSeconds' ? interval(Number(value)) : `${value}${units[field.key] ?? ''}` }];
    }).sort((a, b) => {
      const priority = ['Séries', 'Repetições', 'Tempo de execução', 'Intervalo entre séries'];
      const rank = (label: string) => priority.includes(label) ? priority.indexOf(label) : priority.length;
      return rank(a.label) - rank(b.label);
    }),
  }));
  const settings = preset.configuration;
  if (settings) {
    const parameters: PresetParameter[] = [];
    const labels: Record<string, string> = { sets: 'Séries', repetitions: 'Repetições', load: 'Carga (kg)', durationSeconds: 'Tempo de execução (s)', restSeconds: 'Intervalo geral entre séries', rir: 'RIR', rpe: 'RPE', cadence: 'Cadência geral', notes: 'Orientações específicas' };
    for (const [key, value] of Object.entries(settings)) {
      if (present(value)) parameters.push({ label: labels[key] ?? key, value: key === 'restSeconds' ? interval(Number(value)) : String(value) });
    }
    if (parameters.length) groups.push({ title: preset.series.length ? 'Configuração geral' : '', parameters });
  }
  return groups.filter(group => group.parameters.length);
}

export function presetSummary(preset: PrescriptionPreset): string {
  const rows = preset.series;
  const parts: string[] = [];
  const reps = rows.filter(repetitions);
  if (reps.length) parts.push(plural(reps.reduce((sum, row) => sum + row.sets, 0), 'série', 'séries'));
  const values = (key: 'repetitions' | 'durationSeconds' | 'restSeconds') => [...new Set(rows.filter(row => seriesFields(row.type ?? 'repetitions-load').some(field => field.key === (key === 'repetitions' ? 'combined' : key))).map(row => row[key]).filter(present))];
  const repValues = values('repetitions');
  if (repValues.length) parts.push(`${repValues.join(' / ')} ${repValues.length === 1 && repValues[0] === '1' ? 'repetição' : 'repetições'}`);
  const times = [...new Set(rows.filter(row => seriesFields(row.type ?? 'repetitions-load').some(field => field.key === 'durationSeconds')).map(row => seriesValue(row, 'durationSeconds')).filter(present))];
  if (times.length) parts.push(`${times.join(' / ')} s de execução`);
  const rest = values('restSeconds');
  if (rest.length) parts.push(rest.length === 1 && rest[0] === 0 ? 'sem intervalo' : `${rest.join(' / ')} s descanso`);
  if (!rows.length && preset.configuration) {
    const c = preset.configuration;
    if (c.sets !== null) parts.push(plural(c.sets, 'série', 'séries'));
    if (c.repetitions) parts.push(`${c.repetitions} repetições`);
    if (c.durationSeconds !== null) parts.push(`${c.durationSeconds} s de execução`);
    if (c.restSeconds !== null) parts.push(c.restSeconds === 0 ? 'sem intervalo' : `${c.restSeconds} s descanso`);
  }
  return parts.join(' · ') || 'Configuração personalizada';
}
