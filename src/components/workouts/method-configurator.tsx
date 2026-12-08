import { useState } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { Button, Card, Choices, Confirm, Field, Label, Notice } from '@/components/personal/ui';
import { message } from '@/features/personal/api';
import type { Prescription } from '../../../shared/workouts';
import { combinationSchema, combinationRules, dropSetSchema, groupCompletionMode, methodErrors, methodNames, totalSets, type Combination, type GroupCompletionMode } from '../../../shared/training-methods';
import { GroupCompletionChoices } from './group-completion-dialog';
import { initialSeries } from '../../../shared/series';
import { exerciseKey } from '../../../shared/workout-groups';
import { WorkoutScreen } from './workout-screen';
import { SortableExercises } from './sortable-exercises';
import { ExerciseLibrary, ExerciseThumbnail } from './exercise-library';
import { prescriptionSchema } from '../../../shared/workouts';
import { MethodInfo } from './method-info';
import { IconButton } from '../studio/controls';
import Info from 'lucide-react-native/icons/info';
import { useTheme } from '@/hooks/use-theme';
import { StageChoices } from './stage-choices';
import { workoutStage } from '../../../shared/workout-stages';
import { SeriesEditor } from './series-editor';
let sequence = 0;
export function MethodConfigurator({ members: source, initialMethod, save, cancel, automaticTips = false, suggestions = true, disableAutomaticTips }: {
  members: Prescription[]; initialMethod?: Combination['method']; save: (members: Prescription[]) => Promise<void>; cancel: () => void; automaticTips?: boolean; suggestions?: boolean; disableAutomaticTips?: () => Promise<void>;
}) {
  const existing = source[0]?.combination;
  const t = useTheme();
  const { width } = useWindowDimensions();
  const [members, setMembers] = useState(source), [library, setLibrary] = useState(false), [tips, setTips] = useState(automaticTips);
  const [stage, setStage] = useState(() => source[0] ? workoutStage(source[0]) : 'main');
  const [method, setMethod] = useState<Combination['method']>(existing?.method ?? initialMethod ?? (source[0]?.groupId ? 'free' : 'bi-set'));
  const [name, setName] = useState(existing?.name ?? ''), [sets, setSets] = useState(String(existing?.sets ?? (source[0] ? totalSets(source[0]) : 3)));
  const [rest, setRest] = useState(String(existing?.restSeconds ?? source.at(-1)?.restSeconds ?? 60)), [internal, setInternal] = useState(String(existing?.internalRestSeconds ?? 0));
  const [error, setError] = useState(''), [busy, setBusy] = useState(false), [adapt, setAdapt] = useState(false);
  const [help, setHelp] = useState<string | null>(null);
  const [editingMember, setEditingMember] = useState<string>();
  const [memberDirty, setMemberDirty] = useState(false);
  const [completionMode, setCompletionMode] = useState<GroupCompletionMode>(() => groupCompletionMode(source));
  const config = { method, name: name.trim() || methodNames[method], sets: Number(sets), restSeconds: Number(rest), internalRestSeconds: method === 'circuit' || method === 'free' ? Number(internal) : 0 };
  const [groupId] = useState(() => source[0]?.groupId ?? `method-${Date.now()}-${++sequence}`);
  const configured = members.map(item => ({ ...item, stage, groupId, combination: config, groupCompletionMode: completionMode }));
  const parsed = combinationSchema.safeParse(config);
  const errors = [...(!parsed.success ? parsed.error.issues.map(issue => issue.message) : []), ...configured.flatMap(item => { const result = prescriptionSchema.safeParse(item); return result.success ? [] : result.error.issues.map(issue => issue.message); }), ...methodErrors(configured)];
  if (library) return <WorkoutScreen title="Adicionar exercício ao grupo" backLabel="Voltar à combinação" back={() => setLibrary(false)}><ExerciseLibrary select={exercise => {
    setMembers(current => [...current, { ...prescriptionSchema.parse({ exerciseId: exercise.id, sets: Number(sets) }), clientId: `method-item-${Date.now()}-${++sequence}`, exercise }]); setLibrary(false);
  }} /></WorkoutScreen>;
  return <WorkoutScreen title={existing ? 'Editar combinação' : 'Criar combinação'} backLabel="Voltar ao treino" back={cancel}>
    <View style={{ flexDirection: width >= 1024 ? 'row' : 'column', gap: 16, alignItems: 'flex-start' }}><View style={{ gap: 14, flex: 1, minWidth: 0, width: '100%' }}>
      <Label muted size={13}>Agrupe exercícios e defina a sequência e os intervalos.</Label>
      <Choices label="Tipo de combinação" value={method} options={Object.entries(methodNames).map(([value, label]) => ({ value, label }))} onChange={value => setMethod(value as Combination['method'])} />
      <StageChoices value={stage} change={setStage} />
      <Field label="Nome da combinação" value={name} placeholder={methodNames[method]} onChangeText={setName} maxLength={160} />
      <Label bold>Marcação no treino do aluno</Label><GroupCompletionChoices value={completionMode} change={setCompletionMode} disabled={busy} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        <Field label="Número de séries" value={sets} keyboardType="number-pad" onChangeText={setSets} trailingAction={<IconButton label="Sobre as séries combinadas" tooltip="Cada série percorre todos os exercícios do grupo." onPress={() => setHelp('Cada série percorre todos os exercícios na ordem exibida. A quantidade de séries deve coincidir entre os participantes.')}><Info size={16} color={t.accent} /></IconButton>} />
        <Field label="Descanso após a série combinada (s)" value={rest} keyboardType="number-pad" onChangeText={setRest} trailingAction={<IconButton label="Sobre o descanso combinado" tooltip="Descanso entre séries completas do grupo." onPress={() => setHelp('O cronômetro inicia após o último exercício de cada série combinada. Após a última série não há descanso adicional automático.')}><Info size={16} color={t.accent} /></IconButton>} />
        {(method === 'circuit' || method === 'free') && <Field label="Intervalo entre exercícios (s)" value={internal} keyboardType="number-pad" onChangeText={setInternal} />}
      </View>
      <Label bold>Pré-visualização da sequência</Label>
      <Label size={13}>{members.map((item, i) => `${i + 1}. ${item.exercise?.name ?? 'Exercício'}`).join(config.internalRestSeconds ? ` → ${config.internalRestSeconds} s → ` : ' → ')}{members.length ? ` → Descanso: ${config.restSeconds} s` : 'Adicione os exercícios abaixo.'}</Label>
      <Label bold>Exercícios do grupo ({members.length})</Label>
      <SortableExercises ids={members.map(exerciseKey)} disabled={busy} reorder={(from, to) => { const next = [...members]; const [item] = next.splice(from, 1); next.splice(to, 0, item); setMembers(next); }}>{(key, handle) => {
        const index = members.findIndex(item => exerciseKey(item) === key), item = members[index];
        return <View><View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 5 }}>
          {handle}{item.exercise && <ExerciseThumbnail exercise={item.exercise} size={40} />}<View style={{ flex: 1 }}><Label size={13} bold>{index + 1}. {item.exercise?.name}</Label><Label muted size={12}>{totalSets(item)} séries</Label></View>
          <Button label={'Subir membro ' + (index + 1)} variant="secondary" disabled={index === 0 || busy} onPress={() => { const next = [...members]; [next[index - 1], next[index]] = [next[index], next[index - 1]]; setMembers(next); }}>↑</Button>
          <Button label={'Retirar da combinação ' + item.exercise?.name} variant="secondary" onPress={() => setMembers(members.filter(member => member !== item))}>×</Button>
        </View><Button disabled={busy || memberDirty} variant="secondary" label={'Editar prescrição interna ' + (index + 1)} onPress={() => setEditingMember(editingMember === key ? undefined : key)}>Prescrição individual</Button>{editingMember === key && <SeriesEditor item={item} draft disabled={busy} onDirty={setMemberDirty} save={async series => { setMembers(current => current.map(member => exerciseKey(member) === key ? { ...member, series } : member)); setMemberDirty(false); setEditingMember(undefined); }} />}{!item.series.length && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}><Field label={'Repetições de ' + item.exercise?.name} value={item.repetitions} onChangeText={repetitions => setMembers(members.map(member => member === item ? { ...member, repetitions } : member))} /><Field label={'Carga de ' + item.exercise?.name} value={item.load == null ? '' : String(item.load)} keyboardType="decimal-pad" onChangeText={load => setMembers(members.map(member => member === item ? { ...member, load: load.trim() ? Number(load.replace(',', '.')) : null } : member))} /></View>}</View>;
      }}</SortableExercises>
      <Button variant="secondary" disabled={busy || members.length >= 100} onPress={() => setLibrary(true)}>Adicionar exercício ao grupo</Button>
      {suggestions && <Label muted size={12}>Bi-set: 2 exercícios. Tri-set: 3. Circuito: pelo menos 3. Prescrições diferentes são preservadas; revise as séries antes de salvar.</Label>}
      {members.some(item => totalSets(item) !== config.sets) && <Button variant="secondary" onPress={() => setAdapt(true)}>Revisar e sincronizar séries</Button>}
      {!!errors.length && <Notice error>{[...new Set(errors)].join('\n')}</Notice>}<Notice error>{error}</Notice>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}><Button disabled={busy || memberDirty || !!errors.length || members.length < 2} onPress={async () => { setBusy(true); setError(''); try { await save(configured); } catch (e) { setError(message(e)); } finally { setBusy(false); } }}>{busy ? 'Salvando…' : 'Salvar combinação'}</Button><Button disabled={busy} variant="secondary" onPress={cancel}>Cancelar</Button><Button variant="secondary" onPress={() => setTips(true)}>Dicas de uso</Button></View>
      {tips && width < 1024 && <MethodInfo title={'Regras do ' + methodNames[method].toLowerCase()} close={() => setTips(false)}>{combinationRules(config, members).map(rule => <Label key={rule} size={13}>{rule}</Label>)}{disableAutomaticTips && <Button variant="secondary" onPress={() => void disableAutomaticTips().then(() => setTips(false))}>Não exibir dicas automaticamente</Button>}</MethodInfo>}
      {help && <MethodInfo title="Informações da prescrição" close={() => setHelp(null)}><Label size={13}>{help}</Label></MethodInfo>}
      {adapt && <Confirm title="Sincronizar séries?" description="A quantidade será distribuída entre as linhas existentes, preservando repetições, cargas e observações. Nenhuma linha será excluída. Os intervalos da combinação prevalecem durante a execução." onClose={() => setAdapt(false)} onConfirm={async () => {
        if (!Number.isInteger(config.sets) || config.sets < 1 || config.sets > 100 || members.some(item => initialSeries(item).length > config.sets)) { setError('A quantidade de séries deve comportar todas as linhas existentes. Revise a prescrição individual.'); setAdapt(false); return; }
        setMembers(members.map(item => { const rows = initialSeries(item); return { ...item, series: rows.map((row, index) => ({ ...row, sets: index === 0 ? config.sets - rows.length + 1 : 1 })) }; })); setAdapt(false);
      }} />}
    </View>{tips && width >= 1024 && <Card style={{ width: 280, padding: 16, gap: 12 }}><Label size={17} bold>Dicas de uso</Label>{combinationRules(config, members).map(rule => <Label key={rule} size={13}>{rule}</Label>)}<Button variant="secondary" onPress={() => setTips(false)}>Fechar dicas</Button>{disableAutomaticTips && <Button variant="secondary" onPress={() => void disableAutomaticTips().then(() => setTips(false))}>Não exibir dicas automaticamente</Button>}</Card>}</View>
  </WorkoutScreen>;
}

export function DropSetConfigurator({ item, save, cancel }: { item: Prescription; save: (item: Prescription) => Promise<void>; cancel: () => void }) {
  const [stages, setStages] = useState(item.dropSet?.stages.map(stage => ({ repetitions: stage.repetitions, load: String(stage.load), reductionPercent: stage.reductionPercent == null ? '' : String(stage.reductionPercent) })) ?? [{ repetitions: item.repetitions || initialSeries(item)[0].repetitions, load: String(item.load ?? initialSeries(item)[0].load ?? ''), reductionPercent: '' }, { repetitions: '', load: '', reductionPercent: '' }]);
  const [error, setError] = useState(''), [busy, setBusy] = useState(false);
  if (totalSets(item) < 1) return <WorkoutScreen title="Configurar drop-set" backLabel="Voltar ao treino" back={cancel}><Notice error>Prescreva pelo menos uma série antes de configurar o drop-set.</Notice></WorkoutScreen>;
  return <WorkoutScreen title="Configurar drop-set" backLabel="Voltar ao treino" back={cancel}><View style={{ gap: 12 }}>
    <Label bold>{item.exercise?.name}</Label><Label muted size={13}>Cada série só termina após todas as etapas, sem intervalo interno. Informe cargas progressivamente menores.</Label>
    {stages.map((stage, index) => <View key={index} style={{ gap: 6 }}><Label bold>Etapa {index + 1}</Label><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{(['repetitions', 'load', 'reductionPercent'] as const).filter(key => index > 0 || key !== 'reductionPercent').map(key => <Field key={key} label={(key === 'repetitions' ? 'Repetições da etapa ' : key === 'load' ? 'Carga da etapa ' : 'Redução percentual da etapa ') + (index + 1)} value={stage[key]} onChangeText={value => setStages(stages.map((row, i) => i === index ? { ...row, [key]: value } : row))} />)}<Button variant="secondary" disabled={stages.length <= 2} label={'Excluir etapa ' + (index + 1)} onPress={() => setStages(stages.filter((_, i) => i !== index))}>×</Button></View></View>)}
    <Button variant="secondary" disabled={stages.length >= 10} onPress={() => setStages([...stages, { repetitions: '', load: '', reductionPercent: '' }])}>Adicionar etapa</Button>
    <Notice error>{error}</Notice><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}><Button disabled={busy} onPress={async () => { setError(''); const parsed = dropSetSchema.safeParse({ stages: stages.map(stage => ({ repetitions: stage.repetitions, load: stage.load.trim() ? Number(stage.load.replace(',', '.')) : NaN, reductionPercent: stage.reductionPercent.trim() ? Number(stage.reductionPercent.replace(',', '.')) : null })) }); if (!parsed.success) { setError(parsed.error.issues.map(issue => issue.message).join('\n')); return; } setBusy(true); try { await save({ ...item, dropSet: parsed.data }); } catch (e) { setError(message(e)); } finally { setBusy(false); } }}>Salvar drop-set</Button><Button variant="secondary" disabled={busy} onPress={cancel}>Cancelar</Button>{item.dropSet && <Button variant="secondary" disabled={busy} onPress={async () => { setBusy(true); setError(''); try { await save({ ...item, dropSet: null }); } catch (e) { setError(message(e)); } finally { setBusy(false); } }}>Remover drop-set</Button>}</View>
  </View></WorkoutScreen>;
}
