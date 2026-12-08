---
{
  "id": "ta-pago.docs.07-ai.task-student-execution-carousel",
  "title": "Execução compacta e carrossel de exercícios do aluno",
  "status": "current",
  "owner": "mariomoutinho",
  "updated_at": "2026-12-08",
  "language": "pt-BR",
  "tags": ["07-ai", "student", "training"],
  "indexable": false,
  "sources": ["src/components/workouts/student-exercise-list.tsx", "src/components/workouts/student-prescription.tsx", "src/components/workouts/student-progress.tsx", "src/components/workouts/exercise-combination-carousel.tsx", "src/components/workouts/contextual-info.tsx", "src/components/workouts/contextual-info.web.tsx", "src/components/workouts/execution-duration.tsx", "src/components/workouts/workout-window.tsx", "src/components/workouts/set-counter.tsx", "src/components/student/layout.tsx", "src/constants/focus.ts", "src/components/workouts/group-completion-dialog.tsx", "tests/personal/browser/execution-carousel.spec.ts", "scripts/knowledge/common.mjs"],
  "repository": "mariomoutinho/ta-pago",
  "branch": "main",
  "commit_sha": "aaa87fefa966c6c358fc82d3fe3deb418203baeb",
  "version": "1.0.0",
  "authority": "code",
  "audience": ["developer", "reviewer"],
  "sensitivity": "internal",
  "supersedes": [],
  "related_documents": ["ta-pago.docs.03-features.workouts", "ta-pago.docs.design-system"],
  "framework_version": "Expo 57",
  "domain": "product"
}
---

# Execução compacta e carrossel de exercícios do aluno

## Escopo e auditoria

O pedido anexado e as duas imagens aprovadas orientam a reorganização da execução do aluno. Estado inicial: branch feat/capacitor-mobile-platform, commit 0d3196c. Arquivos Gradle e arquivos pessoais preexistentes permanecem fora da tarefa. Contratos, identidade visual, README e referência versionada Expo 57 foram consultados. A busca local de conhecimento retornou INVALID_EVIDENCE documental; não houve consulta ao modo de API pago.

WorkoutWindow já integra StudentExerciseList, StudentPrescription e useStudentProgress. O hook envia comandos individuais versionados e idempotentes, conserva fila e rascunhos na infraestrutura de sessão, reconcilia relógio e alarmes ao retornar e usa as políticas do servidor para ordem, descanso e desfazer. Antes da mudança, grupos sem intervalo podiam enviar vários comandos com um toque; agora o pedido exige cada marcação individual. A prescrição e groupCompletionMode armazenados não são reescritos. O contador do cabeçalho passa a resumir as séries combinadas restantes, sem registrar participantes.

## Implementação observada

ExerciseCombinationCarousel usa ScrollView horizontal, snap nativo e paging/snap web, painel com largura máxima de 380 dp, pequena prévia lateral, setas, pontos e posição numérica. Não é infinito. Seus painéis conservam IDs e ficam montados; a altura usa a medição dos painéis atualmente visíveis. O viewport não encolhe durante a expansão e não mantém rolagem vertical interna. Redução de movimento do sistema desativa animação de navegação. StudentLayout usa Focus.executionWidth (1240 dp) somente na execução para mostrar mais painéis no desktop; cabeçalho e navegação permanecem com Focus.width (480 dp). O índice visual não participa de comandos ou histórico.

StudentPrescription compartilha o layout compacto entre exercício individual e combinado. Séries, repetições/tempo e carga aplicável ocupam colunas com mínimos responsivos; fonte ampliada pode reorganizá-las. Os tipos de série preservam corrida, inclinação, cadência, observações, intervalos e duração. Mobilidade sem carga não ganha campo vazio. Cargas decimais usam a validação e endpoint anteriores; rascunhos locais e campos montados mantêm o texto durante navegação. Repetições opcionais continuam associadas a exercício e linha de prescrição na sessão.

ContextualInfo apresenta o informe de carga em portal web ou camada Modal nativa ancorada, sem aumentar altura do card. Suporta hover/foco/clique, Escape na web, toque externo, blur e fechamento na mudança do contexto visível. ExerciseMediaPreview e o visualizador real de vídeo são reutilizados, sem trocar miniaturas por imagens fabricadas. A navegação flutuante e a reserva inferior existentes são preservadas.

Após um comando confirmado de série, o hook calcula o próximo participante pela política existente. Intervalo zero não cria descanso nem alarme. Havendo descanso, o cartão aguarda finish; depois segue para o próximo membro ou volta ao primeiro na série seguinte. Desfazer aponta para o participante afetado; o servidor continua recusando desfazer séries anteriores a registros posteriores e exige cancelar o descanso pendente primeiro. Pausar, retomar, finalizar e alarmes continuam nos componentes existentes.

ExecutionDuration é um cronômetro auxiliar para tempo prescrito, separado do descanso e identificado por sessão, exercício, linha e série. Guarda deadline/tempo pausado na infraestrutura de armazenamento existente e atualiza ao retornar do aplicativo. Seu término avisa para registrar manualmente; não emite comando de conclusão nem agenda alarme de descanso. Pausar o treino pausa esse cronômetro. O tempo real medido não é um novo campo de histórico: o contrato existente registra a duração prescrita. Drop-set conserva suas etapas e controle próprios; não é convertido em combinação de exercícios nem recebe IDs fictícios de execução.

## Persistência e infraestrutura

Não há migração de banco, alteração de API ou mudança do mecanismo de registro. Os comandos e amostras de carga/repetições mantêm a associação original. Nenhum dado de aluno real foi utilizado nos testes.

O catálogo de código com as novas interfaces ultrapassou 100 MiB mesmo com indentação de um espaço. A serialização compartilhada dos manifestos passou a JSON compacto determinístico, mantendo a quebra final, coleções, exclusões, evidências, proveniência e hashes canônicos. O teste de serialização confere equivalência de conteúdo e hashes; a documentação da base foi atualizada. Não houve mudança no extrator ou chamada de serviços RAG.

## Arquivos da entrega

- Componentes novos em src/components/workouts: exercise-combination-carousel.tsx, contextual-info.tsx, contextual-info.web.tsx e execution-duration.tsx.
- Integração existente: student-exercise-list.tsx, student-prescription.tsx, student-progress.tsx, workout-window.tsx, set-counter.tsx e group-completion-dialog.tsx, além de src/components/student/layout.tsx e src/constants/focus.ts.
- Testes: tests/personal/browser/execution-carousel.spec.ts, app.spec.ts e group-completion.spec.ts; scripts/docs/lib.test.mjs valida a serialização compacta.
- Conhecimento: scripts/knowledge/common.mjs, knowledge/README.md, code-inventory.json, code-manifest.json e manifest.json. As três exclusões por sensibilidade anteriores permanecem; não há dados pessoais nas novas fontes.
- Documentação: docs/03-features/workouts.md, docs/DESIGN_SYSTEM.md e este relatório.

## Validação e limites

Os 291 testes das 46 suítes de domínio/API passaram. Uma repetição concorrente com exports teve timeout de preparação em training-sessions; seus nove testes passaram ao reexecutar isoladamente. O teste de serialização compacta passou; docs:test terminou com 32 aprovados e dois EPERM de symlink no Windows. code:test terminou com 17 aprovados e três falhas de symlink/proveniência, sem mudança nos extratores. A busca local continua com a limitação INVALID_EVIDENCE descrita acima.

Typecheck do aplicativo e servidor e lint dos componentes alterados passaram sem erros. A matriz de tokens passou nas 64 combinações AA (mínimo textual 4,60:1). Foram exportados bundles Expo para Android, iOS e web, além do pacote PHP/PWA de 76 arquivos com oito testes de integridade. Exportar bundles não é compilar ou instalar APK/IPA nem testar alarme com a tela física bloqueada. Não houve instalação em aparelhos, emulador ou teste físico Android/iOS nesta entrega.

Os 15 cenários de navegador passaram com dados sintéticos: bi-set tipado e grupo anterior nos dois temas; fluxo compacto completo nos dois temas com carga 32,5, repetições, recolher/reabrir, desfazer, descanso, pausa e retomada; mobilidade de quatro participantes com e sem duração; tri-set; circuito com intervalo interno; exercício individual sem carrossel; teclado, hover, toque externo, reabertura da ajuda e gesto real de toque via CDP; falha 503 seguida de reenvio idempotente e avanço sem duplicação; configuração do grupo nos dois temas; cápsula de navegação sem remontagem e com rotas, áreas de toque e safe areas preservadas nos dois temas. As capturas usam animações desabilitadas para evitar registrar a expansão no meio da transição.

Capturas locais, fora do catálogo e sem dados reais:

- data/execution-carousel-biset-first-light.png e biset-first-dark.png: primeiro participante.
- data/execution-carousel-biset-second-light.png e biset-second-dark.png: segundo participante.
- data/execution-carousel-scenario-tri-set.png e scenario-circuit.png: métodos com mais participantes.
- data/execution-carousel-scenario-mobility.png e scenario-duration.png: mobilidade sem carga e por tempo.
- data/execution-carousel-single.png: exercício independente.
- data/execution-carousel-tooltip.png: informe de carga aberto.
- data/execution-carousel-collapsed-light.png e collapsed-dark.png: grupo recolhido.
- data/execution-carousel-light-320.png, dark-390.png e dark-1280.png: larguras móvel/desktop.

O circuito tipado continua usando internalRestSeconds, o intervalo interno comum já configurado pelo profissional; esta refatoração não cria configuração de intervalos diferentes por participante. Drop-set mantém sua lista de etapas e controle de etapas existente, sem carrossel de etapas novo. Essas extensões exigiriam evolução específica de prescrição/apresentação e não são declaradas como implementadas. A duração real do cronômetro auxiliar não é um novo dado de histórico. A aplicação instalável/PWA é validada pelo pacote e pelo navegador; instalação e execução física são pendências de plataforma.

Não há migração de banco ou publicação em produção nesta entrega, conforme o pedido anexado. O commit e push normais seguem as instruções operacionais do projeto.
