---
{
  "id": "ta-pago.docs.design-system",
  "title": "Identidade visual quente e tokens do Tá Pago",
  "status": "current",
  "owner": "mariomoutinho",
  "updated_at": "2026-12-22",
  "language": "pt-BR",
  "tags": [
    "design",
    "accessibility",
    "theme"
  ],
  "indexable": true,
  "sources": [
    "src/components/studio/floating-back-button.tsx",
    "src/components/personal/shell.tsx",
    "src/components/workouts/workout-screen.tsx",
    "tests/personal/browser/student-training-dashboard.spec.ts",
    "src/components/studio/navigation-guard.tsx",
    "tests/personal/browser/catalog-navigation.spec.ts",
    "src/app/entrar.tsx",
    "src/constants/login.ts",
    "src/components/personal/login-atmosphere.tsx",
    "src/components/personal/login-layout.tsx",
    "src/components/personal/login-controls.tsx",
    "src/components/personal/welcome-carousel.tsx",
    "src/components/studio/illuminated-border.tsx",
    "tests/personal/browser/login-redesign.spec.ts",
    "src/app/administracao.tsx",
    "src/components/personal/admin-atmosphere.tsx",
    "src/components/personal/admin-dashboard.tsx",
    "tests/personal/browser/administration.spec.ts",
    "src/components/personal/student-dashboard-header.tsx",
    "src/components/personal/student-overview-dashboard.tsx",
    "src/components/personal/students-header.tsx",
    "src/components/personal/students-table.tsx",
    "src/components/personal/student-status-badge.tsx",
    "src/components/studio/professional-breadcrumb.tsx",
    "src/components/student/floating-bottom-navigation.tsx",
    "src/components/student/navigation-inset.ts",
    "tests/personal/browser/floating-navigation.spec.ts",
    "src/constants/palette.ts",
    "src/constants/theme.ts",
    "src/constants/studio.ts",
    "src/constants/focus.ts",
    "src/hooks/theme-preference.tsx",
    "src/components/personal/brand.tsx",
    "src/components/personal/ui.tsx",
    "src/components/student/routine-banner.tsx",
    "scripts/branding/prepare-assets.mjs",
    "scripts/branding/check-contrast.mjs",
    "tests/personal/browser/warm-brand.spec.ts",
    "app.json",
    "scripts/php/pwa.mjs",
    "src/components/workouts/routine-dashboard.tsx",
    "src/components/personal/student-dashboard-layout.tsx",
    "src/components/studio/atmosphere.tsx",
    "src/components/workouts/student-workout-stages.tsx",
    "src/components/workouts/student-progress.tsx",
    "src/components/workouts/student-prescription.tsx",
    "src/components/workouts/exercise-media-preview.tsx",
    "src/components/workouts/exercise-video.web.tsx",
    "src/components/workouts/exercise-video.tsx",
    "src/features/personal/silent-youtube.ts",
    "shared/student-execution.ts",
    "shared/workouts.ts",
    "backend-php/src/TrainingSessions.php",
    "backend-php/public/.htaccess",
    "server/app.ts",
    "tests/personal/manual-execution.test.ts",
    "tests/personal/browser/preparation.spec.ts",
    "tests/personal/browser/student-video.spec.ts"
  ],
  "repository": "mariomoutinho/ta-pago",
  "branch": "main",
  "commit_sha": "aaa87fefa966c6c358fc82d3fe3deb418203baeb",
  "version": "1.10.0",
  "authority": "code",
  "audience": [
    "developer",
    "reviewer"
  ],
  "sensitivity": "internal",
  "supersedes": [],
  "related_documents": [
    "ta-pago.docs.03-features.student-training-sessions"
  ],
  "framework_version": "Expo 57",
  "domain": "architecture"
}
---

# Identidade visual quente e tokens do Tá Pago

## Retorno flutuante profissional

`FloatingBackButton` utiliza os tokens `FloatingBack` e as cores do tema. A cápsula tem altura mínima de 60 dp no desktop e 50 dp no celular, margem de 28/16 dp mais safe area, seta de 20 dp e texto de 14 dp. A camada é irmã da rolagem no `Page`, ancorada na viewport útil depois da sidebar. O conteúdo recebe espaço inferior adicional; modais mantêm prioridade. Somente a página ativa oferece retorno, e etapas internas substituem o destino do editor.

Nas etapas de treino (`WorkoutScreen`), a cápsula aparece no canto superior esquerdo da área útil, abaixo do cabeçalho profissional, e continua fixa durante a rolagem. A camada ativa informa sua reserva superior ao `Page`, que abre uma faixa antes do conteúdo rolável para evitar sobreposição com títulos, campos e ações. A reserva acompanha a altura e as margens dos tokens e a safe area; ocultar o controle com o teclado também libera essa faixa. Os demais consumidores conservam seu posicionamento padrão.

A superfície usa translucidez quente, gradiente vertical e iluminação radial inferior; contorno SVG com intensidade variável e reflexo curvo inferior; sombra de profundidade, reflexo interno e halo inferior difuso. Na web há blur de 14 px; o fallback nativo conserva a superfície, os gradientes SVG e as sombras sem depender de CSS. O tema claro reduz a iluminação sobre base creme. Foco visível, pressão, hover e movimento reduzido seguem os controles profissionais. A cápsula se oculta com o teclado nativo ou quando a viewport visual web indica teclado aberto. A pasta do catálogo reutiliza AuroraLines, GlowingIcon, PageHeader, SearchInput e os controles existentes, com menor espaçamento e linhas de modelos compactas.

## Entrada

A rota `/entrar` usa LoginLayout com marca oficial, hero e formulário em duas colunas a partir de 1000 dp. No celular, a composição vira uma coluna rolável. LoginAtmosphere desenha três curvas Bézier estáticas, halos e iluminação radial; IlluminatedBorder oferece reflexos localizados com máscara CSS na web e contorno SVG no fallback nativo. LoginVisual centraliza geometria e tempos. Todas as cores vêm dos tokens existentes, incluindo primaryAction/onPrimary e estados semânticos.

O halter transparente foi gerado por IA para o projeto e otimizado em PNG de 640 px; a origem consta no arquivo de prompt adjacente. O carrossel mantém as três mensagens e permite pausar, selecionar e deslizar; respeita movimento reduzido. Formulário conserva autenticação, contas lembradas e PIN inicial. A revisão visual e as limitações estão no [relatório de login](04-development/login-redesign-review.md).

## Administração

A rota `/administracao` ocupa toda a largura útil com 30 dp de margem desktop e 16 dp em conteúdo abaixo de 620 dp. `AdminAtmosphere` desenha duas curvas Bézier assimétricas com gradiente de intensidade, linha de 1,2 dp, halo próximo e halo amplo. Os filtros SVG de desfoque são usados na web; o fallback nativo conserva as linhas sobrepostas e o gradiente radial. Os IDs são exclusivos por instância, a arte é estática e não recebe eventos nem foco. `AdminSurfaceReflection` usa um contorno SVG com gradiente descontínuo para refletir luz em partes da borda da tabela, sem depender de máscaras CSS.

`AdminHeader`, `AdminMetrics`, `AdminToolbar` e `AdminUsersTable` reutilizam tokens do tema, fontes, ícones Lucide e controles profissionais. Ações principais têm gradiente de primaryAction a primaryHover, texto onPrimary e reflexo interno; estados de acesso usam success e warning. As três métricas têm altura mínima de 98 dp no desktop, com destaque semântico apenas para alunos sem login. Não se alteram a paleta global, a geometria da logo nem as cores de fotografias. A tabela tem linhas de pelo menos 72 dp e cinco colunas sem grade vertical; abaixo de 800 dp disponíveis apresenta lista compacta. Em larguras intermediárias, as ações ficam no diálogo contextual, compartilhando os handlers da versão ampla. Controles preservam 44 dp de toque e foco visível. O cabeçalho profissional destaca a rota administrativa, mantendo os demais destinos.

O filtro sem login é executado no servidor antes da paginação. Métricas usam os totais autorizados, independentes de busca e página. Busca e filtros compartilham estado; busca aguarda 300 ms. O carregamento preserva dados já obtidos em falhas temporárias, sem converter erros em zero. Respostas 401/403 limpam o conteúdo do recurso. As capturas reais nos dois temas e os testes ficam descritos no [relatório de revisão](04-development/administration-review.md).

A carteira profissional em /alunos compartilha a ambientação do acompanhamento individual: curva discreta com brand, indicadores de status com accent/success/warning/danger e superfícies quentes. O conteúdo ocupa toda a largura após a navegação lateral, com 24 px de padding no desktop e 16 px no celular. A tabela apresenta linhas compactas, nomes, vínculo, status e frequência; abaixo de 940 px de conteúdo vira lista. Os quatro indicadores formam duas colunas em conteúdo abaixo de 780 px. Controles de linha preservam alvos de 44 dp com superfície neutra; foco recebe focusRing. Ordenação usa aria-sort e filtros rápidos usam estado pressionado além do contorno. Não se alteram a navegação global nem os tokens da paleta.

A identidade usa laranja, creme, areia, marfim e carvão quente para transmitir movimento, constância e pertencimento. A migração conserva tipografia, composição, navegação, fotografias e regras de negócio. O aplicativo mantém um único gerenciamento de temas: AppThemeProvider, com preferência persistida, Colors e os aliases StudioColors e FocusColors.

## Paleta e tokens

O acompanhamento individual profissional usa a largura útil após a barra lateral, com 24 px de padding no desktop e 16 px no celular. O cabeçalho de identificação mantém uma curva e um gradiente discretos derivados de `brand`; abas ativas, ícones e indicadores usam `accent`/`accentSoft`, enquanto o vínculo ativo usa os tokens semânticos de sucesso. Calendário e quatro métricas compartilham altura quando lado a lado. As seções inferiores são linhas compactas com ícones Lucide, sem reproduzir a barra inferior do aluno. Os dois temas reutilizam os mesmos tokens, sem alterações na paleta.

O arquivo [palette.ts](../src/constants/palette.ts) é a fonte central, também consumida pelos scripts de recursos institucionais. `theme.ts` mantém a API pública Colors e os tokens de tipografia e espaçamento.

| Token | Claro | Escuro |
| --- | --- | --- |
| brand | #FF591A | #FF591A |
| canvas | #F5EDE0 | #151412 |
| background | #FFF9F0 | #242220 |
| backgroundElement | #EFE4D5 | #2C2926 |
| backgroundSelected | #EADCCB | #37332F |
| text | #242220 | #FFF9F0 |
| textSecondary / textMuted | #665D52 | #D5C5B4 / #B1A496 |
| accent | #AD3407 | #FF824F |
| accentSoft | #FCE1CD | #3D261C |
| primaryAction | #C63D08 | #C63D08 |
| primaryHover | #AD3407 | #AD3407 |
| onPrimary | #FFFFFF | #FFFFFF |
| border | #DDC3A5 | #49423A |
| borderSubtle | #E7D9C8 | #37332F |
| controlBorder | #8C7964 | #968572 |
| focusRing | #C63D08 | #FF824F |

`brand` identifica a marca e a iluminação decorativa. `accent` é a derivação legível para textos, ícones e gráficos. `primaryAction` recebe texto `onPrimary`; não usar o laranja institucional vibrante como fundo de texto branco. Os valores propostos para accent e textMuted foram ajustados após o cálculo de contraste, especialmente sobre superfícies bege. Bordas decorativas são discretas; limites de campos e controles relevantes usam controlBorder.

## Estados e componentes

Botões principais usam primaryAction e primaryHover nos estados interativos disponíveis; botões secundários usam superfícies neutras. Pressionado e desabilitado preservam as indicações existentes de opacidade e indisponibilidade. O foco visível usa focusRing, inclusive na web pelos tokens CSS publicados pelo provider. Seleções combinam preenchimento, ícone, contorno ou identificação acessível; o calendário preserva a distinção entre hoje e o dia selecionado.

Erros e ações destrutivas usam danger/dangerSoft, inclusive Remover foto e Encerrar treino. Sucesso usa success/successSoft; avisos usam warning/warningSoft. Essas cores são semânticas e não substituem a marca. Fotografias, vídeos, emojis e a bandeira do seletor de país mantêm suas cores originais.

Exemplos: Button primário usa primaryAction/onPrimary; Notice de erro usa dangerSoft/danger; RoutineAction usa gradiente suave entre primaryAction e primaryHover; gráfico usa accent com preenchimento translúcido e grades neutras. O personal usa a mesma paleta do aluno. Os fundos dos modais e da câmera acompanham o tema ativo ao abrir.

## Logos e recursos

Os originais aprovados estão em `assets/branding/originals/logo-light.png` e `logo-dark.png`. Correspondem respectivamente a “Ícone Tá Pago em Laranja e Grafite” e “Ícone TP com Checkmark Laranja”, fornecidos pelo usuário. Não houve redesenho por IA, vetorização ou alteração dos traços. A preparação recorta apenas margens externas e uniformiza o arquivo em 1024 × 1024 px; o símbolo e o check conservam a geometria de cada original.

O cabeçalho usa `assets/branding/logo-light.png` ou `logo-dark.png` de acordo com o tema, mantendo suas dimensões e o texto institucional separado. A leitura síncrona da preferência web evita apresentar primeiro a logo do tema do sistema quando existe escolha salva.

Favicon, PWA, splash e ícone Android usam a versão escura institucional, sem mudar identificadores ou parâmetros de publicação. A barra do navegador recebe canvas do tema ativo; manifestos de instalação usam canvas escuro. Atualizar o ícone já instalado no APK requer novo binário; alterar fontes e recursos não instala automaticamente um APK.

`scripts/branding/prepare-assets.mjs` regenera os recursos a partir dos originais. Os banners usam novas cópias `routine-light.png` e `routine-dark.png`, com conversão controlada somente da iluminação vermelha incorporada no recurso decorativo. Fotografias de usuário e imagens demo não passam por esse processamento. Os banners continuam distintos nos dois temas.

Gradientes e halos usam laranja com baixa opacidade. Evitar neon, novas cores decorativas, sombras fortes e valores HEX espalhados por componentes. A logo antiga na raiz e as imagens originais dos banners permanecem como histórico sem referência ativa na marca. Os componentes de animação Expo não montados nas rotas conservam cores históricas; não são parte da interface do produto.

## Verificação

### Navegação flutuante do aluno

`FloatingBottomNavigation`, montada uma vez em `StudentLayout` fora da pilha de telas, mostra somente os ícones Lucide de casa, peso e pessoa para as três rotas existentes. `FocusNavigation` centraliza altura mínima de 56 dp, margem lateral de 18 dp, raio de 34 dp e distância inferior de 12 dp somada à safe area. O layout mede a altura efetiva e distribui a reserva inferior por contexto; `Page` adiciona espaço rolável e as listas/compositores sociais recebem somente o ajuste de espaçamento necessário. Professor e administrador continuam no layout profissional.

O vidro usa a superfície do tema com alfa, contorno neutro e sombra discreta. Web, PWA e APK Capacitor aplicam `backdrop-filter` quando disponível. React Native e navegadores sem esse suporte mantêm a superfície translúcida de maior opacidade como fallback, sem dependência adicional. A iluminação usa `brand` em gradiente radial SVG localizado no canto inferior, reflexão em curva com gradiente vertical e sombra laranja difusa de baixa intensidade. Camadas decorativas não recebem interação. Texto/ícone ativos usam `accent`, derivado legível do laranja; inativos usam `textSecondary`.

Cada aba mantém alvo de pelo menos 48 × 48 dp, nome acessível para leitores de tela e estado selecionado, sem texto visível. O estado ativo segue as mesmas correspondências de rota anteriores, inclusive subrotas sociais e acompanhamento. As transições CSS de cor/opacidade são curtas e desligadas por `prefers-reduced-motion`; o fallback nativo não introduz animação contínua. Temas são atualizados pelo provider existente. Não há mudança em autenticação, permissões, calendário, conteúdo ou execução de treino.

`node scripts/branding/check-contrast.mjs` calcula 64 combinações: textos principais, secundários, discretos e de destaque sobre quatro superfícies, texto branco sobre ações, estados semânticos, contornos/foco, barras e switches. Exige AA com 4,5:1 para texto e 3:1 para indicadores relevantes. O menor contraste textual dessa matriz é 4,60:1. Isso verifica os tokens, sem presumir auditoria automática de todos os pixels ou conteúdo externo.

`WARM_BRAND_REVIEW=1 npx playwright test tests/personal/browser/warm-brand.spec.ts` revisa dez interfaces do aluno em cada tema, mais telas profissionais. Usa cópia SQLite do banco local do Ronaldo e confere preservação do original; não recria seu histórico. As capturas ficam em `data/warm-brand`, fora do catálogo de conhecimento por conterem dados da cópia local. O viewport principal é 393 × 852; a rotina também é verificada em 320, 360, 390, 430, 768 e 1440 px.

Essa suíte confere troca dinâmica de logo, persistência do tema após recarga, seleção de foto, gráficos, planilha e cronômetro ativo/pausado. As suítes funcionais existentes complementam a revisão. Execução física em Android/iOS e implantação pública são etapas distintas e não são presumidas pela geração do pacote local.

Na execução de treinos (/treinos com treino selecionado), StudentLayout permite a largura Focus.executionWidth de 1240 dp para mostrar vários painéis de até 380 dp. O cabeçalho e a cápsula continuam limitados a Focus.width de 480 dp e mantêm as mesmas áreas de toque e distâncias da safe area. As demais telas conservam a largura anterior.

## Painel individual de treinos

A composição profissional utiliza um painel de rotinas com cabeçalho integrado, três ações horizontais e linhas compactas de rotina. A situação atual recebe borda e luz de destaque; o conteúdo usa tokens do tema para superfície, texto, contorno, destaque e estados semânticos. As curvas reutilizam AuroraLines com intensidade reduzida e não interferem com interação.

TrainingSurface, TrainingHeading, TrainingAction, RoutineCard e RoutineWorkoutRow concentram essa composição. GlowingIcon aceita tamanho opcional, mantendo o padrão dos consumidores existentes. Metadados e ações se acomodam em linhas adicionais em telas menores; os controles de ação mantêm área mínima de 44 px. Os temas claro e escuro usam a mesma estrutura e os tokens centralizados, sem imagens decorativas externas.

## Mídia na execução do aluno

A prévia ampliada ocupa a largura do card expandido, preserva a proporção do movimento e utiliza fundo próprio de vídeo. Os controles de reproduzir/pausar têm área mínima de 44 px e não oferecem áudio. O player incorporado do YouTube possui área mínima de 200 px mais o controle, conforme as dimensões exigidas pela IFrame API. As orientações padronizadas sobre a composição da carga não ocupam mais uma caixa separada; orientações adicionais do professor são mantidas. Preparação concluída vira um cabeçalho recolhido e pode ser reaberta.
