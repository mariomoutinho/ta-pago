import {useId,useState} from 'react';
import {View,Text,Pressable} from 'react-native';
import Svg,{Defs,LinearGradient,Stop,Path} from 'react-native-svg';
import UsersRound from 'lucide-react-native/icons/users-round';
import Check from 'lucide-react-native/icons/check';
import Pause from 'lucide-react-native/icons/pause';
import Power from 'lucide-react-native/icons/power';
import {useTheme} from '@/hooks/use-theme';
import {Fonts} from '@/constants/theme';
import {studioWebProps} from '../studio/controls';
import {Label} from './ui';
import type {RosterStudent} from '../../../shared/student-roster';
export function StudentsHeader({students,status,onStatus,unavailable,wide}:{students:RosterStudent[];status:string;onStatus:(value:string)=>void;unavailable:boolean;wide:boolean}){
 const t=useTheme(),id=useId().replace(/[^a-zA-Z0-9]/g,''),[focused,setFocused]=useState<string|null>(null);
 return <View style={{gap:20}}>
  <View style={{minHeight:78,justifyContent:'center',gap:4}}>
   <View pointerEvents="none" accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{position:'absolute',inset:0}}><Svg width="100%" height="100%" viewBox="0 0 1100 120" preserveAspectRatio="none"><Defs><LinearGradient id={id} x1="0%" y1="0%" x2="100%" y2="0%"><Stop offset="0" stopColor={t.brand} stopOpacity={0}/><Stop offset=".7" stopColor={t.brand} stopOpacity={.06}/><Stop offset="1" stopColor={t.brand} stopOpacity={0}/></LinearGradient></Defs><Path d="M 390 125 Q 700 -35 900 40 T 1150 65" fill="none" stroke={'url(#'+id+')'} strokeWidth="34"/><Path d="M 390 125 Q 700 -35 900 40 T 1150 65" fill="none" stroke={t.brand} strokeWidth="2" strokeOpacity={.35}/></Svg></View>
   <View style={{flexDirection:'row',alignItems:'center',gap:13}}><UsersRound size={30} color={t.accent}/><Text accessibilityRole="header" style={{fontFamily:Fonts.sans,fontWeight:'700',fontSize:30,color:t.text}}>Alunos</Text></View>
   <View style={{paddingLeft:43}}><Label size={12} muted>Gerencie seus alunos, acompanhe o engajamento e acesse o acompanhamento individual.</Label></View>
  </View>
  <View accessibilityLabel="Situação dos alunos" style={{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between',gap:14}}>
   {([{value:'',title:'Total de alunos',Icon:UsersRound,color:t.accent,soft:t.accentSoft},{value:'ativo',title:'Ativos',Icon:Check,color:t.success,soft:t.successSoft},{value:'pausado',title:'Pausados',Icon:Pause,color:t.warning,soft:t.warningSoft},{value:'inativo',title:'Inativos',Icon:Power,color:t.danger,soft:t.dangerSoft}]).map(({value,title,Icon,color,soft})=>{
    const selected=status===value;
    return <Pressable key={value} {...studioWebProps} accessibilityRole="button" accessibilityLabel={'Filtrar alunos: '+title} aria-pressed={selected} accessibilityState={{selected}} onFocus={()=>setFocused(value)} onBlur={()=>setFocused(null)} onPress={()=>onStatus(value)} style={({pressed})=>({width:wide?'23.5%':'47.5%',minHeight:92,flexDirection:'row',alignItems:'center',gap:14,padding:16,borderWidth:selected||focused===value?2:1,borderRadius:14,borderColor:focused===value?t.focusRing:selected?color:t.border,backgroundColor:pressed?t.backgroundSelected:t.background,boxShadow:`inset 0 -20px 30px ${color}12`})}>
     <View style={{width:46,height:46,borderRadius:24,alignItems:'center',justifyContent:'center',backgroundColor:soft}}><Icon color={color} size={26}/></View>
     <View style={{flex:1,minWidth:0}}><Text testID={'roster-count-'+(value||'all')} style={{fontFamily:Fonts.sans,fontSize:25,fontWeight:'700',color:t.text}}>{unavailable?'—':students.filter(student=>!value||student.status===value).length}</Text><Label size={12}>{title}</Label></View>
    </Pressable>;
   })}
  </View>
 </View>;
}
