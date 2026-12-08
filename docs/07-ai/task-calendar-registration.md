---
{
  "id": "ta-pago.docs.07-ai.task-calendar-registration",
  "title": "Entrega do registro prático de treinos retroativos",
  "status": "current",
  "owner": "mariomoutinho",
  "updated_at": "2026-12-08",
  "language": "pt-BR",
  "tags": ["07-ai", "calendar", "testing"],
  "indexable": false,
  "sources": ["src/components/social/create-post.tsx", "src/components/student/register-activity.tsx", "tests/personal/browser/calendar-workout.spec.ts", "tests/personal/calendar-workout.test.ts", "docs/03-features/calendar-workout-registration.md"],
  "repository": "mariomoutinho/ta-pago",
  "branch": "main",
  "commit_sha": "aaa87fefa966c6c358fc82d3fe3deb418203baeb",
  "version": "1.5.0",
  "authority": "code",
  "audience": ["developer", "reviewer"],
  "sensitivity": "internal",
  "supersedes": [],
  "related_documents": ["ta-pago.docs.03-features.calendar-workout-registration"],
  "framework_version": "Expo 57",
  "domain": "product"
}
---

# Entrega do registro prático de treinos retroativos

## Escopo e resultado

O responsável pediu uma forma direta de registrar na data correta um treino realizado e esquecido, escolhendo o treino da rotina em vez de depender de uma sessão anterior. O backend já oferecia o contrato `completedWorkout`; a opção estava misturada à seleção de atividades do histórico. A alteração torna essa opção inicial no formulário do calendário, com três escolhas explícitas: Treino da minha rotina, Outra atividade e Atividade já registrada.

O trabalho começou na branch `feat/capacitor-mobile-platform`, revisão `7413c3d3351acec694296b096f522f0fccd588ae`. Os metadados seguem a origem documental real declarada em `knowledge/config.json`.

O aluno escolhe treino, data, horário e duração antes das opções de compartilhamento. Fotografias e descrição permanecem opcionais. A confirmação de treino exige uma escolha válida. O calendário inicia com a data selecionada, que continua editável. A opção de histórico reutiliza a sessão existente e preserva sua data. Compartilhar no feed continua opcional e desativado no calendário por padrão.

Não há alteração de banco nem de contrato da API. A conclusão retroativa utiliza os validadores, a transação, a autorização, a prevenção de duplicatas e o reprocessamento da sequência já existentes. Nenhum dado de carga ou execução é inventado. As alterações preexistentes nos wrappers Gradle e os arquivos pessoais não rastreados foram preservados e excluídos da entrega.

## Evidências de validação

- Três testes da API de registro de treinos passaram: retroatividade, isolamento, futuro, idempotência, duplicatas, rollback e sequência histórica.
- Oito cenários Playwright passaram juntos nos dois temas: registro de treino sem conclusão anterior, escolha de outra data, horário, duração, salvamento privado, publicação, reutilização do histórico sem duplicar conclusão, ausência de rotina, outras atividades, fotos, preservação de rascunho e calendário brasileiro. A interface foi conferida em 320, 390 e 1280 px.
- Typecheck, lint do componente, build web, build PHP, validação dos 76 arquivos do pacote e oito testes de empacotamento passaram.
- As suítes `docs:test` e `code:test` repetiram falhas já existentes de links simbólicos e proveniência Git no Windows. A busca `knowledge:context` permaneceu com `INVALID_EVIDENCE` documental. Não houve uso do modo de API pago.
- Capturas sintéticas: `data/retroactive-registration-light.png` e `data/retroactive-registration-dark.png`. Nenhum registro de aluno real foi usado nos testes.

## Publicação

A correção seguinte libera a data em Editar atividade para treinos vinculados à rotina. A revisão inicial é `ce2a3bf`; a branch e as alterações preexistentes permanecem as mesmas. O seletor existente foi reutilizado, o contrato recebeu localDate opcional e Express/PHP sincronizam sessão, conclusão, sequência e publicações vinculadas na mesma transação. Não há migração. A data da atividade muda sem reescrever o instante de criação da postagem, as cargas, as séries, as fotografias ou os IDs.

A revisão `19e13a34ccaa739f4511972edbc7f729b72cb4fa` foi enviada à branch atual e publicada no subdomínio existente. O atualizador conferiu 76 arquivos, substituiu quatro e verificou o backup privado `deploy-backups/current-19e13a3-20261208-035603-8ace4f92`. Não houve migração. Configuração, contas e sessões existentes foram preservadas. O auxiliar removeu a si próprio e o cron temporário foi excluído, preservando o cron de notificações. A conferência HTTPS validou os 49 arquivos públicos, as quatro rotas com resposta 200, a exigência de sessão com 401 e o bloqueio público do auxiliar com 403. Nenhuma atividade de conta real foi criada para essa conferência.

A correção de data passou nos 287 testes das 46 suítes do aplicativo, em 213 verificações PHP/MySQL e nos seis cenários relevantes de navegador, somando categorias, registro livre e correção de rotina nos dois temas. A edição foi conferida até reabrir a sessão no novo dia e visualizar a data corrigida no feed. Typecheck do aplicativo e servidor, lint, build web/PHP, 46 arquivos PHP e oito testes de empacotamento passaram. docs:validate, code:check e knowledge:check passaram. docs:test repetiu duas falhas de links simbólicos; code:test repetiu três falhas de permissões/proveniência já existentes no Windows. A busca local permaneceu com INVALID_EVIDENCE documental. Capturas sintéticas da edição: data/edit-workout-date-light.png e data/edit-workout-date-dark.png.

A extensão de categorias opcionais e personalizadas inclui Musculação no registro livre, preserva o nome da atividade ao trocar a categoria e reaproveita categorias recentes da própria conta. Os contratos compartilhados e o contrato PHP gerado foram atualizados sem migração de banco. Passaram os 285 testes das 46 suítes Express, 196 verificações PHP/MySQL e 12 cenários de navegador nos dois temas, incluindo edição e fotografias. Typecheck do aplicativo e servidor, lint dos componentes, sintaxe dos 46 arquivos PHP, build de produção, validação dos 76 arquivos e oito testes de empacotamento passaram. As suítes auxiliares docs:test e code:test continuam com as falhas conhecidas de links simbólicos e proveniência no Windows.

A revisão `75eae4cd70cfc70d62b0de402d242dcba45d50e5` foi enviada à branch atual e publicada no mesmo subdomínio. O atualizador verificou 76 arquivos e substituiu dez, com backup privado verificado em `deploy-backups/current-75eae4c-20261208-034203-1867aa9f`, sem migração. Configuração, contas e sessões foram preservadas. O auxiliar foi removido e seu cron temporário excluído. A conferência HTTPS validou os 49 arquivos públicos, as quatro rotas com resposta 200, a exigência de sessão com 401 e o bloqueio público do auxiliar com 403. Os recibos abaixo descrevem a entrega anterior do formulário de rotina.

Push e deploy no subdomínio existente seguiram a autorização persistente da sessão. A revisão `87ea1fd2daba11e92edc5c196c60e0fe916a16d7` foi enviada à branch atual e publicada em `https://tapago.coletivopindorama.com.br`.

O atualizador verificou 76 arquivos e substituiu dois arquivos da interface, sem alteração de esquema ou backend. O backup privado `deploy-backups/current-87ea1fd-20261208-032303-e4920a17` foi verificado. Configuração, contas e sessões existentes permaneceram iguais. O atualizador removeu a si próprio e o cron temporário foi excluído; as listagens remotas confirmaram a limpeza e a preservação do cron de notificações.

A conferência HTTPS verificou os 49 arquivos públicos por hash ou equivalência de pixels para PNGs recomprimidos pela hospedagem. `/`, `/perfil`, `/entrar` e `/api/health` responderam 200; a API retornou `status: ok`. O endpoint de sessão sem autenticação retornou 401. Nenhuma atividade de conta real foi criada durante as verificações remotas. Em rollback, restaurar somente os arquivos necessários do backup, preservando os dados atuais.
