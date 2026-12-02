import { describe, expect, it } from 'vitest';
import { prescriptionPresetSchema, type PrescriptionPreset } from '../../shared/workouts';
import { presetDetails, presetSummary } from '../../shared/preset-summary';
const preset = (data: unknown): PrescriptionPreset => ({ ...prescriptionPresetSchema.parse(data), id: 'synthetic-preset' });

describe('resumo de presets usa valores reais sem alterar o original', () => {
  it('resume séries e repetições com descanso configurado', () => {
    const value = preset({ name: 'Nome diferente dos parâmetros', series: [{ sets: 3, repetitions: '8-12', load: 10, restSeconds: 60 }] });
    const before = JSON.stringify(value);
    expect(presetSummary(value)).toBe('3 séries · 8-12 repetições · 60 s descanso');
    expect(presetDetails(value)[0].parameters).toContainEqual({ label: 'Carga', value: '10 kg' });
    expect(JSON.stringify(value)).toBe(before);
  });
  it('diferencia zero de intervalo ausente e usa singular', () => {
    expect(presetSummary(preset({ name: 'Mobilidade', series: [{ type: 'repetitions-time', sets: 1, repetitions: '1', load: null, restSeconds: 0 }] }))).toBe('1 série · 1 repetição · sem intervalo');
    const missing = preset({ name: 'Sem descanso informado', series: [{ sets: 2, repetitions: '8', load: null, restSeconds: null }] });
    expect(presetSummary(missing)).toBe('2 séries · 8 repetições');
    expect(presetDetails(missing)[0].parameters.some(item => /intervalo/i.test(item.label))).toBe(false);
  });
  it('mostra tempo sem inventar repetições para corrida', () => {
    const value = preset({ name: 'Corrida fictícia', series: [{ type: 'running', sets: 1, repetitions: '', durationSeconds: 600, distance: 2.5, speed: 15, load: null, restSeconds: 0 }] });
    expect(presetSummary(value)).toBe('600 s de execução · sem intervalo');
    expect(presetDetails(value)[0].parameters).toContainEqual({ label: 'Distância', value: '2.5 km' });
    expect(presetSummary(value)).not.toContain('repetições');
  });
  it('preserva diferenças entre várias linhas', () => {
    const value = preset({ name: 'Pirâmide fictícia', series: [{ sets: 2, repetitions: '12', load: 10, restSeconds: 30 }, { sets: 1, repetitions: '8', load: 20, restSeconds: 60 }] });
    expect(presetSummary(value)).toBe('3 séries · 12 / 8 repetições · 30 / 60 s descanso');
    expect(presetDetails(value).map(group => group.title)).toEqual(['Configuração 1', 'Configuração 2']);
  });
  it('inclui configurações adicionais e presets legados', () => {
    const value = preset({ name: 'Legado', series: [], configuration: { sets: 4, repetitions: '10', load: 0, restSeconds: 0, cadence: '3-1-1', rir: 2, notes: 'Controle o movimento.' } });
    expect(presetSummary(value)).toBe('4 séries · 10 repetições · sem intervalo');
    expect(presetDetails(value)[0].parameters).toEqual(expect.arrayContaining([{ label: 'RIR', value: '2' }, { label: 'Cadência geral', value: '3-1-1' }, { label: 'Carga (kg)', value: '0' }]));
  });
  it('omite parâmetros inaplicáveis em observações e descreve configuração vazia', () => {
    const value = preset({ name: 'Orientações', series: [{ type: 'notes', sets: 1, repetitions: '', load: null, restSeconds: null, notes: 'Respire durante o movimento.' }] });
    expect(presetSummary(value)).toBe('Configuração personalizada');
    expect(presetDetails(value)[0].parameters).toEqual([{ label: 'Observações', value: 'Respire durante o movimento.' }]);
    expect(presetDetails(preset({ name: 'Vazio', series: [] }))).toEqual([]);
  });
});
