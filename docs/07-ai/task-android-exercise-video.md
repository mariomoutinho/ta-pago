---
{
  "id": "ta-pago.docs.07-ai.task-android-exercise-video",
  "title": "Alternativa nativa para vídeos de exercícios no Android",
  "status": "current",
  "owner": "mariomoutinho",
  "updated_at": "2026-12-08",
  "language": "pt-BR",
  "tags": ["07-ai", "android", "video"],
  "indexable": false,
  "sources": ["src/components/workouts/exercise-video.web.tsx", "src/features/native/capacitor.web.ts", "native-capacitor/android/app/src/main/java/br/com/coletivopindorama/tapago/ExerciseVideoDownload.java", "native-capacitor/android/app/src/main/java/br/com/coletivopindorama/tapago/ExerciseVideoPlayer.java"],
  "repository": "mariomoutinho/ta-pago",
  "branch": "main",
  "commit_sha": "aaa87fefa966c6c358fc82d3fe3deb418203baeb",
  "version": "1.1.0",
  "authority": "code",
  "audience": ["developer", "reviewer"],
  "sensitivity": "internal",
  "supersedes": [],
  "related_documents": ["ta-pago.docs.06-operations.capacitor-mobile-platform"],
  "framework_version": "Expo 57; Capacitor 8.6.3",
  "domain": "architecture"
}
---

# Alternativa nativa para vídeos de exercícios no Android

Atualização 1.2.5: o usuário confirmou no aparelho que Reproduzir pelo Android funciona e o player HTML apresenta erro. O fluxo padrão foi alterado para abrir diretamente o player Android, sem habilitação de áudio. O navegador também bloqueia o som dos arquivos enviados. Foram acrescentadas miniaturas nativas JPEG, extraídas com leitura parcial autenticada, limites de tamanho/requisições e cache em memória isolado por sessão. A prévia do aluno usa o vídeo como miniatura quando não há imagem cadastrada. Esta confirmação do usuário se refere à reprodução nativa da versão anterior; não deve ser descrita como teste físico da nova versão.

Arquivos adicionais: src/hooks/use-native-exercise-video.ts, src/components/workouts/native-video-thumbnail.tsx, exercise-media-preview.tsx, ExerciseVideoRanges.java e ExerciseVideoThumbnail.java. A instrumentação exerciseThumbnail testa a extração real pelo Android com fixture sintética, sem abrir a WebView. Os testes Java cobrem leitura parcial, cache, EOF, encerramento, respostas inválidas e bloqueio de redirecionamento. O teste de navegador tenta reativar áudio e verifica a restauração de volume zero.

Validação 1.2.5: 19 testes Java e 18 testes unitários de vídeo aprovados; TypeScript, ESLint, build web, compilação debug/release e lint Android aprovados. O teste de upload/reprodução silenciosa no Chrome passou. A instrumentação exerciseThumbnail retornou passed=true no emulador Android 17/API 37, comprovando geração de JPEG de até 240 × 180 pixels pela leitura parcial da fixture. Não foi executado ensaio físico da versão 1.2.5 nem consulta do arquivo privado relatado. O APK local de atualização é data/capacitor-release/ta-pago-testes-1.2.5.apk.

O usuário relatou que vídeos enviados funcionam no desktop, mas não em Tá Pago · testes, citando um exercício de mobilidade. O problema é no aplicativo; o desktop não constitui reprodução da falha. A sessão de teste aberta estava em localhost, sem o exercício informado, e não havia sessão autenticada no site publicado. A consulta privada foi autorizada pelo usuário, mas não obteve o arquivo. A integração Hostinger retornou ferramenta indisponível. Portanto, a causa específica e o codec do arquivo continuam desconhecidos.

A versão 1.2.4 adiciona uma alternativa Reproduzir pelo Android na janela dos vídeos privados enviados. O player MediaPlayer/VideoView recebe um arquivo temporário autenticado, em vez de depender exclusivamente da reprodução de streaming pela WebView. O caminho aceito é restrito a `/api/exercise-videos/<owner>/<id>.mp4` no servidor configurado. Não se criam URLs públicas, não se repassam tokens ao JavaScript e não se muda a autorização do backend. O download bloqueia redirecionamento, limita 25 MB, verifica resposta/tamanho e remove o temporário em falha ou fechamento. O player inicia sem som e permite som, pausa, avanço e fechamento. Há mensagens específicas para sessão expirada, acesso indisponível, download incompleto e falha de reprodução. Não há transcodificação; arquivos com codec incompatível ainda precisam de versão compatível.

Arquivos: ExerciseVideoDownload.java, ExerciseVideoPlayer.java, NativeApi.java, TaPagoPlatformPlugin.java, exercise-video.web.tsx e capacitor.web.ts; versão em app/build.gradle; testes Java e ação exerciseVideo na instrumentação e no roteiro test-android.mjs; fixture MP4 sintética em androidTest/assets. O restante do player web e o fluxo YouTube permanecem disponíveis. Nenhum cadastro ou treino foi alterado.

Validações: typecheck e ESLint dos arquivos TypeScript aprovados; 17 testes de vídeo web aprovados; regressão de upload/reprodução MP4 no Chrome aprovada; três novos testes Java aprovados, além da suíte existente; build debug/release e lint Android aprovados com Gradle 8.14.3 do cache. O wrapper local preexistente apontava para Gradle 9.7.1 com checksum de outra distribuição; foi preservado. O checksum oficial da versão 9.7.1 foi consultado apenas para diagnosticar a divergência, sem aceitar o hash divergente ou editar o wrapper.

Os dois ensaios no emulador Android 17/API 37 terminaram com Process crashed; o primeiro exibiu travamento da System UI. Após inicialização limpa, `dumpsys activity exit-info` registrou LOW_MEMORY no processo de testes. A máquina tinha aproximadamente 650 MB livres, com 8 GB totais, durante esse ensaio. Isso não comprova reprodução do vídeo nem permite atribuir a falha ao novo player. A execução no emulador fica inconclusiva e não equivale a teste em aparelho físico ou com o arquivo relatado.

Fechar a janela durante o carregamento cancela a abertura futura do player. O arquivo é removido ao terminar o download cancelado. O APK 1.2.4 e o anterior 1.2.3 tiveram o certificado de assinatura conferido com apksigner: os SHA-256 públicos dos certificados são iguais. O APK continua sendo candidato de testes, sem confirmação de reprodução no aparelho do usuário.

Catálogos de código/conhecimento reconstruídos e conferidos. docs:validate aprovado; docs:test 32/34 e code:test 17/20 mantêm falhas anteriores de symlink/proveniência no Windows. Logs locais: data/android-video-*.log. APK local: data/capacitor-release/ta-pago-capacitor-preview-1.2.4.apk, com arquivo SHA-256. A assinatura e o identificador do pacote de testes são mantidos. Instalação deve atualizar o pacote existente, sem desinstalar ou limpar dados. Não houve deploy do site nem modificação de dados de produção.
