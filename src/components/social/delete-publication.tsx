import { useState } from 'react';
import { View } from 'react-native';
import { Button, Dialog, Label, Notice } from '@/components/personal/ui';
import { api, message } from '@/features/personal/api';

export function DeletePublication({ postId, hasActivity, close, deleted }: {
  postId: string; hasActivity: boolean; close: () => void; deleted: (calendarRemoved: boolean) => void;
}) {
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  async function remove(deleteFromCalendar: boolean) {
    setBusy(true); setError('');
    try {
      const result = await api<{ calendarRemoved: boolean }>(`/social/posts/${postId}`, 'DELETE', { confirm: true, deleteFromCalendar });
      deleted(result.calendarRemoved);
    } catch (failure) { setError(message(failure)); } finally { setBusy(false); }
  }
  return <Dialog title="Excluir publicação?" onClose={() => { if (!busy) close(); }}><View style={{ gap: 12 }}>
    <Notice error>{error}</Notice>
    <Label>{hasActivity ? 'Deseja excluir também a atividade do calendário?' : 'A publicação deixará de aparecer no feed.'}</Label>
    {hasActivity && <Label size={12} muted>Excluir do calendário também remove essa atividade das estatísticas de treinos. Outras publicações da mesma atividade serão mantidas.</Label>}
    <Button disabled={busy} variant={hasActivity ? 'secondary' : 'danger'} onPress={() => void remove(false)}>{hasActivity ? 'Excluir só do feed' : 'Excluir publicação'}</Button>
    {hasActivity && <Button disabled={busy} variant="danger" onPress={() => void remove(true)}>Excluir do feed e do calendário</Button>}
    <Button disabled={busy} variant="secondary" onPress={close}>Cancelar</Button>
  </View></Dialog>;
}
