<?php
declare(strict_types=1);
require dirname(__DIR__).'/bootstrap.php';
$config=tapagoConfig();
if(!preg_match('/dbname=tapago_test_admin_[a-f0-9]+(?:;|$)/',$config['dsn']))throw new RuntimeException('Somente banco sintético administrativo');
$db=tapagoDb($config);$checks=0;$tokens=[];
$_SERVER['HTTP_X_REQUESTED_WITH']='TaPago';$_SERVER['HTTP_X_CLIENT_PLATFORM']='native';
function adminCheck(bool $ok,string $message): void {global $checks;if(!$ok)throw new RuntimeException($message);$checks++;}
function adminCall(?string $who,string $method,string $path,array $body=[],int $status=200): mixed {
    global $tokens,$db,$config;$_SERVER['HTTP_AUTHORIZATION']=isset($tokens[$who??''])?'Bearer '.$tokens[$who]:'';
    try{$app=new \TaPago\App($db,$config);$result=$app->handle($method,$path,$body);adminCheck($app->status===$status,"Status de $method $path");return $result;}
    catch(\TaPago\HttpError $e){adminCheck($e->status===$status,"Status de $method $path: {$e->status}");return null;}
}
foreach(['a','b'] as $key){$id='test-teacher-'.$key;$db->create('User',['id'=>$id,'name'=>'Professor '.$key,'email'=>$key.'@example.test','role'=>'personal','passwordHash'=>\TaPago\passwordHash('senha-professor')]);$tokens[$key]=bin2hex(random_bytes(32));$db->create('Session',['id'=>hash('sha256',$tokens[$key]),'userId'=>$id,'expiresAt'=>\TaPago\PERSISTENT_SESSION_EXPIRY]);}
adminCall(null,'GET','/admin/profiles',[],401);adminCall('b','GET','/admin/profiles',[],403);
for($i=0;$i<28;$i++)$db->create('Student',['personalId'=>'test-teacher-b','name'=>'Aluno '.$i,'email'=>'aluno-'.$i.'@example.test','startDate'=>'2026-12-01','mainGoal'=>'']);
$account=adminCall(null,'POST','/auth/register',['name'=>'Aluno Vinculado','email'=>'conta@example.test','password'=>'senha-aluno','role'=>'student'],201);$tokens['p']=$account['token'];
$db->create('Student',['personalId'=>'test-teacher-b','accountId'=>$account['user']['id'],'name'=>'Ficha vinculada','startDate'=>'2026-12-01','mainGoal'=>'']);
$_GET=[];$all=adminCall('a','GET','/admin/profiles');adminCheck($all['counts']===['personal'=>2,'student'=>29,'withoutLogin'=>28],'Contagens independentes da página');
$_GET=['role'=>'student','access'=>'withoutLogin','page'=>'2'];$page=adminCall('a','GET','/admin/profiles');adminCheck($page['total']===28&&count($page['items'])===3,'Filtragem antes da paginação');
foreach($page['items'] as $profile)adminCheck(!$profile['hasLogin']&&$profile['teachers']===['Professor b'],'Login e responsável reais');
$_GET=['q'=>'aluno-0@example.test','access'=>'withoutLogin'];$search=adminCall('a','GET','/admin/profiles');adminCheck($search['total']===1&&$search['counts']===$all['counts'],'Busca preserva totais');$noLogin=$search['items'][0];
$_GET=['role'=>'personal','access'=>'withoutLogin'];adminCheck(adminCall('a','GET','/admin/profiles')['total']===0,'Interseção de filtros');
$_GET=['access'=>'invalido'];adminCall('a','GET','/admin/profiles',[],400);$_GET=[];
adminCall('p','GET','/admin/profiles',[],403);
adminCall('a','PUT','/admin/profiles/'.$noLogin['id'].'/password',['password'=>'nova-senha'],409);
$teacher=adminCall('a','POST','/admin/teachers',['name'=>'Professor criado','email'=>'novo@example.test','password'=>'senha-nova','isAdmin'=>true],201);
$login=adminCall(null,'POST','/auth/login',['email'=>'novo@example.test','password'=>'senha-nova']);adminCheck(!$login['user']['isAdmin'],'Professor criado sem administração');
adminCall('a','PUT','/admin/profiles/account:'.$account['user']['id'].'/password',['password'=>'  senha ç nova  ']);
adminCheck(adminCall('p','GET','/auth/status')['user']===null,'Redefinição encerra sessão');
adminCall(null,'POST','/auth/login',['email'=>'conta@example.test','password'=>'  senha ç nova  ']);
adminCall('a','DELETE','/admin/profiles/account:'.$teacher['id'],['confirm'=>true],403);
adminCall('a','DELETE','/admin/profiles/'.$noLogin['id'],[],400);
adminCall('a','DELETE','/admin/profiles/'.$noLogin['id'],['confirm'=>true]);
adminCheck(adminCall('a','GET','/admin/profiles')['counts']['withoutLogin']===27,'Contagem após exclusão');
adminCheck(!str_contains(json_encode($all),'passwordHash'),'Sem credenciais na listagem');
echo "Administração PHP: $checks verificações aprovadas em banco isolado.\n";
