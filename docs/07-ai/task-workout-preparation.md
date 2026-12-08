---
{
  "id": "ta-pago.docs.07-ai.task-workout-preparation",
  "title": "Entrega da correção de métodos e preparação do treino",
  "status": "current",
  "owner": "mariomoutinho",
  "updated_at": "2026-12-08",
  "language": "pt-BR",
  "tags": ["07-ai", "workouts", "testing"],
  "indexable": false,
  "sources": ["docs/03-features/workout-stages.md", "shared/workout-stages.ts", "shared/training-methods.ts", "src/components/workouts/workout-editor.tsx", "src/components/workouts/method-configurator.tsx", "src/components/workouts/student-workout-stages.tsx", "tests/personal/browser/preparation.spec.ts", "tests/personal/workout-stages.test.ts", "backend-php/tests/plan-lifecycle.php"],
  "repository": "mariomoutinho/ta-pago",
  "branch": "main",
  "commit_sha": "aaa87fefa966c6c358fc82d3fe3deb418203baeb",
  "version": "1.1.0",
  "authority": "code",
  "audience": ["developer", "reviewer"],
  "sensitivity": "internal",
  "supersedes": [],
  "related_documents": ["ta-pago.docs.03-features.workout-stages", "ta-pago.docs.07-ai.task-student-execution-carousel"],
  "framework_version": "Expo 57",
  "domain": "workouts"
}
---

# Entrega da correção de métodos e preparação do treino

## Objetivo e estado inicial

Implementar o pedido anexado de 08/12/2026, com correção funcional dos métodos e bloco de Preparação / Aquecimento conforme referência mobile. Branch feat/capacitor-mobile-platform; HEAD inicial 202410f1abc23c610af77e6353f3a84b64eb8302. Mudanças Gradle, PDFs, planilha e APKs preexistentes ficaram fora do escopo. Contratos operacionais, README, identidade visual e documentação exata Expo 57 foram consultados antes da edição. knowledge:context retornou INVALID_EVIDENCE ao confrontar trecho documental com sua fonte; não foi utilizado o modo pago nem alterada a camada RAG.

## Causas identificadas e reprodução

1. Em WorkoutEditor, changeList gravava operações combine/edit somente no rascunho. O botão Salvar combinação encerrava o configurador sem chamar o backend; recarregar antes de Salvar treino perdia a alteração. Persistir a ordem não solucionava esse problema, pois seu endpoint envia apenas IDs.
2. methodErrors e TrainingMethods.php recusavam intervalo interno positivo quando groupCompletionMode antigo era together. Assim, trocar um bi-set com esse metadado para circuito mantinha o salvamento bloqueado. Essa restrição deixou de corresponder à execução, já individual desde a revisão anterior.
3. Não foi encontrada inferência pelo número de membros sobrescrevendo um método salvo. Existia o padrão bi-set ao abrir um grupo sem método no configurador; esse grupo agora abre como combinação livre. Quantidades incompatíveis continuam gerando validação explícita (circuito exige pelo menos três participantes).
4. O teste novo de falha 503 e repetição revelou duplicação do participante recém-adicionado, se o treino principal recebesse a mudança antes da confirmação. A atualização do estado foi transferida para depois do sucesso; o configurador mantém os campos em caso de falha.
5. O seletor Choices mostrava visualmente o método correto após reabrir, mas faltava aria-checked no DOM web. Foi acrescentado o atributo explícito, mantendo o estado acessível coerente com a seleção real.

O cenário automatizado cria um bi-set, muda para circuito, acrescenta o terceiro participante, configura 15 s, reproduz uma falha de rede, repete o salvamento e recarrega. Confere método e intervalo pela API e pelo editor reaberto, copia ao aluno e registra o primeiro participante com descanso de 15 s. Depois troca o catálogo para tri-set e verifica que a prescrição copiada continua circuito. O teste passou.

## Implementação e arquivos

Os detalhes observados estão em [Etapas do treino](../03-features/workout-stages.md). Principais mudanças:

- shared/workouts.ts e shared/training-methods.ts: stage, método free, compatibilidade com metadados antigos, validações e execução compartilhada; shared/workout-stages.ts: ordenação estável e movimentação de blocos.
- Prisma/schema e migração 20261208180000_workout_stage: coluna TEXT nullable. Migração MySQL 20261208_workout_stage.sql: LONGTEXT nullable; modelos, contratos e schema de instalação PHP regenerados.
- MethodConfigurator, WorkoutEditor, PreparedWorkoutForm e PlanForm: etapa, prescrições internas, salvamento completo com revisão, erro preservado, confirmação e estado de processamento. Nenhuma chamada ao endpoint de ordem tenta salvar método ou intervalo.
- WorkoutExerciseList, PrescriptionForm e StageChoices: seções, adição contextual, movimentação explícita de bloco ou seleção e manutenção da reordenação dentro da seção.
- StudentWorkoutStages, StudentExerciseList e useStudentProgress: resumo de preparação, controles individuais, carrossel reutilizado, início/retomada pelo mecanismo anterior, progresso confirmado, desfazer e separação do principal.
- ExerciseMediaPreview e SetCounter: variante compacta reutilizável para vídeo e marcação na lista. Tokens e navegação existentes foram preservados.
- TrainingMethods.php e Workouts.php: paridade das regras de método e mobilidade somente por tempo.
- Novos testes workout-stages.test.ts e preparation.spec.ts, atualização de training-methods.test.ts e ampliação de plan-lifecycle.php.

Não houve atualização do banco de produção. A migração é incremental, sem exclusões; o ensaio usa banco sintético e compara todas as prescrições antes/depois. Não aplicar schema.sql sobre uma instalação existente.

## Sincronização e integridade

O salvamento individual mantém a revisão otimista do plano e recebe os exercícios confirmados pelo servidor. A leitura do aluno utiliza a recuperação existente ao focar/retornar. Modelos e cópias permanecem independentes. A sessão continua usando o snapshot existente; alterações de prescrição não o sobrescrevem e comandos com revisão conflitante retornam 409. Os testes conferem igualdade do snapshot e preservação do progresso.

Lista compacta e detalhes usam a mesma função de marcação, fila, versões e estado da sessão. Não existe comando geral de conclusão. Zero não cria descanso. Circuito aplica intervalo interno e descanso entre séries sem descanso final redundante; bi-set e tri-set conservam a sequência sem descanso intermediário. Combinação livre respeita séries individuais, ordem e intervalos explícitos. O cronômetro auxiliar de tempo, descanso e alarmes continuam separados na infraestrutura anterior.

## Validação executada

- personal:test: 294 testes aprovados em 47 arquivos.
- php:plan-test com PHP 8.3 e MySQL sintético: 95 verificações aprovadas, incluindo migração de etapa, método persistido, seis registros individuais, cinco descansos esperados e snapshot preservado.
- php:lint: 46 arquivos com sintaxe válida.
- Build web e teste de reabertura do circuito em Chrome aprovados. A preparação nos dois temas passou, incluindo quatro marcações, ausência de descanso zero, tempo, recarga, conclusão, recolhimento, desfazer e larguras 320/390/1280.

Typecheck do aplicativo e servidor, lint de todas as fontes alteradas e a matriz de 64 contrastes AA passaram. O build web passou; o pacote PHP local foi validado com 76 arquivos, extração/hashes do ZIP e oito testes de pacote aprovados. A exportação JavaScript/Hermes para web, Android e iOS passou, sem gerar ou instalar APK/IPA.

A regressão em Chrome passou com 21 cenários, cobrindo também o editor anterior, bi-set, tri-set, circuito, carrossel por teclado/toque, fila após falha, navegação inferior e marcação individual de mobilidade. Uma revisão posterior reforçou a referência dos exercícios já salvos após alteração de participantes: a reordenação continua persistindo sem exigir fechar/reabrir o editor. Os quatro cenários afetados do editor foram executados novamente e passaram; o cenário de circuito confere subir/descer após o salvamento completo.

docs:validate passou com 80 documentos. code:inventory e knowledge:build produziram 5435 entidades, 4147 relações e 9631 chunks consolidados; code:check e knowledge:check passaram. Exclusões de sensibilidade permaneceram limitadas aos três arquivos preexistentes de autenticação/credenciais. docs:test teve 32 aprovações e duas falhas de symlink EPERM no Windows. code:test teve 17 aprovações e três falhas preexistentes (duas de symlink, uma de proveniência Git). Esses testes auxiliares não foram declarados integralmente aprovados e seus scripts não foram alterados nesta tarefa.

## Capturas e limitações

Capturas reais com dados sintéticos ficam em data/preparation-before-light.png, preparation-before-dark.png, preparation-expanded-light.png, preparation-expanded-dark.png, preparation-partial-light.png, preparation-partial-dark.png, preparation-complete-light.png, preparation-complete-dark.png, preparation-light-320.png, preparation-dark-320.png, preparation-light-1280.png, preparation-dark-1280.png, preparation-teacher-circuit.png, preparation-teacher-reopened.png, preparation-teacher-sections.png e preparation-circuit-student.png. Estão fora do catálogo de conhecimento e não usam registros reais de alunos.

Sem execução física Android/iOS, tela bloqueada ou alarmes reais nesta tarefa. A política atual de conflito entre prescrição e sessão foi preservada; não há edição automática de snapshots em andamento. Transferência entre seções usa o menu Mover para etapa, enquanto o arraste permanece dentro da seção. Intervalos tipados continuam com valor comum entre participantes; não foi criado um editor de intervalos distintos por participante. Drop-set conserva as etapas e controles anteriores. A publicação automática em produção foi vedada pelo pedido anexado e não será executada nesta entrega.

## Correção após revisão do usuário

O usuário rejeitou o indicador verde, a perda do preenchimento laranja e a obrigatoriedade de marcar separadamente os integrantes do bi-set. Essa orientação substitui a regra anterior de controle exclusivamente individual no treino principal.

SetCounter e os cards concluídos voltaram a primaryAction/onPrimary, com preenchimento laranja e marca branca. Os indicadores da preparação usam accent/accentSoft. Treino principal passa a exibir título/divisor mesmo sem preparação; grupos têm borda laranja, ícone e indicação da política de marcação.

combinedExecutionControl aplica a configuração together do treino principal somente com intervalo interno zero. O contador do cabeçalho registra a série dos participantes pendentes com um toque; seus controles internos são indicadores de consulta. Preparação, aquecimento, opção individual e circuitos com intervalo positivo mantêm marcações separadas. Grupos antigos sem escolha explícita mantêm o padrão conjunto anterior. Não há reclassificação automática de etapas antigas por nome/categoria.

Os comandos continuam individuais no protocolo existente e são enviados sequencialmente com bloqueio do grupo. Uma falha interrompe a sequência, preservando o progresso confirmado e o comando idempotente para retentativa. Não há novo cronômetro ou gravação de banco independente. Os testes foram ajustados para distinguir o modo conjunto do modo individual escolhido explicitamente; um cenário novo reproduz falha no segundo participante, retenta e confere ausência de duplicação.

Validação desta correção: 12 testes de domínio aprovados; nove cenários de navegador aprovados nos dois temas, incluindo marcação conjunta, descanso único, falha parcial, modo individual explícito e preparação. Typecheck do aplicativo/servidor, lint das cinco fontes alteradas, build web, docs:validate, inventário e catálogos passaram. Os testes documentais continuam com 32/34 e os do extrator com 17/20 pelas mesmas falhas de Windows/proveniência anteriores. Não houve alteração do backend, banco ou registros existentes. Capturas conferidas: data/biset-restored-light.png, data/biset-restored-dark.png e data/biset-restored-retry.png. Esta correção será enviada por push normal; produção não foi atualizada automaticamente.
