---
{
  "id": "ta-pago.docs.07-ai.task-exercise-video-playback",
  "title": "Reprodução dos vídeos de exercícios do aluno",
  "status": "current",
  "owner": "mariomoutinho",
  "updated_at": "2026-12-08",
  "language": "pt-BR",
  "tags": ["07-ai", "video", "student"],
  "indexable": false,
  "sources": ["src/features/personal/exercise-video.ts", "src/components/workouts/exercise-video.web.tsx", "src/components/workouts/exercise-video.tsx", "tests/personal/video.test.ts", "tests/personal/browser/student-video.spec.ts"],
  "repository": "mariomoutinho/ta-pago",
  "branch": "main",
  "commit_sha": "aaa87fefa966c6c358fc82d3fe3deb418203baeb",
  "version": "1.2.0",
  "authority": "code",
  "audience": ["developer", "reviewer"],
  "sensitivity": "internal",
  "supersedes": [],
  "related_documents": ["ta-pago.docs.03-features.workouts"],
  "framework_version": "Expo 57",
  "domain": "product"
}
---

# Reprodução dos vídeos de exercícios do aluno

## Objetivo e evidências

O aluno relatou que não consegue reproduzir o vídeo do exercício na janela do YouTube. O trabalho começou em 5406d34 na branch feat/capacitor-mobile-platform. Os wrappers Gradle modificados e os arquivos pessoais não rastreados foram preservados. Foram consultados Expo 57, os contratos operacionais e a documentação oficial do YouTube sobre identificação da aplicação incorporadora. A busca local retornou INVALID_EVIDENCE documental; não foi usado o modo de API pago.

O iframe existente usava política de referência adequada, mas não delegava autoplay nem informava origin. O filtro da WebView Expo permitia somente a URL exata do embed e poderia interromper navegações do mesmo player que alterassem parâmetros ou domínio entre YouTube e YouTube sem cookies. Não havia alternativa externa para links reconhecidos como YouTube. O bloqueio específico do usuário não foi reproduzido: um vídeo público de referência reproduziu na origem do site em navegador com tela móvel, com tempo avançando e readyState 4. As perguntas sobre plataforma, exercício e eventual erro permaneceram sem resposta até a implementação.

## Alterações

O player informa origin sem caminho, dados da conta ou parâmetros da página. Delega autoplay ao iframe sem ativar reprodução automática. A navegação nativa aceita somente o mesmo embed em hosts reconhecidos, preservando o bloqueio de páginas externas, outros IDs, credenciais na URL e protocolos inseguros. Recarregar vídeo remonta o player e Abrir no YouTube abre o mesmo vídeo pela página watch, em ação explícita. Os controles reutilizam Button e os tokens do tema. Não há alterações de banco, vídeos cadastrados ou autenticação de mídia privada.

## Validação e limites

Typecheck do aplicativo e servidor, lint dos componentes e utilitário e os 17 testes de vídeo passaram. Quatro cenários Playwright passaram: janela do aluno nos temas claro/escuro, catálogo profissional e upload/reprodução de MP4 privado. O teste do aluno usa conta e rotina sintéticas e player controlado para verificar clique, recarga e alternativa externa. O vídeo público de referência também reproduziu com a nova configuração na origem real do site, com paused false, readyState 4 e currentTime acima de quatro segundos. Isso não equivale à reprodução de todos os vídeos cadastrados nem a um teste em Android/iOS físico. O código React Native exige uma distribuição nativa futura para chegar a binários Expo existentes; a publicação web atualiza o site e os contêineres que carregam esse site remotamente.

O build de produção, a validação dos 76 arquivos do pacote e os oito testes de empacotamento passaram. docs:validate e code:check passaram. docs:test repetiu duas falhas de links simbólicos e code:test três falhas de permissões/proveniência já conhecidas no Windows. Capturas sintéticas ficam em data/student-video-light.png e data/student-video-dark.png; a reprodução pública de referência está em data/youtube-live-play-after.png.

## Publicação

A revisão f501f354a1472ee4f04ca933340665c59be07f08 foi enviada à branch atual e publicada em https://tapago.coletivopindorama.com.br. O atualizador verificou 76 arquivos e substituiu dois arquivos web. O backup privado deploy-backups/current-f501f35-20261208-041005-b302a16b foi verificado; não houve migração. Configuração, contas e sessões existentes foram preservadas. O auxiliar removeu a si próprio e seu cron temporário foi excluído, mantendo o cron de notificações.

A conferência HTTPS validou 49 arquivos públicos por hash ou equivalência de pixels nos PNGs recomprimidos pela hospedagem. As rotas /, /perfil, /entrar e /api/health responderam 200. A consulta de sessão sem autenticação retornou 401 e o acesso público ao auxiliar retornou 403. Nenhuma conta ou atividade real foi modificada durante a conferência. knowledge:check também passou.

Após a publicação, o usuário esclareceu que usa o site no computador e encontra o problema com qualquer vídeo do YouTube. A reprodução real foi então testada dentro da janela completa da rotina do aluno, em Chrome desktop com 1280 × 844, conta sintética e vídeo M7lc1UVf-VE. Os dois temas passaram: após clicar no controle real do YouTube, o vídeo ficou em reprodução, com tempo superior a um segundo e readyState pelo menos 3. O teste controlado passou a incluir computador e celular; YOUTUBE_LIVE=1 habilita a conferência externa real no computador, separada da execução determinística padrão. Capturas dessa conferência estão em data/student-video-live-light.png e data/student-video-live-dark.png. Typecheck e os 17 testes de vídeo passaram novamente. Não houve nova alteração da interface nem necessidade de novo deploy nesta conferência. O bloqueio específico do navegador do usuário continua sem reprodução; eventual persistência após recarregar a versão publicada exige a mensagem de erro e o navegador utilizado para diagnóstico adicional.
