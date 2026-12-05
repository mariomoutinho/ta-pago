---
{
  "id": "ta-pago.docs.03-features.calendar-workout-registration",
  "title": "Registro de treino realizado pelo calendário",
  "status": "current",
  "owner": "mariomoutinho",
  "updated_at": "2026-12-05",
  "language": "pt-BR",
  "tags": ["03-features", "training", "calendar"],
  "indexable": true,
  "sources": [
    "src/components/social/create-post.tsx",
    "src/components/social/post-card.tsx",
    "src/components/student/register-activity.tsx",
    "src/components/student/home.tsx",
    "shared/training-session.ts",
    "shared/social.ts",
    "server/training-sessions.ts",
    "server/social-posts.ts",
    "backend-php/src/TrainingSessions.php",
    "backend-php/src/SocialPosts.php",
    "backend-php/generated/contracts.json",
    "tests/personal/calendar-workout.test.ts",
    "tests/personal/browser/calendar-workout.spec.ts",
    "backend-php/tests/social.php"
  ],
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
  "domain": "product"
}
---

# Registro de treino realizado pelo calendário

## Comportamento observado

O aluno pode selecionar um dia anterior no calendário e tocar em Vincular ao treino no formulário de registro. Em dias que já possuem atividades, Registrar mais atividades abre o mesmo formulário com a data selecionada. A escolha Treino da minha rotina lista treinos de rotinas ativas e liberadas para a conta. O aluno informa horário e duração, pode adicionar fotografias e descrição e escolhe salvar somente no calendário ou também compartilhar no feed.

Salvar registra uma sessão concluída vinculada ao treino e à rotina, além do evento WorkoutCompletion na data informada. Não é necessário iniciar execução, confirmar séries ou passar pelo cronômetro. A sessão guarda a prescrição como contexto, com recordedFromCalendar, sem fabricar progresso de séries, cargas, repetições realizadas ou snapshot de execução. O histórico informa que os detalhes das séries não foram registrados.

O calendário, as estatísticas e a recomendação são recarregados após a confirmação. A sequência é reprocessada cronologicamente, incluindo eventos anteriores aos já existentes. Registrar o treino A de ontem pode fazer o treino B aparecer como próxima recomendação de hoje. Uma sessão que já está em andamento é preservada: o registro pelo calendário não a finaliza nem a abandona automaticamente.

## Contrato, privacidade e consistência

POST /social/posts aceita completedWorkout opcional, contendo workoutId, startedAt com fuso e durationSeconds entre 60 e 86400. A opção exige aluno autenticado, modalidade Musculação, calendário ativado e ausência de sessionId/activity concorrentes. Rotinas não publicadas, arquivadas, vínculos encerrados e treinos de outra conta são rejeitados. O término informado não pode estar no futuro.

A criação da sessão, da conclusão, da sequência, da publicação e de suas referências de mídia ocorre na mesma transação. Falha ao publicar ou anexar mídia reverte o registro. Reenvio do mesmo requestId retorna a publicação existente. Um novo registro do mesmo treino no mesmo dia é recusado com orientação para compartilhar a atividade já existente. Isso não muda a possibilidade de sessões repetidas pelo fluxo normal de execução.

Compartilhar no feed continua sendo uma escolha explícita. Sem essa opção, a atividade fica privada no calendário. A data da atividade publicada vem do treino registrado, enquanto createdAt continua indicando quando a postagem foi feita. O card do feed apresenta o nome da atividade vinculada e Realizado em DD/MM/AAAA, distinguindo a data do treino da data da postagem mesmo sem legenda ou fotografias. Uma publicação e o calendário referenciam a mesma sessão. A implementação existe no Express/Prisma e no PHP/MySQL, com contratos gerados pelo script existente e sem migração de banco.

## Validação

Os testes de API verificam registro no dia anterior, recomendação atualizada, ausência de dados inventados, preservação de sessão em andamento, reenvio idempotente, duplicata com outro requestId, data futura, isolamento entre contas, combinação inválida de campos, rollback por mídia indisponível e reprocessamento de uma conclusão inserida antes de outra já existente.

Playwright verifica o fluxo pelo calendário em 390 px nos temas claro e escuro, com contas sintéticas e relógio fixo: dia anterior sem registro, seleção da rotina, compartilhamento, data publicada, conclusão única e próximo treino do dia. As regressões de detalhes e atividades do calendário também foram executadas. Capturas locais ficam em data/calendar-workout-TEMA.png e data/calendar-workout-saved-TEMA.png, fora do corpus e do Git.

As suítes Express de calendário/sessões/social passaram com 26 testes. A suíte social PHP/MySQL passou com 168 verificações em banco sintético local, incluindo os novos cenários. Typecheck do aplicativo e servidor, build web e lint PHP foram executados. Essas verificações não representam deploy público nem teste em aparelho físico.
