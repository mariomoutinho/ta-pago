---
{
  "id": "ta-pago.docs.07-ai.task-training-methods",
  "title": "Entrega do editor compacto e métodos de treinamento",
  "status": "current",
  "owner": "mariomoutinho",
  "updated_at": "2026-12-08",
  "language": "pt-BR",
  "tags": ["07-ai", "workouts", "testing"],
  "indexable": false,
  "sources": ["shared/training-methods.ts", "shared/student-execution.ts", "shared/workouts.ts", "shared/workout-groups.ts", "src/components/workouts/workout-editor.tsx", "src/components/workouts/workout-exercise-list.tsx", "src/components/workouts/method-configurator.tsx", "src/components/workouts/method-info.tsx", "src/components/workouts/editor-preferences.tsx", "server/training-sessions.ts", "server/workouts.ts", "backend-php/src/TrainingMethods.php", "backend-php/src/TrainingSessions.php", "prisma/schema.prisma", "tests/personal/training-methods.test.ts", "tests/personal/training-methods-api.test.ts", "tests/personal/browser/app.spec.ts", "scripts/knowledge/common.mjs"],
  "repository": "mariomoutinho/ta-pago",
  "branch": "main",
  "commit_sha": "aaa87fefa966c6c358fc82d3fe3deb418203baeb",
  "version": "1.2.0",
  "authority": "code",
  "audience": ["developer", "reviewer"],
  "sensitivity": "internal",
  "supersedes": [],
  "related_documents": ["ta-pago.docs.03-features.workouts"],
  "framework_version": "Expo 57; React Native 0.86.2; TypeScript 6",
  "domain": "workouts"
}
---

# Entrega do editor compacto e métodos de treinamento

## Resultado

Refatoração do editor compartilhado por modelos e planos individuais, usando as referências desktop/mobile fornecidas. Cards recolhidos resumem séries, repetições e intervalos reais. Grupos têm identificação própria, ordem numerada, seleção parcial, resumo do método e expansão independente de cada prescrição. Os metadados gerais ficam recolhidos na edição; os novos formulários e clones abrem seus dados. A área útil acompanha a largura disponível e conserva a navegação profissional.

Bi-set, tri-set e circuito possuem criação por seleção ou biblioteca, edição de método/nome/séries/intervalos, prévia, reordenação, duplicação, separação e exclusão com confirmação. Drop-set possui etapas configuráveis dentro de um único exercício. A aplicação de presets, individual ou em lote, preserva o preset global e exige confirmação da adaptação ao método. As séries heterogêneas não são eliminadas silenciosamente.

## Arquivos e componentes

Criados:

- `shared/training-methods.ts`: contratos, validações, regras contextuais e política de execução.
- `src/components/workouts/method-configurator.tsx`: configuração de combinações e drop-set.
- `src/components/workouts/method-info.tsx`: popover ancorado, folha inferior e regras reais.
- `src/components/workouts/editor-preferences.tsx`: preferências por conta e sincronização entre componentes.
- `src/components/workouts/editor-toast.tsx`: confirmação temporária sem deslocar a lista.
- `src/components/workouts/exercise-media-preview.tsx`: miniatura e vídeo montado sob demanda.
- `src/components/workouts/prescription-comments.tsx`: comentários expansíveis com rascunho preservado.
- `backend-php/src/TrainingMethods.php`: regras equivalentes no PHP.
- Migrações `prisma/migrations/20261207200000_training_methods/migration.sql` e `backend-php/migrations/20261207_training_methods.sql`.
- Testes `tests/personal/training-methods.test.ts`, `tests/personal/training-methods-api.test.ts` e `backend-php/tests/training-methods.php`.
- Este relatório.

Modificados: contratos `shared/workouts.ts`, agrupamento `shared/workout-groups.ts`, transições `shared/student-execution.ts`; persistência e execução em `server/workouts.ts` e `server/training-sessions.ts`; `prisma/schema.prisma`; `backend-php/bootstrap.php`, `src/App.php`, `src/Workouts.php` e `src/TrainingSessions.php`; editor/lista/janela, formulários preparados, detalhes do exercício, editor de séries, contador de séries, listas/prescrição/progresso do aluno e variantes de reordenação em `src/components/workouts`; testes de navegador; gerados PHP; documentação e catálogos de conhecimento.

Reutilizados: WorkoutEditor, WorkoutExerciseList, WorkoutWindow, WorkoutScreen, SeriesEditor, PrescriptionForm, ExerciseLibrary, ExerciseThumbnail, ExerciseVideo, PresetPicker, SortableExercises, ExerciseCheckbox, WorkoutGuidance, Field, Button, Dialog, Confirm, IconButton, provider de tema, sessões e infraestrutura de alarmes. Não foram adicionadas dependências nem uma segunda máquina de execução.

## Persistência, legado e execução

As colunas novas são JSON anulável: `WorkoutExercise.combination`, `WorkoutExercise.dropSet` e `User.editorPreferences`. Modelos e programas continuam usando seu armazenamento JSON. Validadores de grupo exigem configurações idênticas nos membros e quantidade de séries coerente. A configuração do método determina os intervalos ativos; parâmetros individuais anteriores continuam disponíveis ao desfazer a combinação.

Grupos antigos permanecem sem classificação automática. A conversão exige revisão; sincronização de séries é confirmada pelo profissional e não remove linhas. Copiar modelos preserva métodos, etapas e prescrições; alterações posteriores no catálogo não alteram cópias existentes. Autorização e controle de revisão permanecem no servidor. Hashes de progresso legado conservam a forma anterior quando não há método; métodos novos integram sua própria assinatura.

Na sessão do aluno, o servidor libera somente o próximo membro da série combinada. Bi-set e tri-set não iniciam descanso interno; circuito aplica o intervalo prescrito. O descanso do grupo ocorre entre séries completas, sem descanso final redundante. Drop-set persiste a etapa atual e só incrementa a série após todas as etapas. Contadores e cronômetros seguem as transições existentes de início, confirmação, pausa, retomada, cancelamento e desfazer. A recuperação usa o snapshot e os prazos existentes; não houve mudança nas integrações nativas de áudio/alarmes.

O histórico de carga continua por série; não há afirmação de medição de carga realizada em cada etapa individual de drop-set.

## Responsividade, dicas e avisos

Em larguras menores, membros são verticais; no desktop usam duas colunas e tri-sets podem usar três em telas maiores. A estratégia de arraste acompanha a grade; teclado e menus mantêm alternativas de reordenação. Capturas e asserções de ausência de overflow cobrem 320, 360, 390, 430, 768, 1024, 1280, 1440 e 1920 px nos dois temas.

Regras dinâmicas abrem somente por solicitação. O desktop usa popover ancorado; mobile usa folha inferior com área segura, conteúdo rolável e fechamento por botão, fundo, retorno ou gesto na alça. Dicas de configuração usam painel lateral recolhível no desktop e folha inferior no mobile. Preferências autenticadas persistem no banco e valem em outros dispositivos: dicas automáticas, resumos adicionais, sugestões e confirmações de sucesso. Erros e metadados essenciais permanecem visíveis.

Validações bloqueiam métodos com quantidades inválidas, intervalos incompatíveis, séries divergentes, etapas sem redução ou valores inválidos. Sincronização e adaptação de preset exigem confirmação. Falhas de rede são apresentadas e não são tratadas como sucesso. Confirmações locais de série indicam que o formulário ainda precisa ser salvo.

## Validação e limitações

- A execução final completa de `personal:test` passou com 274 testes em 45 arquivos. Os cenários novos verificam ordem, intervalos, idempotência, recuperação de etapa, bloqueio de conclusão antecipada, autorização e isolamento de preferências. A execução final direcionada do Playwright passou com 11 cenários, incluindo os dois temas, nove larguras, criação direta, edição, regras, comentários, presets, clonagem e arraste com mouse/toque.
- As verificações `typecheck`, `personal:typecheck`, build web e lint direcionado aos componentes novos passaram. O lint global continua com sete erros em arquivos não alterados pela tarefa, principalmente `set-state-in-effect`.
- `php:lint` validou 46 arquivos e o teste PHP puro de métodos passou. A primeira tentativa de `php:test` usou PHP 8.0.30 e parou por falta de `array_is_list`. A nova execução com `data/php83/php.exe` avançou até o teste legado da rota `/progress`, que espera 400 enquanto o backend retorna 409 e exige controles de sessão. A validação direcionada dos métodos em PHP 8.3/MySQL passou com 146 verificações HTTP em banco sintético, cobrindo os quatro métodos, ordem, descansos, recuperação de etapas, conclusão e preferências. A suíte PHP completa permanece sem aprovação.
- `php:build`, `php:package-check` e os oito testes de `php:package-test` passaram; o pacote contém 76 arquivos e foi conferido por extração e hashes.
- A matriz de contraste existente passou: 64 combinações AA, menor contraste textual 4,60:1.
- `docs:test`: 32 aprovados e duas falhas de criação de links simbólicos no Windows. `code:test`: 17 aprovados e três falhas, duas por links simbólicos e uma na asserção de proveniência Git. O teste novo de serialização e hash passou.
- Capturas sintéticas estão em `data/training-methods`, incluindo editor recolhido, grupo expandido, prescrição expandida, configuração, dicas, regras mobile e seleção. Não contêm dados reais de alunos.
- O teste de arraste passou com mouse e toque prolongado em navegador. O timeout inicial vinha do aviso de notificações sobreposto ao editor; o cenário passou a dispensar esse aviso antes de interagir. Android/iOS físicos, tela bloqueada e alarmes reais requerem validação em dispositivo.
- Os manifestos completos excederam 100 MiB. Somente sua formatação foi reduzida para um espaço de indentação em `scripts/knowledge/common.mjs`; conteúdo, coleções, IDs, evidências e hashes canônicos foram preservados. `knowledge/README.md` documenta o formato e um teste verifica a equivalência.

## Publicação

Push e deploy foram autorizados explicitamente pelo responsável após a solicitação inicial. A revisão `3c4758051dad02c8c55683df69d77042bda65fad` foi enviada à branch `feat/capacitor-mobile-platform` e publicada em `https://tapago.coletivopindorama.com.br`, com backend PHP/MySQL.

O atualizador exclusivo de CLI conferiu 76 arquivos, substituiu 16 e aplicou somente as três colunas opcionais `WorkoutExercise.combination`, `WorkoutExercise.dropSet` e `User.editorPreferences`. Antes da migração, criou e verificou backup privado dos arquivos, da configuração e do banco em `deploy-backups/current-3c47580-20261208-005403-fda11381`, dentro da pasta privada. O sufixo do backup usa UTC; a publicação ocorreu em 07/12/2026 no horário de São Paulo. Configuração, contas e sessões permaneceram iguais. Para rollback, restaurar somente os arquivos necessários, preservando as colunas aditivas e os dados atuais; não restaurar automaticamente o banco.

O atualizador removeu a si próprio e sua ausência foi confirmada na listagem remota. O cron temporário foi excluído; restou somente o cron de notificações preexistente. A conferência HTTPS validou 49 arquivos públicos: hashes dos arquivos e, para PNGs recomprimidos pela hospedagem, dimensões e pixels idênticos ao original. `/`, `/perfil`, `/entrar` e `/api/health` responderam 200; a saúde retornou `status: ok`. O endpoint de sessão sem autenticação retornou 401. Nenhuma conta real foi utilizada para testar alterações de treino em produção.

A suíte PHP completa e a validação física de alarmes permanecem limitações explícitas. As verificações documentais e de inventário passaram; a busca `knowledge:context` continuou impedida por `INVALID_EVIDENCE` ao comparar trecho documental com a fonte local, sem chamada de API paga.

## Correção da ficha do aluno em 08/12/2026

O responsável informou que o bi-set ainda apresentava dois marcadores. Grupos anteriores sem configuração de método mantinham intervalos individuais; a ficha também renderizava um contador por membro. A correção apresenta um único marcador para a rodada dos grupos sem intervalo interno. Um toque registra os membros em ordem; somente o último inicia o descanso. O intervalo vem da configuração do método ou, nos grupos existentes sem método, da linha correspondente do último exercício. A última rodada não gera descanso adicional. Circuitos com intervalo interno mantêm contadores individuais.

Os comandos continuam versionados e idempotentes, com armazenamento da requisição pendente e retomada dos membros ainda não registrados após falha ou recarga. Nenhuma prescrição existente é regravada. Os intervalos individuais ficam ocultos nos detalhes do aluno, e os nomes dos exercícios separados por ` + ` substituem o título de combinação legada. Os parâmetros individuais continuam disponíveis ao profissional para editar ou separar o grupo.

Validação: 276 testes passaram em 45 arquivos, incluindo regressões de execução, ordem, intervalo único e retomada parcial. Os 13 testes direcionados de domínio/API e o teste PHP puro passaram. A validação PHP 8.3/MySQL aprovou 156 verificações HTTP sintéticas, incluindo grupos anteriores sem método. Typechecks do aplicativo e servidor, lint dos componentes alterados e sintaxe PHP passaram. As suítes documentais e de inventário repetiram as limitações Windows já registradas. Os três cenários de navegador passaram juntos: grupo existente no tema claro com falha/recarga, bi-set configurado no tema escuro e regressão da execução individual com feedback e calendário. Os cenários antigos foram ajustados para abrir Treinos e consultar o calendário em Perfil, conforme a navegação atual. Capturas sintéticas estão em `data/training-methods/student-pair-light.png` e `student-pair-dark.png`. Build PHP, validação do pacote de 76 arquivos e oito testes de empacotamento passaram.

A revisão `b64162e830f356bd45c3238a80d1e1816cbd287c` foi enviada e publicada no mesmo subdomínio. O atualizador verificou 76 arquivos e substituiu quatro, sem nova migração. O backup privado `deploy-backups/current-b64162e-20261208-030804-e4684f98` foi conferido; configuração, contas e sessões permaneceram iguais. O atualizador se removeu e o cron temporário foi excluído, com ausência confirmada por listagem. A conferência HTTPS verificou os 49 arquivos públicos, com equivalência de pixels para PNGs recomprimidos, e respostas 200 de `/`, `/perfil`, `/entrar` e `/api/health`; a saúde retornou `status: ok`. Não foram alterados treinos de contas reais durante a validação remota.
