<?php
declare(strict_types=1);
namespace TaPago;

trait Workouts {
    private function organizeCatalog(array $body): array {
        $data=$this->validation->parse('catalogOrganizeSchema',$body);
        $ids=array_column($data['items'],'id');
        ensure(count(array_unique($ids))===count($ids),'Itens duplicados');
        if($data['folderId'])$this->own('WorkoutFolder',$data['folderId']);
        $all=$this->db->rows('WorkoutTemplate','ownerId=?',[$this->user['id']],'id ASC',true);
        $byId=array_column($all,null,'id');$selected=[];
        foreach($data['items'] as $item){
            $row=$byId[$item['id']]??null;ensure($row!==null,'Treino não encontrado',404);
            ensure($row['revision']===$item['revision'],'Catálogo atualizado em outra sessão. Atualize antes de tentar novamente.',409);
            $selected[]=$row;
        }
        $scope=array_values(array_filter($all,fn($row)=>$row['folderId']===$data['folderId']));
        if($data['action']==='reorder')ensure(count($scope)===count($selected)&&count(array_filter($selected,fn($row)=>$row['folderId']!==$data['folderId']))===0,'A ordem deve incluir todos os modelos desta pasta. Atualize o catálogo.',409);
        $position=max([-1,...array_column($scope,'position')])+1;
        foreach($selected as $index=>$row){
            if($data['action']==='delete')$this->db->delete('WorkoutTemplate',$row['id']);
            elseif($data['action']==='reorder'||$row['folderId']!==$data['folderId'])$this->db->update('WorkoutTemplate',$row['id'],['folderId'=>$data['folderId'],'position'=>$data['action']==='reorder'?$index:$position++,'revision'=>$row['revision']+1]);
        }
        return ['ok'=>true,'count'=>count($selected)];
    }
    private function normalizeExerciseSearch(string $value): string {
        $value=strtr(mb_strtolower($value,'UTF-8'),['á'=>'a','à'=>'a','â'=>'a','ã'=>'a','ä'=>'a','é'=>'e','è'=>'e','ê'=>'e','ë'=>'e','í'=>'i','ì'=>'i','î'=>'i','ï'=>'i','ó'=>'o','ò'=>'o','ô'=>'o','õ'=>'o','ö'=>'o','ú'=>'u','ù'=>'u','û'=>'u','ü'=>'u','ç'=>'c','ñ'=>'n','ý'=>'y','ÿ'=>'y']);
        return trim(preg_replace('/\p{M}/u','',$value)??$value);
    }
    private function matchesExerciseSearch(string $name,string $query): bool {
        $name=$this->normalizeExerciseSearch($name);
        foreach(preg_split('/\s+/u',$query,-1,PREG_SPLIT_NO_EMPTY) as $term)if(!str_contains($name,$term))return false;
        return true;
    }
    private function studentCalendar(): array {
        ensure(($this->user['role']??'')==='student','Acesso do aluno',403);
        $month=$_GET['month']??null;
        ensure(is_string($month)&&preg_match('/^[1-9]\d{3}-(0[1-9]|1[0-2])$/D',$month)===1,'Mês inválido');
        $start=$month.'-01';$end=(new \DateTimeImmutable($start,new \DateTimeZone('UTC')))->format('Y-m-t');
        $rows=$this->db->query('SELECT c.completedOn,COUNT(*) AS total FROM WorkoutCompletion c JOIN Workout w ON w.id=c.workoutId JOIN WorkoutPlan p ON p.id=w.planId JOIN Student s ON s.id=p.studentId WHERE s.accountId=? AND c.completedOn>=? AND c.completedOn<=? GROUP BY c.completedOn ORDER BY c.completedOn',[$this->user['id'],$start,$end])->fetchAll(\PDO::FETCH_ASSOC);
        $days=array_map(fn($row)=>['date'=>$row['completedOn'],'count'=>(int)$row['total']],$rows);
        return ['month'=>$month,'days'=>$days,'total'=>array_sum(array_column($days,'count'))];
    }
    private function workoutFolders(string $method,?string $id,array $body): mixed {
        $existing=$id?$this->own('WorkoutFolder',$id):null;
        if($method==='GET'&&!$id)return $this->db->rows('WorkoutFolder','ownerId=?',[$this->user['id']],'name ASC');
        if(($method==='POST'&&!$id)||($method==='PUT'&&$id)){
            $data=$this->validation->parse('workoutFolderSchema',$body);
            if(!$existing)$this->status=201;
            return $existing?$this->db->update('WorkoutFolder',$id,$data):$this->db->create('WorkoutFolder',[...$data,'ownerId'=>$this->user['id']]);
        }
        if($method==='DELETE'&&$id){$this->db->delete('WorkoutFolder',$id);return ['ok'=>true];}
        throw new HttpError(404,'Recurso não encontrado');
    }
    private function catalogAction(string $method,string $id,string $action,array $body): mixed {
        $template=$this->own('WorkoutTemplate',$id);
        if($method==='PUT'&&$action==='folder'){
            $data=$this->validation->parse('workoutFolderMoveSchema',$body);
            if($data['folderId'])$this->own('WorkoutFolder',$data['folderId']);
            ensure($data['revision']===$template['revision'],'Treino atualizado em outra sessão',409);
            return $this->db->update('WorkoutTemplate',$id,['folderId'=>$data['folderId'],'revision'=>$template['revision']+1]);
        }
        if($method==='POST'&&$action==='duplicate'){
            unset($template['id'],$template['revision']);
            $template['name']=mb_substr($template['name'],0,152).' (cópia)';
            foreach($template['exercises'] as &$entry)unset($entry['id'],$entry['clientId']);unset($entry);
            return $this->libraryRoute('POST','workout-templates',null,false,$template);
        }
        throw new HttpError(404,'Recurso não encontrado');
    }
    private function importExerciseCatalog(): array {
        $this->db->query('SELECT id FROM User WHERE id=? FOR UPDATE',[$this->user['id']]);
        $catalog=json_decode(file_get_contents(__DIR__.'/../generated/exercise-catalog.json'),true,512,JSON_THROW_ON_ERROR);
        $names=[];
        foreach($this->db->rows('Exercise','ownerId=?',[$this->user['id']]) as $entry) $names[mb_strtolower(trim($entry['name']))]=true;
        $added=0;
        foreach($catalog as $entry) {
            if(isset($names[mb_strtolower($entry['name'])])) continue;
            $id=hash('sha256',$this->user['id'].':exercise-catalog-v1:'.$entry['name']);
            if($this->db->one('Exercise','id=?',[$id])) continue;
            $this->db->create('Exercise',[...$this->validation->parse('exerciseSchema',$entry),'id'=>$id,'ownerId'=>$this->user['id']]);
            $added++;
        }
        return ['added'=>$added];
    }
    private function favoriteExercise(string $id,array $body): array {
        $exercise=$this->own('Exercise',$id);
        return $this->db->update('Exercise',$exercise['id'],$this->validation->parse('exerciseFavoriteSchema',$body));
    }
    private function groups(array $items): void {
        $seen=[]; $last=null; $count=0;
        foreach ([...$items,['groupId'=>null]] as $item) {
            $group=$item['groupId']??null;
            if ($group!==$last) {
                if ($last) ensure($count>=2,'Grupos precisam de dois exercícios contíguos');
                if ($group) { ensure(!isset($seen[$group]),'Grupo não contíguo'); $seen[$group]=true; }
                $last=$group; $count=0;
            }
            $count++;
        }
    }
    private function series(array $rows): void {
        foreach ($rows as $row) {
            if (isset($row['durationSecondsMax'])) ensure(isset($row['durationSeconds']) && $row['durationSecondsMax'] >= $row['durationSeconds'], 'Informe uma faixa de tempo crescente, como 30-45');
            if (isset($row['restSeconds'])) ensure(floor($row['restSeconds']) == $row['restSeconds'],'Intervalo deve ser inteiro');
            if (!isset($row['type']) || in_array($row['type'],['repetitions-load','repetitions-load-time','repetitions-time'],true)) ensure(trim($row['repetitions']??'')!=='' || (($row['type']??null)==='repetitions-time'&&($row['durationSeconds']??0)>0),'Informe repetições ou tempo');
        }
    }
    private function prescriptions(array $items,?array $previous=null): void {
        $this->groups($items);
        TrainingMethods::validate($items);
        $ids=[];
        foreach ($items as $item) {
            $key=$item['id']??$item['clientId']??null;
            if ($key) { ensure(!isset($ids[$key]),'Itens duplicados'); $ids[$key]=true; }
            $this->series($item['series']??[]);
            foreach (['sets','durationSeconds','restSeconds'] as $field) if (isset($item[$field])) ensure(floor($item[$field]) == $item[$field], 'Informe um inteiro');
            foreach (['rir','rpe'] as $field) if (isset($item[$field])) ensure($item[$field]<=10, 'Esforço deve ser no máximo 10');
            $exercise=$this->db->one('Exercise','id=? AND ownerId=?',[$item['exerciseId'],$this->user['id']]);
            $existing=$previous?array_values(array_filter($previous,fn($p)=>isset($item['id']) && $p['id']===$item['id'] && $p['exerciseId']===$item['exerciseId'])):[];
            ensure($exercise!==null && ($exercise['status']==='ativo' || (bool)$existing),'Exercício indisponível');
            if ($item['alternativeExerciseId']??null) ensure($item['alternativeExerciseId']!==$item['exerciseId'] && $this->db->one('Exercise',"id=? AND ownerId=? AND status='ativo'",[$item['alternativeExerciseId'],$this->user['id']])!==null,'Alternativa indisponível');
        }
    }
    private function hydrateItems(array $items,?string $owner=null): array {
        return array_map(function($item) use($owner) {
            $where='id=?'.($owner?' AND ownerId=?':'');
            $params=fn($id)=>$owner?[$id,$owner]:[$id];
            $item['exercise']=$this->db->one('Exercise',$where,$params($item['exerciseId']));
            $item['alternativeExercise']=($item['alternativeExerciseId']??null)?$this->db->one('Exercise',$where,$params($item['alternativeExerciseId'])):null;
            return $item;
        },$items);
    }
    private function plan(array $p): array {
        $p['workouts']=array_map(function($w) {
            $w['exercises']=$this->hydrateItems($this->db->rows('WorkoutExercise','workoutId=? AND deletedAt IS NULL',[$w['id']],'orderIndex ASC'));
            foreach ($w['exercises'] as &$item) {
                if (($item['studentLoads']['prescription']??null)!==$this->loadPrescription($item)) $item['studentLoads']=null;
                if (!$this->validProgress($item)) $item['studentProgress']=null;
            } unset($item);
            $w['feedbacks']=array_map(fn($f)=>array_intersect_key($f,array_flip(['id','comment','photo','groupId','completionId','createdAt'])),$this->db->rows('WorkoutFeedback','workoutId=?',[$w['id']],'createdAt DESC'));
            $w['completions']=array_map(fn($c)=>array_intersect_key($c,array_flip(['id','completedOn','createdAt'])),$this->db->rows('WorkoutCompletion','workoutId=?',[$w['id']],'completedOn DESC LIMIT 30'));
            $w['executionSummary']=['count'=>(int)$this->db->query('SELECT COUNT(*) FROM WorkoutCompletion WHERE workoutId=?',[$w['id']])->fetchColumn(),'lastDate'=>$w['completions'][0]['completedOn']??null];
            return $w;
        },$this->db->rows('Workout','planId=? AND deletedAt IS NULL',[$p['id']],'orderIndex ASC')); return $p;
    }
    private function myPlans(): array {
        $this->pupil(); $out=[];
        foreach ($this->db->rows('Student','accountId=?',[$this->user['id']]) as $s) {
            foreach ($this->db->rows('WorkoutPlan',"studentId=? AND publishedAt IS NOT NULL AND status='ativo'",[$s['id']]) as $p) {
                $p=$this->plan($p); $p['student']=['name'=>$s['name'],'linkStatus'=>$s['linkStatus'],'personal'=>$this->teacher($s['personalId'])]; $out[]=$p;
            }
        }
        usort($out,fn($a,$b)=>strcmp($b['startsAt'],$a['startsAt'])); return $out;
    }
    private function loadPrescription(array $item): string {
        return hash('sha256',json_encode([$item['series'],$item['load']],JSON_THROW_ON_ERROR));
    }
    private function studentLoads(string $id,array $body): array {
        $this->pupil(); ensure(!array_diff(array_keys($body),['revision','loads','performedExerciseId']),'Informe somente as cargas');
        $d=$this->validation->parse('studentLoadsSchema',$body);
        $item=$this->db->required('WorkoutExercise','id=? AND deletedAt IS NULL',[$id],true);
        $w=$this->db->required('Workout','id=? AND deletedAt IS NULL',[$item['workoutId']],true);
        $p=$this->db->required('WorkoutPlan',"id=? AND publishedAt IS NOT NULL AND status='ativo'",[$w['planId']],true);
        $s=$this->student($p['studentId'],true); ensure($s['linkStatus']==='active','Vínculo encerrado',403);
        ensure($p['revision']===$d['revision'],'O professor atualizou o treino. Abra novamente antes de salvar.',409);
        ensure(count($d['loads'])===max(1,count($item['series'])),'Quantidade de cargas inválida');
        $value=['prescription'=>$this->loadPrescription($item),'date'=>(new \DateTimeImmutable('now',new \DateTimeZone('America/Sao_Paulo')))->format('Y-m-d'),'loads'=>$d['loads']];
        $old=$item['studentLoads']??[];$performed=$d['performedExerciseId']??$item['exerciseId'];
        if($performed!==$item['exerciseId']){ensure($performed===($item['alternativeExerciseId']??null),'Alternativa não autorizada');$value['loads']=($old['prescription']??null)===$this->loadPrescription($item)?($old['loads']??[]):[];$value['alternative']=['exerciseId'=>$performed,'prescription'=>encode($item['alternativeConfiguration']??null),'loads'=>$d['loads']];}elseif(isset($old['alternative']))$value['alternative']=$old['alternative'];
        $this->db->update('WorkoutExercise',$id,['studentLoads'=>$value]);return $value;
    }
    private function feedback(string $id,array $body): array {
        $this->pupil(); $data=$this->validation->parse('workoutFeedbackSchema',$body);
        ensure($data['comment']!==''||$data['photo']!=='','Escreva um comentário ou selecione uma foto');
        if ($data['photo']!=='') {
            $bytes=base64_decode(substr($data['photo'],23),true);$image=$bytes===false?false:@getimagesizefromstring($bytes);
            ensure($image && $image[2]===IMAGETYPE_JPEG && $image[0]*$image[1]<=4000000,'Foto inválida');
        }
        $w=$this->db->required('Workout','id=? AND deletedAt IS NULL',[$id],true);
        $p=$this->db->required('WorkoutPlan',"id=? AND publishedAt IS NOT NULL AND status='ativo'",[$w['planId']],true);
        $s=$this->student($p['studentId'],true); ensure($s['linkStatus']==='active','Vínculo encerrado',403);
        if ($data['groupId']) $this->postingGroup($data['groupId'],$s['personalId']);
        if ($data['completionId']??null) ensure((bool)$this->db->one('WorkoutCompletion','id=? AND workoutId=?',[$data['completionId'],$id]),'Sessão de treino inválida');
        $f=$this->db->one('WorkoutFeedback','workoutId=? AND requestId=?',[$id,$data['requestId']]);
        if(!$f){$f=$this->db->create('WorkoutFeedback',[...$data,'workoutId'=>$id]);$this->deferredNotifications[]=$s['personalId'];}
        $this->status=201; return array_intersect_key($f,array_flip(['id','comment','photo','groupId','completionId','createdAt']));
    }
    private function progressPrescription(array $item): string {
        $source=[$item['series'],$item['sets'],$item['exerciseId']];
        if(!empty($item['combination'])||!empty($item['dropSet']))$source=[...$source,$item['combination']??null,$item['dropSet']??null];
        if(!empty($item['groupCompletionMode']))$source[]=$item['groupCompletionMode'];
        return hash('sha256',json_encode($source,JSON_THROW_ON_ERROR));
    }
    private function validProgress(array $item): bool {
        return ($item['studentProgress']['date']??null)===(new \DateTimeImmutable('now',new \DateTimeZone('America/Sao_Paulo')))->format('Y-m-d') && ($item['studentProgress']['prescription']??null)===$this->progressPrescription($item);
    }
    private function studentProgress(string $id,array $body): array {
        $this->pupil();ensure(!array_diff(array_keys($body),['revision','version','completedSets']),'Campos inválidos');$d=$this->validation->parse('studentProgressSchema',$body);
        $item=$this->db->required('WorkoutExercise','id=? AND deletedAt IS NULL',[$id],true);
        $w=$this->db->required('Workout','id=? AND deletedAt IS NULL',[$item['workoutId']],true);
        $p=$this->db->required('WorkoutPlan',"id=? AND publishedAt IS NOT NULL AND status='ativo'",[$w['planId']],true);
        $s=$this->student($p['studentId'],true);ensure($s['linkStatus']==='active','Vínculo encerrado',403);
        ensure($p['revision']===$d['revision'],'Treino atualizado. Abra novamente.',409);
        $old=$this->validProgress($item)?$item['studentProgress']:null;ensure(($old['version']??0)===$d['version'],'Progresso atualizado em outra sessão. Reabra o treino.',409);
        ensure(empty($old['pending']),'Encerre ou cancele o descanso pendente primeiro.',409);
        ensure(!$this->db->one('WorkoutCompletion','workoutId=? AND completedOn=?',[$w['id'],(new \DateTimeImmutable('now',new \DateTimeZone('America/Sao_Paulo')))->format('Y-m-d')]),'Sessão já finalizada. O histórico foi preservado.',409);
        $sets=$item['series']?array_column($item['series'],'sets'):[$item['sets']??1];ensure(count($sets)===count($d['completedSets']),'Quantidade de séries inválida');
        foreach($sets as $i=>$total)ensure($d['completedSets'][$i]<=$total,'Séries acima da prescrição');
        $date=(new \DateTimeImmutable('now',new \DateTimeZone('America/Sao_Paulo')))->format('Y-m-d');
        $loads=(($item['studentLoads']['date']??null)===$date&&($item['studentLoads']['prescription']??null)===$this->loadPrescription($item))?$item['studentLoads']['loads']:[];
        $samples=[];
        foreach($d['completedSets'] as $row=>$count){$samples[$row]=[];for($i=0;$i<$count;$i++)$samples[$row][]= $i<($old['completedSets'][$row]??0)?($old['loadSamples'][$row][$i]??null):($loads[$row]??null);}
        $value=['prescription'=>$this->progressPrescription($item),'date'=>$date,'completedSets'=>$d['completedSets'],'version'=>$d['version']+1,'loadSamples'=>$samples];
        $this->db->update('WorkoutExercise',$id,['studentProgress'=>$value]);return $value;
    }
    private function completeWorkout(string $id): array {
        $this->pupil();$w=$this->db->required('Workout','id=? AND deletedAt IS NULL',[$id],true);
        $p=$this->db->required('WorkoutPlan',"id=? AND publishedAt IS NOT NULL AND status='ativo'",[$w['planId']],true);
        $s=$this->student($p['studentId'],true);ensure($s['linkStatus']==='active','Vínculo encerrado',403);
        $date=(new \DateTimeImmutable('now',new \DateTimeZone('America/Sao_Paulo')))->format('Y-m-d');
        $completion=$this->db->one('WorkoutCompletion','workoutId=? AND completedOn=?',[$id,$date]);
        foreach($this->db->rows('WorkoutExercise','workoutId=? AND deletedAt IS NULL',[$id]) as $item)ensure(!$this->validProgress($item)||empty($item['studentProgress']['pending']),'Há uma série pendente de confirmação.',409);
        if(!$completion){$completion=$this->db->create('WorkoutCompletion',['workoutId'=>$id,'completedOn'=>$date,'loads'=>$this->completionLoads($id),'sessionSnapshot'=>$this->completionSnapshot($id)]);$this->deferredNotifications[]=$s['personalId'];}
        $this->status=201;return $completion;
    }
    private function loadMode(?string $type): ?string {
        return $type===null||$type==='repetitions-load'?'repetitions-load':($type==='repetitions-load-time'?$type:null);
    }
    private function executionItems(): array {
        $ids=$this->db->query("SELECT e.id FROM WorkoutExercise e JOIN Workout w ON w.id=e.workoutId JOIN WorkoutPlan p ON p.id=w.planId JOIN Student s ON s.id=p.studentId WHERE s.accountId=? AND s.linkStatus='active' AND p.status='ativo' AND p.publishedAt IS NOT NULL AND e.deletedAt IS NULL AND w.deletedAt IS NULL",[$this->user['id']])->fetchAll(\PDO::FETCH_COLUMN);
        return array_map(fn($id)=>$this->db->required('WorkoutExercise','id=?',[$id]),$ids);
    }
    private function executionState(string $id): array {
        $this->pupil();$w=$this->db->required('Workout','id=? AND deletedAt IS NULL',[$id]);
        $p=$this->db->required('WorkoutPlan',"id=? AND publishedAt IS NOT NULL AND status IN ('ativo','arquivado')",[$w['planId']]);$this->student($p['studentId'],true);
        $progress=[];$active=null;
        foreach($this->executionItems() as $item){
            $value=$this->validProgress($item)?$item['studentProgress']:null;
            if($item['workoutId']===$id)$progress[$item['id']]=$value;
            if(!$active&&!empty($value['pending'])){$other=$this->db->required('Workout','id=?',[$item['workoutId']]);$active=['workoutId'=>$item['workoutId'],'planId'=>$other['planId'],'itemId'=>$item['id'],'pending'=>$value['pending']];}
        }
        $date=(new \DateTimeImmutable('now',new \DateTimeZone('America/Sao_Paulo')))->format('Y-m-d');
        return ['progress'=>(object)$progress,'active'=>$active,'serverNow'=>floor(microtime(true)*1000),'completed'=>(bool)$this->db->one('WorkoutCompletion','workoutId=? AND completedOn=?',[$id,$date])];
    }
    private function executionCommand(string $id,array $body): array {
        $this->pupil();$d=$this->validation->parse('executionCommandSchema',$body);
        $this->db->query('SELECT id FROM User WHERE id=? FOR UPDATE',[$this->user['id']]);
        $item=$this->db->required('WorkoutExercise','id=? AND deletedAt IS NULL',[$id],true);
        $w=$this->db->required('Workout','id=? AND deletedAt IS NULL',[$item['workoutId']],true);
        $p=$this->db->required('WorkoutPlan',"id=? AND publishedAt IS NOT NULL AND status='ativo'",[$w['planId']],true);
        $s=$this->student($p['studentId'],true);ensure($s['linkStatus']==='active','Vínculo encerrado',403);ensure($p['revision']===$d['revision'],'Treino atualizado. Abra novamente.',409);
        $date=(new \DateTimeImmutable('now',new \DateTimeZone('America/Sao_Paulo')))->format('Y-m-d');$now=floor(microtime(true)*1000);
        ensure(!$this->db->one('WorkoutCompletion','workoutId=? AND completedOn=?',[$w['id'],$date]),'Sessão já finalizada. O histórico foi preservado.',409);
        $rows=$item['series']?:[['sets'=>$item['sets']??1,'restSeconds'=>$item['restSeconds']]];
        $old=$this->validProgress($item)?$item['studentProgress']:['prescription'=>$this->progressPrescription($item),'date'=>$date,'completedSets'=>array_fill(0,count($rows),0),'version'=>0,'loadSamples'=>[]];
        if(($old['lastOperation']??null)===$d['operationId'])return ['progress'=>$old,'serverNow'=>$now];
        ensure($old['version']===$d['version'],'Progresso atualizado em outra sessão. Atualize o treino.',409);
        $next=$old;$next['version']++;$next['lastOperation']=$d['operationId'];$next['pending']=$next['pending']??null;
        $confirm=function(array $pending)use(&$next){$row=$pending['row'];$next['loadSamples'][$row][]=$pending['load'];$next['completedSets']=$pending['next'];$next['pending']=null;};
        $action=$d['action'];
        if($action==='start'){
            ensure(!$next['pending'],'Há uma série pendente. Encerre o descanso atual.',409);$hasOther=false;
            foreach($this->executionItems() as $other){if($other['id']===$id)continue;$valid=$this->validProgress($other);ensure(!$valid||empty($other['studentProgress']['pending']),'Há um descanso em outro exercício. Encerre ou cancele essa marcação primeiro.',409);
                if($other['workoutId']===$w['id']){$totals=$other['series']?array_column($other['series'],'sets'):[$other['sets']??1];foreach($totals as $i=>$total)if(($valid?($other['studentProgress']['completedSets'][$i]??0):0)<$total)$hasOther=true;}}
            $row=null;foreach($rows as $i=>$r)if(($next['completedSets'][$i]??0)<$r['sets']){$row=$i;break;}ensure($row!==null,'Exercício já concluído.',409);
            $counts=$next['completedSets'];$counts[$row]++;$remaining=array_sum(array_column($rows,'sets'))-array_sum($counts);
            $seconds=$remaining?($rows[$row]['restSeconds']??0):($hasOther?($item['series']?($item['restSeconds']??$rows[$row]['restSeconds']??0):($rows[$row]['restSeconds']??0)):0);
            $saved=$item['studentLoads']??null;$load=($saved['date']??null)===$date&&($saved['prescription']??null)===$this->loadPrescription($item)?($saved['loads'][$row]??null):null;
            if($d['skipRest']??false)$seconds=0;
            $pending=['id'=>$d['operationId'],'row'=>$row,'next'=>$counts,'load'=>$load,'durationMs'=>$seconds*1000,'deadline'=>$now+$seconds*1000,'pausedMs'=>null,'kind'=>$remaining?'series':'exercise'];
            if(!$seconds)$confirm($pending);else $next['pending']=$pending;
        }elseif($action==='undo'){
            ensure(!$next['pending'],'Cancele primeiro a marcação pendente.',409);$row=null;foreach($next['completedSets'] as $i=>$count)if($count>0)$row=$i;ensure($row!==null,'Nenhuma série confirmada para desfazer.',409);
            $next['completedSets'][$row]--;if(isset($next['loadSamples'][$row]))array_pop($next['loadSamples'][$row]);
        }else{
            $pending=$next['pending'];ensure($pending&&$pending['id']===($d['pendingId']??null),'Descanso atualizado ou encerrado. Atualize o treino.',409);
            if($action==='cancel')$next['pending']=null;
            if($action==='finish')$confirm($pending);
            if($action==='pause'){ensure($pending['pausedMs']===null,'Descanso já pausado.',409);$left=max(0,$pending['deadline']-$now);if(!$left)$confirm($pending);else $next['pending']['pausedMs']=$left;}
            if($action==='resume'){ensure($pending['pausedMs']!==null,'Descanso já está em andamento.',409);$next['pending']['deadline']=$now+$pending['pausedMs'];$next['pending']['pausedMs']=null;}
        }
        $this->db->update('WorkoutExercise',$id,['studentProgress'=>$next]);return ['progress'=>$next,'serverNow'=>$now];
    }
    private function completionSnapshot(string $workoutId): array {
        $exercises=[];
        foreach($this->hydrateItems($this->db->rows('WorkoutExercise','workoutId=? AND deletedAt IS NULL',[$workoutId],'orderIndex ASC')) as $item){
            if(!$this->validProgress($item))continue;
            $rows=$item['series']?:[['sets'=>$item['sets']??1,'repetitions'=>$item['repetitions'],'type'=>$this->loadRows($item)[0]['type']]];$sets=[];
            foreach($rows as $i=>$row)for($j=0;$j<min($row['sets'],$item['studentProgress']['completedSets'][$i]??0);$j++){
                $load=$item['studentProgress']['loadSamples'][$i][$j]??null;
                $sets[]=['repetitions'=>null,'prescribedRepetitions'=>$row['repetitions']??'','load'=>$this->loadMode($row['type']??null)&&is_numeric($load)?$load:null];
            }
            if($sets)$exercises[]=['prescriptionId'=>$item['id'],'exerciseId'=>$item['exerciseId'],'name'=>$item['exercise']['name'],'sets'=>$sets];
        }
        return ['version'=>1,'exercises'=>$exercises];
    }
    private function workoutSessions(string $id): array {
        $this->pupil();$workout=$this->db->required('Workout','id=? AND deletedAt IS NULL',[$id]);
        $plan=$this->db->required('WorkoutPlan',"id=? AND publishedAt IS NOT NULL AND status IN ('ativo','arquivado')",[$workout['planId']]);
        $this->student($plan['studentId'],true);
        return array_map(function($session){
            $training=!empty($session['sessionId'])?$this->db->one('TrainingSession','id=?',[$session['sessionId']]):null;
            $session['trainingSession']=$training?array_intersect_key($this->sessionView($training),array_flip(['id','name','modality','startedAt','endedAt','durationSeconds','photos'])):null;
            $session['feedbacks']=array_map(fn($f)=>array_intersect_key($f,array_flip(['id','comment','createdAt'])),$this->db->rows('WorkoutFeedback','completionId=?',[$session['id']],'createdAt ASC'));
            return array_intersect_key($session,array_flip(['id','completedOn','createdAt','loads','sessionSnapshot','feedbacks','trainingSession']));
        },$this->db->rows('WorkoutCompletion','workoutId=?',[$id],'completedOn DESC'));
    }
    private function loadRows(array $item): array {
        if($item['series'])return $item['series'];
        $withoutLoad=preg_match('/alongamento|mobilidade/i',$item['exercise']['category']??'')||($item['durationSeconds']!==null&&$item['load']===null);
        return [['type'=>$withoutLoad?'repetitions-time':'repetitions-load']];
    }
    private function completionLoads(string $workoutId): array {
        $out=[];
        foreach($this->hydrateItems($this->db->rows('WorkoutExercise','workoutId=? AND deletedAt IS NULL',[$workoutId])) as $item){
            if(!$this->validProgress($item))continue;
            $modes=[];foreach($this->loadRows($item) as $row=>$series){
                $mode=$this->loadMode($series['type']??null);if(!$mode)continue;
                foreach($item['studentProgress']['loadSamples'][$row]??[] as $load)if((is_int($load)||is_float($load))&&is_finite((float)$load)&&$load>=0&&$load<=1000000)$modes[$mode]=isset($modes[$mode])?max($modes[$mode],$load):$load;
            }
            foreach($modes as $mode=>$load)$out[]=['prescriptionId'=>$item['id'],'exerciseId'=>$item['exerciseId'],'name'=>$item['exercise']['name'],'mode'=>$mode,'load'=>$load];
        }
        return $out;
    }
    private function loadHistory(string $id): array {
        $this->pupil();$workout=$this->db->required('Workout','id=? AND deletedAt IS NULL',[$id]);
        $plan=$this->db->required('WorkoutPlan',"id=? AND publishedAt IS NOT NULL AND status IN ('ativo','arquivado')",[$workout['planId']]);
        $this->student($plan['studentId'],true);
        $sessions=$this->db->rows('WorkoutCompletion','workoutId=?',[$id],'completedOn ASC');$exercises=[];
        $positions=[];foreach($this->hydrateItems($this->db->rows('WorkoutExercise','workoutId=? AND deletedAt IS NULL',[$id],'orderIndex ASC')) as $base){$positions[]=$base;if(!empty($base['alternativeExercise'])&&empty($base['dropSet'])){$variant=TrainingMethods::performed($base,$base['alternativeExerciseId']);$variant['_alternative']=true;$positions[]=$variant;}}
        foreach($positions as $item){
            $modes=[];foreach($this->loadRows($item) as $row){$mode=$this->loadMode($row['type']??null);if($mode)$modes[$mode]=true;}
            if(!$modes)$modes=['none'=>true];
            foreach(array_keys($modes) as $mode){$points=[];foreach($sessions as $session)foreach($session['loads']??[] as $snapshot){
                if(($snapshot['prescriptionId']??null)===$item['id']&&($snapshot['exerciseId']??null)===$item['exerciseId']&&($snapshot['mode']??null)===$mode&&isset($snapshot['load'])&&is_numeric($snapshot['load'])&&$snapshot['load']>=0&&$snapshot['load']<=1000000){$points[]=['completionId'=>$session['id'],'date'=>$session['completedOn'],'load'=>$snapshot['load']];break;}
            }
            $exercises[]=['id'=>$item['id'].':'.(!empty($item['_alternative'])?$item['exerciseId'].':':'').$mode,'prescriptionId'=>$item['id'],'exerciseId'=>$item['exerciseId'],'name'=>$item['exercise']['name'].(count($modes)>1?($mode==='repetitions-load-time'?' · Com tempo':' · Sem tempo'):''),'mode'=>$mode,'points'=>$points];}
        }
        foreach($sessions as $session)foreach($session['loads']??[] as $snapshot){if(!isset($snapshot['exerciseId'],$snapshot['prescriptionId'],$snapshot['mode'],$snapshot['load']))continue;$found=false;foreach($exercises as $e)if($e['prescriptionId']===$snapshot['prescriptionId']&&$e['exerciseId']===$snapshot['exerciseId']&&$e['mode']===$snapshot['mode'])$found=true;if($found)continue;$points=[];foreach($sessions as $history)foreach($history['loads']??[] as $v)if(($v['prescriptionId']??null)===$snapshot['prescriptionId']&&($v['exerciseId']??null)===$snapshot['exerciseId']&&($v['mode']??null)===$snapshot['mode'])$points[]=['completionId'=>$history['id'],'date'=>$history['completedOn'],'load'=>$v['load']];$exercises[]=['id'=>$snapshot['prescriptionId'].':'.$snapshot['exerciseId'].':'.$snapshot['mode'],'prescriptionId'=>$snapshot['prescriptionId'],'exerciseId'=>$snapshot['exerciseId'],'name'=>$snapshot['name'],'mode'=>$snapshot['mode'],'points'=>$points];}
        return ['workoutId'=>$id,'exercises'=>$exercises];
    }
    private function closePlanSessions(string $planId): void {
        foreach($this->db->rows('TrainingSession','planId=? AND activeKey IS NOT NULL',[$planId]) as $session)
            $this->db->update('TrainingSession',$session['id'],['status'=>'ABANDONED','activeKey'=>null,'endedAt'=>now()]);
    }
    private function deletePlan(array $plan,array $body): array {
        ensure(!array_diff(array_keys($body),['revision']),'Informe somente a revisão da rotina');
        ensure(($body['revision']??null)===$plan['revision'],'Rotina atualizada em outra sessão. Abra novamente antes de excluir.',409);
        $this->db->update('WorkoutPlan',$plan['id'],['status'=>'excluido','revision'=>$plan['revision']+1]);
        $this->closePlanSessions($plan['id']);
        return ['ok'=>true];
    }
    private function importWorkouts(string $id,array $body):array {
        $data=$this->validation->parse('importWorkoutsSchema',$body);
        ensure(count(array_unique(array_column($data['items'],'id')))===count($data['items']),'Selecione cada modelo apenas uma vez.');
        $plan=$this->db->required('WorkoutPlan',"id=? AND status<>'excluido'",[$id],true);$this->student($plan['studentId'],false);
        ensure($plan['revision']===$data['revision'],'Rotina atualizada. Abra novamente antes de importar.',409);
        $full=$this->plan($plan);$copies=[];
        foreach($data['items'] as $item){
            $model=$this->own('WorkoutTemplate',$item['id']);ensure($model['revision']===$item['revision'],'Modelo atualizado. Abra novamente o catálogo.',409);
            $copy=$this->validation->parse('workoutSchema',$model);unset($copy['id']);$copy['name']=$item['name']??$copy['name'];ensure((bool)$copy['exercises'],'O modelo precisa ter exercícios.');
            foreach($copy['exercises']as &$entry){unset($entry['id'],$entry['clientId']);}unset($entry);
            $copies[]=$copy;
        }
        return $this->savePlan($plan['studentId'],[...$full,'workouts'=>[...$full['workouts'],...$copies]],$plan);
    }
    private function savePlan(string $studentId,array $body,?array $existing=null): array {
        $d=$this->validation->parse('planSchema',$body);
        ensure(!$existing || ($d['revision']??null)===$existing['revision'],'Plano atualizado em outra sessão. Abra novamente.',409);
        ensure(!($existing['publishedAt']??null) || $d['status']!=='rascunho','Arquive um plano publicado para preservar o histórico');
        $d['endsAt']=($d['endsAt']??'')?:null;
        ensure(!$d['endsAt'] || $d['endsAt']>=$d['startsAt'],'Término anterior ao início');
        $workouts=$d['workouts']; unset($d['workouts'],$d['revision']);
        if ($d['status']==='ativo') ensure((bool)$workouts && !array_filter($workouts,fn($w)=>!$w['exercises']),'Adicione treinos com exercícios antes de ativar');
        $old=$existing?$this->plan($existing):['workouts'=>[]];
        $oldWorkouts=array_column($old['workouts'],null,'id'); $seen=[];
        foreach ($workouts as $w) {
            if (isset($w['id'])) { ensure(isset($oldWorkouts[$w['id']]) && !isset($seen[$w['id']]),'Treino inválido'); $seen[$w['id']]=true; }
            $previous=$oldWorkouts[$w['id']??'']['exercises']??[];
            $oldItems=array_column($previous,null,'id');
            foreach ($w['exercises'] as $e) if (isset($e['id'])) { ensure(isset($oldItems[$e['id']]) && !isset($seen[$e['id']]),'Prescrição inválida'); $seen[$e['id']]=true; }
            $this->prescriptions($w['exercises'],$previous);
        }
        $d['publishedAt']=$existing['publishedAt']??($d['status']==='ativo'?now():null);
        $p=$existing?$this->db->update('WorkoutPlan',$existing['id'],[...$d,'revision'=>$existing['revision']+1]):$this->db->create('WorkoutPlan',[...$d,'studentId'=>$studentId]);
        if($d['status']==='arquivado')$this->closePlanSessions($p['id']);
        $keep=array_column($workouts,'id');
        foreach ($old['workouts'] as $w) if (!in_array($w['id'],$keep,true)) $this->db->update('Workout',$w['id'],['deletedAt'=>now()]);
        foreach ($workouts as $index=>$w) {
            $items=$w['exercises']; unset($w['exercises']); $w['orderIndex']=$index;
            $saved=isset($w['id'])?$this->db->update('Workout',$w['id'],$w):$this->db->create('Workout',[...$w,'planId'=>$p['id']]);
            $keep=array_column($items,'id');
            foreach ($oldWorkouts[$saved['id']]['exercises']??[] as $e) if (!in_array($e['id'],$keep,true)) $this->db->update('WorkoutExercise',$e['id'],['deletedAt'=>now()]);
            foreach ($items as $position=>$e) {
                unset($e['clientId']); $e['orderIndex']=$position; $e['groupId']=$e['groupId']??null; $e['groupCompletionMode']=$e['groupCompletionMode']??null;
                if (isset($e['id'])) $this->db->update('WorkoutExercise',$e['id'],$e);
                else $this->db->create('WorkoutExercise',[...$e,'workoutId'=>$saved['id']]);
            }
        }
        return $this->plan($p);
    }
    private function ordered(array $items,array $body,string $key,int $revision): array {
        ensure(($body['revision']??null)===$revision,'Conteúdo atualizado em outra sessão',409);
        $ids=$body['ids']??null; ensure(is_array($ids) && array_is_list($ids) && count($ids)<=100,'Ordem inválida');
        ensure(!array_filter($ids,fn($id)=>!is_string($id) || $id===''),'Identificador inválido');
        ensure(count($ids)===count($items) && count(array_unique($ids))===count($ids) && !array_diff(array_column($items,$key),$ids),'A lista mudou. Abra novamente.',409);
        $map=array_column($items,null,$key); $out=array_map(fn($id)=>$map[$id],$ids); $this->groups($out); return $out;
    }
    private function orderPlan(array $p,string $id,array $body): array {
        $w=$this->db->required('Workout','id=? AND planId=? AND deletedAt IS NULL',[$id,$p['id']]);
        $items=$this->ordered($this->db->rows('WorkoutExercise','workoutId=? AND deletedAt IS NULL',[$id],'orderIndex ASC'),$body,'id',$p['revision']);
        $this->db->update('WorkoutPlan',$p['id'],['revision'=>$p['revision']+1]);
        foreach ($items as $i=>$e) $this->db->update('WorkoutExercise',$e['id'],['orderIndex'=>$i]);
        return ['revision'=>$p['revision']+1];
    }
    private function libraryRoute(string $method,string $resource,?string $id,bool $order,array $body): mixed {
        [$table,$schema]=match($resource) {
            'exercises'=>['Exercise','exerciseSchema'], 'programs'=>['Program','programRoutineSchema'],
            'workout-templates'=>['WorkoutTemplate','workoutTemplateSchema'], 'prescription-presets'=>['PrescriptionPreset','prescriptionPresetSchema'],
        };
        $existing=$id?$this->own($table,$id):null;
        if ($method==='GET' && !$id) {
            if ($table==='Exercise') $this->importExerciseCatalog();
            $rows=$this->db->rows($table,'ownerId=?',[$this->user['id']],$table==='Exercise'?'name ASC':($table==='WorkoutTemplate'?'position ASC, createdAt DESC, id ASC':'createdAt DESC'));
            if ($table==='Exercise') {
                $term=$this->normalizeExerciseSearch(mb_substr((string)($_GET['q']??''),0,160,'UTF-8'));
                $rows=array_values(array_filter($rows,fn($e)=>(($_GET['favorite']??'')!=='true' || $e['favorite']) && $this->matchesExerciseSearch($e['name'],$term) && (!isset($_GET['category']) || $e['category']===$_GET['category']) && (!isset($_GET['muscleGroup']) || $e['muscleGroup']===$_GET['muscleGroup'])));
            }
            foreach ($rows as &$r) {
                if ($table==='WorkoutTemplate') $r['exercises']=$this->hydrateItems($r['exercises'],$this->user['id']);
                if ($table==='Program') foreach ($r['workouts'] as &$w) $w['exercises']=$this->hydrateItems($w['exercises'],$this->user['id']);
                unset($w);
            } unset($r); return $rows;
        }
        if ($method==='DELETE' && $id && in_array($table,['Program','WorkoutTemplate','PrescriptionPreset'],true)) {
            if ($table==='Program') ensure(!$this->db->one('Student','programId=?',[$id]),'Remova a rotina dos alunos antes de excluí-la',409);
            $this->db->delete($table,$id); return ['ok'=>true];
        }
        if ($method==='PUT' && $order && $table==='WorkoutTemplate') {
            $items=$this->ordered($existing['exercises'],$body,'clientId',$existing['revision']);
            $this->db->update($table,$id,['exercises'=>$items,'revision'=>$existing['revision']+1]); return ['revision'=>$existing['revision']+1];
        }
        if (($method==='POST' && !$id)||($method==='PUT' && $id && !$order)) {
            $d=$this->validation->parse($schema,$body);
            if ($table==='Exercise') $this->validateVideoOwner($d['videoUrl']);
            if ($table==='PrescriptionPreset') {
                $this->series($d['series']);
                if(!$existing)foreach ($this->db->rows($table,'ownerId=?',[$this->user['id']]) as $p) if ($p['name']===$d['name'] && $p['series']===$d['series'] && $p['configuration']===($d['configuration']??null)) return $p;
            }
            if ($table==='Program') {
                if ($existing && (isset($d['revision'])||isset($d['workouts']))) ensure(($d['revision']??null)===$existing['revision'],'Rotina atualizada em outra sessão',409);
                foreach ($d['workouts']??[] as $w) $this->prescriptions($w['exercises']);
            }
            if ($table==='WorkoutTemplate') {
                if($d['folderId'])$this->own('WorkoutFolder',$d['folderId']);
                if ($existing) ensure(($d['revision']??null)===$existing['revision'],'Treino atualizado em outra sessão',409);
                foreach ($d['exercises'] as &$item) $item['clientId']=$item['clientId']??uid(); unset($item);
                $this->prescriptions($d['exercises']);
            }
            unset($d['revision']);
            if ($existing && in_array($table,['Program','WorkoutTemplate'],true)) $d['revision']=$existing['revision']+1;
            if (!$existing) $this->status=201;
            return $existing?$this->db->update($table,$id,$d):$this->db->create($table,[...$d,'ownerId'=>$this->user['id']]);
        }
        throw new HttpError(404,'Recurso não encontrado');
    }
}
