---
{
  "id": "ta-pago.docs.03-features.student-training-sessions",
  "title": "Sessões, sequência de treinos e calendário particular do aluno",
  "status": "current",
  "owner": "mariomoutinho",
  "updated_at": "2026-12-09",
  "language": "pt-BR",
  "tags": ["03-features", "student", "workout"],
  "indexable": true,
  "sources": [
    "prisma/schema.prisma",
    "prisma/migrations/20261129210000_training_sessions/migration.sql",
    "prisma/migrations/20261129220000_session_pause_duration/migration.sql",
    "server/training-sessions.ts",
    "server/workouts.ts",
    "shared/training-session.ts",
    "backend-php/src/TrainingMethods.php",
    "tests/personal/workout-recommendation.test.ts",
    "tests/personal/calendar-workout.test.ts",
    "shared/student-execution.ts",
    "shared/workout-sessions.ts",
    "shared/workout-photo.ts",
    "src/app/treinos.tsx",
    "src/components/workouts/student-progress.tsx",
    "src/components/workouts/student-prescription.tsx",
    "src/components/personal/shell.tsx",
    "src/components/student/session-finalization.tsx",
    "src/components/student/home.tsx",
    "src/components/student/daily-sessions.tsx",
    "src/components/student/private-photo.tsx",
    "src/components/student/routine-action.tsx",
    "tests/personal/browser/daily-activities.spec.ts",
    "src/components/workouts/completion-dialog.tsx",
    "src/components/student/register-activity.tsx",
    "src/components/social/create-post.tsx",
    "src/components/student/activity-date-field.tsx",
    "src/components/student/edit-activity.tsx",
    "src/components/personal/ui.tsx",
    "src/features/personal/session-photo.ts",
    "src/features/personal/session-photo.web.ts",
    "src/features/personal/workout-photo.web.ts",
    "src/features/personal/browser-camera.web.ts",
    "tests/personal/browser/browser-camera.spec.ts",
    "backend-php/src/TrainingSessions.php",
    "backend-php/migrations/20261129_training_sessions.sql",
    "backend-php/migrations/20261129_session_pause_duration.sql",
    "server/scenarios/ronaldo-sessions.ts",
    "tests/personal/training-sessions.test.ts",
    "tests/personal/complete-remaining.test.ts",
    "tests/personal/browser/execution-carousel.spec.ts",
    "src/components/workouts/workout-window.tsx",
    "backend-php/tests/plan-lifecycle.php",
    "tests/personal/ronaldo-scenario.test.ts",
    "tests/personal/browser/training-session-calendar.spec.ts",
    "tests/personal/browser/session-ronaldo-local.spec.ts",
    "tests/personal/browser/calendar-day-modal.spec.ts",
    "backend-php/tests/activity-edit.php"
  ],
  "repository": "mariomoutinho/ta-pago",
  "branch": "main",
  "commit_sha": "aaa87fefa966c6c358fc82d3fe3deb418203baeb",
  "version": "1.13.0",
  "authority": "code",
  "audience": ["developer", "student", "reviewer"],
  "sensitivity": "internal",
  "supersedes": [],
  "related_documents": ["ta-pago.docs.03-features.student-rest-controls", "ta-pago.docs.03-features.student-load-evolution", "ta-pago.docs.03-features.personal-integration"],
  "framework_version": "Expo 57",
  "domain": "teacher-student"
}
---

# Sessões, sequência de treinos e calendário particular do aluno

## Card expandido no celular

Em larguras inferiores a 768 px, StudentPrescription omite a observação quando seu conteúdo completo é “Carga indicada no equipamento.” e não apresenta o campo opcional de repetições realizadas nem seu placeholder. A mudança vale para exercícios individuais e combinados na execução do aluno. As repetições prescritas, a edição da carga, as séries restantes, o descanso, os vídeos e outras orientações do professor permanecem disponíveis. A observação cadastrada não é apagada e a interface desktop conserva o campo opcional e a observação original. Não há alteração de registros históricos ou do contrato da API.

## Progresso fixo durante a execução

Na execução, o percentual de conclusão, a barra laranja e o total de séries realizadas permanecem acima da área rolável, logo abaixo do cabeçalho do aplicativo. PageTopBar insere esse resumo fora do ScrollView de Page e reserva sua altura no layout, respeitando a safe area e os temas. Os exercícios rolam abaixo dele; mensagens, controles de pausa e finalização permanecem no conteúdo. O resumo acompanha a atualização das séries e deixa de aparecer ao sair da execução. O APK de testes 1.2.6 inclui essa alteração; a atualização exige instalar o novo binário.

## Marcar todas as séries ao final

O aluno pode usar a ficha apenas para consultar os exercícios e, ao terminar, escolher Marcar tudo e finalizar no rodapé, depois dos feedbacks. O botão inicia a sessão quando necessário e envia uma única operação complete-remaining, sem percorrer requisições por série ou iniciar descansos. A tela de finalização existente permanece responsável por foto, comentário e confirmação final do registro.

O endpoint autenticado POST /me/training-sessions/:id/complete-remaining recebe a revisão da prescrição, verifica conta/vínculo e preserva o snapshot. Completa todos os totais prescritos da sessão, incluindo preparação, combinações e drop-set. Preserva séries e amostras já registradas; confirma uma eventual série pendente usando sua carga/repetições existentes e deixa null nas amostras das demais séries, sem inventar valores realizados. Remove descansos e etapas intermediárias, atualiza as versões e deixa a sessão em AWAITING_FINALIZATION. Sessões pausadas contabilizam a pausa antes dessa transição. Repetir a operação não duplica séries, e finalizar novamente mantém uma única WorkoutCompletion.

O frontend bloqueia novas marcações enquanto envia a operação e cancela o alarme pendente. Em falha, mostra o erro no rodapé e permite tentar novamente; o estado e o alarme anteriores são reconciliados pela infraestrutura existente. Sessão ativa de outro treino, alteração da revisão ou vínculo encerrado não são contornados pelo botão. Não há publicação automática no feed nem finalização silenciosa: o aluno confirma na tela de finalização. O comando não altera a prescrição, não exige migração de banco e tem implementações equivalentes em TypeScript/SQLite e PHP/MySQL.

## Persistência e invariantes observadas

TrainingSession representa uma ocorrência da prescrição reutilizável Workout. Tem ID próprio, conta proprietária, treino/rotina de origem, revisão, prescrição congelada, progresso por exercício, data local de início, instantes UTC, pausas, comentário e estado. Atividades complementares usam a mesma entidade com workoutId/planId nulos e uma modalidade validada; não precisam de séries ou cargas.

activeKey é único e recebe a conta somente enquanto a sessão permanece aberta. Isso impede duas sessões ativas da mesma conta. requestId é único por conta para repetir o início ou registro de atividade sem duplicar a ocorrência. Abrir uma prescrição sem progresso anterior não cria uma sessão. Iniciar treino é obrigatório antes dos comandos de série. Sessões em andamento podem atravessar dias sem zerar o progresso.

| Estado | Comportamento |
| --- | --- |
| Sem sessão | Prescrição consultável, progresso zero, Iniciar treino; contadores desabilitados |
| IN_PROGRESS | Contadores e intervalos habilitados; Pausar treino e Encerrar treino |
| PAUSED | Progresso preservado, cronômetros da sessão suspensos, Continuar treino |
| AWAITING_FINALIZATION | Séries confirmadas em 100%; ainda não conta no calendário ou sequência |
| COMPLETED | Finalização persistida; fotografia continua opcional e pode ser reenviada separadamente |
| ABANDONED | Preserva o registro da ocorrência; não conta como conclusão nem avança a sequência |

Pausar a sessão preserva também o restante do intervalo, distinguindo intervalos já pausados manualmente daqueles suspensos pela sessão. Retomar a sessão só reativa os intervalos suspensos por ela. Pausar um intervalo isolado não pausa a duração da sessão. O tempo acumulado das pausas da sessão usa segundos, permitindo pausas de semanas/meses sem exceder o limite de milissegundos em Int32; os intervalos individuais mantêm precisão em milissegundos.

Finalizar valida todas as séries e a ausência de pending, calcula duração sem pausas da sessão, cria WorkoutCompletion com sessionId único, cargas e snapshot, associa feedback por completionId e atualiza a sequência na mesma transação. A finalização repetida devolve a mesma sessão sem incrementar históricos. Uma nova execução da mesma prescrição, inclusive no mesmo dia, recebe outro ID e progresso zero.

Após Finalizar treino confirmar o salvamento e concluir os uploads selecionados, a execução retorna automaticamente à tela inicial com router.replace('/'). O calendário e o próximo treino são consultados novamente ao receber foco; a sinalização ao professor vinculado continua no fluxo de finalização do servidor. Erros ao finalizar ou enviar fotos mantêm a tela e permitem tentar novamente sem duplicar a conclusão. O compartilhamento opcional com grupo permanece disponível no histórico da sessão, usando o completionId daquela ocorrência.

Os comandos trazem sessionId, revisão, versão e operationId. A conta autenticada e os relacionamentos são validados no servidor. Contagens e amostras não são aceitas diretamente do cliente. A prescrição congelada preserva nomes, séries e orientações da ocorrência; alterações do professor durante uma sessão impedem novos comandos com revisão antiga e permitem encerrá-la explicitamente. Uma sessão pendente não é descartada silenciosamente.

O progresso diário anterior, quando válido e ainda não concluído, pode ser adotado numa sessão individual sem perder séries ou intervalo. Como o início real não era registrado, a adoção marca legacyStartUnknown e não inventa horário inicial ou duração. Registros históricos anteriores continuam disponíveis; não são reconstruídos a partir da prescrição atual.

## Treino sugerido pela realização mais antiga

Workout já possui orderIndex. A sugestão usa IDs estáveis; orderIndex e ID definem o desempate, sem interpretar letras ou dias da semana. Cada WorkoutPlan pertence a um único Student: sequenceState nesse plano já está isolado por vínculo e rotina, inclusive entre professores da mesma conta.

Desde 09/12/2026, recommendWorkout e TrainingMethods::recommendWorkout priorizam os treinos nunca realizados; quando todos possuem histórico, sugerem aquele cuja última realização é mais antiga. A data local realizada é comparada primeiro; no mesmo dia, usa-se endedAt ou startedAt da sessão, com createdAt da conclusão como fallback para legado. Empates usam a ordem atual da rotina. Não se interpreta a letra do treino nem a data em que a publicação chegou ao feed. C → B → C mantém A pendente; concluir A em seguida sugere B. Em ABCD, D é sugerido se sua última realização antecede as de A, B e C.

reconcileSequence recalcula a sugestão a partir das conclusões válidas dos treinos disponíveis na rotina, sem confiar no ponteiro antigo ou ignorar registros fora de ordem. Inclui conclusões legadas sem sessão e conclusões vinculadas a sessões COMPLETED, excluindo datas futuras, treinos removidos e sessões incompletas/abandonadas. As consultas usam o dia de referência de America/Sao_Paulo. Inserção retroativa, edição de data e exclusão passam a considerar novamente a última realização real de cada treino. IDs duplicados não aumentam a cobertura; atividades complementares sem vínculo à rotina não mudam sua sugestão. Nenhuma migração ou alteração de histórico é necessária para corrigir caches existentes na próxima leitura.

sequenceState conserva nextWorkoutId, processed, cycles e lastAdvancedOn por compatibilidade. Eles são derivados do histórico: cycles é a menor quantidade de conclusões entre os treinos atuais e lastAdvancedOn é a data mais recente de conclusão da rotina. A lista de IDs é informativa e não limita a reconciliação. O custo da leitura e dessa lista cresce com as conclusões da rotina. A conclusão e reconciliação usam a mesma transação; SQLite serializa as escritas locais e PHP bloqueia conta/plano com FOR UPDATE.

Plano novo começa no primeiro treino; rotinas não misturam históricos. Passagem dos dias não muda a sugestão sem nova realização. Treinos adicionados sem histórico recebem prioridade e a reordenação só desempata datas/horários iguais. Uma sessão em andamento mantém a opção Continuar. A área inicial preserva as pendências por dia: após qualquer conclusão válida da rotina hoje, advancedToday oculta seu card até o dia seguinte; as outras rotinas continuam disponíveis. Histórico, calendário e escolha manual dos treinos são preservados. A regra é executada no servidor para navegador e aplicativo.

## Datas, calendário e histórico

Arquivar ou excluir uma rotina a oculta das listas do aluno e encerra suas sessões ainda abertas, preservando o progresso registrado. Atividades já concluídas, fotografias, publicações, contagens do calendário e estatísticas não são excluídas por essa ação profissional. A exclusão lógica da rotina mantém as relações históricas; recomendações e execução não oferecem rotinas arquivadas ou excluídas.

O registro manual pelo calendário utiliza o mesmo CreatePostForm da publicação no feed, dentro da janela Registrar atividade. Destinos, descrição, data, horário, duração e foto opcional são definidos antes de salvar. O aluno pode publicar no feed, guardar no calendário ou fazer ambos sem passar por uma etapa posterior de fotografias. A descrição das novas atividades salvas no calendário também fica no histórico como observação. O dia selecionado é preservado; sucesso fecha o registro e atualiza as contagens. POST social/posts centraliza a gravação e o reenvio idempotente; não gera WorkoutCompletion nem avança a sequência prescrita.

A referência diária é a data local de início em America/Sao_Paulo. Instantes são UTC. Uma sessão iniciada às 23h30 continua no mesmo dia do calendário após terminar de madrugada. Conclusões antigas preservam completedOn e horários desconhecidos continuam explicitamente ausentes. Atividades complementares informam início e duração; o servidor rejeita término futuro.

Registrar atividade apresenta a data em DD/MM/AAAA e abre um calendário ao tocar no campo, sem exigir digitação. Cada novo registro começa com o dia atual de America/Sao_Paulo selecionado. O calendário usa meses e dias da semana em português, permite navegar entre meses e retornar a Hoje, mantém a seleção ao reabrir e acompanha os temas claro e escuro. A data enviada ao servidor conserva o formato interno ISO e o horário informado.

Na tela inicial, tocar em um dia sem atividades abre Registrar atividade com aquela data preenchida, inclusive ao navegar entre meses. Dias com atividades continuam abrindo o histórico. O botão Registrar atividade inicia um registro com a data atual. Abrir ou cancelar o formulário não cria uma atividade; o salvamento mantém a validação do servidor, inclusive a rejeição de término futuro.

A lista do dia selecionado aparece na janela central Atividades do dia, sobre o calendário, e oferece Registrar mais atividades com a mesma data preenchida. Tocar fora fecha a janela; tocar no conteúdo mantém a janela aberta. Depois de salvar, a contagem do calendário e a lista daquele dia são atualizadas, preservando as ocorrências anteriores.

DailySessions reutiliza Dialog com apresentação activities: contorno e halo alaranjados discretos, cabeçalho com halteres, data e quantidade dinâmicas, área interna rolável e ação primária fixa no rodapé. Os cards completos são acionáveis e usam fotografia circular autenticada ou ícone da modalidade, divisória laranja, nome secundário quando disponível, horário e duração, check vetorial apenas para sessões concluídas ou conclusões legadas e ChevronRight dentro de um controle visual arredondado. Fotografias com falha de carregamento usam o mesmo ícone substituto. Os tokens semânticos adaptam superfícies, texto e controles aos temas claro e escuro, inclusive com o modal aberto. Safe areas e largura máxima de 420 pontos mantêm margens em telas pequenas; cabeçalho e ação ficam fora da rolagem. A apresentação preserva onRequestClose do Modal para voltar no Android e o fechamento pelo fundo. Não altera endpoints, persistência, registro, compartilhamento ou exclusão.

Consultar uma atividade abre seus detalhes na mesma camada modal, com Editar atividade e Adicionar fotografia. Atividades complementares permitem corrigir nome, modalidade, data, horário, duração e observações; o servidor recalcula conclusão e data local, valida duração e rejeita término futuro. Treinos vinculados à prescrição permitem corrigir nome e observações, preservando data, duração, séries, cargas, feedbacks anteriores e sequência. PUT training-sessions/{id} exige atividade concluída da própria conta, valida uma lista estrita de campos e não cria outra ocorrência. Edições com falha permanecem no formulário para nova tentativa.

Registros antigos sem TrainingSession podem receber fotografias e correções por POST training-sessions/from-completion/{id}. A conversão ocorre apenas por ação explícita de editar ou adicionar foto, valida a propriedade, vincula a conclusão existente e é idempotente. Não cria outra conclusão, não altera snapshots/cargas/feedbacks, não avança a sequência e não inventa início ou duração. Leituras comuns do calendário não convertem registros. Fotografias continuam opcionais e vinculadas à conta proprietária.

GET workout-calendar delimita o mês e retorna contagem de sessões por data, até três links de miniatura e total de fotos. Soma sessões COMPLETED e conclusões legadas sem sessionId, sem contar duas vezes as ocorrências convertidas. O total mensal conta sessões, e o número complementar conta dias. Fotos, abandonos e sessões incompletas não são conclusões.

As consultas mensais não recuperam bytes de imagens ou todo o histórico. TrainingSession possui índice por conta/data/estado; WorkoutCompletion por treino/data. GET workout-calendar/day recebe uma data e busca apenas suas sessões concluídas, ordenadas por horário. A seleção abre os detalhes em uma janela central. A navegação entre meses limpa a seleção. Células vazias, futuras, dia atual e seleção têm estados distintos. Fotografias não substituem o fundo vermelho dos dias treinados.

GET training-sessions/{id} recupera a ocorrência pelo proprietário e usa o snapshot da conclusão. A página de Feedbacks conserva a mesma fonte WorkoutCompletion e agora apresenta metadados/fotografias da sessão quando existem. O gráfico e a planilha continuam lendo suas cargas confirmadas, em ordem de data e conclusão, incluindo execuções repetidas no mesmo dia. Repetições realizadas são opcionais, capturadas antes da marcação e congeladas por série; ausência permanece null, distinta da prescrição.

## Fotografias e privacidade

TrainingSessionPhoto guarda imagem JPEG reduzida e miniatura como bytes, vinculados à sessão, com exclusão em cascata. Não há base64 no calendário nem arquivos públicos. Base64 é usado apenas no transporte JSON existente; o servidor decodifica para BLOB. A escolha por BLOB mantém autorização, integridade e remoção transacional no SQLite e MySQL, sem um segundo serviço de armazenamento.

Na web, a galeria reutiliza DocumentPicker e a otimização já existente; a câmera usa ImagePicker quando suportada pelo navegador. No nativo, ImagePicker oferece galeria/câmera e ImageManipulator gera JPEG reduzido e miniatura central de 128 px. São módulos oficiais do SDK 57. A câmera pede permissão somente na ação correspondente. A configuração não solicita áudio.

O servidor verifica MIME/estrutura JPEG, tamanho, dimensões e limite de 12 imagens por sessão. Miniaturas têm limite de 256 px e 35 mil caracteres de transporte; imagens, 350 mil. O endpoint privado exige a sessão autenticada e não entrega bytes a outras contas. O calendário usa apenas a miniatura, com recorte circular e sobreposição contida na célula. O indicador adicional é omitido em telas estreitas; todas as imagens permanecem acessíveis no histórico.

Fotografias são privadas para a conta do aluno. Não se tornam publicações sociais ou anexos de grupo automaticamente. O mecanismo voluntário de compartilhamento de feedback com grupos permanece separado. Excluir a fotografia remove seus bytes e a miniatura, e atualiza o calendário. Uma falha no upload não reverte a conclusão: a tela mantém a tentativa com requestId estável, e o histórico permite novo envio sem finalizar a sessão outra vez.

## Migrações e cenário local

Aplicar 20261129210000_training_sessions e 20261129220000_session_pause_duration no SQLite após backup. As migrações acrescentam tabelas/colunas e substituem a unicidade diária de WorkoutCompletion por sessionId opcional único, preservando todas as linhas. Para MySQL, aplicar em ordem 20261129_training_sessions.sql e 20261129_session_pause_duration.sql; php:generate prepara instalações novas e não migra bases existentes. Nenhum ambiente remoto foi alterado por esta tarefa.

O complemento personal:seed:sessions exige confirmação do perfil local de testes, IDs explícitos, SQLite em data/ e NODE_ENV diferente de production. Faz backup antes da escrita. Reutiliza a rotina ABC e conclusões existentes, acrescentando vínculos opcionais sem mudar seus snapshots, cargas, datas ou IDs. Produz dias com 0/1/2/3/5 fotos, duas/três atividades, modalidades complementares e abandono. A opção --with-active prepara uma sessão fictícia pausada para continuar, somente quando não existe outra sessão ativa. IDs determinísticos impedem duplicação. A imagem tests/fixtures/training-session-photo.jpg é identificada visualmente como FICTÍCIO/FOTO DE TESTE; não representa fotografia enviada pelo aluno. Os demais estados de execução, repetição e ausência são exercitados nos testes isolados. A remoção do cenário ABC preserva planos que passaram a ter sessões individuais do aplicativo.

## Validação e capturas

training-sessions.test.ts cobre inicialização, antiguidade, ausência, abandono, fora de ordem, complemento, múltiplas sessões, deduplicação, reconciliação, legado, fuso, pausa e concorrência real de início/finalização. workout-recommendation.test.ts, calendar-workout.test.ts e a suíte PHP de rotinas verificam C → B → C → A, ABCD com D mais antigo, cache anterior, registros retroativos e desempates. ronaldo-scenario.test.ts verifica a preservação dos registros anteriores e a idempotência das fotos e atividades complementares. As regressões de cargas e intervalos usam o ciclo explícito da sessão.

training-session-calendar.spec.ts executa os fluxos reais nos temas claro e escuro, com 390 × 844 e conferência de largura em 320, 360, 390, 430, 768 e 1440 px. Produz capturas em data/student-session-{estado}-{tema}.png: home, calendar-no-photo, calendar-one-photo, calendar-two-photos, calendar-three-photos, selected-day, day-strength, day-multiple, routine-collapsed, routine-expanded, before-start, in-progress, rest, finalization, finalization-photo, home-updated e restart. As cinco capturas do calendário mostram os estados simultaneamente, sem simular fotos ausentes. O teste local adicional é somente leitura de execuções e remove a sessão temporária de autenticação ao terminar.

Logo, cabeçalho ALUNO, tipografia, ícones, temas, iluminação existente da rotina e navegação inferior foram preservados. Fotos fictícias são explicitamente identificadas. Controles de pelo menos 44 px e conteúdo variável podem exigir rolagem vertical; o rodapé permanece fora da área rolável. Feedback é expansível na finalização para manter a ação principal visível sem um formulário obrigatório extenso. As mensagens de conclusão aparecem somente depois da persistência.

A suíte Personal passou com 180 testes; a revisão funcional também aprovou 12 cenários de navegador, incluindo os dois temas e Ronaldo local. Tipos do aplicativo/servidor, build web, lint dos componentes alterados e 65 documentos passaram. O lint global permanece com 21 erros e 18 avisos fora dos componentes alterados; a inicialização da animação do diálogo reutilizado foi corrigida. docs:test aprovou 31/33 e code:test, 17/20; as falhas anteriores são permissões de symlink no Windows e um teste de proveniência. php:lint aprovou 31 arquivos, mas php:test para antes da integração porque o PHP 8.0.30 local não possui array_is_list. Lint sintático PHP não substitui ensaio em PHP 8.3+/MySQL. Câmera em aparelhos físicos, compilação nativa e CI remota não foram verificadas.

## Próximas verificações operacionais

Os fluxos descritos estão implementados nas fontes citadas. Permanecem para os ambientes correspondentes: ensaio integrado PHP 8.3+/MySQL, teste de câmera/galeria em aparelho físico, geração de novo binário nativo para incluir os módulos e implantação remota com backup/migração. Nenhum desses passos é presumido como concluído pelo build web local.

## Câmera no navegador

O diálogo oferece “Câmera do dispositivo” com as entradas de vídeo disponíveis, inclusive após falha da câmera padrão. A seleção solicita explicitamente aquele dispositivo e guarda a preferência somente no armazenamento local `tapago.camera-device`; nenhum identificador ou quadro é enviado à API. Se o dispositivo salvo não estiver mais disponível, volta ao padrão do navegador. “Trocar câmera” remove essa escolha e retoma a preferência frontal/traseira. A redução de resolução preserva a câmera explicitamente escolhida, sem voltar silenciosamente ao dispositivo padrão.

Em ensaio local de 01/12/2026, uma câmera virtual inativa retornou NotReadableError, enquanto a webcam física abriu a prévia em 1280 × 1280. A recuperação pelo seletor foi verificada com esses dispositivos reais; nenhum quadro foi salvo e os tracks foram encerrados ao cancelar. Isso não comprova qual câmera estava selecionada no perfil habitual do Chrome do usuário. A suíte com câmera virtual do Chrome aprovou 15 cenários, incluindo recuperação do dispositivo padrão inválido, preferência após recarga e câmera desconectada. A validação física foi somente de prévia, sem capturar ou publicar fotografia.

Se a abertura falhar por dispositivo ocupado ou restrições incompatíveis, o navegador tenta uma vez somente vídeo com configurações básicas. Persistindo a falha, o diálogo oferece “Tentar câmera novamente” e “Escolher fotografia”; a galeria só abre após essa escolha explícita e reutiliza o seletor existente. No editor social, “Escolher foto” e “Usar câmera” identificam as duas ações. Em 01/12/2026, passaram 13 cenários de câmera com dispositivo virtual e dois cenários integrados de publicação e calendário, nos temas claro e escuro, incluindo falha de câmera seguida de seleção de arquivo pelo seletor real Expo. A câmera física do usuário não foi capturada nesses testes.

“Usar câmera” abre um diálogo com prévia ao vivo e botão “Fotografar”, por `getUserMedia`, em vez de depender da indicação `capture` de um seletor de arquivos. Solicita somente vídeo, prefere a câmera traseira e permite trocar para a frontal. O diálogo acompanha os temas claro/escuro e permite cancelar pelo botão, Escape ou toque fora. A câmera é encerrada ao fotografar, cancelar, trocar de câmera, ocultar a página ou sair dela; uma permissão que chega após o cancelamento também tem seu stream encerrado.

A captura produz JPEG de até 1280 px e 350.000 caracteres, com miniatura de 128 × 128 px pelo fluxo compartilhado de fotografia da sessão. A imagem permanece local até o salvamento explícito já existente. Negação de permissão, câmera ausente ou ocupada têm mensagens em português e não abrem a galeria automaticamente. O acesso requer contexto seguro (HTTPS no site ou localhost para desenvolvimento), suporte do navegador e permissão do usuário. O APK identificado pelo agente `TaPagoAndroid/` mantém `launchCameraAsync` e a captura nativa corrigida na versão 1.1.3. “Adicionar foto” mantém o seletor existente.

Validação em 01/12/2026: dez cenários Playwright passaram em Chrome com dispositivo de vídeo virtual, usando a política CSP do site. Conferem captura, miniatura e limites, dois temas, troca de câmera, ausência de áudio, encerramento dos tracks, cancelamento por três caminhos, erros de dispositivo/permissão, permissão tardia, galeria e preservação da rota nativa do APK. Os seletores Expo são substituídos apenas no ensaio para observar o encaminhamento; o stream do navegador é real, fornecido pelo dispositivo virtual do Chrome. Isso não substitui a verificação em Safari ou em câmera de celular físico. Build web, tipos, lint das fontes alteradas e checagens documentais/dos catálogos passaram. Permanecem docs:test 31/33 e code:test 17/20 com as falhas preexistentes de symlink/proveniência; a busca local knowledge:context também retornou INVALID_EVIDENCE após regeneração, apesar de knowledge:check passar. Não houve alteração na camada RAG nesta tarefa.

### Leitura da captura devolvida pelo APK

O ramo Android da fotografia web usa diretamente `ImagePickerAsset.file`; se o arquivo não estiver disponível, reconstrói o Blob a partir do base64 já solicitado ao seletor. Não executa `fetch` da URI temporária `blob:`. A leitura anterior falhava com “Failed to fetch” sob a política `connect-src 'self'` do site, mesmo após a câmera retornar uma foto. A compressão compartilha `prepareWorkoutPhoto` com a galeria, preservando limite de 1280 px, JPEG até 350.000 caracteres e miniatura de 128 × 128 px. A política CSP e o binário Android permanecem os existentes; a correção é distribuída no bundle web.

O teste de regressão reproduziu a falha antes da correção, com arquivo de imagem sintético, identificação de APK e a CSP real do site. Os cenários corrigidos verificam as duas entradas (File/base64), ausência de chamadas fetch, miniatura e validade dos JPEGs pelo validador compartilhado do servidor. O resultado da captura permanece no formulário para o salvamento explícito da sessão.

Validação da correção: 12 cenários de câmera em navegador e seis testes da API de sessões passaram; o fluxo integrado de finalização, envio/reenvio de fotografia e leitura do histórico passou nos dois temas, em banco sintético isolado. O cenário escuro adicional usa o seletor real do Expo com identificação de APK e arquivo de câmera fornecido pelo Playwright; não é uma fotografia em aparelho físico. Build web, typecheck e lint dos dois módulos alterados passaram. A publicação mudou somente o bundle e index.html, com hashes remotos conferidos e API saudável, sem alterar banco ou sessões de login. Para receber a atualização no APK existente, basta fechá-lo pela lista de aplicativos recentes e reabri-lo.

Os metadados do seletor podem vir com dimensões zeradas quando sua prévia blob é bloqueada pela CSP. O APK valida tamanho/formato do arquivo e obtém as dimensões ao decodificar os bytes com createImageBitmap, em vez de rejeitar uma fotografia válida com base nesses metadados. A regressão File/base64 cobre também esse caso.
