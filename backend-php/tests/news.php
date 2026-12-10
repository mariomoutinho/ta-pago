<?php
declare(strict_types=1);
require dirname(__DIR__).'/bootstrap.php';$config=tapagoConfig();
if(!preg_match('/dbname=tapago_test_news_[a-f0-9]+(?:;|$)/',$config['dsn']))throw new RuntimeException('Somente banco sintético de novidades');
$db=tapagoDb($config);$checks=0;function checkNews(bool $ok):void{global$checks;if(!$ok)throw new RuntimeException('Verificação de novidades falhou');$checks++;}
foreach(['a','b']as$id)$db->create('User',['id'=>'test-teacher-'.$id,'name'=>'Professor sintético','email'=>$id.'@example.test','role'=>'personal','passwordHash'=>TaPago\passwordHash('senha-sintetica')]);
$iv=random_bytes(12);$tag='';$data=openssl_encrypt(json_encode(['name'=>'Aluna sintética']),'aes-256-gcm',hex2bin($config['enrollmentKey']),OPENSSL_RAW_DATA,$iv,$tag);
$r=$db->create('EnrollmentRequest',['personalId'=>'test-teacher-a','emailHash'=>'synthetic','payload'=>implode('.',array_map('base64_encode',[$iv,$tag,$data])),'policyVersion'=>'test','consentAt'=>TaPago\now()]);
$news=new TaPago\News($db,$config);$feed=$news->feed('test-teacher-a');checkNews(count($feed)===1);checkNews($feed[0]['read']===false);checkNews($feed[0]['url']==='/alunos/cadastros?cadastro='.rawurlencode($r['id']));checkNews($news->feed('test-teacher-b')===[]);
try{$news->markRead('test-teacher-b',[$r['id']]);throw new RuntimeException('Isolamento falhou');}catch(TaPago\HttpError$e){checkNews($e->status===404);}
$news->markRead('test-teacher-a',[$r['id']]);checkNews($news->feed('test-teacher-a')[0]['read']===true);checkNews($db->required('EnrollmentRequest','id=?',[$r['id']])['status']==='pending');
$student=$db->create('Student',['personalId'=>'test-teacher-a','name'=>'Aluna sintética','startDate'=>'2026-12-10','mainGoal'=>'']);$db->update('EnrollmentRequest',$r['id'],['status'=>'active','studentId'=>$student['id']]);checkNews($news->feed('test-teacher-a')[0]['url']==='/alunos/'.$student['id']);
echo "Novidades PHP: $checks verificações aprovadas em banco isolado.\n";
