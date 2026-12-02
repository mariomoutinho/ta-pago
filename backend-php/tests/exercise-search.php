<?php
declare(strict_types=1);
require dirname(__DIR__).'/bootstrap.php';
$config=tapagoConfig();if(!preg_match('/dbname=tapago_test_search_[a-f0-9]+(?:;|$)/',$config['dsn']))throw new RuntimeException('Somente banco sintético de busca');
$db=tapagoDb($config);$tokens=[];$checks=0;$_SERVER['HTTP_X_REQUESTED_WITH']='TaPago';$_SERVER['HTTP_X_CLIENT_PLATFORM']='native';
function searchCheck(bool $ok): void {global $checks;if(!$ok)throw new RuntimeException('Falha na verificação de busca '.$checks);$checks++;}
function searchCall(string $who,string $method,string $path,array $body=[]): mixed {global $tokens,$db,$config;$_SERVER['HTTP_AUTHORIZATION']='Bearer '.$tokens[$who];return (new \TaPago\App($db,$config))->handle($method,$path,$body);}
foreach(['a','b'] as $key){$id='test-teacher-'.$key;$db->create('User',['id'=>$id,'name'=>'Professor Busca','email'=>$key.'@example.test','role'=>'personal','passwordHash'=>\TaPago\passwordHash('senha-professor')]);$tokens[$key]=hash('sha256','search-teacher-'.$key);$db->create('Session',['id'=>hash('sha256',$tokens[$key]),'userId'=>$id,'expiresAt'=>\TaPago\PERSISTENT_SESSION_EXPIRY]);}
$ids=[];foreach(['Tríceps extensão busca fácil','Triceps extensao busca facil'] as $name)$ids[]=searchCall('a','POST','/exercises',['name'=>$name,'muscleGroup'=>'Tríceps','category'=>'Musculação'])['id'];sort($ids);
searchCall('b','POST','/exercises',['name'=>'Tríceps extensão busca fácil privado','muscleGroup'=>'Tríceps','category'=>'Musculação']);
foreach(['triceps extensao busca facil','TRÍCEPS EXTENSÃO BUSCA FÁCIL','  tríceps extensão busca fácil  ',"tri\u{0301}ceps extensa\u{0303}o busca fa\u{0301}cil"] as $term){$_GET=['q'=>$term];$found=array_column(searchCall('a','GET','/exercises'),'id');sort($found);searchCheck($found===$ids);}
$_GET=[];searchCall('a','PUT','/exercises/'.$ids[0].'/favorite',['favorite'=>true]);
$_GET=['q'=>'triceps extensao busca facil','favorite'=>'true'];searchCheck(array_column(searchCall('a','GET','/exercises'),'id')===[$ids[0]]);
$_GET=['q'=>'triceps extensao busca facil','muscleGroup'=>'Peitoral'];searchCheck(searchCall('a','GET','/exercises')===[]);
$_GET=['q'=>'triceps extensao busca facil','category'=>'Alongamento'];searchCheck(searchCall('a','GET','/exercises')===[]);
echo "$checks verificações de busca sem acentos PHP/MySQL passaram.\n";

foreach(['tri fa','FA   TRI',"ext\tbus"] as $term){$_GET=['q'=>$term];$found=array_column(searchCall('a','GET','/exercises'),'id');sort($found);searchCheck($found===$ids);}
$_GET=['q'=>'tri inexistente'];searchCheck(searchCall('a','GET','/exercises')===[]);
echo "Busca por trechos separados e em ordem livre aprovada em PHP/MySQL.\n";
