<?php
declare(strict_types=1);
namespace TaPago;

/** Autorização única para feed, comentários, notificações e bytes de mídia. */
trait SocialAccess {
    private array $socialContext=[];
    private function socialInit(): void {
        $id=$this->user['id'];
        $blocks=$this->db->query('SELECT blockerId,blockedId FROM SocialBlock WHERE blockerId=? OR blockedId=?',[$id,$id])->fetchAll(\PDO::FETCH_ASSOC);
        $blocked=array_values(array_unique(array_map(fn($b)=>$b['blockerId']===$id?$b['blockedId']:$b['blockerId'],$blocks)));
        $friends=$this->db->query("SELECT requesterId,recipientId FROM Friendship WHERE status='ACCEPTED' AND (requesterId=? OR recipientId=?)",[$id,$id])->fetchAll(\PDO::FETCH_ASSOC);
        $friends=array_values(array_diff(array_map(fn($f)=>$f['requesterId']===$id?$f['recipientId']:$f['requesterId'],$friends),$blocked));
        $groups=$this->db->query("SELECT g.id FROM FitnessGroup g WHERE g.ownerId=? OR (EXISTS(SELECT 1 FROM FitnessGroupMember m WHERE m.groupId=g.id AND m.accountId=?) AND EXISTS(SELECT 1 FROM Student s WHERE s.accountId=? AND s.personalId=g.ownerId AND s.linkStatus='active'))",[$id,$id,$id])->fetchAll(\PDO::FETCH_COLUMN);
        $this->socialContext=['viewer'=>$id,'blocked'=>$blocked,'friends'=>$friends,'groups'=>$groups];
    }
    private function socialIn(string $column,array $ids,array &$args,bool $negate=false): string {
        if(!$ids)return $negate?'1=1':'1=0';
        array_push($args,...$ids);return "$column ".($negate?'NOT IN':'IN').' ('.implode(',',array_fill(0,count($ids),'?')).')';
    }
    private function socialVisible(array &$args,string $alias='p'): string {
        $c=$this->socialContext;$blocked=$this->socialIn("$alias.authorId",$c['blocked'],$args,true);$args[]=$c['viewer'];
        $friends=$this->socialIn("$alias.authorId",$c['friends'],$args);$groups=$this->socialIn("$alias.groupId",$c['groups'],$args);
        return "$alias.deletedAt IS NULL AND $alias.published=1 AND $blocked AND (($alias.authorId=? AND $alias.visibility<>'GROUP') OR $alias.visibility='PUBLIC' OR ($alias.visibility='FRIENDS' AND $friends) OR ($alias.visibility='GROUP' AND $groups))";
    }
    private function socialPost(string $id): array {
        $args=[];$visible=$this->socialVisible($args);$args[]=$id;$p=$this->db->query("SELECT p.* FROM SocialPost p WHERE $visible AND p.id=?",$args)->fetch(\PDO::FETCH_ASSOC);
        ensure((bool)$p,'Publicação indisponível',404);return $this->db->decode('SocialPost',$p);
    }
    private function socialUsers(array $ids): array {
        if(!$ids)return [];$args=[];$where=$this->socialIn('u.id',array_unique($ids),$args);
        $rows=$this->db->query("SELECT u.id,u.name,s.bio,s.demo,s.avatarAssetId FROM User u LEFT JOIN SocialProfile s ON s.userId=u.id WHERE $where",$args)->fetchAll(\PDO::FETCH_ASSOC);$out=[];
        foreach($rows as $u)$out[$u['id']]=['id'=>$u['id'],'name'=>$u['name'],'bio'=>$u['bio']??'','demo'=>(bool)$u['demo'],'avatarUrl'=>$u['avatarAssetId']?'/api/social/users/'.$u['id'].'/avatar?v='.rawurlencode($u['avatarAssetId']):null];return $out;
    }
    private function socialCursor(array &$args,bool $asc=false): string {
        $cursor=$_GET['cursor']??null;if(!$cursor)return '1=1';ensure(is_string($cursor)&&strlen($cursor)<=500,'Página inválida');
        $raw=json_decode(base64_decode(strtr($cursor,'-_','+/'),true)?:'',true);ensure(is_array($raw)&&is_string($raw['createdAt']??null)&&strtotime($raw['createdAt'])!==false&&is_string($raw['id']??null)&&strlen($raw['id'])<=100,'Página inválida');
        array_push($args,$raw['createdAt'],$raw['createdAt'],$raw['id']);$op=$asc?'>':'<';return "(createdAt $op ? OR (createdAt=? AND id $op ?))";
    }
    private function socialPage(array $rows,int $size): array {
        $more=count($rows)>$size;$rows=array_slice($rows,0,$size);$last=$rows?end($rows):null;
        return ['items'=>$rows,'nextCursor'=>$more?rtrim(strtr(base64_encode(encode(['createdAt'=>$last['createdAt'],'id'=>$last['id']])),'+/','-_'),'='):null];
    }
    private function socialReactions(array $ids,bool $comment=false): array {
        if(!$ids)return [];$table=$comment?'SocialCommentReaction':'SocialPostReaction';$key=$comment?'commentId':'postId';$args=[];$where=$this->socialIn($key,$ids,$args).' AND '.$this->socialIn('userId',$this->socialContext['blocked'],$args,true);
        $counts=$this->db->query("SELECT $key,type,COUNT(*) AS n FROM $table WHERE $where GROUP BY $key,type",$args)->fetchAll(\PDO::FETCH_ASSOC);
        $mine=$this->db->query("SELECT $key,type FROM $table WHERE $where AND userId=?",[...$args,$this->user['id']])->fetchAll(\PDO::FETCH_KEY_PAIR);
        $rows=$this->db->query("SELECT * FROM (SELECT $key,userId,type,ROW_NUMBER() OVER(PARTITION BY $key ORDER BY createdAt DESC,id DESC) AS rn FROM $table WHERE $where) recent WHERE rn<=3",$args)->fetchAll(\PDO::FETCH_ASSOC);
        $users=$this->socialUsers(array_column($rows,'userId'));$result=[];foreach($ids as $id)$result[$id]=['total'=>0,'mine'=>$mine[$id]??null,'summary'=>[],'users'=>[]];
        foreach($counts as $r){$id=$r[$key];$result[$id]['total']+=(int)$r['n'];$result[$id]['summary'][]=['type'=>$r['type'],'count'=>(int)$r['n']];}
        foreach($rows as $r)$result[$r[$key]]['users'][]=[...$users[$r['userId']],'type'=>$r['type']];return $result;
    }
    private function socialSerialize(array $rows): array {
        if(!$rows)return [];$ids=array_column($rows,'id');$users=$this->socialUsers(array_column($rows,'authorId'));$args=[];$where=$this->socialIn('postId',$ids,$args);
        $media=$this->db->rows('SocialPostMedia',$where,$args,'position ASC');$reaction=$this->socialReactions($ids);$args=[];$where=$this->socialIn('postId',$ids,$args).' AND '.$this->socialIn('authorId',$this->socialContext['blocked'],$args,true);
        $comments=$this->db->query("SELECT postId,COUNT(*) AS n FROM SocialComment WHERE $where AND deletedAt IS NULL GROUP BY postId",$args)->fetchAll(\PDO::FETCH_KEY_PAIR);
        return array_map(function($p)use($users,$media,$reaction,$comments){$mine=$p['authorId']===$this->user['id'];$out=array_intersect_key($p,array_flip(['id','caption','modality','activityName','activityDate','sessionId','groupId','challengeId','visibility','createdAt','updatedAt']));return [...$out,'mine'=>$mine,'demo'=>(bool)$p['demo'],'author'=>$users[$p['authorId']],'media'=>array_values(array_map(fn($m)=>['id'=>$m['id'],'url'=>'/api/social/media/'.$m['id'],'thumbnail'=>'/api/social/media/'.$m['id'].'?thumbnail=1',...($mine?['assetId'=>$m['assetId'],'sessionPhotoId'=>$m['sessionPhotoId']]:[])],array_filter($media,fn($m)=>$m['postId']===$p['id']))),'reactions'=>$reaction[$p['id']],'commentCount'=>(int)($comments[$p['id']]??0)];},$rows);
    }
    private function socialNotify(string $recipient,string $kind,string $target,string $content,?string $postId=null): void {
        $actor=$this->user['id'];if($actor===$recipient||in_array($recipient,$this->socialContext['blocked'],true)||!$this->db->one('SocialProfile','userId=? AND notificationsEnabled=1',[$recipient]))return;
        $key="$kind:$target:$actor";if(!$this->db->one('SocialNotification','eventKey=?',[$key]))$this->db->create('SocialNotification',['recipientId'=>$recipient,'actorId'=>$actor,'eventKey'=>$key,'kind'=>$kind,'content'=>$content,'postId'=>$postId]);
    }
}
