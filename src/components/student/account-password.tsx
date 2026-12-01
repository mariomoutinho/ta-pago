import { useEffect, useState } from 'react';
import { useSession } from '@/features/personal/auth';
import { api, message } from '@/features/personal/api';
import { forgetLogin } from '@/features/personal/remembered-login';
import { passwordHasMinimum, PASSWORD_MINIMUM_MESSAGE } from '../../../shared/password';
import { Button, Dialog, Label, Notice } from '@/components/personal/ui';
import { PasswordField } from '@/components/personal/password-field';
import { initialPasswordSeen, rememberInitialPasswordPrompt } from '@/features/personal/initial-password-prompt';

export function AccountPasswordDialog({ onClose, initial = false }: { onClose: () => void; initial?: boolean }) {
  const { user, refresh } = useSession();
  const [currentPassword, setCurrent] = useState(''), [password, setPassword] = useState(''), [confirmation, setConfirmation] = useState('');
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [saved, setSaved] = useState(false);
  async function save() {
    if (busy) return;
    setError('');
    if (!currentPassword) { setError('Informe sua senha atual.'); return; }
    if (!passwordHasMinimum(password)) { setError(PASSWORD_MINIMUM_MESSAGE); return; }
    if (password !== confirmation) { setError('As senhas não coincidem.'); return; }
    setBusy(true);
    try {
      await api('/auth/password', 'PUT', { currentPassword, password });
      if (user) await forgetLogin(user.email).catch(() => {});
      setCurrent(''); setPassword(''); setConfirmation(''); setSaved(true);
      await refresh();
    } catch (e) { setError(message(e)); } finally { setBusy(false); }
  }
  return <Dialog title={initial ? 'Seu primeiro acesso' : 'Configurações da conta'} onClose={() => { if (!busy) onClose(); }}>
    {saved ? <><Notice>Senha alterada com sucesso. Você continua conectado.</Notice><Button onPress={onClose}>Concluir</Button></> : <>
      <Label bold>Alterar senha</Label>
      <Label muted>{initial ? 'Bem-vindo! Você pode trocar a senha inicial agora ou depois em Meu perfil > Configurações da conta.' : 'Confirme sua senha atual e escolha uma nova senha com pelo menos 6 caracteres.'}</Label>
      <PasswordField label="Senha atual" value={currentPassword} onChangeText={setCurrent} editable={!busy} autoComplete="current-password" />
      <PasswordField label="Nova senha" value={password} onChangeText={setPassword} editable={!busy} autoComplete="new-password" />
      <PasswordField label="Confirmar nova senha" value={confirmation} onChangeText={setConfirmation} editable={!busy} autoComplete="new-password" />
      <Notice error>{error}</Notice>
      <Button disabled={busy} onPress={() => void save()}>{busy ? 'Salvando…' : 'Salvar nova senha'}</Button>
      <Button variant="secondary" disabled={busy} onPress={onClose}>{initial ? 'Agora não' : 'Cancelar'}</Button>
    </>}
  </Dialog>;
}

export function InitialPasswordPrompt() {
  const { user } = useSession();
  const [dismissed, setDismissed] = useState<string | null>(null);
  const [ready, setReady] = useState<string | null>(null);
  const id = user?.role === 'student' && user.passwordChangeSuggested ? user.id : null;
  useEffect(() => {
    let active = true;
    if (id) void initialPasswordSeen(id).then(seen => { if (active) { if (seen) setDismissed(id); setReady(id); } });
    return () => { active = false; };
  }, [id]);
  if (!id || ready !== id || dismissed === id) return null;
  return <AccountPasswordDialog initial onClose={() => { setDismissed(id); void rememberInitialPasswordPrompt(id); }} />;
}
