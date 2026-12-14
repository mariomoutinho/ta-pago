<?php
declare(strict_types=1);
if(PHP_SAPI!=='cli')exit(1);
require dirname(__DIR__).'/bootstrap.php';
function googleCheck(bool $condition,string $label): void { if(!$condition)throw new RuntimeException($label); }
function googleReject(callable $action,string $label): void { try{$action();}catch(Throwable){return;}throw new RuntimeException($label); }
$config=tapagoConfig();$db=tapagoDb($config);
$config['googleClientId']='fixture.apps.googleusercontent.com';$config['googleClientSecret']='synthetic-google-secret';
$profile=['sub'=>'synthetic-google-sub','email'=>'synthetic.google.login@gmail.com','email_verified'=>true,'name'=>'Aluno sintético'];
$calls=[];
$transport=function(string $url,?array $body,?string $token)use(&$profile,&$calls):array{
    $calls[]=[$url,$body,$token];
    if($url==='https://oauth2.googleapis.com/token'){
        googleCheck(($body['client_secret']??'')==='synthetic-google-secret'&&($body['code_verifier']??'')===str_repeat('v',43),'Troca de código com segredo e PKCE');
        return ['access_token'=>'synthetic-access-token','token_type'=>'Bearer'];
    }
    googleCheck($url==='https://openidconnect.googleapis.com/v1/userinfo'&&$token==='synthetic-access-token','Identidade somente no endpoint oficial');return $profile;
};
$google=new \TaPago\GoogleOAuth($config,$transport);
googleCheck($google->settings()!==null,'Configuração Google válida');
googleCheck((new \TaPago\GoogleOAuth([...$config,'googleClientSecret'=>'']))->settings()===null,'Sem segredo fica desativado');
foreach(['//evil.test','/\\evil.test','https://evil.test',"/\r\nevil",'/api/auth/google/start'] as $target)googleCheck(\TaPago\GoogleOAuth::returnTo($target)==='/','Retorno externo bloqueado');
googleReject(fn()=>\TaPago\GoogleOAuth::identity([...$profile,'email_verified'=>false]),'E-mail não verificado rejeitado');
googleReject(fn()=>\TaPago\GoogleOAuth::identity([...$profile,'email'=>'other@example.test']),'Conta não Gmail rejeitada');
$initial=['state'=>str_repeat('a',64),'verifier'=>str_repeat('v',43),'created'=>time(),'returnTo'=>'/treinos?rotina=synthetic'];
function googleCookie(array $value): string { return rtrim(strtr(base64_encode(json_encode($value,JSON_THROW_ON_ERROR)),'+/','-_'),'='); }
googleReject(fn()=>\TaPago\GoogleOAuth::pending(googleCookie([...$initial,'created'=>time()-601]),['state'=>$initial['state'],'code'=>'code']),'Cookie expirado rejeitado');
googleReject(fn()=>\TaPago\GoogleOAuth::pending(googleCookie($initial),['state'=>str_repeat('b',64),'code'=>'code']),'State divergente rejeitado');
function googleLogin(\TaPago\Db $db,array $config,\TaPago\GoogleOAuth $google,array $initial): mixed {
    $_SERVER['REQUEST_METHOD']='GET';unset($_SERVER['HTTP_ORIGIN'],$_SERVER['HTTP_AUTHORIZATION']);$_SERVER['REMOTE_ADDR']='127.0.0.1';
    $_GET=['state'=>$initial['state'],'code'=>'synthetic-code'];$_COOKIE=['tapago_google_php'=>googleCookie($initial)];
    return (new \TaPago\App($db,$config,$google))->handle('GET','/auth/google/callback');
}
$response=googleLogin($db,$config,$google,$initial);
googleCheck($response instanceof \TaPago\GoogleRedirect&&$response->location==='/treinos?rotina=synthetic','Retorno após login');
$user=$db->required('User','googleSubject=?',[$profile['sub']]);
googleCheck($user['role']==='student'&&!str_contains($user['passwordHash'],'synthetic-access-token'),'Cria somente aluno e não armazena token Google');
googleCheck(count($db->rows('Session','userId=?',[$user['id']]))===1,'Sessão local criada');
googleLogin($db,$config,$google,$initial);
googleCheck(count($db->rows('User','googleSubject=?',[$profile['sub']]))===1,'Sem duplicar conta por sub');
$password=\TaPago\passwordHash('senha anterior sintética');
$existing=$db->create('User',['email'=>'existing.google.login@gmail.com','name'=>'Aluno existente','role'=>'student','passwordHash'=>$password]);
$profile=[...$profile,'sub'=>'existing-google-sub','email'=>$existing['email']];googleLogin($db,$config,$google,$initial);
$linked=$db->required('User','id=?',[$existing['id']]);googleCheck($linked['googleSubject']===$profile['sub']&&$linked['passwordHash']===$password,'Vincula conta e preserva senha');
$blocked=$db->create('User',['email'=>'blocked.google.login@gmail.com','name'=>'Professor sem autorização','role'=>'personal','passwordHash'=>$password]);
$profile=[...$profile,'sub'=>'blocked-google-sub','email'=>$blocked['email']];$response=googleLogin($db,$config,$google,$initial);
googleCheck($response instanceof \TaPago\GoogleRedirect&&$response->location==='/entrar?googleError=1','Professor sem autorização rejeitado');
googleCheck(($db->required('User','id=?',[$blocked['id']])['googleSubject']??null)===null,'Falha não vincula conta bloqueada');
$profile=[...$profile,'sub'=>'registration-disabled','email'=>'disabled.google.login@gmail.com'];googleLogin($db,[...$config,'registrationEnabled'=>false],$google,$initial);
googleCheck($db->one('User','googleSubject=?',[$profile['sub']])===null,'Cadastro desativado respeitado');
$_GET=['state'=>str_repeat('b',64),'code'=>'bad-state'];$_COOKIE=['tapago_google_php'=>googleCookie($initial)];$before=count($calls);(new \TaPago\App($db,$config,$google))->handle('GET','/auth/google/callback');
googleCheck(count($calls)===$before,'State inválido não troca código');
echo "Login Google PHP: configuração, PKCE, estado, origem, Gmail verificado, vínculo, papel, sessão e falhas validados.\n";
