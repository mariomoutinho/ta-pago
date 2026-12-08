---
{
  "id": "ta-pago.docs.07-ai.task-biset-single-rest",
  "title": "Verificação do descanso único no bi-set local",
  "status": "current",
  "owner": "mariomoutinho",
  "updated_at": "2026-12-08",
  "language": "pt-BR",
  "tags": ["07-ai", "workouts"],
  "indexable": false,
  "sources": ["shared/training-methods.ts", "shared/student-execution.ts", "server/training-sessions.ts", "src/components/workouts/student-progress.tsx", "tests/personal/training-methods.test.ts", "tests/personal/browser/execution-carousel.spec.ts"],
  "repository": "mariomoutinho/ta-pago",
  "branch": "main",
  "commit_sha": "aaa87fefa966c6c358fc82d3fe3deb418203baeb",
  "version": "1.0.0",
  "authority": "code",
  "audience": ["developer", "reviewer"],
  "sensitivity": "internal",
  "supersedes": [],
  "related_documents": ["ta-pago.docs.03-features.workouts", "ta-pago.docs.07-ai.task-local-combination-recovery"],
  "framework_version": "Expo 57",
  "domain": "workouts"
}
---

# Verificação do descanso único no bi-set local

O usuário confirmou duas contagens consecutivas no bi-set do Treino A em localhost. A investigação começou no HEAD 7bce7ba, branch feat/capacitor-mobile-platform, preservando alterações Gradle e arquivos preexistentes. Os testes de navegador iniciados na investigação anterior foram concluídos nesta tarefa.

## Evidência observada e limite da conclusão

A prescrição local do par continha três séries por membro, descanso de 60 s nas linhas, 90 s no campo entre exercícios e nenhum método explícito. Os registros consultados mostravam finish também no primeiro membro, compatível com descanso indevido após ele. As operações examinadas eram anteriores ao reinício local documentado na tarefa de recuperação; essas sessões estavam abandonadas no momento desta verificação. Não se reproduziu uma nova sequência de dois timers com o servidor atual.

O processo identificado na porta 3003 havia sido iniciado após essas operações antigas. A regra atual methodExecution retorna zero no primeiro participante e 60 s no último nas rodadas intermediárias; a rodada final termina sem descanso adicional. A hipótese de origem é o servidor antigo, sem as regras atuais carregadas. A evidência temporal e os testes sustentam essa hipótese, mas não constituem reprodução instrumentada daquele processo encerrado.

Não houve nova alteração nas transições do aplicativo nem no banco nesta tarefa. A atualização do ambiente local já havia ocorrido na tarefa anterior. Não foram apagadas séries nem reescritos registros históricos. A entrega deste commit são testes de regressão e documentação coerente com o comportamento atual.

## Regressões e validação

O teste de domínio reproduz a estrutura antiga com 60 s nas linhas e 90 s entre exercícios, em três rodadas: somente o último membro cria descanso nas rodadas intermediárias, os dois avançam uma série por rodada, o primeiro membro nunca exige finish e há dois timers no treino inteiro. A rodada final encerra diretamente.

Os testes de navegador cobrem grupo antigo e bi-set tipado, ambos com três séries, usando um segundo nas linhas para validar o término automático sem Pular. O campo entre exercícios continua com 90 s para conferir que não gera uma segunda espera. Cada rodada intermediária tem exatamente um finish e dois starts, sem pendência após o timer; a rodada final não gera finish adicional.

Quinze testes de domínio em dois arquivos passaram. A verificação de tipos passou. Cinco cenários de navegador passaram, incluindo marcação conjunta nos dois temas e recuperação de falha parcial. Os catálogos foram regenerados; as verificações finais são conferidas antes do commit. docs:test manteve 32 sucessos e duas falhas por links simbólicos no Windows; code:test manteve 17 sucessos e três falhas já observadas no ambiente, duas por links simbólicos e uma de proveniência Git. Não houve novo build, pois somente testes e documentação foram alterados; o dist servido continua o build atual. Não houve publicação na hospedagem nem teste físico de alarmes Android/iOS.
