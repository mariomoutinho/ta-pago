---
{
  "id": "ta-pago.docs.07-ai.task-student-dashboard-redesign",
  "title": "Entrega do dashboard de acompanhamento individual",
  "status": "current",
  "owner": "mariomoutinho",
  "updated_at": "2026-12-08",
  "language": "pt-BR",
  "tags": ["07-ai", "teacher-student", "dashboard"],
  "indexable": false,
  "sources": ["src/components/personal/profile.tsx", "src/components/personal/student-dashboard-header.tsx", "src/components/personal/student-overview-dashboard.tsx", "server/attendance-calendar.ts", "backend-php/src/TrainingSessions.php", "tests/personal/student-dashboard.test.ts", "tests/personal/browser/student-dashboard.spec.ts"],
  "repository": "mariomoutinho/ta-pago",
  "branch": "main",
  "commit_sha": "aaa87fefa966c6c358fc82d3fe3deb418203baeb",
  "version": "1.0.0",
  "authority": "code",
  "audience": ["developer", "reviewer"],
  "sensitivity": "internal",
  "supersedes": [],
  "related_documents": ["ta-pago.docs.03-features.teacher-student-monitoring", "ta-pago.docs.design-system"],
  "framework_version": "Expo 57",
  "domain": "teacher-student"
}
---

# Entrega do dashboard de acompanhamento individual

## Pedido e escopo

Refatorar a ficha profissional `/alunos/[id]` conforme a imagem fornecida: identificação horizontal, quatro abas, calendário ao lado de indicadores, seções compactas e largura fluida. Preservar dados, permissões e ações. Não publicar automaticamente em produção. A implementação usa a rota e o componente existentes, com dependências já instaladas e tokens compartilhados.

Estado inicial: raiz E:/ta-pago, branch feat/capacitor-mobile-platform, HEAD 3d09459, remoto mariomoutinho/ta-pago. Os dois wrappers Gradle e arquivos pessoais/APKs preexistentes ficam fora da tarefa. A revisão documental continua ancorada no commit real configurado em knowledge/config.json; não representa um SHA futuro.

## Mudanças e arquivos

- `profile.tsx`: integra o dashboard somente na visão profissional, mantém o acompanhamento do aluno e as áreas anteriores, oferece nova tentativa no erro inicial e carrega programas/modelos apenas quando necessários. Sobrescreve o limite de largura com 100%, usando padding 24/16 px.
- `student-dashboard-header.tsx`: identificação, iniciais, estado real do vínculo, decoração discreta, abas uniformes e menu de três pontos. Treinos abre a prescrição existente; Progresso abre a evolução física. O menu mantém edição e acesso a dados/vínculo, avaliações, treinamentos, evolução técnica, adaptação social e histórico.
- `student-overview-dashboard.tsx`: consulta única para calendário/indicadores, grade responsiva, estados de carregamento/erro/vazio e seções recolhíveis. Anotações mantêm inclusão, edição e exclusão pelos componentes existentes. O histórico mostra ocorrências reais e acesso à consulta completa. Registros de treino preserva os registros manuais e gráficos existentes, identificando sua fonte.
- `workout-calendar.tsx`: opções aditivas de apresentação integrada, compacta e título. O uso padrão do calendário do aluno permanece disponível. A consulta do dia mantém data e contagem sem expor conteúdo privado.
- `professional-breadcrumb.tsx` e `professional-layout.tsx`: contexto do nome do aluno no caminho superior; conserva tema, notificações, perfil, permissões e estado do menu lateral.
- `shared/student-calendar.ts`, `server/attendance-calendar.ts` e `backend-php/src/TrainingSessions.php`: extensão aditiva `overview`, com paridade Express/PHP. Sem migração ou alteração de rotas/permissões.
- Testes: `tests/personal/student-dashboard.test.ts`, `tests/personal/browser/student-dashboard.spec.ts`, regressões atualizadas em `tests/personal/browser/app.spec.ts`, `backend-php/tests/student-dashboard.php`, `scripts/php/student-dashboard-test.mjs` e comando `php:dashboard-test` no package.json.
- Documentação de acompanhamento e design system atualizada; inventários de código e conhecimento reconstruídos com a âncora existente.

## Investigação e cálculos

A inconsistência anterior vinha de fontes diferentes: o calendário profissional contava sessões concluídas e conclusões antigas, enquanto os indicadores usavam apenas registros manuais. Agora ambos vêm da consulta autorizada de frequência.

Conclusões do mês são a soma das contagens do mês selecionado; dias treinados são datas distintas. A média usa conclusões dos últimos 28 dias, incluindo hoje, divididas por quatro; não muda ao navegar entre meses. O último treino é a última conclusão válida até hoje, mesmo fora dessas janelas. A referência usa America/Sao_Paulo e datas locais das sessões.

Sessões incompletas, abandonadas e futuras ficam fora. `WorkoutCompletion` com `sessionId` não é contado novamente. Para conta ativa, preserva-se a política de sessões mais conclusões antigas sem sessão; sem conta ativa, registros manuais realizados mais conclusões antigas. Não se somam registros manuais da conta ativa às sessões porque não há vínculo para deduplicá-los. Consultas de sessões/conclusões cobrem o mês e a janela recente, com consulta separada da última data. O histórico manual sem conta ativa é filtrado pelo status realizado. A resposta contém agregados e datas, sem fotografias ou detalhes privados.

## Verificação

- Build web, typecheck do aplicativo e typecheck do servidor aprovados.
- Cinco testes de API aprovados: fontes, deduplicação, estados, janelas, última conclusão fora da janela, autorização, validação e cache privado.
- Dezenove verificações PHP/MySQL aprovadas; lint de 47 arquivos PHP aprovado.
- Nove testes de navegador aprovados: claro/escuro, professor/administrador, dez larguras, menu recolhido, navegação mensal e por dia, anotações persistidas, histórico, opções de vínculo/exportação, progresso, avaliações, treinos, edição de cadastro, estados vazios e falha com nova tentativa. As regressões de cadastro e calendário existentes também passaram.
- Lint dos componentes novos e afetados diretamente pelo dashboard sem erros ou avisos. O lint global conserva sete erros e 11 avisos em componentes anteriores; dois avisos antigos de imports não usados em profile foram removidos.
- `docs:validate` aprovado. `docs:test`: 32/34; `code:test`: 17/20. Permanecem falhas anteriores de symlinks/proveniência Git no Windows, sem alteração dos extratores para contorná-las.
- `code:inventory`, `code:check` e `knowledge:check` aprovados após reconstrução: 5607 entidades, 4279 relações e 9935 chunks no manifesto consolidado. Uma repetição de knowledge:build encontrou erro de abertura do arquivo no Windows; a conferência posterior confirmou o manifesto atualizado.

Capturas reais com dados sintéticos: `data/student-dashboard/{light,dark}-{320,360,390,430,768,1024,1280,1366,1440,1920}.png`, além de `{light,dark}-collapsed.png`, `-previous-month.png`, `-notes.png` e `unlinked-empty.png`. Capturas desktop e mobile dos dois temas foram inspecionadas. Logs ficam em `data/student-dashboard-*.log`. Artefatos em data são locais e ignorados pelo Git; os testes reproduzem as capturas.

## Diferenças e limites

Não há chat integrado; Enviar mensagem é omitido. O envio real de acesso pelo WhatsApp permanece em Dados do aluno e vínculo. O contrato profissional de Student não disponibiliza foto; são usadas iniciais, sem reutilizar avatares sociais através de uma permissão diferente. Os estados de vínculo são os já existentes, sem inventar convite pendente.

Não foram criados gráficos fictícios nem uma nova API de sessões privadas do aluno para o professor. Evolução física, técnica e social continuam usando seus registros reais anteriores; a seção manual não é apresentada como histórico detalhado de sessões.

A busca local knowledge:context inicialmente retornou INVALID_EVIDENCE; a investigação foi complementada pela leitura direta dos arquivos e testes. Nenhuma API de RAG ou serviço cobrado foi usado. A validação web não equivale a teste em aparelho Android/iOS. Esta tarefa não gera APK, não instala aplicativo e não faz deploy do site.
