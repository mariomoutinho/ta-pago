<?php
declare(strict_types=1);
namespace TaPago;

const PERSISTENT_SESSION_EXPIRY = '9999-12-31T23:59:59.000Z';
const SESSION_COOKIE_SECONDS = 400 * 86400;

trait Auth {
    // A sessão é revogada ao sair; o cookie durável é renovado durante o uso.
    private function studentAccess(string $method,string $code,array $body): array {
        ensure(preg_match('/^[a-f0-9]{64}$/D',$code)===1,'Convite inválido ou expirado');
        $invite=$this->db->one('Invitation','tokenHash=?',[hash('sha256',$code)],$this->writing);
        ensure($invite!==null&&!$invite['consumedAt']&&$invite['expiresAt']>now(),'Convite inválido ou expirado');
        $student=$this->db->required('Student','id=?',[$invite['studentId']],$this->writing);
        $enrollment=$this->db->one('EnrollmentRequest','studentId=?',[$student['id']]);
        ensure(($enrollment===null||$enrollment['status']==='active')&&!$student['accountId']&&$student['linkStatus']!=='ended'&&$student['email'],'Convite inválido ou expirado');
        $existing=$this->db->one('User','email=?',[strtolower($student['email'])]);
        if($method==='GET')return ['name'=>$student['name'],'email'=>$student['email'],'existingAccount'=>$existing!==null];
        ensure($method==='POST','Recurso não encontrado',404);
        $password=$body['password']??null;
        ensure(is_string($password)&&mb_strlen($password)>=6,'Use pelo menos 6 caracteres na senha.');
        ensure($existing===null,'Você já tem conta. Entre com sua senha e aceite o convite.',409);
        $user=$this->db->create('User',['name'=>$student['name'],'email'=>strtolower($student['email']),'role'=>'student','passwordHash'=>passwordHash($password)]);
        $this->db->update('Student',$student['id'],['accountId'=>$user['id'],'linkStatus'=>'active']);
        $this->db->update('Invitation',$invite['id'],['consumedAt'=>now()]);
        $this->history($student['id'],'Acesso ativado pelo aluno');
        $this->status=201;return ['ok'=>true];
    }
    private function authorizedAccount(array $user): bool {
        return $user['role']!=='personal' || in_array($user['id'],$this->config['authorizedPersonalIds']??[],true) || ($user['professionalAuthorized']??false)===true;
    }
    private function adminUser(array $user): array {
        return [...array_intersect_key($user,array_flip(['id','name','email','role'])),'isAdmin'=>$user['role']==='personal'&&in_array($user['id'],$this->config['authorizedAdminIds']??[],true),'passwordChangeSuggested'=>str_starts_with($user['passwordHash'],'initial-pin:')];
    }
    private function rate(string $bucket, int $limit = 20, int $windowSeconds = 900): void {
        // Não confiar em X-Forwarded-For enviado pelo cliente.
        $key=hash('sha256',$bucket.'|'.($_SERVER['REMOTE_ADDR']??'cli'));
        $time=time();
        $this->db->query('DELETE FROM RateLimit WHERE expires<?',[$time]);
        $this->db->query('INSERT INTO RateLimit (id,hits,expires) VALUES (?,1,?) ON DUPLICATE KEY UPDATE hits=hits+1',[$key,$time+$windowSeconds]);
        $hits=$this->db->query('SELECT hits FROM RateLimit WHERE id=?',[$key])->fetchColumn();
        ensure((int)$hits<=$limit,$windowSeconds===900?'Muitas tentativas. Aguarde 15 minutos.':'Aguarde um momento antes de interagir novamente.',429);
    }
    private function sessionUser(): ?array {
        $token=$_COOKIE['tapago_session_php']??'';
        $authorization=$_SERVER['HTTP_AUTHORIZATION']??'';
        if (str_starts_with($authorization,'Bearer ')) $token=substr($authorization,7);
        if (!preg_match('/^[a-f0-9]{64}$/D',$token)) return null;
        $session=$this->db->one('Session','id=? AND expiresAt>?',[hash('sha256',$token),now()]);
        if (!$session) return null;
        $this->sessionId=$session['id'];
        $u=$this->db->one('User','id=?',[$session['userId']]);
        if (!$u || !$this->authorizedAccount($u)) return null;
        if ($session['expiresAt'] !== PERSISTENT_SESSION_EXPIRY) {
            $this->db->update('Session',$session['id'],['expiresAt'=>PERSISTENT_SESSION_EXPIRY]);
        }
        if (!str_starts_with($authorization,'Bearer ')) $this->cookie($token,time()+SESSION_COOKIE_SECONDS);
        return $this->adminUser($u);
    }
    private function cookie(string $token, int $expires): void {
        setcookie('tapago_session_php',$token,['expires'=>$expires,'path'=>($this->config['basePath']?:'').'/',
            'secure'=>$this->config['environment']==='production','httponly'=>true,'samesite'=>'Strict']);
    }
    private function authenticate(array $input, bool $register): array {
        ensure(is_string($input['email']??null) && (!$register || is_string($input['name']??null)),'Cadastro inválido');
        $email=strtolower(trim($input['email']??'')); $password=$input['password']??null;
        ensure(filter_var($email,FILTER_VALIDATE_EMAIL)!==false && strlen($email)<=254,'E-mail inválido');
        ensure(is_string($password) && (mb_strlen($password)>=6 || (!$register&&preg_match('/^\d{4}$/D',$password)===1)),$register?'Use pelo menos 6 caracteres na senha.':'Informe sua senha.');
        if ($register) {
            ensure($this->config['registrationEnabled']??false,'Criação de contas indisponível',403);
            $name=trim($input['name']??''); $role=$input['role']??'';
            ensure(mb_strlen($name)>=2 && mb_strlen($name)<=120 && in_array($role,['personal','student'],true),'Cadastro inválido');
            ensure($role==='student','O acesso de personal depende de autorização. Cadastre-se como aluno.',403);
            $user=$this->db->create('User',['name'=>$name,'email'=>$email,'role'=>$role,'passwordHash'=>passwordHash($password)]);
            $this->status=201;
        } else {
            $user=$this->db->one('User','email=?',[$email]);
            // Trabalho de hash também quando o usuário não existe.
            $valid=$user ? passwordValid($password,$user['passwordHash']) : password_verify($password,'$2y$12$3euPcmQFCiblsZeEu5s7pOdiXxFh0ECucOG0k71VlHHFGu9pDN6fi');
            ensure($user!==null && $valid,'E-mail ou senha inválidos',401);
            ensure($this->authorizedAccount($user),'O acesso de personal depende de autorização.',403);
            $initial=str_starts_with($user['passwordHash'],'initial-pin:');$hash=$initial?substr($user['passwordHash'],12):$user['passwordHash'];
            if (!str_starts_with($hash,'bcrypt-sha384:')) $this->db->update('User',$user['id'],['passwordHash'=>($initial?'initial-pin:':'').passwordHash($password)]);
        }
        return $this->establishSession($user);
    }
    private function establishSession(array $user): array {
        $token=bin2hex(random_bytes(32));
        $this->db->query('DELETE FROM Session WHERE expiresAt<?',[now()]);
        $this->db->create('Session',['id'=>hash('sha256',$token),'userId'=>$user['id'],'expiresAt'=>PERSISTENT_SESSION_EXPIRY]);
        $this->cookie($token,time()+SESSION_COOKIE_SECONDS);
        $out=['user'=>$this->adminUser($user)];
        if (($_SERVER['HTTP_X_CLIENT_PLATFORM']??'')==='native') $out['token']=$token;
        return $out;
    }
    private function personal(): void { ensure(($this->user['role']??'')==='personal','Acesso exclusivo do personal',403); }
    private function changePassword(array $body): array {
        $current=$body['currentPassword']??null;$password=$body['password']??null;
        ensure(is_string($current)&&strlen($current)>0,'Informe sua senha atual.');
        ensure(is_string($password)&&mb_strlen($password)>=6,'Use pelo menos 6 caracteres na senha.');
        $user=$this->db->required('User','id=?',[$this->user['id']],true);
        ensure(passwordValid($current,$user['passwordHash']),'A senha atual está incorreta.',403);
        $this->db->update('User',$user['id'],['passwordHash'=>passwordHash($password)]);
        return ['ok'=>true];
    }
    private function pupil(): void { ensure(($this->user['role']??'')==='student','Entre com uma conta de aluno',403); }
    private function own(string $table, string $id, string $key='ownerId'): array {
        $this->personal();
        return $this->db->required($table,"id=? AND `$key`=?",[$id,$this->user['id']],$this->writing);
    }
    private function claim(array $body): array {
        $this->pupil(); $code=$body['code']??'';
        ensure(is_string($code)&&strlen($code)>=20&&strlen($code)<=128,'Convite inválido');
        $invite=$this->db->one('Invitation','tokenHash=?',[hash('sha256',$code)],true);
        ensure($invite!==null && !$invite['consumedAt'] && $invite['expiresAt']>now(),'Convite inválido ou expirado');
        $s=$this->db->required('Student','id=?',[$invite['studentId']],true);
        ensure($s['linkStatus']!=='ended','Convite inválido ou expirado');
        $registration=$this->db->one('EnrollmentRequest','studentId=?',[$s['id']]);
        if ($registration) ensure($registration['status']==='active' && strtolower($s['email'])===$this->user['email'],'Use a conta do titular indicado no cadastro',403);
        ensure(!$s['accountId'] || $s['accountId']===$this->user['id'],'Este cadastro já possui um vínculo',409);
        $this->db->update('Invitation',$invite['id'],['consumedAt'=>now()]);
        $this->db->update('Student',$s['id'],['accountId'=>$this->user['id'],'linkStatus'=>'active']);
        $this->history($s['id'],'Vínculo aceito pelo aluno');
        return ['id'=>$s['id']];
    }
}
