---
{
  "id": "ta-pago.docs.03-features.exercise-alternatives",
  "title": "Exercícios alternativos e virada do card",
  "status": "current",
  "owner": "mariomoutinho",
  "updated_at": "2026-12-09",
  "language": "pt-BR",
  "tags": ["03-features", "workouts"],
  "indexable": true,
  "sources": ["shared/exercise-alternative.ts", "shared/student-execution.ts", "shared/workout-sessions.ts", "shared/load-evolution.ts", "shared/training-methods.ts", "shared/workouts.ts", "server/training-sessions.ts", "server/workouts.ts", "backend-php/src/TrainingSessions.php", "backend-php/src/TrainingMethods.php", "backend-php/src/Workouts.php", "src/components/workouts/exercise-alternatives.tsx", "src/components/workouts/exercise-flip.web.tsx", "src/components/workouts/exercise-flip.tsx", "src/components/workouts/student-alternative.tsx", "src/components/workouts/workout-editor.tsx", "src/components/workouts/workout-editor-header.tsx", "tests/personal/exercise-alternatives.test.ts", "tests/personal/browser/exercise-alternatives.spec.ts", "backend-php/tests/plan-lifecycle.php", "prisma/migrations/20261209180000_exercise_alternative/migration.sql", "backend-php/migrations/20261209_exercise_alternative.sql"],
  "repository": "mariomoutinho/ta-pago",
  "branch": "main",
  "commit_sha": "aaa87fefa966c6c358fc82d3fe3deb418203baeb",
  "version": "1.0.0",
  "authority": "code",
  "audience": ["developer", "reviewer"],
  "sensitivity": "internal",
  "supersedes": [],
  "related_documents": ["ta-pago.docs.03-features.workouts", "ta-pago.docs.03-features.student-training-sessions"],
  "framework_version": "Expo 57",
  "domain": "teacher-student"
}
---

# Exercícios alternativos e virada do card

## Prescrição e compatibilidade

Cada posição mantém uma alternativa autorizada da biblioteca privada, usando a relação existente alternativeExerciseId. A coluna opcional alternativeConfiguration acrescenta orientações e personalização de repetições, carga e tempo. Os campos de séries, intervalos, etapa e combinação permanecem na posição original. A migração é aditiva e não converte registros antigos em substituições.

O padrão herda repetições e tempos compatíveis, mas deixa a carga da alternativa vazia. Uma carga própria pode ser prescrita ou informada pelo aluno e fica separada da carga principal. O modelo continua oferecendo uma alternativa por posição. Alternativas em drop-set não podem herdar cargas por etapa: a interface apresenta a limitação e o comando é recusado contextualmente. Isso evita apresentar cargas de equipamentos diferentes como equivalentes.

ExerciseAlternatives permite selecionar pela ExerciseLibrary existente, configurar, visualizar vídeo, trocar e remover a associação com confirmação. A confirmação do diálogo prepara a alteração; Salvar alterações persiste o treino. Nenhum exercício da biblioteca ou histórico é excluído ao remover uma alternativa. O desktop agrupa miniatura, orientação e ações com rótulos e tooltips; no celular, ações secundárias ficam em menu. A seção ocupa o espaço anterior à confirmação das séries. O modelo do catálogo e suas cópias em rotinas continuam independentes.

## Execução e rascunhos

StudentAlternative apresenta duas faces para a mesma posição: principal e alternativa. Cada face identifica o exercício usado caso o aluno registre uma série. Consultar uma face não envia comando de execução, não agenda descanso e não altera séries. Cargas e repetições em edição são armazenadas por conta, treino, revisão, posição e exercício. A face selecionada e os valores sobrevivem ao recolhimento, navegação e recarga conforme o armazenamento já usado na sessão. Valores principais e alternativos permanecem independentes.

O comando start pode informar performedExerciseId e carga explícita, sem mudar a posição da rota. O backend verifica a sessão, revisão, titularidade e associação congelada no snapshot. Não aceita exercício externo à prescrição. A mesma trava, versão e operationId existentes protegem contra clique duplicado e repetição de uma requisição. O snapshot da sessão é preservado; uma alteração posterior da prescrição exige resolver a sessão anterior conforme a política existente.

Cada série confirmada acrescenta executionSamples à matriz de progresso, com exercício realizado, alternativa, nome, linha, série, carga, repetições informadas, tempo prescrito e instante do registro. O progresso continua contando somente as séries da posição original. Durante um descanso, a identificação realizada fica no pending e não depende de qual face é consultada depois. Desfazer remove a amostra correspondente junto com as cargas e repetições. A conclusão em lote mantém dados já registrados e não inventa o exercício executado nas séries desconhecidas.

O snapshot final mantém a prescrição original e identifica a execução em cada série. A evolução de cargas agrupa pelo exercício efetivamente realizado, conservando também a posição original. Substituições anteriores permanecem no histórico mesmo após a remoção da associação. Dados antigos sem amostra de substituição continuam com seu significado original.

## Combinações e etapas

Alternativas não são posições adicionais no carrossel. A política de métodos usa a identificação estável da posição, inclusive quando a apresentação é outro objeto. Bi-set, tri-set, circuito e combinação livre mantêm ordem, número de participantes, séries, intervalo interno e descanso ao final. Marcações conjuntas continuam usando a seleção própria de cada integrante; marcações individuais preservam controles individuais. A seleção não interfere no descanso ou nos alarmes. Preparação e aquecimento mantêm a etapa e os campos condicionais existentes.

## Apresentação e animação

WorkoutEditorHeader mantém nome, total de séries e ações do treino. O editor reutiliza AuroraLines, GlowingIcon, PremiumSurface, PrescriptionAction e a biblioteca existente. Campos ficam lado a lado quando há espaço e quebram para uma composição vertical no celular. A seção de alternativa tem superfície quente e reflexo localizado derivados da paleta central, sem novas dependências gráficas ou fotografias artificiais de produção.

Na web, PWA e Capacitor, ExerciseFlip utiliza perspectiva de 1100 px, duas faces com backface-visibility, rotação Y de 180 graus em 480 ms e halo sincronizado. A face inativa recebe inert, aria-hidden e bloqueio de interação. ResizeObserver mede a face ativa e o foco retorna ao botão de alternância. A preferência de movimento reduzido suprime a rotação. O carrossel continua usando o gesto horizontal; a virada acontece somente pelo botão.

Na implementação React Native, Animated aplica perspectiva, interpolação de rotação e visibilidade explícita das faces, com driver nativo e AccessibilityInfo para movimento reduzido. A compilação do bundle não substitui ensaio físico da renderização e do backfaceVisibility no Android. Os vídeos são abertos sob demanda no visualizador existente; a primeira consulta à alternativa carrega sua prévia própria.

## Evidências e limites

Os testes de domínio e API cobrem configuração, cargas independentes, execução mista, desfazer, histórico, autorização e política do bi-set. A suíte PHP verifica a mesma persistência e os registros realizados. O teste de navegador cobre seleção e salvamento profissional, desktop/mobile, dois temas, recarga, movimento reduzido, duas posições no bi-set e um descanso de 60 s. A rotação real é pausada pela API de animações do navegador e capturada em 0, 45, 90, 135 e 180 graus. As capturas ficam em data/exercise-alternatives e usam apenas contas, banco e mídia de teste.

As capturas foram comparadas às referências. O tema usa os tons oficiais de ação para preservar contraste; a navegação profissional e a densidade das áreas existentes permanecem adaptadas ao aplicativo. Não há validação física desta animação em aparelho Android/iOS nesta entrega. Publicação no site e geração de APK são etapas separadas, sem execução automática.
