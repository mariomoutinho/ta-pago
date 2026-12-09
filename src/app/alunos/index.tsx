import {useState,useEffect} from 'react';
import {View,Text,TextInput,useWindowDimensions} from 'react-native';
import {router,type Href} from 'expo-router';
import Search from 'lucide-react-native/icons/search';
import Filter from 'lucide-react-native/icons/list-filter';
import Plus from 'lucide-react-native/icons/plus';
import Link2 from 'lucide-react-native/icons/link-2';
import X from 'lucide-react-native/icons/x';
import {useTheme} from '@/hooks/use-theme';
import {Fonts} from '@/constants/theme';
import {useResource} from '@/features/personal/use-resource';
import type {Student,Program} from '@/features/personal/types';
import {Page} from '@/components/personal/shell';
import {Button,Dialog,Empty,Label,Notice} from '@/components/personal/ui';
import {StudentForm} from '@/components/personal/forms';
import {StudioAction as ActionButton,IconButton} from '@/components/studio/controls';
import {SocialSelect} from '@/components/social/ui';
import {StudentsHeader} from '@/components/personal/students-header';
import {StudentsTable,rosterColumns} from '@/components/personal/students-table';
import {filterAndSortStudents,type RosterSort,type RosterStudent,type StudentRoster} from '../../../shared/student-roster';

function EditRosterStudent({id,programs,saved}:{id:string;programs:Program[];saved:()=>void}){
 const resource=useResource<Student>('/students/'+id);
 return resource.data?<StudentForm student={resource.data} programs={programs} onSaved={saved}/>:<><Notice error>{resource.error}</Notice>{resource.error?<Button onPress={()=>void resource.reload()}>Tentar carregar cadastro</Button>:<Label>Carregando cadastro…</Label>}</>;
}
export default function Students(){
 const t=useTheme(),{width}=useWindowDimensions(),[contentWidth,setContentWidth]=useState(0);
 const roster=useResource<StudentRoster>('/students?overview=1'),requests=useResource<import('../../../shared/enrollment').EnrollmentSummary[]>('/enrollment/requests');
 const [search,setSearch]=useState(''),[status,setStatus]=useState(''),[sort,setSort]=useState<RosterSort>('name'),[descending,setDescending]=useState(false),[page,setPage]=useState(0);
 const [create,setCreate]=useState(false),[actions,setActions]=useState<RosterStudent|null>(null),[editing,setEditing]=useState<string|null>(null);
 const programs=useResource<Program[]>(create||editing?'/programs':null),data=roster.data?.students??[];
 const reloadRequests=requests.reload,[referenceNow,setReferenceNow]=useState(()=>Date.now());
 useEffect(()=>{const timer=setInterval(()=>{setReferenceNow(Date.now());void reloadRequests();},15000);return()=>clearInterval(timer);},[reloadRequests]);
 const students=filterAndSortStudents(data,search,status,sort,descending),pages=Math.max(1,Math.ceil(students.length/25)),currentPage=Math.min(page,pages-1),visible=students.slice(currentPage*25,currentPage*25+25),wide=contentWidth>=940;
 const changeStatus=(value:string)=>{setStatus(value);setPage(0);};
 const changeSort=(value:RosterSort)=>{setDescending(sort===value?!descending:false);setSort(value);setPage(0);};
 const open=(student:RosterStudent)=>router.push(`/alunos/${student.id}` as Href);
 const pending=requests.data?.filter(request=>request.status==='pending').length;
 return <Page contentStyle={{maxWidth:'100%',padding:width<600?16:24,paddingTop:width<600?16:24}}>
  <View testID="students-dashboard" onLayout={event=>setContentWidth(event.nativeEvent.layout.width)} style={{width:'100%',gap:24}}>
   <StudentsHeader students={data} status={status} onStatus={changeStatus} unavailable={!roster.data} wide={contentWidth>=780}/>
   <View testID="students-toolbar" style={{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:12}}>
    <View style={{flexGrow:1,flexBasis:width<600?'100%':260,minWidth:0,minHeight:48,flexDirection:'row',alignItems:'center',gap:10,paddingHorizontal:12,borderWidth:1,borderColor:t.controlBorder,borderRadius:10,backgroundColor:t.background}}><Search size={19} color={t.textSecondary}/><TextInput accessibilityLabel="Buscar aluno" placeholder="Buscar por nome, e-mail ou telefone" placeholderTextColor={t.textSecondary} value={search} onChangeText={value=>{setSearch(value);setPage(0);}} style={{flex:1,minWidth:0,minHeight:46,fontFamily:Fonts.sans,fontSize:12,color:t.text}}/>{!!search&&<IconButton label="Limpar busca" onPress={()=>{setSearch('');setPage(0);}}><X size={16} color={t.textSecondary}/></IconButton>}</View>
    <View style={{width:width<600?'100%':180}}><SocialSelect label="Status dos alunos" value={status} options={[{value:'',label:'Todos os status'},{value:'ativo',label:'Ativos'},{value:'pausado',label:'Pausados'},{value:'inativo',label:'Inativos'}]} onChange={changeStatus} icon={<Filter size={18} color={t.textSecondary}/>}/></View>
    <ActionButton primary label="Adicionar aluno" onPress={()=>setCreate(true)}><Plus size={17} color={t.onPrimary}/><ActionText primary>Adicionar aluno</ActionText></ActionButton>
    <ActionButton label="Link de Cadastro" onPress={()=>router.push('/alunos/link' as Href)}><Link2 size={17} color={t.textSecondary}/><ActionText>Link de Cadastro</ActionText></ActionButton>
   </View>
   <Notice error>{roster.error}</Notice>{roster.error&&<Button variant="secondary" onPress={()=>void roster.reload()}>Tentar carregar alunos</Button>}
   <View style={{padding:width<600?12:16,borderRadius:15,borderWidth:1,borderColor:t.border,backgroundColor:t.background,gap:8}}>
    <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:12,flexWrap:'wrap'}}><Label size={12}>{roster.data?`${students.length} ${students.length===1?'aluno encontrado':'alunos encontrados'}`:roster.error?'Alunos indisponíveis':'Carregando alunos…'}</Label>{roster.data&&<Label size={10} muted>Referência: {roster.data.month.slice(5)}/{roster.data.month.slice(0,4)} · média nos últimos 28 dias</Label>}</View>
    {!wide&&<SocialSelect label="Ordenar alunos" value={sort} options={rosterColumns.map(column=>({value:column.key,label:column.title}))} onChange={value=>changeSort(value as RosterSort)}/>}
    {!wide&&<Button variant="secondary" onPress={()=>{setDescending(value=>!value);setPage(0);}}>{descending?'Ordem decrescente':'Ordem crescente'}</Button>}
    {!roster.data&&!roster.error?<View accessibilityLabel="Carregando acompanhamento" style={{gap:10}}>{[0,1,2,3,4].map(row=><View key={row} style={{height:68,borderRadius:8,backgroundColor:t.backgroundSelected,opacity:.4}}/>)}</View>:roster.data&&(students.length?<StudentsTable students={visible} wide={wide} sort={sort} descending={descending} onSort={changeSort} open={open} options={setActions}/>:<Empty title={data.length?'Nenhum aluno encontrado':'Sua lista de alunos está vazia'} description={data.length?'Tente outro nome, e-mail, telefone ou status.':'Adicione seu primeiro aluno ou compartilhe o Link de Cadastro.'}/>)}
    {pages>1&&<View style={{flexDirection:'row',flexWrap:'wrap',alignItems:'center',justifyContent:'space-between',gap:10,paddingTop:12}}><Button variant="secondary" disabled={currentPage===0} onPress={()=>setPage(currentPage-1)}>Anterior</Button><Label size={12}>Página {currentPage+1} de {pages}</Label><Button variant="secondary" disabled={currentPage>=pages-1} onPress={()=>setPage(currentPage+1)}>Próxima</Button></View>}
   </View>
   <View style={{padding:16,borderRadius:12,borderWidth:1,borderColor:t.border,gap:8,backgroundColor:t.background}}><Label bold>Cadastros recebidos</Label><Notice error>{requests.error}</Notice><Label size={12} muted>Pendentes: {requests.error||pending===undefined?'—':pending} · Últimos 7 dias: {requests.error||!requests.data?'—':requests.data.filter(request=>referenceNow-Date.parse(request.createdAt)<7*86400000).length}</Label><View style={{alignSelf:'flex-start'}}><Button variant="secondary" onPress={()=>router.push('/alunos/link' as Href)}>Ver cadastros recebidos</Button></View></View>
   {(create||editing)&&<Dialog title={editing?'Editar cadastro do aluno':'Cadastrar aluno'} onClose={()=>{setCreate(false);setEditing(null);}}><Notice error>{programs.error}</Notice>{programs.error?<Button onPress={()=>void programs.reload()}>Tentar carregar formulário</Button>:!programs.data?<Label>Carregando formulário…</Label>:editing?<EditRosterStudent id={editing} programs={programs.data} saved={()=>{setEditing(null);void roster.reload();}}/>:<StudentForm programs={programs.data} onSaved={()=>{setCreate(false);void roster.reload();}}/>}</Dialog>}
   {actions&&<Dialog title={'Ações · '+actions.name} onClose={()=>setActions(null)} closeOnBackdrop><View style={{gap:8}}><Button variant="secondary" onPress={()=>{open(actions);setActions(null);}}>Abrir acompanhamento</Button><Button variant="secondary" onPress={()=>{router.push(`/alunos/${actions.id}/treinos` as Href);setActions(null);}}>Acessar treinos</Button><Button variant="secondary" onPress={()=>{setEditing(actions.id);setActions(null);}}>Editar dados e situação</Button><Button variant="secondary" onPress={()=>{router.push({pathname:'/alunos/[id]',params:{id:actions.id,secao:'Avaliações'}});setActions(null);}}>Consultar avaliações</Button><Button variant="secondary" onPress={()=>{router.push({pathname:'/alunos/[id]',params:{id:actions.id,secao:'Visão geral'}});setActions(null);}}>Gerenciar vínculo</Button></View></Dialog>}
  </View>
 </Page>;
}
function ActionText({children,primary=false}:{children:string;primary?:boolean}){const t=useTheme();return <Text style={{fontFamily:Fonts.sans,fontSize:12,fontWeight:'600',color:primary?t.onPrimary:t.text}}>{children}</Text>;}
