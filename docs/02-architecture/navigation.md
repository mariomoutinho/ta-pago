---
{
  "id": "ta-pago.docs.02-architecture.navigation",
  "title": "Navegação",
  "status": "current",
  "owner": "mariomoutinho",
  "updated_at": "2026-12-07",
  "language": "pt-BR",
  "tags": [
    "02-architecture"
  ],
  "indexable": true,
  "sources": [
    "src/components/student/floating-bottom-navigation.tsx",
    "src/components/student/navigation-inset.ts",
    "tests/personal/browser/floating-navigation.spec.ts",
    "src/app/index.tsx",
    "src/app/treinos.tsx",
    "src/components/personal/ui.tsx",
    "src/hooks/theme-preference.tsx",
    "src/hooks/use-color-scheme.ts",
    "src/hooks/use-color-scheme.web.ts",
    "src/components/personal/shell.tsx",
    "src/components/studio/professional-layout.tsx",
    "tests/personal/browser/app.spec.ts",
    "src/constants/studio.ts",
    "src/app/programas.tsx",
    "src/components/workouts/program-form.tsx",
    "src/app/treinos-preparados.tsx",
    "src/components/workouts/workout-window.tsx",
    "src/components/workouts/feedbacks.tsx",
    "src/components/workouts/plans.tsx",
    "src/components/personal/profile-home.tsx",
    "src/components/personal/profile.tsx",
    "src/components/personal/student-list-row.tsx",
    "src/components/personal/dashboard.tsx",
    "src/components/app-tabs.tsx",
    "src/components/app-tabs.web.tsx",
    "src/app/_layout.tsx",
    "src/components/personal/navigation.tsx",
    "server/app.ts",
    "src/app/alunos/link.tsx",
    "src/app/cadastro/[token].tsx",
    "src/app/alunos/[id]/treinos.tsx",
    "src/components/workouts/workout-screen.tsx",
    "src/components/workouts/plan-form.tsx",
    "src/components/workouts/workout-editor.tsx",
    "src/components/workouts/series-editor.tsx",
    "src/components/social/feed.tsx",
    "src/components/social/create-post.tsx",
    "src/components/social/comments.tsx",
    "src/components/student/profile.tsx",
    "src/components/student/home.tsx"
  ],
  "repository": "mariomoutinho/ta-pago",
  "branch": "main",
  "commit_sha": "aaa87fefa966c6c358fc82d3fe3deb418203baeb",
  "version": "4.20.0",
  "authority": "code",
  "audience": [
    "developer",
    "ai_agent",
    "reviewer"
  ],
  "sensitivity": "internal",
  "supersedes": [],
  "related_documents": [],
  "framework_version": "Expo 57; React Native 0.86.2; TypeScript 6",
  "domain": "navigation"
}
---

# Navegação

## Layout profissional Studio

`PersonalShell` direciona somente contas de personal para `ProfessionalLayout`. Esse componente compartilha sidebar, cabeçalho compacto, breadcrumbs, identificação da conta, notificações, alternância do tema existente e saída. O aluno mantém o cabeçalho anterior. A logo original é reutilizada pelo componente `Brand`, sem substituir a marca por um desenho ou logotipo novo.

A sidebar contém Início, Alunos, Programas, Exercícios, Treinos preparados, Avaliações e Grupos e desafios. A rota ativa recebe faixa e superfície de destaque, além de `aria-current` na web. A largura é 244 px expandida e 76 px recolhida; tooltips aparecem em hover ou foco. A preferência de recolhimento é persistida no armazenamento local do navegador. Abaixo de 1000 px, a navegação passa a um drawer que fecha ao escolher uma rota ou acionar os controles de fechamento.

Os tokens Studio ficam em `src/constants/studio.ts` e entram por um contexto de tema limitado à árvore profissional. O tema claro/escuro continua usando a preferência existente; as superfícies e controles dos alunos não recebem os tokens Studio. Os SVGs do Figma são arquivos locais de 20 × 20 px; os demais ícones usam imports individuais de Lucide. Transições web respeitam `prefers-reduced-motion`, sem animação contínua.

## Início do aluno

A conta de aluno recebe uma saudação e o acesso **Ver meus treinos**, disponível também no celular. Os cartões identificam cada professor vinculado, o estado do vínculo, o objetivo e **Abrir meu acompanhamento**. O início consulta `/me/students` e `/me/workout-plans`, com carregamento, erro e nova tentativa independentes. Sem rotina ativa publicada, um vínculo ativo mostra **Aguardando liberação do professor**. Rascunhos continuam restritos ao professor; o histórico publicado permanece consultável conforme as regras existentes da API.

Sem vínculo, o formulário de convite aparece no início. Havendo acompanhamento, **Conectar com outro professor** abre esse formulário sob demanda. Aceitar um convite atualiza os vínculos e os treinos. `/treinos` identifica a área do aluno e oferece **Voltar ao meu início**, sem depender do menu horizontal. A criação de uma conta, o aceite de um convite e a publicação de uma rotina são etapas distintas; cadastrar ou vincular um aluno não publica seus rascunhos.

O botão de sol/lua à esquerda de Sair alterna entre os temas claro e escuro em todo o aplicativo. Seu rótulo acessível informa o tema que será ativado. A primeira abertura segue o sistema; após alternar, a escolha manual prevalece e persiste no dispositivo (localStorage na web e SecureStore no nativo). Se o armazenamento estiver indisponível, a troca permanece válida na sessão. AppThemeProvider compartilha a escolha entre Expo Router e useTheme; ela se mantém ao navegar e não depende da conta. O cabeçalho mantém o botão ao lado de Sair em telas pequenas.

O layout raiz aplica tema, sessão e rotas protegidas. A autorização efetiva também acontece na API; esconder uma tela não concede nem remove acesso a dados.

| Rota | Acesso | Conteúdo |
| --- | --- | --- |
| `/entrar` | Sem sessão | Login e criação de conta com papel personal ou aluno. |
| `/` | Autenticado | Painel do personal ou acompanhamentos do aluno. |
| `/alunos` | Personal | Lista, busca, filtros e cadastro. |
| `/alunos/[id]` | Personal proprietário | Perfil com Início, Opções e acesso ao prontuário. |
| `/programas` | Personal | Rotinas próprias com treinos, exercícios, presets e frequência; preserva programas e vínculos anteriores. |
| `/modelos` | Personal | Modelo base e versões próprias de questionários. |
| `/acompanhamento/[id]` | Aluno vinculado | Consulta, respostas em rascunho, exportação e revogação. |
| `/explore` | Autenticado | Redireciona ao painel. |

AppTabs usa navegação compartilhada com tema claro/escuro e adaptação de largura. A saída web é SPA (`single`); Express entrega index.html para links diretos e atualização de páginas. Rotas de feed e desafios permanecem planejadas.

## Cadastro por link

`/alunos/link` exige personal; `/cadastro/[token]` é pública, com logo e formulário em etapas. A API continua autorizando cada consulta privada. Veja [fluxo de cadastro](../03-features/enrollment-links.md).


## Página inicial do personal

O painel em src/components/personal/dashboard.tsx organiza as ações por seção: saudação, Seus alunos, Treinos e Acompanhamento. O resumo de cadastros pendentes/avaliações/sessões semanais e a seção Próximos cuidados foram removidos. Adicionar aluno abre o formulário existente diretamente; Link de cadastro abre /alunos/link. Os cards de treino abrem a seleção de aluno, biblioteca, programas, treinos preparados e modelos de avaliação. A lista e as contagens de alunos vêm de /students, com estados de carregamento, erro e nova tentativa. A home não consulta solicitações de cadastro; a gestão permanece em /alunos/link.

O cabeçalho fica compacto no celular. Abaixo de 900 px o menu horizontal não é exibido; o logo leva ao início, onde ficam os atalhos. A navegação do cabeçalho permanece nas telas a partir de 900 px. Em telas largas, os blocos do painel usam duas colunas. Tema, cores e componentes são os do Tá Pago. A home do aluno preserva seu fluxo de acompanhamento.

## Lista de alunos

/alunos apresenta uma lista alfabética compacta com iniciais, nome, status e vínculo real da conta. A busca aceita nome sem acentos, e-mail e telefone com ou sem formatação; filtros Todos/Ativos/Pausados/Inativos mostram contagens do conjunto recebido da API, independentes da busca. Cada linha abre o acompanhamento existente. Adicionar aluno reutiliza o formulário, e Link de Cadastro e solicitações recebidas continuam acessíveis. Grupos, modalidade online/presencial e lixeira de excluídos não são simulados: não existem no cadastro atual.

## Perfil do aluno

A navegação compartilhada do aluno é uma cápsula flutuante sobre o conteúdo, com Início, Treinos e Perfil, implementada em `src/components/student/floating-bottom-navigation.tsx`. Permanece em `StudentLayout`, fora do `Stack`, e conserva as rotas e permissões existentes. A altura medida, o afastamento inferior e a safe area alimentam `BottomNavigationInsetContext`: páginas e listas reservam espaço ao fim da rolagem para manter o último controle acessível. Compositores fixos também respeitam essa reserva. O layout profissional não usa a cápsula. Vidro, iluminação, tokens e fallbacks estão descritos em [DESIGN_SYSTEM.md](../DESIGN_SYSTEM.md).

O perfil abre em Início, com identificação compacta, atalhos para treinos, progresso e avaliações, frequência da semana (segunda a domingo), engajamento e última anotação. A frequência utiliza os registros de treinamento; dias sem registro ficam vazios. A média considera registros realizados nos últimos 28 dias, divididos por quatro semanas, sem atribuir risco automaticamente.

Opções reúne edição do cadastro e todas as seções anteriores do prontuário. Dados do aluno e vínculo mantém o resumo detalhado, programa, exportação e controles de privacidade. Adicionar anotação usa o formulário existente e persiste no histórico; a visão do aluno continua somente leitura para esses registros. As cores acompanham o tema do Tá Pago.

## Rotinas de treino do aluno

A área Treinos mantém o cabeçalho compacto do aluno e volta diretamente ao início do perfil. Rotinas de treino e Arquivadas dividem a listagem; filtros Todas, Atuais, Futuras, Encerradas e Rascunhos usam status e vigência reais. Cada cartão mostra nome, datas, objetivo, dificuldade e quantidade de treinos. Abrir a rotina revela a prescrição existente; o menu de opções permite ver, editar ou arquivar. A criação reutiliza o formulário de planos. A conta do aluno consulta apenas os planos publicados autorizados pela API, sem ações de edição. Aeróbico separado e lixeira de rotinas não são funcionalidades implementadas.

O detalhe da rotina separa resumo e cartões de treinos. O resumo apresenta status e visibilidade real conforme publicação; editar e arquivar ficam no menu. Reordenar treinos abre o editor existente, e Adicionar treino abre esse editor com um novo treino ainda não salvo. Cada cartão mostra nome, subtítulo e quantidade de exercícios, com expansão da prescrição. Contagens de execuções e evolução por treino não são simuladas. O botão Feedbacks mostra comentários persistidos por treino, com data e hora; somente o aluno vinculado pode enviar em rotinas ativas publicadas, usando Terminei: enviar feedback.

O acesso Treinos no perfil do Personal navega para /alunos/[id]/treinos. Rotina e treino são identificados pelos parâmetros rotina e treino na URL; recarregar e voltar/avançar pelo navegador recuperam a etapa correspondente. Ver exercícios exibe o treino na área principal da página, com retorno à rotina. Adicionar exercício, editar plano, prescrever, escolher grupos e aplicar presets utilizam etapas no conteúdo, sem empilhar janelas. Selecionar um exercício mantém configurar, confirmar prescrição e salvar plano; cancelar não altera os dados persistidos.

O exercício expandido mostra vídeo e tabela de séries. Para o personal, essa tabela é editável e oferece adicionar, replicar e excluir linhas, salvar prescrição e salvar/aplicar presets privados. Para o aluno, exibe apenas os valores persistidos.

## Treinos preparados

A rota `/treinos-preparados` e seu item de navegação são exclusivos da conta personal. O perfil do aluno oferece seleção de um modelo durante a criação/edição da rotina; a seleção apenas preenche uma cópia local até salvar o plano.


## Fluxo de treinos em telas

WorkoutScreen organiza as etapas com título e retorno, sem Modal ou backdrop. O Personal navega do perfil à página de treinos, à rotina e ao treino. As etapas do formulário de plano, biblioteca, prescrição, presets e destino de grupo ocupam o conteúdo da página. Durante a biblioteca/prescrição, a lista e os demais campos do plano ficam ocultos e montados para preservar o rascunho; as ações gerais de salvar reaparecem ao confirmar ou cancelar a etapa. As confirmações destrutivas e os menus rápidos de ações permanecem sobreposições pontuais. A nova rota está no grupo protegido de Personal; a autorização dos dados continua nos endpoints existentes.

## Catálogo e presets na navegação profissional

O item Catálogo de treinos substitui o nome Treinos preparados e mantém a rota `/treinos-preparados`. A nova rota `/presets` tem proteção de perfil profissional em `src/app/_layout.tsx`, usa o mesmo shell Studio e aparece no menu lateral, inclusive no drawer móvel. A navegação das contas de aluno permanece separada.

O menu profissional reserva regiões independentes para a marca, a navegação e a conta. Marca e conta não encolhem; a navegação ocupa somente a altura restante, tem espaço inferior próprio e rolagem vertical com recorte do conteúdo. A lista não pode desenhar Presets ou outros itens por cima de CONTA PROFISSIONAL, do nome ou das ações do rodapé. Em alturas úteis inferiores a 800 px, os espaçamentos da marca, da lista e da conta são menores, preservando áreas de interação de pelo menos 44 px. Quando ainda falta altura, os itens continuam acessíveis por rolagem e teclado. Tooltips do menu recolhido são posicionados na camada externa da barra lateral, para não serem cortados pelo recorte da navegação. A regra vale para os dois temas, perfis profissionais e drawer móvel, sem alterar permissões ou destinos.

Os testes de regressão em app.spec.ts conferem os limites reais da navegação, de Presets e do rodapé nas áreas úteis 1920 × 900, 1536 × 688, 1280 × 600, 1024 × 480 e 1280 × 360, além do drawer em 768 e 390 px com altura de 500 px. Incluem conta administradora com nome extenso, foco no menu recolhido e navegação para Presets. As capturas sintéticas ficam em data/sidebar-height-{tema}-{largura}x{altura}.png; a presença dos testes não equivale a uma execução aprovada.


## Comunidade do aluno

Início (`/`) agora apresenta o feed social com Amigos, Grupos e Desafios. `/social/nova`, `/social/comentarios`, `/social/amigos` e `/social/perfil` pertencem ao grupo autenticado. O calendário, as pendências e o registro de atividades anteriores são reutilizados em `/perfil`, junto aos dados da conta e do professor. Treinos mantém a execução e as rotinas. Finalização continua retornando a `/`, com convite opcional para compartilhar a sessão; o acesso ao calendário aponta para `/perfil`. A identidade pública social não contém o e-mail exibido no perfil privado da conta.
