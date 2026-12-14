<?php
declare(strict_types=1);
namespace TaPago;

final class App {
    use Auth, GoogleAuth, Students, Evaluations, Workouts, TrainingSessions, Enrollment, Media, Groups, Admin, Social;
    public int $status=200;
    public ?array $user=null;
    public array $deferredNotifications=[];
    public function sendDeferredNotifications(): void {
        foreach(array_unique($this->deferredNotifications) as $owner)foreach([Push::class,AndroidPush::class] as $provider)try{(new $provider($this->db,$this->config))->dispatch($owner);}catch(\Throwable){error_log('TaPago push: deferred dispatch failed');}
        $this->deferredNotifications=[];
    }
    private ?string $sessionId=null;
    private bool $writing=false;
    public Validation $validation;
    public function __construct(public Db $db, public array $config, private ?GoogleOAuth $google=null) { $this->validation=new Validation(); }
    public function handle(string $method, string $path, array $body=[]): mixed {
        ensure(!isset($_SERVER['HTTP_ORIGIN']) || $_SERVER['HTTP_ORIGIN']===$this->config['origin'],'Origem não autorizada',403);
        if (!in_array($method,['GET','HEAD','OPTIONS'],true)) ensure(($_SERVER['HTTP_X_REQUESTED_WITH']??'')==='TaPago','Requisição inválida',403);
        if ($method==='OPTIONS') { $this->status=204; return null; }
        if (in_array($path,['/auth/login','/auth/register','/auth/password','/me/claim'],true)) $this->rate('auth');
        if (in_array($path,['/auth/google/start','/auth/google/callback'],true)) $this->rate('auth');
        if (str_starts_with($path,'/public/enrollment/')) $this->rate('enrollment',30);
        if (str_starts_with($path,'/public/student-access/')) $this->rate('student-access');
        $this->writing=!in_array($method,['GET','HEAD'],true) || ($method==='GET' && (in_array($path,['/auth/google/callback','/exercises','/me/workout-recommendation'],true)||preg_match('~^/me/workouts/[^/]+/execution$~D',$path)));
        if ($this->writing) $this->db->pdo->beginTransaction();
        try {
            $result=$this->dispatch($method,$path,$body);
            if ($this->writing) $this->db->pdo->commit();
            return $result;
        } catch (\Throwable $e) {
            $this->deferredNotifications=[];
            if ($this->db->pdo->inTransaction()) $this->db->pdo->rollBack();
            if($path==='/auth/google/callback')return new GoogleRedirect(($this->config['basePath']??'').'/entrar?googleError=1');
            throw $e;
        }
    }
    private function dispatch(string $method,string $path,array $body): mixed {
        if ($path==='/health' && $method==='GET') { $this->db->query('SELECT id FROM User LIMIT 1'); return ['status'=>'ok']; }
        if($method==='GET'&&in_array($path,['/auth/google/settings','/auth/google/start','/auth/google/callback'],true))return $this->googleRoute($path);
        if ($method==='POST' && in_array($path,['/auth/login','/auth/register'],true)) return $this->authenticate($body,$path==='/auth/register');
        $this->user=$this->sessionUser();
        if ($path==='/auth/status' && $method==='GET') return ['user'=>$this->user];
        if (preg_match('~^/public/enrollment/([^/]+)$~D',$path,$m)) return $this->publicEnrollment($method,$m[1],$body);
        if (preg_match('~^/public/student-access/([^/]+)$~D',$path,$m)) return $this->studentAccess($method,$m[1],$body);
        ensure($this->user!==null,'Entre na sua conta para continuar',401);
        if($path==='/editor-preferences'&&in_array($method,['GET','PUT'],true)){
            $this->personal();$account=$this->db->required('User','id=?',[$this->user['id']]);
            $preferences=$this->validation->parse('editorPreferencesSchema',$method==='PUT'?$body:($account['editorPreferences']??[]));
            if($method==='PUT')$this->db->update('User',$this->user['id'],['editorPreferences'=>$preferences]);return $preferences;
        }
        if ($path==='/auth/password' && $method==='PUT') return $this->changePassword($body);
        if(str_starts_with($path,'/social/'))return $this->socialRoute($method,$path,$body);
        [$sessionHandled,$sessionResult]=$this->trainingRoute($method,$path,$body);
        if($sessionHandled)return $sessionResult;
        if($method==='GET'&&$path==='/admin/profiles')return $this->adminProfiles();
        if(str_starts_with($path,'/admin/'))return $this->adminAction($method,$path,$body);
        if ($path==='/exercise-videos' && $method==='PUT') return $this->uploadVideo();
        if (preg_match('~^/exercise-videos/([a-f0-9]{64})/([a-f0-9]{32})\.mp4$~D',$path,$m) && in_array($method,['GET','HEAD'],true)) return $this->video($m[1],$m[2]);
        if ($path==='/auth/logout' && $method==='POST') { $this->db->delete('Session',$this->sessionId); $this->cookie('',time()-3600); return ['ok'=>true]; }
        if ($path==='/me/claim' && $method==='POST') return $this->claim($body);
        if ($path==='/me/students' && $method==='GET') {
            $this->pupil(); return array_map(function($s) { return array_merge(array_intersect_key($s,array_flip(['id','name','mainGoal','linkStatus','startDate'])),['personal'=>$this->teacher($s['personalId'])]); },$this->db->rows('Student','accountId=?',[$this->user['id']]));
        }
        if ($path==='/me/workout-plans' && $method==='GET') return $this->myPlans();
        if (preg_match('~^/me/workouts/([^/]+)/execution$~D',$path,$m) && $method==='GET') return $this->executionState($m[1]);
        if (preg_match('~^/me/workout-exercises/([^/]+)/execution$~D',$path,$m) && $method==='POST') return $this->executionCommand($m[1],$body);
        if ($path==='/me/workout-calendar' && $method==='GET') return $this->studentCalendar();
        if (preg_match('~^/me/workouts/([^/]+)/load-history$~D',$path,$m) && $method==='GET') return $this->loadHistory($m[1]);
        if (preg_match('~^/me/workouts/([^/]+)/sessions$~D',$path,$m) && $method==='GET') return $this->workoutSessions($m[1]);
        if (preg_match('~^/me/workout-exercises/([^/]+)/progress$~D',$path,$m) && $method==='PUT') return $this->studentProgress($m[1],$body);
        if (str_starts_with($path,'/fitness-groups')) return $this->groupRoute($method,$path,$body);
        if (preg_match('~^/me/workout-exercises/([^/]+)/loads$~D',$path,$m) && $method==='PUT') return $this->studentLoads($m[1],$body);
        if (preg_match('~^/me/workouts/([^/]+)/feedbacks$~D',$path,$m) && $method==='POST') return $this->feedback($m[1],$body);
        if (preg_match('~^/me/workouts/([^/]+)/completion$~D',$path,$m) && $method==='POST') return $this->completeWorkout($m[1]);
        if (preg_match('~^/(me/)?students(?:/([^/]+))?(.*)$~D',$path,$m)) return $this->studentRoute($method,($m[1]??'')!=='',$m[2]??null,$m[3]??'',$body);
        $this->personal();
        if ($path==='/student-groups' && $method==='GET') return array_column($this->db->query('SELECT DISTINCT trainingGroup FROM Student WHERE personalId=? AND trainingGroup<>? ORDER BY trainingGroup',[$this->user['id'],''])->fetchAll(\PDO::FETCH_ASSOC),'trainingGroup');
        if($path==='/notifications/android/settings'&&$method==='GET')return ['configured'=>(new AndroidPush($this->db,$this->config))->configured()];
        if(preg_match('~^/notifications/android/(subscribe|unsubscribe|test)$~D',$path,$m)&&$method==='POST'){
            ensure(AndroidPush::installation($body['installation']??null),'Inscrição Android inválida');$push=new AndroidPush($this->db,$this->config);
            if($m[1]==='subscribe'){ensure(AndroidPush::token($body['token']??null),'Token Android inválido');return $push->subscribe($this->user['id'],$body['installation'],$body['token']);}
            if($m[1]==='test')$push->scheduleTest($this->user['id'],$body['installation']);else $push->unsubscribe($this->user['id'],$body['installation']);return ['ok'=>true];
        }
        if ($path==='/notifications/settings' && $method==='GET') return ['publicKey'=>(new Push($this->db,$this->config))->publicKey()];
        if ($path==='/notifications/receipt'&&$method==='POST') {
            ensure(is_string($body['endpoint']??null)&&is_bool($body['shown']??null),'Confirmação inválida');
            (new Push($this->db,$this->config))->receipt($this->user['id'],$body['endpoint'],$body['shown']);return ['ok'=>true];
        }
        if ($path==='/notifications/test'&&$method==='POST') {
            ensure(is_string($body['endpoint']??null),'Inscrição inválida');
            (new Push($this->db,$this->config))->scheduleTest($this->user['id'],$body['endpoint']);return ['scheduled'=>true];
        }
        if ($path==='/notifications/summary' && $method==='GET') {
            $rows=$this->db->rows('EnrollmentRequest',"personalId=? AND status='pending' AND updatedAt>=?",[$this->user['id'],at(time()-$this->config['retentionDays']*86400)],'createdAt DESC');
            $feed=(new News($this->db,$this->config))->feed($this->user['id']);
            return ['pending'=>count($rows),'unread'=>count(array_filter($feed,fn($item)=>!$item['read']))];
        }
        if ($path==='/notifications/feed' && $method==='GET') return (new News($this->db,$this->config))->feed($this->user['id']);
        if ($path==='/notifications/read' && $method==='POST') {
            ensure(is_array($body['ids']??null),'Avisos inválidos');(new News($this->db,$this->config))->markRead($this->user['id'],$body['ids']);return ['ok'=>true];
        }
        if (in_array($path,['/notifications/subscribe','/notifications/unsubscribe'],true) && $method==='POST') {
            ensure(is_string($body['endpoint']??null) && strlen($body['endpoint'])<=4096,'Inscrição inválida');
            $push=new Push($this->db,$this->config);
            if($path==='/notifications/subscribe')$push->subscribe($this->user['id'],$body['endpoint']);else $push->unsubscribe($this->user['id'],$body['endpoint']);
            return ['ok'=>true];
        }
        if (str_starts_with($path,'/enrollment/')) return $this->enrollmentRoute($method,substr($path,11),$body);
        if ($path==='/templates' && $method==='GET') return array_map(fn($t)=>$this->template($t['id']),$this->db->rows('EvaluationTemplate','ownerId IN (?,?)',['system',$this->user['id']],'name ASC, version DESC'));
        if ($path==='/templates' && $method==='POST') return $this->newTemplate($body);
        if ($path==='/exercises/catalog' && $method==='POST') return $this->importExerciseCatalog();
        if ($path==='/workout-templates/organize' && $method==='PUT') return $this->organizeCatalog($body);
        if (preg_match('~^/workout-templates/folders(?:/([^/]+))?$~D',$path,$m)) return $this->workoutFolders($method,$m[1]??null,$body);
        if (preg_match('~^/workout-templates/([^/]+)/(folder|duplicate)$~D',$path,$m)) return $this->catalogAction($method,$m[1],$m[2],$body);
        if (preg_match('~^/exercises/([^/]+)/favorite$~D',$path,$m) && $method==='PUT') return $this->favoriteExercise($m[1],$body);
        if (preg_match('~^/(exercises|programs|workout-templates|prescription-presets)(?:/([^/]+))?(/order)?$~D',$path,$m)) return $this->libraryRoute($method,$m[1],$m[2]??null,($m[3]??'')!=='',$body);
        if (preg_match('~^/workout-plans/([^/]+)/import$~D',$path,$m) && $method==='POST')return $this->importWorkouts($m[1],$body);
        if (preg_match('~^/workout-plans/([^/]+)(?:/workouts/([^/]+)/order)?$~D',$path,$m) && $method==='PUT') {
            $plan=$this->db->required('WorkoutPlan',"id=? AND status<>'excluido'",[$m[1]],true); $this->student($plan['studentId'],false);
            return isset($m[2]) ? $this->orderPlan($plan,$m[2],$body) : $this->savePlan($plan['studentId'],$body,$plan);
        }
        if (preg_match('~^/workout-plans/([^/]+)$~D',$path,$m) && $method==='DELETE') {
            $plan=$this->db->required('WorkoutPlan',"id=? AND status<>'excluido'",[$m[1]],true); $this->student($plan['studentId'],false);
            return $this->deletePlan($plan,$body);
        }
        throw new HttpError(404,'Recurso não encontrado');
    }
}
