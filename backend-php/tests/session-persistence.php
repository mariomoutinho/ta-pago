<?php
declare(strict_types=1);
namespace TaPago;

// Executa o trait real sem depender de MySQL, cookies reais ou contas existentes.
require_once __DIR__.'/../src/Auth.php';
function now(): string { return $GLOBALS['testNow']; }
function setcookie(string $name,string $value,array $options): bool { $GLOBALS['testCookies'][]=[$name,$value,$options];return true; }
final class SessionTestDb {
    public array $sessions=[];
    public array $user=['id'=>'synthetic','name'=>'Aluno teste','email'=>'synthetic@example.test','role'=>'student'];
    public function one(string $table,string $where,array $params): ?array {
        if($table==='User')return $this->user;
        $session=$this->sessions[$params[0]]??null;
        return $session&&$session['expiresAt']>$params[1]?$session:null;
    }
    public function update(string $table,string $id,array $data): void { $this->sessions[$id]=array_merge($this->sessions[$id],$data); }
}
final class SessionTestHost {
    use Auth;
    public array $config=['basePath'=>'','environment'=>'production'];
    public string $sessionId='';
    public function __construct(public SessionTestDb $db) {}
    // Projeção de identidade fora do escopo; permite executar o ensaio também no PHP 8.0 local.
    private function adminUser(array $user): array { return array_intersect_key($user,array_flip(['id','name','email','role'])); }
    public function read(): ?array { return $this->sessionUser(); }
}
function check(bool $condition,string $message): void { if(!$condition)throw new \RuntimeException($message); }
$GLOBALS['testNow']='2026-11-30T00:00:00.000Z';$GLOBALS['testCookies']=[];
$token=str_repeat('a',64);$id=hash('sha256',$token);$db=new SessionTestDb();
$db->sessions[$id]=['id'=>$id,'userId'=>'synthetic','expiresAt'=>'2026-11-30T12:00:00.000Z'];
$_COOKIE=['tapago_session_php'=>$token];$_SERVER=[];
check((new SessionTestHost($db))->read()['id']==='synthetic','Sessão válida perdida');
check($db->sessions[$id]['expiresAt']==='9999-12-31T23:59:59.000Z','Sessão antiga não preservada');
[$name,$value,$cookie]=$GLOBALS['testCookies'][0];
check($name==='tapago_session_php'&&$value===$token,'Cookie trocado');
check($cookie['httponly']&&$cookie['secure']&&$cookie['samesite']==='Strict'&&$cookie['expires']>time()+399*86400,'Cookie persistente inseguro ou curto');
$GLOBALS['testNow']='2028-11-30T00:00:00.000Z';
check((new SessionTestHost($db))->read()['id']==='synthetic','Reabertura após 12 horas perdeu sessão');
$_SERVER['HTTP_AUTHORIZATION']='Bearer '.$token;$GLOBALS['testCookies']=[];
check((new SessionTestHost($db))->read()['id']==='synthetic'&&!$GLOBALS['testCookies'],'Token nativo depende de cookie');
unset($db->sessions[$id]);
check((new SessionTestHost($db))->read()===null,'Token revogado foi reativado');
$db->sessions[$id]=['id'=>$id,'userId'=>'synthetic','expiresAt'=>'2026-11-29T00:00:00.000Z'];
check((new SessionTestHost($db))->read()===null,'Sessão expirada foi reativada');
$db->sessions[$id]['expiresAt']='9999-12-31T23:59:59.000Z';$db->user['role']='personal';
check((new SessionTestHost($db))->read()===null,'Personal não autorizado recuperou acesso');
echo "Persistência PHP: 9 verificações aprovadas\n";
