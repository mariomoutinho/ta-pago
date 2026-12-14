import { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, Text, View, useWindowDimensions } from 'react-native';
import UserRound from 'lucide-react-native/icons/user-round';
import X from 'lucide-react-native/icons/x';
import { useTheme } from '@/hooks/use-theme';
import { Fonts } from '@/constants/theme';
import { LoginVisual } from '@/constants/login';
import { rememberedEmails, rememberLogin, forgetLogin, recalledPassword } from '@/features/personal/remembered-login';
import { PasswordField } from '@/components/personal/password-field';
import { LoginForm } from '@/components/personal/login-form';
import { LoginPageLayout, LoginAuthCard } from '@/components/personal/login-layout';
import { LoginButton, RememberLogin, RememberedAccounts, LoginHelp } from '@/components/personal/login-controls';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useSession } from '@/features/personal/auth';
import { message } from '@/features/personal/api';
import { WelcomeCarousel } from '@/components/personal/welcome-carousel';
import { Field, Label, Notice } from '@/components/personal/ui';
import { studioWebProps } from '@/components/studio/controls';
import { GoogleLogin } from '@/components/personal/google-login';

export default function SignIn({ afterLogin = '/' }: { afterLogin?: Href } = {}) {
  const { authenticate } = useSession(), t = useTheme(), { width } = useWindowDimensions();
  const compact = width < LoginVisual.breakpoint;
  const params = useLocalSearchParams<{ email?: string; googleError?: string }>();
  const [register, setRegister] = useState(false), [name, setName] = useState('');
  const [email, setEmail] = useState(typeof params.email === 'string' ? params.email : ''), [password, setPassword] = useState('');
  const [error, setError] = useState(params.googleError === '1' ? 'Não foi possível entrar com Google. Tente novamente ou use sua senha.' : ''), [busy, setBusy] = useState(false);
  const lock = useRef(false), selection = useRef(0);
  const [remember, setRemember] = useState(false), [accounts, setAccounts] = useState<string[]>([]), [passwordVersion, setPasswordVersion] = useState(0);
  useEffect(() => {
    let active = true;
    void rememberedEmails().then(values => { if (active) setAccounts(values); });
    return () => { active = false; };
  }, []);
  async function selectAccount(account: string) {
    const version = ++selection.current;
    setEmail(account); setPassword(''); setRemember(true); setPasswordVersion(current => current + 1); setError('');
    const saved = await recalledPassword(account).catch(() => null);
    if (version === selection.current && saved) setPassword(saved);
  }
  async function forgetAccount(account: string) {
    ++selection.current;
    try {
      await forgetLogin(account);
      setAccounts(current => current.filter(value => value !== account));
      if (email === account) { setEmail(''); setPassword(''); setRemember(false); }
    } catch { setError('Não foi possível esquecer este acesso. Tente novamente.'); }
  }
  async function submit() {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError('');
    try {
      await authenticate(register ? 'register' : 'login', { name, email, password, role: 'student' }, register ? undefined : async () => {
        if (remember) await rememberLogin(email, password);
        else await forgetLogin(email.trim().toLowerCase());
      });
      router.replace(afterLogin);
    } catch (e) { setError(message(e)); }
    finally { lock.current = false; setBusy(false); }
  }
  return <LoginPageLayout hero={<WelcomeCarousel/>}>
    <LoginAuthCard>
      <Text accessibilityRole="header" style={{ fontFamily: Fonts.sans, color: t.text, fontSize: compact ? 25 : width < 1400 ? 30 : 36, lineHeight: compact ? 33 : 44, fontWeight: '800' }}>{register ? 'Crie sua conta' : 'Seu treino começa aqui.'}</Text>
      <View style={{ marginTop: 4 }}><Label size={compact ? 14 : 17} muted>{register ? 'Uma identidade para acompanhar sua evolução.' : 'Entre no seu espaço Tá Pago Personal.'}</Label></View>
      <View style={{ marginTop: 22 }}><LoginForm submit={() => void submit()}>
        {!register && accounts.length > 0 && <RememberedAccounts accounts={accounts} busy={busy} select={account => void selectAccount(account)} forget={account => void forgetAccount(account)}/>}
        {register && <><Field label="Seu nome" appearance="login" value={name} onChangeText={setName} autoComplete="name" textContentType="name" editable={!busy}/><LoginHelp>Cadastro para alunos. O acesso de personal depende de autorização.</LoginHelp></>}
        <Field label="E-mail" appearance="login" leadingIcon={<UserRound size={21} strokeWidth={1.6} color={t.textSecondary}/>} value={email} onChangeText={value => { ++selection.current; setEmail(value); }} autoCapitalize="none" keyboardType="email-address" autoComplete={register ? 'email' : 'username'} textContentType="username" nativeID="login-email" editable={!busy}
          trailingAction={email ? <Pressable {...studioWebProps} accessibilityRole="button" accessibilityLabel="Limpar e-mail" disabled={busy} onPress={() => { ++selection.current; setEmail(''); }} style={{ width: 44, height: LoginVisual.fieldHeight, alignItems: 'center', justifyContent: 'center' }}><X size={18} color={t.textSecondary}/></Pressable> : undefined}/>
        <PasswordField key={`${register}:${passwordVersion}`} appearance="login" label="Senha" value={password} onChangeText={value => { ++selection.current; setPassword(value); }} autoComplete={register ? 'new-password' : 'current-password'} textContentType={register ? 'newPassword' : 'password'} nativeID="login-password" editable={!busy} onSubmitEditing={() => void submit()}/>
        <LoginHelp>{register ? 'Mínimo de 6 caracteres.' : 'Digite sua senha.'}</LoginHelp>
        {!register && <View style={{ marginBottom: 16 }}><RememberLogin checked={remember} disabled={busy} change={() => setRemember(current => !current)}/><Label size={11} muted>{Platform.OS === 'web' ? 'As senhas são salvas pelo gerenciador do navegador, conforme sua confirmação e configurações.' : 'O acesso será salvo no armazenamento seguro deste dispositivo.'}</Label></View>}
        <Notice error>{error}</Notice>
        <View style={{ gap: 12 }}><LoginButton disabled={busy} onPress={() => void submit()}>{busy ? 'Aguarde…' : register ? 'Criar conta' : 'Entrar'}</LoginButton>
          <LoginButton secondary disabled={busy} onPress={() => { setRegister(!register); ++selection.current; setPassword(''); setPasswordVersion(current => current + 1); setError(''); }}>{register ? 'Já tenho uma conta' : 'Criar minha conta'}</LoginButton>
        </View>
      </LoginForm></View>
      <GoogleLogin disabled={busy} returnTo={typeof afterLogin === 'string' ? afterLogin : '/'}/>
    </LoginAuthCard>
  </LoginPageLayout>;
}
