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
echo $checks." verificações PHP de rotinas e marcação aprovadas.\n";
