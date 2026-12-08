---
{
  "id": "ta-pago.docs.07-ai.task-complete-all",
  "title": "Marcação integral opcional no final do treino",
  "status": "current",
  "owner": "mariomoutinho",
  "updated_at": "2026-12-08",
  "language": "pt-BR",
  "tags": ["07-ai", "student", "workouts"],
  "indexable": false,
  "sources": ["shared/student-execution.ts", "shared/training-session.ts", "server/training-sessions.ts", "backend-php/src/TrainingSessions.php", "backend-php/generated/contracts.json", "src/components/workouts/student-progress.tsx", "src/components/workouts/workout-window.tsx", "tests/personal/complete-remaining.test.ts", "tests/personal/browser/execution-carousel.spec.ts", "backend-php/tests/plan-lifecycle.php"],
  "repository": "mariomoutinho/ta-pago",
  "branch": "main",
  "commit_sha": "aaa87fefa966c6c358fc82d3fe3deb418203baeb",
  "version": "1.0.0",
  "authority": "code",
  "audience": ["developer", "reviewer"],
  "sensitivity": "internal",
  "supersedes": [],
  "related_documents": ["ta-pago.docs.03-features.student-training-sessions"],
  "framework_version": "Expo 57",
  "domain": "workouts"
}
---

# Marcação integral opcional no final do treino

## Pedido e estado inicial

Adicionar uma opção ao final da ficha para quem consulta os exercícios e registra tudo somente ao terminar. HEAD inicial 1e0ff05, branch feat/capacitor-mobile-platform. Alterações Gradle e arquivos pessoais preexistentes foram preservados. Regras do projeto e documentação exata Expo 57 consultadas; não houve publicação automática em produção.

## Implementação

WorkoutWindow posiciona o rodapé de useStudentProgress depois dos feedbacks. Marcar tudo e finalizar inicia a sessão caso necessário, envia um único comando de marcação integral e abre a finalização existente. A operação é opcional e não substitui os controles individuais/conjuntos da ficha. Segue os tokens laranja do tema e o espaçamento existente da navegação inferior.

completeRemainingSchema valida a revisão. O endpoint da sessão autentica a conta, verifica vínculo/plano/revisão e usa o snapshot existente. A transição completa apenas os totais prescritos; preserva progresso e amostras anteriores, confirma a série pendente e deixa amostras novas sem carga/repetições realizadas como null. Não infere realização a partir de cargas ou repetições prescritas. Bi-set, circuito, preparação e drop-set são contemplados, sem temporizadores intermediários. Repetição é idempotente; a finalização normal conserva a unicidade da conclusão e a reconciliação da sequência.

A operação do frontend bloqueia concorrência, cancela o alarme e reconcilia o estado após resposta. Erro aparece no rodapé e permite repetir; o efeito existente volta a sincronizar o alarme pendente após uma falha. Sessão de outro treino e comando ainda não sincronizado impedem a operação. Foto, comentário e confirmação final continuam na tela anterior de finalização; nenhum compartilhamento é feito automaticamente.

TypeScript e PHP implementam a mesma regra. Somente o contrato JSON PHP foi regenerado; não há novos campos ou migração de banco.

## Verificação

Os testes direcionados da API/domínio passaram com 22 cenários em três arquivos. Conferem preservação de cargas/repetições da série pendente, null para dados não registrados, revisão conflitante, outra conta, pausa, combinação/drop-set, repetição e uma única conclusão final. php:plan-test passou em 117 verificações, incluindo os novos casos; php:lint validou 46 arquivos.

Os três novos cenários de navegador passaram em Chrome com dados sintéticos: consultar sem iniciar e marcar tudo nos dois temas; falha de rede com descanso pendente e nova tentativa. Capturas conferidas em data/complete-all-footer-light.png, data/complete-all-footer-dark.png, data/complete-all-ready-light.png e data/complete-all-ready-dark.png. Build web, typecheck do aplicativo e servidor e lint das fontes alteradas passaram.

A regressão final de navegador passou em 10 cenários, incluindo bi-set conjunto, recuperação de falha parcial, carrossel e preparação individual nos dois temas. docs:validate validou 81 documentos; code:inventory, knowledge:build, code:check e knowledge:check passaram. docs:test teve 32 sucessos e duas falhas por EPERM ao criar links simbólicos no Windows; code:test teve 17 sucessos e três falhas, duas por links simbólicos e uma de proveniência Git, já observadas neste ambiente antes desta tarefa.

O pacote PHP foi reconstruído localmente; php:package-check e os oito testes de php:package-test passaram. Nenhum arquivo foi enviado à hospedagem.

Sem teste físico de alarmes Android/iOS nesta tarefa. A marcação em lote não mede carga, repetições realizadas ou tempo gasto antes de iniciar uma sessão; utiliza os dados efetivamente registrados e o relógio da sessão existente.
