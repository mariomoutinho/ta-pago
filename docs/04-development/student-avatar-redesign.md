---
{
  "id": "ta-pago.docs.04-development.student-avatar-redesign",
  "title": "Redesign da identificação e fotografia do aluno",
  "status": "current",
  "owner": "mariomoutinho",
  "updated_at": "2026-12-01",
  "language": "pt-BR",
  "tags": ["04-development", "social"],
  "indexable": true,
  "sources": [
    "src/components/student/profile-photo.tsx",
    "src/components/student/profile-visuals.tsx",
    "src/components/social/avatar.tsx",
    "src/components/social/ui.tsx",
    "src/components/social/profile.tsx",
    "src/components/social/create-post.tsx",
    "src/components/personal/ui.tsx",
    "src/features/personal/avatar-state.ts",
    "src/features/personal/session-photo.ts",
    "src/features/personal/session-photo.web.ts",
    "src/features/personal/workout-photo.web.ts",
    "src/features/personal/photo-input.ts",
    "server/social.ts",
    "server/social-access.ts",
    "backend-php/src/Social.php",
    "backend-php/src/SocialAccess.php",
    "tests/personal/profile-photo-input.test.ts",
    "tests/personal/social.test.ts",
    "tests/personal/browser/student-profile.spec.ts",
    "tests/personal/browser/student-avatar-review.spec.ts",
    "tests/personal/browser/training-session-calendar.spec.ts",
    "backend-php/tests/social.php"
  ],
  "repository": "mariomoutinho/ta-pago",
  "branch": "main",
  "commit_sha": "aaa87fefa966c6c358fc82d3fe3deb418203baeb",
  "version": "1.1.0",
  "authority": "code",
  "audience": ["developer", "reviewer"],
  "sensitivity": "internal",
  "supersedes": [],
  "related_documents": ["ta-pago.docs.03-features.social-feed"],
  "framework_version": "Expo SDK 57",
  "domain": "social"
}
---

# Redesign da identificação e fotografia do aluno

## Escopo observado

A identificação horizontal foi substituída por avatar de 112 px, nome e e-mail centralizados. O indicador vermelho de 32 px fica fora do recorte circular. A edição pertence somente ao avatar do próprio aluno em `/perfil`. Logo, decoração superior, calendário, pendências, professor, conta e navegação continuam nos componentes existentes.

StudentProfilePhoto mantém o fluxo de persistência. StudentIdentity organiza a identificação; UserAvatar padroniza avatares sociais; Dialog recebe uma opção compacta sem alterar os diálogos anteriores. SocialSettings encaminha à página Perfil em vez de manter um segundo fluxo de upload. Nenhuma dependência ou migração foi acrescentada.

## Persistência, cancelamento e cache

O seletor existente valida dimensão, MIME e tamanho máximo de 15 MB, converte a JPEG com até 350 mil caracteres e gera miniatura quadrada. O original otimizado conserva proporção. A janela oferece “Escolher da galeria” e “Usar câmera” tanto sem avatar quanto ao editar uma fotografia existente. No navegador, a câmera usa a prévia e o seletor de dispositivos compartilhados com os treinos e publicações; no APK, usa a captura nativa. O acesso à câmera ocorre somente após essa ação explícita.

Selecionar não persiste. Salvar relê preferências, envia SocialAsset com requestId estável e grava a associação do próprio usuário. Travas de processamento e idempotência do servidor impedem duplicação. Falhas mantêm o modal e a seleção; o avatar persistido é preservado. X, Escape e fundo fecham ou solicitam descarte. Remoção tem confirmação e nunca exclui bytes que possam estar vinculados a outros registros.

Após sucesso, publishAvatar notifica UserAvatar já montados via useSyncExternalStore. DTOs de autores consultam o perfil atual, sem gravar URL em posts ou comentários, e acrescentam versão do asset à URL para invalidar caches de imagem. Rotas existentes de mídia continuam autenticadas e private/no-store. A opção full=1 retorna o JPEG proporcional somente ao dono; outros usuários recebem 404. Não há alteração na autenticação nem encerramento de sessões.

## Validação e referências

Testes unitários cobrem metadados, limites, cancelamento e permissão/captura nativa simulada. Integração Node e PHP cobre troca, remoção, autorização, posts antigos, comentários e dados sociais. Navegador cobre galeria, descarte, erros, persistência, estados condicionais, remoção e os fluxos existentes do perfil. O teste de sessões e fotografias privadas sincroniza os relógios do navegador e do servidor com a data da fixture, para não depender do mês em que é executado.

`AVATAR_LOCAL_REVIEW=1` habilita capturas em cópia SQLite criada por VACUUM INTO. A conta local autorizada fornece identificação, vínculos e histórico; apenas a cópia recebe os estados de avatar. O banco original é lido e comparado antes/depois. Imagens e relatório ficam em `data/avatar-review`, fora do Git e do catálogo. Larguras verificadas: 320, 360, 390, 393, 430, 768 e 1440, nos dois temas; referência principal 393 × 852.

A composição segue as referências fornecidas: sem card/divisor/botão textual permanente, câmera ou adição sobreposta, modal grafite/claro com X e ações compactas. Foi usado modal responsivo centralizado equivalente ao bottom sheet para reutilizar Dialog. A câmera real em aparelhos Android/iOS permanece sujeita a validação física; os testes simulam o SDK. Nenhum dado de demonstração é enviado à produção. A tarefa autoriza somente commits locais na branch de redesign, sem push, merge ou deploy.
