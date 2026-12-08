import { useState } from 'react';
import { View } from 'react-native';
import { Button, Field } from '@/components/personal/ui';
export function PrescriptionComments({ name, value, change, disabled }: { name: string; value: string; change: (value: string) => void; disabled: boolean }) {
  const [open, setOpen] = useState(!!value);
  return <View style={{ gap: 4 }}><View style={{ alignSelf: 'flex-start' }}><Button variant="secondary" label={'Comentários de ' + name} onPress={() => setOpen(value => !value)}>{open ? 'Recolher comentários' : 'Adicionar comentários'}</Button></View><View style={open ? undefined : { display: 'none' }}><Field label={'Comentários da prescrição de ' + name} placeholder="Orientações para este exercício" style={{ minHeight: 44, padding: 8 }} multiline maxLength={10000} editable={!disabled} value={value} onChangeText={change} /></View></View>;
}
