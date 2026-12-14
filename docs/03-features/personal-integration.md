---
{
  "id": "ta-pago.docs.03-features.personal-integration",
  "title": "Módulo Personal integrado",
  "status": "proposed",
  "owner": "mariomoutinho",
  "updated_at": "2026-12-14",
  "language": "pt-BR",
  "tags": [
    "03-features"
  ],
  "indexable": true,
  "sources": [
    "server/google-auth.ts",
    "backend-php/src/GoogleAuth.php",
    "src/components/personal/google-login.web.tsx",
    "src/app/entrar.tsx",
    "src/constants/login.ts",
    "src/components/personal/login-atmosphere.tsx",
    "src/components/personal/login-layout.tsx",
    "src/components/personal/login-controls.tsx",
    "src/components/personal/welcome-carousel.tsx",
    "src/components/studio/illuminated-border.tsx",
    "tests/personal/browser/login-redesign.spec.ts",
    "src/components/personal/admin-atmosphere.tsx",
    "src/components/personal/admin-dashboard.tsx",
    "tests/personal/browser/administration.spec.ts",
    "backend-php/tests/admin-profiles.php",
    "scripts/php/admin-test.mjs",
    "shared/load-evolution.ts",
    "backend-php/tests/session-persistence.php",
    "src/components/student/load-evolution.tsx",
    "src/components/student/load-chart.tsx",
    "src/components/student/routine-banner.tsx",
    "src/components/student/execution-history.tsx",
    "tests/personal/load-evolution.test.ts",
    "tests/personal/browser/load-evolution.spec.ts",
    "src/components/student/routine-glow.tsx",
    "src/components/student/routine-details.tsx",
    "src/components/student/routine-action.tsx",
    "src/components/workouts/feedbacks.tsx",
    "shared/workout-execution.ts",
    "src/features/personal/rest-sound.ts",
    "scripts/generate-rest-sound.mjs",
    "src/components/workouts/set-counter.tsx",
    "src/components/workouts/student-progress.tsx",
    "src/components/workouts/rest-timer.tsx",
    "src/components/workouts/completion-dialog.tsx",
    "src/features/personal/workout-session-storage.ts",
    "src/features/personal/workout-session-storage.native.ts",
    "prisma/migrations/20261126190000_feedback_completion/migration.sql",
    "backend-php/migrations/20261126_feedback_completion.sql",
    "src/app/treinos.tsx",
    "src/components/student/program-list.tsx",
    "src/components/student/list-styles.ts",
    "src/components/student/page-header.tsx",
    "src/components/workouts/plans.tsx",
    "src/components/student/home.tsx",
    "src/components/student/layout.tsx",
    "src/components/student/profile.tsx",
    "src/components/student/profile-visuals.tsx",
    "tests/personal/browser/student-profile.spec.ts",
    "tests/personal/browser/student-profile-local.spec.ts",
    "src/constants/focus.ts",
    "shared/student-calendar.ts",
    "server/admin.ts",
    "src/components/personal/admin-account-dialog.tsx",
    "backend-php/migrations/20261127_admin_teacher_access.sql",
    "backend-php/src/Admin.php",
    "src/app/administracao.tsx",
    "shared/admin.ts",
    "tests/personal/admin.test.ts",
    "src/components/personal/password-field.tsx",
    "src/components/personal/login-form.web.tsx",
    "src/features/personal/remembered-login.ts",
    "src/features/personal/remembered-login.native.ts",
    "tests/personal/remembered-login.test.ts",
    "shared/password.ts",
    "tests/personal/password-policy.test.ts",
    "src/app/notificacao.tsx",
    "backend-php/src/AndroidPush.php",
    "server/android-push.ts",
    "src/features/personal/android-push.web.ts",
    "tests/personal/notification-worker.test.ts",
    "server/student-access.ts",
    "server/student-credentials.ts",
    "src/components/student/account-password.tsx",
    "src/features/personal/initial-password-prompt.ts",
    "src/features/personal/initial-password-prompt.native.ts",
    "backend-php/tests/student-credentials.php",
    "scripts/php/access-test.mjs",
    "src/app/ativar.tsx",
    "src/features/personal/whatsapp-window.ts",
    "src/features/personal/whatsapp-window.web.ts",
    "src/features/personal/enrollment-sharing.ts",
    "tests/personal/student-access.test.ts",
    "backend-php/src/Enrollment.php",
    "src/components/personal/shell.tsx",
    "backend-php/src/News.php",
    "server/news.ts",
    "shared/notifications.ts",
    "src/app/alunos/cadastros.tsx",
    "src/app/alunos/link.tsx",
    "src/app/_layout.tsx",
    "backend-php/src/Push.php",
    "backend-php/src/PushCron.php",
    "backend-php/public/notifications-sw.js",
    "server/push.ts",
    "src/components/personal/enrollment-notifications.tsx",
    "src/features/personal/push-device.web.ts",
    "tests/personal/push.test.ts",
    "tests/personal/push-device-web.test.ts",
    "backend-php/tests/push.php",
    "src/app/cadastro/[token].tsx",
    "server/app.ts",
    "server/import-compasso.ts",
    "prisma/schema.prisma",
    "shared/questionnaire.ts",
    "src/components/personal/profile.tsx",
    "backend-php/src/Auth.php",
    "backend-php/config.example.php",
    "tests/personal/auth-policy.test.ts",
    "tests/personal/browser/app.spec.ts",
    "src/components/personal/dashboard.tsx",
    "tests/personal/browser/dashboard-redesign.spec.ts",
    "src/components/personal/formatted-field.tsx",
    "src/features/personal/input-format.ts",
    "src/components/personal/forms.tsx",
    "tests/personal/input-format.test.ts",
    "docs/03-features/student-training-sessions.md",
    "server/training-sessions.ts",
    "backend-php/src/TrainingSessions.php",
    "shared/workouts.ts",
    "shared/series.ts",
    "shared/preset-summary.ts",
    "src/components/workouts/series-editor.tsx",
    "tests/personal/series-duration.test.ts",
    "tests/personal/workouts.test.ts",
    "backend-php/src/Workouts.php",
    "backend-php/tests/series-duration.php",
    "scripts/php/test.mjs",
    "scripts/php/news-test.mjs",
    "backend-php/tests/news.php",
    "tests/personal/enrollment.test.ts"
  ],
  "repository": "mariomoutinho/ta-pago",
  "branch": "main",
  "commit_sha": "aaa87fefa966c6c358fc82d3fe3deb418203baeb",
  "version": "4.34.0",
  "authority": "proposal",
  "audience": [
    "developer",
    "ai_agent",
    "reviewer"
  ],
  "sensitivity": "internal",
  "supersedes": [],
  "related_documents": [],
  "framework_version": null,
  "domain": "teacher-student"
}
---

# Módulo Personal integrado

## Acesso com Google

O navegador e PWA oferecem Continuar com Google após configurar o cliente OAuth Web no servidor. A implementação aceita Gmail verificado, vincula a conta existente pelo e-mail sem mudar a senha ou cria somente aluno; o identificador Google estável fica em User.googleSubject. A autorização profissional continua obrigatória. Sem credenciais, o botão fica oculto. A mensagem de login agora diz Digite sua senha, sem limitar visualmente o acesso a quatro dígitos. Consulte [ativação, migration, proteções e limites](../06-operations/google-login.md).

## Faixa de tempo nos presets e prescrições

O campo Tempo (s) das linhas de séries aceita um inteiro, como 30, ou uma faixa crescente, como 30-45 (também com travessão curto: 30–45). Ambos os limites são inteiros não negativos, até 1.000.000 segundos. A faixa é persistida em durationSeconds e durationSecondsMax no JSON da linha, preservada ao salvar, copiar, aplicar e editar presets e treinos. O resumo e a prescrição do aluno exibem 30-45 s; valores fixos anteriores continuam compatíveis. O campo Série/rep aceita 3/1, 3x1 ou 3×1. Intervalo permanece inteiro. A faixa descreve o tempo de execução prescrito; não altera o cronômetro de descanso. Express e PHP validam que o limite final não antecede o inicial.

## Meu perfil do aluno

A rota /perfil reutiliza StudentLayout (marca, alternância de tema, notificações e navegação inferior) e Page, Card, Button, Field, Label e Notice. A apresentação segue a referência aprovada: identificação da página, card de identidade autenticada, Meus treinos, cards dos professores vinculados, ação independente de conexão e Conta. ProfileCard aplica padding de 16 px e raio de 14 px; o conteúdo usa margens laterais do Focus e intervalos de 16 px. Ações mantêm altura mínima de 44 px e o conteúdo permite rolagem natural acima da navegação.

StudentIdentity mostra nome e e-mail da sessão, com ícone de usuário, gradiente vermelho e divisor vertical. O contrato User existente não possui fotografia de avatar; o redesign não adiciona campo, upload, API ou migração. ProfileGlow usa SVG e tokens de tema para iluminação vermelha discreta, com opacidade reduzida no tema claro. Os cards claros usam superfícies claras; os estados do vínculo usam neutros e vermelho translúcido.

Professores e objetivos vêm de /me/students, e os treinos de /me/workout-plans. Vínculo encerrado não é apresentado como ativo, objetivo vazio é indicado sem preencher dados fictícios e o convite continua usando /me/claim. Conexão pode adicionar outro vínculo sem encerrar o existente. O botão de saída usa o mesmo logout; nenhuma regra de autenticação foi alterada. A página inclui estados de carregamento, erro com repetição e ausência de professor ou treino publicado.

Os testes de navegador usam dados sintéticos e validam identidade, convite, acompanhamento, treinos, grupos, logout, temas, espaçamentos e larguras de 320, 360, 390, 393, 430, 768 e 1440 px. A revisão local optativa com RONALDO_LOCAL_REVIEW=1 usa o Ronaldo existente apenas para capturas, cria e remove uma sessão temporária própria e compara fingerprints de contas, vínculos, rotinas e conclusões para detectar mudanças indevidas. Capturas e relatórios locais não entram no catálogo nem no Git.

## Persistência do acesso

O login permanece válido no servidor até sair da conta ou revogar o acesso. PHP e Express deixaram de encerrar o acesso automaticamente após 12 horas. Novas sessões usam a data técnica 9999-12-31; sessões antigas ainda válidas são promovidas ao novo comportamento quando autenticam uma requisição. Sessões já expiradas, excluídas ou de contas sem autorização não são reativadas.

No navegador, o cookie HttpOnly e SameSite=Strict dura até 400 dias e é renovado durante o uso; em produção continua Secure. Apagar dados do navegador, usar janela privada ou atingir limites próprios de retenção do navegador pode exigir novo login. O aplicativo nativo mantém o token no SecureStore. Atualizações preservam a tabela Session e não substituem cookies ou tokens válidos. O botão Sair revoga a sessão no banco e remove a credencial do dispositivo.

Os testes de autenticação com SQLite cobrem reabertura após 350 dias, nova instância do servidor, renovação do cookie, promoção de sessão antiga válida, rejeição de sessão expirada, token nativo e revogação ao sair. O ensaio PHP executa o trait real de sessão com armazenamento sintético em memória, incluindo manutenção das restrições de autorização.

O acompanhamento Compasso foi incorporado ao aplicativo Expo Tá Pago com componentes compartilhados, logo TP e cores preto, branco e vermelho. Não depende de iframe nem de manter o aplicativo anterior aberto.

## Funcionalidades

Personal: alunos com saúde opcional, programas, modelos versionados, avaliação inicial com 33 perguntas, 13 critérios técnicos, registros mensais/físicos/de treino/sociais e notas. Sete abas organizam perfil, avaliações, evolução, treinamento, critérios técnicos, adaptação social e histórico. Gráficos usam valores numéricos registrados; critérios qualitativos não recebem notas inventadas. Avaliações concluídas são imutáveis, e correções de registros preservam valores anteriores no histórico.

Aluno: aceita convite de uso único, consulta seu acompanhamento, preenche respostas de avaliações em rascunho, exporta seus dados e encerra o vínculo. O encerramento remove o acesso do personal, mas mantém o histórico disponível ao aluno. O personal não pode excluir um cadastro já vinculado; a exclusão definitiva pertence à conta do aluno. Antes de vincular, o cadastro é gerido pelo personal.

## Formatos no cadastro de alunos

As datas do cadastro e da edição aparecem em DD/MM/AAAA, com máscara automática e placeholder `__/__/____`. Datas já preenchidas são apresentadas no formato brasileiro; datas completas voltam ao formato ISO somente no estado enviado aos schemas e à API. Datas incompletas ou impossíveis continuam inválidas, sem correção automática de dia/mês. Campos opcionais vazios permanecem opcionais.

O telefone mostra o placeholder `(__) _ ____ ____`, insere DDD e separadores durante a digitação e usa teclado telefônico. Celulares são apresentados como `(11) 9 1234 5678`; telefones fixos com oito dígitos também são aceitos. A colagem de número brasileiro com +55 é normalizada. Números internacionais legados não são truncados apenas pela exibição; novas edições seguem a máscara brasileira. A ficha pública pelo link usa os mesmos componentes e mantém a apresentação brasileira na revisão.

Validação em 01/11/2026: seis testes de formatação verificam colagem, valores parciais, limpeza, datas ISO existentes, calendário/ano bissexto, campos opcionais e telefones. Dois cenários de navegador verificam cadastro manual, correção de data inválida, payload ISO, reabertura para edição e o fluxo público completo com revisão, envio e aprovação. Typecheck e os seis testes do pacote passaram. As suítes documentais e de extração mantiveram as cinco falhas anteriores de links simbólicos/proveniência registradas no [relatório de evolução](../06-operations/relatorio-evolucao-2026-10-27.md). Aparelhos físicos não foram testados.

## Painel do personal

PersonalDashboard apresenta Seus alunos e Acompanhamento lado a lado quando a largura real do conteúdo permite, com Treinos abaixo ocupando toda a largura. A seção Treinos distribui seis atalhos em três, duas ou uma coluna, conforme o espaço medido; em telas pequenas, os painéis e ações superiores também se empilham. A saudação e a inicial usam a conta autenticada, com o período do dia em America/Sao_Paulo.

Os controles usam ícones Lucide, contornos arredondados, setas vetoriais dentro de superfícies compactas e os tokens semânticos Warm Athletic. Adicionar aluno é primário; Link de cadastro usa contorno laranja. O cartão Meus alunos mantém as contagens reais de ativos, pausados e inativos, em degradê primaryAction/primaryHover com onPrimary. Acompanhamento mostra até cinco registros existentes, com ícone de pessoa, nome, objetivo quando disponível e navegação para a ficha. Os cards usam superfícies grafite no tema escuro e creme no claro. Page, Card, Dialog, StudentForm, controles de foco e RoutineGlow são reutilizados; não há nova dependência, mudança de endpoints ou dados fixos da referência.

O cadastro permanece no diálogo existente, com os mesmos campos e destino após salvar. Todos os atalhos conservam suas rotas. Carregamento e falhas mostram contagens indisponíveis em vez de zeros fictícios; a lista vazia tem orientação própria, e falhas oferecem nova tentativa. Os testes dashboard-redesign cobrem professor e administrador nos dois temas, alternância dinâmica, dados reais sintéticos, larguras de 320 a 1440 px, três colunas no desktop, cadastro, destinos e estados de carregamento/erro/vazio. O teste anterior do painel complementa a regressão. Capturas usam somente contas sintéticas locais; web responsiva é verificada, sem presumir ensaio em aparelhos físicos ou PWA instalada.

## Autorização de contas de personal

O cadastro público cria somente contas de aluno. A interface não oferece o perfil personal; PHP e Express recusam requisições com esse papel com HTTP 403 antes de criar conta ou sessão. Dados enviados pelo cliente, como nome, ID ou supostas aprovações, não concedem autorização.

Contas existentes de personal precisam constar em uma lista de IDs autorizados no servidor: `authorizedPersonalIds` no config.php privado do PHP, ou `PERSONAL_AUTHORIZED_IDS` no Express, com IDs separados por vírgula. Lista ausente ou vazia bloqueia todos os personals. Login e cada leitura de sessão verificam essa política, inclusive para tokens nativos e sessões anteriores à restrição. Contas, alunos e treinos não são excluídos nem convertidos ao restringir o acesso.

A autorização profissional aceita os IDs configurados no servidor e contas de professor criadas pelo administrador com User.professionalAuthorized. Somente POST /admin/teachers atribui essa autorização no aplicativo; campos forjados no cadastro público não são aceitos. Criar professor exige nome, e-mail único e senha com pelo menos seis caracteres e não concede administração. Os IDs administrativos continuam exclusivamente na configuração privada, fora do repositório e do catálogo. As notificações Web Push e Android também reconhecem os professores autorizados pelo administrador. Não há promoção automática de contas de aluno.

Administração permite redefinir senhas de contas com login, preservando espaços e Unicode, e invalida todas as sessões da conta após a gravação. Cadastros sem login não oferecem essa ação. Excluir aluno exige confirmação explícita: para uma conta de aluno, remove todos os perfis vinculados e seus treinos, conclusões, avaliações e históricos, além das sessões e da conta; para uma ficha sem login, remove apenas a ficha e seus históricos. A operação é transacional e não permite excluir professores ou administradores. A interface mostra o alcance e a irreversibilidade antes de confirmar. Senhas e hashes não são retornados na listagem.

O painel administrativo apresenta tabela compacta no desktop e lista no celular, indicadores filtráveis de professores, alunos e alunos sem login e menu contextual com as operações existentes. GET /admin/profiles aceita access=all ou access=withoutLogin, combinados com role, q e page. O filtro é aplicado antes da paginação de 25 registros; counts representa o conjunto autorizado completo. hasLogin continua derivado da presença da conta, sem inferência por atividade. Os responsáveis incluem todos os nomes dos vínculos registrados. As fotos usam o endpoint de avatar existente, com fallback para iniciais. As consultas de responsáveis são agrupadas em memória e as de avatar são limitadas à página; a implementação ainda materializa os metadados administrativos antes da filtragem e não promete paginação SQL em grandes volumes. Não houve migração de banco ou alteração de privilégios. Consulte a [revisão administrativa](../04-development/administration-review.md).

Validação: cinco testes de política com SQLite real cobrem cadastro forjado, cadastro de aluno, personal autorizado, outra conta com o mesmo nome e revogação de sessões/cookies/tokens existentes. A suíte PHP verifica os mesmos bloqueios e preserva as operações de alunos e treinos. As fixtures de personal passaram a ser provisionadas diretamente no banco sintético; não usam mais cadastro público de personal. Dois testes de navegador verificam cadastro de aluno sem opção personal e edição da biblioteca por um personal autorizado.

Execução em 01/11/2026: 85 verificações HTTP PHP e migração sintética passaram; a suíte Personal teve 96 testes aprovados e uma falha anterior em import.test.ts ao executar o launcher Prisma no Windows. Os dois cenários de navegador e as verificações de tipos passaram. As suítes documentais e de extração mantiveram as cinco falhas anteriores de links simbólicos/proveniência já descritas no [relatório de evolução](../06-operations/relatorio-evolucao-2026-10-27.md). A publicação foi conferida por bloqueio HTTP 403 do cadastro de personal, integridade do bundle, saúde da API e preservação do manifesto PWA. Não foi executado login com a senha real do responsável nem teste em aparelho físico.

## Apresentação na entrada

A entrada mantém a marca oficial e o slogan “Presença. Evolução. Resultado.”. LoginLayout organiza hero e formulário em duas colunas no desktop e uma coluna rolável no celular. A atmosfera usa três curvas luminosas estáticas, superfícies quentes e reflexos localizados nos dois temas. O halter transparente é um recurso gerado por IA, sem alteração das logos.

O carrossel existente preserva suas três mensagens. O intervalo é de 6 segundos e a transição dura 500 ms. Há controle de pausa/retomada, seleção manual e gesto lateral; interação manual ou foco pausa o avanço. Movimento reduzido desativa a reprodução automática e a animação. AppState e hover também suspendem o temporizador.

O formulário aceita e-mail, senha ou PIN inicial de quatro dígitos pelo fluxo existente. Não oferece nome de usuário nem recuperação pública de senha, pois esses serviços não existem. Preserva seleção e remoção de contas lembradas, preenchimento seguro pelo gerenciador do navegador, cadastro público de aluno e redirecionamento por perfil. Não armazena senha em localStorage/sessionStorage. O bloqueio de submissão evita requisições duplicadas.

Oito testes sintéticos cobrem os dois temas, larguras de 320 a 1920 px, autenticação por perfil, primeiro acesso, cadastro, contas lembradas, submissão única e movimento reduzido. A página permanece rolável com altura reduzida; teclado e aparelhos nativos físicos ainda precisam de validação. Consulte o [relatório da revisão](../04-development/login-redesign-review.md).

## Central de novidades do personal

Em celulares, o sino fica na mesma linha da marca T? Pago, no canto superior direito, respeitando o padding horizontal de 18 px do cabe?alho. Tema e sa?da ficam na linha abaixo. Em telas maiores, o sino ? o ?ltimo controle ? direita.

O sino no cabe?alho abre uma janela com as 100 novidades mais recentes, limitadas a 90 dias ou ? reten??o configurada, se menor. Inclui cadastros enviados, conclus?es de treino e feedbacks. Um c?rculo vermelho sinaliza itens n?o lidos. GET /notifications/summary atualiza a quantidade a cada 15 segundos enquanto o app est? ativo e ao retornar ao primeiro plano. GET /notifications/feed devolve somente eventos do personal autenticado; alunos e outros profissionais n?o acessam seus avisos.

Abrir a janela n?o apaga os avisos. Tocar em um item registra sua leitura e abre o destino; Marcar todas como lidas registra os itens apresentados. POST /notifications/read valida os IDs contra os eventos do pr?prio personal. A leitura persiste por conta no servidor, compartilhada entre aparelhos, com grava??o at?mica e trava. Cadastros pendentes abrem diretamente /alunos/cadastros, com Ver ficha, Aprovar e Recusar, sem exigir rolagem pela p?gina do link. Link de cadastro permanece dispon?vel separadamente.

No primeiro acesso compatível, o aplicativo apresenta “Receber notificações?”, com “Permitir notificações” e “Agora não”. O pedido do sistema acontece ao tocar em Permitir. A escolha é lembrada neste aparelho; PWA instalado e APK têm convites próprios. O sino mantém as opções de ativar/desativar. No iPhone/iPad, Web Push exige iOS/iPadOS 16.4 ou superior e abertura pelo ícone da tela inicial. O APK Android 1.1.0 usa Firebase Cloud Messaging e canal nativo, com vínculo por conta e abertura do destino autenticado ao tocar. A versão 1.0.0 requer atualização; a implementação Expo executada fora desse contêiner continua sem provedor push. Consulte o [guia Android](../06-operations/android-apk.md).

Se a inscrição Web Push falhar após a permissão, o aplicativo mantém as notificações desativadas e permite tentar novamente. No Brave, orienta conferir “Usar serviços do Google para mensagens push” em Configurações > Privacidade e segurança; em outros navegadores, orienta conferir conexão e configurações. Permissão bloqueada recebe mensagem própria. O erro técnico do provedor não é apresentado diretamente e as novidades continuam disponíveis pelo sino. Erros da API preservam sua mensagem e desfazem a inscrição.

O PWA usa Push API, VAPID ES256 e worker dedicado sem cache offline. A notifica??o do sistema diz Novidade no T? Pago, com texto gen?rico, sem nomes ou informa??es de sa?de; tocar abre /notificacao e o setor do aviso ap?s autentica??o. Sair remove a inscri??o deste aparelho. Chaves e inscri??es cifradas permanecem no armazenamento privado existente; leituras ficam no subdiret?rio read. Preservar ambos nos deploys e backups.

Cadastro, conclus?o e feedback disparam somente ap?s a confirma??o da transa??o. Duplicatas preservam o ID e n?o geram novo evento. O despachante mant?m IDs enviados por aparelho, repete falhas com espera progressiva e descarta inscri??es 404/410. Eventos anteriores ? ativa??o ou com mais de 24 horas n?o geram push. V?rios eventos podem ser agrupados em um aviso gen?rico. A entrega depende de permiss?o, conex?o e configura??es do aparelho. Somente endpoints HTTPS de Google, Apple, Mozilla e Windows explicitamente permitidos s?o aceitos; redirecionamentos s?o rejeitados.

Valida??o local: 17 testes de API Node e tr?s cen?rios de navegador passaram, verificando isolamento entre profissionais, leitura persistente, convite inicial, ponto vermelho, abertura direta da an?lise e apresenta??o gen?rica pelo worker. A su?te PHP passou 138 verifica??es HTTP e os ensaios de migra??o. Aparelhos f?sicos n?o foram testados nesta altera??o. Refer?ncias: [Notifications API](https://developer.mozilla.org/en-US/docs/Web/API/Notifications_API), [Web Push no WebKit](https://webkit.org/blog/13966/webkit-features-in-safari-16-4/), [VAPID RFC 8292](https://www.rfc-editor.org/rfc/rfc8292).

## Confirmação do cadastro por link

Após o envio bem-sucedido do formulário público, a confirmação informa: “Seu perfil foi criado com sucesso! Agora, aguarde a análise e aprovação do seu personal.” A mensagem substitui o aviso anterior sobre criação de conta. O fluxo permanece pendente de aprovação pelo profissional; a mudança é somente de texto e não altera criação de contas, vínculo ou liberação de acesso.

## Persistência e operação

SQLite local em data/tapago.db, ignorado pelo Git, separado do banco RAG. O arquivo não possui criptografia de conteúdo: acesso ao sistema operacional e backups precisam ser controlados. Não enviar prontuários, exportações nem credenciais ao catálogo de conhecimento.

Use personal:setup para migrações e seed idempotente, personal:build e personal:start para servir em localhost:3003. Leia [ambiente local](../04-development/local-setup.md) para importar o banco anterior sem alterar a origem. O login anterior é mantido após a importação; sessões exigem novo login.

## Configuração

PERSONAL_DATABASE_URL define SQLite; PERSONAL_API_PORT e PERSONAL_API_HOST definem escuta. PERSONAL_APP_ORIGINS lista origens web permitidas, separadas por vírgula. EXPO_PUBLIC_PERSONAL_API_URL define endereço público da API para dispositivo; jamais coloque segredo em variável EXPO_PUBLIC. COOKIE_SECURE=true é necessário ao operar com HTTPS. Produção exige configuração própria de HTTPS, backup, operação e validação em dispositivos. Não há deploy público nesta entrega.

## Disponibilidade e acesso ap?s aprova??o

A ficha p?blica solicita Disponibilidade em dias por semana com teclado num?rico e valor de 1 a 7. O campo Dias de atividade por semana continua descrevendo a pr?tica atual. Para preservar fichas anteriores, a disponibilidade continua armazenada como texto; o novo formul?rio envia N dias por semana. Na aprova??o, esse valor determina weeklyFrequency quando estiver nesse formato; fichas legadas conservam a regra anterior.

Ao aprovar, a interface reserva uma janela durante o toque e abre a conversa do WhatsApp com mensagem pronta. O professor confirma o envio; não há envio automático. Para e-mail sem conta, a emissão cria a conta de aluno com senha numérica aleatória de quatro dígitos e vínculo ativo, em transação. A mensagem contém e-mail, senha inicial e link de login com e-mail preenchido. A aprovação é mantida se a abertura da mensagem falhar, com erro explícito. Enviar acesso pelo WhatsApp permite repetir nas fichas aprovadas e nas opções do cadastro manual. Reenvio de senha ainda inicial gera outros quatro dígitos; senha pessoal nunca é substituída por esse fluxo.

POST /enrollment/requests/:id/access exige personal proprietário, ficha aprovada e vínculo não encerrado. POST /students/:id/access aplica a mesma regra para fichas existentes. Ambos reutilizam a emissão de acesso do cadastro manual. E-mail que já possui conta preserva a senha e recebe Invitation para aceitar o vínculo, quando necessário: token aleatório de 32 bytes, somente hash persistido e validade de 48 horas. As rotas públicas de ativação anteriores continuam disponíveis e não redefinem contas existentes. E-mail profissional é recusado na emissão de acesso de aluno.

Se já existe conta com esse e-mail, a tela exige a senha atual e usa o fluxo autenticado de aceite. Se o aluno já está vinculado e possui senha pessoal, a mensagem aponta para /entrar?email=EMAIL e não contém senha. Nenhuma mensagem real foi enviada durante a validação. Testes Node verificam escopo, aprovação, senha inicial, troca, persistência das sessões, convites legados e preservação da senha existente; o navegador percorre a mensagem interceptada, login preenchido, troca opcional inicial e configurações nos dois temas. `npm run php:access-test` usa um banco MySQL sintético exclusivo.

## Senhas de acesso

Cadastro público, ativação por convite e novas senhas pessoais exigem pelo menos seis caracteres, sem exigir combinação de tipos. Espaços são preservados. Express conta pontos de código Unicode por `Array.from`; PHP usa `mb_strlen`, evitando aceitar três emojis como seis caracteres. O login também aceita os quatro dígitos emitidos para acesso inicial, sujeitos ao limite de tentativas já existente. O hash inicial recebe o prefixo de formato `initial-pin:`, interpretado pelos verificadores Node e PHP; o DTO autenticado inclui apenas `passwordChangeSuggested`, sem hash ou senha. Não há nova coluna nem migração de contas existentes. Ao trocar a senha, o hash é substituído pelo formato pessoal e a sugestão termina.

O primeiro acesso oferece Alterar senha e Agora não. Meu perfil > Configurações da conta reabre a alteração a qualquer momento. PUT /auth/password exige autenticação, senha atual válida e nova senha de pelo menos seis caracteres; a interface exige confirmação. A gravação mantém as sessões conectadas, remove a sugestão inicial e limpa a lembrança antiga de preenchimento no dispositivo. Nenhum professor recebe a senha pessoal. A redefinição administrativa mantém sua regra separada de revogação das sessões.

Validação local em 01/12/2026: 28 testes Node, 32 verificações de acesso PHP/MySQL e quatro fluxos de navegador passaram, incluindo os dois temas e a persistência do login. Tipos, lint dos novos componentes e build web passaram; o perfil profissional mantém dois avisos anteriores de imports sem uso. A suíte PHP geral encontrou uma expectativa antiga de progresso de exercício (400 esperado, 409 devolvido pelos controles de sessão), fora do fluxo de autenticação. As suítes documentais e de código mantiveram as falhas anteriores de links simbólicos/proveniência no Windows. Os ensaios usaram contas sintéticas; não houve envio real de mensagem, alteração de credenciais de alunos existentes nem deploy nesta tarefa.

`shared/password.ts` concentra o mínimo e a mensagem usados pelo cliente e Express. PHP aplica a mesma regra em `Auth.php`. Testes cobrem seis letras, números, símbolos, emojis, espaços e senha de 129 caracteres, rejeição abaixo de seis, ativação com convite e login após ativação. O navegador percorre aprovação, mensagem pronta no WhatsApp e ativação com seis caracteres. A checagem em produção usou somente login de endereço sintético inexistente, sem criar ou modificar contas.

## Diagnóstico de alertas no aparelho

Notifica??es ativadas confirma a inscri??o e a permiss?o informada pelo navegador; n?o comprova exibi??o pelo Android. A interface revalida o estado ao retornar ao primeiro plano e ao abrir as op??es. Testar alerta no celular solicita uma notifica??o local ao worker, sem criar cadastro nem enviar dados a outro aparelho. Testar alerta com app fechado agenda um aviso somente para a inscri??o atual: POST /notifications/test exige propriet?rio, inscri??o v?lida e intervalo m?nimo de 90 segundos entre testes.

O teste fica persistido na inscri??o privada com vencimento em 15 segundos. O cron existente envia na pr?xima execu??o, normalmente em at? 90 segundos; repeti??o ap?s aceite do provedor n?o envia outro teste. Falhas seguem o retry existente. O agendamento n?o cria evento na central nem altera cadastro. A inscri??o de outro personal n?o pode ser usada. Testes usam apenas endpoints sint?ticos e transporte simulado. Aceite do provedor n?o equivale a alerta exibido, e a entrega no celular do respons?vel permanece dependente de teste f?sico.

## Destino ao tocar na notifica??o do celular

O worker solicita imediatamente a apresenta??o do alerta, sem consultar a rede antes. O aviso continua gen?rico e o push do provedor continua sem payload. O destino ? resolvido ao tocar, pelo feed autenticado de /notificacao. N?o adiciona cache offline nem intercepta??o de requisi??es.

Ao tocar, abre URL absoluta na mesma origem por clients.openWindow, que pode retomar o PWA instalado no Android, e tenta focar a janela retornada. Se a abertura falhar, tenta focar e navegar uma janela existente; erros de uma janela n?o interrompem a tentativa nas demais. Destinos externos ou fora de /notificacao s?o ignorados.

A tela pública /notificacao mantém o ID durante a autenticação e consulta novamente o feed do personal autenticado antes de navegar. Um cadastro pendente abre /alunos/cadastros?cadastro=ID, filtrando a ficha correspondente com Aprovar, Recusar e Ver ficha. Ver todos os cadastros recebidos remove o filtro. Treino concluído abre a visão geral do perfil do aluno em /alunos/{id}; feedback abre o treino correspondente; cadastro já aprovado segue o destino atual do feed. O sino utiliza os mesmos destinos. A leitura do evento é registrada ao abrir. Não permite que parâmetros de URL escolham destinos externos ou acessem avisos de outro profissional. Sem evento disponível, abre a central de novidades. Conta de aluno segue para a própria página inicial.

Valida??o: tr?s testes do worker cobrem abertura com app fechado, retorno a janela existente, consulta indispon?vel e bloqueio de URL externa. Cen?rios de navegador verificam entrada pelo aviso, tela espec?fica do cadastro, destino de treino e retomada ap?s login. O toque real no alerta do Android ainda precisa ser conferido ap?s a atualiza??o do worker no aparelho.

## Confirma??o de recebimento no aparelho

Ap?s solicitar showNotification, o worker tenta POST /notifications/receipt na mesma origem, com sess?o, inscri??o atual e booleano de sucesso da apresenta??o. A chamada tem timeout de tr?s segundos e falhas n?o impedem a notifica??o. O endpoint exige personal propriet?rio da inscri??o e grava lastReceivedAt e lastDisplaySucceeded no arquivo privado existente, sob a mesma trava. O despachante grava lastAcceptedAt ao obter aceite do provedor. Sem sess?o v?lida, a confirma??o pode faltar mesmo quando o aviso foi apresentado. Sucesso da API de apresenta??o n?o comprova que o usu?rio viu popup, ouviu som ou leu o aviso; as configura??es do Android continuam determinantes. Nenhum nome ou dado de sa?de ? inclu?do na confirma??o.

## Acessos lembrados e visibilidade da senha

A tela de login oferece Lembrar e-mail e senha, desmarcado por padrão. Após autenticação bem-sucedida, os últimos cinco e-mails autorizados pelo usuário ficam disponíveis para seleção, sem duplicar o mesmo e-mail. Esquecer e-mail remove a entrada dessa lista. Selecionar uma conta não faz login automático nem muda o perfil; as credenciais continuam sendo validadas pela API existente.

Na web, o aplicativo grava somente e-mails em localStorage e solicita o salvamento da senha ao gerenciador do navegador por PasswordCredential/Credential Management quando disponível. O gerenciador controla confirmação, disponibilidade e preenchimento. Navegadores sem essa API continuam com os campos de autocomplete e formulário semântico; nenhuma senha é gravada pelo app em localStorage. Esquecer o e-mail no app não apaga senhas do gerenciador do navegador. A lista começa com os acessos lembrados a partir desta funcionalidade, sem enumerar históricos privados anteriores do navegador.

No aplicativo nativo, a lista e as credenciais optadas são armazenadas com expo-secure-store, usando proteção vinculada ao dispositivo para a senha. Excluir uma entrada ou exceder cinco contas remove sua credencial nativa correspondente. Falhas de armazenamento não invalidam um login que a API já aprovou. Não houve alteração da expiração de sessões, dos cookies ou das permissões de professor/aluno.

PasswordField reutiliza Field e os ícones Lucide com as cores do tema. O botão de olho fica dentro do campo, à direita, com alvo de toque de 44 px, rótulo Mostrar/Ocultar e estado acessível. A senha começa oculta, o valor é preservado ao alternar e o controle também aparece no cadastro de conta e na ativação de aluno.


## Consulta administrativa de perfis

Observado: /administracao lista professores e alunos, com busca por nome ou e-mail, filtro por perfil e páginas de 25 registros. Contas de aluno vinculadas não são duplicadas como fichas; fichas sem conta aparecem como Cadastro sem login, com os professores responsáveis. A consulta retorna somente identificadores, nome, e-mail, perfil, disponibilidade de login e vínculo de professor. Não retorna senhas, hashes ou informações de saúde.

O administrador mantém o perfil personal e recebe uma capacidade adicional pelo ID em configuração privada: PERSONAL_ADMIN_IDS no Express ou authorizedAdminIds no PHP. O ID deve continuar autorizado também como professor. A opção Administração aparece somente para essa capacidade, com proteção de rota e da API GET /api/admin/profiles. Cadastro público e login não aceitam promoção administrativa pelo cliente. A remoção do ID na configuração revoga o acesso em requisições seguintes. Nenhum privilégio é concedido apenas pelo e-mail.

A implementação não oferece edição de perfis nem exibição ou recuperação da senha original. Os backends filtram e paginam em memória a projeção mínima dos cadastros; consultas SQL paginadas serão necessárias se o volume tornar isso insuficiente. A configuração de contas reais e a publicação são operações separadas, não comprovadas pelos testes sintéticos.

## Início do aluno no layout Focus

O card da rotina apresenta contagem real de conclusões e última execução, Ver exercícios, Evolução e Feedbacks. Planilha permanece como aba dentro de Evolução. As visualizações usam snapshots das sessões concluídas, não a carga prescrita. Feedbacks lista todas as conclusões, inclusive sem comentário, com expansão dos dados efetivamente registrados. Consulte [regras, rotas, migrações, cenário ABC e limites](student-load-evolution.md).

A tela de detalhes da rotina inclui um halo vermelho difuso e uma curva luminosa atrás do título e do banner. A decoração usa SVG e tokens existentes, adapta a intensidade aos dois temas, não recebe eventos e fica restrita aos detalhes, sem aparecer na lista ou na execução dos exercícios.

O banner acompanha a alternância de tema: composição escura com iluminação vermelha no tema escuro, imagem específica prateada sobre fundo claro com textos escuros no tema claro. O halo e a curva luminosa permanecem nos dois temas.

Os detalhes em `/treinos?rotina=...` usam o título Minha rotina e uma seta de retorno à listagem. O banner apresenta nome, período, objetivo e nível com uma imagem decorativa de halteres. Status, visibilidade e personal responsável ficam fora da apresentação desta página do aluno; dados, contratos e apresentação profissional permanecem preservados. Orientações existentes continuam disponíveis abaixo do banner.

Cada treino mostra nome, classificação opcional, quantidade real de exercícios, histórico de conclusões e ações com ícones. Ver exercícios é a ação principal; Evolução abre as abas Gráficos/Planilha e Feedbacks abre o histórico de sessões. Consulta e envio de feedback também reutilizam `WorkoutFeedbacks` na execução. A seção aceita zero, um ou vários treinos. A execução do aluno apresenta um único cabeçalho, orientações expansíveis e cronômetro com Pausar/Retomar, Pular e Desfazer no card. Contador e progresso só confirmam a série após o descanso ou imediatamente em intervalo zero. Prescrições usam o descanso do item para transição entre exercícios, separado do intervalo da linha entre séries. Mobilidade sem carga não solicita kg. Veja [estados, persistência, reversão, API e capturas](student-rest-controls.md).

Validação em 29/11/2026: o cenário de navegador do redesign verificou as larguras 320, 390, 430, 768 e 1440, ambos os temas, nomes extensos, múltiplos treinos, imagem carregada, retorno, exercícios, consulta/envio de feedback, conclusão diária sem duplicação e atualização do calendário. O estado vazio foi simulado apenas no teste, pois a API impede publicar uma rotina vazia; erro e nova tentativa também foram verificados. Build web, tipos e lint dos cinco arquivos de interface alterados passaram. A suíte Personal teve 160 testes aprovados e duas falhas fora desta alteração (execução de Prisma na importação no Windows e contagem na busca de exercícios). O lint global apresentou 30 erros e 23 avisos fora dos arquivos alterados; as suítes documentais/de inventário mantiveram cinco falhas de links simbólicos/proveniência. Nenhum aparelho físico foi validado.

Observado: a área do aluno tem cabeçalho com a logo local, identificação ALUNO, tema e acesso às publicações reais de planos. A navegação inferior oferece Início, Treinos e Perfil. O início apresenta a saudação Olá, {nome do aluno}!, usando o nome da conta autenticada, ação Meus treinos, calendário mensal, legenda e resumo do mês. Os convites, vínculos, acompanhamento, grupos e saída da conta ficam no Perfil, preservando os recursos anteriores.

GET /api/me/workout-calendar?month=AAAA-MM existe no Express e no PHP. Exige aluno autenticado e agrega somente conclusões ligadas ao próprio accountId, por data completa dentro do mês. Retorna month, days com date/count e total. Não há limite de 30 registros por rotina nessa consulta, nem alteração do banco. O histórico continua incluindo planos arquivados e rotinas removidas logicamente. O resumo conta treinos, portanto dois treinos no mesmo dia somam dois no total e uma célula treinada.

A data de hoje segue America/Sao_Paulo. A grade inicia no domingo, considera anos bissextos, permite navegar entre meses e diferencia conclusão, dia sem registro, futuro e hoje. Carregamento e falha não aparecem como zero; a consulta é renovada ao voltar para o início, descarta respostas anteriores e permite tentar novamente. O calendário é de leitura e não cria conclusões. O conteúdo fica limitado em largura em desktop e se adapta a 320 px; o tema claro é derivado dos tokens existentes. A referência visual foi a imagem do responsável, mediante autorização após o limite de consultas do Figma impedir o contexto detalhado.

## Lista compacta de Meus treinos do aluno

Observado: /treinos reutiliza o cabeçalho e a navegação Focus e apresenta somente o título com retorno ao início e a lista de prescrições autorizadas. WorkoutPlans mantém a consulta GET /me/workout-plans e a abertura existentes; na perspectiva do aluno, a entrada usa WorkoutProgramList, com ícone padrão de halteres, título, intervalo brasileiro, objetivo quando informado e chevron. Planos arquivados publicados permanecem acessíveis na mesma lista. Não há regras de iconografia por nome nem dados estáticos na implementação.

As linhas são clicáveis integralmente, respondem ao Enter na web, têm hover e foco e reaproveitam a transição de 180 ms com redução de movimento do projeto. Nomes e objetivos podem quebrar linhas; as datas permanecem em uma linha. Término ausente aparece como Sem término; objetivo ausente não cria texto substituto. A validação de data existente impede exibição de Invalid Date.

O carregamento usa skeletons estáticos com a estrutura da lista, a ausência de prescrições usa a mensagem Você ainda não possui treinos prescritos. e falhas oferecem Tentar novamente. Os estilos estão centralizados em student/list-styles.ts. O shell Page aceita contentStyle opcional para aplicar os espaçamentos Focus sem alterar seus padrões anteriores.

A rota mantém seleção nos parâmetros rotina e treino, pelo contrato WorkoutRoute já existente. Isso permite recarga e retorno pelo navegador, sem duplicar PlanDetails ou WorkoutWindow e sem introduzir outra execução de exercícios. IDs dos parâmetros são resolvidos somente nos planos devolvidos pela API autorizada; um ID de outra conta não carrega sua prescrição. Esta mudança não altera banco, endpoints, contratos de dados ou autorização.

## Execução por sessões no Focus

A prescrição reutilizável possui ocorrências independentes em TrainingSession. O aluno inicia explicitamente, registra séries confirmadas após o intervalo, pode pausar a sessão ou encerrar antecipadamente, e finaliza quando todas as séries estiverem realizadas. A conclusão persiste cargas, repetições opcionais, snapshot, feedback, duração e sequência de forma transacional. A mesma prescrição pode ser repetida no mesmo dia sem apagar históricos.

A página inicial recomenda o próximo ID ordenado por rotina, com avanço exclusivo pela conclusão da etapa recomendada. O calendário mensal conta sessões, admite atividades complementares e expande os detalhes diários. Fotografias privadas possuem miniaturas próprias e envio idempotente separado da finalização. Orientações da rotina reutilizam o componente expansível e permanecem distintas das orientações do treino/exercício.

Consulte [sessões e calendário](student-training-sessions.md), [controles de descanso](student-rest-controls.md) e [evolução de cargas](student-load-evolution.md) para estados, APIs, migrações e validações. A implementação local preserva os dados longitudinais e usa fixtures fotográficas identificadas. Backend PHP/MySQL tem migração equivalente; implantação remota e câmera em aparelho físico exigem validação nesses ambientes.

O áudio web continua dependendo de interação do usuário; sistemas podem suspender JavaScript/áudio em segundo plano. O adaptador nativo existente respeita modo silencioso e não habilita gravação ou reprodução em segundo plano. Nenhuma notificação agendada ou execução contínua é presumida.

## Atualização de cadastros nas novidades

O envio pelo link mantém a solicitação vinculada ao professor proprietário do link, com novidade disponível no feed autenticado independentemente da permissão de push do aparelho. A central aberta recarrega a lista a cada 15 segundos e ao retornar ao primeiro plano, preservando a lista durante atualizações em segundo plano. Quando fechada, consulta o resumo para atualizar o indicador.

Cadastros pendentes levam a `/alunos/cadastros?cadastro=ID`, filtrando a solicitação para aprovação ou recusa. Cadastros já ativos continuam levando ao perfil do aluno. A leitura do aviso não aprova o vínculo; a decisão permanece uma ação explícita do professor. Express e PHP mantêm isolamento por proprietário, IDs e estado de leitura existentes. A correção não altera dados ou status de alunos reais. Os testes verificam envio público e aviso do proprietário, isolamento de outro professor, destino específico e atualização da central já aberta.

Validação da correção em 10/12/2026: 335 testes de backend, oito verificações PHP isoladas de novidades, cenário de navegador com a central aberta durante a chegada do cadastro, tipos aplicativo/servidor, lint do componente, builds web/PHP e oito testes de empacotamento aprovados. A suíte HTTP PHP geral interrompe antes dos cadastros em uma expectativa anterior de progresso de treino (esperava 400 e recebeu 409); não se afirma aprovação dessa suíte completa. docs:test mantém duas falhas de symlink Windows (32/34) e code:test três falhas anteriores de symlink/proveniência (17/20). A correção não depende de alteração do esquema de banco.
