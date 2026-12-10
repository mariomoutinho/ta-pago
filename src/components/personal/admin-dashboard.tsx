import { useState, type ReactNode } from 'react';
import { Image, Platform, Pressable, Text, TextInput, View, type ViewStyle } from 'react-native';
import type { LucideIcon } from 'lucide-react-native';
import ShieldCheck from 'lucide-react-native/icons/shield-check';
import Users from 'lucide-react-native/icons/users';
import UsersRound from 'lucide-react-native/icons/users-round';
import User from 'lucide-react-native/icons/user';
import GraduationCap from 'lucide-react-native/icons/graduation-cap';
import KeyRound from 'lucide-react-native/icons/key-round';
import Check from 'lucide-react-native/icons/check';
import Plus from 'lucide-react-native/icons/plus';
import Search from 'lucide-react-native/icons/search';
import X from 'lucide-react-native/icons/x';
import EllipsisVertical from 'lucide-react-native/icons/ellipsis-vertical';
import Trash2 from 'lucide-react-native/icons/trash-2';
import { useTheme } from '@/hooks/use-theme';
import { Fonts } from '@/constants/theme';
import { nativeMediaUrl } from '@/features/native/capacitor';
import { IconButton, studioWebProps } from '../studio/controls';
import { Dialog, Label } from './ui';
import { AdminSurfaceReflection } from './admin-atmosphere';
import type { AdminProfile, AdminProfiles } from '../../../shared/admin';

export type AdminFilter = 'all' | 'personal' | 'student' | 'withoutLogin';
function surface(base: string, glow: string): ViewStyle {
  return Platform.OS === 'web' ? { backgroundImage: `radial-gradient(ellipse at 85% 100%, ${glow}12, transparent 65%), linear-gradient(145deg, ${base}, ${base})` } as ViewStyle : {};
}

export function AdminAction({ children, onPress, icon: Icon, primary = false, danger = false, label, selected }: { children: ReactNode; onPress: () => void; icon?: LucideIcon; primary?: boolean; danger?: boolean; label?: string; selected?: boolean }) {
  const t = useTheme(), [focused, setFocused] = useState(false), [hovered, setHovered] = useState(false);
  const color = primary ? t.onPrimary : danger ? t.danger : selected ? t.accent : t.textSecondary;
  return <Pressable {...studioWebProps} accessibilityRole="button" accessibilityLabel={label ?? (typeof children === 'string' ? children : undefined)} aria-pressed={selected} accessibilityState={{ selected }} onPress={onPress} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} onHoverIn={() => setHovered(true)} onHoverOut={() => setHovered(false)} style={({ pressed }) => ({
    minHeight: 44, paddingHorizontal: primary ? 18 : 12, paddingVertical: 8, borderRadius: 9, borderWidth: 1,
    borderColor: focused ? t.focusRing : danger ? t.danger : selected ? t.accent : primary ? t.primaryAction : t.controlBorder,
    backgroundColor: primary ? t.primaryAction : selected ? t.accentSoft : hovered || pressed ? t.backgroundSelected : t.backgroundElement,
    ...(Platform.OS === 'web' && primary ? { backgroundImage: `linear-gradient(180deg, ${t.primaryAction}, ${t.primaryHover})` } : {}),
    boxShadow: primary || selected ? `inset 0 1px 0 ${t.onPrimary}20, inset 0 -2px 9px ${t.brand}20, 0 3px 12px ${t.brand}12` : undefined,
    opacity: pressed ? .75 : 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7,
  })}>{Icon && <Icon size={14} color={color}/>}<Text numberOfLines={1} style={{ fontFamily: Fonts.sans, color, fontSize: 12, fontWeight: primary || selected ? '600' : '400' }}>{children}</Text></Pressable>;
}

export function AdminHeader({ compact, add }: { compact: boolean; add: () => void }) {
  const t = useTheme();
  return <View style={{ flexDirection: compact ? 'column' : 'row', alignItems: compact ? 'stretch' : 'center', gap: 18, minHeight: 76 }}>
    <View style={{ flexDirection: 'row', gap: 16, alignItems: 'center', flex: 1, minWidth: 0 }}>
      <View style={{ width: 58, height: 58, borderRadius: 15, borderWidth: 1, borderColor: `${t.accent}80`, backgroundColor: t.accentSoft, alignItems: 'center', justifyContent: 'center', ...surface(t.accentSoft, t.brand), boxShadow: `inset 0 1px 1px ${t.warning}40, inset 0 0 20px ${t.brand}22, 0 0 22px ${t.brand}16` }}><ShieldCheck size={34} strokeWidth={1.7} color={t.accent}/></View>
      <View style={{ flex: 1, minWidth: 0, gap: 4 }}><Text accessibilityRole="header" style={{ fontFamily: Fonts.sans, fontSize: compact ? 26 : 30, fontWeight: '700', color: t.text }}>Administração</Text><Label size={13} muted>Gerencie os acessos de alunos e professores cadastrados no aplicativo.</Label></View>
    </View>
    <AdminAction primary icon={Plus} onPress={add}>Adicionar professor</AdminAction>
  </View>;
}

export function AdminMetrics({ counts, filter, onFilter, compact }: { counts?: AdminProfiles['counts']; filter: AdminFilter; onFilter: (filter: AdminFilter) => void; compact: boolean }) {
  const t = useTheme();
  return <View accessibilityLabel="Indicadores administrativos" style={{ flexDirection: compact ? 'column' : 'row', gap: compact ? 10 : 18 }}>
    {([{ key: 'personal', title: 'Professores', Icon: Users }, { key: 'student', title: 'Alunos', Icon: UsersRound }, { key: 'withoutLogin', title: 'Alunos sem acesso de login', Icon: KeyRound }] as const).map(({ key, title, Icon }) => {
      const selected = filter === key, warning = key === 'withoutLogin', color = warning ? t.warning : t.textSecondary;
      return <Pressable {...studioWebProps} key={key} accessibilityRole="button" accessibilityLabel={'Filtrar: ' + title} aria-pressed={selected} accessibilityState={{ selected }} onPress={() => onFilter(key)} style={({ pressed }) => ({ flex: compact ? undefined : 1, minWidth: 0, minHeight: compact ? 76 : 98, paddingHorizontal: 20, paddingVertical: 14, flexDirection: 'row', alignItems: 'center', gap: 16, borderRadius: 14, borderWidth: 1, borderColor: selected ? t.accent : warning ? `${t.warning}80` : t.border, backgroundColor: warning ? t.warningSoft : t.background, ...surface(warning ? t.warningSoft : t.background, warning ? t.warning : t.brand), boxShadow: `inset 0 1px 0 ${t.text}08, inset 0 -1px 6px ${warning ? t.warning : t.brand}${warning ? '35' : '12'}, 0 5px 18px ${t.shadow}`, opacity: pressed ? .8 : 1 })}>
        <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: warning ? `${t.warning}12` : t.backgroundElement, alignItems: 'center', justifyContent: 'center' }}><Icon size={25} strokeWidth={1.5} color={color}/></View>
        <View style={{ flex: 1, minWidth: 0 }}><Text testID={'admin-count-' + key} style={{ fontFamily: Fonts.sans, color: t.text, fontWeight: '700', fontSize: 28 }}>{counts ? counts[key] : '—'}</Text><Label size={12} muted>{title}</Label></View>
      </Pressable>;
    })}
  </View>;
}

export function AdminToolbar({ search, onSearch, filter, onFilter, wide }: { search: string; onSearch: (value: string) => void; filter: AdminFilter; onFilter: (value: AdminFilter) => void; wide: boolean }) {
  const t = useTheme(), [focused, setFocused] = useState(false);
  return <View style={{ gap: 10 }}>
    <View style={{ flexDirection: wide ? 'row' : 'column', gap: wide ? 24 : 12, alignItems: wide ? 'center' : 'stretch' }}>
      <View style={{ flex: wide ? 1 : undefined, minWidth: 0, minHeight: 44, flexDirection: 'row', alignItems: 'center', paddingLeft: 14, borderWidth: 1, borderRadius: 10, borderColor: focused ? t.focusRing : t.controlBorder, backgroundColor: t.background, gap: 10 }}>
        <Search size={18} color={t.textSecondary}/><TextInput accessibilityLabel="Buscar nome ou e-mail" placeholder="Buscar nome ou e-mail" placeholderTextColor={t.textSecondary} value={search} onChangeText={onSearch} maxLength={160} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} style={{ flex: 1, minWidth: 0, minHeight: 44, fontFamily: Fonts.sans, fontSize: 13, color: t.text, paddingVertical: 10 }}/>{!!search && <IconButton label="Limpar busca" onPress={() => onSearch('')}><X size={16} color={t.textSecondary}/></IconButton>}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, paddingLeft: wide ? 24 : 0, borderLeftWidth: wide ? 1 : 0, borderColor: t.border }}>
        <Label size={11} muted>Tipo de perfil</Label>
        {(['all', 'personal', 'student'] as const).map((key, i) => <AdminAction key={key} selected={filter === key || (key === 'student' && filter === 'withoutLogin')} onPress={() => onFilter(key)}>{['Todos', 'Professores', 'Alunos'][i]}</AdminAction>)}
      </View>
    </View>
    {filter === 'withoutLogin' && <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}><KeyRound size={15} color={t.warning}/><Label size={12}>Alunos sem acesso de login</Label><AdminAction icon={X} onPress={() => onFilter('all')}>Remover filtro</AdminAction></View>}
  </View>;
}

export function AdminBadge({ profile, access = false }: { profile: AdminProfile; access?: boolean }) {
  const t = useTheme(), color = access ? profile.hasLogin ? t.success : t.warning : t.textSecondary;
  const Icon = access ? profile.hasLogin ? Check : KeyRound : profile.isAdmin ? ShieldCheck : profile.role === 'personal' ? GraduationCap : User;
  const title = access ? profile.hasLogin ? 'Conta com login' : 'Sem login' : profile.isAdmin ? 'Administrador' : profile.role === 'personal' ? 'Professor' : 'Aluno';
  return <View style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 5, paddingVertical: 5, paddingHorizontal: 9, borderRadius: 8, borderWidth: 1, borderColor: access ? `${color}35` : t.border, backgroundColor: access ? profile.hasLogin ? t.successSoft : t.warningSoft : t.backgroundElement }}><Icon size={12} color={color}/><Text style={{ fontFamily: Fonts.sans, fontSize: 10, color }}>{title}</Text></View>;
}

function Identity({ profile }: { profile: AdminProfile }) {
  const t = useTheme(), [failed, setFailed] = useState(false), parts = profile.name.trim().split(/\s+/);
  const initials = [parts[0], parts.length > 1 ? parts.at(-1) : ''].map(part => part?.[0] ?? '').join('').toUpperCase();
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minWidth: 0, flex: 1 }}>
    <View style={{ width: 38, height: 38, borderRadius: 13, overflow: 'hidden', backgroundColor: t.accentSoft, borderWidth: 1, borderColor: t.border, alignItems: 'center', justifyContent: 'center', ...surface(t.accentSoft, t.brand), boxShadow: `inset 0 1px 4px ${t.brand}30` }}>{profile.avatarUrl && !failed ? <Image source={{ uri: nativeMediaUrl(profile.avatarUrl) }} accessibilityLabel={'Foto de ' + profile.name} onError={() => setFailed(true)} style={{ width: 38, height: 38 }}/> : <Label size={13} bold>{initials}</Label>}</View>
    <View style={{ flex: 1, minWidth: 0, gap: 2 }}><Text style={{ fontFamily: Fonts.sans, fontSize: 13, fontWeight: '700', color: t.text }}>{profile.name}</Text><Text style={{ fontFamily: Fonts.sans, fontSize: 11, color: t.textSecondary }}>{profile.email || 'E-mail não informado'}</Text></View>
  </View>;
}

export function AdminUserMenu({ profile, close, reset, remove }: { profile: AdminProfile; close: () => void; reset: (profile: AdminProfile) => void; remove: (profile: AdminProfile) => void }) {
  return <Dialog title={'Ações de ' + profile.name} onClose={close} compact>
    <View style={{ gap: 14 }}><Identity profile={profile}/><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}><AdminBadge profile={profile}/><AdminBadge profile={profile} access/></View><Label size={12} muted>Professor responsável: {profile.teachers.join(', ') || '—'}</Label>
      {profile.hasLogin ? <AdminAction icon={KeyRound} onPress={() => { close(); reset(profile); }}>Redefinir senha</AdminAction> : <Label size={12} muted>Este cadastro não possui credenciais de login. A redefinição de senha não está disponível.</Label>}
      {profile.role === 'student' && <AdminAction danger icon={Trash2} onPress={() => { close(); remove(profile); }}>Excluir aluno</AdminAction>}
      <AdminAction onPress={close}>Fechar</AdminAction>
    </View>
  </Dialog>;
}

const columns = [{ title: 'Usuário', flex: 2.5 }, { title: 'Perfil', flex: 1.3 }, { title: 'Acesso de login', flex: 1.6 }, { title: 'Professor responsável', flex: 1.6 }];
export function AdminUsersTable({ items, wide, inlineActions, reset, remove, options, children }: { items: AdminProfile[]; wide: boolean; inlineActions: boolean; reset: (profile: AdminProfile) => void; remove: (profile: AdminProfile) => void; options: (profile: AdminProfile) => void; children?: ReactNode }) {
  const t = useTheme(), [hover, setHover] = useState<string | null>(null);
  return <View testID="admin-users-table" {...(wide ? { role: 'table' as const, 'aria-label': 'Gerenciamento de usuários' } : {})} style={{ borderWidth: 1, borderColor: t.border, borderRadius: 14, backgroundColor: t.background, overflow: 'hidden', ...surface(t.background, t.brand), boxShadow: `inset 1px 0 0 ${t.brand}35, inset 0 -1px 0 ${t.brand}20, 0 8px 24px ${t.shadow}` }}>
    {wide && <View role="row" style={{ flexDirection: 'row', alignItems: 'center', minHeight: 44, paddingHorizontal: 18, gap: 12, borderBottomWidth: 1, borderColor: t.border, backgroundColor: t.backgroundElement }}>{columns.map(({ title, flex }) => <View key={title} role="columnheader" style={{ flex, minWidth: 0 }}><Text style={{ fontFamily: Fonts.sans, fontSize: 9, letterSpacing: .6, textTransform: 'uppercase', color: t.textSecondary, fontWeight: '600' }}>{title}</Text></View>)}<View role="columnheader" style={{ width: inlineActions ? 344 : 44 }}><Label size={10} muted>Ações</Label></View></View>}
    {items.map(profile => <View key={profile.id} testID={'admin-user-' + profile.id} {...(wide ? { role: 'row' as const } : {})} onPointerEnter={() => setHover(profile.id)} onPointerLeave={() => setHover(null)} style={{ minHeight: wide ? 72 : 120, paddingHorizontal: wide ? 18 : 14, paddingVertical: 12, flexDirection: wide ? 'row' : 'column', alignItems: wide ? 'center' : 'stretch', gap: 12, borderBottomWidth: 1, borderColor: t.borderSubtle, backgroundColor: hover === profile.id ? `${t.backgroundSelected}65` : 'transparent' }}>
      <View {...(wide ? { role: 'cell' as const } : {})} style={{ flex: wide ? 2.5 : undefined, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 8 }}><Identity profile={profile}/>{!wide && <IconButton label={'Ações de ' + profile.name} onPress={() => options(profile)}><EllipsisVertical size={18} color={t.textSecondary}/></IconButton>}</View>
      {wide ? <><View role="cell" style={{ flex: 1.3, minWidth: 0 }}><AdminBadge profile={profile}/></View><View role="cell" style={{ flex: 1.6, minWidth: 0 }}><AdminBadge profile={profile} access/></View></> : <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}><AdminBadge profile={profile}/><AdminBadge profile={profile} access/></View>}
      <View {...(wide ? { role: 'cell' as const } : {})} style={{ flex: wide ? 1.6 : undefined, minWidth: 0 }}><Label size={11} muted>{!wide ? 'Professor responsável: ' : ''}{profile.teachers.join(', ') || '—'}</Label></View>
      {wide && <View role="cell" style={{ width: inlineActions ? 344 : 44, flexDirection: 'row', alignItems: 'center', gap: 8 }}>{inlineActions && <><View style={{ flex: 1 }}>{profile.hasLogin && <AdminAction icon={KeyRound} label={'Redefinir senha de ' + profile.name} onPress={() => reset(profile)}>Redefinir senha</AdminAction>}</View><View style={{ flex: 1 }}>{profile.role === 'student' && <AdminAction danger icon={Trash2} label={'Excluir aluno ' + profile.name} onPress={() => remove(profile)}>Excluir aluno</AdminAction>}</View></>}<IconButton label={'Ações de ' + profile.name} onPress={() => options(profile)}><EllipsisVertical size={16} color={t.textSecondary}/></IconButton></View>}
    </View>)}
    {children}
    <AdminSurfaceReflection/>
  </View>;
}
