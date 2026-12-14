---
{
  "id": "ta-pago.docs.03-features.student-rest-controls",
  "title": "Execução do aluno e controles de descanso",
  "status": "current",
  "owner": "mariomoutinho",
  "updated_at": "2026-12-14",
  "language": "pt-BR",
  "tags": [
    "03-features",
    "student",
    "workout"
  ],
  "indexable": true,
  "sources": [
    "src/app/treinos.tsx",
    "src/components/student/page-header.tsx",
    "src/components/workouts/workout-window.tsx",
    "src/components/workouts/student-progress.tsx",
    "src/components/workouts/student-exercise-list.tsx",
    "src/components/workouts/workout-guidance.tsx",
    "src/components/workouts/rest-controls.tsx",
    "src/components/workouts/set-counter.tsx",
    "src/components/workouts/student-prescription.tsx",
    "src/components/workouts/exercise-expansion.tsx",
    "src/components/workouts/completion-dialog.tsx",
    "src/components/workouts/rest-timer.tsx",
    "shared/student-execution.ts",
    "shared/training-methods.ts",
    "backend-php/src/TrainingMethods.php",
    "backend-php/generated/contracts.json",
    "tests/personal/biset-undo.test.ts",
    "tests/personal/browser/execution-carousel.spec.ts",
    "backend-php/tests/plan-lifecycle.php",
    "shared/workouts.ts",
    "shared/workout-execution.ts",
    "shared/load-evolution.ts",
    "shared/workout-sessions.ts",
    "server/workouts.ts",
    "server/app.ts",
    "backend-php/src/Workouts.php",
    "backend-php/src/App.php",
    "tests/personal/student-rest-controls.test.ts",
    "tests/personal/browser/student-rest-controls.spec.ts",
    "tests/personal/browser/ronaldo-abc.spec.ts",
    "tests/personal/browser/load-evolution.spec.ts",
    "tests/personal/browser/app.spec.ts",
    "docs/03-features/student-training-sessions.md",
    "server/training-sessions.ts",
    "backend-php/src/TrainingSessions.php"
  ],
  "repository": "mariomoutinho/ta-pago",
  "branch": "main",
  "commit_sha": "aaa87fefa966c6c358fc82d3fe3deb418203baeb",
  "version": "1.3.0",
  "authority": "code",
  "audience": [
    "developer",
    "student",
    "reviewer"
  ],
  "sensitivity": "internal",
  "supersedes": [],
  "related_documents": [
    "ta-pago.docs.03-features.student-load-evolution",
    "ta-pago.docs.03-features.personal-integration"
  ],
  "framework_version": "Expo 57",
  "domain": "teacher-student"
}
---

# Execução do aluno e controles de descanso

## Interface observada

A rota existente `/treinos?rotina={planId}&treino={workoutId}` apresenta uma única página dinâmica. O cabeçalho de conteúdo contém apenas seta e nome do treino. Foram retirados os títulos de navegação repetidos Meus treinos/Voltar aos treinos/Treinos dessa etapa. Cabeçalho institucional, logo, identificação ALUNO, temas, notificações e navegação inferior são os anteriores.

WorkoutGuidance reúne subtítulo e orientações reais da prescrição em um card fechado por padrão; não renderiza se ambos estiverem vazios. Ícone de documento, fundo vermelho translúcido, Toque para visualizar e seta identificam a ação. Abre no próprio fluxo, sem diálogo, com transição de altura CSS na web e LayoutAnimation no nativo. A expansão mostra integralmente os textos registrados pelo personal.

StudentExerciseList usa os blocos reais de exerciseBlocks. Cards inicialmente recolhidos apresentam nome, contador quadrado de 44 px e seta independente de 44 px. Expandir todos/Recolher todos controla os detalhes convencionais; título e seta não registram séries. A expansão convencional mantém StudentPrescription, informações, imagens, vídeos, campos de carga e Desfazer última série. Modalidades sem carga continuam sem campos de kg. O modo profissional mantém WorkoutExerciseList e seu cronômetro anterior.

Ao registrar uma série com descanso, apenas a área do cronômetro daquele card abre automaticamente. Os detalhes convencionais possuem estado independente. RestControls apresenta título de série ou transição, MM:SS centralizado, barra, Pausar/Retomar e Desfazer em uma linha. Retomar usa vermelho; pausa apresenta indicação vermelha translúcida e a mensagem de tempo preservado. A confirmação recolhe somente o cronômetro, sem apagar os detalhes ou estados dos outros exercícios.

## Confirmação de séries

O primeiro toque no contador inicia o descanso. Durante a contagem, inclusive pausada, o mesmo contador permanece habilitado: um segundo toque pula o descanso e confirma a série pendente. Não há botão separado Pular. Outros exercícios permanecem bloqueados; contadores conjuntos confirmam o participante com descanso pendente. As travas de requisição e o operationId preservam a confirmação única.

O comportamento anterior gravava a série no clique e compensava visualmente o contador durante o descanso. Essa compensação foi removida. O fluxo atual persiste uma marcação pendente, mantendo contador, progresso e amostras de carga confirmadas inalterados até finish.

| Ação | Resultado |
| --- | --- |
| start com descanso | Cria pending; não acrescenta série ou amostra confirmada |
| start sem descanso | Confirma imediatamente, sem cronômetro |
| pause | Guarda milissegundos restantes; mantém a marcação pendente |
| resume | Define novo deadline a partir do restante, sem reiniciar a duração |
| finish natural ou segundo toque no contador | Confirma uma série e sua amostra; remove pending |
| cancel / Desfazer | Cancela apenas a marcação pendente, sem alterar séries anteriores |
| undo / Desfazer última série | Reverte a última série confirmada daquele exercício e sua amostra |

### Desfazer a rodada do bi-set

No treino principal, bi-sets explícitos e pares legados com marcação conjunta apresentam um único botão Desfazer última série do bi-set, no card do grupo. Não é necessário navegar pelos participantes. A ação também atende bi-sets explícitos com marcação individual, sem modificar a escolha do professor para registrar as séries. Preparação e combinações livres individuais preservam seus controles por exercício.

A rodada mais recente é desfeita em uma única transação: quando ambos estão no mesmo número de séries, reverte uma série de cada; se a rodada está incompleta, reverte apenas os participantes adiantados. Durante o descanso desse bi-set, cancela a marcação pendente e reverte os participantes já confirmados na mesma rodada, preservando a rodada anterior. O descanso perde o controle individual Desfazer para manter somente o botão do grupo; outros controles continuam disponíveis. Descanso de outro exercício bloqueia a ação.

O comando undo recebe opcionalmente undoGroup, uma lista de dois IDs e suas versões. Express e PHP validam conta, sessão ativa, vínculo, prescrição/revisão, tipo do grupo e as versões dos dois participantes antes de gravar. Versões divergentes não alteram nenhum membro. operationId torna a repetição após perda da resposta idempotente; o estado e as amostras anteriores são preservados. O frontend guarda a operação pendente no mecanismo existente de recuperação, aplica groupProgress e volta ao primeiro exercício liberado. Desfazer a última rodada abre novamente a execução em vez de manter a finalização. Não há alteração de schema ou migração.

A carga é capturada do valor confirmado pelo aluno na data e assinatura válidas no momento de start. Alterar o campo enquanto há uma marcação pendente não muda retroativamente essa carga. Cancelar não adiciona amostras; desfazer uma série confirmada remove sua amostra. completionLoads mantém a regra de maior carga efetivamente confirmada; snapshot, gráficos, planilha, feedbacks, calendário e contagem de execuções usam os registros persistidos existentes.

O último exercício pendente não inicia uma transição desnecessária. As demais últimas séries usam o restSeconds do item para transição, com fallback ao descanso da linha; séries intermediárias usam o restSeconds da linha. O título muda para Descanso entre exercícios. Pular ou terminar essa transição confirma somente a série associada, sem acrescentar outra série. Blocos de mobilidade com zero segundos permanecem consecutivos, sem controles de descanso.

## Estado, tempo e persistência

transitionExecution, em shared/student-execution.ts, centraliza as transições puras no servidor Express. O backend PHP implementa o mesmo contrato e regras. O progresso e pending agora pertencem ao JSON progress da TrainingSession individual, com version e lastOperation. O intervalo contém ID da operação, linha, contagem pretendida, carga/repetições capturadas, duração, deadline, pausedMs e tipo. Consulte [sessões e calendário](student-training-sessions.md) para a migração aditiva, início explícito e múltiplas execuções diárias.

O relógio visual é calculado por deadline absoluto e relógio do servidor compensado no cliente; não acumula decrementos por tick. Pausado usa pausedMs, independente do tempo decorrido. O tick de 200 ms apenas atualiza a apresentação. Expiração e Pular chamam a mesma ação finish. Durante solicitações, o lock do hook bloqueia ações concorrentes. O token de finish é estável por marcação; version e lastOperation fornecem confirmação idempotente. Cancelamentos e comandos obsoletos não podem confirmar uma marcação diferente.

GET execution hidrata o estado ao abrir a página e no retorno ao aplicativo/janela. Respostas iniciadas antes de um comando ou substituídas por outra leitura são descartadas. Uma pausa sobrevive a recarga, troca de tema, navegação e segundo plano. Um prazo expirado é confirmado quando a tela volta a processá-lo. Outra sessão ativa oferece retorno ao treino de origem e não é sobrescrita. A mudança de dia não zera a sessão. Alterações na rotina exigem revisão compatível ou encerramento explícito antes de iniciar outra sessão.

O servidor é a fonte do estado pendente, inclusive no nativo. O armazenamento local antigo do cronômetro do aluno não é usado para confirmar séries novamente: essas séries já haviam sido gravadas pela versão anterior. O cronômetro profissional e seu armazenamento local continuam com o comportamento anterior.

## API e integridade

- GET `/api/me/workouts/{workoutId}/execution`: sessão ativa, progresso por prescrição, intervalo e relógio; sem sessão retorna progresso zero.
- POST `/api/me/workout-exercises/{prescriptionId}/execution`: sessionId, revision, version, operationId, action, repetições opcionais e pendingId quando aplicável. Não aceita contagens pretendidas ou cargas arbitrárias da marcação.
- Os endpoints antigos de PUT de progresso e POST de conclusão diária retornam conflito; não permitem contornar o ciclo explícito.
- Finalizar exige todas as séries confirmadas e ausência de pending. A sessão concluída mantém snapshot imutável, e uma nova execução da prescrição pode começar no mesmo dia.

Ambos os backends verificam conta, aluno, vínculo, plano publicado/ativo, treino, prescrição e revisão. Contas alheias não podem acessar progresso ou comandar marcações. Professores não usam a API de execução do aluno. A transação evita gravar contagem sem sua amostra. O PHP serializa comandos da conta com bloqueio da linha de User; o Express usa a transação SQLite e a versão da prescrição.

## Validação e capturas

student-rest-controls.test.ts cobre contagem pendente, 43 segundos preservados, retomada, cancelamento ativo/pausado, finish idempotente, undo, reabertura, zero segundos, transição de 90 segundos, comandos obsoletos, carga congelada, isolamento de conta e proteção histórica. Os resultados da versão anterior eram 174 de 176 testes Personal; a rodada do ciclo de sessões atualizou as expectativas e a invocação Prisma no Windows. Consulte a entrega e o guia de sessões para os resultados atuais.

student-rest-controls.spec.ts testa o fluxo pelos controles reais nos dois temas, com relógios controlados no cliente e servidor: expansão sem marcação, pausa/retomada, reload, navegação, troca de tema, segundo toque no contador ativo/pausado, cancelamento ativo/pausado, undo confirmado, transição, conclusão, snapshots, calendário, mobilidade combinada e ausência de orientações. Verifica 320, 360, 390, 430, 768 e 1440 px sem rolagem horizontal. As regressões de rotina, evolução, feedback, calendário e modo profissional continuam em app.spec.ts, load-evolution.spec.ts e no cenário ABC de Ronaldo com banco descartável.

As capturas ficam em data/student-rest-{estado}-{dark,light}.png, com viewport 390 × 844, fora do corpus/Git:

| Estado | Nome usado no arquivo |
| --- | --- |
| Inicial recolhido | initial |
| Cronômetro ativo | active |
| Pausado | paused |
| Retomado | resumed |
| Após pular | skipped |
| Após desfazer | undone |
| Exercício concluído | completed |
| Orientações abertas | guidance |
| Entre exercícios | transition |
| Mobilidade combinada | mobility |

As quatro composições principais foram comparadas às referências: cabeçalho único, orientações recolhíveis, progresso acima da lista, cards compactos, cronômetro no card, três controles e pausa em destaque. Números/textos decorrem das prescrições e do estado real dos testes. Alvos de toque de 44 px e cabeçalho institucional preservado deixam a página mais alta que algumas referências; usa rolagem vertical sem sobrepor a navegação inferior. O tema claro reutiliza os mesmos tokens e mantém o vermelho.

Tipos do app/servidor, lint dos arquivos alterados, build web e sintaxe PHP passaram. O lint global passou de 30 erros/21 avisos anteriores para 25 erros/18 avisos, após substituir o hook de progresso. A integração PHP completa segue bloqueada pelo PHP 8.0 local sem array_is_list; lint não substitui ensaio MySQL. CI remota, aparelho físico, comportamento de áudio/vibração em segundo plano e notificações nativas não foram verificados. A confirmação exige conexão com o servidor; falha apresenta erro e permite atualizar o treino sem contar a série apenas na memória.
