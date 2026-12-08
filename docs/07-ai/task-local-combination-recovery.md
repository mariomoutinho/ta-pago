---
{
  "id": "ta-pago.docs.07-ai.task-local-combination-recovery",
  "title": "Recuperação local da marcação individual de combinações",
  "status": "current",
  "owner": "mariomoutinho",
  "updated_at": "2026-12-08",
  "language": "pt-BR",
  "tags": ["07-ai", "workouts"],
  "indexable": false,
  "sources": ["shared/training-methods.ts", "src/components/workouts/student-progress.tsx", "tests/personal/training-methods.test.ts", "tests/personal/browser/group-completion.spec.ts", "prisma/migrations/20261207200000_training_methods/migration.sql", "prisma/migrations/20261208050000_group_completion_mode/migration.sql", "prisma/migrations/20261208180000_workout_stage/migration.sql", "server/index.ts"],
  "repository": "mariomoutinho/ta-pago",
  "branch": "main",
  "commit_sha": "aaa87fefa966c6c358fc82d3fe3deb418203baeb",
  "version": "1.0.0",
  "authority": "code",
  "audience": ["developer", "reviewer"],
  "sensitivity": "internal",
  "supersedes": [],
  "related_documents": ["ta-pago.docs.03-features.workouts"],
  "framework_version": "Expo 57",
  "domain": "workouts"
}
---

# Recuperação local da marcação individual de combinações

O usuário informou que uma combinação de quatro exercícios no Treino A ainda permitia marcação conjunta e confirmou que estava testando em localhost. HEAD inicial 36836b2, branch feat/capacitor-mobile-platform. Alterações Gradle e arquivos preexistentes foram preservados.

## Evidências e correção

O teste de domínio demonstrou que o modo era decidido pelo primeiro integrante: se ele indicava together ou null, escolhas individuais posteriores podiam ser ignoradas. A leitura agora considera qualquer escolha individual como veto à marcação conjunta. O resumo da execução não renderiza contador agregado no modo individual. A gravação continua rejeitando modos divergentes em um grupo.

O servidor local estava em execução desde o dia anterior, sem recarga automática. O banco local não tinha as três migrações aditivas de métodos, modo de marcação e etapa; a consulta com o cliente atual falhava por ausência de groupCompletionMode. No Treino A, os quatro integrantes estavam com modo ausente, portanto a decisão prescrita pelo usuário não estava persistida.

Foi criado um backup consistente via SQLite em data/backups, antes de aplicar as três migrações existentes com prisma migrate deploy. O servidor identificado na porta 3003 foi reiniciado em segundo plano com o código atual e respondeu HTTP 200. O bundle servido foi comparado por hash com dist e corresponde ao build local.

Uma reparação pontual, em transação, restaurou individual nos quatro registros que estavam sem modo. A operação exigiu um único grupo candidato de quatro membros e valores anteriores nulos. O snapshot ativo correspondente recebeu somente esse metadado ausente; a igualdade do progresso antes e depois foi verificada. Séries, cargas, repetições, identificadores, revisões e histórico concluído não foram alterados. Trata-se da restauração local da escolha explícita do usuário, não de inferência automática por quantidade de exercícios. Nenhum dado pessoal ou backup foi incluído no Git.

## Validação

O teste novo falhou antes da correção, recebendo together em vez de individual. Depois, 14 testes de domínio passaram em dois arquivos; tipos, lint da fonte alterada e build web passaram. Seis cenários de navegador passaram nos dois temas: grupo de quatro com dados consistentes ou primeiro integrante divergente, ausência de botão coletivo, cabeçalho sem alteração do progresso, um participante registrado por clique e persistência após recarga; a marcação conjunta de bi-set também passou.

Os catálogos de código e conhecimento foram regenerados e conferidos. docs:test manteve 32 sucessos e duas falhas por links simbólicos no Windows; code:test manteve 17 sucessos e três falhas já observadas no ambiente, duas por links simbólicos e uma de proveniência Git. Não houve deploy na hospedagem nem teste físico Android/iOS.
