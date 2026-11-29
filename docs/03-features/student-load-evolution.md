---
{
  "id": "ta-pago.docs.03-features.student-load-evolution",
  "title": "Rotina, evolução e planilha de cargas do aluno",
  "status": "current",
  "owner": "mariomoutinho",
  "updated_at": "2026-11-29",
  "language": "pt-BR",
  "tags": ["03-features", "student", "workout"],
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
    "tests/personal/browser/load-evolution.spec.ts"
  ],
  "repository": "mariomoutinho/ta-pago",
  "branch": "main",
  "commit_sha": "aaa87fefa966c6c358fc82d3fe3deb418203baeb",
  "version": "1.0.0",
  "authority": "code",
  "audience": ["developer", "student", "reviewer"],
  "sensitivity": "internal",
  "supersedes": [],
  "related_documents": ["ta-pago.docs.03-features.personal-integration"],
  "framework_version": "Expo 57",
  "domain": "teacher-student"
}
---

# Rotina, evolução e planilha de cargas do aluno

## Interface observada

`/treinos?rotina={planId}` apresenta o banner, cada treino e seu histórico de conclusões. O total usa todas as conclusões persistidas, independentemente do limite de 30 registros recentes incluídos no plano. A última execução usa a data de conclusão no fuso America/Sao_Paulo. Zero execuções apresenta Treino ainda não realizado; uma usa Executado 1 vez; mais de uma usa Executado X vezes. Acesso à tela e séries abandonadas não entram no total.

O card mantém Ver exercícios e oferece Evolução e Planilha lado a lado. Os três botões anteriores de feedback/conclusão saem somente desse card. Consultar e enviar feedback continua na execução dos exercícios, em diálogo; o fluxo de conclusão por séries e o diálogo final existente permanecem. A atualização do calendário continua usando WorkoutCompletion.

As referências aprovadas orientam os cards, contornos, tipografia, botões vermelhos, abas, gráfico de linha e linhas de tabela. O cabeçalho, a logo e a navegação inferior são os anteriores. O halo vermelho permanece nos dois temas. Conforme o briefing desta entrega, o banner da rotina usa a composição escura nos dois temas; cards de evolução/planilha e demais superfícies acompanham o tema. Os tamanhos mínimos de toque e as quebras de nomes podem deixar componentes mais altos que os exemplos de referência.

## Rotas e estado

As três telas reutilizam a rota Expo `/treinos`:

| Parâmetros | Tela |
| --- | --- |
| `rotina={planId}` | Minha rotina |
| `rotina={planId}&treino={workoutId}` | Execução dos exercícios |
| `rotina={planId}&treino={workoutId}&cargas=graficos` | Evolução de cargas |
| `rotina={planId}&treino={workoutId}&cargas=planilha` | Planilha de cargas |

As abas substituem apenas o parâmetro cargas, preservando treino, exercício e período no componente compartilhado. A seta retorna à rotina. Trocar de treino remonta a visualização para não mostrar temporariamente o histórico do treino anterior.

`GET /api/me/workouts/{workoutId}/load-history` consulta um treino publicado e ativo/arquivado da conta autenticada. O servidor verifica treino, plano e Student.accountId; não aceita um identificador de aluno enviado pelo cliente. Professores recebem 403 nessa rota; outro aluno e treino inexistente recebem 404. Os pontos vêm exclusivamente das conclusões desse treino.

## Persistência e regra de cargas

A coluna aditiva WorkoutCompletion.loads guarda um snapshot JSON imutável. Cada entrada contém prescriptionId, exerciseId, nome, modalidade e carga em kg. A migração não remove dados nem cria cargas para sessões antigas: registros anteriores recebem uma lista vazia. O modelo anterior de studentLoads permanece, mas seu último valor não é suficiente para reconstruir sessões antigas.

O aluno informa ou confirma a carga ao sair do campo. O servidor salva a data local e a assinatura da prescrição com os valores. Ao registrar uma série, o servidor captura a carga confirmada naquele dia para a linha correspondente; uma carga meramente prescrita não vira uma carga executada. Enquanto a gravação da carga está pendente, o registro de série aguarda. Nenhum intervalo ou cálculo de contagem de séries foi alterado.

As amostras ficam no progresso corrente. A confirmação de uma série acrescenta sua amostra; desfazer uma série retira a amostra correspondente. Na conclusão, `completionLoads` escolhe a maior carga válida entre as séries efetivamente realizadas de cada prescrição/modalidade. A regra é centralizada em `shared/load-evolution.ts`; o PHP implementa a mesma regra no backend. Repetições/carga e repetições/carga/tempo têm históricos separados. Corrida, inclinação, alongamentos sem carga e modalidades sem kg não são misturados. Carga zero e decimais são válidos; ausência é null, nunca zero presumido.

O histórico associa os IDs reais da prescrição e do exercício, não seus nomes. Atualizar a carga atual não reescreve snapshots concluídos. Trocar o exercício ou a modalidade não associa indevidamente os registros antigos ao novo contexto; snapshots anteriores permanecem armazenados. A unicidade existente por treino/dia continua em vigor, e repetir o POST de conclusão não altera o snapshot nem duplica a sessão. Não foi criada uma segunda forma de concluir o treino.

## Cálculos e apresentação

Os gráficos mostram os pontos registrados nas datas reais, espaçados pelo tempo, sem interpolar dias ausentes. Um único ponto não recebe uma linha fictícia. O aluno pode selecionar um ponto por toque/teclado para ler data e carga. SVG reutiliza a dependência existente, sem nova biblioteca.

30 dias inclui hoje e os 29 dias anteriores; 90 dias inclui hoje e os 89 anteriores, usando a data local do aplicativo. Tudo considera o histórico disponível. Carga inicial e atual são os extremos válidos do período. Evolução é `(atual - inicial) / inicial * 100`; exige pelo menos dois registros e carga inicial maior que zero. Ausência, um registro ou base zero apresentam travessão e explicação; não viram 0%.

A planilha compara as duas últimas execuções com carga válida de cada exercício/modalidade, em todo o histórico, independentemente do filtro do gráfico. Antes é a penúltima, Atual é a última e Variação é atual menos anterior. Aumento usa +, redução usa −, manutenção usa 0; histórico insuficiente usa travessão. Expandir a linha apresenta cada data, carga e diferença para o registro anterior. Último registro usa a data válida mais recente entre os exercícios apresentados.

## Migrações e verificação

Para o Express local, executar `npx prisma generate` e `npx prisma migrate deploy` antes de reiniciar o servidor. Para uma instalação PHP/MySQL existente, aplicar a migração versionada `backend-php/migrations/20261129_workout_load_history.sql` uma única vez no banco correspondente, com backup. `php:generate` atualiza o esquema de instalação nova e os modelos do PHP; não migra uma base existente. Esta tarefa não publica nem altera uma hospedagem remota.

Os testes usam bancos isolados e dados sintéticos, nunca preenchem a aplicação real com exemplos. Cobrem amostras e undo, percentuais, variação absoluta, zero, decimais, períodos, migração preservando registros, isolamento de contas e sessões, snapshot imutável e contagem acima de 30 conclusões. O cenário Playwright cobre navegação, abas, seletor, pontos, conclusão, feedback, calendário, temas e capturas das três telas em 390 × 844. As seis capturas ficam em `data/load-evolution-{routine,chart,sheet}-{dark,light}.png`, fora do corpus versionado.

A integração PHP completa requer PHP compatível com as funções existentes do projeto e MySQL de teste. O ambiente local identificado tem PHP 8.0.30 e falha em array_is_list antes de executar essa suíte; sua sintaxe pode ser validada por php:lint, mas isso não substitui o ensaio integrado. Aparelhos físicos não foram validados.

Validação desta entrega em 29/11/2026: a suíte Personal aprovou 167 de 169 testes; as duas falhas restantes são a invocação de Prisma no teste de importação do Windows e a contagem antiga na busca de exercícios. Os sete testes novos de cargas passaram. Os quatro cenários de navegador de regressão passaram; o cenário das três telas também verificou preservação do exercício entre abas, teclado, períodos vazios, zero, erro/nova tentativa, carregamento, nomes longos, rotina vazia/múltipla e as seis larguras solicitadas. Tipos do app/servidor, build web, lint dos novos componentes e sintaxe PHP passaram. O lint global registra 30 erros e 21 avisos; o hook de progresso já tinha cinco erros e três avisos antes desta mudança e manteve essas quantidades. As suítes documentais/inventário mantêm as cinco falhas anteriores de links simbólicos/proveniência. CI remota não foi executada.

Na comparação visual, foram preservados a composição dos três cabeçalhos, banner com iluminação vermelha, card compacto de histórico, ação principal, botões Evolução/Planilha lado a lado, abas vermelhas, linha com área translúcida e indicadores, e tabela em linhas arredondadas. Valores/datas das capturas são de fixtures do banco isolado e não reproduzem artificialmente os números das imagens aprovadas. Controles de pelo menos 44 px e nomes extensos podem aumentar a altura em relação às referências; telas pequenas mantêm rolagem vertical, sem sobreposição da navegação inferior.
