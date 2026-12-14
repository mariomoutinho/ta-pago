<?php
declare(strict_types=1);
namespace TaPago;

final class GoogleRedirect {
    public function __construct(public string $location) {}
    public function send(): void { header('Location: '.$this->location,true,302); }
}

final class GoogleOAuth {
    private const CALLBACK = '/api/auth/google/callback';
    public function __construct(private array $config, private ?\Closure $transport=null) {}
    public function settings(): ?array {
        $id=$this->config['googleClientId']??'';$secret=$this->config['googleClientSecret']??'';$origin=$this->config['origin']??'';
        $url=parse_url($origin);
        if(!is_string($id)||!preg_match('/^[a-zA-Z0-9_-]+\.apps\.googleusercontent\.com$/D',$id)||!is_string($secret)||$secret===''||(!$this->transport&&!function_exists('curl_init'))||!$url||isset($url['user'])||isset($url['pass'])||isset($url['query'])||isset($url['fragment'])||isset($url['path'])||!isset($url['host'])||!in_array($url['scheme']??'',['https','http'],true)||(($url['scheme']??'')!=='https'&&!in_array($url['host'],['localhost','127.0.0.1'],true)))return null;
        return ['clientId'=>$id,'clientSecret'=>$secret,'origin'=>$origin,'redirectUri'=>$origin.($this->config['basePath']??'').self::CALLBACK];
    }
    public static function returnTo(mixed $input): string {
        if(!is_string($input)||strlen($input)>2048||!str_starts_with($input,'/')||str_starts_with($input,'//')||preg_match('/[\\\\\x00-\x20\x7f]/',$input)||str_starts_with($input,'/api/'))return '/';
        return $input;
    }
    public static function identity(mixed $profile): array {
        ensure(is_array($profile)&&is_string($profile['sub']??null)&&preg_match('/^[a-zA-Z0-9_-]{1,191}$/D',$profile['sub'])&&($profile['email_verified']??null)===true&&is_string($profile['email']??null)&&strlen($profile['email'])<=254&&filter_var($profile['email'],FILTER_VALIDATE_EMAIL)&&str_ends_with(strtolower($profile['email']),'@gmail.com'),'Use uma conta Gmail verificada para continuar com Google.',401);
        $email=strtolower($profile['email']);$name=is_string($profile['name']??null)?mb_substr(trim($profile['name']),0,120):'';
        return ['sub'=>$profile['sub'],'email'=>$email,'name'=>mb_strlen($name)>=2?$name:str_pad(substr(explode('@',$email)[0],0,120),2,' ')];
    }
    private function request(string $url, ?array $body=null, ?string $accessToken=null): array {
        if($this->transport)return ($this->transport)($url,$body,$accessToken);
        ensure(function_exists('curl_init'),'Acesso Google indisponível.',503);
        $curl=curl_init($url);$headers=['Accept: application/json'];
        if($body!==null)$headers[]='Content-Type: application/x-www-form-urlencoded';
        if($accessToken!==null)$headers[]='Authorization: Bearer '.$accessToken;
        curl_setopt_array($curl,[CURLOPT_RETURNTRANSFER=>true,CURLOPT_FOLLOWLOCATION=>false,CURLOPT_CONNECTTIMEOUT=>5,CURLOPT_TIMEOUT=>10,CURLOPT_PROTOCOLS=>CURLPROTO_HTTPS,CURLOPT_HTTPHEADER=>$headers]);
        if($body!==null)curl_setopt_array($curl,[CURLOPT_POST=>true,CURLOPT_POSTFIELDS=>http_build_query($body)]);
        $raw=curl_exec($curl);$status=curl_getinfo($curl,CURLINFO_HTTP_CODE);curl_close($curl);
        ensure(is_string($raw)&&strlen($raw)<=65536&&$status===200,'Não foi possível confirmar o acesso Google.',401);
        $value=json_decode($raw,true,32,JSON_THROW_ON_ERROR);ensure(is_array($value),'Resposta Google inválida.',401);return $value;
    }
    public function profile(string $code,string $verifier): array {
        $settings=$this->settings();ensure($settings!==null,'Acesso Google indisponível.',503);
        $token=$this->request('https://oauth2.googleapis.com/token',['grant_type'=>'authorization_code','code'=>$code,'client_id'=>$settings['clientId'],'client_secret'=>$settings['clientSecret'],'redirect_uri'=>$settings['redirectUri'],'code_verifier'=>$verifier]);
        ensure(is_string($token['access_token']??null)&&$token['access_token']!==''&&strlen($token['access_token'])<=4096&&($token['token_type']??null)==='Bearer'&&!preg_match('/[\r\n]/',$token['access_token']),'Resposta Google inválida.',401);
        return self::identity($this->request('https://openidconnect.googleapis.com/v1/userinfo',null,$token['access_token']));
    }
    public static function pending(mixed $raw,array $query): array {
        ensure(is_string($raw)&&strlen($raw)<=4096,'Acesso Google expirado.',401);
        $data=json_decode(base64_decode(strtr($raw,'-_','+/'),true)?:'',true,16,JSON_THROW_ON_ERROR);
        ensure(is_array($data)&&is_string($query['state']??null)&&preg_match('/^[a-f0-9]{64}$/D',$query['state'])&&is_string($data['state']??null)&&hash_equals($data['state'],$query['state'])&&is_int($data['created']??null)&&time()-$data['created']<=600&&$data['created']<=time()&&is_string($data['verifier']??null)&&preg_match('/^[a-zA-Z0-9_-]{43}$/D',$data['verifier'])&&!isset($query['error'])&&is_string($query['code']??null)&&strlen($query['code'])>0&&strlen($query['code'])<=4096,'Acesso Google expirado ou cancelado.',401);
        return $data;
    }
}

trait GoogleAuth {
    private function googleRoute(string $path): mixed {
        $oauth=$this->google??new GoogleOAuth($this->config);$settings=$oauth->settings();
        if($path==='/auth/google/settings')return ['enabled'=>$settings!==null];
        if(!$settings)return new GoogleRedirect(($this->config['basePath']??'').'/entrar?googleError=1');
        $secure=str_starts_with($settings['origin'],'https:');$cookieName=$secure?'__Host-tapago_google_php':'tapago_google_php';
        $cookie=['httponly'=>true,'secure'=>$secure,'samesite'=>'Lax','path'=>'/'];
        if($path==='/auth/google/start'){
            $state=bin2hex(random_bytes(32));$verifier=rtrim(strtr(base64_encode(random_bytes(32)),'+/','-_'),'=');
            $data=['state'=>$state,'verifier'=>$verifier,'created'=>time(),'returnTo'=>GoogleOAuth::returnTo($_GET['returnTo']??'/')];
            setcookie($cookieName,rtrim(strtr(base64_encode(encode($data)),'+/','-_'),'='),[...$cookie,'expires'=>time()+600]);
            return new GoogleRedirect('https://accounts.google.com/o/oauth2/v2/auth?'.http_build_query(['client_id'=>$settings['clientId'],'redirect_uri'=>$settings['redirectUri'],'response_type'=>'code','scope'=>'openid email profile','state'=>$state,'code_challenge'=>rtrim(strtr(base64_encode(hash('sha256',$verifier,true)),'+/','-_'),'='),'code_challenge_method'=>'S256','prompt'=>'select_account','access_type'=>'online']));
        }
        $raw=$_COOKIE[$cookieName]??null;setcookie($cookieName,'',[...$cookie,'expires'=>time()-3600]);
        $pending=GoogleOAuth::pending($raw,$_GET);$profile=$oauth->profile($_GET['code'],$pending['verifier']);
        $user=$this->db->one('User','googleSubject=?',[$profile['sub']],true);
        if(!$user){
            $user=$this->db->one('User','email=?',[$profile['email']],true);
            if($user){
                ensure(!($user['googleSubject']??null)&&$this->authorizedAccount($user),'Acesso Google indisponível para esta conta.',403);
                $this->db->update('User',$user['id'],['googleSubject'=>$profile['sub']]);
            }else{
                ensure($this->config['registrationEnabled']??false,'Criação de contas indisponível',403);
                $user=$this->db->create('User',['email'=>$profile['email'],'name'=>$profile['name'],'role'=>'student','googleSubject'=>$profile['sub'],'passwordHash'=>passwordHash(bin2hex(random_bytes(48)))]);
            }
        }
        ensure($this->authorizedAccount($user),'O acesso de personal depende de autorização.',403);
        $this->establishSession($user);
        return new GoogleRedirect(GoogleOAuth::returnTo($pending['returnTo']??'/'));
    }
}
