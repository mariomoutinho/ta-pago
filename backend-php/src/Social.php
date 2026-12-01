<?php
declare(strict_types=1);
namespace TaPago;

trait Social {
    use SocialAccess,SocialPosts,SocialCommunity;
    private function socialRoute(string $method,string $path,array $body): mixed {
        $path=substr($path,7);$this->socialInit();$id=$this->user['id'];
        if(!in_array($method,['GET','HEAD'],true)){$this->rate('social:'.$id,90,60);$this->db->query('SELECT id FROM User WHERE id=? FOR UPDATE',[$id]);}
        [$handled,$result]=$this->socialCommunity($method,$path,$body);if($handled)return $result;
        if($path==='/assets'&&$method==='POST')return $this->socialAsset($body);
        if($method==='GET'&&preg_match('~^/(assets|media)/([^/]+)$~D',$path,$m)){
            if($m[1]==='assets')$photo=$this->db->required('SocialAsset','id=? AND ownerId=?',[$m[2],$id]);
            else {$m=$this->db->required('SocialPostMedia','id=?',[$m[2]]);$this->socialPost($m['postId']);$photo=$m['assetId']?$this->db->required('SocialAsset','id=?',[$m['assetId']]):$this->db->required('TrainingSessionPhoto','id=?',[$m['sessionPhotoId']]);}
            return new PrivateSessionImage($photo[($_GET['thumbnail']??'')==='1'?'thumbnail':'image']);
        }
        if($method==='GET'&&preg_match('~^/users/([^/]+)/avatar$~D',$path,$m)){$full=($_GET['full']??'')==='1';ensure(!in_array($m[1],$this->socialContext['blocked'],true)&&(!$full||$m[1]===$id),'Fotografia indisponível',404);$p=$this->db->required('SocialProfile','userId=?',[$m[1]]);$a=$this->db->required('SocialAsset','id=? AND ownerId=?',[$p['avatarAssetId'],$m[1]]);return new PrivateSessionImage($full?$a['image']:$a['thumbnail']);}
        if($path==='/sessions'&&$method==='GET'){$rows=$this->db->query("SELECT id,workoutId,planId,name,modality,localDate,status FROM TrainingSession WHERE accountId=? AND status<>'ABANDONED' ORDER BY localDate DESC,startedAt DESC LIMIT 80",[$id])->fetchAll(\PDO::FETCH_ASSOC);$args=[];$where=$this->socialIn('sessionId',array_column($rows,'id'),$args);$photos=$this->db->query("SELECT id,sessionId FROM TrainingSessionPhoto WHERE $where ORDER BY createdAt",$args)->fetchAll(\PDO::FETCH_ASSOC);return array_map(fn($s)=>[...$s,'photos'=>array_values(array_map(fn($p)=>['id'=>$p['id'],'url'=>'/api/me/session-photos/'.$p['id'].'?thumbnail=1'],array_filter($photos,fn($p)=>$p['sessionId']===$s['id'])))],$rows);}
        if($path==='/feed'&&$method==='GET')return $this->socialFeed();
        if($path==='/posts'&&$method==='POST'){$p=$this->socialCreate($body);return $p['published']?$this->socialSerialize([$p])[0]:['id'=>$p['id'],'sessionId'=>$p['sessionId'],'published'=>false];}
        if(preg_match('~^/posts/([^/]+)(?:/(reaction|reactions|comments|hide|report))?$~D',$path,$m)){
            $p=$this->socialPost($m[1]);$action=$m[2]??'';
            if($action===''&&$method==='GET')return $this->socialSerialize([$p])[0];
            if($action===''&&$method==='PUT')return $this->socialSerialize([$this->socialEdit($p['id'],$body)])[0];
            if($action===''&&$method==='DELETE'){ensure(($body['confirm']??false)===true,'Confirme a exclusão.');ensure($p['authorId']===$id,'Publicação indisponível',404);$this->db->update('SocialPost',$p['id'],['deletedAt'=>now()]);return ['ok'=>true];}
            if($action==='reaction'&&$method==='PUT'){$out=$this->socialReact('SocialPostReaction','postId',$p['id'],$body);if($body['type'])$this->socialNotify($p['authorId'],'POST_REACTION',$p['id'],$this->user['name'].' reagiu à sua publicação.',$p['id']);return $out;}
            if($action==='reactions'&&$method==='GET'){$args=[$p['id']];$where=$this->socialIn('userId',$this->socialContext['blocked'],$args,true);$cursor=$this->socialCursor($args);$rows=$this->db->rows('SocialPostReaction',"postId=? AND $where AND $cursor",$args,'createdAt DESC,id DESC LIMIT 31');$page=$this->socialPage($rows,30);$users=$this->socialUsers(array_column($page['items'],'userId'));$page['items']=array_map(fn($r)=>[...$users[$r['userId']],'type'=>$r['type']],$page['items']);return $page;}
            if($action==='hide'&&$method==='POST'){if(!$this->db->one('SocialHiddenPost','postId=? AND userId=?',[$p['id'],$id]))$this->db->create('SocialHiddenPost',['postId'=>$p['id'],'userId'=>$id]);return ['ok'=>true];}
            if($action==='report'&&$method==='POST')return $this->socialReport($body,$p);
            if($action==='comments'&&$method==='GET'){$args=[$p['id']];$where=$this->socialIn('authorId',$this->socialContext['blocked'],$args,true);$cursor=$this->socialCursor($args,true);$page=$this->socialPage($this->db->rows('SocialComment',"postId=? AND deletedAt IS NULL AND $where AND $cursor",$args,'createdAt ASC,id ASC LIMIT 21'),20);$users=$this->socialUsers(array_column($page['items'],'authorId'));$reactions=$this->socialReactions(array_column($page['items'],'id'),true);$page['items']=array_map(fn($c)=>$this->socialCommentView($c,$p,$users[$c['authorId']],$reactions[$c['id']]),$page['items']);return $page;}
            if($action==='comments'&&$method==='POST'){$d=$this->validation->parse('socialCommentSchema',$body);$c=$this->db->one('SocialComment','authorId=? AND requestId=?',[$id,$d['requestId']])??$this->db->create('SocialComment',['authorId'=>$id,'postId'=>$p['id'],...$d]);ensure($c['postId']===$p['id']&&!$c['deletedAt'],'Identificador de comentário já utilizado.',409);$this->socialNotify($p['authorId'],'COMMENT',$c['id'],$this->user['name'].' comentou sua publicação.',$p['id']);return $this->socialCommentView($c,$p);}
        }
        if(preg_match('~^/comments/([^/]+)(?:/(reaction|report))?$~D',$path,$m)){[$c,$p]=$this->socialCommentAccess($m[1]);$action=$m[2]??'';
            if($action===''&&$method==='PUT'){$d=$this->validation->parse('socialCommentEditSchema',$body);ensure($c['authorId']===$id,'Edite somente seus comentários.',403);$this->db->update('SocialComment',$c['id'],$d);return ['ok'=>true];}
            if($action===''&&$method==='DELETE'){ensure(($body['confirm']??false)===true,'Confirme a exclusão.');ensure($c['authorId']===$id||$p['authorId']===$id,'Comentário indisponível',403);$this->db->update('SocialComment',$c['id'],['deletedAt'=>now()]);return ['ok'=>true];}
            if($action==='report'&&$method==='POST')return $this->socialReport($body,$p,$c['id']);
            if($action==='reaction'&&$method==='PUT'){$out=$this->socialReact('SocialCommentReaction','commentId',$c['id'],$body);if($body['type'])$this->socialNotify($c['authorId'],'COMMENT_REACTION',$c['id'],$this->user['name'].' reagiu ao seu comentário.',$p['id']);return $out;}
        }throw new HttpError(404,'Recurso não encontrado');
    }
    private function socialFeed(): array {
        $scope=$_GET['scope']??'friends';$id=$_GET['id']??null;$challenge=$_GET['challengeId']??null;ensure(in_array($scope,['friends','discover','group','user'],true),'Feed inválido');$ctx=$this->socialContext;
        ensure($scope!=='group'||(is_string($id)&&in_array($id,$ctx['groups'],true)),'Conteúdo indisponível',404);ensure($scope!=='user'||(is_string($id)&&!in_array($id,$ctx['blocked'],true)),'Conteúdo indisponível',404);
        $args=[];$where=$this->socialVisible($args);
        if($scope==='friends'){$args[]=$ctx['viewer'];$friends=$this->socialIn('p.authorId',$ctx['friends'],$args);$where.=" AND ((p.authorId=? AND p.visibility<>'GROUP') OR ($friends AND p.visibility IN ('FRIENDS','PUBLIC')))";}elseif($scope==='discover')$where.=" AND p.visibility='PUBLIC'";elseif($scope==='group'){$where.=" AND p.groupId=? AND p.visibility='GROUP'";$args[]=$id;}else {$where.=' AND p.authorId=?';$args[]=$id;}
        if($challenge){ensure(is_string($challenge)&&$scope==='group'&&$this->db->one('FitnessChallenge','id=? AND groupId=?',[$challenge,$id])!==null,'Desafio indisponível',404);$where.=' AND p.challengeId=?';$args[]=$challenge;}
        $cursor=$this->socialCursor($args);$cursor=preg_replace('/\b(createdAt|id)\b/','p.$1',$cursor);$args[]=$ctx['viewer'];$rows=$this->db->query("SELECT p.* FROM SocialPost p WHERE $where AND $cursor AND NOT EXISTS(SELECT 1 FROM SocialHiddenPost h WHERE h.postId=p.id AND h.userId=?) ORDER BY p.createdAt DESC,p.id DESC LIMIT 13",$args)->fetchAll(\PDO::FETCH_ASSOC);
        $page=$this->socialPage($rows,12);$page['items']=$this->socialSerialize($page['items']);return $page;
    }
}
