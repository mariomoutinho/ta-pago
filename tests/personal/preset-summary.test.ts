import { describe, expect, it } from 'vitest';
import { prescriptionPresetSchema, type PrescriptionPreset } from '../../shared/workouts';
import { presetDetails, presetSummary, presetIndicators } from '../../shared/preset-summary';
const preset = (data: unknown): PrescriptionPreset => ({ ...prescriptionPresetSchema.parse(data), id: 'synthetic-preset' });

describe('indicadores compactos da biblioteca', () => {
  const row = (values = {}) => ({ sets: 3, repetitions: '8-12', restSeconds: 60, ...values });
  it('soma séries reais de todas as linhas sem mutação', () => {
    const source = preset({ name: 'Uma linha não é uma série', series: [row(), row({ sets: 2 })] });
    const before = JSON.stringify(source);
    expect(presetIndicators(source)).toEqual({ sets: '5', effortLabel: 'Repetições', effort: '8–12', type: 'Repetições e carga', rest: '60 s' });
    expect(JSON.stringify(source)).toBe(before);
  });
  it('mostra duração e tipo registrado sem inferir isometria do nome', () => {
    const source = preset({ name: 'Isometria', series: [row({ type: 'repetitions-time', repetitions: '1', durationSeconds: 30, durationSecondsMax: 45 })] });
    expect(presetIndicators(source)).toMatchObject({ sets: '3', effortLabel: 'Duração', effort: '30–45 s', type: 'Repetições e tempo' });
    expect(presetIndicators(preset({ name: 'Isometria 30 s', series: [row()] })).effortLabel).toBe('Repetições');
  });
  it('preserva repetições com tempo e valores fixos', () => {
    expect(presetIndicators(preset({ name: 'Ambos', series: [row({ type: 'repetitions-load-time', repetitions: '15', durationSeconds: 60 })] }))).toMatchObject({ effortLabel: 'Repetições / duração', effort: '15 rep · 60 s' });
  });
  it('diferencia ausência de descanso, zero e variação', () => {
    expect(presetIndicators(preset({ name: 'Ausente', series: [row({ restSeconds: null })] })).rest).toBe('—');
    expect(presetIndicators(preset({ name: 'Zero', series: [row({ restSeconds: 0 })] })).rest).toBe('Sem descanso');
    expect(presetIndicators(preset({ name: 'Varia', series: [row({ restSeconds: null }), row({ restSeconds: 0 }), row()] })).rest).toBe('— / Sem descanso / 60 s');
  });
  it('inclui todas as repetições e limita resumos extensos com detalhes disponíveis', () => {
    const source = preset({ name: 'Pirâmide', series: ['12', '10', '8', '6'].map(repetitions => row({ sets: 1, repetitions })) });
    expect(presetIndicators(source)).toMatchObject({ sets: '4', effort: '12 / 10 / 8 / 6' });
    source.series.push({ ...source.series[0], repetitions: '4' });
    expect(presetIndicators(source).effort).toBe('Variável');
    expect(presetDetails(source)).toHaveLength(5);
  });
  it('identifica tipos mistos e soma sets armazenados em todos os tipos, como a execução', () => {
    const source = preset({ name: 'Misto', series: [row(), row({ type: 'running', repetitions: '', durationSeconds: 600, distance: 2 })] });
    expect(presetIndicators(source)).toMatchObject({ sets: '6', type: 'Misto', effort: 'Misto' });
    for (const type of ['running', 'time-incline', 'notes', 'cadence']) {
      expect(presetIndicators(preset({ name: type, series: [row({ type, repetitions: '' })] })).sets).toBe('3');
    }
    expect(presetIndicators(preset({ name: 'Notas', series: [row({ type: 'notes', repetitions: '', restSeconds: 60, notes: 'Respire.' })] }))).toMatchObject({ effort: '—', type: 'Observações', rest: '—' });
  });
  it('exibe dados legados sem inventar classificação e trata preset vazio', () => {
    expect(presetIndicators(preset({ name: 'Legado', series: [], configuration: { sets: 4, repetitions: '10', restSeconds: 0 } }))).toMatchObject({ sets: '4', effort: '10', type: 'Não informado', rest: 'Sem descanso' });
    expect(presetIndicators(preset({ name: 'Vazio', series: [] }))).toMatchObject({ sets: '—', effort: '—', rest: '—' });
  });
});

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
