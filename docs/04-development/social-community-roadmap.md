---
{
  "id": "ta-pago.docs.04-development.social-community-roadmap",
  "title": "Rede social — entrega e próximos recortes",
  "status": "current",
  "owner": "mariomoutinho",
  "updated_at": "2026-11-30",
  "language": "pt-BR",
  "tags": ["04-development", "social"],
  "indexable": true,
  "sources": ["shared/social.ts", "server/social.ts", "server/social-community.ts", "backend-php/src/Social.php", "server/scenarios/social-demo.ts", "tests/personal/social.test.ts", "tests/personal/social-demo.test.ts", "tests/personal/browser/social-community.spec.ts"],
  "repository": "mariomoutinho/ta-pago",
  "branch": "main",
  "commit_sha": "aaa87fefa966c6c358fc82d3fe3deb418203baeb",
  "version": "1.0.0",
  "authority": "code",
  "audience": ["developer", "ai_agent", "reviewer"],
  "sensitivity": "internal",
  "supersedes": [],
  "related_documents": ["ta-pago.docs.03-features.social-feed"],
  "framework_version": "Expo SDK 57",
  "domain": "social"
}
---

# Rede social — entrega e próximos recortes

## Objetivo e estado inicial

Implementar RF-01 com feed, amizades, fotos e interações persistidas, mantendo os treinos existentes. Revisão inicial local 859e7f3; branch de entrega feat/social-feed-community. Alterações preexistentes do wrapper Android e arquivos pessoais não fazem parte da tarefa. O pedido determina commits locais incrementais e proíbe push/merge remoto sem nova autorização.

## Entrega observada

| Etapa | Resultado no código |
| --- | --- |
| Fundação | 12 modelos, migrações aditivas SQLite/MySQL e autorização comum, incluindo mídia |
| Navegação | Início social; calendário e pendências reutilizados em Perfil |
| Interações | Cinco reações, gesto prolongado, listas/comentários paginados e moderação pelo autor |
| Composição | Fotografias, ordem, visibilidade, sessão existente e atividade privada |
| Comunidade | Amizades, bloqueios, grupos existentes, ranking por eventos elegíveis e sino |
| Demonstração | Seed idempotente, remoção isolada e fotografias sintéticas |

## Decisões e próximos recortes

Visibilidade padrão Amigos com adesão explícita. PUBLIC significa comunidade autenticada. Mídia permanece protegida no banco, por referência, reutilizando fotos de sessão. Feedback ao professor continua privado.

Desafios têm participação derivada do grupo e pontuação por sessões/conclusões elegíveis. Regras livres, inscrição separada, medalhas e recompensas exigem outra entrega. Denúncias são registradas, mas triagem administrativa ainda precisa de interface. Feed usa refresh/paginação; o sino tem consulta periódica. Rascunhos persistentes, moderação automatizada, push social e armazenamento externo de mídia continuam planejados.

## Validação e operação

API/seed: `npm run personal:test -- tests/personal/social.test.ts tests/personal/social-demo.test.ts`. PHP/MySQL: `npm run php:social-test`, com ensaio de migração em banco sintético. Navegador: `npx playwright test social-community.spec.ts`; captura local autorizada: SOCIAL_LOCAL_REVIEW=1 e `npx playwright test social-ronaldo-local.spec.ts`.

Também executar TypeScript, lint dos arquivos afetados, exportação web, validações documentais e reconstrução dos manifestos. Evidências e limitações reais ficam no relatório local em data/social-review, sem indexar dados da conta.

Publicação remota exige autorização específica e migração MySQL prévia com backup. Seed é exclusivo do banco local autorizado. Pacote/commit local não comprova deploy nem CI remota.

## Resultados locais em 30/11/2026

A suíte completa Node passou com 196 testes em 35 arquivos; o ensaio PHP/MySQL social e a migração passaram com 101 verificações. Os 49 arquivos de código alterados passaram no lint, e os dois checks TypeScript passaram. Passaram 16 cenários de navegador em uma execução final, incluindo execução de treino, intervalos, finalização, calendário, perfil e fluxos sociais. A revisão visual produziu 84 PNGs em dois temas e sete larguras, com conferência dos hashes dos registros preexistentes após usar a conta de testes.

Exportação web, pacote PHP validado por hashes, 66 documentos, inventário e checks de conhecimento passaram. Limitações anteriores da infraestrutura persistem: docs:test 31/33 e code:test 17/20, por symlink EPERM no Windows e um teste de proveniência; lint global com 21 erros e 17 avisos fora do escopo alterado; php:test legado espera status 400 no antigo endpoint de progresso que hoje retorna 409. O relatório distingue essas falhas dos checks sociais aprovados. Nenhum resultado de CI remota ou deploy foi presumido.

A execução final da suíte Node usou `npm run personal:test -- --hookTimeout=30000` para permitir as migrações dos bancos temporários sob carga local. A saída do grupo também foi validada: ex-participantes perdem acesso às publicações e à mídia, incluindo os próprios posts de grupo.

Depois da revisão dos metadados da demonstração, os três testes do seed foram repetidos: posts associados preservam o vínculo original e usam nome, modalidade, data e fotografias da mesma sessão, inclusive ao repetir o comando. O cenário local foi atualizado e recapturado sem alterar o histórico anterior.
