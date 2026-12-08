---
{
  "id": "ta-pago.docs.07-ai.task-group-completion-mode",
  "title": "Escolha da marcação de exercícios combinados",
  "status": "current",
  "owner": "mariomoutinho",
  "updated_at": "2026-12-08",
  "language": "pt-BR",
  "tags": ["07-ai", "training", "student"],
  "indexable": false,
  "sources": ["shared/training-methods.ts", "shared/workout-groups.ts", "shared/workouts.ts", "src/components/workouts/group-completion-dialog.tsx", "src/components/workouts/student-exercise-list.tsx", "prisma/schema.prisma", "backend-php/src/TrainingMethods.php", "tests/personal/browser/group-completion.spec.ts"],
  "repository": "mariomoutinho/ta-pago",
  "branch": "main",
  "commit_sha": "aaa87fefa966c6c358fc82d3fe3deb418203baeb",
  "version": "1.1.0",
  "authority": "code",
  "audience": ["developer", "reviewer"],
  "sensitivity": "internal",
  "supersedes": [],
  "related_documents": ["ta-pago.docs.03-features.workouts"],
  "framework_version": "Expo 57",
  "domain": "product"
}
---

# Escolha da marcação de exercícios combinados

## Objetivo e evidências

O usuário precisa combinar quatro exercícios de mobilidade sem descanso, mas confirmar cada um separadamente, e manter a confirmação conjunta em bi-set quando escolhida. O trabalho começou na branch feat/capacitor-mobile-platform em e043b5e. As alterações Gradle e os arquivos pessoais preexistentes foram preservados. Foram consultados Expo 57 e os contratos operacionais. A busca local retornou INVALID_EVIDENCE documental, sem uso do modo de API pago.

StudentExerciseList inferia o marcador conjunto pela ausência de intervalo interno. O novo groupCompletionMode separa essa escolha dos descansos sem converter grupos simples em métodos tipados. A janela de combinação exige escolha explícita. O menu Configurar marcação revisa um grupo existente e o configurador de métodos também expõe a opção. O aluno vê cada marcador junto ao respectivo nome quando a marcação é individual.

## Persistência e compatibilidade

A coluna nullable groupCompletionMode é acrescentada ao WorkoutExercise; templates e snapshots JSON preservam o mesmo campo. Omissão/null mantém a compatibilidade anterior. Membros devem ter configuração consistente. Marcação conjunta com intervalo interno positivo é recusada. Separação limpa a opção e inserção herda a escolha do grupo. As assinaturas de prescrição incluem o campo quando definido; sessões em andamento mantêm seu snapshot. Não há reclassificação automática de grupos, alteração de descansos ou sincronização forçada de séries.

A migração SQLite está versionada em prisma/migrations/20261208050000_group_completion_mode e a incremental MySQL em backend-php/migrations/20261208_group_completion_mode.sql. O atualizador deve verificar ausência da coluna, criar backup antes do DDL, acrescentar LONGTEXT NULL, conferir o esquema e a contagem de registros e publicar os arquivos depois. A opção dos grupos reais será configurada pelo responsável; nenhuma rotina de aluno real foi editada durante os testes.

## Validação

Passaram os 291 testes das 46 suítes do aplicativo, incluindo persistência e marcação de apenas um membro sem descanso. A suíte PHP/MySQL passou com 61 verificações de rotinas, marcação e migração, incluindo comparação dos registros antes e depois de remover/recriar a coluna em banco sintético. Typecheck do aplicativo e servidor passaram; lint dos arquivos alterados não apresentou erros (três avisos de imports em server/workouts.ts).

Passaram seis cenários de navegador: janela e marcação individual persistente nos dois temas, bi-set com marcador único nos dois temas, combinação/separação de modelo e recuperação de falha em combinação em lote. As capturas da janela clara e da ficha móvel escura foram conferidas visualmente. Builds do aplicativo e PHP, validação dos 76 arquivos do pacote, oito testes de integridade e sintaxe dos 46 arquivos PHP passaram. docs:validate validou 77 documentos. code:inventory, code:check, knowledge:build e knowledge:check foram executados. As suítes auxiliares docs:test (32 aprovados, dois com falha) e code:test (17 aprovados, três com falha) mantiveram falhas de symlink no Windows e proveniência, sem mudanças nessas ferramentas.

## Publicação

O commit 1928dd0c6d314cd5661ad0bab69cd2aaa20f0b35 foi enviado normalmente à branch feat/capacitor-mobile-platform. Deploy aplicado em 2026-12-08 no site https://tapago.coletivopindorama.com.br. O recibo confirmou 76 arquivos verificados, 13 alterados e uma coluna migrada. Backup current-1928dd0-20261208-114903-1d52b1c5 com integridade conferida; configuração, contas e sessões preservadas. O atualizador temporário foi removido e seu cron excluído, mantendo somente o cron original de notificações.

A conferência externa validou 49 arquivos públicos por hash ou equivalência de pixels dos PNGs reprocessados pelo servidor. As rotas /, /perfil, /entrar e /api/health retornaram 200; a API de sessão recusou acesso sem autenticação com 401 e o endereço do atualizador retornou 403. A listagem confirmou sua ausência. Os fluxos autenticados foram testados somente com dados sintéticos locais; nenhuma rotina real foi alterada.
