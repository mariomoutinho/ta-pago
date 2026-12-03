---
{
  "id": "ta-pago.docs.03-features.social-feed",
  "title": "Rede social fitness",
  "status": "current",
  "owner": "mariomoutinho",
  "updated_at": "2026-12-03",
  "language": "pt-BR",
  "tags": [
    "03-features"
  ],
  "indexable": true,
  "sources": [
    "shared/social.ts",
    "server/social.ts",
    "server/social-access.ts",
    "server/social-posts.ts",
    "server/social-community.ts",
    "prisma/schema.prisma",
    "backend-php/src/Social.php",
    "backend-php/src/SocialAccess.php",
    "backend-php/src/SocialPosts.php",
    "backend-php/src/SocialCommunity.php",
    "src/components/social/feed.tsx",
    "src/components/social/delete-publication.tsx",
    "src/components/student/daily-sessions.tsx",
    "server/training-sessions.ts",
    "backend-php/src/TrainingSessions.php",
    "src/components/social/create-post.tsx",
    "src/components/personal/formatted-field.tsx",
    "src/features/personal/input-format.ts",
    "src/components/student/edit-activity.tsx",
    "src/components/student/register-activity.tsx",
    "src/components/social/comments.tsx",
    "src/components/social/reaction-control.tsx",
    "src/components/student/profile.tsx",
    "src/components/student/profile-photo.tsx",
    "src/components/social/avatar.tsx",
    "src/features/personal/avatar-state.ts",
    "tests/personal/social.test.ts",
    "tests/personal/social-demo.test.ts",
    "backend-php/tests/social.php",
    "tests/personal/browser/social-community.spec.ts",
    "server/group-ranking.ts",
    "server/groups.ts",
    "backend-php/src/Groups.php"
  ],
  "repository": "mariomoutinho/ta-pago",
  "branch": "main",
  "commit_sha": "aaa87fefa966c6c358fc82d3fe3deb418203baeb",
  "version": "3.10.0",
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
    "ta-pago.docs.02-architecture.data-model",
    "ta-pago.docs.04-development.social-community-roadmap"
  ],
  "framework_version": "Expo SDK 57",
  "domain": "social"
}
---

# Rede social fitness

## Estado observado

O horário no registro e na edição de atividades usa FormattedField com máscara HH:MM: digitar ou colar 0830 produz 08:30, com teclado numérico e limite de quatro dígitos. Apagar permite retornar a um valor parcial ou vazio; a máscara não corrige horários inválidos, que continuam sujeitos à validação existente. As datas permanecem no calendário em DD/MM/AAAA; os campos de data digitáveis reutilizam a máscara brasileira com barras automáticas.

RF-01 possui implementação persistida em SQLite/Node e MySQL/PHP. Início apresenta Amigos, Grupos e Desafios. A adesão é explícita: contas antigas não se tornam pesquisáveis ao abrir o aplicativo. Publicar ou ativar o perfil permite participar; o usuário pode desativar a busca do seu nome.

Calendário, pendências e registro de atividades foram movidos para Perfil reutilizando StudentTrainingOverview, DailySessions e RegisterActivity, com os mesmos endpoints. Professor, acompanhamento, convite e saída da conta permanecem nessa página. Finalizar treino retorna a `/` e oferece compartilhamento opcional. Feedback privado não vira legenda automaticamente.

O perfil do aluno não apresenta o atalho Meu perfil social. O acesso à tela Início permanece na navegação fixa.

Registrar atividade pelo calendário e Nova publicação no feed compartilham CreatePostForm. Destino, modalidade, vínculo opcional com sessão, nome, data brasileira, horário, duração, descrição e câmera/galeria ficam no mesmo formulário. Fotografias são opcionais e podem ser incluídas antes de salvar; não há uma segunda etapa obrigatória após registrar a atividade. Os controles Compartilhar no feed e Salvar no meu calendário permitem escolher um ou ambos; nenhum destino selecionado impede o envio. Pelo calendário, o dia clicado vem preenchido e o destino inicial é somente o calendário; pelo feed, ambos começam ativados. A descrição é usada como legenda e, nas novas atividades de calendário, como observação do histórico. A única submissão reaproveita POST social/posts e seus identificadores idempotentes, sem concluir séries de um treino prescrito. Falhas mantêm campos e fotos para nova tentativa; uma sessão existente é reutilizada sem criar outra ocorrência. Não altera banco ou backend.

O histórico aberto pelo calendário lista as publicações próprias vinculadas à atividade e permite excluí-las. A confirmação é compartilhada com o menu do feed: pode-se excluir somente a publicação ou também a atividade do calendário. Cancelar não altera os registros. A opção de calendário é enviada explicitamente como `deleteFromCalendar`; por padrão a atividade é preservada. A transação verifica autoria e propriedade da sessão, marca o post como excluído e, se solicitado, retira a sessão concluída das estatísticas usando status `ABANDONED`, remove seu evento WorkoutCompletion e recalcula a sequência do plano com os eventos restantes. Fotografias/snapshots e outras publicações da mesma atividade são preservados. O calendário é atualizado após sucesso; falhas mantêm o diálogo disponível para nova tentativa. Não requer migração de banco.

O mesmo histórico oferece **Excluir atividade do calendário**, mesmo sem publicação no feed ou após sua exclusão. A confirmação pergunta se o aluno deseja excluir também as publicações vinculadas no feed, com as opções Excluir só do calendário, Excluir do calendário e do feed e Cancelar. `DELETE /api/me/training-sessions/:id` exige confirmação e propriedade da conta, aceita somente registros concluídos e reutiliza a mesma remoção das estatísticas e reconciliação da sequência. O parâmetro booleano `deleteFromFeed` é falso por padrão; quando verdadeiro, remove logicamente todas as publicações próprias vinculadas àquela sessão na mesma transação. Outras atividades e publicações são preservadas. Repetir a remoção já concluída não duplica efeitos e permite remover depois as publicações de uma atividade já retirada do calendário. Para registros antigos de conclusão, a conversão existente para TrainingSession ocorre somente depois da confirmação. Após sucesso o diálogo fecha, a contagem diminui e o dia permanece marcado enquanto houver outra atividade.

## Rotas e componentes

Em `/perfil`, a identificação do aluno é centralizada: avatar circular de 112 px, nome e e-mail. O avatar é o controle de edição, com câmera ou adição em um círculo vermelho de 32 px; os rótulos de adicionar/alterar são acessíveis, sem botão textual permanente. O diálogo compacto usa X, galeria, prévia circular, ampliação com proporção preservada, confirmação de remoção e de descarte. Salvar aparece somente para uma nova fotografia. A câmera usa o seletor nativo em Android/iOS; na web a alternativa é a galeria. Não há migração de banco.

A fotografia usa o mesmo SocialAsset e a associação SocialProfile.avatarAssetId. UserAvatar padroniza o estado neutro e um registro reativo em memória atualiza os componentes já montados após sucesso, sem logout. DTOs usam URL versionada pelo identificador do asset, com resposta autenticada private/no-store; posts, comentários, reações, amigos, participantes e notificações continuam consultando o autor atual. A imagem ampliada é restrita ao próprio usuário (`full=1`), com autorização em Node e PHP. Remover desvincula sem excluir arquivos usados por sessões ou posts. Biografia e preferências existentes são preservadas; contas sem perfil social recebem busca inicialmente desativada ao salvar a primeira foto. Detalhes e validação: [redesign do avatar](../04-development/student-avatar-redesign.md).

| Rota | Conteúdo |
| --- | --- |
| `/` e `/social` | Feed paginado, grupos e desafios |
| `/social/nova` | Composição; parâmetros sessao, editar, grupo e desafio |
| `/social/comentarios?publicacao=id` | Comentários e compositor |
| `/social/amigos` | Busca, pedidos, amizades e bloqueios |
| `/social/perfil?id=id` | Perfil social e publicações autorizadas |
| `/perfil` | Identidade privada, treinos, calendário, professor e conta |

SocialPostCard, PostMediaGallery, ReactionControl, ReactionSummary, SocialAvatar, SocialSelect e PostMediaEditor são reutilizados entre as telas. O layout fornece marca, tema, sino e navegação inferior. Compositor permanece acima da navegação; iOS ajusta o teclado e Android usa resize.

## Persistência e contratos

`shared/social.ts` centraliza limites, modalidades e validação. Existem 12 modelos novos: SocialProfile, SocialAsset, Friendship, SocialBlock, SocialPost, SocialPostMedia, SocialPostReaction, SocialComment, SocialCommentReaction, SocialHiddenPost, SocialReport e SocialNotification. FitnessChallenge.metric tem padrão WORKOUTS, mantendo a regra anterior.

As migrações `prisma/migrations/20261130190000_social_community/migration.sql` e `backend-php/migrations/20261130-social-community.sql` criam tabelas e acrescentam uma coluna, sem recriar tabelas existentes. Aplicar a migração MySQL uma vez após backup, antes de publicar o servidor. `schema --apply` só aceita banco vazio.

Todos os endpoints `/api/social` exigem sessão. Escritas respeitam origem, cabeçalho antifalsificação e limite por usuário. Perfil, usuários, amizades, bloqueios, posts, mídia, comentários, reações, denúncias, grupos, desafios e notificações possuem rotas próprias. Requests de publicação/upload/comentário, pares de amizade e reações têm unicidade no banco.

## Autorização

PRIVATE permite somente o autor; FRIENDS exige amizade aceita; GROUP exige participação com vínculo ativo de aluno com o dono do grupo, ou autoria do grupo; PUBLIC permite a comunidade autenticada. Bloqueios funcionam nos dois sentidos. Comentários, reatores, notificações e bytes de fotografia revalidam o acesso à publicação. Ocultar afeta apenas o feed do próprio usuário.

Sair do grupo revoga a leitura das publicações, conversas e URLs de mídia desse grupo, inclusive quando o ex-participante é autor de uma publicação. Suas fotos originais e sessões particulares continuam pertencendo à conta.

DTOs sociais incluem nome, ID, avatar, bio e marca de demonstração. Não expõem e-mail, saúde, credenciais, prescrições ou feedback privado. Autor pode editar/excluir seus posts e comentários; o dono do post também remove comentários. Exclusão social é lógica e revoga a mídia. Denúncias persistem motivo e estado OPEN; painel de triagem administrativa ainda não existe.

## Fotografias e interações

JPEG e miniatura ficam em SocialAsset ou TrainingSessionPhoto; SocialPostMedia contém referências e ordem. Seis fotos por post, compressão no seletor existente, validação de bytes/dimensões no servidor e endpoints autenticados com cache `private, no-store`. Feed não retorna base64. Avatares/resumos usam miniaturas. Fotos já registradas na sessão são reutilizadas. Ao salvar foto nova no calendário, a referência usa TrainingSessionPhoto sem manter cópia social desnecessária.

Toque curto adiciona STRONG ou remove a reação atual. Gesto de 450 ms abre FIRE, STRONG, CLAP, LOVE e LAUGH; botão explícito oferece a mesma escolha no desktop. Abrir, cancelar ou arrastar o gesto não adiciona reação. Contagens são agregadas; amostra de avatares é limitada por alvo e lista completa é paginada. Comentários permitem 500 caracteres, emojis e quebras de linha; falha preserva o texto e envio mostra o comentário salvo mesmo com páginas anteriores.

Feed usa cursor por data/ID com 12 itens, comentários com 20, reatores com 30. Refresh recupera estado persistido. Não há feed em tempo real nem rascunho durável após fechar o aplicativo.

## Sessões e calendário

Compartilhar exige sessão própria COMPLETED. Sessão em andamento deve ser concluída pelos controles existentes. Publicação não cria WorkoutCompletion, não avança ABC e não altera cargas. Nova atividade complementar pode criar uma sessão no calendário, sem inventar prescrição de musculação. Republicar, reagir e fotografar não contam outra execução.

Desativar feed e manter calendário salva atividade privada, com recibo interno `published=false` que não aparece no feed. Excluir post mantém sessão, fotografias do calendário, conclusão e feedback privado.

Novas publicações abrem com “Salvar no meu calendário” ativado e “Registrar nova atividade”, inclusive em musculação. O formulário mostra nome, data, horário e duração para conferência; o atleta pode desativar o calendário e publicar somente no feed. Selecionar uma sessão concluída reutiliza o registro e as fotos, sem duplicar a execução. O registro manual de musculação não cria prescrição, WorkoutCompletion nem avanço de rotina.

Ao editar uma publicação, o atleta pode alterar “Tipo de atividade” e “Treino ou atividade”, associar outra sessão própria concluída, retirar o vínculo ou registrar explicitamente uma nova atividade no calendário. Mudar a modalidade limpa a seleção incompatível e desativa o calendário até uma nova escolha. A sessão vinculada é carregada individualmente mesmo quando está fora da lista das 80 sessões recentes. A publicação mantém ID, fotos, comentários e reações. Trocar ou retirar o vínculo preserva a sessão e as fotos do calendário anterior; as imagens são copiadas para o novo destino com chave idempotente. Edição repetida reutiliza a sessão e as fotos. Express/SQLite e PHP/MySQL aplicam essas regras em transação, validando propriedade, conclusão e correspondência da modalidade, sem criar WorkoutCompletion nem avançar a rotina.

## Grupos, desafios e notificações

FitnessGroup, FitnessGroupMember, convites e vínculo existente são reutilizados. Conteúdo de grupo não se mistura ao feed de amigos. Detalhes e publicações têm links entre a página de grupo existente e a área social, e os dois rankings usam a mesma função de pontuação. Desafios usam participação derivada do grupo: WORKOUTS conta conclusões válidas do professor; DAYS conta dias distintos; ACTIVITIES conta atividades. Sessão e conclusão legada do mesmo evento não são somadas duas vezes. Período, ingresso no grupo e vínculo são considerados. Fotos/publicações não geram pontos.

O sino mantém publicações do professor e acrescenta solicitação/aceite, reação de post, comentário e reação de comentário. Autointeração, bloqueios e preferência são respeitados; eventos têm chave única e leitura pertence ao destinatário. Consulta a cada 30 segundos. Convites individuais de grupo, eventos automáticos de desafio, push social, inscrição individual e premiação ainda não foram implementados.

## Demonstração e validação

`npm run seed:social-demo` exige SQLite dentro de data/, recusa produção/banco remoto, faz backup consistente e verifica hashes dos registros preexistentes. Cria oito contas fictícias sem senha de login, 40 posts, 130 reações, 72 comentários, quatro grupos, três desafios e seis notificações. A conta de testes existente conserva cadastro, vínculo, ABC e histórico. IDs reservados e campos demo identificam dados. `npm run seed:social-demo -- --remove` remove apenas a demonstração. Nunca executar em produção.

Origem das fotos sintéticas: `assets/demo-social/README.md`. Testes Node/seed: `tests/personal/social*.test.ts`; navegador: `tests/personal/browser/social-*.spec.ts`; MySQL/PHP: `npm run php:social-test`, incluindo ensaio da migração. Capturas locais da conta autorizada exigem SOCIAL_LOCAL_REVIEW=1 e ficam em data/social-review, fora do corpus de conhecimento.

Em 01/12/2026, 12 testes de API, 141 verificações sociais PHP/MySQL e quatro fluxos Playwright nos temas claro/escuro passaram. A regressão cobre publicação com foto e calendário ativado por padrão, leitura da foto no dia, vinculação de post antigo pela edição, troca de modalidade e sessão, desvinculação, preservação de imagens e interações, rejeição de sessões alheias/em andamento e reenvio idempotente. Os ensaios usam contas e bancos sintéticos e conferem a preservação da rotina prescrita. Tipos do aplicativo/servidor, lint do formulário e build web passaram. docs:test e code:test mantêm as falhas preexistentes de links simbólicos/proveniência no Windows; a busca knowledge:context retornou INVALID_EVIDENCE, sem mudança da camada RAG nesta tarefa.
