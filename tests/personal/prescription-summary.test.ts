import { describe, expect, it } from 'vitest';
import { prescriptionSchema } from '../../shared/workouts';
import { prescriptionSummary } from '../../shared/prescription-summary';

const item = (data: Record<string, unknown>) => prescriptionSchema.parse({ exerciseId: 'synthetic-exercise', ...data });
describe('resumo do catálogo preserva a prescrição individual', () => {
  it('usa séries salvas e não deduz associação com um preset parecido', () => {
    const value = item({ sets: 3, repetitions: '10', series: [{ sets: 4, repetitions: '8–12', load: 20, restSeconds: 60 }] });
    const before = JSON.stringify(value), summary = prescriptionSummary(value);
    expect(summary.preset).toBe('Personalizado');
    expect(summary.columns).toEqual(['4 séries', '8–12 repetições', '60 s descanso']);
    expect(summary.details[0].parameters).toEqual([{ label: 'Carga', value: '20 kg' }]);
    expect(JSON.stringify(value)).toBe(before);
  });
  it('diferencia intervalo zero, ausência e singular', () => {
    expect(prescriptionSummary(item({ sets: 1, repetitions: '1', restSeconds: 0 })).columns).toEqual(['1 série', '1 repetição', 'Sem intervalo']);
    expect(prescriptionSummary(item({})).columns).toEqual(['', '', '']);
  });
  it('preserva tempo, carga zero, cadência e parâmetros individuais', () => {
    const summary = prescriptionSummary(item({ series: [{ type: 'repetitions-load-time', sets: 2, repetitions: '10', durationSeconds: 30, load: 0, restSeconds: 45 }], rir: 2, rpe: 8, cadence: '3-1-1' }));
    expect(summary.columns).toEqual(['2 séries', '10 repetições', '45 s descanso']);
    expect(summary.details.flatMap(group => group.parameters)).toEqual(expect.arrayContaining([{ label: 'Carga', value: '0 kg' }, { label: 'Tempo de execução', value: '30 s' }, { label: 'RIR', value: '2' }, { label: 'RPE', value: '8' }, { label: 'Cadência geral', value: '3-1-1' }]));
  });
  it('não inventa séries ou repetições para corrida e conserva distância e velocidade', () => {
    const summary = prescriptionSummary(item({ series: [{ type: 'running', sets: 1, repetitions: '', durationSeconds: 600, restSeconds: 0, distance: 2, speed: 12 }] }));
    expect(summary.columns).toEqual(['', '600 s execução', 'Sem intervalo']);
    expect(summary.details[0].parameters).toEqual([{ label: 'Distância', value: '2 km' }, { label: 'Velocidade', value: '12 km/h' }]);
  });
  it('conserva a relação entre configurações heterogêneas', () => {
    const summary = prescriptionSummary(item({ series: [{ sets: 2, repetitions: '12', restSeconds: 30 }, { sets: 1, repetitions: '8', restSeconds: 0 }] }));
    expect(summary.columns).toEqual(['3 séries', '12 / 8 repetições', '30 s descanso / Sem intervalo']);
    expect(summary.details.map(group => group.title)).toEqual(['Configuração 1', 'Configuração 2']);
    expect(summary.details[1].parameters).toContainEqual({ label: 'Intervalo entre séries', value: 'Sem intervalo' });
  });
  it('preserva duração legada e observações sem valores fictícios', () => {
    expect(prescriptionSummary(item({ durationSeconds: 45 })).columns).toEqual(['', '45 s execução', '']);
    const summary = prescriptionSummary(item({ series: [{ type: 'notes', sets: 1, repetitions: '', notes: 'Respire.' }] }));
    expect(summary.columns).toEqual(['', '', '']);
    expect(summary.details[0].parameters).toEqual([{ label: 'Observações', value: 'Respire.' }]);
  });
});
