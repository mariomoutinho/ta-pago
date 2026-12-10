---
{
  "id": "ta-pago.docs.04-development.login-redesign-review",
  "title": "Revisão do redesign da entrada",
  "status": "current",
  "owner": "mariomoutinho",
  "updated_at": "2026-12-10",
  "language": "pt-BR",
  "tags": [
    "04-development",
    "design",
    "testing"
  ],
  "indexable": false,
  "sources": [
    "src/app/entrar.tsx",
    "src/constants/login.ts",
    "src/components/personal/login-atmosphere.tsx",
    "src/components/personal/login-layout.tsx",
    "src/components/personal/login-controls.tsx",
    "src/components/personal/welcome-carousel.tsx",
    "src/components/studio/illuminated-border.tsx",
    "tests/personal/browser/login-redesign.spec.ts",
    "src/components/personal/brand.tsx",
    "src/components/personal/ui.tsx",
    "src/components/personal/password-field.tsx",
    "assets/images/login-dumbbell-hero.prompt.txt",
    "docs/DESIGN_SYSTEM.md",
    "package.json"
  ],
  "repository": "mariomoutinho/ta-pago",
  "branch": "main",
  "commit_sha": "aaa87fefa966c6c358fc82d3fe3deb418203baeb",
  "version": "1.0.0",
  "authority": "code",
  "audience": [
    "developer",
    "reviewer"
  ],
  "sensitivity": "internal",
  "supersedes": [],
  "related_documents": [
    "ta-pago.docs.design-system",
    "ta-pago.docs.03-features.personal-integration"
  ],
  "framework_version": "Expo 57",
  "domain": "development"
}
---

# Revisão do redesign da entrada

## Implementação e comparação

A composição segue a referência: marca no alto à esquerda, hero à esquerda e formulário amplo à direita, curvas superiores e inferior, luz ambiente quente e bordas com reflexos localizados. No desktop, hero ocupa 44% da linha; abaixo de 1000 dp a ordem é marca, hero compacto e formulário. A página admite rolagem natural. O formulário mantém mensagens operacionais reais sobre PIN e gerenciador de senhas, portanto sua altura difere da referência conceitual.

A revisão inicial corrigiu padding percentual dentro da faixa tripla do carrossel, que comprimia o texto. Uma segunda comparação ajustou o alinhamento vertical e o espaço interno do formulário e substituiu o reflexo SVG medido na web por máscara CSS para acompanhar exatamente os cantos. Em 1648 × 928, hero começa aproximadamente em y=341 e formulário em y=185. Não se declara correspondência pixel a pixel: arte, fontes e conteúdo operacional preservam o produto real.

LoginAtmosphere, LoginLayout/LoginAuthCard, LoginButton, RememberLogin, RememberedAccounts, LoginHelp e IlluminatedBorder são novos. LoginVisual centraliza medidas e tempos. Foram reutilizados Page, Brand, Field, PasswordField, Session, o tema, Lucide e o carrossel Animated/PanResponder existente. Brand e campos ganharam variantes opcionais de entrada; os demais consumidores mantêm seus padrões. Nenhuma dependência foi adicionada e os tokens globais não foram alterados.

## Arte e origem

O PNG assets/images/login-dumbbell-hero.png foi gerado com a ferramenta de imagens para este projeto a partir do prompt registrado em assets/images/login-dumbbell-hero.prompt.txt. É um halter preto com luz de recorte cobre/laranja e transparência real, reduzido a 640 px e 334.150 bytes. Não é fotografia de banco nem recurso de terceiros com licença presumida. A geração não é acompanhada de garantia de exclusividade. Logos oficiais mantêm sua geometria e seus arquivos originais.

## Funcionalidade e segurança

Autenticação, cadastro público de aluno, redirecionamentos por perfil, primeiro acesso por PIN e armazenamento seguro continuam nos providers existentes. E-mail não foi apresentado como nome de usuário e não foi criada recuperação de senha fictícia. Senhas não são aparadas. Seleção assíncrona de conta protege contra respostas obsoletas e a submissão tem trava contra duplicação. Contas lembradas podem ser selecionadas e removidas; a senha web permanece a cargo do gerenciador do navegador mediante suas permissões. Testes usam exclusivamente contas e banco temporários sintéticos.

A arte não recebe eventos ou foco. Há foco visível, rótulos, controles de pelo menos 44 dp, pausa do carrossel e respeito a movimento reduzido. A versão nativa usa componentes React Native, KeyboardAvoidingView e fallback SVG sem filtros web; não houve teste em aparelho físico ou teclado nativo real.

## Capturas e testes

O teste tests/personal/browser/login-redesign.spec.ts gera capturas em data/login-review (artefatos locais, fora do Git). Foram inspecionadas as composições desktop escura/clara e a página móvel completa. Dimensões verificadas em ambos os temas: 1648 × 928, 1280 × 720, 1366 × 768, 1440 × 900, 1920 × 1080, 390 × 844, 320 × 640 e 768 × 1000. A altura reduzida de 390 × 420 verifica acesso aos botões por rolagem. Há capturas de foco, erro, contas lembradas e carregamento. O teste verifica ausência de rolagem horizontal e limites de altura do hero, além de visibilidade da arte.

Os oito cenários da nova suíte passaram no Brave/Chromium: composição nos dois temas; professor; administrador; aluno; PIN com troca obrigatória; cadastro, submissão única e armazenamento web; movimento reduzido. Typecheck do aplicativo, lint dos arquivos alterados e build web passaram. Também passaram os 335 testes de backend, o typecheck do servidor, as 64 combinações de contraste, os dois cenários da suíte específica de Administração e os dois cenários anteriores de contas lembradas. Um cenário antigo de Administração em app.spec.ts foi incluído pelo filtro amplo e expirou buscando a ação direta de redefinição, incompatível com a apresentação compacta existente; a nova suíte administrativa cobre o menu correspondente. Não se afirma aprovação de toda a suíte E2E.

O lint geral mantém 7 erros e 9 avisos em arquivos preexistentes fora da tarefa. docs:test aprovou 32 de 34 testes e repetiu duas falhas EPERM de symlink no Windows. code:test aprovou 17 de 20 e repetiu duas falhas de symlink e uma de proveniência com caminhos Windows. Esses problemas não foram corrigidos nesta revisão. docs:validate reconheceu 92 documentos válidos. Os catálogos foram regenerados integralmente, sem truncamento, preservando a revisão-base e as exclusões de possíveis segredos.

## Publicação e limites

Esta tarefa prepara código, validações, commit e push. Não publica a nova entrada em produção. Não houve alteração de backend, banco, contas reais, credenciais, política de sessões ou domínio. Autofill e autorização do gerenciador dependem do navegador; o teste usa um stub controlado do PasswordCredential e não certifica cofres de terceiros. A janela móvel automatizada não substitui teste físico de teclado, leitor de tela, Android ou iOS.
