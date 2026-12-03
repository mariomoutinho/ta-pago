<?php
declare(strict_types=1);
namespace TaPago;

trait SocialPosts {
    private function socialDelete(string $postId,array $body): array {
        ensure(($body['confirm']??false)===true,'Confirme a exclusão.');
        ensure(!isset($body['deleteFromCalendar'])||is_bool($body['deleteFromCalendar']),'Opção de calendário inválida.');
        $p=$this->db->required('SocialPost','id=? AND authorId=? AND deletedAt IS NULL',[$postId,$this->user['id']],true);
        $calendarRemoved=false;
        if(($body['deleteFromCalendar']??false)&&$p['sessionId']) {
            $s=$this->db->one('TrainingSession','id=? AND accountId=?',[$p['sessionId'],$this->user['id']],true);
            ensure($s&&$s['status']==='COMPLETED','Atividade concluída indisponível para exclusão.',409);
            $this->db->update('TrainingSession',$s['id'],['status'=>'ABANDONED','activeKey'=>null]);
            $this->db->query('DELETE FROM WorkoutCompletion WHERE sessionId=?',[$s['id']]);
            if($s['planId']&&$this->db->one('WorkoutPlan','id=?',[$s['planId']])) {
                $this->db->update('WorkoutPlan',$s['planId'],['sequenceState'=>['nextWorkoutId'=>'','processed'=>[],'cycles'=>0]]);
                $this->trainingSequence($s['planId']);
            }
            $calendarRemoved=true;
        }
        $this->db->update('SocialPost',$p['id'],['deletedAt'=>now()]);
        return ['ok'=>true,'calendarRemoved'=>$calendarRemoved];
    }
    private function socialTarget(array $d,?string $challenge=null): void {
        $group=$d['groupId']??null;$vis=$d['visibility'];
        ensure($vis!=='GROUP'||($group&&in_array($group,$this->socialContext['groups'],true)),'Entre no grupo antes de publicar.',403);
        ensure($vis==='GROUP'||!$group,'Selecione a visibilidade Grupo para publicar neste grupo.');
        if($challenge){$c=$this->db->one('FitnessChallenge','id=?',[$challenge]);ensure($c&&$vis==='GROUP'&&$c['groupId']===$group,'Desafio indisponível neste grupo.',403);}
    }
    private function socialMediaSave(string $post,array $refs,?string $session,bool $calendar=false): void {
        $seen=[];foreach($refs as $position=>$ref){$asset=$ref['assetId']??null;$photo=$ref['sessionPhotoId']??null;ensure((bool)$asset!==(bool)$photo,'Selecione uma fotografia válida.');$key=$asset??$photo;ensure(!in_array($key,$seen,true),'Fotografia repetida.');$seen[]=$key;
            if($asset){$a=$this->db->one('SocialAsset','id=? AND ownerId=?',[$asset,$this->user['id']]);$old=$calendar&&$session?$this->db->one('TrainingSessionPhoto','sessionId=? AND requestId=?',[$session,'social:'.$asset]):null;ensure($a||$old,'Fotografia indisponível',404);if($calendar&&$session){ensure($old||count($this->db->rows('TrainingSessionPhoto','sessionId=?',[$session]))<12,'Limite de fotografias no calendário.');$p=$old??$this->db->create('TrainingSessionPhoto',['sessionId'=>$session,'requestId'=>'social:'.$asset,'image'=>$a['image'],'thumbnail'=>$a['thumbnail']]);$photo=$p['id'];$asset=null;}}
            else {ensure((bool)$session,'Fotografia da atividade indisponível',404);$this->db->required('TrainingSessionPhoto','id=? AND sessionId=?',[$photo,$session]);$this->db->required('TrainingSession',"id=? AND accountId=? AND status='COMPLETED'",[$session,$this->user['id']]);}
            $this->db->create('SocialPostMedia',['postId'=>$post,'assetId'=>$asset,'sessionPhotoId'=>$photo,'position'=>$position]);
            if(isset($ref['assetId'])&&!$asset&&!$this->db->one('SocialPostMedia','assetId=?',[$ref['assetId']])&&!$this->db->one('SocialProfile','avatarAssetId=?',[$ref['assetId']]))$this->db->delete('SocialAsset',$ref['assetId']);
        }
    }
    private function socialCreate(array $body): array {
        $d=$this->validation->parse('socialSubmissionSchema',$body);$id=$this->user['id'];$old=$this->db->one('SocialPost','authorId=? AND requestId=?',[$id,$d['requestId']]);if($old)return $old;
        ensure(!$d['shareToFeed']||$this->db->one('SocialProfile','userId=?',[$id])!==null,'Ative seu perfil social para continuar.',409);$this->socialTarget($d,$d['challengeId']??null);
        ensure(empty($d['sessionId'])||empty($d['activity']),'Associe uma sessão ou registre uma atividade complementar.');$s=empty($d['sessionId'])?null:$this->db->one('TrainingSession','id=? AND accountId=?',[$d['sessionId'],$id]);
        ensure(empty($d['sessionId'])||($s&&$s['status']==='COMPLETED'),'Finalize a sessão pelos controles do treino antes de compartilhar.',409);
        if(isset($d['activity'])){$a=$d['activity'];$start=strtotime($a['startedAt']);ensure($d['modality']===$a['modality'],'Confira a modalidade da atividade.');ensure($start!==false&&$start+$a['durationSeconds']<=time(),'Não registre uma atividade futura.');if($d['saveToCalendar'])$s=$this->db->create('TrainingSession',['accountId'=>$id,'requestId'=>'social:'.$d['requestId'],'name'=>$a['name'],'modality'=>$a['modality'],'comment'=>$a['comment'],'startedAt'=>at($start),'endedAt'=>at($start+$a['durationSeconds']),'durationSeconds'=>$a['durationSeconds'],'localDate'=>$this->trainingDate(at($start)),'status'=>'COMPLETED','prescription'=>['exercises'=>[]]]);}
        ensure(!$d['saveToCalendar']||$s!==null,'Selecione uma sessão concluída ou preencha a atividade para salvar no calendário.');ensure($d['shareToFeed']||($d['saveToCalendar']&&$s),'Ative o calendário para salvar uma atividade privada.');
        ensure($d['caption']!==''||count($d['media'])>0||$s||isset($d['activity']),'Adicione uma legenda, fotografia ou atividade.');
        $p=$this->db->create('SocialPost',['authorId'=>$id,'requestId'=>$d['requestId'],'caption'=>$d['caption'],'modality'=>$s['modality']??$d['modality'],'sessionId'=>$s['id']??null,'activityName'=>$s['name']??$d['activity']['name']??'','activityDate'=>$s['localDate']??(isset($d['activity'])?$this->trainingDate($d['activity']['startedAt']):null),'visibility'=>$d['shareToFeed']?$d['visibility']:'PRIVATE','published'=>$d['shareToFeed'],'groupId'=>$d['shareToFeed']?($d['groupId']??null):null,'challengeId'=>$d['shareToFeed']?($d['challengeId']??null):null]);
        $this->socialMediaSave($p['id'],$d['media'],$s['id']??null,$d['saveToCalendar']);return $p;
    }
    private function socialEdit(string $id,array $body): array {
        $d=$this->validation->parse('socialPostEditSchema',$body);$p=$this->socialPost($id);ensure($p['authorId']===$this->user['id'],'Edite somente suas publicações.',403);$challenge=($d['groupId']??null)===$p['groupId']?$p['challengeId']:null;$this->socialTarget($d,$challenge);
        ensure(empty($d['sessionId'])||empty($d['activity']),'Associe uma sessão ou registre uma atividade.');
        $target=array_key_exists('sessionId',$d)?$d['sessionId']:$p['sessionId'];
        $s=$target?$this->db->one('TrainingSession',"id=? AND accountId=? AND status='COMPLETED'",[$target,$this->user['id']]):null;
        ensure(!$target||$s!==null,'Selecione uma sessão sua já concluída.',409);
        if($d['saveToCalendar']&&isset($d['activity'])){
            $a=$d['activity'];$start=strtotime($a['startedAt']);ensure(($d['modality']??$p['modality'])===$a['modality']&&$start!==false&&$start+$a['durationSeconds']<=time(),'Confira a modalidade e a data da atividade.');
            $request='social-edit:'.$id.':'.substr(hash('sha256',implode("\n",[$a['name'],$a['modality'],$a['startedAt'],(string)$a['durationSeconds'],$a['comment']??''])),0,24);
            $s=$this->db->one('TrainingSession','accountId=? AND requestId=?',[$this->user['id'],$request])??$this->db->create('TrainingSession',['accountId'=>$this->user['id'],'requestId'=>$request,'name'=>$a['name'],'modality'=>$a['modality'],'comment'=>$a['comment'],'startedAt'=>at($start),'endedAt'=>at($start+$a['durationSeconds']),'durationSeconds'=>$a['durationSeconds'],'localDate'=>$this->trainingDate(at($start)),'status'=>'COMPLETED','prescription'=>['exercises'=>[]]]);
        }
        ensure(!$d['saveToCalendar']||$s!==null,'Selecione uma atividade para salvar no calendário.');
        ensure(!$s||!isset($d['modality'])||$d['modality']===$s['modality'],'O tipo de atividade deve corresponder ao treino selecionado.');
        $changed=$p['sessionId']!==($s['id']??null);$modality=$s['modality']??$d['modality']??$p['modality'];
        $name=$s['name']??($changed||$modality!==$p['modality']?'':$p['activityName']);
        $refs=$d['media']??null;$oldMedia=$this->db->rows('SocialPostMedia','postId=?',[$id],'position ASC');
        ensure($d['caption']!==''||count($refs??$oldMedia)>0||$s||$name!=='','A publicação precisa de conteúdo.');
        if($refs===null&&($d['saveToCalendar']||$changed))$refs=array_map(fn($m)=>$m['assetId']?['assetId'=>$m['assetId']]:['sessionPhotoId'=>$m['sessionPhotoId']],$oldMedia);
        if($refs!==null){$refs=$this->socialMoveEditedPhotos($refs,$s['id']??null);$this->db->query('DELETE FROM SocialPostMedia WHERE postId=?',[$id]);$this->socialMediaSave($id,$refs,$s['id']??null,$d['saveToCalendar']||$changed);}
        return $this->db->update('SocialPost',$id,['caption'=>$d['caption'],'modality'=>$modality,'visibility'=>$d['visibility'],'groupId'=>$d['groupId']??null,'challengeId'=>$d['visibility']==='GROUP'?$challenge:null,'sessionId'=>$s['id']??null,'activityName'=>$name,'activityDate'=>$s['localDate']??($changed||$modality!==$p['modality']?null:$p['activityDate'])]);
    }
    private function socialMoveEditedPhotos(array $refs,?string $session): array {
        $result=[];
        foreach($refs as $ref){
            if(empty($ref['sessionPhotoId'])||!empty($ref['assetId'])){$result[]=$ref;continue;}
            $source=$this->db->required('TrainingSessionPhoto','id=?',[$ref['sessionPhotoId']]);
            $this->db->required('TrainingSession',"id=? AND accountId=? AND status='COMPLETED'",[$source['sessionId'],$this->user['id']]);
            if($source['sessionId']===$session){$result[]=$ref;continue;}
            $request='social-photo:'.$source['id'];
            if($session){
                $old=$this->db->one('TrainingSessionPhoto','sessionId=? AND requestId=?',[$session,$request]);
                ensure($old||count($this->db->rows('TrainingSessionPhoto','sessionId=?',[$session]))<12,'Limite de fotografias no calendário.');
                $copy=$old??$this->db->create('TrainingSessionPhoto',['sessionId'=>$session,'requestId'=>$request,'image'=>$source['image'],'thumbnail'=>$source['thumbnail']]);$result[]=['sessionPhotoId'=>$copy['id']];
            }else{
                $copy=$this->db->one('SocialAsset','ownerId=? AND requestId=?',[$this->user['id'],$request])??$this->db->create('SocialAsset',['ownerId'=>$this->user['id'],'requestId'=>$request,'image'=>$source['image'],'thumbnail'=>$source['thumbnail']]);$result[]=['assetId'=>$copy['id']];
            }
        }
        return $result;
    }
    private function socialAsset(array $body): array {
        $request=$body['requestId']??null;ensure(is_string($request)&&strlen($request)>=8&&strlen($request)<=100,'Identificador inválido');$bytes=[];
        foreach(['image'=>350000,'thumbnail'=>35000] as $field=>$max){$v=$body[$field]??null;ensure(is_string($v)&&strlen($v)<=$max&&str_starts_with($v,'data:image/jpeg;base64,'),'Fotografia inválida');$raw=base64_decode(substr($v,23),true);$size=$raw!==false?@getimagesizefromstring($raw):false;ensure($size&&($size['mime']??'')==='image/jpeg'&&$size[0]*$size[1]<=4000000,'Fotografia inválida');if($field==='thumbnail')ensure($size[0]<=256&&$size[1]<=256,'Miniatura muito grande');$bytes[$field]=$raw;}
        $a=$this->db->one('SocialAsset','ownerId=? AND requestId=?',[$this->user['id'],$request])??$this->db->create('SocialAsset',['ownerId'=>$this->user['id'],'requestId'=>$request,...$bytes]);return ['id'=>$a['id'],'url'=>'/api/social/assets/'.$a['id']];
    }
    private function socialCommentView(array $row,array $post,?array $author=null,?array $reactions=null): array {
        return ['id'=>$row['id'],'author'=>$author??$this->socialUsers([$row['authorId']])[$row['authorId']],'content'=>$row['content'],'createdAt'=>$row['createdAt'],'updatedAt'=>$row['updatedAt'],'mine'=>$row['authorId']===$this->user['id'],'canDelete'=>$row['authorId']===$this->user['id']||$post['authorId']===$this->user['id'],'reactions'=>$reactions??$this->socialReactions([$row['id']],true)[$row['id']]];
    }
    private function socialCommentAccess(string $id): array {
        $c=$this->db->required('SocialComment','id=? AND deletedAt IS NULL',[$id]);ensure(!in_array($c['authorId'],$this->socialContext['blocked'],true),'Comentário indisponível',404);return [$c,$this->socialPost($c['postId'])];
    }
    private function socialReact(string $table,string $key,string $id,array $body): array {
        $d=$this->validation->parse('socialReactionSchema',$body);$old=$this->db->one($table,"$key=? AND userId=?",[$id,$this->user['id']]);if($d['type']===null){if($old)$this->db->delete($table,$old['id']);}elseif($old)$this->db->update($table,$old['id'],['type'=>$d['type']]);else $this->db->create($table,[$key=>$id,'userId'=>$this->user['id'],'type'=>$d['type']]);return $this->socialReactions([$id],$key==='commentId')[$id];
    }
    private function socialReport(array $body,array $p,?string $comment=null): array {
        $d=$this->validation->parse('socialReportSchema',$body);$key=$comment?'comment:'.$comment:'post:'.$p['id'];if(!$this->db->one('SocialReport','userId=? AND targetKey=?',[$this->user['id'],$key]))$this->db->create('SocialReport',['userId'=>$this->user['id'],'postId'=>$p['id'],'commentId'=>$comment,'targetKey'=>$key,'reason'=>$d['reason']]);return ['ok'=>true];
    }
}
