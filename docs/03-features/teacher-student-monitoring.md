---
{
  "id": "ta-pago.docs.03-features.teacher-student-monitoring",
  "title": "Acompanhamento de alunos",
  "status": "proposed",
  "owner": "mariomoutinho",
  "updated_at": "2026-12-09",
  "language": "pt-BR",
  "tags": [
    "03-features"
  ],
  "indexable": true,
  "sources": [
    "src/components/personal/profile.tsx",
    "src/app/alunos/index.tsx",
    "src/components/personal/students-header.tsx",
    "src/components/personal/students-table.tsx",
    "src/components/personal/student-status-badge.tsx",
    "shared/student-roster.ts",
    "server/attendance-batch.ts",
    "backend-php/src/Attendance.php",
    "tests/personal/browser/students-roster.spec.ts",
    "src/components/personal/student-dashboard-header.tsx",
    "src/components/personal/student-overview-dashboard.tsx",
    "src/components/studio/professional-breadcrumb.tsx",
    "shared/student-calendar.ts",
    "tests/personal/student-dashboard.test.ts",
    "tests/personal/browser/student-dashboard.spec.ts",
    "backend-php/tests/student-dashboard.php",
    "src/components/personal/attendance-calendar.tsx",
    "src/components/student/workout-calendar.tsx",
    "server/attendance-calendar.ts",
    "backend-php/src/TrainingSessions.php",
    "server/app.ts",
    "src/components/personal/forms.tsx",
    "src/features/personal/student-fields.ts",
    "shared/validation.ts",
    "src/components/personal/student-registration.tsx",
    "src/components/student/activity-date-field.tsx",
    "src/components/personal/select-field.tsx",
    "src/features/personal/student-registration.ts",
    "server/student-access.ts",
    "server/student-credentials.ts",
    "backend-php/src/Students.php",
    "backend-php/src/Auth.php",
    "backend-php/migrations/20261126_student_training_group.sql"
  ],
  "repository": "mariomoutinho/ta-pago",
  "branch": "main",
  "commit_sha": "aaa87fefa966c6c358fc82d3fe3deb418203baeb",
  "version": "4.7.0",
  "authority": "proposal",
  "audience": [
    "developer",
    "ai_agent",
    "reviewer"
  ],
  "sensitivity": "internal",
  "supersedes": [],
  "related_documents": [
    "ta-pago.docs.01-requirements.functional-requirements",
    "ta-pago.docs.02-architecture.data-model"
  ],
  "framework_version": null,
  "domain": "teacher-student"
}
---

# Acompanhamento de alunos

## Dashboard coletivo implementado em 09/12/2026

A rota /alunos usa toda a largura profissional, com 24 px de padding no desktop e 16 px no celular. Quatro indicadores de situação cadastral também filtram a lista, sincronizados com o seletor. Suas contagens representam a carteira inteira, independentemente da busca. A busca local normaliza acentos e pesquisa nome, e-mail e telefone; há controle para limpá-la. O cadastro existente, o Link de Cadastro e o acompanhamento dos cadastros recebidos foram preservados.

GET /students?overview=1 retorna somente as fichas do profissional autenticado, excluindo vínculos encerrados, com um resumo de frequência. Administrador não passa a visualizar carteiras alheias por esse endpoint. Os calendários individuais e o resumo coletivo compartilham attendanceCalendars no Express e studentAttendanceCalendars no PHP. Até seis consultas parametrizadas agregam datas e últimas conclusões de todos os alunos, sem consulta de métricas por linha. A listagem e os avatares são consultados em lote; fotografias usam o endpoint protegido já existente. O contrato anterior de GET /students permanece disponível.

As métricas incluem sessões COMPLETED e conclusões legadas com sessionId nulo, evitando contar a mesma sessão em duas tabelas. Fichas com vínculo ativo usam a conta vinculada; fichas sem conta usam também os registros manuais de treinamento com status exatamente realizado. Sessões em andamento, abandonadas, registros planejados e datas futuras não contam. Treinos no mês somam sessões; dias treinados contam datas distintas. Média semanal é o total dos últimos 28 dias, incluindo hoje, dividido por quatro. Último treino considera todo o histórico válido até hoje. Datas seguem America/Sao_Paulo. A média é apresentada com até uma casa decimal na carteira e no dashboard individual pelo formatador compartilhado, sem arredondar o valor calculado na API. Situação cadastral nunca é inferida do engajamento.

Ordenação por nome, status e todas as métricas considera o conjunto filtrado antes da paginação de 25 alunos. Ausências ficam no final, com desempate estável por nome e ID. Abaixo de 940 px de largura de conteúdo, a tabela vira uma lista compacta com o mesmo resumo, seletor de ordenação e controle de direção. Indicadores usam duas colunas abaixo de 780 px de conteúdo. Não há barra inferior do aluno na área profissional. Busca, filtro e ordenação permanecem no estado da tela ao navegar e retornar pela pilha existente.

O menu de cada aluno abre acompanhamento, treinos, avaliações, edição de dados/situação e gestão do vínculo nas rotas e formulários existentes. Cadastro e edição recarregam o resumo após persistir. A lista também atualiza ao recuperar foco ou atividade. Métricas não usam polling; a consulta de cadastros recebidos mantém o intervalo anterior. Erros oferecem nova tentativa, preservam dados anteriores quando disponíveis e não são transformados em zeros. A carteira vazia, busca sem resultados, ausência de conta e ausência de histórico têm estados distintos.

Não houve migração, alteração de autorização, status automático, edição de dados reais ou deploy nessa implementação. Paginação é local sobre o resumo completo, adequada ao escopo de dezenas/centenas de alunos; paginação de consultas no servidor fica para uma necessidade comprovada de carteiras maiores.

## Estado

Implementação parcial no [módulo Personal](personal-integration.md): cadastro, vínculos, programas em texto, avaliações e registros manuais. Prescrição estruturada com vídeos, GPS e recursos sociais descritos abaixo permanecem planejados. Referência: RF-08 nos [requisitos funcionais](../01-requirements/functional-requirements.md).

## Objetivo

O cadastro manual inicial apresenta nome completo, e-mail, seleção de grupo, data de nascimento, gênero, WhatsApp, opção de enviar informações de acesso e botão Salvar. O nascimento usa o calendário compartilhado com os registros de atividade, exibindo DD/MM/AAAA e mantendo ISO no envio. O botão abre no mês atual quando o campo está vazio, sem preencher uma data automaticamente; mês e ano podem ser selecionados diretamente, datas futuras ficam desabilitadas e “Não informar” limpa o campo opcional. Ao reabrir, o calendário mantém a data escolhida. As seções Acompanhamento e Saúde e segurança ficam disponíveis na edição do aluno. O objetivo principal é opcional; status, programa vigente e início do acompanhamento não são exibidos no cadastro inicial. A data de início recebe a data local do cadastro.

A seleção de grupo abre uma lista com Presencial, Online e Criar novo grupo. Um novo nome é salvo no campo `Student.trainingGroup` ao salvar o aluno, e reaparece nos cadastros seguintes do mesmo personal enquanto houver um aluno com esse grupo. Esses rótulos organizam cadastros; não criam comunidades sociais ou membros em `FitnessGroup`. O WhatsApp inicia com Brasil e +55, com seleção de país e DDI. Nome, e-mail e grupo são exigidos pelo formulário; nascimento, gênero e WhatsApp são opcionais, exceto quando o envio de acesso é marcado.

Ao marcar Enviar informações de acesso ao aluno, o servidor valida e-mail e telefone internacional antes de salvar. Para um e-mail sem conta, cria a identidade de aluno com senha inicial aleatória de quatro dígitos e vínculo ativo na mesma transação. A mensagem preparada no WhatsApp inclui login, senha inicial e link com e-mail preenchido; o professor confirma o envio. O primeiro acesso oferece trocar a senha ou continuar; a opção também fica em Meu perfil > Configurações da conta. Uma nova senha pessoal exige pelo menos seis caracteres e confirmação da senha atual, sem desconectar as sessões existentes. O servidor guarda somente o hash; a senha inicial aparece apenas na resposta privada de emissão, sem entrar nos dados da ficha ou no histórico.

Contas existentes preservam a senha pessoal. Quando ainda não há vínculo, recebem convite de aceite com validade de 48 horas e entram com a senha atual. O botão Enviar acesso pelo WhatsApp nas opções da ficha permite preparar acesso de cadastros antigos; só uma senha ainda inicial pode ser substituída no reenvio. Não há envio automático de e-mail nem de WhatsApp. Falha ao abrir o WhatsApp mantém o cadastro salvo e oferece reabrir a conversa ou copiar o link, sem cadastrar o aluno novamente. Solicitações pendentes ou rejeitadas continuam bloqueadas; o acesso de emissão pertence ao personal responsável.

Instalações existentes precisam aplicar a migração [PHP/MySQL](../../backend-php/migrations/20261126_student_training_group.sql) ou a migração Prisma correspondente antes de atualizar o backend. A migração adiciona somente o grupo, com valor vazio para cadastros existentes; os demais dados são preservados.

Permitir ao professor cadastrar alunos e acompanhar treinos concluídos, corridas, desafios e evolução.

## Frequência mensal implementada

A ficha profissional `/alunos/[id]` apresenta um dashboard fluido: identificação com iniciais, nome e situação real do vínculo; abas Visão geral, Treinos, Progresso e Avaliações; calendário e quatro indicadores; seções Progresso do aluno, Registros de treino, Histórico e observações e Anotações. No desktop, calendário e indicadores ficam lado a lado quando a área útil permite; em telas menores, são empilhados. O menu de três pontos preserva edição, dados e vínculo, exportação, convite, encerramento, exclusão e as áreas anteriores. Treinos abre a rota existente de prescrição; Progresso abre a evolução física existente, mantendo evolução técnica e adaptação social no menu.

A grade compartilha o componente da área do aluno: domingo a sábado, mês em português, navegação entre meses, destaque para hoje, dias concluídos preenchidos e datas futuras discretas. Ao tocar em uma data, abre uma janela central com a contagem do dia, fechada também ao tocar fora. Registros de treino identifica explicitamente os registros manuais; o calendário contabiliza também sessões e atividades concluídas. As seções recolhíveis preservam seu estado após a primeira abertura.

`GET /api/students/:id/workout-calendar?month=AAAA-MM`, implementado no Express e PHP, exige o professor responsável pela ficha e bloqueia vínculos encerrados. Para contas com vínculo ativo, agrega sessões concluídas e conclusões antigas sem sessão, da mesma forma que o calendário do aluno, sem contar duas vezes a conclusão de uma sessão. Inclui atividades complementares, múltiplas atividades por dia e histórico de outros meses. A consulta retorna somente datas e contagens, sem fotografias privadas, comentários ou prescrições. Fichas sem conta ativa continuam exibindo os registros manuais realizados e conclusões antigas de suas rotinas; ausências e previsões não contam como conclusão.

Carregamento e falhas têm indicação explícita e opção de tentar novamente. Respostas de meses anteriores são descartadas ao navegar. O calendário é somente de consulta e usa os temas claro e escuro existentes; não altera contas, registros ou sessões de autenticação.

Os quatro indicadores usam a mesma consulta autorizada do calendário: `total` são conclusões do mês selecionado; `days.length` são dias distintos desse mês; `overview.weeklyAverage` são conclusões dos últimos 28 dias divididas por quatro; `overview.lastDate` é a última conclusão válida até hoje, inclusive fora do mês e da janela recente. A data de referência usa America/Sao_Paulo. Sessões incompletas, abandonadas, futuras e conclusões já vinculadas a uma sessão não entram. Trocar o mês não altera a janela recente. A política anterior de fontes é mantida: conta ativa usa sessões mais conclusões antigas sem sessão; ficha sem conta ativa usa registros manuais realizados mais conclusões antigas. Não há soma de registros manuais de conta ativa com sessões, pois não existe vínculo que permita deduplicá-los.

Não existe chat integrado nem foto no contrato profissional de `Student`: o cabeçalho usa iniciais e omite Enviar mensagem. O envio de credenciais pelo WhatsApp continua em Dados do aluno e vínculo. A consulta de frequência não expõe sessões privadas, fotografias ou APIs exclusivas do aluno. Nenhuma migração de banco é necessária para o dashboard.

Validação: testes de integração Node e PHP/MySQL com contas sintéticas conferem contagens, atividade complementar, mês vazio/inválido, registros manuais, isolamento entre professores e bloqueio após encerramento. Testes de navegador verificam grade, consulta do dia, fechamento pelo fundo, navegação mensal e os dois temas em 393 px.

## Fluxo proposto

Convidar ou cadastrar aluno → confirmar vínculo → consultar histórico permitido → ajustar acompanhamento.

## Critérios de aceitação propostos

Professor sem vínculo ativo não acessa dados; encerrar vínculo revoga acesso futuro sem apagar o histórico do aluno.

Erros devem ser apresentados sem perder dados já preenchidos. Acesso deve respeitar as permissões do usuário, inclusive ao consultar registros diretamente.

## Dados e dependências

Depende de identidade e autorização futuras e do [modelo conceitual](../02-architecture/data-model.md). Persistência e serviços ainda não foram definidos.

## Questões em aberto

Consentimento, múltiplos professores, indicadores de evolução e retenção após desligamento.

## Validação futura

Cobrir fluxo principal, entrada inválida, acesso indevido e repetição de operação. Estes cenários são requisitos de testes futuros, não evidência de testes existentes.
