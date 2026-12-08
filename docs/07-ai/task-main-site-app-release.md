---
{
  "id": "ta-pago.docs.07-ai.task-main-site-app-release",
  "title": "Publicação do main, site e aplicativo Android",
  "status": "current",
  "owner": "mariomoutinho",
  "updated_at": "2026-12-08",
  "language": "pt-BR",
  "tags": ["07-ai", "release", "android"],
  "indexable": false,
  "sources": ["native-capacitor/android/app/build.gradle", "capacitor.config.ts", "scripts/capacitor/prepare.mjs", "scripts/capacitor/build.mjs", "scripts/php/build.mjs", "scripts/php/validate-release.mjs", "backend-php/src/TrainingSessions.php", "backend-php/generated/models.json"],
  "repository": "mariomoutinho/ta-pago",
  "branch": "main",
  "commit_sha": "aaa87fefa966c6c358fc82d3fe3deb418203baeb",
  "version": "1.2.0",
  "authority": "code",
  "audience": ["developer", "operations", "reviewer"],
  "sensitivity": "internal",
  "supersedes": [],
  "related_documents": ["ta-pago.docs.06-operations.capacitor-mobile-platform", "ta-pago.docs.06-operations.php-hostinger-deployment"],
  "framework_version": "Expo 57; Capacitor 8.6.3; PHP 8.3",
  "domain": "operations"
}
---

# Publicação do main, site e aplicativo Android

O responsável solicitou push no main, deploy do site e atualização do aplicativo. HEAD inicial 7758da6 na branch feat/capacitor-mobile-platform. As alterações locais preexistentes dos dois wrappers Gradle e os arquivos pessoais foram preservados. A branch main foi atualizada por fast-forward em worktree isolada e enviada ao origin, de f28a2fc para 7758da6, sem reescrita de histórico.

## Site

O destino configurado e conferido pelo conector é tapago.coletivopindorama.com.br, aplicação PHP com pasta pública exclusiva. O pacote de atualização inclui somente código e assets; exclui configuração real, banco e armazenamento. php:lint validou 46 arquivos; php:plan-test passou em 117 verificações e php:package-test em oito testes. O pacote foi validado por hashes e extração.

O atualizador preparado verifica destinos fixos e hashes, cria backup privado dos arquivos/configuração e snapshot consistente comprimido do banco, e admite somente as colunas aditivas de métodos, marcação e etapa ainda ausentes. Preserva arquivos desconhecidos, armazenamento, contas e sessões. Publica assets primeiro e HTML por último, verifica hashes finais e remove o próprio arquivo.

Após a rejeição inicial do agendamento e HTTP 403 na alternativa manual, o usuário autorizou explicitamente a tarefa temporária a cada minuto. O atualizador CLI com proteção de execução única publicou a revisão cfacdf9 em produção: 76 arquivos verificados, 14 alterados e uma coluna aditiva migrada. O backup privado current-cfacdf9-20261208-150504-051a9a34 teve a integridade conferida. Configuração, contas e sessões foram preservadas. O atualizador e os dois auxiliares desta publicação foram removidos, e o conector confirmou a exclusão da tarefa temporária. A listagem posterior não contém seu identificador. As rotas / e /entrar retornaram HTTP 200, com HTML, JavaScript e CSS idênticos ao manifesto do pacote. /api/health retornou HTTP 200 e status ok, incluindo consulta ao banco.

## Atualização do site — barra inferior e validação do exercício

Em 2026-12-08, foi publicada a revisão b6c028b, incluindo a barra inferior somente com ícones e a mensagem específica para categoria ausente no cadastro de exercício. O pacote passou nos oito testes de publicação. O atualizador verificou 76 arquivos, alterou dois e não precisou migrar colunas. O backup privado current-b6c028b-20261208-182005-53bc483d foi validado; configuração, contas e sessões foram preservadas. O auxiliar se removeu e a exclusão da tarefa temporária foi confirmada por listagem posterior. HTML, JavaScript e CSS públicos conferiram com os hashes do pacote; /api/health respondeu HTTP 200 com status ok. Este deploy atualiza o site; não gera novo binário Capacitor.

## Aplicativo

O Capacitor foi incrementado para 1.2.3-capacitor-poc, versionCode 10203. A interface foi exportada com API HTTPS de produção e sincronizada. A distribuição Gradle 8.14.3 já instalada foi usada diretamente, preservando o wrapper local preexistente com URL/checksum incompatíveis.

A compilação gerou preview e upgrade; 13 testes unitários Android passaram, lint terminou com zero erros e 47 avisos. As assinaturas APK v2 foram verificadas. O certificado SHA-256 coincide com a versão 1.2.2, permitindo atualização do mesmo identificador sem desinstalação. Não havia emulador conectado; não foi realizada instalação física ou publicação em loja.

O APK preview foi publicado em downloads/ta-pago-testes-1.2.3.apk, com 13.426.707 bytes e SHA-256 c30180f38578b200fbe42bb78637ca0510de420d191dbbd781c7f8a75cccddbb. O download HTTPS retornou MIME application/vnd.android.package-archive e bytes idênticos ao artefato local. Seu arquivo .sha256 também foi conferido. O pacote preserva br.com.coletivopindorama.tapago.capacitor e a versão anterior continua disponível. A variante upgrade foi apenas preparada localmente, sem distribuição ou instalação. O usuário confirmou utilizar Android “Tá Pago · testes”, correspondente à variante preview publicada. O backend atualizado está disponível em produção. A instalação da atualização no celular depende do usuário; não foi realizada remotamente.

Credenciais de assinatura, autorizações de upload, backups e artefatos binários ficaram fora do Git. O main recebeu o commit cfacdf9 por push normal antes da publicação.
