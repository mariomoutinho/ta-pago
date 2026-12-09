import {useState,type ReactNode} from 'react';
import {Image,Platform,Pressable,Text,View} from 'react-native';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import Ellipsis from 'lucide-react-native/icons/ellipsis';
import ArrowDown from 'lucide-react-native/icons/arrow-down';
import ArrowUp from 'lucide-react-native/icons/arrow-up';
import ArrowDownUp from 'lucide-react-native/icons/arrow-down-up';
import CalendarDays from 'lucide-react-native/icons/calendar-days';
import {useTheme} from '@/hooks/use-theme';
import {Fonts} from '@/constants/theme';
import {nativeMediaUrl} from '@/features/native/capacitor';
import {formatDate} from '@/features/personal/api';
import {studioWebProps} from '../studio/controls';
import {Label} from './ui';
import {StudentStatusBadge} from './student-status-badge';
import type {RosterStudent,RosterSort} from '../../../shared/student-roster';
import {formatWeeklyAverage} from '../../../shared/student-calendar';
export const rosterColumns: {key:RosterSort;title:string;flex:number}[]=[{key:'name',title:'Aluno',flex:2.5},{key:'status',title:'Status',flex:1},{key:'monthTotal',title:'Treinos (mês)',flex:1},{key:'trainedDays',title:'Dias treinados',flex:1},{key:'weeklyAverage',title:'Média (28 dias)',flex:1.2},{key:'lastDate',title:'Último treino',flex:1.25}];
function ColumnHeading({column,sort,descending,onSort}:{column:typeof rosterColumns[number];sort:RosterSort;descending:boolean;onSort:(key:RosterSort)=>void}){
 const t=useTheme(),[focused,setFocused]=useState(false),Icon=sort!==column.key?ArrowDownUp:descending?ArrowDown:ArrowUp;
 return <View role="columnheader" {...(Platform.OS==='web'?{'aria-sort':sort===column.key?descending?'descending' as const:'ascending' as const:'none' as const}:{})} style={{flex:column.flex,minWidth:0}}>
  <Pressable {...studioWebProps} accessibilityRole="button" accessibilityLabel={'Ordenar por '+column.title} onPress={()=>onSort(column.key)} onFocus={()=>setFocused(true)} onBlur={()=>setFocused(false)} style={{minHeight:44,flexDirection:'row',alignItems:'center',gap:5,borderWidth:1,borderRadius:6,borderColor:focused?t.focusRing:'transparent'}}><Label size={11} bold>{column.title}</Label><Icon size={12} color={sort===column.key?t.accent:t.textSecondary}/></Pressable>
 </View>;
}
function StudentIdentity({student,open}:{student:RosterStudent;open:()=>void}){
 const t=useTheme(),[failed,setFailed]=useState(false),[focused,setFocused]=useState(false),parts=student.name.trim().split(/\s+/),initials=[parts[0],parts.length>1?parts.at(-1):''].map(part=>part?.[0]??'').join('').toUpperCase();
 return <Pressable {...studioWebProps} accessibilityRole="button" accessibilityLabel={'Abrir acompanhamento de '+student.name} onPress={open} onFocus={()=>setFocused(true)} onBlur={()=>setFocused(false)} style={{flex:1,minWidth:0,minHeight:48,flexDirection:'row',alignItems:'center',gap:12,borderRadius:8,borderWidth:1,borderColor:focused?t.focusRing:'transparent'}}>
  <View style={{width:38,height:38,borderRadius:20,backgroundColor:t.backgroundSelected,alignItems:'center',justifyContent:'center',overflow:'hidden'}}>{student.avatarUrl&&!failed?<Image accessibilityLabel={'Foto de '+student.name} source={{uri:nativeMediaUrl(student.avatarUrl)}} onError={()=>setFailed(true)} style={{width:38,height:38}}/>:<Label size={13} bold>{initials}</Label>}</View>
  <View style={{flex:1,minWidth:0,gap:2}}><Text numberOfLines={2} style={{fontFamily:Fonts.sans,fontSize:13,fontWeight:'700',color:t.text}}>{student.name}</Text>{!!student.email&&<Text numberOfLines={1} style={{fontFamily:Fonts.sans,fontSize:10,color:t.textSecondary}}>{student.email}</Text>}<Label size={10} muted>{student.accountId&&student.linkStatus==='active'?'Conta vinculada':'Sem conta vinculada'}</Label></View>
 </Pressable>;
}
const weekly=(value:number)=>formatWeeklyAverage(value)+' / semana';
function IconButton({label,onPress,children}:{label:string;onPress:()=>void;children:ReactNode}){
 const t=useTheme(),[focused,setFocused]=useState(false),[hovered,setHovered]=useState(false);
 return <Pressable {...studioWebProps} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} onFocus={()=>setFocused(true)} onBlur={()=>setFocused(false)} onHoverIn={()=>setHovered(true)} onHoverOut={()=>setHovered(false)} style={({pressed})=>({width:44,height:44,alignItems:'center',justifyContent:'center',borderRadius:8,borderWidth:1,borderColor:focused?t.focusRing:'transparent',backgroundColor:hovered||pressed?t.backgroundSelected:'transparent'})}>{children}</Pressable>;
}
export function StudentsTable({students,wide,sort,descending,onSort,open,options}:{students:RosterStudent[];wide:boolean;sort:RosterSort;descending:boolean;onSort:(key:RosterSort)=>void;open:(student:RosterStudent)=>void;options:(student:RosterStudent)=>void}){
 const t=useTheme(),[hovered,setHovered]=useState<string|null>(null);
 return <View {...(Platform.OS==='web'&&wide?{role:'table' as const,'aria-label':'Acompanhamento coletivo dos alunos'}:{})}>
  {wide&&<View role="row" style={{flexDirection:'row',borderBottomWidth:1,borderColor:t.border,minHeight:44}}>{rosterColumns.map(column=><ColumnHeading key={column.key} column={column} sort={sort} descending={descending} onSort={onSort}/>)}<View role="columnheader" accessibilityLabel="Ações" style={{width:88}}/></View>}
  {students.map(student=><View key={student.id} testID={'roster-student-'+student.id} {...(wide?{role:'row' as const}:{})} onPointerEnter={()=>setHovered(student.id)} onPointerLeave={()=>setHovered(null)} style={{flexDirection:wide?'row':'column',paddingVertical:wide?9:14,gap:wide?0:10,borderBottomWidth:1,borderColor:t.borderSubtle,backgroundColor:hovered===student.id?t.backgroundElement:'transparent'}}>
   <View {...(wide?{role:'cell' as const}:{})} style={{flex:wide?2.5:undefined,minWidth:0,flexDirection:'row',gap:8,alignItems:'center',paddingRight:8}}><StudentIdentity student={student} open={()=>open(student)}/>{!wide&&<StudentStatusBadge status={student.status}/>}</View>
   {wide?<><View role="cell" style={{flex:1,justifyContent:'center'}}><StudentStatusBadge status={student.status}/></View><View role="cell" style={{flex:1,justifyContent:'center'}}><Label size={13}>{student.engagement.monthTotal}</Label></View><View role="cell" style={{flex:1,justifyContent:'center'}}><Label size={13}>{student.engagement.trainedDays}</Label></View><View role="cell" style={{flex:1.2,justifyContent:'center'}}><Label size={12} bold>{weekly(student.engagement.weeklyAverage)}</Label></View></>:<View style={{flexDirection:'row',flexWrap:'wrap',gap:14}}><Label size={12}>{student.engagement.monthTotal} treinos no mês</Label><Label size={12}>{student.engagement.trainedDays} dias treinados</Label><Label size={12} bold>{weekly(student.engagement.weeklyAverage)}</Label></View>}
   <View {...(wide?{role:'cell' as const}:{})} style={{flex:wide?1.25:undefined,minWidth:0,flexDirection:'row',alignItems:'center',gap:7}}><CalendarDays size={15} color={t.textSecondary}/><Label size={12}>{student.engagement.lastDate?formatDate(student.engagement.lastDate):'Sem registros'}</Label>{!wide&&<View style={{flex:1}}/>}{!wide&&<IconButton label={'Ações de '+student.name} onPress={()=>options(student)}><Ellipsis size={18} color={t.textSecondary}/></IconButton>}</View>
   {wide&&<View role="cell" style={{width:88,flexDirection:'row',alignItems:'center'}}><IconButton label={'Abrir perfil de '+student.name} onPress={()=>open(student)}><ChevronRight size={17} color={t.accent}/></IconButton><IconButton label={'Ações de '+student.name} onPress={()=>options(student)}><Ellipsis size={18} color={t.textSecondary}/></IconButton></View>}
  </View>)}
 </View>;
}
