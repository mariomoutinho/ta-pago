import { useState, useEffect } from "react";
import { View, Linking, Text, Pressable, useWindowDimensions } from "react-native";
import { router, useLocalSearchParams, type Href } from "expo-router";
import { Page } from "@/components/personal/shell";
import {
  Button,
  Choices,
  Confirm,
  Dialog,
  Field,
  Heading,
  Label,
  Notice,
  Badge,
  s,
} from "@/components/personal/ui";
import {
  EnrollmentSummaryView,
} from "@/components/personal/enrollment-fields";
import LinkIcon from 'lucide-react-native/icons/link';
import { useTheme } from '@/hooks/use-theme';
import { Fonts } from '@/constants/theme';
import { useProfessionalBreadcrumb } from '@/components/studio/professional-breadcrumb';
import { AuroraLines, GlowingIcon, PremiumSurface } from '@/components/studio/atmosphere';
import { EnrollmentLinkPanel } from '@/components/studio/enrollment-link-panel';
import { api, message, formatDate } from "@/features/personal/api";
import { useResource } from "@/features/personal/use-resource";
import { useSession } from "@/features/personal/auth";
import {
  copyEnrollmentLink,
  shareEnrollmentLink,
  whatsappEnrollment,
  prepareWhatsAppWindow,
  studentAccessWhatsAppUrl,
  type StudentAccessMessage,
} from "@/features/personal/enrollment-sharing";
import {
  enrollmentStatus,
  type LinkInfo,
  type EnrollmentSummary,
  type EnrollmentDetail,
} from "../../../shared/enrollment";
export default function EnrollmentLinkPage({ reviewOnly = false }: { reviewOnly?: boolean } = {}) {
  const {cadastro}=useLocalSearchParams<{cadastro?:string}>();
  const { user } = useSession();
  const t=useTheme(), {width}=useWindowDimensions();
  useProfessionalBreadcrumb(reviewOnly?'Cadastros recebidos':'Link de cadastro');
  const link = useResource<LinkInfo | null>(reviewOnly ? null : "/enrollment/link");
  const contacts = useResource<EnrollmentSummary[]>("/enrollment/requests");
  const [tab, setTab] = useState(reviewOnly ? "Contatos" : "Link"),
    [name, setName] = useState(user?.name ?? ""),
    [contact, setContact] = useState(""),
    [search, setSearch] = useState(""),
    [status, setStatus] = useState(reviewOnly ? "pending" : ""),
    [feedback, setFeedback] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [detail, setDetail] = useState<EnrollmentDetail | null>(null),
    [confirmation, setConfirmation] = useState<{
      title: string;
      description: string;
      run: () => Promise<void>;
    } | null>(null);
  useEffect(() => {
    if (link.data) {
      setName(link.data.publicName);
      setContact(link.data.contact);
    }
  }, [link.data]);
  useEffect(() => {
    const timer = setInterval(() => void contacts.reload(), 15000);
    return () => clearInterval(timer);
  }, [contacts.reload]);
  async function action(run: () => Promise<unknown>, success?: string) {
    setBusy(true);
    setError("");
    setFeedback("");
    try {
      await run();
      if (success) setFeedback(success);
    } catch (e) {
      if ((e as Error).name !== "AbortError") setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  async function reload() {
    await Promise.all([contacts.reload(), link.reload()]);
  }
  async function change(
    row: EnrollmentSummary | EnrollmentDetail,
    status: string,
  ) {
    const whatsapp=status==='active'?prepareWhatsAppWindow():null;
    try{
      await api(`/enrollment/requests/${row.id}/status`, "POST", { status });
    }catch(error){whatsapp?.close();throw error;}
    setDetail(null);
    await reload();
    if(whatsapp){
      try{const access=await api<StudentAccessMessage>(`/enrollment/requests/${row.id}/access`,'POST',{});await whatsapp.open(studentAccessWhatsAppUrl(access));}
      catch(error){whatsapp.close();throw new Error('Aluno aprovado. Não foi possível abrir o WhatsApp: '+message(error)+'. Use Enviar acesso pelo WhatsApp para tentar novamente.');}
    }
  }
  async function sendAccess(row:EnrollmentSummary){
    const whatsapp=prepareWhatsAppWindow();
    try{const access=await api<StudentAccessMessage>(`/enrollment/requests/${row.id}/access`,'POST',{});await whatsapp.open(studentAccessWhatsAppUrl(access));}
    catch(error){whatsapp.close();throw error;}
  }
  const rows = (contacts.data ?? []).filter(
    (x) =>
      (!status || x.status === status) &&
      (!reviewOnly||!cadastro||x.id===cadastro) &&
      x.name
        .toLocaleLowerCase("pt-BR")
        .includes(search.toLocaleLowerCase("pt-BR")),
  );
  return (
    <Page contentStyle={reviewOnly?undefined:{maxWidth:'100%',padding:width<600?16:32,paddingTop:28}}>
      {!reviewOnly&&<View pointerEvents="none" style={{position:'absolute',top:0,right:0,left:0,height:350}}><AuroraLines/></View>}
      {reviewOnly?<Heading title="Cadastros recebidos" subtitle="Confira a ficha e aprove ou recuse cada solicitação."/>:<View style={{gap:24,marginBottom:18}}>
        <View style={{flexDirection:'row',alignItems:'center',gap:18}}><GlowingIcon><LinkIcon size={30} color={t.accent}/></GlowingIcon><View style={{flex:1}}><Text accessibilityRole="header" style={{fontFamily:Fonts.sans,fontSize:width<600?28:36,fontWeight:'700',color:t.text}}>Link de Cadastro</Text><Label muted>Receba fichas e aprove cada novo acompanhamento.</Label></View></View>
        <View style={{flexDirection:'row',gap:12,alignItems:'center',flexWrap:'wrap'}}>{['Link','Contatos'].map(value=><Pressable key={value} accessibilityRole="tab" accessibilityLabel={value} accessibilityState={{selected:tab===value}} onPress={()=>setTab(value)} style={({pressed})=>({minWidth:100,minHeight:44,paddingHorizontal:22,alignItems:'center',justifyContent:'center',borderRadius:9,borderWidth:1,borderColor:tab===value?t.accent:t.border,backgroundColor:tab===value?t.accentSoft:t.background,opacity:pressed?.8:1,boxShadow:tab===value?'inset 0 -2px 3px '+t.brand+'55':undefined})}><Text style={{fontFamily:Fonts.sans,fontSize:13,fontWeight:tab===value?'700':'500',color:tab===value?t.accent:t.text}}>{value}</Text></Pressable>)}<Pressable accessibilityRole="link" accessibilityLabel="Voltar aos alunos" onPress={()=>router.push('/alunos')} style={{minHeight:44,justifyContent:'center',paddingHorizontal:8,marginLeft:'auto'}}><Label size={12} muted>← Alunos</Label></Pressable></View>
      </View>}
      {reviewOnly&&!!cadastro&&<Button variant="secondary" onPress={()=>router.replace('/alunos/cadastros')}>Ver todos os cadastros recebidos</Button>}
      <View style={{gap:16}}>
      <Notice error>{error || link.error || contacts.error}</Notice>
      <Notice>{feedback}</Notice>
      {!reviewOnly && tab === "Link" ? (
        <EnrollmentLinkPanel link={link.data} loading={link.loading} received={contacts.data?.length} pending={contacts.data?.filter(x=>x.status==='pending').length} busy={busy} name={name} contact={contact} setName={setName} setContact={setContact}
          copy={()=>void action(()=>copyEnrollmentLink(link.data!.url),'Link copiado.')}
          whatsapp={()=>void action(()=>whatsappEnrollment(link.data!.url))}
          share={()=>void action(async()=>setFeedback(await shareEnrollmentLink(link.data!.url)))}
          preview={()=>void action(()=>Linking.openURL(link.data!.url))}
          deactivate={()=>setConfirmation({title:'Desativar link',description:'O formulário deixará de aceitar novos cadastros. As fichas recebidas serão preservadas.',run:async()=>{await api('/enrollment/link','DELETE');await reload();}})}
          generate={()=>{const run=async()=>{await api('/enrollment/link','POST',{publicName:name,contact});await reload();};if(link.data)setConfirmation({title:'Gerar novo link',description:'O endereço anterior será invalidado imediatamente. Os cadastros já recebidos serão preservados.',run});else void action(run,'Link criado.');}}
        />
      ) : (
        <>
          {!reviewOnly && <Field
            label="Buscar cadastro por nome"
            value={search}
            onChangeText={setSearch}
          />}
          {!reviewOnly && <Choices
            label="Status do relacionamento"
            value={status}
            onChange={setStatus}
            options={[
              { value: "", label: "Todos" },
              ...Object.entries(enrollmentStatus).map(([value, label]) => ({
                value,
                label,
              })),
            ]}
          />}
          {contacts.loading ? (
            <Notice>Carregando cadastros…</Notice>
          ) : !rows.length ? (
            <Notice>{reviewOnly ? "Nenhum cadastro aguardando aprovação." : "Nenhum cadastro encontrado."}</Notice>
          ) : (
            rows.map((row) => (
              <PremiumSurface key={row.id} style={{padding:22}}>
                <View style={[s.row, { justifyContent: "space-between" }]}>
                  <Label size={20} bold>
                    {row.name}
                  </Label>
                  <Badge>{enrollmentStatus[row.status]}</Badge>
                </View>
                <Label muted>
                  {formatDate(row.createdAt)} · {row.goals.join(", ")}
                </Label>
                <Label>
                  {row.email} · {row.phone}
                </Label>
                <View style={[s.row, { marginTop: 14 }]}>
                  <Button
                    variant="secondary"
                    onPress={() =>
                      void action(async () =>
                        setDetail(
                          await api<EnrollmentDetail>(
                            `/enrollment/requests/${row.id}`,
                          ),
                        ),
                      )
                    }
                  >
                    Ver ficha
                  </Button>
                  {row.status === "pending" && (
                    <>
                      <Button
                        disabled={busy}
                        onPress={() =>
                          void action(
                            () => change(row, "active"),
                            "Aluno aprovado.",
                          )
                        }
                      >
                        Aprovar
                      </Button>
                      <Button
                        variant="danger"
                        onPress={() =>
                          setConfirmation({
                            title: "Recusar cadastro",
                            description:
                              "A solicitação será marcada como recusada. Nenhuma conta será criada.",
                            run: () => change(row, "rejected"),
                          })
                        }
                      >
                        Recusar
                      </Button>
                    </>
                  )}
                  {row.status === "active" && (
                    <>
                      <Button variant="secondary" disabled={busy} onPress={()=>void action(()=>sendAccess(row))}>Enviar acesso pelo WhatsApp</Button>
                      <Button
                        variant="secondary"
                        onPress={() =>
                          router.push(`/alunos/${row.studentId}` as Href)
                        }
                      >
                        Abrir acompanhamento
                      </Button>
                      <Button
                        variant="danger"
                        onPress={() =>
                          setConfirmation({
                            title: "Desativar vínculo",
                            description:
                              "Seu acesso ao acompanhamento será encerrado. O histórico da conta do aluno será preservado.",
                            run: () => change(row, "inactive"),
                          })
                        }
                      >
                        Desativar vínculo
                      </Button>
                    </>
                  )}
                </View>
              </PremiumSurface>
            ))
          )}
        </>
      )}
      </View>
      {detail && (
        <Dialog title="Ficha cadastral" onClose={() => setDetail(null)}>
          <EnrollmentSummaryView form={detail.form} />
          <Notice>
            Política {detail.policyVersion} · Autorização em{" "}
            {formatDate(detail.consentAt)} · Saúde:{" "}
            {detail.healthConsentAt ? "autorizada" : "não autorizada"}
          </Notice>
          <Label bold>Histórico de status</Label>
          {detail.events.map((event, i) => (
            <Label key={i}>
              {formatDate(event.createdAt)} · {enrollmentStatus[event.status]}
            </Label>
          ))}
          {detail.status !== "active" && (
            <Button
              variant="danger"
              onPress={() =>
                setConfirmation({
                  title: "Excluir ficha",
                  description:
                    "Exclui definitivamente a solicitação, seus consentimentos e informações de saúde. Um acompanhamento existente não será apagado por esta ação.",
                  run: async () => {
                    await api(`/enrollment/requests/${detail.id}`, "DELETE");
                    setDetail(null);
                    await reload();
                  },
                })
              }
            >
              Excluir ficha
            </Button>
          )}
        </Dialog>
      )}
      {confirmation && (
        <Confirm
          title={confirmation.title}
          description={confirmation.description}
          onConfirm={confirmation.run}
          onClose={() => setConfirmation(null)}
        />
      )}
    </Page>
  );
}
