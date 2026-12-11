<?php
declare(strict_types=1);
namespace TaPago;

final class PrivateSessionImage {
    public function __construct(private string $bytes) {}
    public function send(): void { header('Content-Type: image/jpeg');header('Cache-Control: private, no-store');echo $this->bytes; }
}
trait TrainingSessions {
    private function attendanceCalendar(array $student): array {
        $month=$_GET['month']??'';ensure(is_string($month),'Mês inválido');
        return studentAttendanceCalendars($this->db,[$student],$month,$this->trainingDate())[$student['id']];
    }
    private function trainingDate(?string $instant=null): string { return (new \DateTimeImmutable($instant??'now'))->setTimezone(new \DateTimeZone('America/Sao_Paulo'))->format('Y-m-d'); }
    private function sessionPhotos(string $id): array { return array_map(fn($p)=>['id'=>$p['id'],'url'=>'/api/me/session-photos/'.$p['id'],'thumbnail'=>'/api/me/session-photos/'.$p['id'].'?thumbnail=1'],$this->db->query('SELECT id FROM TrainingSessionPhoto WHERE sessionId=? ORDER BY createdAt,id',[$id])->fetchAll(\PDO::FETCH_ASSOC)); }
    private function sessionView(array $s): array { unset($s['accountId'],$s['activeKey']);if(!empty($s['prescription']['legacyStartUnknown']))$s['startedAt']=null;$s['progress']=(object)$s['progress'];$s['photos']=$this->sessionPhotos($s['id']);return $s; }
    private function trainingAdoptLegacy(): void {
        $this->db->query('SELECT id FROM User WHERE id=? FOR UPDATE',[$this->user['id']]);if($this->db->one('TrainingSession','activeKey=?',[$this->user['id']]))return;
        $date=$this->trainingDate();$workouts=$this->db->query("SELECT w.id,w.planId,w.name,w.instructions,p.revision FROM Workout w JOIN WorkoutPlan p ON p.id=w.planId JOIN Student s ON s.id=p.studentId WHERE s.accountId=? AND s.linkStatus='active' AND p.status='ativo' AND p.publishedAt IS NOT NULL AND w.deletedAt IS NULL AND NOT EXISTS(SELECT 1 FROM TrainingSession t WHERE t.workoutId=w.id) AND NOT EXISTS(SELECT 1 FROM WorkoutCompletion c WHERE c.workoutId=w.id AND c.completedOn=?) ORDER BY w.updatedAt DESC",[$this->user['id'],$date])->fetchAll(\PDO::FETCH_ASSOC);
        foreach($workouts as $w){$items=$this->hydrateItems($this->db->rows('WorkoutExercise','workoutId=? AND deletedAt IS NULL',[$w['id']],'orderIndex ASC'));$progress=[];foreach($items as &$item){$old=$item['studentProgress'];if(($old['date']??null)===$date&&($old['prescription']??null)===$this->progressPrescription($item)&&(!empty($old['pending'])||array_sum($old['completedSets']??[])>0))$progress[$item['id']]=$old;$item['studentProgress']=null;}unset($item);if(!$progress)continue;$source=['name'=>$w['name'],'instructions'=>$w['instructions'],'legacyStartUnknown'=>true,'exercises'=>$items];$this->db->create('TrainingSession',['accountId'=>$this->user['id'],'activeKey'=>$this->user['id'],'workoutId'=>$w['id'],'planId'=>$w['planId'],'name'=>$w['name'],'requestId'=>'legacy:'.$w['id'].':'.$date,'revision'=>(int)$w['revision'],'startedAt'=>now(),'localDate'=>$date,'prescription'=>$source,'progress'=>$progress,'status'=>$this->sessionFinished(['prescription'=>$source,'progress'=>$progress])?'AWAITING_FINALIZATION':'IN_PROGRESS']);break;}
    }
    private function trainingOwned(string $id): array { return $this->db->required('TrainingSession','id=? AND accountId=?',[$id,$this->user['id']],$this->writing); }
    private function sessionSource(array $s): array { return $s['prescription']['exercises']??[]; }
    private function sessionFinished(array $s): bool { $items=$this->sessionSource($s);if(!$items)return false;foreach($items as $i){$p=$s['progress'][$i['id']]??[];if(!empty($p['pending']))return false;foreach($i['series']?:[['sets'=>$i['sets']??1]] as $r=>$row)if(($p['completedSets'][$r]??0)<$row['sets'])return false;}return true; }
    private function sessionRecords(array $s): array {
        $exercises=[];$loads=[];
        foreach($this->sessionSource($s) as $item){$p=$s['progress'][$item['id']]??[];$sets=[];$modes=[];
            foreach($item['series']?:[['sets'=>$item['sets']??1,'repetitions'=>$item['repetitions']??'']] as $r=>$row){$mode=$this->loadMode($row['type']??null);
                for($i=0;$i<min($row['sets'],$p['completedSets'][$r]??0);$i++){
                    $record=$p['executionSamples'][$r][$i]??null;$load=$mode?($p['loadSamples'][$r][$i]??null):null;
                    $set=['repetitions'=>$p['repetitionSamples'][$r][$i]??null,'prescribedRepetitions'=>$record['prescribedRepetitions']??$row['repetitions']??'','load'=>$load];
                    if($record)$set=[...$set,'performedExerciseId'=>$record['performedExerciseId'],'performedName'=>$record['name'],'alternativeExerciseId'=>$record['alternativeExerciseId'],'completedAt'=>$record['completedAt'],'durationSeconds'=>$record['durationSeconds'],'row'=>$r,'set'=>$i+1];$sets[]=$set;
                    if(is_numeric($load)){$eid=$record['performedExerciseId']??$item['exerciseId'];$key=$eid.':'.$mode;$modes[$key]=['prescriptionId'=>$item['id'],'exerciseId'=>$eid,'name'=>$record['name']??$item['exercise']['name'],'mode'=>$mode,'load'=>max($modes[$key]['load']??0,$load)];}
                }}
            if($sets)$exercises[]=['prescriptionId'=>$item['id'],'exerciseId'=>$item['exerciseId'],'name'=>$item['exercise']['name'],'sets'=>$sets];
            foreach($modes as $value)$loads[]=$value;
        }return ['snapshot'=>['version'=>1,'exercises'=>$exercises],'loads'=>$loads];
    }
    private function trainingRemove(string $id,bool $deleteFromFeed=false): void {
        $s=$this->trainingOwned($id);
        ensure(in_array($s['status'],['COMPLETED','ABANDONED'],true),'Exclua apenas atividades concluídas.',409);
        if($deleteFromFeed)$this->db->query('UPDATE SocialPost SET deletedAt=? WHERE sessionId=? AND authorId=? AND deletedAt IS NULL',[now(),$id,$this->user['id']]);
        if($s['status']==='ABANDONED')return;
        $this->db->update('TrainingSession',$id,['status'=>'ABANDONED','activeKey'=>null]);
        $this->db->query('DELETE FROM WorkoutCompletion WHERE sessionId=?',[$id]);
        if($s['planId']&&$this->db->one('WorkoutPlan','id=?',[$s['planId']])) {
            $this->db->update('WorkoutPlan',$s['planId'],['sequenceState'=>['nextWorkoutId'=>'','processed'=>[],'cycles'=>0]]);
            $this->trainingSequence($s['planId']);
        }
    }
    private function trainingSequence(string $planId): array {
        $plan=$this->db->required('WorkoutPlan','id=?',[$planId],true);$workouts=$this->db->rows('Workout','planId=? AND deletedAt IS NULL',[$planId],'orderIndex ASC,id ASC');$ids=array_column($workouts,'id');$today=$this->trainingDate();
        $events=$this->db->query("SELECT c.id,c.workoutId,c.completedOn,c.createdAt,COALESCE(s.endedAt,s.startedAt,c.createdAt) AS performedAt FROM WorkoutCompletion c JOIN Workout w ON w.id=c.workoutId LEFT JOIN TrainingSession s ON s.id=c.sessionId WHERE w.planId=? AND w.deletedAt IS NULL AND c.completedOn<=? AND (c.sessionId IS NULL OR s.status='COMPLETED') ORDER BY c.completedOn,c.createdAt,c.id",[$planId,$today])->fetchAll(\PDO::FETCH_ASSOC);
        $recommendation=TrainingMethods::recommendWorkout($ids,$events);
        $state=['nextWorkoutId'=>$recommendation['workoutId']??'','processed'=>array_column($events,'id'),'cycles'=>$recommendation['cycles']??0];if($events)$state['lastAdvancedOn']=$events[count($events)-1]['completedOn'];
        if(encode($plan['sequenceState'])!==encode($state))$this->db->query('UPDATE WorkoutPlan SET sequenceState=? WHERE id=?',[encode($state),$planId]);$current=array_values(array_filter($workouts,fn($w)=>$w['id']===$state['nextWorkoutId']));
        return ['planId'=>$planId,'planTitle'=>$plan['title'],'workout'=>$current[0]??null,'advancedToday'=>($state['lastAdvancedOn']??null)===$today];
    }
    private function trainingRecordCompleted(array $body,string $request,string $comment=''): array {
        ensure($this->user['role']==='student','Registro de treino disponível somente para alunos.',403);
        $d=$this->validation->parse('completedWorkoutSchema',$body);$start=strtotime($d['startedAt']);
        ensure($start!==false&&$start+$d['durationSeconds']<=time(),'Não registre um treino futuro.');
        $w=$this->db->required('Workout','id=? AND deletedAt IS NULL',[$d['workoutId']]);
        $p=$this->db->required('WorkoutPlan',"id=? AND status='ativo' AND publishedAt IS NOT NULL",[$w['planId']]);
        $student=$this->student($p['studentId'],true);ensure($student['linkStatus']==='active','Vínculo encerrado',403);
        $old=$this->db->one('TrainingSession','accountId=? AND requestId=?',[$this->user['id'],$request]);if($old)return $old;
        $date=$this->trainingDate(at($start));
        ensure(!$this->db->one('WorkoutCompletion','workoutId=? AND completedOn=?',[$w['id'],$date]),'Este treino já está registrado nesse dia. Selecione a atividade existente para publicar.',409);
        $items=$this->hydrateItems($this->db->rows('WorkoutExercise','workoutId=? AND deletedAt IS NULL',[$w['id']],'orderIndex ASC'));
        foreach($items as &$item){$item['studentProgress']=null;$item['studentLoads']=null;}unset($item);
        $s=$this->db->create('TrainingSession',['accountId'=>$this->user['id'],'requestId'=>$request,'workoutId'=>$w['id'],'planId'=>$p['id'],'name'=>$w['name'],'modality'=>'Musculação','status'=>'COMPLETED','startedAt'=>at($start),'endedAt'=>at($start+$d['durationSeconds']),'durationSeconds'=>$d['durationSeconds'],'localDate'=>$date,'comment'=>$comment,'revision'=>$p['revision'],'prescription'=>['name'=>$w['name'],'instructions'=>$w['instructions'],'recordedFromCalendar'=>true,'exercises'=>$items]]);
        $this->db->create('WorkoutCompletion',['workoutId'=>$w['id'],'sessionId'=>$s['id'],'completedOn'=>$date,'loads'=>[]]);
        $this->db->query('UPDATE WorkoutPlan SET sequenceState=? WHERE id=?',[encode(['nextWorkoutId'=>'','processed'=>[],'cycles'=>0]),$p['id']]);
        $this->trainingSequence($p['id']);return $s;
    }
    private function trainingStart(string $id,array $body): array {
        $this->trainingAdoptLegacy();
        $d=$this->validation->parse('sessionRequestSchema',$body);$this->db->query('SELECT id FROM User WHERE id=? FOR UPDATE',[$this->user['id']]);
        $w=$this->db->required('Workout','id=? AND deletedAt IS NULL',[$id]);$p=$this->db->required('WorkoutPlan',"id=? AND status='ativo' AND publishedAt IS NOT NULL",[$w['planId']]);$student=$this->student($p['studentId'],true);ensure($student['linkStatus']==='active','Vínculo encerrado',403);
        $active=$this->db->one('TrainingSession','activeKey=?',[$this->user['id']]);if($active){ensure($active['workoutId']===$id,'Continue ou encerre a sessão em andamento antes de iniciar outro treino.',409);return $this->sessionView($active);}
        $old=$this->db->one('TrainingSession','accountId=? AND requestId=?',[$this->user['id'],$d['requestId']]);if($old)return $this->sessionView($old);
        $items=$this->hydrateItems($this->db->rows('WorkoutExercise','workoutId=? AND deletedAt IS NULL',[$id],'orderIndex ASC'));ensure(count($items)>0,'Este treino não possui exercícios.',409);foreach($items as &$item)$item['studentProgress']=null;unset($item);$this->trainingSequence($p['id']);
        return $this->sessionView($this->db->create('TrainingSession',['accountId'=>$this->user['id'],'workoutId'=>$id,'planId'=>$p['id'],'activeKey'=>$this->user['id'],'requestId'=>$d['requestId'],'name'=>$w['name'],'revision'=>$p['revision'],'localDate'=>$this->trainingDate(),'startedAt'=>now(),'prescription'=>['name'=>$w['name'],'instructions'=>$w['instructions'],'exercises'=>$items]]));
    }
    private function trainingExecution(string $id): array {
        $this->trainingAdoptLegacy();
        $w=$this->db->required('Workout','id=? AND deletedAt IS NULL',[$id]);$p=$this->db->required('WorkoutPlan',"id=? AND status='ativo' AND publishedAt IS NOT NULL",[$w['planId']]);$this->student($p['studentId'],true);
        $active=$this->db->one('TrainingSession','activeKey=?',[$this->user['id']]);$s=$active&&$active['workoutId']===$id?$active:null;$progress=$s['progress']??[];$pending=null;
        foreach($progress as $key=>$value)if(!empty($value['pending'])){$pending=['workoutId'=>$id,'planId'=>$w['planId'],'itemId'=>$key,'pending'=>$value['pending']];break;}
        return ['session'=>$s?$this->sessionView($s):null,'activeSession'=>$active?$this->sessionView($active):null,'progress'=>(object)$progress,'active'=>$pending,'completed'=>false,'serverNow'=>floor(microtime(true)*1000)];
    }
    private function trainingCommand(string $id,array $body): array {
        $d=$this->validation->parse('executionCommandSchema',$body);$this->db->query('SELECT id FROM User WHERE id=? FOR UPDATE',[$this->user['id']]);$s=$this->db->one('TrainingSession','activeKey=?',[$this->user['id']],true);ensure($s&&$s['id']===($d['sessionId']??null),'Inicie ou retome a sessão correta.',409);$now=floor(microtime(true)*1000);
        $old=$s['progress'][$id]??null;if(($old['lastOperation']??null)===$d['operationId'])return ['progress'=>$old,...(isset($d['undoGroup'])?['groupProgress'=>(object)$s['progress']]:[]),'serverNow'=>$now,'sessionStatus'=>$s['status']];
        ensure($s['status']==='IN_PROGRESS'||($s['status']==='AWAITING_FINALIZATION'&&$d['action']==='undo'),'Retome o treino antes de registrar séries.',409);
        $stored=$this->db->required('WorkoutExercise','id=? AND workoutId=? AND deletedAt IS NULL',[$id,$s['workoutId']]);$w=$this->db->required('Workout','id=? AND deletedAt IS NULL',[$s['workoutId']]);$plan=$this->db->required('WorkoutPlan',"id=? AND status='ativo' AND publishedAt IS NOT NULL",[$w['planId']]);$student=$this->student($plan['studentId'],true);ensure($student['linkStatus']==='active','Vínculo encerrado',403);ensure($plan['revision']===$s['revision']&&$d['revision']===$s['revision'],'Prescrição alterada. Encerre esta sessão antes de iniciar o treino atualizado.',409);
        $items=$this->sessionSource($s);$matches=array_values(array_filter($items,fn($i)=>$i['id']===$id));ensure((bool)$matches,'Exercício não encontrado',404);$item=$matches[0];$rows=$item['series']?:[['sets'=>$item['sets']??1,'restSeconds'=>$item['restSeconds']??0]];
        $old=$old??['prescription'=>$this->progressPrescription($item),'date'=>$s['localDate'],'completedSets'=>array_fill(0,count($rows),0),'version'=>0,'loadSamples'=>[],'repetitionSamples'=>[]];ensure($old['version']===$d['version'],'Progresso atualizado. Atualize o treino.',409);
        if(isset($d['undoGroup'])){
            $members=array_values(array_filter($items,fn($other)=>!empty($item['groupId'])&&($other['groupId']??null)===$item['groupId']));
            $progress=TrainingMethods::undoBiset($members,$s['progress'],$d,$id);
            $this->db->update('TrainingSession',$s['id'],['progress'=>$progress,'status'=>'IN_PROGRESS']);
            return ['progress'=>$progress[$id],'groupProgress'=>(object)$progress,'serverNow'=>$now,'sessionStatus'=>'IN_PROGRESS'];
        }
        $next=$old;$next['version']++;$next['lastOperation']=$d['operationId'];$next['pending']=$next['pending']??null;
        $confirm=function(array $pending)use(&$next){$r=$pending['row'];$next['loadSamples'][$r][]=$pending['load'];$next['repetitionSamples'][$r][]=$pending['repetitions']??null;while(count($next['executionSamples'][$r]??[])<($next['completedSets'][$r]??0))$next['executionSamples'][$r][]=null;$next['executionSamples'][$r][]=$pending['execution']??null;$next['completedSets']=$pending['next'];$next['pending']=null;$next['dropStage']=0;};
        if($d['action']==='start'){
            $performed=TrainingMethods::performed($item,$d['performedExerciseId']??null);ensure(!$next['pending'],'Há uma série pendente.',409);$hasOther=false;foreach($items as $other){if($other['id']===$id)continue;$p=$s['progress'][$other['id']]??[];ensure(empty($p['pending']),'Encerre a série pendente primeiro.',409);foreach($other['series']?:[['sets'=>$other['sets']??1]] as $r=>$row)if(($p['completedSets'][$r]??0)<$row['sets'])$hasOther=true;}
            $row=null;foreach($rows as $r=>$value)if(($next['completedSets'][$r]??0)<$value['sets']){$row=$r;break;}ensure($row!==null,'Exercício já concluído.',409);$counts=$next['completedSets'];$counts[$row]++;$remaining=array_sum(array_column($rows,'sets'))-array_sum($counts);$seconds=$remaining?($rows[$row]['restSeconds']??0):($hasOther?($item['restSeconds']??$rows[$row]['restSeconds']??0):0);
            $policy=TrainingMethods::policy($items,$item,$s['progress']);if($policy){ensure($policy['allowed'],'Siga a ordem da série combinada.',409);$seconds=$policy['restSeconds'];}
            if($d['skipRest']??false)$seconds=0;
            $dropPending=!empty($item['dropSet'])&&($next['dropStage']??0)<count($item['dropSet']['stages'])-1;
            $saved=$stored['studentLoads'];$load=($saved['prescription']??null)===$this->loadPrescription($stored)?($saved['loads'][$row]??null):null;
            if(($performed['exerciseId']??null)!==$item['exerciseId'])$load=($saved['alternative']['exerciseId']??null)===$performed['exerciseId']&&($saved['alternative']['prescription']??null)===encode($item['alternativeConfiguration']??null)?($saved['alternative']['loads'][$row]??null):null;
            if(array_key_exists('load',$d))$load=$d['load'];
            $performedRow=$performed['series'][$row]??$performed;
            $execution=['performedExerciseId'=>$performed['exerciseId'],'name'=>$performed['exercise']['name']??'Exercício','alternativeExerciseId'=>$performed['exerciseId']===$item['exerciseId']?null:$performed['exerciseId'],'load'=>$load,'repetitions'=>$d['repetitions']??null,'durationSeconds'=>$performedRow['durationSeconds']??$performed['durationSeconds']??null,'prescribedRepetitions'=>$performedRow['repetitions']??'','completedAt'=>now(),'row'=>$row,'set'=>$counts[$row]];
            $pending=['execution'=>$execution,'id'=>$d['operationId'],'row'=>$row,'next'=>$counts,'load'=>$load,'repetitions'=>$d['repetitions']??null,'durationMs'=>$seconds*1000,'deadline'=>$now+$seconds*1000,'pausedMs'=>null,'kind'=>$remaining?'series':'exercise'];if($dropPending)$next['dropStage']=($next['dropStage']??0)+1;elseif(!$seconds)$confirm($pending);else $next['pending']=$pending;
        }elseif($d['action']==='undo'){
            ensure(!$next['pending'],'Cancele primeiro a marcação pendente.',409);
            if(TrainingMethods::policy($items,$item,$s['progress'])!==null){
                $members=array_values(array_filter($items,fn($other)=>($other['groupId']??null)===$item['groupId']));
                $counts=array_map(fn($other)=>array_sum($s['progress'][$other['id']]['completedSets']??[]),$members);$indices=array_keys($counts,max($counts),true);
                ensure($members[end($indices)]['id']===$id,'Desfaça a última série da sequência primeiro.',409);
                foreach($s['progress'] as $p)ensure(empty($p['pending']),'Encerre o descanso antes de desfazer.',409);
            }
            if(!empty($next['dropStage']))$next['dropStage']--;
            else { $row=null;foreach($next['completedSets'] as $r=>$count)if($count>0)$row=$r;ensure($row!==null,'Nenhuma série para desfazer.',409);$next['completedSets'][$row]--;if(isset($next['loadSamples'][$row]))array_pop($next['loadSamples'][$row]);if(isset($next['repetitionSamples'][$row]))array_pop($next['repetitionSamples'][$row]);if(isset($next['executionSamples'][$row]))array_pop($next['executionSamples'][$row]); }
        }else{
            $pending=$next['pending'];ensure($pending&&$pending['id']===($d['pendingId']??null),'Descanso atualizado. Atualize o treino.',409);
            if($d['action']==='cancel')$next['pending']=null;if($d['action']==='finish')$confirm($pending);
            if($d['action']==='pause'){ensure($pending['pausedMs']===null,'Descanso já pausado.',409);$left=max(0,$pending['deadline']-$now);if(!$left)$confirm($pending);else $next['pending']['pausedMs']=$left;}
            if($d['action']==='resume'){ensure($pending['pausedMs']!==null,'Descanso já em andamento.',409);$next['pending']['deadline']=$now+$pending['pausedMs'];$next['pending']['pausedMs']=null;}
        }
        $s['progress'][$id]=$next;$status=$this->sessionFinished($s)?'AWAITING_FINALIZATION':'IN_PROGRESS';$this->db->update('TrainingSession',$s['id'],['progress'=>$s['progress'],'status'=>$status]);return ['progress'=>$next,'serverNow'=>$now,'sessionStatus'=>$status];
    }
    private function trainingAction(string $id,string $action,array $body): array {
        $this->db->query('SELECT id FROM User WHERE id=? FOR UPDATE',[$this->user['id']]);$s=$this->trainingOwned($id);$d=$action==='finalize'?$this->validation->parse('finalizeSessionSchema',$body):[];
        if($action==='finalize'&&$s['status']==='COMPLETED')return $this->sessionView($s);ensure($s['activeKey']!==null,'Sessão encerrada.',409);$now=floor(microtime(true)*1000);$progress=$s['progress'];
        if($action==='complete-remaining'){
            $request=$this->validation->parse('completeRemainingSchema',$body);
            $workout=$this->db->required('Workout','id=? AND deletedAt IS NULL',[$s['workoutId']]);$plan=$this->db->required('WorkoutPlan',"id=? AND status='ativo' AND publishedAt IS NOT NULL",[$workout['planId']]);$student=$this->student($plan['studentId'],true);
            ensure($student['linkStatus']==='active'&&$plan['revision']===$s['revision']&&$request['revision']===$s['revision'],'Prescrição alterada. Preserve ou encerre esta sessão antes de iniciar o treino atualizado.',409);
            $items=$this->sessionSource($s);ensure(count($items)>0,'Este treino não possui exercícios.',409);
            foreach($items as $item){
                $key=$item['id'];$totals=array_map(fn($row)=>$row['sets'],$item['series']?:[['sets'=>$item['sets']??1]]);
                $previous=$progress[$key]??['prescription'=>$this->progressPrescription($item),'date'=>$s['localDate'],'completedSets'=>array_fill(0,count($totals),0),'version'=>0];
                if(empty($previous['pending'])&&empty($previous['dropStage'])&&$previous['completedSets']===$totals)continue;
                $pending=$previous['pending']??null;$confirmed=$pending['next']??$previous['completedSets'];$loads=[];$repetitions=[];$executions=[];
                foreach($totals as $row=>$total){$loads[$row]=[];$repetitions[$row]=[];for($index=0;$index<$total;$index++){
                    $existing=$index<($previous['completedSets'][$row]??0);$fromPending=$pending&&$row===$pending['row']&&$index<($confirmed[$row]??0)&&!$existing;
                    $loads[$row][]=$existing?($previous['loadSamples'][$row][$index]??null):($fromPending?($pending['load']??null):null);
                    $executions[$row][]=$existing?($previous['executionSamples'][$row][$index]??null):($fromPending?($pending['execution']??null):null);
                    $repetitions[$row][]=$existing?($previous['repetitionSamples'][$row][$index]??null):($fromPending?($pending['repetitions']??null):null);
                }}
                $progress[$key]=[...$previous,'completedSets'=>$totals,'pending'=>null,'dropStage'=>0,'version'=>$previous['version']+1,'lastOperation'=>'complete-remaining:'.$key,'loadSamples'=>$loads,'repetitionSamples'=>$repetitions,'executionSamples'=>$executions];
            }
            return $this->sessionView($this->db->update('TrainingSession',$id,['progress'=>$progress,'status'=>'AWAITING_FINALIZATION','pausedAt'=>null,'pausedSeconds'=>$s['pausedSeconds']+($s['status']==='PAUSED'?(int)max(0,floor(($now-strtotime($s['pausedAt'])*1000)/1000)):0)]));
        }
        if($action==='abandon')return $this->sessionView($this->db->update('TrainingSession',$id,['status'=>'ABANDONED','activeKey'=>null,'endedAt'=>now()]));
        if($action==='pause'){if($s['status']==='PAUSED')return $this->sessionView($s);ensure($s['status']==='IN_PROGRESS','Sessão pronta para finalizar.',409);foreach($progress as &$p)if(!empty($p['pending'])&&$p['pending']['pausedMs']===null){$p['version']++;$p['pending']['pausedMs']=max(0,$p['pending']['deadline']-$now);$p['pending']['sessionPaused']=true;}unset($p);return $this->sessionView($this->db->update('TrainingSession',$id,['status'=>'PAUSED','pausedAt'=>now(),'progress'=>$progress]));}
        if($action==='resume'){if($s['status']!=='PAUSED')return $this->sessionView($s);foreach($progress as &$p)if(!empty($p['pending']['sessionPaused'])){$p['version']++;$p['pending']['deadline']=$now+$p['pending']['pausedMs'];$p['pending']['pausedMs']=null;unset($p['pending']['sessionPaused']);}unset($p);return $this->sessionView($this->db->update('TrainingSession',$id,['status'=>'IN_PROGRESS','pausedAt'=>null,'pausedSeconds'=>$s['pausedSeconds']+(int)max(0,floor(($now-strtotime($s['pausedAt'])*1000)/1000)),'progress'=>$progress]));}
        ensure($action==='finalize','Ação inválida',404);ensure($this->sessionFinished($s),'Conclua todas as séries antes de finalizar.',409);$records=$this->sessionRecords($s);$done=$this->db->update('TrainingSession',$id,['status'=>'COMPLETED','activeKey'=>null,'endedAt'=>now(),'durationSeconds'=>!empty($s['prescription']['legacyStartUnknown'])?null:(int)max(0,floor(($now-strtotime($s['startedAt'])*1000)/1000)-$s['pausedSeconds']),'comment'=>$d['comment']]);
        $c=$this->db->create('WorkoutCompletion',['sessionId'=>$id,'workoutId'=>$s['workoutId'],'completedOn'=>$s['localDate'],'loads'=>$records['loads'],'sessionSnapshot'=>$records['snapshot']]);if($d['comment']!=='')$this->db->create('WorkoutFeedback',['completionId'=>$c['id'],'workoutId'=>$s['workoutId'],'requestId'=>'session:'.$id,'comment'=>$d['comment']]);$this->trainingSequence($s['planId']);$plan=$this->db->required('WorkoutPlan','id=?',[$s['planId']]);$student=$this->db->required('Student','id=?',[$plan['studentId']]);$this->deferredNotifications[]=$student['personalId'];return $this->sessionView($done);
    }
    private function trainingCalendar(): array {
        $month=$_GET['month']??'';ensure(is_string($month)&&preg_match('/^[1-9]\d{3}-(0[1-9]|1[0-2])$/D',$month)===1,'Mês inválido');$start=$month.'-01';$end=(new \DateTimeImmutable($start))->format('Y-m-t');
        $sessions=$this->db->query("SELECT id,localDate FROM TrainingSession WHERE accountId=? AND status='COMPLETED' AND localDate>=? AND localDate<=?",[$this->user['id'],$start,$end])->fetchAll(\PDO::FETCH_ASSOC);
        $legacy=$this->db->query('SELECT c.completedOn AS localDate FROM WorkoutCompletion c JOIN Workout w ON w.id=c.workoutId JOIN WorkoutPlan p ON p.id=w.planId JOIN Student s ON s.id=p.studentId WHERE s.accountId=? AND c.sessionId IS NULL AND c.completedOn>=? AND c.completedOn<=?',[$this->user['id'],$start,$end])->fetchAll(\PDO::FETCH_ASSOC);
        $photoRows=$this->db->query("SELECT p.id,p.sessionId FROM TrainingSessionPhoto p JOIN TrainingSession s ON s.id=p.sessionId WHERE s.accountId=? AND s.status='COMPLETED' AND s.localDate>=? AND s.localDate<=? ORDER BY p.createdAt,p.id",[$this->user['id'],$start,$end])->fetchAll(\PDO::FETCH_ASSOC);$photos=[];foreach($photoRows as $p)$photos[$p['sessionId']][]=['id'=>$p['id'],'url'=>'/api/me/session-photos/'.$p['id'],'thumbnail'=>'/api/me/session-photos/'.$p['id'].'?thumbnail=1'];
        $days=[];foreach([...$sessions,...$legacy] as $s){$date=$s['localDate'];$days[$date]=$days[$date]??['date'=>$date,'count'=>0,'photos'=>[],'totalPhotos'=>0];$days[$date]['count']++;$all=$photos[$s['id']??'']??[];$days[$date]['totalPhotos']+=count($all);$days[$date]['photos']=array_slice([...$days[$date]['photos'],...$all],0,3);}ksort($days);return ['month'=>$month,'days'=>array_values($days),'total'=>count($sessions)+count($legacy)];
    }
    private function trainingDay(): array {
        $date=$_GET['date']??'';ensure(is_string($date)&&preg_match('/^\d{4}-\d{2}-\d{2}$/D',$date)===1&&date('Y-m-d',strtotime($date))===$date,'Data inválida');
        $sessions=array_map(fn($s)=>$this->sessionView($s),$this->db->rows('TrainingSession',"accountId=? AND status='COMPLETED' AND localDate=?",[$this->user['id'],$date],'startedAt ASC'));
        $rows=$this->db->query('SELECT c.* FROM WorkoutCompletion c JOIN Workout w ON w.id=c.workoutId JOIN WorkoutPlan p ON p.id=w.planId JOIN Student s ON s.id=p.studentId WHERE s.accountId=? AND c.sessionId IS NULL AND c.completedOn=? ORDER BY c.createdAt',[$this->user['id'],$date])->fetchAll(\PDO::FETCH_ASSOC);
        foreach($rows as $raw){$c=$this->db->decode('WorkoutCompletion',$raw);$w=$this->db->required('Workout','id=?',[$c['workoutId']]);$comments=$this->db->rows('WorkoutFeedback','completionId=?',[$c['id']]);$sessions[]=['id'=>$c['id'],'legacy'=>true,'name'=>$w['name'],'modality'=>'Musculação','localDate'=>$c['completedOn'],'startedAt'=>null,'endedAt'=>$c['createdAt'],'durationSeconds'=>null,'photos'=>[],'comment'=>implode("\n",array_column($comments,'comment')),'sessionSnapshot'=>$c['sessionSnapshot'],'loads'=>$c['loads']];}return $sessions;
    }
    private function trainingFromCompletion(string $id,array $body): array {
        ensure(!$body,'Dados inválidos');$this->db->query('SELECT id FROM User WHERE id=? FOR UPDATE',[$this->user['id']]);
        $raw=$this->db->query('SELECT c.* FROM WorkoutCompletion c JOIN Workout w ON w.id=c.workoutId JOIN WorkoutPlan p ON p.id=w.planId JOIN Student s ON s.id=p.studentId WHERE c.id=? AND s.accountId=?',[$id,$this->user['id']])->fetch(\PDO::FETCH_ASSOC);ensure((bool)$raw,'Atividade não encontrada',404);$c=$this->db->decode('WorkoutCompletion',$raw);
        if($c['sessionId'])return $this->sessionView($this->trainingOwned($c['sessionId']));
        $w=$this->db->required('Workout','id=?',[$c['workoutId']]);$s=$this->db->create('TrainingSession',['accountId'=>$this->user['id'],'requestId'=>'completion:'.$id,'workoutId'=>$c['workoutId'],'planId'=>$w['planId'],'name'=>$w['name'],'status'=>'COMPLETED','startedAt'=>$c['completedOn'].'T12:00:00.000Z','endedAt'=>$c['createdAt'],'localDate'=>$c['completedOn'],'durationSeconds'=>null,'prescription'=>['exercises'=>[],'legacyStartUnknown'=>true]]);
        $this->db->update('WorkoutCompletion',$id,['sessionId'=>$s['id']]);return $this->sessionView($s);
    }
    private function trainingEdit(string $id,array $body): array {
        $d=$this->validation->parse('activityEditSchema',$body);$this->db->query('SELECT id FROM User WHERE id=? FOR UPDATE',[$this->user['id']]);$s=$this->trainingOwned($id);ensure($s['status']==='COMPLETED','Edite apenas atividades concluídas.',409);ensure((bool)$d,'Informe os dados da atividade.');
        if(isset($d['localDate']))ensure($d['localDate']<=$this->trainingDate(),'Não registre uma atividade futura.');
        if($s['workoutId']){
            foreach(['modality','startedAt','durationSeconds'] as $key)ensure(!array_key_exists($key,$d),'Neste treino, edite o nome, a data e as observações.');
            if(isset($d['localDate'])&&$d['localDate']!==$s['localDate']){
                ensure(!$this->db->one('WorkoutCompletion','workoutId=? AND completedOn=? AND (sessionId IS NULL OR sessionId<>?)',[$s['workoutId'],$d['localDate'],$id]),'Este treino já está registrado nesse dia. Escolha outra data.',409);
                $delta=strtotime($d['localDate'].'T12:00:00Z')-strtotime($s['localDate'].'T12:00:00Z');
                if(empty($s['prescription']['legacyStartUnknown'])){
                    $start=$s['startedAt']?strtotime($s['startedAt'])+$delta:null;$end=$s['endedAt']?strtotime($s['endedAt'])+$delta:null;
                    ensure(($end??$start??0)<=time(),'Não registre uma atividade futura.');$d['startedAt']=$start!==null?at($start):null;$d['endedAt']=$end!==null?at($end):null;
                }
                $this->db->query('UPDATE WorkoutCompletion SET completedOn=? WHERE sessionId=?',[$d['localDate'],$id]);
                if($s['planId']&&$this->db->one('WorkoutPlan','id=?',[$s['planId']])){
                    $this->db->query('UPDATE WorkoutPlan SET sequenceState=? WHERE id=?',[encode(['nextWorkoutId'=>'','processed'=>[],'cycles'=>0]),$s['planId']]);$this->trainingSequence($s['planId']);
                }
            }
        }else{
            $delta=isset($d['localDate'])?strtotime($d['localDate'].'T12:00:00Z')-strtotime($s['localDate'].'T12:00:00Z'):0;
            $start=isset($d['startedAt'])?strtotime($d['startedAt']):strtotime($s['startedAt'])+$delta;$duration=$d['durationSeconds']??$s['durationSeconds'];
            ensure($start!==false&&$start+$duration<=time(),'Não registre uma atividade futura.');
            if(isset($d['localDate']))ensure($this->trainingDate(at($start))===$d['localDate'],'Confira a data e o horário da atividade.');
            $d=array_merge($d,['startedAt'=>at($start),'localDate'=>$this->trainingDate(at($start)),'durationSeconds'=>$duration,'endedAt'=>at($start+$duration)]);
        }
        $updated=$this->db->update('TrainingSession',$id,$d);
        $this->db->query('UPDATE SocialPost SET activityDate=?,activityName=?,modality=? WHERE sessionId=? AND authorId=? AND deletedAt IS NULL',[$updated['localDate'],$updated['name'],$updated['modality'],$id,$this->user['id']]);
        return $this->sessionView($updated);
    }
    private function trainingPhoto(string $id,array $body): array {
        $s=$this->trainingOwned($id);ensure($s['status']==='COMPLETED','Finalize a sessão antes de enviar a fotografia.',409);$request=$body['requestId']??'';ensure(is_string($request)&&strlen($request)>=8&&strlen($request)<=100,'Identificador inválido');$old=$this->db->one('TrainingSessionPhoto','sessionId=? AND requestId=?',[$id,$request]);if($old)return $this->sessionPhotos($id)[array_search($old['id'],array_column($this->sessionPhotos($id),'id'),true)];
        ensure(count($this->sessionPhotos($id))<12,'Limite de 12 fotografias.');$bytes=[];foreach(['image'=>350000,'thumbnail'=>35000] as $field=>$limit){$value=$body[$field]??null;ensure(is_string($value)&&strlen($value)<=$limit&&str_starts_with($value,'data:image/jpeg;base64,'),'Fotografia inválida');$raw=base64_decode(substr($value,23),true);$size=$raw!==false?@getimagesizefromstring($raw):false;ensure($size&&($size['mime']??'')==='image/jpeg'&&$size[0]*$size[1]<=4000000,'Fotografia inválida');if($field==='thumbnail')ensure($size[0]<=256&&$size[1]<=256,'Miniatura muito grande');$bytes[$field]=$raw;}
        $p=$this->db->create('TrainingSessionPhoto',['sessionId'=>$id,'requestId'=>$request,...$bytes]);return ['id'=>$p['id'],'url'=>'/api/me/session-photos/'.$p['id'],'thumbnail'=>'/api/me/session-photos/'.$p['id'].'?thumbnail=1'];
    }
    private function trainingRoute(string $method,string $path,array $body): array {
        $relevant=preg_match('~^/me/(training-sessions|session-photos|workout-recommendation|workout-calendar)(/|$)~',$path)||preg_match('~^/me/workouts/[^/]+/(start|execution|completion)$~',$path)||preg_match('~^/me/workout-exercises/[^/]+/(execution|progress)$~',$path);if(!$relevant)return [false,null];$this->pupil();
        if($path==='/me/workout-calendar'&&$method==='GET')return [true,$this->trainingCalendar()];if($path==='/me/workout-calendar/day'&&$method==='GET')return [true,$this->trainingDay()];
        if(preg_match('~^/me/training-sessions/from-completion/([^/]+)$~D',$path,$m)&&$method==='POST')return [true,$this->trainingFromCompletion($m[1],$body)];
        if(preg_match('~^/me/training-sessions/([^/]+)$~D',$path,$m)&&$method==='PUT')return [true,$this->trainingEdit($m[1],$body)];
        if(preg_match('~^/me/training-sessions/([^/]+)$~D',$path,$m)&&$method==='DELETE'){ensure(($body['confirm']??false)===true,'Confirme a exclusão.');ensure(!array_key_exists('deleteFromFeed',$body)||is_bool($body['deleteFromFeed']),'Opção de feed inválida.');$this->trainingRemove($m[1],$body['deleteFromFeed']??false);return [true,['ok'=>true]];}
        if($path==='/me/workout-recommendation'&&$method==='GET'){
            $this->trainingAdoptLegacy();
            $plans=$this->db->query("SELECT p.id FROM WorkoutPlan p JOIN Student s ON s.id=p.studentId WHERE s.accountId=? AND s.linkStatus='active' AND p.status='ativo' AND p.publishedAt IS NOT NULL ORDER BY p.startsAt DESC,p.id",[$this->user['id']])->fetchAll(\PDO::FETCH_ASSOC);
            $active=$this->db->one('TrainingSession','activeKey=?',[$this->user['id']]);
            if($active && $active['planId'] && !in_array($active['planId'],array_column($plans,'id'),true)){$this->closePlanSessions($active['planId']);$active=null;}
            return [true,['active'=>$active?$this->sessionView($active):null,'recommendations'=>array_map(fn($p)=>$this->trainingSequence($p['id']),$plans)]];
        }
        if(preg_match('~^/me/workouts/([^/]+)/start$~D',$path,$m)&&$method==='POST')return [true,$this->trainingStart($m[1],$body)];
        if(preg_match('~^/me/workouts/([^/]+)/execution$~D',$path,$m)&&$method==='GET')return [true,$this->trainingExecution($m[1])];
        if(preg_match('~^/me/workout-exercises/([^/]+)/execution$~D',$path,$m)&&$method==='POST')return [true,$this->trainingCommand($m[1],$body)];
        if(preg_match('~^/me/(workouts/[^/]+/completion|workout-exercises/[^/]+/progress)$~D',$path))throw new HttpError(409,'Use os controles da sessão de treinamento.');
        if($path==='/me/training-sessions'&&$method==='POST'){$d=$this->validation->parse('activitySchema',$body);$this->db->query('SELECT id FROM User WHERE id=? FOR UPDATE',[$this->user['id']]);$start=strtotime($d['startedAt']);ensure($start!==false&&$start+$d['durationSeconds']<=time(),'Não registre uma atividade futura.');$old=$this->db->one('TrainingSession','accountId=? AND requestId=?',[$this->user['id'],$d['requestId']]);return [true,$this->sessionView($old??$this->db->create('TrainingSession',['accountId'=>$this->user['id'],'requestId'=>$d['requestId'],'name'=>$d['name'],'modality'=>$d['modality'],'comment'=>$d['comment'],'localDate'=>$this->trainingDate($d['startedAt']),'startedAt'=>at($start),'endedAt'=>at($start+$d['durationSeconds']),'durationSeconds'=>$d['durationSeconds'],'status'=>'COMPLETED','prescription'=>['exercises'=>[]]]))];}
        if(preg_match('~^/me/training-sessions/([^/]+)$~D',$path,$m)&&$method==='GET'){$s=$this->trainingOwned($m[1]);$completion=$this->db->one('WorkoutCompletion','sessionId=?',[$s['id']]);$comments=$completion?array_column($this->db->rows('WorkoutFeedback','completionId=?',[$completion['id']]),'comment'):[];return [true,[...$this->sessionView($s),'editableComment'=>$s['comment'],'publications'=>$this->db->query('SELECT id,caption FROM SocialPost WHERE sessionId=? AND authorId=? AND published=1 AND deletedAt IS NULL ORDER BY createdAt,id',[$s['id'],$this->user['id']])->fetchAll(\PDO::FETCH_ASSOC),'comment'=>implode("\n",array_unique(array_filter([$s['comment'],...$comments]))),'sessionSnapshot'=>$completion['sessionSnapshot']??$this->sessionRecords($s)['snapshot']]];}
        if(preg_match('~^/me/training-sessions/([^/]+)/(pause|resume|abandon|finalize|complete-remaining)$~D',$path,$m)&&$method==='POST')return [true,$this->trainingAction($m[1],$m[2],$body)];
        if(preg_match('~^/me/training-sessions/([^/]+)/photos$~D',$path,$m)&&$method==='POST')return [true,$this->trainingPhoto($m[1],$body)];
        if(preg_match('~^/me/session-photos/([^/]+)$~D',$path,$m)){$row=$this->db->query('SELECT p.id,p.sessionId FROM TrainingSessionPhoto p JOIN TrainingSession s ON s.id=p.sessionId WHERE p.id=? AND s.accountId=?',[$m[1],$this->user['id']])->fetch(\PDO::FETCH_ASSOC);ensure((bool)$row,'Fotografia não encontrada',404);if($method==='DELETE'){$this->db->delete('TrainingSessionPhoto',$m[1]);return [true,['ok'=>true]];}if($method==='GET'){$field=($_GET['thumbnail']??'')==='1'?'thumbnail':'image';return [true,new PrivateSessionImage($this->db->query("SELECT `$field` FROM TrainingSessionPhoto WHERE id=?",[$m[1]])->fetchColumn())];}}
        throw new HttpError(404,'Recurso não encontrado');
    }
}
