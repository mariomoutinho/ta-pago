---
{
  "id": "ta-pago.docs.07-ai.task-students-roster-redesign",
  "title": "Redesign da carteira de alunos e métricas coletivas",
  "status": "current",
  "owner": "mariomoutinho",
  "updated_at": "2026-12-09",
  "language": "pt-BR",
  "tags": ["07-ai", "students", "dashboard"],
  "indexable": false,
  "sources": ["src/app/alunos/index.tsx", "shared/student-roster.ts", "server/attendance-batch.ts", "backend-php/src/Attendance.php", "tests/personal/browser/students-roster.spec.ts"],
  "repository": "mariomoutinho/ta-pago",
  "branch": "main",
  "commit_sha": "aaa87fefa966c6c358fc82d3fe3deb418203baeb",
  "version": "1.0.0",
  "authority": "code",
  "audience": ["developer", "reviewer"],
  "sensitivity": "internal",
  "supersedes": [],
  "related_documents": ["ta-pago.docs.03-features.teacher-student-monitoring", "ta-pago.docs.design-system"],
  "framework_version": "Expo 57; PHP 8.3",
  "domain": "teacher-student"
}
---

# Redesign da carteira de alunos e métricas coletivas

## Objetivo e estado inicial

Implementar o briefing e a referência visual enviados em 09/12/2026 na rota existente /alunos, com indicadores reais e consistência com o dashboard individual. Estado inicial: branch feat/capacitor-mobile-platform, HEAD 2f251f0, remoto mariomoutinho/ta-pago. Alterações preexistentes em .vscode/settings.json, nos dois wrappers Gradle e arquivos pessoais/APKs foram preservadas fora da tarefa. AGENTS, contratos de agentes, README, package.json, design system, paleta e documentação Expo 57 foram consultados. A busca knowledge:context retornou INVALID_EVIDENCE preexistente; a análise foi feita diretamente nos arquivos, sem inferir comportamento do manifesto defeituoso.

## Auditoria e decisões

A página anterior tinha maxWidth 900, filtros em quatro botões, cadastro centralizado e linhas sem métricas. O endpoint tradicional retorna fichas do professor com vínculo não encerrado; administrador conserva o mesmo escopo. O calendário individual já usa sessões concluídas, conclusões legadas sem sessionId e, para fichas sem conta, registros manuais realizados. O Link de Cadastro, o formulário e a comunicação de acesso já existem e são reutilizados.

O layout passa a preencher a largura profissional sem modificar o menu global. StudentsHeader contém título, curva e quatro filtros/indicadores. StudentsTable alterna tabela e lista compacta pela largura medida; StudentStatusBadge usa tokens semânticos. StudioAction, IconButton, SocialSelect, StudentForm, Dialog e a proteção de avatares existentes foram reaproveitados. Nenhuma dependência ou cor institucional foi introduzida.

O estado de status é único entre cards e seletor. Busca e ordenação ficam no cliente porque o endpoint retorna o resumo completo da carteira autorizada, sem corte silencioso; a paginação de 25 linhas é aplicada depois. Nulos ficam no final e empates usam nome/ID. O menu tem somente ações reais; edição de dados e situação reaproveita o formulário validado, e avaliações/vínculo usam a rota individual com seção inicial validada. Operações destrutivas não foram acrescentadas.

## Cálculos e desempenho

server/attendance-batch.ts e backend-php/src/Attendance.php centralizam a agregação usada pelos calendários individuais e pela carteira. São até seis consultas agregadas parametrizadas, independentemente do número de alunos, além da listagem, dos avatares em lote e da autenticação normal. As consultas de datas são limitadas ao mês/janela de 28 dias; MAX obtém o último treino histórico sem baixar todo o histórico. Não há chamadas de métricas por linha.

Mensal soma sessões, dias conta datas distintas, média divide as conclusões de 28 dias por quatro, e último treino ignora datas futuras. O mês e o dia de referência vêm de America/Sao_Paulo. A API mantém precisão do cálculo; lista e dashboard individual apresentam no máximo uma casa decimal pelo mesmo formatador de shared/student-calendar.ts. Conta vinculada não duplica o WorkoutCompletion espelhado da sessão. Status cadastral não depende de frequência. Não houve alteração de schema, migração nem gravação de dados reais.

## Responsividade, segurança e estados

Conteúdo com pelo menos 940 px mostra tabela; larguras menores mostram lista compacta com ordenação. Indicadores usam quatro colunas a partir de 780 px e duas abaixo disso. Foram previstas as dez larguras do briefing e ambos os temas. Filtros têm estado pressionado, cabeçalhos têm aria-sort, nomes e ações são operáveis por teclado e foco usa focusRing. Não há animação decorativa permanente.

O endpoint opt-in /students?overview=1 conserva o retorno anterior de /students. Dados são privados/no-store. Fichas alheias e vínculos encerrados não entram nos indicadores. Erro inicial usa travessões e nova tentativa; dados anteriores são preservados em recargas com falha. Cadastro e edição atualizam a carteira, assim como recuperar foco/atividade. A consulta de cadastros recebidos mantém seu mecanismo anterior.

## Evidências e entrega

Arquivos da interface: src/app/alunos/index.tsx, src/components/personal/students-header.tsx, students-table.tsx, student-status-badge.tsx e profile.tsx. O último recebe somente a seção inicial validada para as ações de avaliações e vínculo. student-overview-dashboard.tsx passa a usar o formatador compartilhado da média, sem alteração estrutural. Componentes antigos e a navegação global foram preservados.

Arquivos de dados: shared/student-roster.ts e student-calendar.ts; server/app.ts, attendance-batch.ts e attendance-calendar.ts; backend-php/bootstrap.php, src/Attendance.php, Students.php e TrainingSessions.php. Testes: tests/personal/student-dashboard.test.ts, browser/students-roster.spec.ts, browser/student-dashboard.spec.ts, browser/app.spec.ts e backend-php/tests/student-dashboard.php. Documentação: este relatório, docs/03-features/teacher-student-monitoring.md e docs/DESIGN_SYSTEM.md; os três catálogos de knowledge foram reconstruídos.

Testes de métricas incluem o cenário obrigatório de sete sessões mensais, seis dias e quatorze conclusões na janela, resultando em 3,5 por semana. O teste Express verifica seis consultas de agregação para cem fichas. PHP verifica o mesmo cenário e a igualdade entre os dois endpoints. Os testes também cobrem autorização, ausência de histórico, busca, ordenação, filtros, cadastro, status, paginação, erro e navegação.

Capturas sintéticas ficam em data/students-roster: temas dark/light nas larguras 320, 360, 390, 430, 768, 1024, 1280, 1366, 1440 e 1920; estados active, search, empty-search, sorted, menu e sidebar-collapsed. Elas foram comparadas visualmente com a referência. O quadro individual permanece coberto pela suíte de regressão existente.

Logs locais: data/roster-*.log. A validação documental e os manifestos determinísticos usam a âncora real de knowledge/config.json. Os testes documentais/de inventário têm falhas históricas de symlink/proveniência no Windows, registradas separadamente dos testes funcionais.

Resultados executados: sete testes de métricas/API aprovados, 33 verificações PHP aprovadas, três cenários novos de navegador e cinco regressões existentes aprovados. Os oito cenários cobrem desktop/mobile, os dois temas, cadastro, edição de situação, filtros, busca, teclado, paginação, recuperação de erro e dashboard individual. Typecheck do aplicativo e servidor, ESLint dos arquivos afetados, sintaxe dos 48 arquivos PHP, exportação web e build/validação do ZIP PHP foram aprovados. A matriz de contraste aprovou 64 combinações AA, com mínimo textual de 4,60:1. docs:validate aprovou 88 documentos; code:check e knowledge:check confirmaram inventário e manifesto atualizados. docs:test permanece em 32/34 e code:test em 17/20, pelas falhas anteriores de symlink/proveniência. Não se afirma aprovação integral desses dois conjuntos nem da CI remota.

O servidor local da porta 3003 foi identificado pelo comando e pelo HTML servido, e reiniciado com o código atualizado, preservando o banco e a sessão de testes existente. O pacote PHP final fica em data/php-release-b3eca2f55316.zip, com manifesto e hashes conferidos por extração. Não foi enviado à hospedagem.

Limitações: paginação de consultas no servidor não foi introduzida; carteiras muito maiores que centenas exigirão medição e evolução própria. Estado da lista é preservado pela pilha de navegação em memória, sem persistência após fechar o aplicativo. Não houve deploy em produção nem geração de um novo APK, conforme o escopo profissional e a instrução de não publicar automaticamente.
