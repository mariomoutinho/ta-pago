---
{
  "id": "ta-pago.docs.03-features.calendar-workout-registration",
  "title": "Registro de treino realizado pelo calendário",
  "status": "current",
  "owner": "mariomoutinho",
  "updated_at": "2026-12-08",
  "language": "pt-BR",
  "tags": ["03-features", "training", "calendar"],
  "indexable": true,
  "sources": [
    "src/components/social/create-post.tsx",
    "src/components/social/post-card.tsx",
    "src/components/student/register-activity.tsx",
    "src/components/student/activity-category-field.tsx",
    "src/components/student/edit-activity.tsx",
    "src/components/student/home.tsx",
    "shared/training-session.ts",
    "shared/social.ts",
    "server/training-sessions.ts",
    "server/social-posts.ts",
    "backend-php/src/TrainingSessions.php",
    "backend-php/src/SocialPosts.php",
    "backend-php/generated/contracts.json",
    "tests/personal/calendar-workout.test.ts",
    "tests/personal/activity-categories.test.ts",
    "tests/personal/browser/activity-categories.spec.ts",
    "tests/personal/browser/calendar-workout.spec.ts",
    "backend-php/tests/social.php"
  ],
  "repository": "mariomoutinho/ta-pago",
  "branch": "main",
  "commit_sha": "aaa87fefa966c6c358fc82d3fe3deb418203baeb",
  "version": "1.3.0",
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

O aluno pode selecionar um dia anterior no calendário e abrir o formulário de registro já na opção Treino da minha rotina. Em dias que já possuem atividades, Registrar mais atividades abre o mesmo formulário com a data selecionada. Não é preciso ter concluído uma sessão anterior: a seleção lista os treinos das rotinas ativas e liberadas para a conta. O aluno pode escolher outro dia, informar horário e duração, adicionar fotografias e descrição e salvar somente no calendário ou também compartilhar no feed. Registrar treino realizado confirma o vínculo escolhido.

O formulário do calendário apresenta três escolhas explícitas: Treino da minha rotina, Outra atividade e Atividade já registrada. As duas primeiras criam um registro na data informada; a terceira reutiliza uma sessão do histórico e preserva sua data. Treino da minha rotina é a escolha inicial. O seletor de treino, a data, o horário e a duração aparecem antes das preferências de compartilhamento. Sem um treino selecionado, a confirmação fica desabilitada. Falha ao carregar rotinas oferece nova tentativa; contas sem rotina recebem estado vazio e podem escolher Outra atividade. As opções de publicação do feed continuam usando o formulário compartilhado, com seleção própria.

Salvar registra uma sessão concluída vinculada ao treino e à rotina, além do evento WorkoutCompletion na data informada. Não é necessário iniciar execução, confirmar séries ou passar pelo cronômetro. A sessão guarda a prescrição como contexto, com recordedFromCalendar, sem fabricar progresso de séries, cargas, repetições realizadas ou snapshot de execução. O histórico informa que os detalhes das séries não foram registrados.

O calendário, as estatísticas e a recomendação são recarregados após a confirmação. A sequência é reprocessada cronologicamente, incluindo eventos anteriores aos já existentes. Registrar o treino A de ontem pode fazer o treino B aparecer como próxima recomendação de hoje. Uma sessão que já está em andamento é preservada: o registro pelo calendário não a finaliza nem a abandona automaticamente.

## Contrato, privacidade e consistência

Editar atividade oferece o mesmo seletor de data para atividades livres e treinos vinculados à rotina. Para treinos, PUT /me/training-sessions/{id} aceita localDate em AAAA-MM-DD. A alteração move a sessão e a conclusão existentes para o novo dia, mantendo IDs, fotografias, duração, cargas e snapshot de execução. Horários conhecidos são deslocados junto com o dia, preservando o intervalo original; conclusões antigas com início desconhecido continuam sem horário ou duração inventados. A sequência da rotina é reprocessada em ordem histórica. Atividades futuras e mudança para um dia que já contém outra conclusão do mesmo treino são recusadas.

As publicações não excluídas vinculadas à sessão recebem a data corrigida da atividade, inclusive quando uma atividade livre é editada. O instante original de criação da postagem é preservado; o feed mostra a correção em Realizado em DD/MM/AAAA. A edição ocorre em uma transação e exige a conta proprietária e uma sessão concluída. Ao recarregar, o calendário deixa de contar a atividade no dia antigo e passa a contá-la no novo.

No registro livre e na edição de uma atividade, Categoria (opcional) oferece Sem categoria, Musculação e as sugestões existentes. Digitar outra categoria permite informar um nome com até 80 caracteres; espaços nas extremidades são removidos. O nome da atividade é independente da categoria. Categorias personalizadas das atividades recentes da própria conta também aparecem nas sugestões de novos registros. A ausência de categoria é persistida como texto vazio e apresentada como Sem categoria no histórico e no feed. Treinos vinculados à rotina continuam identificados como Musculação.

Os contratos de atividade e publicação aceitam categoria livre ou omitida na criação. Edições parciais sem o campo preservam a categoria existente; enviar texto vazio remove a categoria de uma atividade livre. Um post vinculado continua exigindo categoria consistente com sua sessão. Não há nova tabela nem migração de banco.

POST /social/posts aceita completedWorkout opcional, contendo workoutId, startedAt com fuso e durationSeconds entre 60 e 86400. A opção exige aluno autenticado, modalidade Musculação, calendário ativado e ausência de sessionId/activity concorrentes. Rotinas não publicadas, arquivadas, vínculos encerrados e treinos de outra conta são rejeitados. O término informado não pode estar no futuro.

A criação da sessão, da conclusão, da sequência, da publicação e de suas referências de mídia ocorre na mesma transação. Falha ao publicar ou anexar mídia reverte o registro. Reenvio do mesmo requestId retorna a publicação existente. Um novo registro do mesmo treino no mesmo dia é recusado com orientação para compartilhar a atividade já existente. Isso não muda a possibilidade de sessões repetidas pelo fluxo normal de execução.

Compartilhar no feed continua sendo uma escolha explícita. Sem essa opção, a atividade fica privada no calendário. A data da atividade publicada vem do treino registrado, enquanto createdAt continua indicando quando a postagem foi feita. O card do feed apresenta o nome da atividade vinculada e Realizado em DD/MM/AAAA, distinguindo a data do treino da data da postagem mesmo sem legenda ou fotografias. Uma publicação e o calendário referenciam a mesma sessão. A implementação existe no Express/Prisma e no PHP/MySQL, com contratos gerados pelo script existente e sem migração de banco.

## Validação

A extensão de categorias passou em 35 testes Express de atividades, sessões, calendário e publicação e em 196 verificações sociais PHP/MySQL com dados sintéticos. Oito cenários Playwright passaram nos dois temas, incluindo categoria omitida, Musculação, categoria personalizada, reaproveitamento nas sugestões, remoção na edição, preservação do nome e regressões de fotografias, calendário e rotina. A categoria personalizada foi conferida em 320, 390 e 1280 px; capturas locais estão em data/activity-categories-TEMA.png.

Os testes de API verificam registro no dia anterior, recomendação atualizada, ausência de dados inventados, preservação de sessão em andamento, reenvio idempotente, duplicata com outro requestId, data futura, isolamento entre contas, combinação inválida de campos, rollback por mídia indisponível e reprocessamento de uma conclusão inserida antes de outra já existente.

Playwright verifica o fluxo pelo calendário em 390 px nos temas claro e escuro, com contas sintéticas e relógio fixo: dia anterior sem registro, seleção da rotina, compartilhamento, data publicada, conclusão única e próximo treino do dia. As regressões de detalhes e atividades do calendário também foram executadas. Capturas locais ficam em data/calendar-workout-TEMA.png e data/calendar-workout-saved-TEMA.png, fora do corpus e do Git.

Em 08/12/2026, três testes de API e oito cenários de navegador passaram após tornar a seleção da rotina explícita. A cobertura inclui treino sem conclusão anterior, troca da data selecionada, horário e duração, registro privado, reutilização de histórico sem duplicar conclusão, outras atividades e fotografias. As opções foram verificadas nos dois temas e nas larguras 320, 390 e 1280 px. Capturas do formulário inicial estão em data/retroactive-registration-TEMA.png.

As suítes Express de calendário/sessões/social passaram com 26 testes. A suíte social PHP/MySQL passou com 168 verificações em banco sintético local, incluindo os novos cenários. Typecheck do aplicativo e servidor, build web e lint PHP foram executados. Essas verificações não representam deploy público nem teste em aparelho físico.
