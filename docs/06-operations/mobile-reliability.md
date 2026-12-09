---
{
  "id": "ta-pago.docs.06-operations.mobile-reliability",
  "title": "Recuperação mobile, alertas de descanso e compartilhamento",
  "status": "current",
  "owner": "mariomoutinho",
  "updated_at": "2026-12-09",
  "language": "pt-BR",
  "tags": ["06-operations", "mobile", "workout"],
  "indexable": true,
  "sources": [
    "shared/bounded-request.ts",
    "shared/reliability-diagnostics.ts",
    "src/features/personal/api.ts",
    "src/features/personal/auth.tsx",
    "src/features/personal/app-recovery.ts",
    "src/features/personal/use-resource.ts",
    "src/features/personal/use-social-page.ts",
    "src/features/personal/workout-session-storage.ts",
    "src/features/personal/rest-alarm.web.ts",
    "src/features/personal/rest-sound.web.ts",
    "src/features/personal/mobile-orientation.ts",
    "src/components/workouts/student-progress.tsx",
    "src/components/student/session-finalization.tsx",
    "server/social-posts.ts",
    "native-android/app/src/main/AndroidManifest.xml",
    "native-android/app/src/main/java/br/com/coletivopindorama/tapago/RestAlarm.java",
    "native-android/app/src/main/java/br/com/coletivopindorama/tapago/RestAlarmReceiver.java",
    "native-android/app/src/main/java/br/com/coletivopindorama/tapago/RestAlarmService.java",
    "native-android/app/src/test/java/br/com/coletivopindorama/tapago/RestAlarmPolicyTest.java",
    "native-android/app/src/androidTest/java/br/com/coletivopindorama/tapago/RestAlarmDeliveryTest.java",
    "scripts/branding/prepare-mobile.mjs",
    "scripts/php/pwa.mjs",
    "tests/personal/bounded-request.test.ts",
    "tests/personal/api-recovery.test.ts",
    "tests/personal/app-recovery.test.ts",
    "tests/personal/browser/student-dashboard.spec.ts",
    "tests/personal/browser/student-rest-controls.spec.ts"
  ],
  "repository": "mariomoutinho/ta-pago",
  "branch": "main",
  "commit_sha": "aaa87fefa966c6c358fc82d3fe3deb418203baeb",
  "version": "1.1.0",
  "authority": "code",
  "audience": ["developer", "operations", "reviewer"],
  "sensitivity": "internal",
  "supersedes": [],
  "related_documents": ["ta-pago.docs.06-operations.android-apk", "ta-pago.docs.03-features.student-training-sessions"],
  "framework_version": "Expo 57; Android SDK 36",
  "domain": "workouts"
}
---

# Recuperação mobile, alertas de descanso e compartilhamento

## Diagnóstico e plataformas observadas

O APK distribuído é uma WebView Android em `native-android`, com ponte de mensagens restrita à origem HTTPS e ao frame principal. Não é o binário React Native/Expo. O mesmo frontend Expo Web atende navegador e PWA. Não existe projeto nativo iOS distribuído neste repositório. Configurações de `app.json` não corrigem isoladamente o contêiner Android.

Foram encontrados caminhos concretos para carregamento indefinido: `fetch` e leitura do JSON não tinham limite de duração; operações de execução mantinham o lock até uma promise terminar; dados iniciais dependiam exclusivamente da rede. Uma falha na atualização de autenticação também substituía toda a interface, mesmo com usuário válido em memória. A reprodução física exata do incidente relatado não foi realizada; os testes reproduzem requisições pendentes, resposta perdida e recuperação após suspensão. Não se afirma que todo incidente tenha uma causa única.

O descanso já utilizava timestamps do servidor e identificadores idempotentes. Faltava um agendador fora do JavaScript da página. A contagem ativa agora ancora o horário do servidor em performance.now(), evitando confirmação precoce quando o relógio civil é alterado; ao recuperar, obtém nova âncora do servidor antes de confirmar automaticamente. O áudio web anterior era sintetizado e dependia de uma página executando; o caminho Expo configurava mistura com outros aplicativos. A finalização enviava fotos exclusivamente ao endpoint privado da sessão e retornava ao início: isso não criava um registro `SocialPost`. Não há evidência persistida suficiente para deduzir intenção de compartilhamento de fotografias antigas.

## Requisições, autenticação e recuperação

`boundedJson` limita transporte e corpo: 20 s para leitura e 45 s para escrita, com cancelamento. Não repete automaticamente escritas arbitrárias. `useResource` invalida respostas antigas e cancela consultas obsoletas; dados existentes permanecem durante a atualização. `onAppRecovery` agrupa retorno do AppState, visibilidade, foco, pageshow, conexão e evento de retomada da WebView. Não recarrega a página nem apaga cookies ou preferências. A autenticação consulta o status sem ocultar uma sessão válida em caso de falha transitória; login/logout invalidam respostas anteriores. Uma sessão realmente inválida continua exigindo autenticação.

Desde 09/12/2026, as assinaturas de recuperação compartilham listeners e um único debounce de 100 ms. Ao completar esse intervalo, as leituras anteriores são interrompidas uma vez, antes de notificar todos os consumidores. O cancelamento interno usa ReadInterruptedError com motivo recovery; a API renova somente essas leituras, dentro do prazo original de 20 s. Cancelamentos do consumidor, erros de rede, respostas HTTP de erro e timeout não são repetidos por esse mecanismo. Gravações continuam sem repetição automática. Isso corrige o aviso transitório de conexão no perfil profissional ao recuperar foco: o cancelamento intencional deixava de ser distinguível de uma falha e aparecia até a resposta seguinte. O teste de navegador observa inclusive inserções transitórias no DOM, não apenas o estado final.

O aluno mantém um snapshot local por conta e treino com progresso confirmado, sessão, descanso, rascunhos de repetições e uma operação pendente. Web usa o armazenamento já existente; o caminho Expo usa SecureStore. Nenhuma credencial nova é adicionada a esse snapshot. O backend continua como autoridade: uma operação pendente é reenviada com o mesmo operationId e versão, antes de consultar o estado atual. Conflitos não são rebaseados automaticamente. A interface oferece **Atualizar treino** em caso de erro. Não permite registrar várias séries sem confirmação durante uma desconexão; preserva a tentativa única e os registros já confirmados. Cargas continuam usando sua persistência existente.

A abertura inicial completamente sem rede ainda depende de autenticação e carregamento do plano pelo servidor; não existe um modo offline integral. Isso não apaga o snapshot nem a operação pendente. `reliabilityDiagnostics()` fornece um buffer limitado de 64 eventos técnicos em memória, sem IDs de contas, tokens, cargas, legendas ou fotografias. Os eventos incluem suspensão, retomada, timeout e transições do descanso. O Android guarda somente os instantes de início e liberação do último sinal para diagnóstico instrumental.

## Alarme Android 1.1.4

Uma mensagem de agendamento contém somente identificador técnico e deadline. O Android persiste o descanso e usa AlarmManager com relógio monotônico (`ELAPSED_REALTIME_WAKEUP`), convertendo o tempo restante calculado pelo servidor. Pausa, retomada, cancelamento e encerramento reconciliam o agendamento. O receiver verifica o identificador ativo e grava o claim de entrega antes de sinalizar; JavaScript não reproduz simultaneamente o som nativo. O APK não altera séries nem finaliza sessões sozinho.

Quando disponível, usa `setExactAndAllowWhileIdle`; sem autorização de alarme preciso, utiliza agendamento inexato e a interface informa a limitação. O botão **Permitir alertas de descanso** solicita notificações e permite abrir o ajuste de alarmes precisos em uma interação posterior. Não há solicitação de isenção global da economia de bateria nem acesso a Não Perturbe. O usuário pode negar permissões e continuar treinando.

Ao disparar, um serviço foreground do tipo mediaPlayback solicita `AUDIOFOCUS_GAIN_TRANSIENT`, reproduz o WAV local de 2,7 s e libera player, serviço e foco ao concluir, perder foco ou atingir o limite de quatro segundos. Não muda volumes do sistema. A notificação do serviço é silenciosa para evitar áudio duplicado; uma falha ao iniciar o serviço tenta a notificação sonora do canal de intervalos. Um claim já emitido não toca novamente na retomada. Logout cancela o alarme; uma confirmação automática não corta um sinal já iniciado. Não há serviço mantendo foco durante a contagem.

Android 12+ exige autorização de alarmes precisos; Android 13+ exige permissão de notificações; Android 15+ restringe audio focus ao aplicativo visível ou serviço foreground. Doze pode limitar frequência de alarmes, inclusive os precisos; fabricantes, fones Bluetooth, silêncio, Não Perturbe e volumes continuam sujeitos ao sistema. Reboot e encerramento forçado removem agendamentos do sistema: ao reabrir, a sessão é recuperada do backend, sem tocar alarmes antigos. Estes comportamentos exigem validação física; build e testes simulados não comprovam reprodução com tela bloqueada.

Fontes oficiais: [alarmes Android](https://developer.android.com/develop/background-work/services/alarms), [audio focus](https://developer.android.com/media/optimize/audio-focus) e [Expo Audio 57](https://docs.expo.dev/versions/v57.0.0/sdk/audio/).

## Navegador, PWA e iOS

O áudio web utiliza o mesmo arquivo local, preparado durante interação do usuário. O frontend recalcula o descanso ao retornar e reconcilia o progresso no servidor. Navegadores podem suspender áudio e JavaScript; não existe garantia de sinal com tela bloqueada nem controle da música de terceiros. O service worker de notificações continua sem cache offline e sem temporizadores de descanso. Não foi adicionado Web Push agendado, pois conexão e atrasos não substituem alarme nativo.

Um futuro binário iOS precisa integrar notificações locais e sessão de áudio nativa; isso não é fornecido pelo Safari/PWA. O caminho Expo existente passa a pedir interrupção somente ao tocar o sinal em primeiro plano, liberando-a em seguida, mas não implementa notificações locais em segundo plano. Não se anuncia suporte nativo iOS completo.

## Publicação e privacidade

Finalizar treino preserva o destino privado como padrão e oferece **Publicar no feed**, com legenda própria. A opção explícita ativa o perfil social, reutiliza as fotos da sessão por `sessionPhotoId` e chama o endpoint real de publicações com visibilidade FRIENDS. Não cria outra execução nem outro upload. A chave `session-completion:{sessionId}` torna a publicação desse fluxo idempotente, inclusive após resposta perdida. Uma falha social não desfaz a sessão concluída e permite nova tentativa. O feed atualiza ao voltar à tela; calendário e perfil usam a mesma sessão.

Salvar somente no calendário não cria publicação. Fotos antigas sem prova de consentimento não são publicadas retrospectivamente. A auditoria local é somente de contagens; ter fotografia sem post não comprova inconsistência. Sessões anteriores podem ser compartilhadas explicitamente pelo compositor social existente. O backend mantém autorização, amizade, grupos, reações e comentários.

## Marca, orientação e atualização

O símbolo escuro aprovado é preservado. PWA usa ícones Warm com caminhos versionados, Apple Touch Icon correspondente e uma imagem maskable com margem própria. ID, start_url e scope permanecem `/`. Android usa o mesmo símbolo com margem segura adaptativa; splash e favicon existentes já utilizavam a marca laranja. Nenhum dado local é apagado para atualizar a marca. O sistema operacional pode conservar o ícone instalado até atualizar a instalação.

O APK 1.1.4 declara retrato na MainActivity desde a abertura. Expo já declarava portrait. A PWA declara portrait-primary e tenta Screen Orientation API somente em instalação standalone com apontador touch; falhas não bloqueiam a aplicação. Navegadores comuns e iOS podem ignorar essa restrição. Android 16 pode ignorar bloqueios em telas grandes. Desktop não recebe bloqueio. Atualizar o APK com a mesma assinatura preserva cookies; não desinstalar para atualizar, pois isso pode remover dados locais.

## Validação e limites operacionais

Os testes automatizados usam bancos temporários e relógios simulados, cobrindo suspensão de 30 s, 2, 5 e 15 minutos, reabertura, pausa, desfazer, resposta perdida, reenvio idempotente, publicação com fotografia, calendário e persistência no feed. Não substituem testes físicos com música, Bluetooth, tela bloqueada, bateria e permissões. A documentação do APK descreve compilação e assinatura. Alterações locais preexistentes no wrapper Gradle devem ser preservadas; não ignorar checksums divergentes para gerar um pacote.

O teste instrumental `action=rest` executa no emulador isolado, sem autenticar: agenda o alarme real, verifica início e liberação do player, repete o broadcast para conferir o claim e cancela outro agendamento. O runner também pode ser executado com a tela do emulador apagada. Isso não comprova audibilidade, ducking com Spotify ou comportamento de fabricantes em aparelho físico.
