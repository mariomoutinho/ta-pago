import { useState } from 'react';
import { Text, View } from 'react-native';
import { router, type Href } from 'expo-router';
import { useSession } from '@/features/personal/auth';
import { useResource } from '@/features/personal/use-resource';
import { api, message } from '@/features/personal/api';
import { useTheme } from '@/hooks/use-theme';
import { Fonts } from '@/constants/theme';
import { Focus } from '@/constants/focus';
import { Page } from '@/components/personal/shell';
import { Button, Field, Label, Notice } from '@/components/personal/ui';
import { ConnectTeacherButton, ProfileCard, ProfileGlow } from './profile-visuals';
import { StudentProfilePhoto } from './profile-photo';
import { StudentTrainingOverview } from './home';
import { AccountPasswordDialog } from './account-password';

type LinkSummary = { id: string;name: string;mainGoal: string;linkStatus: string;personal: { name: string } };

export default function StudentProfile() {
  const t = useTheme(), { user,logout } = useSession();
  const { data,error,loading,reload } = useResource<LinkSummary[]>('/me/students');
  const [showInvitation,setShowInvitation] = useState(false), [code,setCode] = useState(''), [failure,setFailure] = useState(''), [busy,setBusy] = useState(false), [signingOut,setSigningOut] = useState(false);
  const [accountSettings, setAccountSettings] = useState(false);
  return <Page contentStyle={{ paddingHorizontal: Focus.padding,paddingTop: 12,paddingBottom: 32,gap: 16 }}>
    <ProfileGlow />
    <View testID="student-profile-content" style={{ gap: 16 }}>
    <View style={{ gap: 3 }}>
      <Text style={{ color: t.textSecondary,fontFamily: Fonts.sans,fontSize: 10,lineHeight: 15,letterSpacing: 0.7 }}>ÁREA DO ALUNO / TÁ PAGO</Text>
      <Text accessibilityRole="header" style={{ color: t.text,fontFamily: Fonts.sans,fontSize: 26,lineHeight: 32,fontWeight: '700',letterSpacing: -0.5 }}>Meu perfil</Text>
      <Label size={13} muted>Seu professor, seus treinos e sua evolução em um só lugar.</Label>
    </View>
    <Notice error>{error || failure}</Notice>
    <StudentProfilePhoto />
    <View testID="student-profile-workouts"><StudentTrainingOverview refreshKey={data?.map(link=>link.id).join(':')??'loading'} /></View>
    <Button variant="secondary" onPress={() => router.push('/grupos')}>Grupos e desafios</Button>
    <Button variant="secondary" onPress={() => router.push(`/social/perfil?id=${user?.id}` as Href)}>Meu perfil social</Button>
    {loading && <Notice>Carregando seu perfil…</Notice>}
    {error && <Button variant="secondary" onPress={() => void reload()}>Tentar novamente</Button>}
    {data?.map(link=><ProfileCard id={`student-profile-teacher-${link.id}`} key={link.id}>
      <View style={{ gap: 2 }}><Label size={10} muted>MEU PROFESSOR</Label><Label size={18} bold>{link.personal.name}</Label></View>
      <View style={{ alignSelf: 'flex-start',paddingHorizontal: 9,paddingVertical: 3,borderRadius: 20,borderWidth: 1,borderColor: t.border,backgroundColor: link.linkStatus==='active' ? t.accentSoft : t.backgroundElement }}><Label size={11}>{link.linkStatus==='active' ? 'Vínculo ativo' : link.linkStatus==='ended' ? 'Vínculo encerrado' : 'Vínculo pendente'}</Label></View>
      <Label size={13} muted>{link.mainGoal?.trim() ? `Seu objetivo: ${link.mainGoal}` : 'Objetivo não informado.'}</Label>
      <Button variant="secondary" onPress={() => router.push(`/acompanhamento/${link.id}` as Href)}>Abrir meu acompanhamento</Button>
    </ProfileCard>)}
    {!loading && !error && !data?.length && <ProfileCard id="student-profile-no-teacher"><Label size={10} muted>MEU PROFESSOR</Label><Label size={13} muted>Você ainda não possui um professor vinculado.</Label></ProfileCard>}
    {!loading && !error && !!data?.length && <ConnectTeacherButton expanded={showInvitation} onPress={() => setShowInvitation(v=>!v)} />}
    {!loading && !error && (showInvitation || !data?.length) && <ProfileCard id="student-profile-invitation">
      <Label size={17} bold>Conectar com meu personal</Label>
      <Label size={13} muted>Ao aceitar o convite, você autoriza o profissional indicado no seu acompanhamento a acessar seus registros. Você pode encerrar esse vínculo a qualquer momento.</Label>
      <Field label="Código de convite" value={code} onChangeText={setCode} autoCapitalize="none" editable={!busy} />
      <Button disabled={busy} onPress={async () => { setFailure('');setBusy(true);try { await api('/me/claim','POST',{ code });setCode('');setShowInvitation(false);await reload(); }catch(e){setFailure(message(e));}finally{setBusy(false);} }}>{busy ? 'Aceitando convite…' : 'Aceitar convite'}</Button>
    </ProfileCard>}
    <ProfileCard id="student-profile-account">
      <Label size={17} bold>Conta</Label>
      <View style={{ gap: 2,marginBottom: 4 }}><Label bold>{user?.name}</Label><Label size={12} muted>{user?.email}</Label></View>
      <Button variant="secondary" onPress={() => setAccountSettings(true)}>Configurações da conta</Button>
      <Button variant="secondary" disabled={signingOut} onPress={async () => { setSigningOut(true);setFailure('');try { await logout(); }catch(e){setFailure(message(e));}finally{setSigningOut(false);} }}>{signingOut ? 'Saindo…' : 'Sair da conta'}</Button>
    </ProfileCard>
    </View>
    {accountSettings && <AccountPasswordDialog onClose={() => setAccountSettings(false)} />}
  </Page>;
}
