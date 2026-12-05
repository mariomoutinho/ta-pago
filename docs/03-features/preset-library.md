---
{
  "id": "ta-pago.docs.03-features.preset-library",
  "title": "Biblioteca profissional de presets",
  "status": "current",
  "owner": "mariomoutinho",
  "updated_at": "2026-12-05",
  "language": "pt-BR",
  "tags": ["03-features", "workouts", "ui"],
  "indexable": true,
  "sources": ["src/app/presets.tsx", "src/components/workouts/preset-library.tsx", "src/components/workouts/preset-card.tsx", "src/components/studio/library-backdrop.tsx", "src/components/studio/controls.tsx", "src/components/studio/search-input.tsx", "src/components/workouts/series-editor.tsx", "shared/preset-summary.ts", "shared/series.ts", "shared/workouts.ts", "shared/default-presets.ts", "tests/personal/preset-summary.test.ts", "tests/personal/browser/preset-library.spec.ts"],
  "repository": "mariomoutinho/ta-pago",
  "branch": "main",
  "commit_sha": "aaa87fefa966c6c358fc82d3fe3deb418203baeb",
  "version": "1.0.0",
  "authority": "code",
  "audience": ["developer", "reviewer", "teacher"],
  "sensitivity": "internal",
  "supersedes": [],
  "related_documents": ["ta-pago.docs.design-system"],
  "framework_version": "Expo 57",
  "domain": "workouts"
}
---

# Biblioteca profissional de presets

## Diagnóstico e arquivos

A listagem anterior mostrava apenas nome e contagem de linhas em cards empilhados, exigindo abrir a edição para consultar os parâmetros. Os botões textuais ampliavam a altura sem apresentar séries, repetições, duração, tipo ou descanso. A alteração expõe esses dados em cards horizontais de aproximadamente 104 px para configurações simples no desktop, sem fixar altura ou cortar nomes extensos.

Arquivos de implementação: src/app/presets.tsx, src/components/workouts/preset-library.tsx, src/components/workouts/preset-card.tsx, src/components/studio/library-backdrop.tsx, src/components/studio/controls.tsx, src/components/studio/search-input.tsx e shared/preset-summary.ts. PresetCard, PresetMetric, PresetFeedback e LibraryBackdrop são novos; os demais componentes são reutilizados ou recebem props opcionais. SeriesEditor é reutilizado com a apresentação de prescrição existente.

Arquivos de teste: tests/personal/preset-summary.test.ts, tests/personal/series-types.test.ts, tests/personal/browser/preset-library.spec.ts e tests/personal/browser/app.spec.ts. A fixture de duração passou a usar número, acompanhando o contrato que aceita faixas no editor sem alterar o armazenamento numérico. A rastreabilidade inclui este documento e os arquivos gerados knowledge/code-inventory.json, knowledge/code-manifest.json e knowledge/manifest.json.

## Consulta e apresentação

A rota /presets reutiliza Page, ProfessionalLayout, PageHeader, SearchInput, IconButton e PrescriptionAction. A página aproveita a largura disponível, com iluminação discreta LibraryBackdrop, tokens oficiais e ícones Lucide nos dois temas. PresetCard apresenta identificação, quantidade de linhas, séries reais, repetições/duração, tipo e descanso; o painel expandido permite consultar todos os parâmetros sem editar. No desktop as colunas permanecem alinhadas entre as seções. Em espaços menores os indicadores formam uma grade de duas colunas, sem ocultar valores. Nomes extensos quebram linhas.

O feedback de sucesso aparece após salvar ou excluir e pode ser fechado. A pesquisa mantém as seções Seus presets e Presets padrão separadas. Carregamento, erro com nova tentativa, ausência de presets e ausência de resultados têm estados próprios.

## Fonte dos indicadores

presetIndicators, em shared/preset-summary.ts, deriva os indicadores das linhas salvas, sem alterar os dados. Soma sets de todas as linhas, como prescribedSets na execução do treino. Uma linha com sets=3 representa três séries; não é confundida com a contagem de linhas. Os tipos Corrida, Tempo e inclinação, Observações e Cadência também armazenam sets no schema, embora não exibam esse campo no editor: o indicador conserva a contagem efetivamente armazenada. Quando não existem linhas nem contagem geral cadastrada, apresenta —.

Os sete tipos existentes permanecem Repetições e carga, Repetições, carga e tempo, Repetições e tempo, Tempo e inclinação, Corrida, Observações e Cadência. Não se deduz Isometria ou Mobilidade pelo nome. Tipo omitido nas linhas legadas mantém a interpretação existente de Repetições e carga. Configuração geral sem linhas tem classificação Não informado.

Tempos fixos e faixas, como 30–45 s, aparecem como Duração. Quando a mesma linha possui repetições significativas e duração, ambos aparecem no indicador Repetições / duração. Descanso null/ausente aparece como —; zero explícito aparece como Sem descanso. Valores distintos de até quatro configurações são mostrados compactamente; resumos mais extensos mostram Variável. Tipos ou modalidades de medida diferentes aparecem como Misto. O painel expandido usa presetDetails e conserva a correspondência por linha, incluindo carga, cadência, distância, velocidade, inclinação e observações.

## Regras preservadas

Não há mudança de banco, endpoints, autenticação ou autorização. Presets particulares continuam privados e editáveis/excluíveis somente pelo proprietário autorizado. A exclusão exige confirmação e informa que as prescrições existentes serão preservadas. Os cinco presets padrão são modelos locais somente de leitura; a ação Personalizar cópia abre o formulário para criar um preset particular. Não são concedidas novas permissões a administradores.

Criação e edição continuam usando SeriesEditor e os schemas existentes; aplicação continua copiando configurações para a prescrição. Editar ou excluir o preset não altera cópias já salvas em treinos, programas ou rotinas.

## Validação

Os testes em preset-summary.test.ts cobrem séries reais, valores fixos/faixas, duração, repetições com duração, descanso ausente/zero/variável, múltiplas linhas, tipos mistos e configurações legadas. A suíte preset-library.spec.ts usa banco e contas sintéticas para revisar os temas claro e escuro em 1920, 1440, 1366, 1280, 1024, 768 e 390 pixels, além de criação, edição, cópia, confirmação de exclusão, preservação de prescrições e falhas recuperáveis. Capturas ficam em data/presets-{tema}-{largura}.png. A existência das suítes não implica execução aprovada; os resultados efetivos são relatados na entrega.

### Resultados locais de 05/12/2026

| Verificação | Resultado observado |
| --- | --- |
| Vitest: preset-summary, series-duration, series-types e workout-templates | 40 testes aprovados |
| Vitest: workouts, suíte completa | 19 testes aprovados, incluindo isolamento por profissional e acesso negado ao aluno |
| Playwright: preset-library | 4 testes aprovados; sete larguras nos dois temas, teclado, tooltips, busca, CRUD, cópia, falhas e prescrição preservada |
| Playwright: regressões selecionadas em app.spec | 4 testes aprovados: séries configuráveis, aplicação em aluno, aplicação em catálogo e gerenciamento pela lateral |
| TypeScript e exportação web | Aprovados |
| ESLint dos arquivos de implementação alterados | Aprovado |
| ESLint global | 9 erros e 14 avisos em outros componentes preexistentes; não corrigidos fora do escopo |
| Contraste dos tokens | 64 combinações AA aprovadas; menor contraste textual 4,60:1 |
| docs:validate | 73 documentos válidos |
| docs:test | 31/33; duas falhas de permissão de links simbólicos no Windows |
| code:test | 17/20; falhas preexistentes de links simbólicos e teste de proveniência |

O navegador da revisão foi o Chrome instalado, com perfis temporários e dados sintéticos. O convite inicial de notificações é dispensado pelo mesmo mecanismo de testes da suíte existente. Não houve criação de contas ou alteração de prescrições reais, alteração de esquema, nova dependência ou publicação em produção nesta tarefa. Não foi realizada revisão em aparelho físico Android/iOS nem confirmada CI remota.
