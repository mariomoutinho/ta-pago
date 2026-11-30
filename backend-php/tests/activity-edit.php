<?php
declare(strict_types=1);
namespace TaPago;
require_once __DIR__.'/../src/Core.php';
require_once __DIR__.'/../src/TrainingSessions.php';
// Compatibilidade do ensaio isolado com PHP 8.0 local; produção exige PHP 8.3.
function array_is_list(array $value): bool { return \function_exists('array_is_list') ? \array_is_list($value) : ($value===[] || array_keys($value)===range(0,count($value)-1)); }
final class ActivityTestResult {
    public function __construct(private array $rows=[]) {}
    public function fetchAll(int $mode=0): array { return $this->rows; }
    public function fetch(int $mode=0): mixed { return $this->rows[0]??false; }
}
final class ActivityTestDb {
    public array $tables=[];
    public function required(string $table,string $where,array $params,bool $lock=false): array {
        $row=$this->tables[$table][$params[0]]??null;
        ensure($row!==null&&(!isset($params[1])||($row['accountId']??null)===$params[1]),'Registro não encontrado',404);return $row;
    }
    public function query(string $sql,array $params=[]): ActivityTestResult {
        if(str_contains($sql,'SELECT c.*')){$c=$this->tables['WorkoutCompletion'][$params[0]]??null;return new ActivityTestResult($c&&$params[1]==='pupil'?[$c]:[]);}
        return new ActivityTestResult();
    }
    public function create(string $table,array $data): array { $id='converted';return $this->tables[$table][$id]=array_merge(['id'=>$id,'comment'=>'','activeKey'=>null,'progress'=>[]],$data); }
    public function update(string $table,string $id,array $data): array { return $this->tables[$table][$id]=array_merge($this->tables[$table][$id],$data); }
    public function decode(string $table,array $row): array { return $row; }
}
final class ActivityTestHost {
    use TrainingSessions;
    public bool $writing=true;
    public array $user=['id'=>'pupil','role'=>'student'];
    public Validation $validation;
    public function __construct(public ActivityTestDb $db) { $this->validation=new Validation(); }
    private function pupil(): void { ensure($this->user['role']==='student','Acesso do aluno',403); }
    public function edit(string $id,array $data): array { return $this->trainingRoute('PUT','/me/training-sessions/'.$id,$data)[1]; }
    public function convert(string $id): array { return $this->trainingRoute('POST','/me/training-sessions/from-completion/'.$id,[])[1]; }
}
function check(bool $value,string $message): void { if(!$value)throw new \RuntimeException($message); }
function rejects(callable $action,int $status): void { try{$action();}catch(HttpError $e){check($e->status===$status,'Status inesperado');return;}throw new \RuntimeException('Operação indevida aceita'); }
$db=new ActivityTestDb();$host=new ActivityTestHost($db);
$base=['id'=>'run','accountId'=>'pupil','activeKey'=>null,'status'=>'COMPLETED','workoutId'=>null,'startedAt'=>'2020-10-31T11:00:00.000Z','durationSeconds'=>1800,'localDate'=>'2020-10-31','progress'=>[],'prescription'=>['exercises'=>[]],'name'=>'Corrida','comment'=>''];
$db->tables['TrainingSession']['run']=$base;
$changed=$host->edit('run',['name'=>'Caminhada','modality'=>'Caminhada','startedAt'=>'2020-11-01T22:30:00-03:00','durationSeconds'=>2400,'comment'=>'Corrigido']);
check($changed['localDate']==='2020-11-01'&&$changed['endedAt']==='2020-11-02T02:10:00.000Z'&&$changed['name']==='Caminhada','Data/duração incorreta');
check(count($db->tables['TrainingSession'])===1,'Edição duplicou registro');
foreach([[],['name'=>''],['durationSeconds'=>-1],['status'=>'ABANDONED'],['accountId'=>'other'],['startedAt'=>'2099-01-01T08:00:00Z']] as $bad)rejects(fn()=>$host->edit('run',$bad),400);
$host->user['id']='other';rejects(fn()=>$host->edit('run',['name'=>'Invasão']),404);rejects(fn()=>$host->convert('old'),404);$host->user=['id'=>'pupil','role'=>'personal'];rejects(fn()=>$host->edit('run',['name'=>'Professor']),403);$host->user=['id'=>'pupil','role'=>'student'];
$db->tables['TrainingSession']['active']=array_merge($base,['id'=>'active','status'=>'IN_PROGRESS']);rejects(fn()=>$host->edit('active',['name'=>'Ativo']),409);
$db->tables['Workout']['workout']=['id'=>'workout','planId'=>'plan','name'=>'Treino antigo'];
$original=['id'=>'old','sessionId'=>null,'workoutId'=>'workout','completedOn'=>'2020-11-02','createdAt'=>'2020-11-02T12:00:00.000Z','loads'=>[['load'=>8]],'sessionSnapshot'=>['exercises'=>[]]];
$db->tables['WorkoutCompletion']['old']=$original;
$converted=$host->convert('old');check($converted['startedAt']===null&&$converted['durationSeconds']===null,'Inventou horário');
check($host->convert('old')['id']===$converted['id'],'Conversão repetida duplicou');
rejects(fn()=>$host->edit($converted['id'],['durationSeconds'=>1200]),400);
$host->edit($converted['id'],['name'=>'Treino corrigido','comment'=>'Nota']);
check(array_merge($db->tables['WorkoutCompletion']['old'],['sessionId'=>null])===$original,'Conclusão antiga alterada');
check($db->tables['TrainingSession'][$converted['id']]['name']==='Treino corrigido','Nome não persistido');
echo "Edição PHP: datas, validação, propriedade, legado e idempotência aprovados.\n";
