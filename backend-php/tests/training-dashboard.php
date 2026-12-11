<?php
declare(strict_types=1);
require dirname(__DIR__).'/bootstrap.php';$config=tapagoConfig();
if(!preg_match('/dbname=tapago_test_training_[a-f0-9]+(?:;|$)/',$config['dsn']))throw new RuntimeException('Somente banco sintético de treinos');
$db=tapagoDb($config);$checks=0;$tokens=[];$_SERVER['HTTP_X_REQUESTED_WITH']='TaPago';$_SERVER['HTTP_X_CLIENT_PLATFORM']='native';
function trainingCheck(bool $ok,string $message):void{global $checks;if(!$ok)throw new RuntimeException($message);$checks++;}
function trainingCall(string $who,string $method,string $path,array $body=[],int $status=200):mixed{global $db,$config,$tokens;$_SERVER['HTTP_AUTHORIZATION']='Bearer '.$tokens[$who];try{$app=new TaPago\App($db,$config);$value=$app->handle($method,$path,$body);trainingCheck($app->status===$status,"Status $method $path");return $value;}catch(TaPago\HttpError $e){trainingCheck($e->status===$status,"Status $method $path: {$e->status}");return null;}}
foreach(['a','b']as$key){$db->create('User',['id'=>'test-teacher-'.$key,'name'=>'Professor sintético','email'=>$key.'@example.test','role'=>'personal','passwordHash'=>TaPago\passwordHash('senha-sintetica')]);$tokens[$key]=bin2hex(random_bytes(32));$db->create('Session',['id'=>hash('sha256',$tokens[$key]),'userId'=>'test-teacher-'.$key,'expiresAt'=>TaPago\PERSISTENT_SESSION_EXPIRY]);}
$student=$db->create('Student',['personalId'=>'test-teacher-a','name'=>'Aluno sintético','startDate'=>'2026-12-10','mainGoal'=>'Força']);$ids=[];
for($i=0;$i<3;$i++)$ids[]=trainingCall('a','POST','/exercises',['name'=>'Exercício '.$i,'category'=>'Musculação'],201)['id'];
$items=[];foreach(['preparation','warmup','main']as$i=>$stage)$items[]=['exerciseId'=>$ids[$i],'stage'=>$stage,'series'=>[['sets'=>2,'repetitions'=>'10','load'=>12,'restSeconds'=>0]],'notes'=>'Orientação preservada'];
$items[2]['alternativeExerciseId']=$ids[0];$items[2]['alternativeConfiguration']=['custom'=>true,'repetitions'=>'15','load'=>8,'instructions'=>'Alternativa orientada'];
foreach(['bi-set'=>2,'tri-set'=>3,'circuit'=>3]as$method=>$count)for($i=0;$i<$count;$i++)$items[]=['exerciseId'=>$ids[$i%3],'stage'=>'main','groupId'=>$method,'combination'=>['method'=>$method,'sets'=>2,'name'=>$method,'internalRestSeconds'=>0,'restSeconds'=>45],'series'=>[['sets'=>2,'repetitions'=>'10','load'=>12,'restSeconds'=>0]]];
$model=trainingCall('a','POST','/workout-templates',['name'=>'Modelo complexo','subtitle'=>'Força','instructions'=>'Orientações','exercises'=>$items],201);
$plan=trainingCall('a','POST','/students/'.$student['id'].'/workout-plans',['title'=>'Rotina destino','objective'=>'Força','difficulty'=>'Iniciante','startsAt'=>'2026-12-10','status'=>'ativo','workouts'=>[['name'=>'Existente','exercises'=>[$items[0]]]]],201);
$body=['revision'=>$plan['revision'],'items'=>[['id'=>$model['id'],'revision'=>$model['revision']]]];$endpoint='/workout-plans/'.$plan['id'].'/import';
trainingCall('b','POST',$endpoint,$body,404);trainingCall('a','POST',$endpoint,[...$body,'items'=>[...$body['items'],['id'=>'missing','revision'=>1]]],404);
trainingCheck(count(trainingCall('a','GET','/students/'.$student['id'].'/workout-plans')[0]['workouts'])===1,'Sem importação parcial');
$saved=trainingCall('a','POST',$endpoint,$body);trainingCheck(count($saved['workouts'])===2,'Importação ao final');trainingCheck($saved['publishedAt']===$plan['publishedAt']&&$saved['status']==='ativo','Publicação preservada');
$copy=$saved['workouts'][1];trainingCheck($copy['id']!==$model['id'],'Novo identificador');trainingCheck($copy['exercises'][0]['stage']==='preparation'&&$copy['exercises'][1]['stage']==='warmup','Etapas preservadas');trainingCheck($copy['exercises'][2]['alternativeConfiguration']['instructions']==='Alternativa orientada','Alternativa preservada');
trainingCheck($copy['exercises'][3]['combination']['internalRestSeconds']===0&&$copy['exercises'][3]['combination']['restSeconds']===45,'Intervalos preservados');trainingCheck($copy['exercises'][5]['combination']['method']==='tri-set'&&$copy['exercises'][8]['combination']['method']==='circuit','Métodos preservados');
trainingCheck(empty($copy['feedbacks'])&&empty($copy['completions'])&&!array_filter($copy['exercises'],fn($item)=>!empty($item['studentProgress'])||!empty($item['studentLoads'])),'Histórico não importado');
trainingCall('a','POST',$endpoint,$body,409);$saved['workouts'][1]['exercises'][2]['series'][0]['load']=77;trainingCall('a','PUT','/workout-plans/'.$plan['id'],$saved);
trainingCheck($db->required('WorkoutTemplate','id=?',[$model['id']])['exercises'][2]['series'][0]['load']===12,'Modelo independente');
$db->create('User',['id'=>'test-manual-pupil','name'=>'Aluno manual','email'=>'manual@example.test','role'=>'student','passwordHash'=>TaPago\passwordHash('senha-sintetica')]);
$tokens['pupil']=bin2hex(random_bytes(32));$db->create('Session',['id'=>hash('sha256',$tokens['pupil']),'userId'=>'test-manual-pupil','expiresAt'=>TaPago\PERSISTENT_SESSION_EXPIRY]);
$db->update('Student',$student['id'],['accountId'=>'test-manual-pupil','linkStatus'=>'active']);
$manualPlan=trainingCall('a','POST','/students/'.$student['id'].'/workout-plans',['title'=>'Rotina manual','objective'=>'Força','difficulty'=>'Iniciante','startsAt'=>'2026-01-01','status'=>'ativo','workouts'=>[['name'=>'Treino manual','exercises'=>[['exerciseId'=>$ids[0],'series'=>[['sets'=>2,'repetitions'=>'10','load'=>12,'restSeconds'=>60]],'restSeconds'=>90]]]]],201);
$workout=$manualPlan['workouts'][0];$exercise=$workout['exercises'][0];
$session=trainingCall('pupil','POST','/me/workouts/'.$workout['id'].'/start',['requestId'=>'manual-session-php']);
$command=['sessionId'=>$session['id'],'revision'=>$manualPlan['revision'],'version'=>0,'operationId'=>'manual-series-php','action'=>'start','skipRest'=>true];
$manual=trainingCall('pupil','POST','/me/workout-exercises/'.$exercise['id'].'/execution',$command);
trainingCheck($manual['progress']['completedSets']===[1]&&$manual['progress']['pending']===null,'Série manual sem descanso');
$repeat=trainingCall('pupil','POST','/me/workout-exercises/'.$exercise['id'].'/execution',$command);
trainingCheck($repeat['progress']['completedSets']===[1],'Registro manual idempotente');
$undone=trainingCall('pupil','POST','/me/workout-exercises/'.$exercise['id'].'/execution',[...$command,'action'=>'undo','version'=>$manual['progress']['version'],'operationId'=>'undo-manual-php']);
$timed=trainingCall('pupil','POST','/me/workout-exercises/'.$exercise['id'].'/execution',[...$command,'skipRest'=>false,'version'=>$undone['progress']['version'],'operationId'=>'timed-series-php']);
trainingCheck($timed['progress']['pending']!==null,'Modo com cronômetro preservado');

echo "Dashboard de treinos PHP: $checks verificações aprovadas em banco isolado.\n";
