import { View, Text } from 'react-native';
import { useTheme } from '@/hooks/use-theme';
import { Fonts } from '@/constants/theme';
import { studentStatusLabels, type StudentStatus } from '../../../shared/student-roster';
export function StudentStatusBadge({status}:{status:StudentStatus}){
 const t=useTheme(),color=status==='ativo'?t.success:status==='pausado'?t.warning:t.danger,backgroundColor=status==='ativo'?t.successSoft:status==='pausado'?t.warningSoft:t.dangerSoft;
 return <View style={{alignSelf:'flex-start',flexDirection:'row',alignItems:'center',gap:5,paddingHorizontal:9,paddingVertical:4,borderRadius:16,backgroundColor}}><View style={{width:6,height:6,borderRadius:3,backgroundColor:color}}/><Text style={{fontFamily:Fonts.sans,fontSize:11,fontWeight:'600',color}}>{studentStatusLabels[status]}</Text></View>;
}
