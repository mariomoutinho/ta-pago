---
{
  "id": "ta-pago.docs.04-development.student-training-dashboard-review",
  "title": "Revisão do dashboard de treinos do aluno",
  "status": "current",
  "owner": "mariomoutinho",
  "updated_at": "2026-12-11",
  "language": "pt-BR",
  "tags": [
    "workouts",
    "ui",
    "testing"
  ],
  "indexable": false,
  "sources": [
    "src/components/personal/student-dashboard-layout.tsx",
    "src/app/alunos/[id]/_layout.tsx",
    "src/app/alunos/[id]/index.tsx",
    "src/app/alunos/[id]/treinos.tsx",
    "src/components/workouts/routine-dashboard.tsx",
    "src/components/workouts/plans.tsx",
    "src/components/workouts/prepared-workouts.tsx",
    "server/workouts.ts",
    "shared/workouts.ts",
    "backend-php/src/Workouts.php",
    "tests/personal/training-dashboard.test.ts",
    "tests/personal/browser/student-training-dashboard.spec.ts",
    "backend-php/tests/training-dashboard.php",
    "src/components/workouts/plan-form.tsx",
    "src/components/workouts/sortable-exercises.tsx",
    "src/components/workouts/sortable-exercises.web.tsx",
    "src/components/workouts/student-workout-stages.tsx",
    "src/components/workouts/student-progress.tsx",
    "src/components/workouts/student-prescription.tsx",
    "src/components/workouts/exercise-media-preview.tsx",
    "src/components/workouts/exercise-video.web.tsx",
    "src/components/workouts/exercise-video.tsx",
    "src/features/personal/silent-youtube.ts",
    "shared/student-execution.ts",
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
  "version": "1.2.0",
  "authority": "code",
  "audience": [
    "developer",
    "reviewer"
  ],
  "sensitivity": "internal",
  "supersedes": [],
  "related_documents": [
    "ta-pago.docs.03-features.workouts",
    "ta-pago.docs.design-system"
  ],
  "framework_version": "Expo 57",
  "domain": "workouts"
}
---

# Revisão do dashboard de treinos do aluno

## Objetivo e estado inicial

Unificar a navegação profissional do aluno, redesenhar a área de rotinas conforme a referência fornecida na conversa e permitir importar vários treinos existentes para uma rotina com cópias independentes. Inclui posicionar a ação de iniciar preparação antes dos exercícios na execução do aluno.

Trabalho iniciado na branch feat/student-training-dashboard, baseada em 550173e. Alterações preexistentes de VS Code e Gradle e os arquivos avulsos do usuário ficam fora do commit. Não há publicação automática em produção neste escopo.

## Auditoria e composição

| Área | Implementação observada |
| --- | --- |
| Rotas | Layout aninhado de alunos/[id] fornece contexto e cabeçalho único; perfil e treinos permanecem nas rotas originais. |
| Navegação | As quatro abas principais permanecem acessíveis; rotina/treino usam parâmetros de URL, recarga e histórico. |
| Identificação | StudentDashboardHeader e opções existentes são reutilizados; contexto evita segunda consulta ao perfil profissional. |
| Rotinas | TrainingSurface reúne cabeçalho, abas, ações, filtros reais e linhas com metadados e controles separados. |
| Detalhe | RoutineHeader, breadcrumb e RoutineWorkoutRow; reordenação explícita preserva o estado enquanto não confirmada. |
| Catálogo | PreparedWorkouts foi ampliado, sem catálogo paralelo; pastas, busca, seleção múltipla e prévia reutilizadas. |
| Editor | Cabeçalho compartilhado permanece; ações duplicadas de salvar e título redundante foram removidos. |
| Execução | Controle de preparação movido para antes da lista, mantendo a lógica de início e continuação. |

A referência recebida durante o trabalho levou à integração do cabeçalho no painel, à redução da altura das ações e dos ícones, aos metadados horizontais e à separação de editar, abrir e opções. As curvas decorativas reutilizam vetores existentes com intensidade reduzida. Nenhuma foto, logo ou ativo institucional foi redesenhado.

## Integridade da importação

A confirmação única envia a revisão da rotina e as revisões dos modelos selecionados. As duas implementações de backend verificam autorização e vínculo com o aluno, existência dos modelos e exercícios e versões concorrentes. A persistência utiliza a transação existente; erro em um item impede a importação completa. O bloqueio na interface evita envios simultâneos; o controle otimista impede repetir a operação com a revisão anterior.

A cópia aplica o contrato de prescrição e remove IDs de exercícios e treinos antes da gravação. Grupos preservam suas chaves locais dentro de cada treino. Preparação, aquecimento, principal, alternativas, séries, descansos zero e métodos explícitos são preservados. Sessões, progresso, cargas realizadas e feedbacks não são copiados. Alterações posteriores no modelo ou na cópia não afetam a outra prescrição.

Publicação e política de sessões existentes são mantidas. Importar acrescenta os treinos ao final, na ordem de seleção; nomes duplicados são permitidos e apresentados como treinos distintos. Há limite de 30 treinos por rotina. Não existe migração de dados nesta entrega.

## Evidências e limites

Os testes usam dados fictícios e bancos isolados. As capturas ficam em data/student-training-review (artefatos locais, fora do Git): overview, routines, archived, routine, add, catalog-root, catalog-preview, imported, workout e editor, em ambos os temas; capturas adicionais cobrem 1280, 768, 390 e 320 px. A execução do aluno possui capturas em data/preparation-*.

A revisão visual considera a imagem fornecida, sem afirmar equivalência pixel a pixel. Quantidades, nomes, vínculo e situação são derivados dos dados, portanto diferem da referência. O teste de navegador utiliza Brave/Chromium; não representa teste em dispositivo iOS ou Android físico. Não foi gerado novo APK neste escopo.

Validação local executada: 339 testes da aplicação aprovados (55 arquivos), 33 verificações focadas de prescrição/importação, 21 verificações PHP em banco isolado e 7 testes de navegador. A revisão adicional das capturas repetiu os dois cenários do dashboard com sucesso. Typecheck do aplicativo e servidor, lint dos componentes alterados, exportação web, sintaxe de 51 arquivos PHP, construção e verificação do pacote (78 arquivos) e seus 8 testes passaram.

As suítes gerais de documentação e inventário têm limitações preexistentes neste Windows: docs:test passou 32/34 (duas falhas EPERM ao criar links simbólicos); code:test passou 17/20 (duas falhas de links simbólicos e uma de proveniência/caminhos no teste isolado). O php:test geral interrompe na verificação legada de progresso (esperado 400, recebido 409); os 21 testes PHP específicos desta entrega passaram. Não se presume aprovação remota de CI.

## Interação dos cards e ordenação consistente

Os cards de rotina abrem a página da rotina com os treinos listados ao clicar na área de conteúdo. Os cards de treino abrem a prescrição; no formulário de edição, o clique abre o editor. Ações de editar, opções, feedback e arraste permanecem independentes.

A ordenação dos treinos usa o mesmo SortableExercises dos exercícios, com alça de arraste, mouse/toque e Alt + setas na web, sem botões de subir/descer. No formulário, chaves locais estáveis mantêm a identidade dos treinos novos durante o arraste; a ordem só é persistida ao salvar. Na página da rotina, a reordenação continua exigindo confirmação e pode ser cancelada.

## Preparação, execução manual e vídeos silenciosos — 11/12/2026

A revisão seguinte acrescenta recolhimento automático da preparação concluída, escolha de execução ao iniciar o treino e vídeos ampliados no card. O registro manual é uma transição atômica no backend Node/PHP, com skipRest opcional, preservando revisões e idempotência. Não há migração de banco nem alteração da prescrição para simular descanso zero.

As frases padronizadas sobre carga são filtradas apenas na apresentação do aluno. O YouTube utiliza a API oficial com controles próprios e iframe não interativo; vídeos locais mantêm mute e volume zero, inclusive se ocorrer volumechange. Links externos de vídeo não suportado não são oferecidos como alternativa que permita áudio. A CSP foi ajustada para o script oficial e para o documento interno do player.

A validação focada cobre 25 testes de transição/contrato/vídeo, 30 verificações PHP em banco isolado, seis cenários de preparação (incluindo modo manual, recarga e desfazer) e quatro cenários de vídeo em desktop/mobile nos dois temas. Os vídeos locais usam MP4 sintético versionado; a API do YouTube é simulada nos testes de navegador para verificar controles e chamadas de mute/volume sem depender da rede externa. Esses testes não equivalem a reprodução real pela rede do YouTube ou validação em aparelho físico. O player privado Android existente conserva a miniatura ampla e a abertura do player nativo silencioso; esta entrega não gera APK.

Capturas locais: data/preparation-complete-light.png, data/preparation-complete-dark.png e data/silent-video-{light,dark}-{mobile,desktop}.png. As limitações preexistentes de symlinks/proveniência das suítes documentais e de inventário continuam registradas na seção anterior.

Nesta revisão, a suíte completa da aplicação passou com 342 testes em 56 arquivos. O pacote de publicação passou na validação de 78 arquivos e nos oito testes de integridade. Typecheck do aplicativo/servidor e lint dos componentes alterados passaram.
