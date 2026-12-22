---
{
  "id": "ta-pago.docs.03-features.workouts",
  "title": "Treinos personalizados",
  "status": "current",
  "owner": "mariomoutinho",
  "updated_at": "2026-12-22",
  "language": "pt-BR",
  "tags": [
    "03-features"
  ],
  "indexable": true,
  "sources": [
    "src/components/studio/floating-back-button.tsx",
    "src/components/studio/navigation-guard.tsx",
    "src/components/studio/browser-navigation-guard.web.ts",
    "tests/personal/browser/catalog-navigation.spec.ts",
    "shared/training-methods.ts",
    "shared/student-execution.ts",
    "src/components/workouts/method-configurator.tsx",
    "src/components/workouts/method-info.tsx",
    "src/components/workouts/editor-preferences.tsx",
    "src/components/workouts/editor-toast.tsx",
    "src/components/workouts/exercise-media-preview.tsx",
    "src/components/workouts/exercise-video-dialog.tsx",
    "src/components/workouts/prescription-comments.tsx",
    "backend-php/src/TrainingMethods.php",
    "backend-php/migrations/20261207_training_methods.sql",
    "prisma/migrations/20261207200000_training_methods/migration.sql",
    "tests/personal/training-methods.test.ts",
    "tests/personal/training-methods-api.test.ts",
    "src/components/workouts/catalog-drag.web.tsx",
    "src/components/workouts/catalog-drag.tsx",
    "src/components/workouts/catalog-drag.types.ts",
    "src/components/studio/workout-template-card.tsx",
    "tests/personal/browser/catalog-drag.spec.ts",
    "scripts/php/catalog-test.mjs",
    "backend-php/tests/catalog-order-migration.php",
    "backend-php/migrations/20261207_catalog_order.sql",
    "prisma/migrations/20261207180000_catalog_order/migration.sql",
    "tests/personal/browser/workout-folders.spec.ts",
    "shared/prescription-summary.ts",
    "src/components/workouts/catalog-exercise-list.tsx",
    "tests/personal/prescription-summary.test.ts",
    "shared/preset-summary.ts",
    "src/components/workouts/preset-selection-dialog.tsx",
    "tests/personal/preset-summary.test.ts",
    "src/components/workouts/workout-builder-layout.web.tsx",
    "src/components/workouts/workout-builder-layout.tsx",
    "src/components/workouts/workout-composition-panel.tsx",
    "src/components/personal/shell.tsx",
    "shared/exercise-search.ts",
    "src/components/workouts/prescription-action.tsx",
    "src/components/workouts/professional-exercise-summary.tsx",
    "src/components/workouts/preset-library.tsx",
    "src/app/presets.tsx",
    "backend-php/migrations/20261126_workout_folders.sql",
    "prisma/migrations/20261126210000_workout_folders/migration.sql",
    "shared/exercise-catalog.json",
    "backend-php/tests/catalog-contract.php",
    "src/components/workouts/student-progress.tsx",
    "tests/personal/browser/student-rest-controls.spec.ts",
    "src/components/workouts/set-counter.tsx",
    "src/components/workouts/completion-dialog.tsx",
    "shared/workout-progress.ts",
    "shared/workout-photo.ts",
    "src/features/personal/workout-photo.web.ts",
    "backend-php/tests/training-groups-migration.php",
    "src/components/workouts/student-prescription.tsx",
    "src/components/workouts/rest-timer.tsx",
    "src/features/personal/rest-sound.web.ts",
    "shared/rest-timer.ts",
    "backend-php/migrations/20261102_student_loads.sql",
    "backend-php/tests/student-loads-migration.php",
    "shared/notifications.ts",
    "src/components/workouts/feedbacks.tsx",
    "backend-php/migrations/20261101_workout_completion.sql",
    "prisma/migrations/20261101160000_workout_completion/migration.sql",
    "backend-php/tests/completion-migration.php",
    "backend-php/src/Media.php",
    "backend-php/public/api/index.php",
    "server/exercise-media.ts",
    "src/features/personal/video-upload.ts",
    "src/features/personal/video-upload.web.ts",
    "scripts/php/browser-test.mjs",
    "prisma/migrations/20261101120000_exercise_favorites/migration.sql",
    "backend-php/migrations/20261101_exercise_favorites.sql",
    "backend-php/tests/favorites-migration.php",
    "backend-php/src/Workouts.php",
    "backend-php/src/App.php",
    "scripts/php/test.mjs",
    "src/components/workouts/workout-editor.tsx",
    "src/components/workouts/sortable-exercises.web.tsx",
    "src/components/workouts/sortable-exercises.tsx",
    "server/workout-order.ts",
    "prisma/migrations/20261023180000_workout_editor/migration.sql",
    "server/workout-templates.ts",
    "src/components/workouts/prepared-workouts.tsx",
    "src/components/studio/dropdown-menu.tsx",
    "src/components/studio/page-header.tsx",
    "src/components/studio/search-input.tsx",
    "src/app/treinos-preparados.tsx",
    "tests/personal/workout-templates.test.ts",
    "prisma/migrations/20261023160000_workout_templates/migration.sql",
    "server/app.ts",
    "src/components/workouts/exercise-view.tsx",
    "src/components/workouts/series-editor.tsx",
    "src/components/workouts/preset-picker.tsx",
    "src/components/workouts/prescription-form.tsx",
    "shared/series.ts",
    "shared/default-presets.ts",
    "tests/personal/series-types.test.ts",
    "server/workouts.ts",
    "server/training-sessions.ts",
    "backend-php/src/TrainingSessions.php",
    "backend-php/src/Students.php",
    "backend-php/tests/plan-lifecycle.php",
    "scripts/php/plan-lifecycle-test.mjs",
    "tests/personal/browser/plan-lifecycle.spec.ts",
    "src/features/personal/exercise-video.ts",
    "src/components/workouts/exercise-video.web.tsx",
    "src/components/workouts/exercise-video.tsx",
    "src/components/workouts/group-completion-dialog.tsx",
    "src/components/workouts/exercise-combination-carousel.tsx",
    "src/components/workouts/carousel-affordance.tsx",
    "src/features/personal/carousel-guidance.ts",
    "src/components/student/layout.tsx",
    "src/constants/focus.ts",
    "src/components/workouts/contextual-info.web.tsx",
    "src/components/workouts/contextual-info.tsx",
    "src/components/workouts/execution-duration.tsx",
    "tests/personal/browser/execution-carousel.spec.ts",
    "src/components/workouts/student-exercise-list.tsx",
    "src/components/workouts/student-workout-stages.tsx",
    "shared/workout-stages.ts",
    "tests/personal/workout-stages.test.ts",
    "tests/personal/browser/preparation.spec.ts",
    "tests/personal/browser/group-completion.spec.ts",
    "prisma/migrations/20261208050000_group_completion_mode/migration.sql",
    "backend-php/migrations/20261208_group_completion_mode.sql",
    "shared/workouts.ts",
    "shared/programs.ts",
    "server/programs.ts",
    "src/app/programas.tsx",
    "src/components/workouts/program-form.tsx",
    "prisma/migrations/20261027120000_program_routines/migration.sql",
    "tests/personal/program-routines.test.ts",
    "prisma/schema.prisma",
    "prisma/migrations/20261020120000_workout_prescription/migration.sql",
    "src/components/workouts/plans.tsx",
    "src/components/workouts/plan-form.tsx",
    "src/components/workouts/form.tsx",
    "src/components/personal/formatted-field.tsx",
    "src/components/workouts/exercise-library.tsx",
    "tests/personal/workouts.test.ts",
    "tests/personal/browser/app.spec.ts",
    "src/components/workouts/exercise-expansion.web.tsx",
    "tests/personal/workout-editor-migration.test.ts",
    "shared/workout-groups.ts",
    "src/components/workouts/workout-exercise-list.tsx",
    "src/components/workouts/workout-window.tsx",
    "src/components/workouts/exercise-checkbox.web.tsx",
    "prisma/migrations/20261024120000_workout_groups/migration.sql",
    "tests/personal/workout-groups.test.ts",
    "src/app/alunos/[id]/treinos.tsx",
    "src/components/workouts/workout-screen.tsx",
    "src/components/personal/student-dashboard-layout.tsx",
    "src/app/alunos/[id]/_layout.tsx",
    "src/app/alunos/[id]/index.tsx",
    "src/components/workouts/routine-dashboard.tsx",
    "tests/personal/training-dashboard.test.ts",
    "tests/personal/browser/student-training-dashboard.spec.ts",
    "backend-php/tests/training-dashboard.php",
    "src/features/personal/silent-youtube.ts",
    "native-capacitor/android/app/src/main/java/br/com/coletivopindorama/tapago/ExerciseVideoPlayer.java",
    "backend-php/public/.htaccess",
    "tests/personal/manual-execution.test.ts",
    "tests/personal/browser/student-video.spec.ts"
  ],
  "repository": "mariomoutinho/ta-pago",
  "branch": "main",
  "commit_sha": "aaa87fefa966c6c358fc82d3fe3deb418203baeb",
  "version": "12.49.0",
  "authority": "code",
  "audience": [
    "developer",
    "ai_agent",
    "reviewer"
  ],
  "sensitivity": "internal",
  "supersedes": [],
  "related_documents": [
    "ta-pago.docs.01-requirements.functional-requirements",
    "ta-pago.docs.02-architecture.data-model"
  ],
  "framework_version": null,
  "domain": "workouts"
}
---

# Treinos personalizados

Na web, nomes de exercícios resumidos em cartões, membros de combinações e no painel Treino atual expõem o nome completo no tooltip nativo ao manter o mouse sobre o título. A indicação não altera a largura do cartão nem a ação de abrir os detalhes.

O retorno flutuante das etapas de treino, incluindo Voltar ao treino na biblioteca e nas telas de prescrição, fica no canto superior esquerdo da área útil. Permanece visível durante a rolagem e possui reserva de espaço acima do conteúdo, respeitando as margens e a safe area nos dois tamanhos de tela.

## Substituição individual em combinações

Na visão profissional, cada membro de uma combinação expandida apresenta Substituir exercício, tanto na visualização do treino prescrito quanto no editor e no painel de composição. A ação abre a biblioteca e pede confirmação do novo exercício. Na visualização do treino prescrito, confirmar salva a substituição; no editor, a alteração integra o rascunho e usa o salvamento existente.

A troca preserva a ocorrência, a posição, o grupo, a etapa, as séries, cargas, intervalos, observações e a configuração da combinação. Os demais membros permanecem no grupo. Alternativas vinculadas ao exercício substituído são limpas, conforme o comportamento de troca já existente no editor. Cancelar não altera a prescrição; falhas de gravação mantêm a escolha e permitem nova tentativa. A ação pertence à prescrição do aluno, sem renomear ou editar o cadastro original da biblioteca.

## Biblioteca ao adicionar exercícios ao treino do aluno

Na visualização profissional de um treino prescrito, Adicionar exercício abre diretamente a biblioteca do treino selecionado. A navegação preserva a intenção de inclusão e o grupo de destino nos parâmetros da rota, inclusive após recarregar a página. Em desktop, o painel lateral Treino atual já inicia aberto com os exercícios existentes. Fechar o painel e voltar a adicionar exercícios o abre novamente.

Durante a inclusão, cada exercício principal ou alternativo já presente nesse treino mostra uma confirmação Já incluído no treino no mesmo espaço do botão Adicionar ao treino, impedindo inclusão duplicada por esse controle. A indicação acompanha as alterações da composição e se limita ao treino selecionado; a presença em outro treino não bloqueia a inclusão. A escolha para substituir um exercício ou configurar uma alternativa mantém seu fluxo próprio.

## Catálogo e retorno contextual

No editor do treino, a ação **Editar exercício** abre o cadastro completo da biblioteca privada: nome, grupo muscular, categoria, descrição, imagem, observações e vídeo por URL ou envio de arquivo. Salvar atualiza o exercício na biblioteca e suas referências na composição aberta, sem alterar séries, cargas ou intervalos. O treino e os rascunhos permanecem abertos. A ação separada **Editar prescrição** continua abrindo a configuração específica do exercício naquele treino. Cancelar o cadastro não altera o exercício.

Na visualização profissional do treino prescrito, o menu de ações e os detalhes expandidos também abrem o mesmo diálogo de edição da biblioteca. Ao salvar, o treino exibido atualiza nome e vídeo e recarrega os dados da rotina; a prescrição mantém seus próprios comandos e valores. A área do aluno não recebe essa ação profissional.

O catálogo usa `folder`, `modelo` e `clonar` na URL, além de `q` e `ordem` para busca e ordenação. A pasta efetiva do modelo é obtida dos dados autorizados da API; um parâmetro de pasta incorreto não redefine seu vínculo. Modelos sem pasta retornam ao catálogo. IDs removidos mostram uma indisponibilidade com retorno seguro. No painel profissional do aluno, `rotina`, `treino` e `editar=1` identificam a rotina e o editor individual, inclusive após recarregar ou abrir um link direto.

`FloatingBackButton` ocupa uma camada do `Page` fora da rolagem, acompanha a sidebar e dá prioridade ao retorno da etapa interna ativa. Pasta retorna ao catálogo, modelo à sua pasta, treino individual à rotina e prévia ao editor. A página de pasta aproveita toda a largura útil, com contagem real de modelos, exercícios e séries, linhas compactas e ajuda contextual. Arraste, seleção, movimentação em lote e menus continuam nos handlers existentes. Busca e ordenação permanecem na URL; seleção e posição de rolagem são mantidas em memória na sessão profissional, por coleção, enquanto válidas. Não há URL externa de retorno.

Editores com alterações comparam o conteúdo atual com o último conteúdo salvo e oferecem Salvar e voltar, Descartar alterações ou Continuar editando. Salvar e voltar aguarda a API; falhas mantêm editor e rascunho disponíveis. A proteção é compartilhada com sidebar, abas e breadcrumbs. Uma prescrição ainda aberta precisa ser confirmada ou cancelada antes da gravação do treino, evitando salvar dados antigos. Recarregamento e fechamento de aba usam a confirmação nativa do navegador. A implementação web do histórico mantém os IDs do Expo e registra a posição das entradas, revertendo uma travessia bloqueada antes de solicitar confirmação; não cria entradas de bloqueio extras. O nativo utiliza `usePreventRemove`.

A prescrição e execução de alternativas com carga independente, registro por série e animação 3D estão descritas em [Exercícios alternativos](exercise-alternatives.md).

## Arquivamento e exclusão de rotinas

Os menus da lista e dos detalhes da rotina oferecem Excluir rotina para o professor proprietário, inclusive quando sua conta também é administradora. A confirmação identifica a rotina, informa o encerramento de sessões em andamento e preserva conclusões, séries registradas, fotografias, feedbacks, calendário e publicações existentes. Cancelar não envia a exclusão. Sucesso retorna à lista e a atualiza; falhas mantêm a confirmação para nova tentativa.

DELETE /workout-plans/{id} recebe revision e exige a mesma propriedade e vínculo profissional usados na edição. Outra conta recebe 404, aluno recebe 403, revisão desatualizada recebe 409. A exclusão lógica usa o estado interno excluido no campo textual status, incrementa revision e bloqueia novas edições e ordenações; não remove fisicamente o plano, treinos ou seus históricos e não exige migração de banco. Rotinas excluídas desaparecem das listas profissionais, inclusive Arquivadas. Esse estado interno não pode ser solicitado pelo formulário de edição.

Rotinas arquivadas ficam disponíveis somente na área profissional; deixam de ser retornadas pelas listas de rotinas do aluno e não abrem execução por URL antiga. A interface também filtra status e publicação antes de selecionar uma rotina. A lista do aluno contém apenas rotinas ativas publicadas; arquivar ou excluir não apaga atividades já concluídas do calendário nem publicações no feed. Sessões ainda abertas daquela rotina são encerradas como ABANDONED, preservando seu progresso e liberando o aluno para iniciar outra rotina. A consulta de recomendações também limpa sessões abertas de rotinas anteriormente arquivadas. Confirmar arquivamento informa esse comportamento.

Express e PHP/MySQL aplicam as mesmas regras. npm run php:plan-test usa banco sintético isolado e cobre professor, administrador, propriedade, revisão, ocultação e preservação de histórico. Os testes de navegador exercitam os menus da lista e dos detalhes nos dois temas, cancelamento e retorno à visão do aluno.

## Resumo compacto no Catálogo de treinos

A visualização de modelos em `/treinos-preparados` usa `CatalogExerciseList`, uma variante de leitura que preserva pesquisa, pastas, edição, cópia e menus. Cada prescrição mostra sua posição real, nome completo, identificação de origem e colunas alinhadas de séries, repetições ou tempo e intervalo entre séries. A largura medida do conteúdo determina a composição: a partir de 850 px, uma linha; abaixo disso, informações secundárias quebram em linhas sem rolagem horizontal. Os dois temas usam somente os tokens existentes. O editor e a execução do aluno mantêm seus componentes anteriores.

`prescriptionSummary` reutiliza `presetDetails` e `seriesFields`: considera as séries efetivamente salvas, conserva faixas e configurações diferentes, distingue zero de ausência e omite campos inaplicáveis. Sem séries tipadas, lê os campos gerais existentes, sem criar valores padrão. Cargas prescritas, tempo adicional, cadência, RIR/RPE e configurações heterogêneas permanecem nos detalhes. `PrescriptionView` recebe uma opção de omitir parâmetros já tratados, conservando mídias, orientações e alternativa.

O modelo atual não persiste ID nem nome histórico do preset aplicado. Por isso, os registros mostram a etiqueta neutra **Personalizado**. Nenhuma associação é deduzida pela semelhança dos valores; editar ou excluir um preset não muda o resumo. A etiqueta colorida com nome real depende de futura modelagem de proveniência, fora deste ajuste visual. Também não existem campos próprios de intervalo entre exercícios, repetições por lado ou falha: a interface não inventa esses parâmetros.

Os blocos de `exerciseBlocks` mantêm a ordem interna e aparecem dentro de um contorno de grupo combinado, com numeração individual conforme a ordem original. A expansão individual e coletiva compartilha o mesmo estado local por modelo, reutiliza `ExerciseExpansion` e não grava alterações. Modelos vazios possuem mensagem explícita. Os testes unitários cobrem valores efetivos, formatos legados, tipos, ausência, zero e imutabilidade; os testes de navegador cobrem temas, agrupamentos, detalhes, alternativas, expansão, presets posteriormente removidos, nomes extensos e resoluções desktop/mobile.

## Seleção compacta de presets

`PresetPicker` reutiliza o modal compartilhado com apresentação específica: largura máxima de 720 px, altura máxima de 88% da janela, cabeçalho com título, orientação e X, busca com lupa, filtros **Todos**, **Meus presets** e **Padrão**, lista com rolagem própria e ação manual fixa no rodapé. A apresentação usa os tokens Warm Athletic, os ícones existentes e a mesma estrutura nos temas claro e escuro. Em telas estreitas, busca e criação ocupam linhas distintas. Os outros modais preservam sua apresentação anterior.

A busca combina fragmentos do nome ignorando caixa, acentos e espaços excedentes. Meus presets consulta somente a biblioteca da conta autenticada; Padrão utiliza `defaultPrescriptionPresets`. Todos mantém as seções separadas e prioriza a biblioteca pessoal. Seções vazias não exibem títulos soltos. Consulta, ausência de resultados, biblioteca pessoal vazia e falhas possuem estados próprios, com nova tentativa e limpeza da pesquisa quando aplicável.

Os cards começam recolhidos. A seta expande os parâmetros no próprio card por `ExerciseExpansion`, respeitando movimento reduzido. `shared/preset-summary.ts` centraliza resumo e detalhes a partir dos valores reais e do tipo de cada linha: séries, repetições, tempo, carga, inclinação, distância, velocidade, intervalo e configurações adicionais disponíveis. Zero significa **sem intervalo**; valores ausentes são omitidos. Não há campo distinto de intervalo entre exercícios no contrato atual; a interface identifica o intervalo suportado entre séries sem inventar esse parâmetro. Nomes não são corrigidos nem registros alterados pela consulta ou expansão.

O + conserva a aplicação automática já existente na inclusão de exercícios. Presets privados têm sua disponibilidade consultada novamente antes da cópia; uma trava impede aplicação simultânea e o botão mostra andamento. A validação continua em `PrescriptionForm`, separando o original do preset da prescrição daquele exercício. Aplicar um modelo não altera o preset original. **Adicionar sem preset** abre a configuração manual e não cria modelos pessoais automaticamente.

**Novo preset** reutiliza `SeriesEditor` e o endpoint de criação existente, preservando o exercício e o rascunho. Nesse fluxo, a confirmação do exercício fica oculta: salvar cadastra somente o preset e retorna à janela com a biblioteca atualizada. Cancelar a criação retorna à seleção. Na inclusão, confirmação válida volta à biblioteca de exercícios, preserva busca e rolagem e atualiza o painel Treino atual. X ou Escape não incluem exercícios; o foco retorna ao controle de inclusão da biblioteca. Não foram adicionadas dependências, migrations ou alterações no histórico dos alunos.

## Composição lateral no desktop

Na biblioteca aberta a partir de um treino, em navegadores com largura a partir de 1280 px, uma inclusão confirmada abre o painel lateral **Treino atual**. Buscar, consultar detalhes e cancelar a prescrição não incluem ocorrências nem abrem automaticamente o painel. O painel acompanha o mesmo `workout.exercises` do editor, incluindo os exercícios preexistentes, sem lista de composição paralela. A biblioteca permanece montada durante a prescrição, preservando sua busca e seus filtros.

`WorkoutBuilderLayout` organiza biblioteca e painel em colunas. A transição dura 300 ms e respeita movimento reduzido. O painel possui cabeçalho, lista com rolagem própria e ações fixas; sua altura acompanha o espaço visível no navegador. A área profissional pode usar a largura disponível durante a composição, preservando a navegação institucional. Abaixo de 1280 px e no aplicativo nativo, mantém-se o fluxo de biblioteca e prescrição sem painel lateral.

`WorkoutCompositionPanel` reutiliza `WorkoutExerciseList` em apresentação compacta, as miniaturas reais da biblioteca, os blocos de `shared/workout-groups` e os controles de ordenação existentes. Os grupos movem-se como blocos e conservam suas prescrições individuais. **Organizar exercícios** revela seleção, combinação e menus existentes. Expandir mostra parâmetros e permite abrir o mesmo `PrescriptionForm`; editar altera somente a ocorrência no treino. Excluir exige confirmação e remove a associação, preservando biblioteca e demais treinos.

O fechamento pelo X preserva o rascunho e oferece **Treino atual (n)** para reabrir. Uma nova inclusão reabre o painel. **Continuar editando** mantém a composição e foca a busca; **Ver treino** fecha a biblioteca e retorna ao editor com o rascunho. A confirmação de inclusão usa nome real, cores semânticas de sucesso e pode ser dispensada; expira após sete segundos.

**Salvar treino** chama o `SaveForm` já responsável pelo plano, programa ou modelo. Não existe gravação remota independente a cada inclusão: as associações novas continuam no rascunho e são gravadas pela operação atômica existente. A ordenação de associações previamente salvas conserva o endpoint e a revisão já usados pelo editor. A trava compartilhada bloqueia solicitações duplicadas e novas alterações durante a gravação; erros preservam a composição e aparecem junto às ações para permitir nova tentativa. Nenhuma migration ou dependência foi adicionada. Os cenários de navegador usam banco temporário e aluno fictício, sem alterar históricos reais.

## Datas do plano

Os campos Data de início e Data de término na criação e edição de planos exibem e aceitam o formato brasileiro DD/MM/AAAA, com máscara progressiva. Datas existentes em ISO são apresentadas em português; o envio à API continua em AAAA-MM-DD e o término vazio continua sem data. Datas impossíveis e término anterior ao início são rejeitados antes do salvamento.

## Cargas do aluno e intervalo

O aluno com vínculo ativo edita a carga diretamente no campo do exercício; sair do campo salva automaticamente. Não há botão ou diálogo para editar/salvar carga. As gravações são serializadas, preservam a entrada durante o envio e mostram falha sem perder o texto para nova tentativa. Há uma carga por linha de séries, inclusive em exercícios sem carga originalmente preenchida; prescrições antigas sem linhas usam uma carga geral. Aceita zero e decimais com vírgula ou ponto. Um campo vazio volta à carga prescrita. Os valores persistem no servidor em `WorkoutExercise.studentLoads`, separados de `load` e `series`, sem alterar séries, repetições ou prescrições do personal.

`PUT /me/workout-exercises/:id/loads` valida a conta vinculada, vínculo ativo, publicação, exclusão lógica e revisão do plano; aceita somente revisão e lista de cargas não negativas. A leitura descarta ajustes cuja assinatura da prescrição não corresponde mais à série/carga atualizada pelo professor. Planos arquivados ficam ocultos nas listas do aluno; o histórico concluído continua preservado. Vínculos encerrados permanecem somente para consulta de rotinas ativas publicadas. Aplicar a migração incremental `20261102_student_loads.sql` antes de atualizar os modelos e o runtime PHP; não executar o esquema completo na base existente.

Na consulta do aluno, intervalos maiores que zero são botões. Cada toque aceito registra uma série realizada e inicia uma contagem regressiva compartilhada na tela do treino, pelo prazo real do relógio, e substitui um intervalo anterior. Ao zerar, apresenta **Intervalo concluído**, tenta emitir três sinais sonoros via Web Audio e vibra em dispositivos compatíveis. Cancelar ou sair da tela do treino encerra o cronômetro. Recolher exercícios não interrompe a contagem. O som é preparado no toque para respeitar as políticas de reprodução do navegador. O APK atual usa a mesma implementação web.

O treino precisa permanecer aberto; o aplicativo não agenda alarme nativo com a tela bloqueada ou o processo suspenso. Ao retomar uma aba suspensa, o relógio recalcula o tempo pelo prazo, sem acumular atraso por ticks. Som e vibração dependem do volume, permissões e capacidades do dispositivo. O fallback React Native oferece alerta visual e vibração; o sinal sonoro está implementado na web e na WebView do APK.

A validação automatizada cobre autorização e persistência nos dois backends, preservação da prescrição, migração sobre dados sintéticos, recarga em sessão separada, contagem regressiva, solicitação do sinal sonoro e cancelamento. A audibilidade e vibração em aparelhos reais exigem conferência no dispositivo.

## Séries, check e registro ao concluir

Na visão do aluno, séries restantes e repetições aparecem separadas. O check fica no cabeçalho de cada exercício, inclusive em grupos combinados. Cada toque no intervalo desconta uma série; chegar a zero em todas as linhas marca o exercício. O check manual conclui todas as linhas ou desmarca, restaurando as séries restantes. Cancelar o cronômetro não desfaz a série já registrada.

O progresso diário persiste em WorkoutExercise.studentProgress, separado da prescrição e das cargas. PUT /me/workout-exercises/:id/progress exige vínculo ativo, plano publicado ativo, revisão do plano e versão do progresso; não aceita quantidades superiores à prescrição nem valores negativos. Alterações concorrentes retornam conflito; recarregar traz o estado salvo. A data é a de São Paulo; um novo dia inicia outra contagem. Mudança na prescrição invalida o progresso associado.

Quando todos os exercícios terminam, a tela registra a conclusão existente (idempotente por treino/dia), avisa o personal e pergunta **Deseja postar uma foto ou fazer um comentário?**. Falha ao registrar permite tentar novamente sem perder os checks. Foto/comentário é opcional e exige confirmação de envio. Desmarcar séries não apaga uma conclusão histórica já registrada.

O destino inicial é privado entre aluno e personal. O aluno pode selecionar um grupo que aceitou participar; ver [grupos](groups.md). A web/APK aceita JPEG, PNG e WebP de até 15 MB na seleção e reduz para JPEG de até 350.000 caracteres em data URL, com dimensão máxima de 1280 px. A conversão pelo canvas remove metadados do arquivo original. O servidor valida formato JPEG e dimensão, e armazena a imagem no banco privado junto ao feedback. O fallback Expo nativo aceita JPEG de até cerca de 250 KB, sem redução. Fotos não recebem URL pública.

## Salvar e liberar para o aluno

Uma rotina nova começa como rascunho, visível somente ao personal. O botão **Salvar rascunho** e a confirmação explicam que o aluno ainda não recebe esses treinos. Na lista do personal, cada rascunho oferece **Liberar para o aluno**, com confirmação antes de publicar. A ação usa a atualização existente do plano, conserva a revisão para detectar alterações concorrentes e aplica as validações de publicação: todos os treinos devem conter exercícios válidos.

No formulário, **Ativo — liberar para o aluno** muda a ação para **Salvar e liberar para o aluno**. A confirmação distingue rotina publicada, rascunho e arquivo. Os rascunhos continuam protegidos pela API; nenhuma publicação automática ocorre ao salvar.

## Upload de vídeo próprio

No cadastro e na edição de exercícios, grupo muscular é opcional. O campo ausente, vazio ou composto somente de espaços é salvo como texto vazio nas APIs Express e PHP; nome e categoria continuam obrigatórios. A validação do formulário distingue nome vazio de categoria vazia: para categoria, orienta selecionar na lista ou digitar uma categoria, preservando os demais campos preenchidos. Exercícios sem grupo permanecem na biblioteca e não exibem etiqueta vazia nem separador inicial nos detalhes. Não é necessária migração de banco.

As miniaturas de vídeos diretos, inclusive uploads já cadastrados, exibem um quadro próximo de 0,1 segundo do próprio arquivo, pausado e sem controles. Se o vídeo falhar, a biblioteca usa a imagem cadastrada ou o marcador de mídia. A capa é exibida a partir do vídeo, sem gerar ou salvar uma imagem adicional no servidor. Ao abrir o player, vídeos diretos começam sem áudio; o usuário pode ativar o som pelos controles. As miniaturas do YouTube permanecem estáticas.

No cadastro e na edição de exercícios, Vídeo do exercício permite escolher YouTube / URL ou Enviar vídeo. O arquivo selecionado é enviado ao salvar, após validar os campos do exercício; cancelar antes de salvar não envia o arquivo. O formulário mostra o nome, permite trocar/remover e informa progresso de envio na web. Uma falha preserva o formulário para nova tentativa; após upload bem-sucedido, uma falha ao salvar o cadastro reutiliza a URL já recebida na tentativa seguinte.

O envio aceita MP4 de até 25 MiB, preferencialmente H.264. Não há transcodificação: a compatibilidade do codec depende do navegador/aparelho. PUT /exercise-videos recebe o arquivo binário, exige personal autorizado e cabeçalho de escrita, limita tamanho e verifica assinatura MP4. Nomes aleatórios e permissões restritas impedem usar nomes de arquivo fornecidos pelo cliente. O limite de armazenamento é 1 GiB por personal; a versão PHP também limita tentativas de upload. Não foi contratado armazenamento externo.

Os arquivos ficam fora da pasta pública: no PHP, storage/exercise-videos dentro da pasta privada, ou mediaDirectory configurado; no Express, PERSONAL_MEDIA_DIRECTORY ou data/exercise-videos. GET/HEAD /exercise-videos/:owner/:id.mp4 exige sessão, suporta intervalos HTTP para reprodução e permite o proprietário ou aluno com o exercício/alternativa em plano publicado ativo/arquivado. Trocar a URL de um exercício não permite vincular o arquivo privado de outro personal. VideoUrl conserva o endereço autenticado, sem migração de banco.

O player HTML de arquivos usa controles próprios do navegador, sem iframe ou marca do YouTube. Links existentes continuam funcionando. Na implementação nativa, arquivos privados da mesma API são carregados com o token da sessão e apresentados como blob no WebView; esse caminho precisa de validação em binários Android/iOS. Os testes de navegador cobrem o PWA com MP4 sintético silencioso, reprodução real, recarga e permanência do YouTube. Os testes de API cobrem autorização, arquivo inválido, limites e leitura parcial.

Arquivos substituídos/removidos do cadastro são conservados para evitar exclusão involuntária; não há coleta automática de órfãos. O backup operacional deve incluir storage/exercise-videos. Pacotes de atualização não devem incluir nem substituir essa pasta. A quota inclui arquivos conservados; limpeza futura exige conferir referências e backup.

## Favoritos na biblioteca

Cada exercício tem uma estrela para marcar ou remover dos favoritos. Mostrar exercícios alterna entre Todos e Favoritos; o filtro combina com busca, grupo muscular, categoria e status. A biblioteca aberta ao montar treinos oferece as mesmas ações. A marcação só muda na tela após confirmação do servidor; falhas mostram uma mensagem e permitem tentar novamente.

A busca por nome na biblioteca e na API `GET /exercises?q=...` ignora acentos, maiúsculas/minúsculas e espaços no início/fim. Por exemplo, triceps encontra Tríceps e a busca acentuada também encontra nomes sem acento. A comparação aceita acentos Unicode compostos ou separados, sem alterar os nomes salvos ou exibidos. A consulta continua restrita ao professor autenticado e combina com os filtros existentes. A normalização é compartilhada entre a tela e o Express; o PHP usa a mesma equivalência para a acentuação portuguesa, sem exigir extensões adicionais ou migração do banco.

Exercise.favorite é um booleano persistido, inicialmente falso. Como cada exercício pertence a um personal, seus favoritos são privados. PUT /exercises/:id/favorite exige personal autorizado, propriedade do exercício e corpo com favorite booleano; repetir o mesmo valor é idempotente. GET /exercises?favorite=true retorna somente favoritos do proprietário. Editar, arquivar ou restaurar o cadastro preserva a marcação. A migração SQLite 20261101120000_exercise_favorites e a migração incremental MySQL 20261101_exercise_favorites.sql acrescentam a coluna sem recriar tabelas ou alterar prescrições.

Os testes de API cobrem isolamento, validação, persistência e edição; o cenário de navegador verifica estrela, recarga, remoção e combinação com busca em 390 px. O ensaio PHP usa tabela temporária sintética para verificar a preservação de um cadastro existente durante a migração incremental.

Na biblioteca, **Editar exercício** abre um diálogo sobre a área visível da tela, com rolagem própria. A lista mantém sua posição, busca e filtros ao salvar ou cancelar, inclusive quando aberta dentro de Treinos preparados ou da rotina de um aluno. Salvar a edição atualiza o cadastro na biblioteca; adicionar ao treino continua sendo uma ação explícita. O cadastro de um exercício novo mantém seu fluxo anterior.

Validação de 29/10/2026: dois cenários de navegador em Treinos preparados (390 e 1280 px) verificaram abertura após rolar a lista, descarte, persistência da edição, preservação da posição e da busca e ausência de inclusão automática no treino. Typecheck, build web e verificações de catálogos passaram. Os testes documentais e de extração repetiram as falhas preexistentes de links simbólicos no Windows e proveniência, descritas no [relatório de evolução](../06-operations/relatorio-evolucao-2026-10-27.md). Dispositivos nativos não foram testados.

Em Treinos preparados → Ver modelo, os exercícios começam recolhidos, com os nomes visíveis. O cabeçalho ou a seta expande cada exercício/bloco; Expandir todos e Recolher todos controlam a lista inteira. Grupos combinados preservam a expansão individual dos membros. Essa prévia usa WorkoutExerciseList em leitura, sem seleção, arraste ou ações de edição. Vídeos e prescrições são montados somente quando expandidos e desmontados ao recolher, interrompendo os players. Fechar e reabrir o modelo reinicia a visualização recolhida. A edição mantém seus rascunhos montados como antes.

## Programas como rotinas

A página Programas apresenta Rotinas de treinamento. Cada rotina mantém nome, descrição, frequência e duração e contém até 30 treinos estruturados. Ver treinos abre a rotina; Adicionar treino abre somente a sessão nova, usando WorkoutEditor com biblioteca, presets, séries e grupos existentes. Editar rotina permite alterar dados gerais, organizar sessões e incluir treinos preparados. A edição fica na página, com confirmação para descartar alterações. Remover do rascunho só é persistido ao salvar.

Program.workouts armazena as sessões em JSON, e revision controla conflitos de edição. A migration 20261027120000_program_routines acrescenta essas colunas sem remover registros, vínculos ou snapshots de avaliações. O texto anterior em sessions permanece visível. A API valida o papel profissional, a propriedade da rotina e os exercícios ativos da biblioteca do proprietário. Atualizações antigas sem workouts preservam os treinos existentes; atualizar treinos exige revisão atual. Rotinas associadas a alunos continuam protegidas contra exclusão.

Nos treinos do aluno, Usar rotina de Programas copia as sessões para um plano em rascunho. O personal ajusta objetivo, datas, status e prescrições antes de salvar/publicar. A cópia não altera a rotina original. Selecionar Programa vigente no cadastro continua mantendo o vínculo existente; essa associação, por si só, não publica nem sincroniza uma prescrição. Rotinas sem treinos ou com exercícios indisponíveis não podem ser copiadas.

## Presets e séries por tipo

Na biblioteca aberta por um treino de aluno ou treino preparado, cada card mostra Adicionar ao treino permanentemente, sem exigir expansão do exercício. O botão abre a escolha de preset. Expandir continua disponível para consultar detalhes e gerenciar o cadastro.

A janela oferece cinco modelos editáveis em Presets padrão: 1/8 mobilidade (uma série de oito, com campo de tempo), 2x15, 3/8, 3x8-12 e 3x8-60 (três séries de oito com intervalo de 60 segundos). Eles ficam disponíveis sem cadastro prévio e sem gravar registros na conta. Seus presets mantém os modelos privados criados pelo personal. A busca filtra ambas as listas; Ver preset mostra os valores antes de aplicar. Cada aplicação recebe uma cópia independente que pode ser ajustada antes de salvar.

Ao selecionar um exercício para adicionar ao treino ou modelo preparado, a janela Escolha um preset permite buscar por nome, ver os campos salvos, usar um preset, adicionar sem preset ou criar um novo. Usar preset valida a prescrição, inclui automaticamente o exercício no treino em edição e retorna à lista, sem exigir Confirmar prescrição. A aplicação usa uma cópia independente das séries e configurações e preserva a identidade do exercício e seu grupo; falhas mantêm a escolha aberta e permitem tentar novamente, sem inclusão duplicada por toques repetidos. A prescrição pode ser ajustada depois em Editar exercício. Adicionar sem preset e Criar novo preset mantêm a configuração manual com confirmação. Salvar a rotina ou o treino continua sendo uma ação separada, conforme o editor. Criar novo preset abre as linhas configuráveis com o nome e a ação Salvar preset; salvar na biblioteca não salva automaticamente a rotina. Presets antigos com configuração geral continuam sendo aceitos.

Após incluir um novo exercício, a lista de destino é a biblioteca de exercícios, tanto ao aplicar um preset quanto ao confirmar uma prescrição manual. Busca, filtros e detalhes expandidos da biblioteca são preservados, permitindo inclusões consecutivas no mesmo treino e no mesmo grupo, quando houver. Cancelar a escolha de preset também retorna à biblioteca sem incluir o exercício. Uma mensagem confirma a inclusão; Fechar biblioteca ou Voltar ao treino encerra a seleção e permite revisar/salvar o treino. Editar a prescrição de um exercício já incluído continua retornando ao treino.

As linhas exibem somente os atributos do tipo escolhido: Repetições e carga; Repetições, carga e tempo; Repetições e tempo; Tempo e inclinação; Corrida; Observações; Cadência. Adicionar série abre a seleção do tipo; Tipo permite trocar uma linha existente. Replicar séries duplica a última linha; excluir mantém pelo menos uma. Adicionar preset acrescenta linhas, até o limite de 50. Série/rep aceita 3/15 e 3/8-12; tempo e intervalo usam segundos, distância usa km e velocidade usa km/h.

Para alongamento ou mobilidade, a sugestão inicial é Repetições e tempo. A escolha pode ser alterada pelo personal. Uma prescrição com duração e sem carga também recebe essa sugestão; séries já salvas preservam seus tipos. Opções adicionais reúne observações gerais, cadência, RIR e RPE fora do formulário principal. A visualização do aluno apresenta somente as colunas de cada linha, sem edição. O vídeo permanece na área expandida. Linhas antigas sem tipo mantêm repetições/carga/intervalo e o formato persistido anterior; novos atributos usam o JSON existente, sem migration.

Ao abrir uma rotina e escolher Adicionar treino, a tela apresenta somente o novo treino: nome, subtítulo, orientações e exercícios. Salvar treino acrescenta a sessão à rotina existente e retorna aos detalhes. Cancelar exige confirmação para descartar o rascunho. Os dados gerais e os demais treinos ficam fora dessa edição; continuam disponíveis em Editar plano.

## Estado e auditoria

Prescrição integrada ao módulo Personal existente: Expo 57/React Native, Expo Router, Express, Prisma 7/SQLite e Zod. Sessões usam cookies HttpOnly na web e SecureStore no nativo. User.role diferencia personal/student; Student.personalId e Student.accountId vinculam o cadastro profissional à conta do aluno, inclusive nos convites e cadastros públicos existentes.

Program contém treinos estruturados e preserva o texto anterior de sessões e seus vínculos com avaliações. Registros de treinamento e demais abas continuam preservados. Cards, botões, campos, diálogos, tema claro/escuro, fontes e espaçamentos são reutilizados de personal/ui e constants/theme. Feed, desafios, GPS e geração automática continuam fora do escopo.

## Fluxo implementado

Personal → Alunos → perfil → Treinos → Criar treino → dados do plano → Adicionar treino → Adicionar exercício → biblioteca → cadastrar ou selecionar → configurar prescrição → Confirmar prescrição → Salvar plano.

Salvar com status ativo publica para a conta vinculada do aluno. Rascunhos permanecem privados. Datas distinguem planos atuais, futuros e encerrados; arquivamento mantém planos publicados acessíveis ao aluno. É possível ter vários planos ativos em paralelo. Um plano publicado não volta a rascunho.

Aluno → Treinos, ou perfil do acompanhamento → Treinos → selecionar sessão. Leitura inclui exercícios ordenados, orientações, imagem opcional e player de vídeo incorporado. Não existe edição de prescrição pela conta do aluno.

A biblioteca de adição e o cadastro de exercícios aparecem dentro da edição do plano, sem abrir um segundo modal. Isso evita disputa de foco entre janelas durante o preenchimento dos campos. Fechar biblioteca retorna à edição sem descartar o plano.

Na biblioteca, os exercícios começam recolhidos, mantendo nome, grupo, categoria e ações visíveis. Expandir exercício mostra instruções, imagem e vídeo; recolher desmonta o player para interromper a reprodução. Cada exercício pode ser expandido independentemente.

A biblioteca usa painel central com criação no topo, busca e filtros por grupos/categorias, opções derivadas dos exercícios cadastrados e limpeza de filtros. Cada trecho separado por espaço deve estar contido no nome do exercício, independentemente da ordem ou da distância entre os trechos: ros di encontra Rosca Direta com Halteres, Rosca Direta na polia baixa e Rosca Direta com barra; tri ma encontra Tríceps na máquina. A regra vale na tela e nas APIs Express/PHP, ignora acentos e caixa, aceita espaços repetidos e mantém os filtros existentes. Um termo ausente exclui o resultado; busca vazia mantém todos os exercícios permitidos pelos filtros. Linhas compactas mostram miniatura automática do YouTube, quadro pausado do arquivo para outros vídeos, com imagem cadastrada ou marcador de mídia como alternativa, nome e etiquetas; expandir revela os detalhes e ações. As cores seguem o tema Tá Pago.

O cadastro oferece listas de grupos musculares e categorias com opções predefinidas e valores já cadastrados, mantendo entrada livre. Os filtros da biblioteca usam as mesmas opções. A política CSP permite imagens HTTP/HTTPS para miniaturas do YouTube e imagens cadastradas; frames continuam limitados ao player permitido.

## Treinos preparados do personal

A listagem adota a composição Studio: título e ação de criação compacta, busca com ícone, seção Seus modelos com contagem dos resultados e cards com nome, subtítulo e quantidade de exercícios vindos da API. Ver modelo e Editar continuam acessíveis no card; Excluir fica no menu de ações e mantém a confirmação existente. O seletor de modelos nos planos preserva a cópia da prescrição e o bloqueio de exercícios indisponíveis. Carregamento usa skeleton estático, erro mantém nova tentativa e a busca sem resultados possui estado vazio. Os cards reorganizam ações verticalmente em telas estreitas. Não houve mudança de endpoint, banco ou regra de negócio.

A seção **Treinos preparados** (`/treinos-preparados`) permite criar, buscar, visualizar, editar e excluir modelos privados sem selecionar aluno. O editor reutiliza a biblioteca de exercícios e a prescrição (séries, repetições, carga, intervalo e orientações). É preciso confirmar a prescrição aberta e adicionar ao menos um exercício ativo antes de salvar. Cancelar pede confirmação de descarte.

No perfil do aluno → Treinos → **Usar treino preparado**, escolha um modelo para iniciar uma rotina. Também é possível usá-lo durante a edição de um plano existente. A seleção adiciona uma cópia independente, sem IDs de treino/prescrição ou feedbacks anteriores; revise nome do plano, datas e status e clique em **Salvar plano**. A rotina nova começa como rascunho e só é publicada quando salva como ativa. Alterar ou excluir o modelo não muda as cópias atribuídas; os dados descritivos do exercício continuam vindo da biblioteca compartilhada do personal.

`WorkoutTemplate` pertence ao personal e armazena nome, subtítulo, orientações, prescrições em JSON e revisão. A API `/api/workout-templates` oferece GET/POST e PUT/DELETE por ID, exige personal autenticado e verifica propriedade; a gravação valida exercícios ativos da própria biblioteca. Edição com revisão antiga retorna 409. Modelos com exercícios posteriormente arquivados aparecem indisponíveis para seleção até serem corrigidos; salvar um plano também revalida os exercícios. Nenhum modelo é exposto diretamente ao aluno.

A migration aditiva `20261023160000_workout_templates` cria somente a tabela e seu índice. Execute `npx prisma generate` e `npx prisma migrate deploy`, compile a web e reinicie a API. Não é necessário recriar alunos ou planos.

## Modelo e persistência

A migration aditiva 20261020120000_workout_prescription cria WorkoutPlan, Workout, Exercise e WorkoutExercise, com IDs cuid, timestamps, índices e foreign keys. Não altera IDs nem dados existentes. A atribuição é WorkoutPlan.studentId → Student; personal responsável é Student.personalId. Não há outro cadastro nem tabela redundante de alunos/atribuições: cada plano pertence a um vínculo existente.

Exercícios pertencem ao personal e podem ser reutilizados em várias prescrições. Arquivar o exercício impede novas inclusões, mas preserva prescrições existentes. Edições na biblioteca atualizam a descrição compartilhada; não há snapshot de cada versão da biblioteca. Sessões e prescrições removidas recebem deletedAt; listas de leitura omitem esses itens. Arquivar plano mantém seus filhos. Cascades são usados para a exclusão explícita do acompanhamento pelo titular, já existente no produto; exercícios da biblioteca não são apagados com o aluno. Foreign key Restrict impede excluir um exercício referenciado.

Salvar um plano é uma transação única. revision detecta edição desatualizada (HTTP 409). A ordem é recalculada no servidor a partir dos arrays. Duplicação cria novos IDs para sessão e prescrições. A exportação existente do acompanhamento inclui planos; para o aluno, somente publicados.

## Validação e autorização

Todas as rotas são montadas após autenticação. Operações profissionais validam papel, proprietário e vínculo não encerrado; edição também valida IDs dos filhos e propriedade dos exercícios dentro da transação. O aluno consulta somente planos publicados do próprio accountId. Após revogação, o personal perde acesso e o titular mantém histórico, conforme o contrato de acompanhamento existente.

Zod valida nomes sem espaços vazios, datas reais e coerentes, URLs http/https, limites de arrays e números não negativos. Séries, carga em kg, duração/descanso em segundos, RIR/RPE e cadência são opcionais. Repetições aceitam inteiro ou faixa como 8-12; intensidade pode ser descrita em observações. Ativação exige pelo menos uma sessão e exercício em cada sessão.

## Telas e API

- /exercicios: biblioteca privada do personal, cadastro, edição, busca, filtros por grupo/categoria e arquivamento/restauração. Todos os itens são “meus exercícios”; não existe biblioteca pública.
- /treinos: planos publicados do aluno.
- /alunos/[id] e /acompanhamento/[id]: nova aba Treinos, preservando Treinamentos para registros anteriores.
- GET/POST /api/exercises; PUT /api/exercises/:id (inclui status de arquivamento).
- GET/POST /api/students/:studentId/workout-plans.
- PUT /api/workout-plans/:id: plano, sessões e prescrições em uma transação; status permite publicar/arquivar.
- GET /api/me/workout-plans: leitura autorizada do aluno, sem endpoints de escrita.

## Operação e teste manual

Antes de iniciar a nova versão da API, execute com Node da .nvmrc:

```bash
npx prisma generate
npx prisma migrate deploy
npm run personal:build
npm run personal:start
```

1. Entre como personal e abra um aluno existente, ou cadastre um pela área atual.
2. Na aba Treinos, crie plano, adicione Treino A e cadastre manualmente um exercício na biblioteca.
3. Configure séries/repetições/carga/descanso ou somente duração; confirme a prescrição.
4. Salve como rascunho, reabra e confira persistência. Reordene/duplique sessões e exercícios.
5. Salve como ativo. Use o convite existente para conectar a conta do aluno ao mesmo cadastro.
6. Entre como aluno em outra sessão e abra Treinos; confira instruções, ordem e ausência de controles de edição.
7. Confira que outra conta de aluno não recebe o plano e outro personal não acessa o vínculo.
8. Arquive um exercício e a rotina; confira que a rotina fica oculta para o aluno e as atividades concluídas continuam no calendário.

## Testes automatizados e limites

A suíte tests/personal/workouts.test.ts cobre CRUD da biblioteca, atribuição sem duplicação, publicação, exercícios por tempo, ordem, duplicação, autorização cruzada, validações, concorrência, soft-delete, revogação e integridade após exclusão do acompanhamento. O cenário Playwright em tests/personal/browser/app.spec.ts percorre a criação mobile e leitura pela conta do aluno. Usam bancos temporários com todas as migrations, sem dados reais.

Imagem é cadastrada por URL, sem upload de mídia. Vídeos do YouTube (watch, youtu.be, Shorts, live e embed) são convertidos para o player incorporado, sem alterar o cadastro. Vídeos diretos MP4/WebM/OGV/M4V/MOV usam controles internos. Na web são usados iframe/vídeo HTML; Android/iOS usam react-native-webview 13.16.1 compatível com Expo 57. A reprodução começa por ação do usuário. Links não reconhecidos mantêm a alternativa externa. A disponibilidade e a permissão de incorporação dependem do provedor do vídeo. A CSP permite frames somente da própria aplicação e de www.youtube-nocookie.com. Testes nativos em dispositivos Android/iOS e publicação em hospedagem não fazem parte da execução local. O lint usa ESLint 9 e eslint-config-expo 57; diagnósticos herdados de migração dos hooks permanecem como avisos nos arquivos explicitados na configuração.

O player do YouTube identifica a origem web pelo parâmetro origin e conserva strict-origin-when-cross-origin. A permissão autoplay é delegada ao frame, sem iniciar reprodução automaticamente. A janela conserva somente o player e o fechamento no cabeçalho, sem os botões inferiores Recarregar vídeo, Abrir no YouTube e Fechar vídeo. Miniaturas, arquivos privados e mensagens de erro são preservados. Na WebView Expo, a navegação aceita o mesmo embed nas origens YouTube e YouTube sem cookies, inclusive mudanças de parâmetros; páginas watch, outros IDs e hosts externos continuam bloqueados dentro da WebView. Não há botão adicional de navegação externa para o YouTube. Os requisitos de identificação e a possível recusa de vídeos incorporados são documentados pelo [YouTube](https://developers.google.com/youtube/terms/required-minimum-functionality).

## Feedbacks após o treino

Cada treino possui histórico de comentários com data e hora de registro no servidor. O aluno vinculado envia em Terminei: enviar feedback; o personal proprietário consulta no botão Feedbacks. O comentário é obrigatório, com limite de 2000 caracteres. Não há avaliação automática nem contagem de execução baseada no comentário.

POST /api/me/workouts/:id/feedbacks exige aluno titular, vínculo ativo, treino não removido e rotina ativa publicada. Uma chave por tentativa evita duplicação ao reenviar após falha de rede. Rotinas arquivadas e vínculos encerrados preservam a leitura autorizada do histórico, mas não recebem novos comentários. A autorização do personal continua sendo revogada com o vínculo. A migration 20261022120000_workout_feedback cria a tabela ligada ao treino; exclusão definitiva do acompanhamento remove os registros em cascata. A exportação de planos inclui os feedbacks dos treinos presentes.

## Séries e presets no exercício expandido

Na janela do treino, o personal edita linhas com série/repetições (por exemplo, 3/15 ou 3/8-12), carga em kg e intervalo em segundos. Adicionar série cria uma linha, Replicar séries duplica a última, e excluir remove uma linha mantendo pelo menos uma. Salvar prescrição persiste as linhas usando o controle de revisão da rotina; alterações ainda não salvas não mudam a prescrição do aluno. Campos vazios de carga e intervalo permanecem não informados. Até 50 linhas são aceitas.

Salvar como preset grava as linhas na conta do personal, sem alterar o plano. Adicionar preset acrescenta as linhas escolhidas à edição atual; a lista é privada por proprietário e indisponível para alunos. O aluno consulta as linhas salvas, sem controles de edição. Prescrições antigas continuam legíveis pelos campos originais; não há conversão automática dos dados existentes. A migration 20261022130000_prescription_series adiciona series ao WorkoutExercise e a tabela PrescriptionPreset.


## Edição compacta de exercícios

O WorkoutEditor compartilhado por planos e modelos preparados apresenta handle, seleção, nome, ações e expansão individual. Os detalhes ficam montados e ocultos ao recolher, preservando os valores de séries ainda não confirmados. Expandir todos e Recolher todos alteram somente a visualização. Confirme séries e prescrições abertas antes de salvar o formulário.

Na web, @dnd-kit/core, @dnd-kit/sortable e @dnd-kit/utilities permitem arrastar somente pelo handle com mouse ou toque prolongado. Alt + seta para cima/baixo e os botões no detalhe oferecem reordenação por teclado. A versão nativa reutiliza PanResponder do React Native, com toque prolongado no handle e prévia da posição. Transições da web respeitam movimento reduzido; a versão nativa não adiciona animação. Validação em dispositivos Android/iOS físicos permanece necessária.

Ao soltar um item de uma lista já persistida e com as mesmas associações, o editor grava somente a ordem. PUT /api/workout-templates/:id/order e PUT /api/workout-plans/:id/workouts/:workoutId/order exigem revisão atual e permutação exata dos IDs. O backend valida proprietário e vínculo ativo, atualiza a revisão e grava em transação. Falhas restauram a ordem visual anterior e preservam o formulário. Listas novas, ou com associações adicionadas/removidas ainda não salvas, persistem junto com o formulário e informam esse estado ao personal. Modelos não alteram cópias já prescritas.

O menu de ações fecha por Escape, clique fora ou botão Fechar. Trocar exercício abre a biblioteca e exige confirmação; mantém a prescrição para revisão profissional. Adicionar preset aplica a configuração salva; Salvar como preset guarda séries, campos originais e observações na biblioteca privada de presets existente. Presets antigos de séries continuam compatíveis. O backend reutiliza um preset idêntico com o mesmo nome, configuração e séries. A exclusão requer confirmação e remove somente a associação quando o formulário é salvo.

Adicionar exercício alternativo vincula uma entrada ativa da mesma biblioteca ao principal, sem criar outra posição no treino. O aluno consulta a alternativa na prescrição expandida. A migration 20261023180000_workout_editor adiciona uma relação opcional em WorkoutExercise, configuration opcional em PrescriptionPreset e IDs estáveis às entradas JSON dos modelos existentes. Não remove registros nem altera suas prescrições.


## Seleção, combinação e ações em lote

No editor, abrir um grupo combinado apresenta seus membros e os resumos reais de cada prescrição. Cada membro possui expansão independente para editar séries e comentários. Expandir todos abre também as prescrições. O campo multilinha Comentários da prescrição edita as observações individuais (`notes`, até 10000 caracteres), usando Field e os tokens do tema. Salvar treino grava os comentários; recolher e reabrir preserva o rascunho. A regressão de navegador em `tests/personal/browser/app.spec.ts` cobre os dois temas, larguras móvel e desktop e persistência independente dos comentários.

## Métodos de treinamento e editor compacto

O editor compartilhado entre modelos e planos individuais permite configurar bi-set, tri-set e circuito pela seleção de exercícios existentes ou por Criar combinação → biblioteca. Drop-set é uma configuração própria de um exercício individual, acessível pelo menu. Os cards preservam seleção, estado parcial, alças de reordenação, ações individuais, presets, alternativas e comentários. Os metadados gerais ficam recolhidos na edição existente; criação e clonagem abrem esses campos. Visualizar treino apresenta uma prévia de leitura das alterações locais confirmadas.

`combination` contém método, nome, quantidade de séries, intervalo interno e descanso após a série combinada. A mesma configuração é associada aos membros contíguos do grupo; os validadores exigem igualdade entre essas cópias e entre a quantidade total de séries dos membros. Os intervalos do grupo prevalecem na execução. Valores individuais anteriores são preservados para desfazer a combinação, mas não são apresentados como intervalos ativos do método. Grupos existentes sem `combination` também executam os membros em sequência, sem intervalo interno: o descanso de cada rodada vem da linha correspondente do último exercício. Nenhuma classificação de método ou alteração de prescrição é gravada automaticamente.

Na execução do aluno, groupCompletionMode determina se o grupo é marcado individualmente ou em conjunto. No modo individual, cada participante tem seu marcador, sem contador coletivo clicável. No modo conjunto do treino principal sem intervalo interno, um toque registra os participantes da rodada, com um único descanso ao final. Um comando confirmado avança na ordem prescrita; intervalo zero libera diretamente o próximo participante. O nome do grupo sem nome configurado usa os nomes dos exercícios separados por ` + `.

Bi-set exige dois membros e intervalo interno zero; tri-set exige três e intervalo interno zero; circuito exige pelo menos três e aceita intervalo interno configurável. Alterar o método ou a quantidade de membros pode bloquear o salvamento até a revisão. Sincronizar séries exige confirmação, mantém todas as linhas e redistribui suas quantidades; não é permitido eliminar linhas silenciosamente. Retirar um membro pelo configurador o devolve à lista como exercício independente.

`dropSet.stages` armazena de duas a dez etapas, cada uma com repetições, carga e redução percentual opcional. Cada etapa reduz a carga anterior; quando informado, o percentual deve corresponder à redução. Não pode coexistir com grupo combinado. As etapas são registradas sucessivamente na sessão existente, por `dropStage`; a contagem de séries só avança após a última etapa. O snapshot da prescrição conserva as etapas; o histórico de cargas existente continua organizado por série e não é apresentado como medição independente de cada etapa.

`methodExecution` determina o membro liberado e seu intervalo a partir dos contadores confirmados da sessão. O servidor valida a sequência antes de aceitar um comando. O último exercício de cada série inicia o descanso do grupo; a última série não cria descanso adicional automático. Intervalos zero confirmam a etapa/série sem criar cronômetro. Pausa, retomada, cancelamento, desfazer, recuperação e alarmes continuam usando a infraestrutura de sessão existente. A camada PHP aplica as regras equivalentes em `TrainingMethods` e `TrainingSessions`.

No bi-set antigo sem configuração explícita de método, o descanso das linhas individuais e o campo de descanso entre exercícios não criam duas contagens: o primeiro membro recebe intervalo zero e o último usa o descanso da linha correspondente. O teste de regressão cobre três séries com 60 s nas linhas e 90 s no campo entre exercícios. Os testes de navegador aguardam o término automático, sem Pular, tanto em grupos antigos quanto tipados: um único finish confirma cada rodada com intervalo, e a última rodada encerra diretamente.

Presets em membros combinados exigem confirmação da adaptação: substituição das linhas, conservação de repetições/cargas e sincronização das quantidades com o grupo. Aplicação em lote também exige confirmação. O preset global permanece intacto. Linhas em quantidade superior às séries do grupo bloqueiam a adaptação. Falhas de persistência mantêm erros visíveis; confirmações de rascunho distinguem alterações locais de gravação real.

Os dados novos usam colunas JSON anuláveis em `WorkoutExercise.combination`, `WorkoutExercise.dropSet` e `User.editorPreferences`. Os modelos continuam armazenados no JSON existente. Antes de publicar o novo aplicativo em uma instalação existente, aplicar a migração SQLite `20261207200000_training_methods` ou a migração MySQL `20261207_training_methods.sql`, conforme o backend utilizado, com backup e o procedimento operacional habitual. Não executar ambas no mesmo banco. Nenhuma migração foi aplicada em produção nesta tarefa.

Preferências autenticadas em `/editor-preferences` persistem por conta e entre dispositivos: dicas automáticas, resumos adicionais, sugestões e notificações de sucesso. Dicas começam desabilitadas e podem ser abertas manualmente. As dicas usam painel lateral recolhível no desktop; regras usam popover ancorado e, no mobile, folha inferior com fechamento por botão, retorno, fundo e gesto na alça. Fechar essas informações não modifica a prescrição. Dados essenciais e erros bloqueantes não podem ser ocultados. Mensagens de sucesso do editor são temporárias e não deslocam a lista.

Os cards internos se distribuem em duas colunas no desktop e até três em telas maiores para tri-sets; larguras menores usam disposição vertical. A reordenação adapta sua estratégia à grade e preserva mouse, toque e alternativa de teclado. Miniaturas e controles substituem os players automáticos nos detalhes compactos; o vídeo monta somente sob demanda e desmonta ao fechar. Temas e contrastes usam os tokens existentes. As capturas sintéticas são geradas em `data/training-methods`; elas não contêm dados reais de alunos.

WorkoutExerciseList é a lista compartilhada pela janela principal do treino e pelo WorkoutEditor dos formulários de plano/modelo. Cada exercício ou bloco tem checkbox real na web, seleção acessível no nativo e handle de arraste. A barra de seleção permite selecionar todos, limpar seleção, combinar, separar e excluir os marcados. A exclusão exige confirmação e afeta somente as associações do treino; não remove exercícios da biblioteca.

Combinar preserva IDs e todas as prescrições individuais. Os selecionados são reunidos na posição do primeiro marcado, mantendo a ordem relativa dos selecionados e dos demais exercícios. Um bloco combinado mostra os nomes no mesmo cabeçalho e se move inteiro. Ao expandir, cada exercício mantém suas séries, cargas, descansos, observações e alternativas. Separar desfaz somente o agrupamento. Remover um membro de um par dissolve o bloco que ficaria unitário. O aluno vê os blocos e as prescrições, sem controles de seleção ou edição.

Na janela principal, reordenação, combinação, separação e exclusão salvam imediatamente pelos endpoints existentes, com atualização otimista, bloqueio durante a gravação e restauração em erro. Os formulários completos preservam o salvamento explícito do plano/modelo; se houver grupos ainda não salvos, a ordem também aguarda esse salvamento. Prescrições de séries ainda não confirmadas bloqueiam operações que desmontariam os campos. A seleção e a expansão usam identidades estáveis.

O arraste web usa prévia flutuante fora do recorte do modal, movimento vertical e reorganização dos demais blocos. Mouse, toque prolongado, Alt + setas e botões acessíveis são suportados. Animações respeitam movimento reduzido. A identidade visual existente é preservada.

A migration 20261024120000_workout_groups adiciona groupId opcional em WorkoutExercise; modelos preparados armazenam o mesmo campo no JSON existente. Grupos precisam ser contíguos e conter pelo menos dois itens. Os schemas e os endpoints de ordem rejeitam fragmentação. Agrupamento e exclusão em lote reutilizam as transações e autorizações dos planos/modelos, mantendo a independência entre alunos e cópias.


## Gestão dos membros combinados

Ao selecionar uma ocorrência, a barra normal é substituída por Combinar e Excluir, com quantidade, limpeza de seleção e separação quando aplicável. A barra não repete atalhos de Bi-set, Tri-set ou Circuito; a escolha do método permanece no configurador da combinação. A seleção usa IDs das ocorrências; duas prescrições do mesmo exercício continuam independentes. O checkbox do grupo permite selecionar ou desmarcar todos os membros.

Dentro do grupo expandido, cada membro possui checkbox, handle, detalhes e menu próprios. É possível reordenar internamente, retirar um membro preservando sua prescrição, mover uma ocorrência existente para o grupo ou adicionar outra pela biblioteca e pelo formulário de prescrição existentes. Separar todos mantém os exercícios e a ordem; grupos unitários são dissolvidos. Duplicar cria outra ocorrência com cópia independente das séries. Editar usa PrescriptionForm.

No aluno, a escolha explícita de marcação individual mostra um controle por exercício mesmo com a combinação recolhida. O cabeçalho desse grupo não apresenta contador conjunto clicável. Ao expandir, o carrossel mantém o controle individual do exercício visível. A marcação conjunta continua exclusiva dos grupos configurados para isso; cada clique individual registra somente o participante correspondente, respeitando a sequência e os descansos prescritos.

A leitura do modo considera todos os integrantes: qualquer escolha explícita individual veta a marcação conjunta, inclusive se o primeiro membro de dados antigos estiver divergente ou sem modo. A ordem dos integrantes não pode sobrepor essa escolha. O resumo da execução também não renderiza contador agregado para marcação individual. As validações de gravação continuam exigindo o mesmo modo em todos os membros; não há alteração automática de registros antigos. Os testes de quatro exercícios verificam ausência de botão coletivo, cabeçalho sem efeito no progresso e registro de somente um participante por clique, com recarga nos dois temas.

O editor organiza a ficha em Preparação, Aquecimento e Treino principal, nessa ordem, com títulos e divisórias distintos. Cada cartão editável, individual ou combinado, oferece Etapa com o destino atual e acesso direto a Mover para etapa. A seleção múltipla e os menus conservam a mesma ação. Mover uma combinação preserva seus membros e prescrições; mover um exercício independente não cria grupo. A interface confirma o destino, bloqueia a repetição durante o salvamento e mantém o seletor aberto com o erro caso a gravação falhe. O aluno também vê os títulos de Preparação e Aquecimento dentro do bloco inicial, antes do treino principal. A alteração reutiliza o campo stage; não cria sessão de execução nem exige migração.

Na janela Ver exercícios, essas operações persistem no plano existente com revisão, autorização e rollback em erro. Adicionar pela biblioteca reaproveita PlanForm com o grupo de destino e exige Salvar plano. Não há nova página ou biblioteca paralela. O servidor pode identificar a release pelo header X-TaPago-Release e envia o HTML sem cache para evitar uma shell antiga.


## Fluxo de treinos em telas

WorkoutScreen organiza as etapas com título e retorno, sem Modal ou backdrop. O Personal navega do perfil à página de treinos, à rotina e ao treino. As etapas do formulário de plano, biblioteca, prescrição, presets e destino de grupo ocupam o conteúdo da página. Durante a biblioteca/prescrição, a lista e os demais campos do plano ficam ocultos e montados para preservar o rascunho; as ações gerais de salvar reaparecem ao confirmar ou cancelar a etapa. As confirmações destrutivas e os menus rápidos de ações permanecem sobreposições pontuais. A nova rota está no grupo protegido de Personal; a autorização dos dados continua nos endpoints existentes.

## Conclus?o di?ria e aviso ao personal

O aluno vinculado pode marcar Concluir treino de hoje em um treino de plano ativo e publicado. WorkoutCompletion guarda uma conclus?o por treino e dia no fuso America/Sao_Paulo, com chave ?nica e v?nculo em cascata ao treino. Repetir a requisi??o devolve o mesmo registro; o controle fica marcado ap?s recarregar. N?o permite registrar por outro aluno, por personal ou em plano sem acesso. O servidor determina a data, sem aceitar data arbitr?ria do cliente.

Ap?s confirmar a transa??o, a conclus?o aparece na central de novidades do personal e pode gerar Web Push gen?rico. O feedback continua separado e tamb?m gera novidade ao ser criado. A API de planos inclui as 30 conclus?es mais recentes por treino. As migra??es SQLite e MySQL adicionam somente a tabela e seus ?ndices; o ensaio PHP preserva os treinos existentes antes de verificar a conclus?o e a repeti??o no mesmo dia.

## Modelos vazios e catálogo de exercícios

Treinos preparados podem ser criados e editados sem exercícios, para preenchimento posterior. O nome continua obrigatório; a ativação de planos para alunos mantém a exigência de treinos com exercícios.

A biblioteca disponibiliza automaticamente 240 exercícios ao consultar a lista, com 20 exercícios em cada um dos 12 grupos musculares, sem botão de importação. O preenchimento grava somente na biblioteca do professor autenticado, é transacional e preserva exercícios existentes com o mesmo nome, inclusive arquivados. Consultas posteriores não duplicam o catálogo. O endpoint anterior de importação permanece compatível. O campo Equipamento foi retirado do formulário de criação e edição; o dado continua preservado nos registros existentes e no catálogo.

A prévia local usa banco e conta de demonstração separados da produção. Ela não sincroniza automaticamente os exercícios privados cadastrados no site.

Filtros ativos da biblioteca aparecem como etiquetas com nome e ícone de remoção: grupo muscular, categoria, busca, favoritos e arquivados. Remover uma etiqueta limpa somente aquele filtro, preservando os demais. Limpar filtros continua disponível para restaurar toda a listagem padrão.

## Catálogo, pastas e presets

A seção profissional foi renomeada para Catálogo de treinos, preservando a URL `/treinos-preparados` para compatibilidade. O menu de três pontos oferece Clonar (abre uma cópia para edição, salva como novo modelo), Duplicar (cria imediatamente uma cópia na mesma pasta), Mover para pasta e Excluir com confirmação. A cópia recebe nova identidade de modelo e de itens; não altera prescrições já copiadas para alunos.

Pastas de um nível pertencem ao professor. A raiz apresenta cards verticais com nome, contagem real de modelos e menu independente, seguidos de Treinos sem pasta. Modelos organizados aparecem somente dentro da respectiva pasta ou nos resultados da busca global, que informa a pasta de origem. A URL `/treinos-preparados?folder=<id>` permite acesso direto, recarga e histórico do navegador; o retorno explícito leva à raiz. Na seleção de modelo para prescrever, o mesmo componente usa navegação local dentro do diálogo, preservando a rota do aluno.

Dentro da pasta há caminho de navegação, nome, contagem, busca restrita e criação que associa automaticamente o novo modelo à pasta atual. A busca ignora acentos e maiúsculas; limpar restaura a hierarquia. Renomear e excluir reutilizam as APIs existentes; excluir exige confirmação e mantém os modelos em Treinos sem pasta pela chave estrangeira. Mover para pasta apresenta o destino atual, permite selecionar uma pasta ou Sem pasta e exige confirmação, validando proprietário e revisão no servidor. Nenhuma migração ou tabela adicional é necessária. A reorganização não modifica os planos dos alunos.

Carregamento, falha com nova tentativa, pasta ausente, pasta vazia, catálogo sem pastas, ausência de modelos avulsos e busca sem resultados têm estados próprios. Mensagens de sucesso desaparecem após quatro segundos. A suíte `workout-folders.spec.ts` cobre navegação, histórico, recarga, busca, criação, movimentação, renomeação, exclusão e recuperação de erro, com capturas da raiz e do interior nos temas claro/escuro em 390 e 1280 px. Os testes de API verificam isolamento e preservação das prescrições durante a reorganização.

Validação de 07/12/2026: 13 testes de API e seis cenários de navegador aprovados após ajustes e reexecução, incluindo cópia de modelo de uma pasta para o plano do aluno sem alterar o original. Typechecks do aplicativo/servidor, lint dos componentes alterados, build web e exportação Android/iOS passaram. O lint global mantém oito erros e 14 avisos em outros arquivos; os testes documentais tiveram 31/33 aprovações e os de extração 17/20, com falhas anteriores de links simbólicos no Windows e proveniência. Validação documental e consistência dos manifestos passaram. As capturas sintéticas ficam em `data/workout-folders`; não houve teste em aparelho físico nem implantação pública nesta tarefa.

A rota profissional `/presets` aparece na barra lateral e permite buscar, criar, editar e excluir presets privados. Os presets padrão são exibidos para personalização de uma cópia. O editor reutiliza SeriesEditor, preservando as configurações adicionais já salvas; editar ou excluir um preset não modifica prescrições existentes. As APIs de pastas, cópias e presets exigem conta profissional e restringem o acesso ao proprietário.

Seus presets aparecem acima dos presets padrão, tanto na biblioteca quanto no seletor usado para aplicar um preset ao treino. A busca mantém essa prioridade entre as seções.

O formulário de prescrição segue o visual Studio: cabeçalho com ícone e orientação, cartão com nome e categoria/grupo muscular reais, campos maiores, ações auxiliares com ícones e confirmação principal separada por divisória. Opções adicionais e Cancelar dividem a linha em telas largas e se reorganizam no celular. A mudança vale para adicionar e editar exercícios de alunos e modelos preparados; os tipos de série, presets, validações e gravação continuam no editor existente. A exclusão de linha aparece quando há mais de uma série, preservando a exigência mínima de uma linha.

Na página profissional de treinos do aluno, Todas as rotinas aparece junto de Perfil do aluno e Treinos quando uma rotina está selecionada. A ação remove a seleção da rotina e do treino na URL.

## Séries e descanso no cartão recolhido

Ao combinar exercícios selecionados, a configuração groupCompletionMode continua preservada nos editores e modelos existentes. A execução do aluno passa a exigir confirmações individuais conforme a refatoração de 2026-12-08: o contador do cabeçalho é um resumo, sem envio em lote.

groupCompletionMode é opcional e nullable, com valores individual/together, repetidos de forma consistente nos membros. Os intervalos e a marcação são configurações distintas; marcação conjunta exige intervalo interno zero. Na ausência de escolha explícita, grupos existentes mantêm o comportamento anterior. Modelos, cópias e aplicações em planos preservam a opção. Separar um grupo limpa essa configuração; adicionar um membro herda a opção do grupo. Sessões em andamento conservam a prescrição congelada, e uma nova execução usa a configuração salva. As migrações SQLite 20261208050000_group_completion_mode e MySQL 20261208_group_completion_mode.sql acrescentam apenas uma coluna nullable, sem reescrever prescrições ou conclusões existentes.

Ao finalizar um exercício na visão do aluno, o intervalo da última linha prescrita também é usado antes da primeira série do próximo exercício pendente. O exercício concluído mantém check e destaque; a contagem aparece no próximo cartão e bloqueia novos registros até terminar, inclusive após recarga. Intervalo zero ou ausente libera imediatamente; a conclusão do treino inteiro não acrescenta descanso. A correção da última série cancela seu intervalo.

O comando de expandir/recolher usa o ícone ChevronDown do Lucide em uma superfície arredondada discreta, com rotação conforme o estado, destaque do tema ao abrir e contraste branco em exercícios concluídos. A área de toque mantém 44 px e os rótulos acessíveis de expandir/recolher.

Na leitura profissional de um treino, cada exercício mostra o total de séries prescritas e botões com os intervalos de descanso, mesmo recolhido. Ao iniciar um intervalo, a contagem regressiva e a barra de tempo aparecem no próprio cartão; expandir ou recolher mantém o cronômetro. Em combinados, o resumo identifica cada exercício e seus intervalos individuais. Séries com intervalos distintos oferecem cada duração prescrita, sem escolher um valor global.

O cronômetro profissional pode ser cancelado e recupera o prazo após recarga na mesma conta, treino, exercício e prescrição, durante o mesmo dia. Seu armazenamento é separado da execução do aluno e não registra séries, conclusões ou feedbacks em nome dele. Na visão do aluno, o contador de séries restantes e o descanso automático continuam visíveis no cartão recolhido.

## Arraste e organização em lote do catálogo

O catálogo usa cards compactos com checkbox, alça independente, identificação da divisão, contagem, pasta e ações anteriores. A seleção tem preenchimento e contorno dos tokens existentes. A raiz mantém as pastas em lista vertical. A ordenação Manual permite reordenar; Nome (A–Z) e busca mantêm a movimentação para pastas, mas desativam a reordenação para evitar gravar uma ordem filtrada ou alfabética.

Na web e no contêiner Capacitor, `CatalogDrag` reutiliza dnd-kit, já instalado para exercícios. Mouse exige deslocamento de 8 px; toque na alça exige 200 ms, com tolerância de 6 px. Checkbox, ações e menu não ativam sensores. A prévia mostra até três nomes e o total; o destino recebe contorno tracejado, superfície de destaque e mensagem com a quantidade, sem mudar suas dimensões. A linha de inserção indica antes/depois. Arrastar uma alça selecionada move o conjunto na ordem atual; uma alça fora da seleção move apenas seu modelo. Escape cancela; Alt e setas para cima/baixo na alça reordenam pelo teclado; Enter abre a movimentação por pasta. A rolagem automática usa o mecanismo padrão da biblioteca. A preferência por movimento reduzido desliga a animação de soltura e as transições dos controles.

Dentro da pasta, destinos para as outras pastas e Sem pasta aparecem durante o arraste. A alternativa Mover para pasta funciona com um modelo ou seleção múltipla, possui confirmação, cancelamento e busca de destino quando há mais de oito pastas. Selecionar todos e Limpar seleção atuam na listagem atual; mudar busca, pasta ou ordenação limpa a seleção. Excluir selecionados exige confirmação e usa uma transação única, preservando os planos dos alunos. O fallback React Native oferece organização pela alça, modal de movimentação e botões de subir/descer, sem sensores web. Não há implementação de arraste entre pastas no renderizador React Native puro.

`PUT /workout-templates/organize` recebe `action` (move, reorder ou delete), `folderId` e `items` com IDs e revisões. Express/SQLite e PHP/MySQL validam propriedade, destino, duplicatas e revisões antes de escrever. Reordenar exige a relação completa dos modelos da pasta; requisições limitam-se a 2.000 itens. O PHP bloqueia os modelos do proprietário durante a transação. Reordenar e mover incrementam revisões e alteram somente pasta/posição, sem modificar exercícios, séries ou presets. A movimentação e reordenação usam atualização otimista, com restauração e recarga após falha; operações concorrentes na mesma interface têm trava contra repetição. Contagens usam a mesma lista otimista dos cards. O sucesso é temporário. Desfazer não foi acrescentado: uma reversão posterior deve respeitar revisões e alterações concorrentes.

A coluna aditiva `WorkoutTemplate.position` recebe zero nos registros existentes. Os empates usam data de criação decrescente e ID; a primeira reordenação grava índices contínuos. Nenhuma tabela ou relacionamento de pasta adicional foi criado. SQLite aplica `20261207180000_catalog_order` pelo Prisma. MySQL requer aplicar uma única vez `backend-php/migrations/20261207_catalog_order.sql`, com backup e conferência prévia da coluna, antes de publicar o novo runtime. **Não executar schema.sql em banco existente.** O ensaio `catalog-order-migration.php` verifica que a adição da coluna preserva modelos e prescrições. A rotina `npm run php:catalog-test` usa exclusivamente um banco novo com prefixo reservado para testes.

Validação manual: em Catálogo de treinos, selecione dois modelos e arraste uma de suas alças para uma pasta; confira o total, abra a pasta e recarregue. Arraste entre modelos em Manual e recarregue para conferir a ordem. Inicie outro arraste e pressione Escape. No celular, selecione os modelos, abra Mover para pasta, escolha Sem pasta e confirme. Confira Ver modelo, Editar e menus; repita nos temas claro e escuro. Antes de publicar em produção, aplicar a migração aditiva e conferir o pacote PHP. Esta implementação não instala um novo APK.

Validação em 07/12/2026: 14 testes de modelos no Express, 32 verificações HTTP do catálogo PHP/MySQL e o ensaio da migração passaram. Nove cenários Playwright passaram juntos, incluindo mouse, toque em largura de celular, atalhos de teclado, múltiplos itens, ordenação alfabética, exclusão confirmada, Escape, falha simulada com reversão, persistência e regressões de edição/cópia nos dois temas. As capturas sintéticas ficam em `data/catalog-drag`. Typechecks do aplicativo/servidor, lint dos componentes alterados, sintaxe PHP, build web e exportação Android/iOS passaram. A migração SQLite local teve backup e preservou as contagens de modelos, planos e exercícios.

Limitações de validação: o lint global mantém oito erros e 14 avisos em outros arquivos; docs:test aprovou 31/33 e code:test 17/20, repetindo falhas de symlink/proveniência no Windows. A suíte PHP geral parou no teste legado de execução, que esperava 400 e recebeu 409, antes dos testes de catálogo; a suíte dedicada cobre o novo endpoint. Não houve execução física em Android/iOS, nova instalação de APK ou publicação em produção nesta tarefa. Os atalhos de teclado usam o mesmo padrão Alt+setas dos exercícios; a movimentação por pasta permanece disponível pelo modal sem depender de arraste.


## Execução horizontal compacta do aluno

Os grupos tipados e os grupos de mobilidade/alongamento sem método usam ExerciseCombinationCarousel com painéis persistentes, prévia lateral, encaixe e altura medida pelo conteúdo visível. Não há setas, pontos ou texto de posição abaixo dos cards. O primeiro card mostra parte do seguinte à direita; o último mostra o anterior à esquerda; os intermediários mostram ambos. Gradientes SVG de 22 dp usam o fundo do tema e iluminação suave de brand, somente nas direções em que há conteúdo fora da janela, sem interceptar interação. Exercícios individuais usam as mesmas métricas, sem carrossel ou decoração lateral. Campos aplicáveis de séries, repetições/tempo e carga ficam em colunas responsivas. O informe de carga aparece em ajuda contextual ancorada, fechada por navegação, Escape, blur ou toque externo. O vídeo usa o visualizador existente.

Uma mão com seta curva orienta o gesto sobre a lateral do carrossel por aproximadamente 2,4 segundos, sem reservar espaço e sem repetição contínua. Um deslize horizontal válido interrompe a dica e salva sua compreensão por conta nos mesmos adaptadores da preferência de tema: localStorage na web/PWA, Preferences no Capacitor e SecureStore no Expo nativo. Sem armazenamento, mantém a compreensão em memória. A dica não é reoferecida ao reabrir combinações na mesma sessão; após aprendizado persistido, não reaparece na recarga. Movimento reduzido dispensa a animação e mantém os indicadores estáticos. Preparação e aquecimento usam o mesmo componente, com a superfície do contêiner como fundo do gradiente.

Toque, trackpad e arraste horizontal com mouse preservam rolagem vertical. Campos e controles interativos não iniciam o arraste. Setas do teclado, Home e End navegam dentro dos limites; os botões anterior/próximo continuam disponíveis para leitores de tela e aparecem sobre a lateral apenas ao receber foco de teclado, sem barra permanente. A navegação manual nunca conclui séries. O foco por avanço automático permanece integrado à execução existente.

Carga digitada, repetições e progresso são associados ao ID da prescrição; navegar não conclui séries nem reinicia o descanso. O cronômetro auxiliar de execução usa o tempo prescrito, guarda deadline ou tempo pausado e avisa ao terminar, sem registrar conclusão. Cronômetros de descanso e alarmes continuam no fluxo existente. Não há alteração de banco de dados.

No desktop, apenas a rota de execução permite a largura Focus.executionWidth (1240 dp); cabeçalho e navegação mantêm Focus.width (480 dp). O viewport horizontal não encolhe na expansão e sua altura acompanha os painéis medidos, sem rolagem vertical interna.

## Dashboard profissional e importação de treinos

O layout aninhado de `/alunos/[id]` mantém uma identificação e as abas do aluno nas rotas de perfil, rotina e treino. A seção usa parâmetros de URL para rotina e treino; o editor solicita confirmação antes de descartar alterações. O início da preparação do aluno fica antes da lista de exercícios, no mesmo painel de preparação.

A listagem profissional apresenta painel único, abas de rotinas/arquivadas, ações de criar, usar treino e usar programa, filtros por situação e linhas horizontais com período, objetivo, nível e quantidade real de treinos. A rotina permite reordenar com arraste ou teclado, confirmando ou cancelando antes de persistir.

O seletor existente do catálogo permite múltipla seleção entre pastas, busca e prévia somente de leitura. A confirmação envia uma única operação para `POST /workout-plans/:id/import`, incluindo revisão da rotina e dos modelos. Node e PHP verificam propriedade, vínculo com aluno, revisões e exercícios antes de gravar todas as cópias. Erros não geram importação parcial; uma repetição com revisão antiga recebe conflito. O limite é de 30 treinos por rotina.

A cópia usa o contrato de prescrição, gera novos IDs e mantém etapas, séries, tempos, cargas prescritas, métodos, combinações e alternativas. Progresso, cargas realizadas, sessões e feedbacks não entram na cópia. Nomes iguais permanecem em treinos distintos. O estado de publicação da rotina é preservado; não há nova migração de banco.

A revisão detalhada e as limitações estão em [Revisão do dashboard de treinos](../04-development/student-training-dashboard-review.md).

## Interação dos cards e ordenação consistente

Os cards de rotina abrem a página da rotina com os treinos listados ao clicar em toda a superfície, inclusive margens e espaços vazios. O mesmo vale para abrir a prescrição nos cards de treino; no formulário de edição, o clique abre o editor. A área de abertura é um controle próprio que cobre o card, enquanto editar, opções, publicação, feedback e arraste ficam acima dela e permanecem independentes. A navegação não altera dados da rotina ou do treino.

A ordenação dos treinos usa o mesmo SortableExercises dos exercícios, com alça de arraste, mouse/toque e Alt + setas na web, sem botões de subir/descer. No formulário, chaves locais estáveis mantêm a identidade dos treinos novos durante o arraste; a ordem só é persistida ao salvar. Na página da rotina, a reordenação continua exigindo confirmação e pode ser cancelada.

## Preparação concluída e escolha de execução

Ao confirmar todos os exercícios de preparação/aquecimento, o painel se recolhe automaticamente e mantém o título Preparação concluída. O aluno pode expandir para consultar ou desfazer. A marcação de cada exercício funciona como checkbox: outro clique no check de concluído desfaz a última série daquele exercício, no mesmo local, sem abrir os detalhes. A alteração é persistida, respeita os bloqueios da sessão e mantém os demais exercícios. Desfazer reabre o painel e a conclusão posterior volta a recolhê-lo.

Iniciar treino apresenta a escolha entre Usar cronômetro e Marcar séries sem cronômetro, antes de iniciar a sessão. A escolha é preservada no cache do treino durante a retomada. O modo manual oculta o cronômetro de execução e envia skipRest no comando de registro. A transição confirma uma única série sem abrir descanso; versões, idempotência, sequência das combinações, etapas de drop-set, cargas e repetições continuam validadas. A prescrição do professor permanece intacta. O modo com cronômetro mantém o comportamento anterior.

A visualização mantém estável a lista de exercícios entre atualizações da tela, evitando consultas repetidas que sobrescrevam a sessão ou os registros. Os testes de navegador verificam início, marcação, pausa, retomada e encerramento nos dois modos.

Após o encerramento antecipado, iniciar novamente na mesma página cria uma nova sessão com progresso zerado. O identificador de início é renovado quando a sessão anterior deixa de estar ativa e é mantido nas tentativas de uma mesma solicitação, para evitar duplicação em caso de falha de comunicação.

Os cards expandidos exibem o vídeo em largura completa, com altura mínima de 200 px, diretamente na ficha. Frases padronizadas como Carga por halter e Carga total adicionada, sem contar o equipamento são omitidas da apresentação, mantendo outras orientações. O conteúdo cadastrado não é apagado.

Vídeos dos exercícios recolhidos e dos painéis não selecionados de uma combinação não são carregados ou reproduzidos em segundo plano. Ao expandir o cartão ou selecionar o exercício, somente o vídeo visível é montado; recolher ou trocar de painel o encerra. Campos e controles da prescrição permanecem montados para preservar os dados durante a navegação.

Vídeos locais utilizam reprodução silenciosa com controles próprios de play/pause e sem controles nativos de áudio. O YouTube é incorporado pela IFrame API com controles próprios, mute/volume zero, iframe sem interação de mouse/toque/teclado e sem opção de abrir o vídeo externamente pelo aplicativo. A política de conteúdo permite apenas o domínio oficial necessário ao script da API. Miniaturas recolhidas continuam leves; os vídeos entram na área expandida. O player privado Android existente permanece silencioso.

A biblioteca de exercícios também solicita autoplay ao expandir os detalhes. O player YouTube recebe autoplay e mute na inicialização e exibe o iframe somente durante a reprodução. Carregamento, pausa e término usam a miniatura do exercício sob os controles próprios, evitando sobrepor o botão do aplicativo à tela parada do YouTube. Os testes automatizados usam a API YouTube simulada e MP4 sintético; a reprodução do serviço externo exige verificação adicional com vídeo real.

Ao clicar em reproduzir, o controle central se oculta antes de aguardar o início efetivo do vídeo, tanto no YouTube quanto nos arquivos locais. O carregamento intermediário do YouTube não torna o botão visível novamente; pausa e término continuam exibindo o controle. O teste de carregamento demorado cobre esse intervalo separadamente da confirmação de reprodução.

Links com caminho `/shorts/` preservam a identificação de formato vertical. A janela usa proporção 9:16 e limita sua largura à altura disponível. O player mantém o conteúdo central vertical e deixa as faixas laterais fora da área visível, ampliando o movimento. Links de outros formatos mantêm o enquadramento horizontal; não se presume orientação de URLs que não a informam.

Os controles de reprodução ficam sobre a imagem: play e pause no centro, na mesma posição, sem faixa adicional abaixo do vídeo. Ao abrir, a reprodução começa automaticamente e o controle central fica oculto. Toque na área do vídeo revela o controle, que volta a desaparecer após dois segundos durante a reprodução; pausa e término exibem o botão de reproduzir. A reprodução não se repete automaticamente. Se o navegador bloquear o autoplay, o botão permite iniciar manualmente. O comportamento se aplica ao YouTube, a arquivos locais na web/WebView e ao player privado Android. Na janela de vídeo do aluno, um arraste predominantemente vertical para cima, maior que 64 pontos, fecha o player com deslocamento e desaparecimento em 180 ms. Gestos curtos, laterais ou para baixo não fecham. O botão Fechar vídeo mantém uma área própria de 48 pontos; fundo e Voltar também fecham. A janela não usa rolagem interna. A preferência de movimento reduzido remove a animação. Tanto arquivos locais quanto YouTube diretamente na ficha possuem retorno visual durante o gesto e podem retornar à miniatura. O evento vindo do documento do player é aceito apenas da própria janela iframe e da mesma origem; mensagens de outras janelas não fecham o vídeo.

O player Android de arquivos privados também reconhece o arraste para cima, com limiar ajustado pela densidade e animação quando habilitada pelo sistema. O encerramento mantém a parada da reprodução e a remoção do arquivo temporário privado.
