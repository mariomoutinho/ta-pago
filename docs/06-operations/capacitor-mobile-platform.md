---
{
  "id": "ta-pago.docs.06-operations.capacitor-mobile-platform",
  "title": "Prova de conceito mobile multiplataforma com Capacitor",
  "status": "current",
  "owner": "mariomoutinho",
  "updated_at": "2026-12-22",
  "language": "pt-BR",
  "tags": [
    "06-operations",
    "mobile",
    "capacitor"
  ],
  "indexable": true,
  "sources": [
    "capacitor.config.ts",
    "scripts/capacitor/prepare.mjs",
    "scripts/capacitor/build.mjs",
    "scripts/capacitor/test-android.mjs",
    "native-capacitor/android/app/build.gradle",
    "src/features/native/contracts.ts",
    "src/features/native/capacitor.web.ts",
    "shared/bounded-request.ts",
    "native-capacitor/android/app/src/main/AndroidManifest.xml",
    "native-capacitor/android/app/src/main/java/br/com/coletivopindorama/tapago/TaPagoPlatformPlugin.java",
    "native-capacitor/android/app/src/main/java/br/com/coletivopindorama/tapago/NativeApi.java",
    "native-capacitor/android/app/src/main/java/br/com/coletivopindorama/tapago/ExerciseVideoDownload.java",
    "native-capacitor/android/app/src/main/java/br/com/coletivopindorama/tapago/ExerciseVideoPlayer.java",
    "native-capacitor/android/app/src/test/java/br/com/coletivopindorama/tapago/ExerciseVideoPlayerTest.java",
    "src/components/workouts/exercise-video-dialog.tsx",
    "src/features/personal/silent-youtube.ts",
    "src/components/workouts/exercise-video.web.tsx",
    "src/components/workouts/student-exercise-list.tsx",
    "tests/personal/browser/student-video.spec.ts",
    "src/components/workouts/native-video-thumbnail.tsx",
    "src/hooks/use-native-exercise-video.ts",
    "native-capacitor/android/app/src/main/java/br/com/coletivopindorama/tapago/ExerciseVideoRanges.java",
    "native-capacitor/android/app/src/main/java/br/com/coletivopindorama/tapago/ExerciseVideoThumbnail.java",
    "native-capacitor/android/app/src/main/java/br/com/coletivopindorama/tapago/LegacyStorage.java",
    "native-capacitor/android/app/src/main/java/br/com/coletivopindorama/tapago/WorkoutTimerService.java",
    "native-capacitor/android/app/src/main/java/br/com/coletivopindorama/tapago/RestAlarmInteraction.java",
    "native-capacitor/android/app/src/main/java/br/com/coletivopindorama/tapago/SessionVault.java",
    "native-capacitor/android/app/src/androidTest/java/br/com/coletivopindorama/tapago/CapacitorDeliveryTest.java"
  ],
  "repository": "mariomoutinho/ta-pago",
  "branch": "main",
  "commit_sha": "aaa87fefa966c6c358fc82d3fe3deb418203baeb",
  "version": "1.9.0",
  "authority": "code",
  "audience": [
    "developer",
    "operations",
    "reviewer"
  ],
  "sensitivity": "internal",
  "supersedes": [],
  "related_documents": [
    "ta-pago.docs.06-operations.android-apk",
    "ta-pago.docs.06-operations.mobile-reliability"
  ],
  "framework_version": "Expo 57; Capacitor 8.6.3; Android SDK 36",
  "domain": "workouts"
}
---

# Prova de conceito mobile multiplataforma com Capacitor

## Escopo e estado de adoção

Implementação incremental isolada em `feat/capacitor-mobile-platform`, derivada de `0a813f3`. Não substitui o APK WebView, não modifica `native-android`, não faz merge, push ou deploy. Web, PWA, backend PHP/MySQL e backend local Express permanecem disponíveis. O frontend Expo Web é exportado separadamente; não há reescrita da interface ou mudança de identidade visual.

O Capacitor empacota arquivos em `data/capacitor-web`; não usa `server.url`. Core/CLI/Android/iOS estão fixados em 8.6.3, compatível com Node 24, Java 21 e SDK 36 do ambiente. Plugins oficiais: App 8.1.2, Camera 8.2.7, Preferences 8.0.1, Screen Orientation 8.0.2, Splash Screen 8.0.2 e Local Notifications 8.3.1. Local Notifications fica disponível para a evolução iOS; o descanso Android continua no módulo próprio.

## Organização

| Camada | Responsabilidade |
| --- | --- |
| `src/features/native/contracts.ts` | Contrato tipado do plugin próprio e dos alarmes |
| `src/features/native/capacitor.web.ts` | Detecção centralizada, transporte, ciclo de vida, câmera, orientação e persistência |
| `src/features/native/capacitor.ts` | Ausência de capacidades no build Expo nativo independente |
| `native-capacitor/android` | Aplicativo Capacitor experimental |
| `native-capacitor/ios` | Projeto Xcode/SPM preparado, sem compilação ou validação neste Windows |
| `scripts/capacitor/prepare.mjs` | Reúso determinístico dos módulos Java legados e recursos aprovados |

Os adaptadores existentes de descanso, fotos, notificações, recuperação e execução encaminham ao Capacitor quando presente; navegador/PWA e APK legado conservam seus caminhos. Áudio é de propriedade do módulo de alarme, não de componentes da interface. Não existe API JavaScript para manter foco de áudio permanentemente.

Arquivos alterados/adicionados agrupados: configuração e dependências na raiz; projetos `native-capacitor/android` e `native-capacitor/ios`; três módulos em `src/features/native`; adaptadores `api`, `android-push`, `app-recovery`, `rest-alarm`, `workout-session-storage`, `session-photo`, `workout-photo`, `video-upload` e `mobile-orientation`; renderizador web de vídeo e hook de tema; `shared/bounded-request`; testes de recuperação, políticas Java e instrumentação; scripts em `scripts/capacitor`; README, este relatório e manifestos de conhecimento. Não há alteração funcional no backend nem no projeto Android legado.

## Reaproveitamento Java

O script copia para `data/capacitor-reuse` os módulos RestAlarm, RestAlarmReceiver, RestAlarmService, RestAlarmPolicy, NativePush, PushService, PushPolicy, NavigationPolicy e FileChooserPolicy. Registra hashes das fontes em `sources.json`. Não altera os originais.

RestAlarm e NativePush recebem uma adaptação de resposta: `JavaScriptReplyProxy` vira `NativeReply`, que resolve um `PluginCall`. PushService recebe adaptação de autenticação pelo cofre nativo para renovação FCM e a cor laranja. RestAlarmReceiver encaminha ao serviço ativo quando presente. O player de RestAlarmService é extraído mecanicamente em RestAudioSignal para tocar no serviço já ativo; o serviço original permanece como alternativa. A antiga MainActivity serve como referência; uma nova BridgeActivity hospeda os recursos locais, navegação e migração. Não há troca de Java por Kotlin.

O plugin próprio `TaPagoPlatform` expõe operações restritas: HTTP da API, snapshots, alarmes, notificações e exportação pelo seletor de documentos. Câmera e galeria usam o plugin oficial Camera e continuam passando pela compressão/validação de imagens existente.

## Backend, origens e credenciais

O frontend local faz JSON por transporte nativo HTTPS para a origem fixa já utilizada pelo APK legado. O backend já aceita `X-Client-Platform: native` e Bearer; nenhuma alteração de banco, autenticação do servidor ou CORS é necessária para esse transporte. A política estrita de origem e o cookie HttpOnly/SameSite do site não são afrouxados.

O transporte nativo envia a credencial do cofre em Authorization e no cabeçalho Cookie específico do PHP, para compatibilidade com instalações CGI que não encaminham Authorization. Isso não grava a credencial em document.cookie nem muda o SameSite dos cookies do navegador. A mesma autenticação é aplicada ao streaming e à renovação FCM, evitando usar cookie antigo de outra conta quando há credencial atual no cofre.

O plugin aceita somente caminhos `/api/`, bloqueia URLs externas, travessia, fragmentos, métodos não permitidos, redirecionamentos e corpos excessivos. Há limites de conexão, leitura e duração total. URLs relativas de imagens/arquivos `/api/` são atendidas por interceptação GET autenticada da WebView local; tokens não são anexados às URLs. Conteúdo remoto não recebe acesso à ponte.

Vídeos privados absolutos da origem do backend são convertidos em caminhos locais, atendidos por streaming autenticado com suporte a Range. O envio MP4 usa o seletor nativo de documentos e streaming do URI concedido pelo usuário, restrito a arquivos selecionados nesta instância, até 25 MB e 180 segundos. O progresso nativo informa início e conclusão; não há percentual intermediário. Esses caminhos evitam o limite de respostas JSON e não colocam o token em URLs, blobs JavaScript ou formulários.

No login, o token é retirado da resposta antes de retornar ao JavaScript e guardado cifrado com AES-GCM, com chave não exportável no Android Keystore. Preferences/localStorage não recebem credenciais. Logout confirmado revoga no servidor, remove o ciphertext e expira o cookie legado. Falha de rede não apaga o cofre. Logs de chamadas Capacitor são desativados para evitar registrar senhas ou corpos.

## Atualização e mudança de origem

Existem dois flavors:

- `preview`: `br.com.coletivopindorama.tapago.capacitor`, instalação paralela identificada como Tá Pago · testes, esquema `tapago-preview`, Firebase desativado porque a configuração existente pertence ao pacote original. Não possui acesso aos dados do outro pacote nem assume o esquema de links do APK anterior.
- `upgrade`: `br.com.coletivopindorama.tapago`, código 10201, assinado com a chave existente em `data/android-signing`. Destinado exclusivamente a testar atualização sobre 1.1.4. Não distribuir como substituto validado.

Na atualização, o cofre importa o cookie válido da origem HTTPS antiga sem enviá-lo ao JavaScript. Uma WebView local temporária lê snapshots `tapago.execution.*` na origem anterior sem buscar o site. Os snapshots incluem rascunhos e a operação idempotente pendente. A preferência de tema é transferida ao Preferences. As preferências Java de alarmes e Firebase continuam no mesmo sandbox do mesmo Application ID.

A WebView temporária ocupa um pixel transparente, é removida após a leitura e tem timeout de dez segundos. As chamadas iniciais da API e a leitura do tema aguardam essa preparação para não consultar a sessão antes da importação. Alarmes e Firebase mantêm o timeout de 30 segundos da ponte anterior; seletores de arquivos aguardam a decisão do usuário.

Os dados antigos não são excluídos. Importação bem-sucedida não sobrescreve snapshots nativos existentes. Se a leitura falhar ou demorar, a origem anterior é preservada para nova tentativa; esse cenário ainda exige ensaio de atualização com falhas. Outras preferências web secundárias não são transferidas automaticamente. Assinatura diferente, instalação paralela, desinstalação ou limpeza de dados não permitem continuidade automática. A migração depende de manter o diretório de dados WebView padrão.

## Estratégia de descanso e áudio

O módulo legado agenda um único prazo absoluto e o converte em tempo monotônico. O claim durável impede sinalização repetida; novo descanso cancela o anterior. Pausa, retomada, pular, desfazer e encerramento continuam reconciliados pela execução idempotente no servidor.

AlarmManager permanece como alternativa, com `SCHEDULE_EXACT_ALARM` quando autorizado e aviso inexato quando negado. Não se utiliza `USE_EXACT_ALARM` nem full-screen intent. Os alarmes `allowWhileIdle` possuem quotas durante Doze; um teste isolado não comprova intervalos sucessivos de 30 a 120 segundos.

O experimento adiciona WorkoutTimerService do tipo `specialUse`, iniciado a partir do aplicativo visível ou atualizado enquanto já ativo. Exibe notificação perceptível, usa prazo monotônico e wake lock com timeout; encerra após confirmar o alarme, cancelar ou pausar. A contagem aceita até dez minutos por descanso. Não confirma séries, não avança o treino por conta própria e não mantém áudio silencioso. Destruição/force-stop interrompe o serviço; a sessão é reconciliada ao retornar.

`specialUse` exige declaração, justificativa e revisão na Google Play: a escolha é experimental, não autorização da loja. `health` não foi selecionado por exigir pré-requisitos de sensores/atividade que o aplicativo não usa; `dataSync` não corresponde a cronômetro; `mediaPlayback` é reservado ao sinal sonoro real; `shortService` não comporta uma sessão inteira. Serviço e wake lock não anulam Doze nem políticas de fabricantes. Não há promessa de precisão absoluta com bateria restrita.

O Capacitor 1.2.1 adapta o player de RestAlarmService sem modificar o APK legado: AUDIOFOCUS_GAIN_TRANSIENT, áudio real em loop e sem encerramento automático após quatro segundos. O alarme permanece até tocar/interagir no app, acender/desbloquear a tela ou tocar em Parar alarme na notificação. Não é possível observar toques em outros aplicativos sem permissões invasivas; não se adicionou essa coleta. O volume segue o canal de alarmes do Android. Erros de reprodução e perda de foco (por exemplo, chamada telefônica) continuam encerrando o sinal e liberando os recursos. O serviço ativo é promovido também a mediaPlayback durante o sinal; AlarmManager usa a mesma adaptação de loop no serviço de reserva. Clear automático e reenvio do mesmo prazo preservam o sinal; cancelamento explícito o interrompe. Não mantém foco durante a contagem. Android 15/16 exigem elegibilidade de foreground service para solicitar foco em segundo plano. Retomada/redução de música depende do aplicativo concorrente e do sistema, sem garantia de Spotify ou Bluetooth.

## Persistência, offline e retomada

Snapshots nativos utilizam SharedPreferences privadas e confirmação de gravação, limitados a dados de execução. Preferences oficial guarda configurações simples. O servidor continua sendo a autoridade; IDs de operações existentes são reenviados para reconciliação, sem inventar séries nem duplicar conclusão/publicação.

A exportação local permite abrir a interface sem baixar o JavaScript novamente. Isso não significa aplicativo totalmente offline: plano inicial, dados sociais, fotos não armazenadas e confirmação de operações dependem da API. Não se implementou banco SQLite nem uma fila ilimitada de operações offline; essa evolução depende de contratos de conflito para cargas, fotos, feedbacks e posts. Fotografias/publicações já confirmadas continuam no backend.

Na retomada, App/AppState, visibilidade e rede convergem para a recuperação existente. Leituras presas são canceladas antes da nova consulta; o cancelamento rejeita a promise mesmo se o transporte ignorar AbortSignal. Mutações não são canceladas por esse evento e mantêm chave idempotente. Limites de tempo incluem leitura do corpo e transporte nativo. Isso corrige caminhos identificados de loading preso, sem afirmar eliminação de qualquer causa possível sem ensaio físico.

## Compilação

Requer Node da `.nvmrc`, JDK 21, Android SDK 36 e assinatura privada existente para upgrade/release assinado. O novo wrapper usa Gradle 8.14.3, independente da alteração preexistente no wrapper legado.

```powershell
npm ci
npm run capacitor:web
npm run capacitor:sync
npm run capacitor:apk
# Somente em instalação de testes com backup e a mesma assinatura:
npm run capacitor:apk -- --upgrade
```

As saídas ficam em `data/capacitor-release`. O script executa unitários Android, lint, builds debug/release e APK de instrumentação. Para desenvolvimento visual: `npm run capacitor:open`. Não usa configurações privadas no controle de versão. O comando antigo `npm run android:apk` continua apontando para native-android, sem modificação.

A versão 1.2.2-capacitor-poc (versionCode 10202) inclui o formulário unificado de registro/publicação e o redesign de Atividades do dia. O APK de testes contém a interface exportada localmente; publicar o site não substitui essa cópia. O nome do arquivo gerado é derivado de versionName no Gradle. A variante preview conserva o identificador br.com.coletivopindorama.tapago.capacitor e a assinatura existente para atualização sobre o APK paralelo, sem exigir desinstalação ou limpeza dos dados. O APK legado que carrega o site continua independente.

A versão 1.2.3-capacitor-poc (versionCode 10203) atualiza a interface embarcada com seleção de marcação individual/conjunta, etapas visíveis, conclusão integral opcional e as correções de execução do aluno. O incremento permite instalar sobre o APK anterior com o mesmo identificador e certificado. Compilação e publicação são verificadas no relatório desta entrega; incremento de versão isolado não comprova distribuição ou instalação no aparelho.

O wrapper legado tem alteração local preexistente de distribuição incompatível com seu checksum; ela foi preservada. Sua compilação foi confirmada com a distribuição original Gradle 8.14.3 já instalada, executando `gradle -p native-android --offline --no-daemon testReleaseUnitTest lintRelease assembleRelease`. Não remover a verificação de integridade para contornar esse problema.

Roteiro automatizado restrito a emuladores, com timeout e limpeza de Doze ao terminar:

```powershell
node scripts/capacitor/test-android.mjs --smoke
node scripts/capacitor/test-android.mjs --api
node scripts/capacitor/test-android.mjs
node scripts/capacitor/test-android.mjs --doze --deny-exact
# Exige APK legado 1.1.4 instalado e recusa sobrescrever cookie de uma conta existente:
node scripts/capacitor/test-android.mjs --migration
```

## Preparação iOS e lojas

Projeto Xcode gerado com Swift Package Manager; App, Camera, Preferences, orientação e splash disponíveis. Ícones/splash derivam exclusivamente da logo laranja aprovada. Permissões de câmera/galeria, esquema `tapago` e orientação vertical estão configurados. Não foram adicionadas capacidades de áudio em segundo plano sem implementação real.

Orientação fixa não é garantia universal: Android 16/API 36 pode ignorá-la em telas com largura mínima de 600 dp; suporte a iPad e multitarefa precisa de revisão específica antes de distribuir o projeto iOS.

Pendências iOS: plugin Swift TaPagoPlatform com URLSession para API, Keychain, interceptação/reescrita segura de mídia autenticada, migração própria WKWebView e snapshots; AlarmKit sob disponibilidade iOS 26+ e autorização específica; UNUserNotificationCenter para versões anteriores, com limitações distintas; AVAudioSession transitória e notifyOthersOnDeactivation; APNs/FCM e restauração de resultado de câmera após encerramento do processo. O transporte Android não é declarado funcional no iOS. Não se deve distribuir esse esqueleto como aplicativo iOS pronto.

Em macOS: Xcode 26+, ferramentas de linha de comando e conta Apple; `npm run capacitor:web`, `npx cap sync ios`, executar branding e `npx cap open ios`. Resolver dependências SPM, selecionar equipe/identificador, integrar o plugin próprio e testar simulador/aparelho antes de gerar archive/TestFlight.

Google Play: AAB assinado, continuidade da chave/identificador, target SDK vigente, política de permissões, declaração FGS/specialUse e vídeo justificativo, privacidade/Data Safety e revisão. App Store: assinatura/provisionamento, Privacy Manifest dos plugins, descrições de permissões, privacidade, funcionamento mínimo e revisão. Nenhuma aprovação de loja é presumida.

## Matriz de validação

| Aspecto | APK legado 1.1.4 | Capacitor 1.2.1 experimental |
| --- | --- | --- |
| Interface | Site HTTPS remoto | Mesma exportação Expo Web empacotada |
| Atualização da interface | Acompanha o site | Exige novo pacote mobile; manter API compatível |
| Integração | Ponte TaPagoAndroid própria | Plugin TaPagoPlatform e plugins oficiais |
| Dados de sessão | Cookie HttpOnly e cache web | Cofre Keystore, migração e snapshots nativos |
| Descansos | AlarmManager e sinal curto | Reúso do legado mais motor FGS experimental |
| iOS | Sem contêiner distribuído | Projeto preparado, ainda não validado |
| APK universal | Aproximadamente 3,1 MB | Aproximadamente 13,4 MB |
| Adoção | Referência preservada | Não aprovado para substituir o legado |

Resultados observados abaixo distinguem unitários, navegador, emulador e aparelho físico. Não promover o Capacitor antes de validar equivalência funcional e os itens pendentes.

Validações confirmadas: 32 testes unitários/API de regressão; seis testes de navegador em Chrome instalado, cobrindo treino, fotos, calendário e feed nos dois temas; 13 testes Java; build/lint dos dois flavors; compilação e dez testes Java do APK legado; TypeScript e ESLint. Validação documental: 70 documentos válidos. Inventário e manifestos locais conferidos. `docs:test` mantém 31/33 e `code:test` 17/20: falhas de symlink EPERM preexistentes no Windows, inclusive fora do sandbox.

No único emulador disponível, Android 17/API 37, o smoke confirmou origem local, ponte e orientação. O ensaio com dez intervalos de 30 segundos, tela bloqueada, Doze forçado e permissão exata negada não completou: houve atraso no intervalo 8. Assim, o requisito de alarmes sucessivos sob Doze permanece NÃO VALIDADO. Não atribuir esse resultado isoladamente ao Android 15/16 nem considerá-lo teste físico; há interferência possível do ambiente de emulação. Nenhuma sessão real com Spotify ou fones Bluetooth foi validada. A implementação atual não está aprovada para substituir o APK legado.

Atualização no emulador: o roteiro sobre APK 1.1.4 confirmou preservação de credencial sintética no cofre cifrado, snapshot pendente, tema e recursos locais após instalar o novo pacote com a mesma assinatura. A fixture aguarda o checkpoint do DOMStorage antes de encerrar o processo; os primeiros ensaios sem essa espera não confirmaram o snapshot. A fixture reinicia somente seu marcador técnico de importação e recusa sobrescrever cookie de uma conta existente. Isso não substitui ensaio com uma conta real em aparelho físico.

O probe `--api` confirmou HTTP 200 e o contrato de `/api/auth/status` no backend existente, além do plugin próprio registrado, conteúdo renderizado e origem local no emulador. Não cria conta nem modifica registros no servidor. Credenciais reais, permissões Android 15/16 em aparelhos físicos, concorrência com Spotify/Bluetooth e a sessão completa sob Doze permanecem gates para adoção.

O emulador apresentou também ANR da própria System UI, observado em captura de tela. Após reiniciar preservando os dados, o novo ensaio com permissão exata concedida terminou com `Process crashed`, sem completar os dez intervalos. Os ensaios de temporização são inconclusivos nesse ambiente; não atribuir a falha exclusivamente ao motor nem declarar o requisito cumprido. É necessário repetir em um emulador estável Android 15/16 e em aparelhos físicos antes de promover a arquitetura.

| Cenário | Tipo de evidência exigida |
| --- | --- |
| Dez intervalos reais de pelo menos 30 s | Instrumentação nativa com áudio iniciado/liberado e detecção de duplicação |
| Tela bloqueada, Doze e alarmes negados/concedidos | Executar e registrar cada combinação; resultado normal não comprova Doze |
| Instalação sobre APK anterior | Cookie sintético + snapshot pendente + cofre cifrado + interface local |
| Calendário/feed e descanso | Regressão automatizada web com banco temporário |
| Spotify, Bluetooth, economia/OEM e sessão completa real | Aparelhos físicos; pendente neste ambiente |
| Câmera/galeria, navegação, orientação e ícone | Inspeção do APK e ensaio em dispositivo |
| iOS | Compilação/teste em macOS e iPhone; pendente |

## Correção do alarme persistente — 03/12/2026

Versão de testes 1.2.1, código 10201, com o mesmo pacote paralelo e assinatura. Instalar sobre Tá Pago · testes sem desinstalar preserva os dados desse pacote. O APK legado e o site permanecem preservados. A preparação adapta exclusivamente as cópias dos módulos legados.

O roteiro `node scripts/capacitor/test-android.mjs --alarm-persistence` verifica reprodução por mais de 6,5 segundos, preservação após clear automático e reenvio do prazo, e parada por interação no app, notificação e tela acesa. Inclui o serviço de reserva AlarmManager. O teste de dez intervalos agora confirma cada alarme explicitamente antes de verificar a liberação de foco. Os ensaios históricos de Doze acima permanecem inconclusivos.

Ensaio desta correção no emulador Android 17/API 37: quatro cenários aprovados (`touch`, `notification`, `screen`, `fallback`), com `passed=true` na instrumentação. Build/lint e 13 testes Java aprovados; TypeScript, validação de 70 documentos, inventário e manifestos aprovados. `docs:test` permanece em 31/33 e `code:test` em 17/20 pelas falhas preexistentes de symlink EPERM do Windows. APK preview 1.2.1 assinado com o mesmo certificado e cópia local conferida por SHA-256. Não se executou teste físico nesta correção nem se revalidaram os dez intervalos sob Doze.

## Reprodução alternativa de vídeos enviados — 08/12/2026

O APK de testes 1.2.4 adiciona Reproduzir pelo Android na janela de vídeos MP4 privados. Essa ação usa o player nativo do sistema e mantém o player web disponível. O plugin aceita exclusivamente o caminho de um vídeo de exercício, autentica a requisição no servidor já configurado e bloqueia redirecionamentos. Não aceita URLs arbitrárias nem envia tokens ao JavaScript ou a outros aplicativos. O download usa arquivo temporário privado, limite de 25 MB, timeout e conferência de tamanho; o arquivo é removido ao fechar o player ou em falhas de carregamento.

O player oferece reprodução, pausa, avanço, controle de som e fechamento. Inicia sem áudio e sem disputar foco de áudio. Erros distinguem sessão expirada, vídeo indisponível para a conta, resposta inválida, download incompleto e falha de decodificação. A recomendação de formato é MP4 com H.264/AAC; o contêiner MP4 sozinho não garante compatibilidade de codecs com todo aparelho. Não há transcodificação automática ou modificação dos arquivos enviados.

O roteiro `node scripts/capacitor/test-android.mjs --exercise-video` usa um MP4 sintético no emulador para verificar reprodução, pausa, avanço e remoção do temporário ao fechar. Os testes Java validam limites, acesso negado, redirecionamentos e arquivos incompletos. Esse roteiro não confirma a reprodução de um arquivo particular do usuário, nem substitui teste em aparelho físico.

## Reprodução direta e miniaturas no APK 1.2.5

O usuário confirmou que o vídeo enviado reproduz pelo Android e falha no player HTML da janela. A versão 1.2.5 usa diretamente o player Android ao tocar em Vídeo no treino do aluno e nos vídeos privados do editor. O player permanece sem áudio, sem botão para habilitá-lo e sem solicitar foco de áudio. No navegador, vídeos enviados também mantêm volume zero e os controles de som ficam ocultos; o fluxo YouTube é separado.

As miniaturas dos vídeos privados são extraídas pelo MediaMetadataRetriever do Android, com leitura autenticada de blocos de 128 KB, limite de requisições e cache de quatro blocos por extração. Somente caminhos privados válidos do servidor configurado são aceitos. A imagem é reduzida para até 240 × 180 pixels e retornada em JPEG, sem expor a sessão. O cache de 32 miniaturas em memória é isolado por sessão; uma troca de sessão invalida as imagens. A interface solicita a miniatura quando o componente entra próximo da área visível. O treino do aluno passa a usar essa miniatura também quando não existe imagem cadastrada.

O ensaio `exerciseThumbnail` da instrumentação usa um MP4 sintético e o decodificador Android sem iniciar a WebView ou acessar uma conta real. Isso verifica a extração por leitura parcial, mas não constitui teste do arquivo particular do usuário. A compatibilidade de codecs continua dependendo do aparelho. O APK mantém pacote e assinatura para atualização por cima da versão de testes existente.

## YouTube e atualização de testes 1.2.7

O APK preview 1.2.7, código 10207, inclui as alternativas com virada 3D. A janela de mídia abre sem animação e o iframe é carregado imediatamente, pois sua montagem já depende do toque em Vídeo. Isso evita sobrepor o início do player ao carregamento adiado e à animação da janela. O vídeo continua sendo reproduzido pelos controles oficiais do YouTube, com identificação da origem e política de referência preservadas; não há proxy ou download de vídeos do YouTube.

O ensaio YOUTUBE_LIVE=1 de student-video.spec.ts agora inclui um perfil Android com toque e os dois temas, além do desktop. No celular emulado pelo navegador, testa a face principal e a alternativa após a rotação, toca no controle real e exige vídeo não pausado, tempo maior que um segundo e readyState pelo menos 3. O ensaio padrão continua usando um player controlado, sem depender da rede. Uma falha intermitente de toque na alternativa foi observada antes do ajuste; os quatro cenários reais passaram depois, assim como a repetição dos quatro cenários mobile. Isso comprova o fluxo testado no navegador, sem certificar todos os aparelhos, vídeos, bloqueadores ou redes.

Build preview debug/release e AndroidTest, lint Android, 19 testes Java e tipos aplicativo/servidor passaram. O pacote mantém br.com.coletivopindorama.tapago.capacitor e o certificado da versão 1.2.6, verificados por aapt e apksigner, permitindo atualização sobre Tá Pago · testes sem desinstalar. Não houve instalação desta versão em aparelho físico durante a preparação. O APK exige o backend das alternativas para registrar as séries; a publicação correspondente deve ser autorizada antes de disponibilizar a atualização para uso com produção.

## Referências oficiais

- [Expo SDK 57](https://docs.expo.dev/versions/v57.0.0/).
- [Capacitor 8 e ambiente](https://capacitorjs.com/docs/v8/getting-started/environment-setup).
- [Configuração e recursos locais](https://capacitorjs.com/docs/v8/config).
- [AlarmManager e permissões](https://developer.android.com/develop/background-work/services/alarms).
- [Doze e quotas](https://developer.android.com/training/monitoring-device-state/doze-standby).
- [Tipos de foreground service](https://developer.android.com/develop/background-work/services/fgs/service-types).
- [Política Google Play de serviços](https://support.google.com/googleplay/android-developer/answer/13392821).
- [Foco de áudio Android](https://developer.android.com/media/optimize/audio-focus).
- [AlarmKit](https://developer.apple.com/documentation/alarmkit).
- [AVAudioSession](https://developer.apple.com/documentation/avfaudio/avaudiosession).

## Entrada e Administração no APK 1.2.8

A versão preview 1.2.8, código 10208, incorpora os redesigns de entrada e Administração já presentes no código web. Mantém o pacote br.com.coletivopindorama.tapago.capacitor e a configuração de assinatura anterior. É uma atualização do aplicativo Tá Pago · testes; instalar sobre a versão anterior preserva o armazenamento desse pacote, sujeito à validação da assinatura Android. Não substitui automaticamente o APK legado. O pacote contém a interface local e usa a API de produção pelo adaptador nativo existente. Não foram alterados cofre, banco ou autenticação para esta atualização.

Validação da entrega: build preview debug/release e AndroidTest, lint Android e 19 testes Java passaram. aapt confirmou versão 1.2.8/código 10208 e apksigner verificou o mesmo certificado SHA-256 da versão 1.2.7. O novo APK tem 13.830.648 bytes e SHA-256 87216a7678bee7c7b0836b5f55eda707cc224b601c3a7c124e8970281497e3d7. Não houve ensaio em aparelho físico nesta entrega. O site recebeu a revisão 00d480d, com 78 arquivos verificados, 10 alterados, backup validado e preservação de contas, sessões e configuração. A tela publicada foi renderizada no Brave sem erros JavaScript.

## Atualização de testes 1.2.9 — 11/12/2026

O APK preview 1.2.9, código 10209, incorpora o dashboard individual e as rotinas atualizadas, a escolha entre cronômetro e registro manual, vídeos silenciosos ampliados e o checkbox da preparação que permite desfazer a conclusão pelo mesmo controle. O pacote br.com.coletivopindorama.tapago.capacitor e o certificado SHA-256 e91539811231a7792bcbbb05a05ba7a71a2588858c506a56386ebc470eb6b111 permanecem iguais aos da versão 1.2.8, conferidos por aapt e apksigner. A instalação deve ocorrer sobre Tá Pago · testes, sem desinstalar.

Build preview debug/release e AndroidTest, 19 testes Java e lint Android passaram (zero erros e 47 avisos). A compilação utilizou Gradle 8.14.3 já previsto no repositório, preservando a configuração local divergente do wrapper. Não havia aparelho ou emulador conectado; não se afirma teste de instalação ou reprodução em dispositivo nesta entrega.

O arquivo local ta-pago-testes-1.2.9.apk tem 13.836.716 bytes e SHA-256 1523c00bbffbe61911d8c352958395fbe65dc95386b2306b936b9d2b0abe116e. O site recebeu a revisão e08ddb10cebf6cfbd1871b5c51f468ca7d94491c: 78 arquivos verificados, dois alterados e nenhuma migração. Backup, preservação de contas/sessões/configuração, hashes públicos, rotas, saúde da API e remoção do atualizador temporário foram confirmados. Esta atualização não substitui o pacote Android legado nem gera distribuição iOS.

## Vídeo sobreposto e gesto para fechar no APK 1.2.10

A versão preview 1.2.10, código 10210, coloca play/pause sobre o vídeo do YouTube e mantém a reprodução silenciosa. A janela do aluno tem fechamento por arraste vertical para cima, animação de 180 ms, botão próprio de 48 pontos, fundo e Voltar. Movimento reduzido desativa a animação. O vídeo inline retorna à miniatura com o gesto. O player Android de arquivos privados também reconhece o arraste, ajustando o limiar pela densidade; parada do vídeo e remoção do arquivo temporário continuam no encerramento. O APK incorpora também a abertura de rotinas e treinos por toda a área dos cards.

Validação observada: quatro cenários de navegador, com toque real emulado pelo Chromium, nos dois temas e tamanhos mobile/desktop; cobrem play/pause sobreposto, áudio desativado, movimentos curtos/laterais/para baixo, fechar por gesto, botão, movimento reduzido e mensagens de origem indevida. Os cenários usam API YouTube simulada. Um ensaio separado na rede real confirmou vídeo em reprodução, readyState 4, volume zero e muted. Typecheck, lint dos arquivos alterados e 21 testes unitários de execução/vídeo passaram. Build preview debug/release e AndroidTest, 20 testes Java e lint Android passaram (zero erros, 47 avisos). Não houve instalação ou ensaio de gesto em aparelho Android físico; a compilação de AndroidTest não equivale à execução da instrumentação.

O pacote br.com.coletivopindorama.tapago.capacitor e o certificado SHA-256 e91539811231a7792bcbbb05a05ba7a71a2588858c506a56386ebc470eb6b111 foram conferidos por aapt e apksigner. Instalar sobre Tá Pago · testes sem desinstalar. O APK ta-pago-testes-1.2.10.apk tem 13.838.848 bytes e SHA-256 07171becaf820d057e97d02bec5e4ddb6f20b266995714c2014086460f6aa7aa. Não foi necessário alterar API ou banco nesta revisão.

## Reprodução de vídeos na execução — 22/12/2026

A versão preview 1.2.12, código 10212, incorpora a limitação de players ativos aos cartões abertos e ao exercício selecionado em combinações, evitando a reprodução simultânea de vídeos ocultos. A interface continua preservando os campos dos cartões recolhidos. A alteração reduz uma possível fonte de sobrecarga na WebView; o comportamento em cada aparelho físico deve ser conferido após a instalação.

## Controles durante o carregamento — APK 1.2.13

A versão preview 1.2.13, código 10213, incorpora as correções recentes de execução e dos vídeos. Ao solicitar play, o controle central desaparece imediatamente, inclusive antes da confirmação de reprodução pelo YouTube ou pelo arquivo local. Pausa, término e bloqueio de autoplay continuam permitindo retomar pelo botão. O teste de navegador simula o estado de carregamento do YouTube antes de confirmar a reprodução, além dos cenários de toque, arquivos locais e exercícios recolhidos. A interface vem dentro do APK, portanto atualizar apenas o site não atualiza o aplicativo instalado. O pacote e a configuração de assinatura permanecem os mesmos.
