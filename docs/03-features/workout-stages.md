---
{
  "id": "ta-pago.docs.03-features.workout-stages",
  "title": "Etapas do treino e preparação individual do aluno",
  "status": "current",
  "owner": "mariomoutinho",
  "updated_at": "2026-12-08",
  "language": "pt-BR",
  "tags": ["03-features", "workouts", "student"],
  "indexable": true,
  "sources": ["shared/workout-stages.ts", "shared/workouts.ts", "shared/training-methods.ts", "prisma/schema.prisma", "prisma/migrations/20261208180000_workout_stage/migration.sql", "backend-php/migrations/20261208_workout_stage.sql", "backend-php/src/TrainingMethods.php", "src/components/workouts/workout-editor.tsx", "src/components/workouts/method-configurator.tsx", "src/components/workouts/workout-exercise-list.tsx", "src/components/workouts/student-workout-stages.tsx", "src/components/workouts/student-progress.tsx", "src/components/workouts/prepared-workouts.tsx", "src/components/workouts/plan-form.tsx", "tests/personal/workout-stages.test.ts", "tests/personal/browser/preparation.spec.ts", "backend-php/tests/plan-lifecycle.php"],
  "repository": "mariomoutinho/ta-pago",
  "branch": "main",
  "commit_sha": "aaa87fefa966c6c358fc82d3fe3deb418203baeb",
  "version": "1.1.0",
  "authority": "code",
  "audience": ["developer", "teacher", "student", "reviewer"],
  "sensitivity": "internal",
  "supersedes": [],
  "related_documents": ["ta-pago.docs.03-features.workouts", "ta-pago.docs.03-features.student-training-sessions", "ta-pago.docs.design-system"],
  "framework_version": "Expo 57",
  "domain": "workouts"
}
---

# Etapas do treino e preparação individual do aluno

## Dados e compatibilidade observada

A prescrição possui stage opcional: preparation, warmup ou main. Ausência ou null mantém o exercício no treino principal. Etapa e método são independentes; nome, categoria e quantidade de exercícios não classificam a etapa. O campo fica em WorkoutExercise para prescrições individuais e no JSON já existente dos modelos do catálogo. As migrações SQLite e MySQL acrescentam somente a coluna nullable, sem reclassificar ou remover registros. schema.sql é destinado à instalação nova, não à atualização de produção.

Todos os participantes de um grupo devem ter a mesma etapa. moveToStage move o bloco inteiro mesmo quando apenas um participante está selecionado; organizeStages conserva a ordem relativa dos blocos, apresentando preparação/aquecimento antes do principal. IDs, prescrições e configurações do método são preservados. A reordenação existente funciona dentro da seção; transferência entre seções usa a ação explícita Mover para etapa.

## Editor profissional

WorkoutEditor oferece Adicionar preparação, Adicionar aquecimento e a adição usual ao principal. O contexto preenche stage e o formulário permite revisar a escolha. Combinações têm uma etapa comum em MethodConfigurator e conservam as prescrições internas, editáveis com SeriesEditor. Exercícios individuais usam StageChoices em PrescriptionForm. A lista profissional apresenta os títulos das seções e mantém seleção, menus e reordenação.

Para modelos e planos já persistidos, operações da lista confirmadas pelo editor salvam a prescrição completa através dos endpoints existentes, com revisão otimista. O endpoint de ordem continua limitado à ordem. O estado principal só recebe a configuração após sucesso; em falha, o configurador conserva seus campos e permite repetir sem inserir membros duplicados. O estado de processamento e os erros permanecem visíveis; o sucesso respeita as preferências de confirmação do editor. Formulários de criação ainda exigem salvar o novo treino/plano.

## Métodos e execução

Bi-set exige dois participantes; tri-set, três; circuito, pelo menos três. Esses requisitos validam o método explicitamente escolhido, sem substituí-lo. Combinação livre é um método explícito free, com pelo menos dois participantes, intervalo interno configurável, descanso entre séries e séries individuais que podem ser diferentes. O campo sets da configuração permanece como referência; as quantidades efetivamente executadas na combinação livre vêm das prescrições individuais. A sincronização de séries existente é opcional e exige confirmação.

Métodos tipados usam as regras de shared/training-methods.ts e a implementação PHP equivalente. Bi-set e tri-set têm intervalo interno zero; circuito usa internalRestSeconds entre participantes e restSeconds entre séries completas. Não há descanso adicional automático ao final da última série combinada. Combinação livre percorre os participantes ainda pendentes de cada série, com os intervalos explícitos da configuração. Grupos antigos sem configuração conservam a política anterior: ordem individual e descanso após a sequência quando houver outra série. Zero é preservado e não cria cronômetro nem alarme.

No treino principal, groupCompletionMode determina a marcação. Grupo como um exercício (together) com intervalo interno zero apresenta um único controle no cabeçalho; um toque percorre os participantes pendentes da série e inicia somente o descanso final. A confirmação usa os comandos individuais versionados e idempotentes existentes, em sequência, com bloqueio durante a operação. Em falha parcial, preserva o que foi confirmado e mantém o comando pendente para reenvio; não repete os participantes já registrados. A escolha individual mantém controles separados. Preparação/aquecimento e circuitos com intervalo interno positivo usam marcação individual. Bi-set sem escolha explícita conserva o padrão conjunto compatível dos grupos antigos.

Mobilidade do tipo repetitions-time pode ser prescrita somente por tempo, com duração positiva e repetições vazias. Os demais tipos que exigem repetições mantêm essa exigência. O frontend e o PHP validam essa regra.

## Bloco do aluno

StudentWorkoutStages separa os itens por stage, exibindo Preparação / Aquecimento somente quando há itens explícitos nessa etapa. O bloco usa chama, borda e halo discretos com tokens do tema, subtítulo, lista compacta e indicador de progresso por combinação. Cada linha possui posição, nome, repetições/tempo, vídeo real quando disponível e controle individual. Estado concluído e espera de intervalo vêm do progresso confirmado da sessão. Grupos diferentes têm indicadores distintos.

Treino principal apresenta seu título e divisor mesmo quando não existe preparação. Combinações têm borda laranja, ícone de grupo e indicação da política de marcação, distinguindo-as dos exercícios avulsos. A conclusão dos cards e contadores volta a usar primaryAction/onPrimary em laranja; o progresso da preparação usa accent/accentSoft, sem o indicador verde introduzido na revisão anterior. Etapas antigas sem classificação explícita continuam no principal, sem inferência por nome ou categoria.

Iniciar preparação chama o mecanismo existente de início ou retomada, sem registrar séries automaticamente, e abre o primeiro pendente. A visão expandida reutiliza StudentPrescription e ExerciseCombinationCarousel; retornar à lista não remove o progresso. Lista, carrossel e resumo consomem os mesmos registros de useStudentProgress. O bloco pode ser recolhido após conclusão e reaberto para consultar ou desfazer. Desfazer usa as regras anteriores do servidor, conservando os demais registros e atualizando a conclusão da etapa. A preparação não bloqueia obrigatoriamente o treino principal.

Cronômetros de execução, descanso, pausa, recuperação do aplicativo, fila de comandos, armazenamento, áudio e alarmes nativos continuam na infraestrutura existente. Não foi introduzido um segundo motor de execução. Marcações com intervalo zero não agendam descanso. O término do tempo prescrito continua exigindo registro manual da série.

## Sincronização e sessão em andamento

Salvar um modelo do catálogo altera somente esse modelo. Copiar um modelo conserva etapa e método; prescrições anteriormente copiadas continuam independentes. PlanForm salva a prescrição individual e substitui seus exercícios pelos dados confirmados pelo servidor, incluindo IDs das novas ocorrências. A leitura do aluno mantém a recuperação ao focar/retornar ao aplicativo.

O snapshot existente da sessão não é sobrescrito por alterações do professor. A política de conflito por revisão continua explícita: comandos incompatíveis retornam 409, preservando o progresso. Não existe migração silenciosa dos registros para uma prescrição diferente.

## Validação

Testes de domínio cobrem etapa padrão, movimentação do grupo, cópia, tempo sem repetições, séries distintas na combinação livre e preservação do método e do zero. Playwright utiliza contas e prescrições sintéticas para editar bi-set em circuito, recarregar, recuperar 15 segundos, copiar ao aluno, conferir descanso, lidar com falha de rede, adicionar preparação/aquecimento, mover etapas e confirmar marcações individuais nos dois temas. O ensaio PHP/MySQL verifica a migração sem perda, leitura do aluno, execução de seis registros em circuito e preservação do snapshot. Resultados e capturas estão registrados no relatório de entrega da tarefa.
