import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Field, Label } from '@/components/personal/ui';
import { SocialSelect } from '@/components/social/ui';
import { activityModalities } from '../../../shared/training-session';

export function ActivityCategoryField({ value, onChange, disabled = false, suggestions = [] }: {
  value: string; onChange: (value: string) => void; disabled?: boolean; suggestions?: string[];
}) {
  const [custom, setCustom] = useState(!!value && !activityModalities.some(option => option === value));
  const choices = [...new Set([...activityModalities, ...suggestions, value].map(option => option.trim()).filter(option => option && option.length <= 80))];
  return <View style={{ gap: 7 }}>
    <SocialSelect label="Categoria (opcional)" value={value.trim()} disabled={disabled}
      options={[{ value: '', label: 'Sem categoria' }, ...choices.map(option => ({ value: option, label: option }))]}
      onChange={next => { onChange(next); setCustom(!!next && !activityModalities.some(option => option === next)); }} />
    {custom ? <Field label="Categoria personalizada (opcional)" value={value} onChangeText={onChange} editable={!disabled} maxLength={80} placeholder="Digite a categoria da atividade" /> :
      <Pressable accessibilityRole="button" accessibilityLabel="Digitar outra categoria" disabled={disabled}
        onPress={() => { setCustom(true); onChange(''); }} style={{ minHeight: 44, paddingHorizontal: 8, justifyContent: 'center', opacity: disabled ? 0.6 : 1 }}>
        <Label size={12} bold>+ Digitar outra categoria</Label>
      </Pressable>}
    {custom && <Pressable accessibilityRole="button" accessibilityLabel="Remover categoria" disabled={disabled}
      onPress={() => { onChange(''); setCustom(false); }} style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 }}><Label size={12} muted>Sem categoria</Label></Pressable>}
  </View>;
}
