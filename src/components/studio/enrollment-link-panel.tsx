import { useState, type ReactNode } from 'react';
import { Pressable, Text, View, useWindowDimensions, type TextInputProps } from 'react-native';
import LinkIcon from 'lucide-react-native/icons/link';
import Copy from 'lucide-react-native/icons/copy';
import Users from 'lucide-react-native/icons/users';
import Clock from 'lucide-react-native/icons/clock';
import User from 'lucide-react-native/icons/user';
import Mail from 'lucide-react-native/icons/mail';
import Info from 'lucide-react-native/icons/info';
import Eye from 'lucide-react-native/icons/eye';
import Share from 'lucide-react-native/icons/share';
import MessageCircle from 'lucide-react-native/icons/message-circle';
import Ban from 'lucide-react-native/icons/ban';
import { Field, Label, Notice } from '@/components/personal/ui';
import { Fonts } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { PremiumSurface, SurfaceGradient } from './atmosphere';
import type { LinkInfo } from '../../../shared/enrollment';

export function LuminousButton({ children, icon, onPress, disabled, variant = 'secondary' }: { children: string; icon?: ReactNode; onPress: () => void; disabled?: boolean; variant?: 'primary'|'secondary'|'danger' }) {
  const t = useTheme(), [focused, setFocused] = useState(false), primary = variant === 'primary';
  return <Pressable accessibilityRole="button" accessibilityLabel={children} disabled={disabled} onPress={onPress} onFocus={()=>setFocused(true)} onBlur={()=>setFocused(false)} style={({pressed})=>({minHeight:44,borderWidth:1,borderRadius:9,borderColor:focused?t.focusRing:primary?t.primaryAction:variant==='danger'?t.danger:t.controlBorder,backgroundColor:primary?t.primaryAction:variant==='danger'?t.dangerSoft:t.background,overflow:'hidden',opacity:disabled?.45:pressed?.75:1})}>
    <SurfaceGradient colors={primary?[t.primaryAction,t.primaryHover]:[t.brand+'08',t.background+'00']}/>
    {primary&&<View pointerEvents="none" style={{position:'absolute',top:0,left:0,right:0,height:1,backgroundColor:t.onPrimary+'55'}}/>}
    <View style={{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:9,paddingHorizontal:18,paddingVertical:10}}>{icon}<Text style={{fontFamily:Fonts.sans,fontSize:13,fontWeight:'600',color:primary?t.onPrimary:variant==='danger'?t.danger:t.text}}>{children}</Text></View>
  </Pressable>;
}

function IconField({ icon, ...props }: TextInputProps & { label:string; icon:ReactNode; trailingAction?:ReactNode }) {
  return <View style={{flex:1,minWidth:0}}><Field {...props} style={[{paddingLeft:42},props.style]}/><View pointerEvents="none" style={{position:'absolute',left:13,top:37}}>{icon}</View></View>;
}

export function EnrollmentLinkPanel({ link, loading, received, pending, busy, name, contact, setName, setContact, copy, whatsapp, share, preview, deactivate, generate }: {
  link: LinkInfo|null|undefined; loading:boolean; received:number|undefined; pending:number|undefined; busy:boolean; name:string; contact:string;
  setName:(value:string)=>void; setContact:(value:string)=>void; copy:()=>void; whatsapp:()=>void; share:()=>void; preview:()=>void; deactivate:()=>void; generate:()=>void;
}) {
  const t=useTheme(), {width}=useWindowDimensions(), mobile=width<850, disabled=busy||!link?.active;
  const icon=(Icon:typeof Copy, color=t.textSecondary)=><Icon size={18} color={color}/>;
  return <PremiumSurface style={{padding:mobile?18:24}}>
    <View testID="enrollment-link-panel" style={{gap:18,minWidth:0}}>
      <View style={{flexDirection:'row',alignItems:'center',gap:20}}><LinkIcon size={36} color={t.accent}/><View style={{flex:1}}><Text accessibilityRole="header" style={{fontFamily:Fonts.sans,fontSize:mobile?22:26,fontWeight:'700',color:t.text}}>Seu próximo aluno começa aqui</Text><Label>Compartilhe o formulário para receber os dados diretamente no seu painel. Cada cadastro aguarda sua aprovação.</Label></View></View>
      <View style={{flexDirection:'row',flexWrap:'wrap',gap:12}}>
        <View style={{flexDirection:'row',alignItems:'center',gap:9,paddingHorizontal:14,paddingVertical:7,borderRadius:8,borderWidth:1,borderColor:t.accent,backgroundColor:t.accentSoft}}><Users size={18} color={t.accent}/><Label size={12}>{received===undefined?'— cadastros recebidos':received===1?'1 cadastro recebido':`${received} cadastros recebidos`}</Label></View>
        <View style={{flexDirection:'row',alignItems:'center',gap:9,paddingHorizontal:14,paddingVertical:7,borderRadius:8,borderWidth:1,borderColor:t.controlBorder,backgroundColor:t.background}}><Clock size={18} color={t.textSecondary}/><Label size={12}>{pending===undefined?'— pendentes':pending===1?'1 pendente':`${pending} pendentes`}</Label></View>
      </View>
      {loading?<Notice>Carregando link…</Notice>:link?<>
        <View style={{gap:8}}><View style={{position:'absolute',top:0,right:0}}><Label size={12} muted>{link.active?'Link ativo':'Link desativado'}</Label></View>
          <IconField label="URL de cadastro" accessibilityLabel="URL de cadastro" icon={icon(LinkIcon)} value={link.url} editable={false} selectTextOnFocus style={{minHeight:44}} trailingAction={<Pressable accessibilityRole="button" accessibilityLabel="Copiar URL de cadastro" disabled={disabled} onPress={copy} style={{width:44,height:44,alignItems:'center',justifyContent:'center',opacity:disabled?.4:1}}>{icon(Copy)}</Pressable>}/>
          <View style={{flexDirection:'row',flexWrap:'wrap',gap:12,marginTop:-14}}><User size={14} color={t.textSecondary}/><Label size={12}>Responsável: {link.publicName}</Label><Label size={12}>Contato: {link.contact}</Label></View>
        </View>
        {link.local&&<View style={{flexDirection:'row',gap:10,padding:12,borderRadius:8,borderWidth:1,borderColor:t.border,backgroundColor:t.accentSoft}}><Info size={18} color={t.accent}/><View style={{flex:1}}><Label size={12}>Modo local: este endereço funciona no computador que executa o Tá Pago. Para acesso por outro dispositivo, configure o endereço da rede local.</Label></View></View>}
        <View style={{flexDirection:'row',flexWrap:'wrap',gap:12,alignItems:'center'}}>
          <LuminousButton variant="primary" disabled={disabled} icon={icon(Copy,t.onPrimary)} onPress={copy}>Copiar link</LuminousButton>
          <LuminousButton disabled={disabled} icon={icon(MessageCircle)} onPress={whatsapp}>Enviar pelo WhatsApp</LuminousButton>
          <LuminousButton disabled={disabled} icon={icon(Share)} onPress={share}>Compartilhar</LuminousButton>
          <LuminousButton disabled={disabled} icon={icon(Eye)} onPress={preview}>Visualizar formulário</LuminousButton>
          {link.active&&<View style={mobile?undefined:{marginLeft:'auto'}}><LuminousButton disabled={busy} variant="danger" icon={icon(Ban,t.danger)} onPress={deactivate}>Desativar link</LuminousButton></View>}
        </View>
      </>:<Notice>Defina seu nome público e um contato para dúvidas sobre a ficha. Ambos aparecerão no formulário.</Notice>}
      <View style={{borderTopWidth:1,borderColor:t.border,paddingTop:18,flexDirection:mobile?'column':'row',gap:mobile?0:28}}>
        <IconField label="Nome público do personal" icon={icon(User)} value={name} onChangeText={setName}/>
        <IconField label="Contato público para privacidade (e-mail ou telefone)" icon={icon(Mail)} value={contact} onChangeText={setContact}/>
      </View>
      <LuminousButton variant="primary" icon={icon(LinkIcon,t.onPrimary)} disabled={busy||loading||!name.trim()||!contact.trim()} onPress={generate}>{link?'Gerar novo link':'Gerar meu link'}</LuminousButton>
    </View>
  </PremiumSurface>;
}
