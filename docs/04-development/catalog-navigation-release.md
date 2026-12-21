---
{
  "id": "ta-pago.docs.04-development.catalog-navigation-release",
  "title": "Revisão do catálogo e APK 1.2.11",
  "status": "current",
  "owner": "mariomoutinho",
  "updated_at": "2026-12-21",
  "language": "pt-BR",
  "tags": ["workouts", "ui", "testing"],
  "indexable": false,
  "sources": ["src/components/studio/floating-back-button.tsx", "src/components/studio/navigation-guard.tsx", "src/components/workouts/prepared-workouts.tsx", "src/components/workouts/exercise-video.web.tsx", "tests/personal/browser/catalog-navigation.spec.ts", "tests/personal/browser/student-video.spec.ts", "native-capacitor/android/app/src/main/java/br/com/coletivopindorama/tapago/ExerciseVideoPlayer.java"],
  "repository": "mariomoutinho/ta-pago",
  "branch": "main",
  "commit_sha": "aaa87fefa966c6c358fc82d3fe3deb418203baeb",
  "version": "1.0.0",
  "authority": "code",
  "audience": ["developer", "reviewer"],
  "sensitivity": "internal",
  "supersedes": [],
  "related_documents": ["ta-pago.docs.03-features.workouts", "ta-pago.docs.design-system"],
  "framework_version": "Expo 57",
  "domain": "ui"
}
---

# Revisão do catálogo e APK 1.2.11

## Causa e implementação

A edição do catálogo existia somente em estado local e o retorno da pasta permanecia ativo no editor, levando à raiz. Agora pasta e modelo são entidades da URL. A pasta autorizada do modelo prevalece sobre parâmetros divergentes; modelo sem pasta retorna à raiz. No painel do aluno, rotina, treino e editar identificam o editor por link direto ou recarga. Não são aceitas URLs externas de retorno.

FloatingBackButton utiliza PageFloating, camada fora da rolagem, fixa na viewport útil depois da sidebar de 244/76 dp. A etapa interna tem prioridade sobre o editor e somente a página focada registra o retorno. Alturas de 60/50 dp, margens de 28/16 dp, safe area e reserva inferior protegem os controles. O teclado oculta a cápsula. Blur web de 14 px, superfície quente, gradientes radial e vertical, contorno SVG variável, luz inferior, halo e sombra mantêm a identidade; o nativo conserva superfície, SVG e sombra sem CSS.

Pasta ocupa toda a largura útil com contagens reais e linhas compactas. PageHeader, SearchInput, GlowingIcon, AuroraLines, ContextualInfo, menus, seleção e arraste foram reutilizados. Busca e ordem ficam na URL; seleção e rolagem são mantidas em memória durante a sessão profissional. O registro compartilhado protege retorno, breadcrumb, sidebar, abas e histórico, com Salvar e voltar, Descartar alterações e Continuar editando. A API precisa confirmar a gravação. Prescrição ainda aberta requer confirmação antes de salvar. Recarga e fechamento usam confirmação nativa do navegador. A travessia web bloqueada é revertida sem entradas extras, preservando os IDs do Expo.

## Vídeos locais

O MediaController Android criava uma área própria de controles. Foi substituído por play/pause central sobreposto ao vídeo, que se oculta após dois segundos de reprodução e reaparece ao toque. Arraste para cima desloca e desvanece o player antes de fechar em 180 ms; gesto curto retorna à posição inicial. A reprodução continua silenciosa e o arquivo temporário é removido ao fechar. Na web, arquivos locais possuem captura de ponteiro, limiar vertical, deslocamento, opacidade e fechamento. Play e pause ocupam a mesma posição central, também no YouTube.

## Capturas e limites

Capturas reais em data/catalog-navigation cobrem pasta desktop, sidebar recolhida, editor, rolagem intermediária/final, celular, detalhe da cápsula e confirmação, em claro e escuro. Foram comparadas com a referência; dados, fontes e áreas de toque seguem o aplicativo, sem equivalência pixel a pixel. O bloco grande de instruções foi convertido em ajuda contextual conforme o pedido. Capturas dos gestos locais: data/local-video-swipe-{tema}-{dispositivo}.png.

Testes usam Brave/Chromium, contas fictícias e bancos isolados. Não havia aparelho ou emulador Android conectado; compilar testes instrumentados não equivale a executá-los. Os resultados e recibos estão nos artefatos locais data/release-1211-*. Limitações preexistentes do Windows: docs:test 32/34, com duas recusas EPERM de symlink; code:test 17/20, com duas recusas de symlink e uma asserção de proveniência. O lint geral tinha apontamentos em efeitos de ativação, notificações, layout e biblioteca; arquivos novos são verificados separadamente. Configurações pessoais do VS Code, wrappers Gradle e arquivos avulsos ficam fora do commit.
