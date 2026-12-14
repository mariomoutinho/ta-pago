---
{
  "id": "ta-pago.docs.06-operations.google-login",
  "title": "Login com conta Google e ativação do Gmail",
  "status": "current",
  "owner": "mariomoutinho",
  "updated_at": "2026-12-14",
  "language": "pt-BR",
  "tags": ["06-operations", "authentication", "google"],
  "indexable": true,
  "sources": [
    "src/app/entrar.tsx",
    "src/components/personal/google-login.tsx",
    "src/components/personal/google-login.web.tsx",
    "assets/branding/google-g.png",
    "server/google-auth.ts",
    "server/app.ts",
    "prisma/schema.prisma",
    "prisma/migrations/20261214140000_google_login/migration.sql",
    "backend-php/src/GoogleAuth.php",
    "backend-php/src/Auth.php",
    "backend-php/src/App.php",
    "backend-php/public/api/index.php",
    "backend-php/config.example.php",
    "backend-php/migrations/20261214_google_login.sql",
    "tests/personal/google-auth.test.ts",
    "tests/personal/browser/login-redesign.spec.ts",
    "backend-php/tests/google-auth.php",
    "scripts/php/google-auth-test.mjs"
  ],
  "repository": "mariomoutinho/ta-pago",
  "branch": "main",
  "commit_sha": "aaa87fefa966c6c358fc82d3fe3deb418203baeb",
  "version": "1.0.0",
  "authority": "code",
  "audience": ["developer", "operations", "reviewer"],
  "sensitivity": "internal",
  "supersedes": [],
  "related_documents": ["ta-pago.docs.03-features.personal-integration", "ta-pago.docs.06-operations.php-hostinger-deployment"],
  "framework_version": "Expo 57; PHP 8.3; Google OAuth 2.0",
  "domain": "operations"
}
---

# Login com conta Google e ativação do Gmail

## Comportamento implementado

A tela de login orienta Digite sua senha, sem sugerir que toda senha tem quatro dígitos. Senhas existentes e o acesso inicial continuam válidos; cadastro e troca de senha mantêm o mínimo de seis caracteres.

Continuar com Google é oferecido no navegador e PWA quando GET /api/auth/google/settings informa enabled: true. Sem configuração, o botão fica oculto e o login por senha continua disponível. Os contêineres Android/WebView e o fallback React Native conservam e-mail/senha: a autenticação Google nativa e o retorno ao APK precisam de integração própria, sem reutilizar este redirecionamento dentro da WebView.

O servidor usa autorização com código, state aleatório, cookie HttpOnly com SameSite=Lax e validade de dez minutos e PKCE S256. Em HTTPS o cookie transitório usa o prefixo __Host-, sem Domain e com Path=/. O callback verifica estado, validade e cancelamento antes de trocar o código no endpoint HTTPS oficial. A identidade vem de userinfo autenticado pelo access token recebido diretamente do Google; não há confiança em e-mail, papel ou ID enviados pelo cliente, nem uso do endpoint de depuração tokeninfo. Segredos e tokens Google não são entregues ao frontend nem armazenados no banco. São pedidos somente openid, email e profile, sem leitura de mensagens do Gmail e sem refresh token.

Esta etapa aceita contas @gmail.com com email_verified verdadeiro. Outros e-mails usados em contas Google são rejeitados: não há vínculo automático com endereços externos cuja titularidade atual o Google não controla. O sub estável identifica os acessos seguintes por User.googleSubject, único e opcional. No primeiro acesso, um Gmail verificado pode vincular a conta com o mesmo e-mail sem alterar sua senha, papel, histórico ou vínculos. Um sub já vinculado não é substituído. Se a conta não existe, cria somente aluno, sujeito a registrationEnabled no PHP. Professores existentes precisam continuar autorizados; login Google não promove aluno nem concede administração. Não é criado vínculo automático com professor por este cadastro.

Contas criadas pelo Google recebem um hash de segredo aleatório, sem senha conhecida. Entram com Google; esta entrega não adiciona recuperação de senha ou definição de senha para essas contas. Contas anteriores mantêm o acesso por senha. O retorno após sucesso aceita somente caminhos internos e preserva, por exemplo, o aviso ou treino de origem. Falhas voltam ao login com mensagem genérica, sem mostrar códigos, tokens ou a resposta privada do provedor.

## Criar as credenciais

1. No [Google Auth Platform](https://console.cloud.google.com/auth/overview), criar ou selecionar o projeto do Tá Pago e configurar nome, contato de suporte e público. Cadastrar os domínios e os links de privacidade exigidos pelo Google. Enquanto estiver em testes, incluir somente os usuários de teste autorizados.
2. Criar um cliente OAuth do tipo Aplicativo da Web. Para o site, registrar exatamente a URI de redirecionamento https://tapago.coletivopindorama.com.br/api/auth/google/callback. Para desenvolvimento, adicionar http://localhost:3003/api/auth/google/callback em cliente de teste separado.
3. Guardar Client ID e Client Secret somente na configuração privada do backend. Não enviar o segredo pelo chat, colocá-lo no bundle, em EXPO_PUBLIC_ ou no Git. A conta de serviço FCM e sua chave não substituem um cliente OAuth Web.

As credenciais ainda precisam ser criadas pelo responsável. Testes com provedor simulado não comprovam a autorização de uma conta Google real, configuração da tela de consentimento ou retorno em aparelhos.

## Ativar no servidor

No Node, executar a migration Prisma pelo fluxo de backup existente e configurar PERSONAL_GOOGLE_CLIENT_ID, PERSONAL_GOOGLE_CLIENT_SECRET e PERSONAL_GOOGLE_ORIGIN. A origem deve ser exatamente https://tapago.coletivopindorama.com.br em produção ou http://localhost:3003 no ambiente local, sem caminho ou barra final. Reiniciar o servidor.

No PHP/MySQL, fazer backup privado e aplicar uma vez [20261214_google_login.sql](../../backend-php/migrations/20261214_google_login.sql) antes de publicar o código e generated/models.json. Ela adiciona somente User.googleSubject, nulo e único, sem mudar senhas ou sessões. Não executar schema.sql sobre banco existente. Publicar GoogleAuth.php, Auth.php, App.php, bootstrap.php, o front controller, os modelos e o frontend. Preservar a configuração e o armazenamento privados.

Na configuração privada config.php, preencher googleClientId e googleClientSecret; manter origin e basePath corretos. PHP precisa de cURL com HTTPS. Sem credenciais válidas, a opção permanece desativada. Verificar settings antes e depois, sem imprimir o segredo. Após ativar, conferir escolha de conta, consentimento, primeiro acesso, segundo acesso sem duplicação, vínculo de conta existente, professor autorizado, cancelamento e retorno à tela de origem.

## Validação

`npx vitest run tests/personal/google-auth.test.ts` testa o fluxo com Google simulado, criação/vínculo, sessão, PKCE, estados inválidos/expirados, falha do provedor, restrição Gmail e autorização profissional. A suíte de navegador em login-redesign.spec.ts confere mensagem de senha, botão nos dois temas, redirecionamento e estado desabilitado. `node scripts/php/google-auth-test.mjs` usa banco MySQL novo com prefixo tapago_test_ e transporte Google simulado; configurar PHP_BIN para PHP 8.3 e as variáveis de teste de setup.php. Nenhuma dessas verificações exige credenciais Google reais.

Referências: [fluxo OAuth para servidor](https://developers.google.com/identity/protocols/oauth2/web-server), [OpenID Connect e userinfo](https://developers.google.com/identity/openid-connect/openid-connect), [titularidade de e-mail Google](https://developers.google.com/identity/sign-in/web/backend-auth) e [marca do botão Google](https://developers.google.com/identity/branding-guidelines). O ícone em assets/branding/google-g.png foi obtido da [imagem oficial](https://developers.google.com/static/identity/images/g-logo.png), preservando geometria e cores; as cores do botão seguem essa marca externa e não alteram os tokens Tá Pago.
