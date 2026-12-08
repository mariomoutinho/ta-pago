---
{
  "id": "ta-pago.docs.07-ai.task-carousel-navigation-refinement",
  "title": "Refinamento da navegação horizontal dos exercícios combinados",
  "status": "current",
  "owner": "mariomoutinho",
  "updated_at": "2026-12-08",
  "language": "pt-BR",
  "tags": ["07-ai", "workouts", "accessibility"],
  "indexable": false,
  "sources": ["src/components/workouts/exercise-combination-carousel.tsx", "src/components/workouts/carousel-affordance.tsx", "src/features/personal/carousel-guidance.ts", "src/components/workouts/student-workout-stages.tsx", "tests/personal/browser/execution-carousel.spec.ts", "docs/03-features/workouts.md"],
  "repository": "mariomoutinho/ta-pago",
  "branch": "main",
  "commit_sha": "aaa87fefa966c6c358fc82d3fe3deb418203baeb",
  "version": "1.0.0",
  "authority": "code",
  "audience": ["developer", "reviewer"],
  "sensitivity": "internal",
  "supersedes": [],
  "related_documents": ["ta-pago.docs.03-features.workouts", "ta-pago.docs.design-system"],
  "framework_version": "Expo 57; React Native 0.86.2",
  "domain": "workouts"
}
---

# Refinamento da navegação horizontal dos exercícios combinados

O pedido exige recuperar o espaço ocupado pela paginação inferior, com navegação gestual, prévia dos vizinhos, esmaecimento contextual e orientação temporária. O estado inicial era 10412d6 na branch feat/capacitor-mobile-platform; os wrappers Gradle modificados e arquivos pessoais preexistentes foram preservados. O usuário vedou publicação automática em produção.

## Implementação

- ExerciseCombinationCarousel mantém todos os painéis montados e mede sua altura. Foram removidos o contêiner inferior, pontos e texto de posição. O card usa cerca de 90% da largura mobile e até 380 dp no desktop, com 10 dp entre painéis. O encaixe centraliza intermediários e alinha as extremidades, expondo o vizinho anterior no último card. A largura do carrossel é limitada pelo conteúdo em telas grandes.
- CarouselEdge usa SVG de 22 dp, fundo do tema e brand para esmaecimento e iluminação discretos. Aparece somente onde há conteúdo além da janela. Camadas decorativas não recebem eventos nem são anunciadas por leitores de tela.
- CarouselGestureHint sobrepõe mão e seta curva à lateral disponível, sem acrescentar altura. Animated executa uma única sequência de aproximadamente 2,4 segundos; o gesto válido cancela a dica. Movimento reduzido impede a animação e desliga deslocamentos suaves programáticos.
- useCarouselGuidance reutiliza os adaptadores de preferências existentes: localStorage, Capacitor Preferences e Expo SecureStore. O aprendizado é separado por conta e persiste após deslize válido; a oferta é lembrada em memória para não repetir a cada expansão. Falha de armazenamento mantém o comportamento em memória.
- Teclado usa setas, Home e End. Botões acessíveis anterior/próximo ficam sobrepostos e tornam-se visíveis somente ao receber foco, sem barra permanente. Mouse permite arraste fora de campos e controles; toque e trackpad mantêm rolagem nativa e encaixe. Nenhum gesto envia registros de execução.
- Preparação e aquecimento reutilizam o componente, fornecendo a superfície de fundo do contêiner. Avanço automático, marcação individual/conjunta, desfazer, vídeos, cargas, repetições, cronômetros, alarmes e API permanecem nos fluxos existentes.

## Validação e limites

O build web e a verificação de tipos passaram. O lint dos três arquivos novos/refatorados terminou sem erros ou avisos; o lint global mantém sete erros e 13 avisos preexistentes em outros componentes. A suíte de navegador aprovou 26 testes, e as suítes de regras de execução/métodos aprovaram 15 testes. As contas e sessões sintéticas foram criadas no banco temporário para não esgotar o limite real de autenticação durante os cenários. As capturas ficam em data/carousel-refined-*.png e data/execution-carousel-*.png; foram inspecionadas nos dois temas.

docs:validate validou 85 documentos. Os catálogos foram reconstruídos e conferidos. docs:test aprovou 32/34 e code:test 17/20, com as falhas anteriores de symlinks/proveniência Git no Windows. A busca local knowledge:context retornou INVALID_EVIDENCE mesmo após reconstrução anterior; a análise foi feita pela leitura direta dos componentes e testes, sem alteração do mecanismo RAG.

A validação de navegador abrange temas claro/escuro, larguras mobile e desktop, primeiro/intermediário/último card, diferentes quantidades de exercícios, gesto por toque e mouse, teclado, preferências, dados digitados, avanço automático e cronômetros. Não equivale a execução física em Android ou iOS; PWA e Capacitor compartilham o código web, mas não foram instalados em aparelho nesta tarefa. Não há publicação do site, novo APK ou migração de banco.
