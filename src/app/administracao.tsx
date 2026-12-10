import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Page } from '@/components/personal/shell';
import { Button, Confirm, Empty, Label, Notice } from '@/components/personal/ui';
import { useResource } from '@/features/personal/use-resource';
import type { AdminProfile, AdminProfiles } from '../../shared/admin';
import { AdminAccountDialog } from '@/components/personal/admin-account-dialog';
import { AdminAtmosphere } from '@/components/personal/admin-atmosphere';
import { AdminHeader, AdminMetrics, AdminToolbar, AdminUsersTable, AdminUserMenu, type AdminFilter } from '@/components/personal/admin-dashboard';
import { api } from '@/features/personal/api';

export default function AdministrationPage() {
  const [search, setSearch] = useState(''), [filter, setFilter] = useState<AdminFilter>('all'), [page, setPage] = useState(1), [query, setQuery] = useState(''), [width, setWidth] = useState(0);
  const [editing, setEditing] = useState<AdminProfile | 'new' | null>(null), [remove, setRemove] = useState<AdminProfile | null>(null), [menu, setMenu] = useState<AdminProfile | null>(null), [success, setSuccess] = useState('');
  useEffect(() => { const timer = setTimeout(() => { setQuery(search); setPage(1); }, 300); return () => clearTimeout(timer); }, [search]);
  useEffect(() => { if (!success) return; const timer = setTimeout(() => setSuccess(''), 5000); return () => clearTimeout(timer); }, [success]);
  const role = filter === 'withoutLogin' ? 'student' : filter, access = filter === 'withoutLogin' ? 'withoutLogin' : 'all';
  const resource = useResource<AdminProfiles>(`/admin/profiles?q=${encodeURIComponent(query)}&role=${role}&access=${access}&page=${page}`, { keepPreviousData: true });
  const data = resource.data, pending = resource.loading || search !== query;
  const choose = (value: AdminFilter) => { setFilter(value); setPage(1); };
  const compact = width < 620, wide = width >= 800;
  const emptyTitle = query ? 'Nenhum resultado para esta busca' : filter === 'personal' ? 'Nenhum professor cadastrado' : filter === 'student' ? 'Nenhum aluno cadastrado' : filter === 'withoutLogin' ? 'Nenhum aluno sem login' : 'Nenhum perfil cadastrado';
  return <Page contentStyle={{ maxWidth: '100%', padding: 0, paddingTop: 0 }}>
    <View style={{ flex: 1, position: 'relative' }}><AdminAtmosphere/>
      <View onLayout={event => setWidth(event.nativeEvent.layout.width)} style={{ paddingHorizontal: compact ? 16 : 30, paddingTop: 26, paddingBottom: 40, gap: 24 }}>
        <AdminHeader compact={compact} add={() => setEditing('new')}/>
        <AdminMetrics counts={data?.counts} filter={filter} onFilter={choose} compact={compact}/>
        <AdminToolbar search={search} onSearch={setSearch} filter={filter} onFilter={choose} wide={width >= 860}/>
        {!!success && <View accessibilityLiveRegion="polite"><Notice>{success}</Notice></View>}
        {!!resource.error && <View style={{ gap: 10 }}><Notice error>{resource.error}</Notice><Button variant="secondary" onPress={() => void resource.reload()}>Tentar novamente</Button></View>}
        <View aria-busy={pending} style={{ opacity: pending && data ? .6 : 1 }}>
          <AdminUsersTable items={data?.items ?? []} wide={wide} inlineActions={width >= 1100} reset={setEditing} remove={setRemove} options={setMenu}>
            {pending && !data && <View accessibilityLabel="Carregando perfis" style={{ padding: 24, gap: 20 }}><Label>Carregando perfis…</Label>{[0, 1, 2].map(key => <View key={key} style={{ minHeight: 64, borderRadius: 9, opacity: .3 }}><Label>—</Label></View>)}</View>}
            {!pending && !resource.error && !data?.items.length && <View style={{ padding: 24, gap: 12 }}><Empty title={emptyTitle} description={query ? 'Ajuste o nome, e-mail ou filtro de perfil.' : filter === 'withoutLogin' ? 'Todos os alunos cadastrados possuem conta com login.' : 'Os perfis disponíveis aparecerão aqui.'}/>{(query || filter !== 'all') && <Button variant="secondary" onPress={() => { setSearch(''); choose('all'); }}>Limpar busca e filtros</Button>}</View>}
          </AdminUsersTable>
        </View>
        {!!data && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, alignItems: 'center', justifyContent: 'space-between' }}>
          <Label size={12} muted>Página {data.page} de {Math.max(1, Math.ceil(data.total / data.pageSize))} · {data.total} perfis</Label>
          <View style={{ flexDirection: 'row', gap: 10 }}><Button variant="secondary" disabled={pending || page === 1} onPress={() => setPage(current => current - 1)}>Anterior</Button><Button variant="secondary" disabled={pending || page * data.pageSize >= data.total} onPress={() => setPage(current => current + 1)}>Próxima</Button></View>
        </View>}
      </View>
    </View>
    {menu && <AdminUserMenu profile={menu} close={() => setMenu(null)} reset={setEditing} remove={setRemove}/>}
    {editing && <AdminAccountDialog profile={editing === 'new' ? undefined : editing} close={() => setEditing(null)} done={async () => { setSuccess(editing === 'new' ? 'Professor cadastrado com acesso autorizado.' : 'Senha redefinida. As sessões anteriores foram encerradas.'); await resource.reload(); }}/>}
    {remove && <Confirm title="Excluir aluno definitivamente?" description={`Excluir ${remove.name}? ${remove.hasLogin ? 'A conta de login e todos os cadastros vinculados a ela serão removidos, incluindo' : 'O cadastro será removido, incluindo'} treinos, avaliações, registros e histórico. Esta ação não pode ser desfeita.`} onClose={() => setRemove(null)} onConfirm={async () => { await api(`/admin/profiles/${encodeURIComponent(remove.id)}`, 'DELETE', { confirm: true }); setSuccess('Aluno excluído.'); if (data?.items.length === 1 && page > 1) setPage(current => current - 1); else await resource.reload(); }}/>}
  </Page>;
}
