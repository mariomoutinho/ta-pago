<?php
declare(strict_types=1);
require dirname(__DIR__).'/bootstrap.php';
$config=tapagoConfig();if(!preg_match('/dbname=tapago_test_access_[a-f0-9]+(?:;|$)/',$config['dsn']))throw new RuntimeException('Somente banco sintético de acesso');
$db=tapagoDb($config);$checks=0;$tokens=[];$_SERVER['HTTP_X_REQUESTED_WITH']='TaPago';$_SERVER['HTTP_X_CLIENT_PLATFORM']='native';
function checkAccess(bool $ok,string $message): void {global $checks;if(!$ok)throw new RuntimeException($message);$checks++;}
function accessCall(?string $who,string $method,string $path,array $body=[],int $status=200): mixed {
    global $tokens,$db,$config;$_SERVER['HTTP_AUTHORIZATION']=isset($tokens[$who??''])?'Bearer '.$tokens[$who]:'';
    try{$app=new \TaPago\App($db,$config);$result=$app->handle($method,$path,$body);checkAccess($app->status===$status,"Status de $method $path");return $result;}
    catch(\TaPago\HttpError $e){checkAccess($e->status===$status,"Status de $method $path: {$e->status}");return null;}
}
foreach(['a','b'] as $key){$id='test-teacher-'.$key;$db->create('User',['id'=>$id,'name'=>'Professor sintético','email'=>$key.'@example.test','role'=>'personal','passwordHash'=>\TaPago\passwordHash('senha-professor')]);$tokens[$key]=hash('sha256','access-teacher-'.$key);$db->create('Session',['id'=>hash('sha256',$tokens[$key]),'userId'=>$id,'expiresAt'=>\TaPago\PERSISTENT_SESSION_EXPIRY]);}
$payload=['name'=>'Aluno Acesso','email'=>'access@example.test','phone'=>'+5511999990000','startDate'=>'2026-11-26','sendAccess'=>true];
$student=accessCall('a','POST','/students',$payload,201);$pin=$student['access']['password'];checkAccess(preg_match('/^\d{4}$/D',$pin)===1,'Senha inicial numérica');checkAccess($student['accountId']!==null&&$student['linkStatus']==='active','Conta vinculada');
$stored=$db->required('User','id=?',[$student['accountId']]);checkAccess(str_starts_with($stored['passwordHash'],'initial-pin:')&&\TaPago\passwordValid($pin,$stored['passwordHash']),'Hash inicial verificável');
checkAccess(!isset(accessCall('a','GET','/students/'.$student['id'])['access']),'Leitura não expõe senha');accessCall('b','POST','/students/'.$student['id'].'/access',[],404);
$login=accessCall(null,'POST','/auth/login',['email'=>$payload['email'],'password'=>$pin]);$tokens['p']=$login['token'];checkAccess($login['user']['passwordChangeSuggested']===true,'Sugestão no primeiro acesso');
$login2=accessCall(null,'POST','/auth/login',['email'=>$payload['email'],'password'=>$pin]);$tokens['p2']=$login2['token'];
accessCall(null,'PUT','/auth/password',['currentPassword'=>$pin,'password'=>'nova-senha'],401);
accessCall('p','PUT','/auth/password',['currentPassword'=>'incorreta','password'=>'nova-senha'],403);
accessCall('p','PUT','/auth/password',['currentPassword'=>$pin,'password'=>'1234'],400);
accessCall('p','PUT','/auth/password',['currentPassword'=>$pin,'password'=>'  Nova senha ç  ']);
checkAccess(accessCall('p','GET','/auth/status')['user']['passwordChangeSuggested']===false,'Sugestão encerrada');checkAccess(accessCall('p2','GET','/auth/status')['user']['id']===$student['accountId'],'Sessões preservadas');
accessCall(null,'POST','/auth/login',['email'=>$payload['email'],'password'=>$pin],401);accessCall(null,'POST','/auth/login',['email'=>$payload['email'],'password'=>'  Nova senha ç  ']);
$before=$db->required('User','id=?',[$student['accountId']]);$access=accessCall('a','POST','/students/'.$student['id'].'/access');checkAccess(!isset($access['password']),'Não reenvia senha pessoal');checkAccess($db->required('User','id=?',[$student['accountId']])['passwordHash']===$before['passwordHash'],'Não substitui senha pessoal');
$duplicate=accessCall('a','POST','/students',[...$payload,'name'=>'Outro acompanhamento'],201);checkAccess($duplicate['accountId']===null&&!isset($duplicate['access']['password'])&&str_contains($duplicate['access']['url'],'/ativar?convite='),'Conta existente exige aceite');
$code=substr($duplicate['access']['url'],strpos($duplicate['access']['url'],'convite=')+8);checkAccess(accessCall(null,'GET','/public/student-access/'.$code)['existingAccount']===true,'Convite legado reconhece conta');
$old=accessCall('a','POST','/students',[...$payload,'email'=>'old@example.test','sendAccess'=>false],201);$resent=accessCall('a','POST','/students/'.$old['id'].'/access');checkAccess(preg_match('/^\d{4}$/D',$resent['password'])===1,'Cadastro antigo ganha acesso inicial');
$count=count($db->rows('Student'));accessCall('a','POST','/students',[...$payload,'email'=>'a@example.test'],409);checkAccess(count($db->rows('Student'))===$count,'Conflito profissional reverte cadastro');
$_GET=['month'=>'2020-04'];
accessCall('p','POST','/me/training-sessions',['requestId'=>'calendar-walk','name'=>'Caminhada sintética','modality'=>'Caminhada','startedAt'=>'2020-04-05T08:00:00-03:00','durationSeconds'=>1800]);
$calendar=accessCall('a','GET','/students/'.$student['id'].'/workout-calendar');
$ownCalendar=accessCall('p','GET','/me/workout-calendar');
checkAccess($calendar['total']===1&&$calendar['days'][0]['date']==='2020-04-05','Professor vê a atividade concluída na data brasileira');
checkAccess($calendar['total']===$ownCalendar['total'],'Totais iguais ao calendário do aluno');
checkAccess(!isset($calendar['days'][0]['photos']),'Consulta de frequência não expõe fotografias privadas');
accessCall('b','GET','/students/'.$student['id'].'/workout-calendar',[],404);
accessCall('p','GET','/students/'.$student['id'].'/workout-calendar',[],403);
$_GET=['month'=>'2020-13'];accessCall('a','GET','/students/'.$student['id'].'/workout-calendar',[],400);
$_GET=['month'=>'2020-05'];checkAccess(accessCall('a','GET','/students/'.$student['id'].'/workout-calendar')['total']===0,'Mês sem atividade');
$_GET=['month'=>'2020-04'];
$db->create('TrackingRecord',['studentId'=>$duplicate['id'],'kind'=>'training','date'=>'2020-04-06','data'=>['status'=>'realizado']]);
checkAccess(accessCall('a','GET','/students/'.$duplicate['id'].'/workout-calendar')['total']===1,'Ficha sem conta mantém registros manuais');
$db->update('Student',$duplicate['id'],['linkStatus'=>'ended']);accessCall('a','GET','/students/'.$duplicate['id'].'/workout-calendar',[],404);
echo "$checks verificações de acesso e frequência PHP/MySQL passaram.\n";
