---
{
  "id": "ta-pago.docs.07-ai.task-exercise-alternatives",
  "title": "Alternativas de exercícios — registro da implementação",
  "status": "current",
  "owner": "mariomoutinho",
  "updated_at": "2026-12-09",
  "language": "pt-BR",
  "tags": ["07-ai"],
  "indexable": false,
  "sources": ["docs/03-features/exercise-alternatives.md", "tests/personal/exercise-alternatives.test.ts", "tests/personal/browser/exercise-alternatives.spec.ts"],
  "repository": "mariomoutinho/ta-pago",
  "branch": "main",
  "commit_sha": "aaa87fefa966c6c358fc82d3fe3deb418203baeb",
  "version": "1.0.0",
  "authority": "policy",
  "audience": ["developer", "reviewer"],
  "sensitivity": "internal",
  "supersedes": [],
  "related_documents": ["ta-pago.docs.03-features.exercise-alternatives"],
  "framework_version": "Expo 57",
  "domain": "ai"
}
---

# Alternativas de exercícios — registro da implementação

## Objetivo e escopo

Implementar configuração profissional e consulta/execução da alternativa por virada 3D, preservando a posição prescrita, métodos, progresso e histórico. As referências exigem desktop e mobile profissionais, duas faces funcionais no aluno e animação real. Não publicar automaticamente.

## Evidências iniciais

Revisão-base 77200b7 em feat/capacitor-mobile-platform, já integrada à main e publicada anteriormente. Alterações preexistentes em VS Code e wrappers Android e documentos pessoais foram preservadas. Existia alternativeExerciseId com uma alternativa e apenas um aviso textual no aluno. Registros anteriores não identificavam substituições por série. Expo 57 foi consultado antes da implementação. A busca local apresentou INVALID_EVIDENCE; a auditoria utilizou as fontes diretamente.

## Decisões

Manter uma alternativa por posição, ampliar somente a configuração com JSON opcional e acrescentar amostras ao progresso JSON existente. Carga alternativa não herda a principal. Reutilizar seleção da biblioteca, diálogos, mídia, controles e superfícies. A virada usa CSS 3D na web/PWA/Capacitor e Animated no React Native; o carrossel mantém seus próprios gestos. Métodos passam a identificar posições por chave estável em vez da referência do objeto apresentado. Drop-set exige prescrição específica de cargas por etapa e recebe validação contextual.

## Alterações e validação

Os detalhes de persistência, histórico, métodos e apresentação estão na documentação da funcionalidade. Passaram 36 testes em cinco arquivos de domínio/API, 178 verificações PHP, seis jornadas de navegador, tipos do aplicativo/servidor, build web e exportação Android. Lint terminou sem erros, com os dois avisos de importação duplicada já existentes em server/workouts.ts. Há capturas profissionais e do aluno nos dois temas, incluindo estados reais da transição em cinco ângulos. Os testes usam banco, contas e mídia sintéticos. Não houve ensaio físico em Android/iOS.

A migração SQLite aditiva foi aplicada no ambiente local depois de backup consistente em data/local-schema-backups; não houve seed ou alteração de cadastros. A migração MySQL está versionada para futura publicação. Nenhuma migração foi executada em produção nesta tarefa.

As validações documentais, inventários e catálogos são executadas conforme AGENTS. As suítes docs:test e code:test continuam reproduzindo falhas conhecidas de links simbólicos/proveniência no Windows (32/34 e 17/20). Não se presume CI remota. Capturas e logs ficam sob data, fora do Git e do catálogo.

## Conhecimento e entrega

Documentação e manifestos são atualizados com a revisão-base real do catálogo. Somente arquivos desta tarefa entram no commit e no push normal da branch atual. Resultado e hash são informados após a confirmação do Git. Publicação e novo APK permanecem separados e exigem pedido do usuário. Limites: uma alternativa por posição, parâmetros de tempo configurados sem inferir medição de execução e validação física da animação nativa pendente.
