<?php
declare(strict_types=1);
require dirname(__DIR__).'/bootstrap.php';
$config=tapagoConfig();if(!preg_match('/dbname=tapago_test_plans_[a-f0-9]+(?:;|$)/',$config['dsn']))throw new RuntimeException('Somente banco sintético de rotinas');
$db=tapagoDb($config);$tokens=[];$checks=0;$_SERVER['HTTP_X_REQUESTED_WITH']='TaPago';$_SERVER['HTTP_X_CLIENT_PLATFORM']='native';
function verifyPlan(bool $ok,string $label): void {global $checks;if(!$ok)throw new RuntimeException($label);$checks++;}
function planCall(string $who,string $method,string $path,array $body=[],int $status=200): mixed {
    global $db,$config,$tokens;$_SERVER['HTTP_AUTHORIZATION']='Bearer '.$tokens[$who];
    try{$app=new \TaPago\App($db,$config);$result=$app->handle($method,$path,$body);verifyPlan($app->status===$status,"Status $method $path");return $result;}
    catch(\TaPago\HttpError $e){verifyPlan($e->status===$status,"Status $method $path: {$e->status} {$e->getMessage()}");return null;}
}
foreach(['a'=>'personal','b'=>'personal','p'=>'student'] as $key=>$role){$id=$role==='personal'?'test-teacher-'.$key:'test-pupil';$db->create('User',['id'=>$id,'name'=>'Conta sintética','email'=>$key.'@example.test','role'=>$role,'passwordHash'=>'disabled-test']);$tokens[$key]=hash('sha256','plan-lifecycle-'.$key);$db->create('Session',['id'=>hash('sha256',$tokens[$key]),'userId'=>$id,'expiresAt'=>\TaPago\PERSISTENT_SESSION_EXPIRY]);}
foreach(['a','b'] as $owner){
 $student=$db->create('Student',['personalId'=>'test-teacher-'.$owner,'accountId'=>'test-pupil','name'=>'Aluno sintético','startDate'=>'2026-01-01','mainGoal'=>'','linkStatus'=>'active']);
 $exercise=planCall($owner,'POST','/exercises',['name'=>'Exercício sintético','muscleGroup'=>'Peito','category'=>'Musculação'],201);
 $plan=planCall($owner,'POST','/students/'.$student['id'].'/workout-plans',['title'=>'Rotina sintética','objective'=>'Força','difficulty'=>'Iniciante','startsAt'=>'2026-01-01','status'=>'ativo','workouts'=>[['name'=>'Treino A','exercises'=>[['exerciseId'=>$exercise['id'],'sets'=>1,'repetitions'=>'10','restSeconds'=>0]]]]],201);
 $w=$plan['workouts'][0];$item=$w['exercises'][0];
 $done=planCall('p','POST','/me/workouts/'.$w['id'].'/start',['requestId'=>'php-completed-'.$owner]);
 planCall('p','POST','/me/workout-exercises/'.$item['id'].'/execution',['sessionId'=>$done['id'],'revision'=>$plan['revision'],'version'=>0,'action'=>'start','operationId'=>'php-series-'.$owner]);
 planCall('p','POST','/me/training-sessions/'.$done['id'].'/finalize',[]);
 planCall('p','POST','/me/workouts/'.$w['id'].'/feedbacks',['requestId'=>'php-feedback-'.$owner,'comment'=>'Histórico preservado'],201);
 $open=planCall('p','POST','/me/workouts/'.$w['id'].'/start',['requestId'=>'php-active-'.$owner]);
 $archived=planCall($owner,'PUT','/workout-plans/'.$plan['id'],[...$plan,'status'=>'arquivado']);
 verifyPlan(planCall('p','GET','/me/workout-plans')===[],'Rotina arquivada oculta');
 verifyPlan(planCall('p','GET','/me/training-sessions/'.$open['id'])['status']==='ABANDONED','Sessão aberta encerrada');
 planCall('p','GET','/me/workouts/'.$w['id'].'/execution',[],404);
 planCall($owner==='a'?'b':'a','DELETE','/workout-plans/'.$plan['id'],['revision'=>$archived['revision']],404);
 planCall('p','DELETE','/workout-plans/'.$plan['id'],['revision'=>$archived['revision']],403);
 planCall($owner,'DELETE','/workout-plans/'.$plan['id'],['revision'=>$plan['revision']],409);
 planCall($owner,'DELETE','/workout-plans/'.$plan['id'],['revision'=>$archived['revision']]);
 verifyPlan(planCall($owner,'GET','/students/'.$student['id'].'/workout-plans')===[],'Rotina excluída oculta do professor/admin');
 planCall($owner,'PUT','/workout-plans/'.$plan['id'],[...$archived,'status'=>'ativo'],404);
 verifyPlan(planCall('p','GET','/me/training-sessions/'.$done['id'])['status']==='COMPLETED','Histórico concluído preservado');
 verifyPlan(count($db->rows('WorkoutCompletion','workoutId=?',[$w['id']]))===1,'Conclusão preservada');
 verifyPlan(count($db->rows('WorkoutFeedback','workoutId=?',[$w['id']]))===1,'Feedback preservado');
 verifyPlan($db->required('WorkoutPlan','id=?',[$plan['id']])['status']==='excluido','Exclusão lógica');
}
$beforeMigration=$db->query('SELECT * FROM WorkoutExercise ORDER BY id')->fetchAll(PDO::FETCH_ASSOC);
$db->pdo->exec('ALTER TABLE WorkoutExercise DROP COLUMN groupCompletionMode');
$db->pdo->exec(file_get_contents(dirname(__DIR__).'/migrations/20261208_group_completion_mode.sql'));
$sortColumns=static function(array $rows):array{return array_map(static function(array $row):array{ksort($row);return $row;},$rows);};
verifyPlan($sortColumns($db->query('SELECT * FROM WorkoutExercise ORDER BY id')->fetchAll(PDO::FETCH_ASSOC))===$sortColumns($beforeMigration),'Migração preserva prescrições existentes com marcação nula');
$mobility=[];for($i=0;$i<4;$i++)$mobility[]=['exerciseId'=>$exercise['id'],'groupId'=>'mobility','groupCompletionMode'=>'individual','series'=>[['sets'=>1,'repetitions'=>'10','load'=>null,'restSeconds'=>0]]];
$mobilityPlan=planCall('b','POST','/students/'.$student['id'].'/workout-plans',['title'=>'Mobilidade','objective'=>'Mobilidade','difficulty'=>'Iniciante','startsAt'=>'2026-01-01','status'=>'ativo','workouts'=>[['name'=>'Mobilidade','exercises'=>$mobility]]],201);
foreach($mobilityPlan['workouts'][0]['exercises'] as $member)verifyPlan($member['groupCompletionMode']==='individual','Marcação individual persistida');
$workout=$mobilityPlan['workouts'][0];$session=planCall('p','POST','/me/workouts/'.$workout['id'].'/start',['requestId'=>'mobility-individual-session']);
$first=planCall('p','POST','/me/workout-exercises/'.$workout['exercises'][0]['id'].'/execution',['sessionId'=>$session['id'],'revision'=>$mobilityPlan['revision'],'version'=>0,'action'=>'start','operationId'=>'mobility-first']);
verifyPlan($first['progress']['completedSets']===[1]&&$first['progress']['pending']===null,'Marcar um exercício sem descanso');
$stored=$db->required('TrainingSession','id=?',[$session['id']]);verifyPlan(count($stored['progress'])===1,'Não marcar os demais exercícios');
$oldColumns=$db->query('SHOW COLUMNS FROM WorkoutExercise')->fetchAll(PDO::FETCH_COLUMN);
verifyPlan(in_array('groupCompletionMode',$oldColumns,true),'Coluna opcional criada');

$beforeStage=$db->query('SELECT * FROM WorkoutExercise ORDER BY id')->fetchAll(PDO::FETCH_ASSOC);
$db->pdo->exec('ALTER TABLE WorkoutExercise DROP COLUMN stage');
$db->pdo->exec(file_get_contents(dirname(__DIR__).'/migrations/20261208_workout_stage.sql'));
verifyPlan($sortColumns($db->query('SELECT * FROM WorkoutExercise ORDER BY id')->fetchAll(PDO::FETCH_ASSOC))===$sortColumns($beforeStage),'Migração de etapa preserva todas as prescrições antigas');
planCall('p','POST','/me/training-sessions/'.$session['id'].'/abandon');
$methodConfig=['method'=>'bi-set','name'=>'Método explícito','sets'=>2,'restSeconds'=>60,'internalRestSeconds'=>0];
$pair=array_map(fn($i)=>['exerciseId'=>$exercise['id'],'groupId'=>'method-edit','groupCompletionMode'=>'together','stage'=>'preparation','combination'=>$methodConfig,'series'=>[['sets'=>2,'repetitions'=>'10','load'=>null,'restSeconds'=>0]]],[0,1]);
$methodPlan=planCall('b','POST','/students/'.$student['id'].'/workout-plans',['title'=>'Métodos e etapas','objective'=>'Treino','difficulty'=>'Iniciante','startsAt'=>'2026-01-01','status'=>'ativo','workouts'=>[['name'=>'Circuito','exercises'=>$pair]]],201);
$members=$methodPlan['workouts'][0]['exercises'];$extra=$pair[0];$members[]=$extra;
foreach($members as &$member){$member['stage']='warmup';$member['combination']=[...$methodConfig,'method'=>'circuit','internalRestSeconds'=>15];}unset($member);
$methodPlan=planCall('b','PUT','/workout-plans/'.$methodPlan['id'],[...$methodPlan,'workouts'=>[[...$methodPlan['workouts'][0],'exercises'=>$members]]]);
$retrieved=planCall('p','GET','/me/workout-plans');
$found=array_values(array_filter($retrieved,fn($p)=>$p['id']===$methodPlan['id']))[0];
foreach($found['workouts'][0]['exercises'] as $member)verifyPlan($member['stage']==='warmup'&&$member['combination']['method']==='circuit'&&$member['combination']['internalRestSeconds']===15,'Aluno recebe etapa, circuito e intervalo salvos');
$methodWorkout=$methodPlan['workouts'][0];$methodSession=planCall('p','POST','/me/workouts/'.$methodWorkout['id'].'/start',['requestId'=>'php-preparation-circuit']);
$versions=[];$rests=0;
for($set=0;$set<2;$set++)foreach($methodWorkout['exercises'] as $index=>$member){
    $id=$member['id'];$result=planCall('p','POST','/me/workout-exercises/'.$id.'/execution',['sessionId'=>$methodSession['id'],'revision'=>$methodPlan['revision'],'version'=>$versions[$id]??0,'action'=>'start','operationId'=>'circuit-'.$set.'-'.$index]);
    $progress=$result['progress'];
    if($progress['pending']){$rests++;verifyPlan($progress['pending']['durationMs']===($index<2?15000:60000),'Intervalo interno e descanso entre séries distintos');$result=planCall('p','POST','/me/workout-exercises/'.$id.'/execution',['sessionId'=>$methodSession['id'],'revision'=>$methodPlan['revision'],'version'=>$progress['version'],'action'=>'finish','pendingId'=>$progress['pending']['id'],'operationId'=>'finish-circuit-'.$set.'-'.$index]);$progress=$result['progress'];}
    $versions[$id]=$progress['version'];verifyPlan($progress['completedSets']===[$set+1],'Conclusão individual da série correta');
}
verifyPlan($rests===5,'Quatro intervalos internos e um descanso entre séries, sem redundância final');
$snapshot=$db->required('TrainingSession','id=?',[$methodSession['id']])['prescription'];
$changed=$methodPlan;foreach($changed['workouts'][0]['exercises'] as &$member){$member['stage']='main';$member['combination']['method']='tri-set';$member['combination']['internalRestSeconds']=0;}unset($member);
planCall('b','PUT','/workout-plans/'.$methodPlan['id'],$changed);
verifyPlan($db->required('TrainingSession','id=?',[$methodSession['id']])['prescription']===$snapshot,'Sessão preserva snapshot após alteração do professor');
planCall('p','POST','/me/training-sessions/'.$methodSession['id'].'/complete-remaining',['revision'=>$methodPlan['revision']],409);
planCall('p','POST','/me/training-sessions/'.$methodSession['id'].'/abandon');
$bulkRows=[['exerciseId'=>$exercise['id'],'series'=>[['sets'=>2,'repetitions'=>'10','load'=>20,'restSeconds'=>60],['sets'=>1,'repetitions'=>'8','load'=>20,'restSeconds'=>60]]],...$mobility];
$bulkPlan=planCall('b','POST','/students/'.$student['id'].'/workout-plans',['title'=>'Marcar tudo','objective'=>'Treino','difficulty'=>'Iniciante','startsAt'=>'2026-01-01','status'=>'ativo','workouts'=>[['name'=>'Conclusão integral','exercises'=>$bulkRows]]],201);
$bulkWorkout=$bulkPlan['workouts'][0];$bulkSession=planCall('p','POST','/me/workouts/'.$bulkWorkout['id'].'/start',['requestId'=>'php-complete-all']);$bulkEndpoint='/me/training-sessions/'.$bulkSession['id'].'/complete-remaining';
planCall('p','POST',$bulkEndpoint,['revision'=>999],409);planCall('a','POST',$bulkEndpoint,['revision'=>$bulkPlan['revision']],403);
$bulkFirst=$bulkWorkout['exercises'][0]['id'];planCall('p','POST','/me/workout-exercises/'.$bulkFirst.'/execution',['sessionId'=>$bulkSession['id'],'revision'=>$bulkPlan['revision'],'version'=>0,'action'=>'start','operationId'=>'before-bulk','repetitions'=>7]);
planCall('p','POST','/me/training-sessions/'.$bulkSession['id'].'/pause');
$allDone=planCall('p','POST',$bulkEndpoint,['revision'=>$bulkPlan['revision']]);$bulkProgress=(array)$allDone['progress'];
verifyPlan($allDone['status']==='AWAITING_FINALIZATION'&&$allDone['pausedAt']===null,'Concluir sessão pausada abre a finalização');
verifyPlan($bulkProgress[$bulkFirst]['completedSets']===[2,1],'Completar todas as linhas restantes');
verifyPlan($bulkProgress[$bulkFirst]['repetitionSamples']===[[7,null],[null]],'Preservar repetições da série pendente sem inventar demais valores');
foreach($bulkProgress as $value)verifyPlan(empty($value['pending'])&&empty($value['dropStage']),'Sem descansos ou etapas pendentes');
$again=planCall('p','POST',$bulkEndpoint,['revision'=>$bulkPlan['revision']]);verifyPlan((array)$again['progress']===$bulkProgress,'Repetir marcação integral não duplica progresso');
for($i=0;$i<2;$i++)planCall('p','POST','/me/training-sessions/'.$bulkSession['id'].'/finalize',[]);
verifyPlan(count($db->rows('WorkoutCompletion','sessionId=?',[$bulkSession['id']]))===1,'Finalização integral gera uma única conclusão');
$undoConfig=['method'=>'bi-set','name'=>'Bi-set','sets'=>3,'internalRestSeconds'=>0,'restSeconds'=>0];
$undoRows=array_fill(0,2,['exerciseId'=>$exercise['id'],'groupId'=>'undo-bi','groupCompletionMode'=>'individual','combination'=>$undoConfig,'series'=>[['sets'=>3,'repetitions'=>'10','restSeconds'=>0]]]);
$undoPlan=planCall('b','POST','/students/'.$student['id'].'/workout-plans',['title'=>'Desfazer bi-set','objective'=>'Treino','difficulty'=>'Iniciante','startsAt'=>'2026-01-01','status'=>'ativo','workouts'=>[['name'=>'Bi-set','exercises'=>$undoRows]]],201);
$undoWorkout=$undoPlan['workouts'][0];$undoSession=planCall('p','POST','/me/workouts/'.$undoWorkout['id'].'/start',['requestId'=>'undo-biset-session']);
foreach(range(1,3) as $round)foreach($undoWorkout['exercises'] as $member)planCall('p','POST','/me/workout-exercises/'.$member['id'].'/execution',['sessionId'=>$undoSession['id'],'revision'=>$undoPlan['revision'],'version'=>$round-1,'action'=>'start','operationId'=>'undo-bi-start-'.$round.'-'.$member['id'],'repetitions'=>10]);
$undoMembers=$undoWorkout['exercises'];$anchor=$undoMembers[1]['id'];$undoEndpoint='/me/workout-exercises/'.$anchor.'/execution';$versions=array_map(fn($member)=>['id'=>$member['id'],'version'=>3],$undoMembers);
$undoBody=['sessionId'=>$undoSession['id'],'revision'=>$undoPlan['revision'],'version'=>3,'action'=>'undo','operationId'=>'undo-biset-round','undoGroup'=>$versions];
$before=$db->required('TrainingSession','id=?',[$undoSession['id']])['progress'];$stale=$undoBody;$stale['undoGroup'][0]['version']=2;
planCall('p','POST',$undoEndpoint,$stale,409);verifyPlan($db->required('TrainingSession','id=?',[$undoSession['id']])['progress']===$before,'Versão divergente não altera nenhum membro do bi-set');
planCall('a','POST',$undoEndpoint,$undoBody,403);
$undone=planCall('p','POST',$undoEndpoint,$undoBody);verifyPlan($undone['sessionStatus']==='IN_PROGRESS','Desfazer bi-set reabre execução após última série');
foreach((array)$undone['groupProgress'] as $p){verifyPlan($p['completedSets']===[2],'Um botão desfaz a série dos dois membros');verifyPlan(count($p['repetitionSamples'][0])===2,'Desfazer preserva amostras das séries anteriores');}
$replayed=planCall('p','POST',$undoEndpoint,$undoBody);verifyPlan((array)$replayed['groupProgress']===(array)$undone['groupProgress'],'Resposta perdida não desfaz outra rodada');
$partial=(array)$undone['groupProgress'];$partial[$anchor]['completedSets']=[1];$partial[$anchor]['pending']=['next'=>[2]];
$pendingBody=$undoBody;$pendingBody['undoGroup']=array_map(fn($member)=>['id'=>$member['id'],'version'=>4],$undoMembers);
$cancelled=\TaPago\TrainingMethods::undoBiset($undoMembers,$partial,$pendingBody,$anchor);
verifyPlan($cancelled[$anchor]['pending']===null&&$cancelled[$anchor]['completedSets']===[1]&&$cancelled[$undoMembers[0]['id']]['completedSets']===[1],'Desfazer bi-set durante descanso cancela a rodada inteira');
planCall('p','POST','/me/training-sessions/'.$undoSession['id'].'/abandon');
$abc=planCall('b','POST','/students/'.$student['id'].'/workout-plans',['title'=>'Sugestão por antiguidade','objective'=>'Treino','difficulty'=>'Iniciante','startsAt'=>'2026-01-01','status'=>'ativo','workouts'=>array_map(fn($name)=>['name'=>$name,'exercises'=>[['exerciseId'=>$exercise['id'],'sets'=>1,'repetitions'=>'10']]],['A','B','C'])],201);
$abcIds=array_column($abc['workouts'],'id');
function nextPlanWorkout(string $planId): string {$all=planCall('p','GET','/me/workout-recommendation');foreach($all['recommendations'] as $item)if($item['planId']===$planId)return $item['workout']['id'];throw new RuntimeException('Sugestão ausente');}
$db->update('WorkoutPlan',$abc['id'],['sequenceState'=>['nextWorkoutId'=>$abcIds[2],'processed'=>['cache-antigo'],'cycles'=>99]]);
verifyPlan(nextPlanWorkout($abc['id'])===$abcIds[0],'Cache antigo não controla sugestão');
foreach([2,1,2,0] as $index=>$position){planCall('p','POST','/social/posts',['requestId'=>'oldest-php-'.$index,'modality'=>'Musculação','shareToFeed'=>false,'saveToCalendar'=>true,'completedWorkout'=>['workoutId'=>$abcIds[$position],'startedAt'=>'2026-11-0'.($index+1).'T08:00:00-03:00','durationSeconds'=>3600]]);verifyPlan(nextPlanWorkout($abc['id'])===$abcIds[$index===3?1:0],'C B C A mantém A até sua conclusão; depois sugere B');}
$abcd=planCall('b','POST','/students/'.$student['id'].'/workout-plans',['title'=>'ABCD antiguidade','objective'=>'Treino','difficulty'=>'Iniciante','startsAt'=>'2026-01-01','status'=>'ativo','workouts'=>array_map(fn($name)=>['name'=>$name,'exercises'=>[['exerciseId'=>$exercise['id'],'sets'=>1,'repetitions'=>'10']]],['A','B','C','D'])],201);
foreach($abcd['workouts'] as $index=>$workout)$db->create('WorkoutCompletion',['workoutId'=>$workout['id'],'completedOn'=>$index===3?'2026-10-01':'2026-11-0'.($index+1),'loads'=>[]]);
verifyPlan(nextPlanWorkout($abcd['id'])===$abcd['workouts'][3]['id'],'ABCD recomenda D mais antigo');

$altExercise=planCall('b','POST','/exercises',['name'=>'Alternativa PHP','muscleGroup'=>'Peito','category'=>'Musculação'],201);
$altPlan=planCall('b','POST','/students/'.$student['id'].'/workout-plans',['title'=>'Alternativas reais','objective'=>'Treino','difficulty'=>'Iniciante','startsAt'=>'2026-01-01','status'=>'ativo','workouts'=>[['name'=>'Alternativas','exercises'=>[['exerciseId'=>$exercise['id'],'alternativeExerciseId'=>$altExercise['id'],'alternativeConfiguration'=>['custom'=>true,'instructions'=>'Equipamento ocupado','load'=>35,'repetitions'=>'12-15','durationSeconds'=>null],'series'=>[['sets'=>3,'repetitions'=>'10','load'=>100,'restSeconds'=>0]]]]]]],201);
$altWorkout=$altPlan['workouts'][0];$altItem=$altWorkout['exercises'][0];verifyPlan($altItem['alternativeConfiguration']['instructions']==='Equipamento ocupado','Orientações próprias persistidas');
$altEndpoint='/me/workout-exercises/'.$altItem['id'];planCall('p','PUT',$altEndpoint.'/loads',['revision'=>1,'loads'=>[20]]);planCall('p','PUT',$altEndpoint.'/loads',['revision'=>1,'performedExerciseId'=>$altExercise['id'],'loads'=>[35]]);
$altSession=planCall('p','POST','/me/workouts/'.$altWorkout['id'].'/start',['requestId'=>'alternative-php-session']);
$altCommand=['sessionId'=>$altSession['id'],'revision'=>1,'version'=>0,'action'=>'start','operationId'=>'alt-php-0','performedExerciseId'=>'foreign'];planCall('p','POST',$altEndpoint.'/execution',$altCommand,409);planCall('a','POST',$altEndpoint.'/execution',$altCommand,403);
foreach([$exercise['id'],$altExercise['id'],$altExercise['id']] as $index=>$performed){$result=planCall('p','POST',$altEndpoint.'/execution',[...$altCommand,'version'=>$index,'operationId'=>'alt-php-'.$index,'performedExerciseId'=>$performed]);verifyPlan($result['progress']['completedSets']===[$index+1],'Alternativa compartilha progresso sem duplicação');}
$undo=planCall('p','POST',$altEndpoint.'/execution',[...$altCommand,'version'=>3,'operationId'=>'alt-php-undo','action'=>'undo']);verifyPlan(count($undo['progress']['executionSamples'][0])===2,'Desfazer remove a amostra da alternativa');
planCall('p','POST',$altEndpoint.'/execution',[...$altCommand,'version'=>4,'operationId'=>'alt-php-final','performedExerciseId'=>$altExercise['id']]);
planCall('p','POST','/me/training-sessions/'.$altSession['id'].'/finalize',[]);$altCompletion=$db->required('WorkoutCompletion','sessionId=?',[$altSession['id']]);
verifyPlan(array_column($altCompletion['loads'],'load')===[20,35],'Históricos de carga independentes');verifyPlan(array_column($altCompletion['sessionSnapshot']['exercises'][0]['sets'],'performedExerciseId')===[$exercise['id'],$altExercise['id'],$altExercise['id']],'Snapshot registra exercício efetivamente realizado');
$db->update('WorkoutExercise',$altItem['id'],['alternativeExerciseId'=>null]);$altHistory=planCall('p','GET','/me/workouts/'.$altWorkout['id'].'/load-history');$altPoints=array_values(array_filter($altHistory['exercises'],fn($e)=>$e['exerciseId']===$altExercise['id']));verifyPlan($altPoints[0]['points'][0]['load']===35,'Remover associação preserva histórico da alternativa');
echo $checks." verificações PHP de rotinas e marcação aprovadas.\n";
