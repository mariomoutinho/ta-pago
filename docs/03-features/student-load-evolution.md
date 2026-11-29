---
{
  "id": "ta-pago.docs.03-features.student-load-evolution",
  "title": "Rotina, evolução e planilha de cargas do aluno",
  "status": "current",
  "owner": "mariomoutinho",
  "updated_at": "2026-11-29",
  "language": "pt-BR",
  "tags": [
    "03-features",
    "student",
    "workout"
  ],
  "indexable": true,
  "sources": [
    "src/app/treinos.tsx",
    "src/components/student/routine-details.tsx",
    "src/components/student/routine-banner.tsx",
    "src/components/student/execution-history.tsx",
    "src/components/student/load-evolution.tsx",
    "src/components/student/load-chart.tsx",
    "src/components/workouts/student-prescription.tsx",
    "src/components/workouts/student-progress.tsx",
    "src/components/workouts/workout-window.tsx",
    "src/components/workouts/feedbacks.tsx",
    "shared/load-evolution.ts",
    "shared/workouts.ts",
    "server/workouts.ts",
    "backend-php/src/Workouts.php",
    "backend-php/src/App.php",
    "prisma/migrations/20261129120000_workout_load_history/migration.sql",
    "backend-php/migrations/20261129_workout_load_history.sql",
    "tests/personal/load-evolution.test.ts",
    "tests/personal/browser/load-evolution.spec.ts",
    "src/components/student/workout-sessions.tsx",
    "shared/workout-sessions.ts",
    "shared/workout-execution.ts",
    "shared/student-execution.ts",
    "server/scenarios/ronaldo-abc.ts",
    "tests/personal/ronaldo-scenario.test.ts",
    "tests/personal/browser/ronaldo-abc.spec.ts",
    "prisma/migrations/20261129180000_workout_session_snapshot/migration.sql",
    "backend-php/migrations/20261129_workout_session_snapshot.sql",
    "docs/03-features/student-training-sessions.md",
    "server/training-sessions.ts",
    "backend-php/src/TrainingSessions.php"
  ],
  "repository": "mariomoutinho/ta-pago",
  "branch": "main",
  "commit_sha": "aaa87fefa966c6c358fc82d3fe3deb418203baeb",
  "version": "1.3.0",
  "authority": "code",
  "audience": [
    "developer",
    "student",
    "reviewer"
  ],
  "sensitivity": "internal",
  "supersedes": [],
  "related_documents": [
    "ta-pago.docs.03-features.personal-integration"
  ],
  "framework_version": "Expo 57",
  "domain": "teacher-student"
}
---

# Rotina, evolução e planilha de cargas do aluno

## Interface observada

`/treinos?rotina={planId}` apresenta o banner, cada treino e seu histórico de conclusões. O total usa todas as conclusões persistidas, independentemente do limite de 30 registros recentes incluídos no plano. A última execução usa a data de conclusão no fuso America/Sao_Paulo. Zero execuções apresenta Treino ainda não realizado; uma usa Executado 1 vez; mais de uma usa Executado X vezes. Acesso à tela e séries abandonadas não entram no total.

O card mantém Ver exercícios e oferece Evolução e Feedbacks lado a lado. Evolução abre Gráficos; Planilha permanece como aba da mesma página, sem botão independente no card. Feedbacks abre o histórico de sessões concluídas, inclusive sem comentário. Consultar e enviar feedback continua disponível na execução, em diálogo; o fluxo de conclusão por séries e o diálogo final existente permanecem. A atualização do calendário continua usando WorkoutCompletion.

As referências aprovadas orientam os cards, contornos, tipografia, botões vermelhos, abas, gráfico de linha e linhas de tabela. Cabeçalho, logo e navegação inferior são os anteriores. Halo e curva vermelha permanecem nos dois temas. O banner acompanha o tema dinamicamente: halteres escuros sobre grafite no escuro; imagem específica de halteres prateados sobre fundo branco, gradiente claro e textos escuros no claro. Não utiliza inversão de cores. Os tamanhos mínimos de toque e as quebras de nomes podem deixar componentes mais altos que as referências.

## Rotas e estado

As visualizações reutilizam a rota Expo `/treinos`:

| Parâmetros | Tela |
| --- | --- |
| `rotina={planId}` | Minha rotina |
| `rotina={planId}&treino={workoutId}` | Execução dos exercícios |
| `rotina={planId}&treino={workoutId}&cargas=graficos` | Evolução de cargas |
| `rotina={planId}&treino={workoutId}&cargas=planilha` | Planilha de cargas |
| `rotina={planId}&treino={workoutId}&feedbacks=1` | Feedbacks do treino |

As abas substituem apenas o parâmetro cargas, preservando treino, exercício e período no componente compartilhado. A seta retorna à rotina. Trocar de treino remonta a visualização para não mostrar temporariamente o histórico do treino anterior.

`GET /api/me/workouts/{workoutId}/load-history` consulta um treino publicado e ativo/arquivado da conta autenticada. O servidor verifica treino, plano e Student.accountId; não aceita um identificador de aluno enviado pelo cliente. Professores recebem 403 nessa rota; outro aluno e treino inexistente recebem 404. Os pontos vêm exclusivamente das conclusões desse treino.

## Persistência e regra de cargas

A coluna aditiva WorkoutCompletion.loads guarda um snapshot JSON imutável. Cada entrada contém prescriptionId, exerciseId, nome, modalidade e carga em kg. A migração não remove dados nem cria cargas para sessões antigas: registros anteriores recebem uma lista vazia. O modelo anterior de studentLoads permanece, mas seu último valor não é suficiente para reconstruir sessões antigas.

O aluno informa ou confirma a carga ao sair do campo. O servidor salva a data local e a assinatura da prescrição com os valores. Ao marcar uma série, captura a carga confirmada naquele dia para a linha correspondente. Se houver descanso, a série e sua amostra ficam pendentes até terminar ou pular o intervalo; cancelar não acrescenta amostras. Uma carga meramente prescrita não vira uma carga executada. Enquanto a gravação da carga está pendente, o registro de série aguarda. Modalidades sem carga não apresentam campo de kg e não aparecem no seletor de gráficos; permanecem na planilha com ausência de registros. Consulte [execução, pausa, retomada e reversão das séries](student-rest-controls.md).

Para prescrições com linhas de séries, o restSeconds da linha continua sendo o descanso entre séries. O restSeconds do item, quando informado, é a transição após concluir todas as suas séries. Se ausente, mantém o descanso da linha como fallback para compatibilidade. O último exercício pendente não inicia descanso de transição. O contador e a persistência do cronômetro são os existentes.

As amostras ficam no progresso corrente. A confirmação de uma série acrescenta sua amostra; desfazer uma série retira a amostra correspondente. Na conclusão, `completionLoads` escolhe a maior carga válida entre as séries efetivamente realizadas de cada prescrição/modalidade. A regra é centralizada em `shared/load-evolution.ts`; o PHP implementa a mesma regra no backend. Repetições/carga e repetições/carga/tempo têm históricos separados. Corrida, inclinação, alongamentos sem carga e modalidades sem kg não são misturados. Carga zero e decimais são válidos; ausência é null, nunca zero presumido.

O histórico associa os IDs reais da prescrição e do exercício, não seus nomes. Atualizar a carga atual não reescreve snapshots concluídos. Trocar o exercício ou a modalidade não associa indevidamente os registros antigos ao novo contexto; snapshots anteriores permanecem armazenados. A unicidade existente por treino/dia continua em vigor, e repetir o POST de conclusão não altera o snapshot nem duplica a sessão. Não foi criada uma segunda forma de concluir o treino.

## Cálculos e apresentação

Os gráficos mostram os pontos registrados nas datas reais, espaçados pelo tempo, sem interpolar dias ausentes. Um único ponto não recebe uma linha fictícia. O aluno pode selecionar um ponto por toque/teclado para ler data e carga. SVG reutiliza a dependência existente, sem nova biblioteca.

30 dias inclui hoje e os 29 dias anteriores; 90 dias inclui hoje e os 89 anteriores, usando a data local do aplicativo. Tudo considera o histórico disponível. Carga inicial e atual são os extremos válidos do período. Evolução é `(atual - inicial) / inicial * 100`; exige pelo menos dois registros e carga inicial maior que zero. Ausência, um registro ou base zero apresentam travessão e explicação; não viram 0%.

A planilha compara as duas últimas execuções com carga válida de cada exercício/modalidade, em todo o histórico, independentemente do filtro do gráfico. Antes é a penúltima, Atual é a última e Variação é atual menos anterior. Aumento usa +, redução usa −, manutenção usa 0; histórico insuficiente usa travessão. Expandir a linha apresenta cada data, carga e diferença para o registro anterior. Último registro usa a data válida mais recente entre os exercícios apresentados.

## Migrações e verificação

Para o Express local, executar `npx prisma generate` e `npx prisma migrate deploy` antes de reiniciar o servidor. Para uma instalação PHP/MySQL existente, aplicar a migração versionada `backend-php/migrations/20261129_workout_load_history.sql` uma única vez no banco correspondente, com backup. `php:generate` atualiza o esquema de instalação nova e os modelos do PHP; não migra uma base existente. Esta tarefa não publica nem altera uma hospedagem remota.

Os testes automatizados usam bancos isolados e dados sintéticos. O seed ABC é uma operação separada e explicitamente autorizada para um perfil local de testes. Cobrem amostras e undo, percentuais, variação absoluta, zero, decimais, períodos, migração preservando registros, isolamento de contas e sessões, snapshot imutável e contagem acima de 30 conclusões. O cenário Playwright cobre navegação, abas, seletor, pontos, conclusão, feedback, calendário, temas e capturas das três telas em 390 × 844. As seis capturas ficam em `data/load-evolution-{routine,chart,sheet}-{dark,light}.png`, fora do corpus versionado.

A integração PHP completa requer PHP compatível com as funções existentes do projeto e MySQL de teste. O ambiente local identificado tem PHP 8.0.30 e falha em array_is_list antes de executar essa suíte; sua sintaxe pode ser validada por php:lint, mas isso não substitui o ensaio integrado. Aparelhos físicos não foram validados.

Validação anterior, antes da correção ABC de 29/11/2026: a suíte Personal aprovou 167 de 169 testes; as duas falhas restantes eram a invocação de Prisma no teste de importação do Windows e a contagem antiga na busca de exercícios. Os sete testes de cargas e quatro cenários de navegador de regressão passaram. O cenário das três telas verificou preservação do exercício entre abas, teclado, períodos vazios, zero, erro/nova tentativa, carregamento, nomes longos, rotina vazia/múltipla e seis larguras. Tipos do app/servidor, build web, lint dos novos componentes e sintaxe PHP passaram. O lint global registrava 30 erros e 21 avisos. As suítes documentais/inventário mantinham cinco falhas anteriores de links simbólicos/proveniência. CI remota não foi executada.

Na comparação visual, foram preservados cabeçalhos, banner com iluminação vermelha, card compacto de histórico, ação principal, ações secundárias lado a lado, abas vermelhas, linha com área translúcida e indicadores, e tabela em linhas arredondadas. Controles de pelo menos 44 px e nomes extensos podem aumentar a altura em relação às referências; telas pequenas mantêm rolagem vertical, sem sobreposição da navegação inferior.

## Feedbacks por sessão e compatibilidade histórica

`GET /api/me/workouts/{workoutId}/sessions` usa a mesma autorização por conta/treino da evolução, retornando todas as conclusões em ordem decrescente de data, sem o limite de 30 do resumo da rotina. Cada conclusão inclui comentários ligados explicitamente ao seu completionId. Comentários antigos sem esse vínculo não são associados por aproximação de datas. Sessões sem comentário apresentam “O aluno não deixou um comentário.”

A coluna anulável WorkoutCompletion.sessionSnapshot guarda nomes e IDs dos exercícios, séries realizadas, cargas, repetições opcionais informadas pelo aluno e faixa prescrita. A finalização da TrainingSession gera esse snapshot no servidor e não sobrescreve conclusões existentes. Repetições não informadas permanecem null. Sessões novas possuem início, conclusão e duração; registros antigos não recebem horários inventados. Consulte [sessões e calendário](student-training-sessions.md) para o ciclo explícito, múltiplas execuções no mesmo dia, fotografias privadas e sequência inteligente.

Conclusões antigas continuam com snapshot null; a expansão informa que os detalhes não foram registrados e apresenta somente cargas históricas existentes. Não reconstrói séries a partir da prescrição atual. Aplicar também `prisma/migrations/20261129180000_workout_session_snapshot/migration.sql` no Express ou `backend-php/migrations/20261129_workout_session_snapshot.sql` no MySQL antes de usar esta versão. A migração local foi aplicada com backup; nenhuma instalação remota foi alterada.

## Cenário ABC reutilizável

`server/scenarios/ronaldo-abc.ts` exporta seedRonaldo para testes isolados e oferece a CLI `npm run personal:seed:ronaldo`. Exige nome Ronaldo, accountId explicitamente esperado, conta student e vínculo ativo. A CLI recusa NODE_ENV=production, URLs não SQLite e arquivos fora de data/. Faz backup consistente com VACUUM INTO antes de escrever. A identificação combina IDs determinísticos com marcador de cenário; não cria conta de aluno e não altera os planos anteriores ou outros alunos. Reutiliza exercícios da biblioteca do professor pelo nome normalizado/aliases explícitos; cria apenas os faltantes.

Após confirmar explicitamente que o alvo é um perfil de testes no ambiente local:

```powershell
npm run personal:seed:ronaldo -- --student ID_DO_ALUNO --account ID_DA_CONTA --confirm-test-profile
```

Remoção exclusiva dos registros simulados:

```powershell
npm run personal:seed:ronaldo -- --student ID_DO_ALUNO --account ID_DA_CONTA --confirm-test-profile --remove
```

A remoção identifica cada sessão pelo ID calculado para treino/data e remove seus feedbacks gerados. Se o usuário executou sessões adicionais nesse plano pelo aplicativo, preserva essas sessões e mantém o plano/prescrições. Exercícios criados pelo seed só são removidos se não tiverem mais referências. Execuções repetidas no mesmo período não duplicam ou sobrescrevem sessões. O seed nunca integra build, inicialização ou uso normal.

Hipertrofia — Treinamento ABC tem nível intermediário, frequência de três sessões semanais, treinos A (costas/bíceps/abdômen), B (peito/tríceps/ombros) e C (membros inferiores). Cada um possui quatro mobilidades iniciais em uma combinação, uma rodada de dez repetições sem carga/descanso, mais sete exercícios principais com três séries de 8–12 e 60 segundos entre séries. Transições usam 60/90 segundos conforme a tabela da tarefa e zero no último exercício. Abdominal reverso usa peso corporal sem carga externa.

O gerador considera 26 semanas, segunda/quarta/sexta, com faltas determinísticas e mudanças ocasionais para o dia seguinte, sem datas futuras. Gera platôs, deloads, recuperação, decimais, manutenção e diferenças entre séries. Armazena as repetições fictícias efetivamente simuladas (8–12), cargas por série e o agregado pela mesma completionLoads do aplicativo, sem alterar a regra de maior carga. Não simula duração, pois ela ainda não é registrada pelo produto.

Resultado local em 29/11/2026, após autorização do proprietário do perfil:

| Treino | Sessões | Cargas por exercício/sessão | Séries | Feedbacks | Período |
| --- | ---: | ---: | ---: | ---: | --- |
| A | 22 | 132 | 550 | 15 | 01/06–23/11/2026 |
| B | 22 | 154 | 550 | 14 | 03/06–25/11/2026 |
| C | 23 | 161 | 575 | 15 | 05/06–27/11/2026 |
| Total | 67 | 447 | 1.675 | 44 | 01/06–27/11/2026 |

Adesão de 67/78 = 85,9%; 23 sessões sem comentários. Os totais acima são exclusivamente dos dados adicionados: registros anteriores do aluno continuam no calendário e nos demais planos. Carga indicada em máquina, por halter, ou total adicionado à barra/Smith é esclarecida na prescrição de teste. Nenhum dado fictício fica somente no frontend.

## Verificação do cenário ABC

ronaldo-scenario.test.ts verifica identificação do alvo, idempotência, contagens, combinações, datas, ausência de comentários, autorização 401/403/404, imutabilidade do snapshot, remoção seletiva e preservação de sessões adicionais e outros perfis. workout-execution.test.ts e load-evolution.test.ts mantêm as regressões de execução/cargas. A suíte Personal nesta revisão aprovou 170 de 172 testes; as duas falhas anteriores de importação no Windows e filtro da biblioteca permanecem. Tipos do app/servidor, lint dos arquivos da mudança, build web e sintaxe PHP passaram; lint global mantém 30 erros e 21 avisos anteriores.

O teste Playwright ronaldo-abc.spec.ts usa por padrão banco descartável, executa as 25 séries, verifica mobilidade sem pausa, descanso de 60/90 segundos, conclusão/feedback e calendário. RONALDO_LOCAL_REVIEW=1 consulta o cenário autorizado no localhost:3003; cria apenas uma sessão temporária de autenticação removida ao final, sem alterar senha nem realizar treinos. Não deve ser usado em produção.

Capturas locais revisadas: data/ronaldo-abc-{routine,chart,sheet,feedbacks}-{dark,light}.png, data/ronaldo-abc-mobility.png e data/ronaldo-abc-calendar.png. São dez imagens fora do corpus e do Git. A rotina usa viewport de 390 × 1600 para mostrar A/B/C; as demais usam 390 × 1200 com rolagem. O aplicativo mantém navegação inferior visível e a comparação preserva a identidade original. CI remota e aparelhos físicos não foram verificados.
