---
{
  "id": "ta-pago.docs.04-development.administration-review",
  "title": "Revisão do redesign de Administração",
  "status": "current",
  "owner": "mariomoutinho",
  "updated_at": "2026-12-10",
  "language": "pt-BR",
  "tags": ["04-development", "design", "testing"],
  "indexable": false,
  "sources": ["src/app/administracao.tsx", "src/components/personal/admin-atmosphere.tsx", "src/components/personal/admin-dashboard.tsx", "src/components/studio/professional-layout.tsx", "src/features/personal/use-resource.ts", "shared/admin.ts", "server/admin.ts", "backend-php/src/Admin.php", "tests/personal/admin.test.ts", "tests/personal/browser/administration.spec.ts", "backend-php/tests/admin-profiles.php", "scripts/php/admin-test.mjs", "scripts/php/test.mjs", "package.json", "docs/DESIGN_SYSTEM.md"],
  "repository": "mariomoutinho/ta-pago",
  "branch": "main",
  "commit_sha": "aaa87fefa966c6c358fc82d3fe3deb418203baeb",
  "version": "1.0.0",
  "authority": "code",
  "audience": ["developer", "reviewer"],
  "sensitivity": "internal",
  "supersedes": [],
  "related_documents": ["ta-pago.docs.design-system", "ta-pago.docs.03-features.personal-integration"],
  "framework_version": "Expo 57",
  "domain": "development"
}
---

# Revisão do redesign de Administração

## Escopo e implementação

A rota existente recebeu cabeçalho, indicadores interativos, toolbar e tabela responsiva. AdminAtmosphere usa duas curvas Bézier, gradientes de intensidade, halos em três escalas e iluminação radial. AdminSurfaceReflection desenha reflexos descontínuos na tabela. As superfícies derivam exclusivamente dos tokens existentes; o botão principal usa primaryAction/primaryHover com onPrimary. A decoração é estática, não recebe eventos e fica oculta de tecnologias assistivas.

Os componentes novos são AdminAtmosphere, AdminSurfaceReflection, AdminAction, AdminHeader, AdminMetrics, AdminToolbar, AdminBadge, AdminUserMenu e AdminUsersTable. Foram reutilizados Page, Dialog, Confirm, AdminAccountDialog, Empty, Notice, Label, Button, IconButton, studioWebProps, useResource, o provider de tema, a navegação profissional e os ícones Lucide. A mudança no breadcrumb destaca somente Administração. O hook useResource oferece preservação opcional de dados em consultas seguintes e limpa o conteúdo em respostas 401/403; os consumidores existentes mantêm o padrão anterior.

As três métricas usam counts do servidor, sem números fixos. O filtro sem login atua antes da paginação em Express e PHP. Busca por nome/e-mail aguarda 300 ms; Todos limpa o filtro de acesso. Os vínculos usam todos os responsáveis conhecidos; avatares são consultados em lote apenas para os registros da página. O vínculo não é confundido com atividade ou credenciais.

Em conteúdo abaixo de 620 dp, o cabeçalho, as métricas e a toolbar reorganizam-se em coluna. Abaixo de 800 dp a tabela vira lista; em larguras intermediárias as operações ficam no diálogo de ações. As duas apresentações compartilham callbacks e confirmações. Alvos de toque têm no mínimo 44 dp.

## Segurança e dados

Mantidos Stack.Protected e autorização administrativa em cada backend. Cadastro de professor não concede administração; redefinição de senha invalida sessões; aluno sem conta não oferece redefinição. Exclusão mantém confirmação, transação e política definitiva já existente. Professores e administradores não podem ser excluídos por essa operação, incluindo o próprio administrador. Não foram introduzidas promoção, bloqueio, exclusão de professor ou alteração de configuração administrativa.

Não foi criada auditoria persistente ou versão otimista para operações administrativas. Esses mecanismos não existiam no fluxo revisado. Requisições simultâneas de redefinição continuam com o comportamento transacional existente. Não se alterou banco, esquema, credenciais ou dados de produto para reproduzir a referência. Testes destrutivos usam exclusivamente bases temporárias sintéticas. O servidor ainda materializa os metadados completos antes de filtrar e paginar; a consulta agrupada de responsáveis evita o processamento quadrático anterior, sem prometer escalabilidade SQL ilimitada.

## Validação visual

Capturas reais em Brave/Playwright, zoom padrão de 100%, ficam em `data/administration-review`, fora do catálogo e do Git. Arquivos dark-1440.png e light-1440.png mostram desktop; dark-390.png e light-390.png mostram mobile. Também há capturas em 320, 768, 1280, 1366 e 1920 px, além de professores, alunos, sem-login, menu, novo-professor, confirmacao e vazio em ambos os temas.

A comparação renderizada com a referência resultou em dois refinamentos: remoção da largura máxima herdada e aumento da área de ações para evitar a quebra do botão Redefinir senha. A tabela recebeu reflexo vetorial localizado. A versão mantém a logo aprovada e as dimensões da navegação compartilhada, diferentes do mockup; controles preservam os 44 dp de acessibilidade e os dados reais substituem as quantidades ilustrativas. Os temas seguem a paleta existente, portanto a composição não é uma cópia pixel a pixel.

Os filtros SVG de desfoque são aplicados na web; o fallback nativo preserva camadas de linhas e gradientes sem esses filtros. As capturas comprovam web responsiva no Brave, sem ensaio físico de Android/iOS. A publicação posterior foi autorizada e está registrada abaixo.

## Comandos e resultados

- `npm run typecheck` e `npm run personal:typecheck`: aprovados.
- `npm run personal:build`: aprovado, Expo Web gerado localmente.
- `npm exec vitest -- run tests/personal/admin.test.ts`: sete testes aprovados, incluindo permissões, paginação, filtros, senhas e exclusão.
- `npm run personal:test`: 335 testes aprovados em 54 arquivos.
- `npm exec playwright -- test tests/personal/browser/administration.spec.ts`, com Brave configurado: dois testes aprovados, ambos os temas, sete larguras, filtros, criação, redefinição, exclusão sintética, confirmação/cancelamento, falha temporária preservando dados e 403 limpando dados anteriores.
- `npm run php:admin-test`, com PHP 8.3 e MySQL local isolado: 30 verificações aprovadas.
- Lint dos componentes novos, rota e hook: aprovado. `npm run lint` geral: sete erros e nove avisos em trechos preexistentes, incluindo ativação, perfil, layout profissional e ordenação. Não foram adicionadas exceções para ocultá-los.
- `npm run php:test` com PHP 8.3: percorreu as verificações administrativas; falhou depois no teste preexistente de progresso de exercício, que esperava HTTP 400 e recebeu 409. O PHP padrão do sistema é anterior ao exigido e também não suporta array_is_list.

- `npm run docs:validate`: 91 documentos válidos.
- `npm run code:inventory` e `npm run knowledge:build`: catálogos regenerados, mantendo IDs, coleções e exclusões de sensibilidade existentes. `knowledge:check` e `code:check`: aprovados sobre os artefatos finais.
- `node scripts/branding/check-contrast.mjs`: 64 combinações AA aprovadas, mínimo textual de 4,60:1.
- `npm run docs:test`: duas falhas por EPERM ao criar links simbólicos no Windows, também fora do sandbox.
- `npm run code:test`: duas falhas de links simbólicos e uma na expectativa de rejeição de SHA inventado, também fora do sandbox. Os extratores não foram alterados nesta tarefa.
- `npm run knowledge:context`: tentou recuperar evidências locais, mas falhou com INVALID_EVIDENCE na correspondência de trecho documental, inclusive após regeneração. A auditoria utilizou os arquivos reais, sem API ou cobrança.

## Entrega e limite dos catálogos

O professor foi reaberto na Administração local com autenticação e conteúdo renderizado confirmados; a janela do aluno foi preservada. Os arquivos prévios de configuração do editor, wrappers Android, documentos soltos e APKs não pertencem a esta tarefa.

Os manifestos regenerados ultrapassam 100 MiB por arquivo, limite de arquivos comuns no GitHub. O manifesto principal anterior já tinha 104.782.765 bytes, próximo do limite de 104.857.600; a extração dos novos componentes ultrapassou essa margem. Os arquivos permanecem completos e determinísticos. Resolver o armazenamento do catálogo exige uma alteração própria no pipeline; não foram removidas evidências, truncados chunks nem escondidas fontes para caber no limite. A entrega mantém commit local quando o envio remoto for impedido por esse limite. Nenhum resultado de CI remota ou deploy é presumido.

## Publicação autorizada

O pedido posterior de push e deploy autorizou a publicação em tapago.coletivopindorama.com.br. A branch deploy/administration-redesign parte da revisão remota anterior e reaplica o conteúdo validado com os dois manifestos em Git LFS. O commit local 11779b3 permanece preservado na branch original. Os workflows baixam os objetos LFS; nenhuma evidência foi truncada e nenhum histórico foi reescrito. O resultado remoto e o recibo do deploy ficam no registro operacional da entrega.

## Resultado do deploy de 10/12/2026

A revisão 4a083c1b3e2c9601d4b64ecb5840d536d5bdb5b3 foi enviada normalmente para deploy/administration-redesign e publicada no subdomínio existente às 11:06 (America/Sao_Paulo). O pacote conferiu 77 arquivos e atualizou 10, sem migrações. O backup privado current-4a083c1-20261210-140602-bd1a1e58 teve sua integridade verificada. O recibo confirmou configuração, contas e sessões preservadas, remoção do atualizador e exclusão da tarefa temporária. HTML, bundle, manifesto PWA e worker públicos coincidiram com os hashes locais; a API respondeu status ok e a listagem administrativa sem sessão retornou HTTP 401.

O JavaScript publicado foi renderizado no Brave em 1440 e 390 px, nos dois temas, com autenticação e listagem sintéticas interceptadas no navegador. Essa verificação não acessou contas reais nem gravou dados em produção. Os testes administrativos de backend permanecem os executados em bancos locais isolados.

A branch de entrega também fixa LF para fontes e documentos e habilita Git LFS nos dois manifestos, evitando diferenças de hashes de evidências entre checkouts Windows e Linux. Os catálogos foram regenerados nesse checkout, sem mudar os extratores, os IDs ou a revisão-base. O commit seguinte registra somente transporte, consistência de evidências e esta entrega; não introduz mudança funcional que exija novo deploy.
