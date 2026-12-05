---
{
  "id": "ta-pago.docs.04-development.exercise-library-redesign",
  "title": "Redesign da biblioteca de exercícios profissional",
  "status": "current",
  "owner": "mariomoutinho",
  "updated_at": "2026-12-05",
  "language": "pt-BR",
  "tags": ["04-development", "design", "accessibility"],
  "indexable": true,
  "sources": [
    "src/app/treinos-preparados.tsx",
    "src/components/workouts/exercise-library.tsx",
    "src/components/workouts/workout-editor.tsx",
    "src/components/workouts/prepared-workouts.tsx",
    "src/components/workouts/prescription-action.tsx",
    "src/components/studio/controls.tsx",
    "src/components/personal/ui.tsx",
    "src/global.css",
    "tests/personal/browser/app.spec.ts",
    "tests/personal/workouts.test.ts",
    "tests/personal/workout-templates.test.ts",
    "server/workouts.ts"
  ],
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
  "domain": "architecture"
}
---

# Redesign da biblioteca de exercícios profissional

## Diagnóstico e composição

A biblioteca compartilhada limitava o conteúdo a 820 px, empilhava pesquisa e filtros e mantinha a inclusão em uma segunda linha. Favoritos, expansão e miniaturas sem mídia usavam símbolos textuais. O catálogo também acumulava bordas e padding do formulário enquanto a biblioteca estava aberta.

A rota /treinos-preparados usa a largura disponível, com margens responsivas e RoutineGlow decorativo sem interceptar eventos. ProfessionalLayout, PageHeader, autenticação, menu lateral, sino e temas continuam compartilhados. O aviso de que editar modelos não altera cópias nos alunos permanece no cabeçalho.

ExerciseLibrary oferece uma barra com ações de navegação recebidas do editor e Criar exercício. A contagem de Treino atual deriva de workout.exercises.length e continua disponível quando o painel de composição está aberto. No celular, retorna ao treino; no desktop de composição, alterna o painel. A criação conserva ExerciseForm e SaveForm, incluindo upload MP4.

## Componentes e apresentação

SearchInput, PrescriptionAction, StudioAction, IconButton, Badge, Dialog e ExerciseDetails são reutilizados. PrescriptionAction acrescenta variante de destaque e ícones Lucide; IconButton suporta favorito selecionado e bloqueio durante gravação; Badge possui uma variante contrastante optativa. A biblioteca usa esses controles sem duplicar shell, autenticação ou formulários.

Pesquisa, grupos musculares, categorias e favoritos ficam na mesma linha quando a largura real do container permite. Filtros ativos mantêm chips removíveis. Grupos e categorias usam o Dialog existente, com opções e pesquisa textual. O filtro de favoritos informa aria-pressed; filtros expansíveis informam aria-expanded.

Cards têm composição horizontal, mínimo de 96 px no desktop, sem altura fixa: miniatura, linha de destaque, nome, chips, favoritos, menu e uma única inclusão. Abaixo de 720 px de largura real da biblioteca, informações e ações se reorganizam sem comprimir os nomes. A miniatura usa mídia cadastrada ou haltere vetorial, sem inventar imagens. Imagens web usam lazy loading, decoding assíncrono e proporção preservada. O indicador Play só aparece para URLs reconhecidas pelo player. Players continuam montados somente na expansão.

O menu oferece apenas visualizar detalhes, editar e arquivar/restaurar. O sistema não possui exclusão física ou duplicação de exercício nessa biblioteca, portanto essas ações não foram criadas. As transições respeitam movimento reduzido. As superfícies e os estados usam os tokens semânticos existentes, sem nova paleta ou dependências.

## Comportamento preservado

O componente continua compartilhado com /exercicios e os fluxos de prescrição do aluno, grupos, alternativas e substituições. A seleção abre o fluxo existente de presets e confirmação antes de incluir no treino. Confirmar conserva busca, filtros, favoritos e a restauração de rolagem. Inclusões repetidas continuam permitidas; bloqueios de seleção e favoritos evitam processamento simultâneo acidental.

A API continua limitada ao ownerId autenticado, inclusive favoritos e edição. Banco, endpoints e autorização não foram alterados. A listagem mantém o carregamento existente; não foi criada paginação fictícia. Não foram adicionadas barras de rolagem internas à biblioteca ou filtros sticky que disputem espaço com o painel de composição.

## Validação e evidências

Os testes de navegador em app.spec.ts verificam os temas claro/escuro nas larguras 1920, 1440, 1366, 1280, 1024, 768 e 390 px, sem overflow horizontal. Conferem altura dos cards, alinhamento das ações, ausência de player antes da expansão, filtros combinados, edição pelo menu via teclado, falha e recuperação de favorito e contador após inclusão.

As regressões verificadas incluem busca com acentos, favoritos persistentes, restauração de rolagem em 390/1280 px, YouTube, upload/reprodução MP4, criação de exercícios, presets, grupos, pastas e modelos. Os testes de API de workouts e workout-templates verificam persistência e isolamento entre profissionais e alunos.

As capturas sintéticas dos sete tamanhos ficam em data/library-redesign-TEMA-LARGURA.png. Capturas locais adicionais de perfil já existente ficam em data/library-final-TEMA-LARGURA.png, sem gravar exercícios ou treinos. Esses arquivos permanecem fora do corpus e do Git. A evidência web não comprova execução em dispositivos físicos.

O lint geral do repositório apresenta erros e avisos em arquivos externos à alteração. O lint direcionado aos arquivos TypeScript modificados, typecheck e build web foram executados. Os testes documentais e de extração mantêm as limitações anteriores do ambiente Windows relacionadas a symlinks e expectativa de proveniência; devem ser relatadas separadamente do resultado funcional da biblioteca.
