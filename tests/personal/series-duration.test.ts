import { expect, test } from 'vitest';
import { seriesRowSchema, prescriptionPresetSchema } from '../../shared/workouts';
import { parseSeriesDuration, seriesValue } from '../../shared/series';
import { presetDetails, presetSummary } from '../../shared/preset-summary';

const row = (value: string) => seriesRowSchema.parse({ type: 'repetitions-time', sets: 3, repetitions: '1', ...parseSeriesDuration(value) });
test('tempo fixo e vazio continuam compatíveis; faixas preservam ambos os limites', () => {
  expect(row('30').durationSeconds).toBe(30);
  expect(row('').durationSeconds).toBeNull();
  for (const value of ['30-45', '30 – 45']) {
    expect(row(value)).toMatchObject({durationSeconds:30,durationSecondsMax:45});
    expect(seriesValue(row(value),'durationSeconds')).toBe('30-45');
  }
});
test.each(['45-30','-30','30.5','30-45-60','30-','30-1000001','abc'])('rejeita tempo inválido %s', value => {
  expect(() => row(value)).toThrow();
});
test('limite máximo exige um tempo inicial', () => {
  expect(seriesRowSchema.safeParse({sets:3,repetitions:'1',durationSecondsMax:45}).success).toBe(false);
});
test('resumo e detalhes do preset apresentam a faixa completa', () => {
  const preset = {...prescriptionPresetSchema.parse({name:'Isometria 30-45',series:[row('30-45')]}),id:'synthetic'};
  expect(presetSummary(preset)).toContain('30-45 s de execução');
  expect(presetDetails(preset)[0].parameters).toContainEqual({label:'Tempo de execução',value:'30-45 s'});
});
