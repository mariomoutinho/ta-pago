<?php
declare(strict_types=1);
namespace TaPago;

/** Paridade de domínio com shared/training-methods.ts; legado sem classificação. */
final class TrainingMethods {
    public static function performed(array $item,?string $id=null): array {
        $id=$id??$item['exerciseId'];if($id===$item['exerciseId'])return $item;
        ensure($id===($item['alternativeExerciseId']??null)&&!empty($item['alternativeExercise']),'Exercício alternativo não autorizado para esta prescrição.',409);
        ensure(empty($item['dropSet']),'A alternativa não possui cargas por etapa de drop-set. Utilize o principal ou peça uma prescrição específica.',409);
        $config=$item['alternativeConfiguration']??[];$custom=!empty($config['custom']);$load=$custom?($config['load']??null):null;
        $item['exerciseId']=$id;$item['exercise']=$item['alternativeExercise'];$item['load']=$load;$item['notes']=$config['instructions']??'';
        if($custom&&!empty($config['repetitions']))$item['repetitions']=$config['repetitions'];
        if($custom&&isset($config['durationSeconds']))$item['durationSeconds']=$config['durationSeconds'];
        if(!$item['series'])$item['series']=[['sets'=>$item['sets']??1,'repetitions'=>$item['repetitions']??'','restSeconds'=>$item['restSeconds']??null,'durationSeconds'=>$item['durationSeconds']??null]];
        foreach($item['series'] as &$row){$row['load']=$load;if($custom&&!empty($config['repetitions']))$row['repetitions']=$config['repetitions'];if($custom&&isset($config['durationSeconds'])){$row['durationSeconds']=$config['durationSeconds'];$row['durationSecondsMax']=null;}}unset($row);
        return $item;
    }
    /** Nunca realizados primeiro; depois a realização mais antiga, com desempate pela rotina. */
    public static function recommendWorkout(array $ids,array $events): ?array {
        if(!$ids)return null;$latest=[];$counts=array_fill_keys($ids,0);$seen=[];
        foreach($events as $event){$id=$event['workoutId'];if(!array_key_exists($id,$counts)||isset($seen[$event['id']]))continue;$seen[$event['id']]=true;$counts[$id]++;
            $value=['date'=>$event['completedOn'],'time'=>strtotime($event['performedAt']??$event['createdAt'])];$previous=$latest[$id]??null;
            if(!$previous||$value['date']>$previous['date']||($value['date']===$previous['date']&&$value['time']>$previous['time']))$latest[$id]=$value;
        }
        $missing=array_values(array_filter($ids,fn($id)=>!isset($latest[$id])));$next=$missing[0]??$ids[0];
        if(!$missing)foreach($ids as $id)if($latest[$id]['date']<$latest[$next]['date']||($latest[$id]['date']===$latest[$next]['date']&&$latest[$id]['time']<$latest[$next]['time']))$next=$id;
        return ['workoutId'=>$next,'cycles'=>min($counts)];
    }
    public static function undoBiset(array $members,array $progress,array $command,string $anchor): array {
        $explicit=count($members)===2;$legacy=$explicit;$together=true;
        foreach($members as $member){
            ensure(!empty($member['groupId'])&&$member['groupId']===$members[0]['groupId']&&($member['stage']??'main')==='main','Desfazer conjunto disponível somente para bi-set.',409);
            $explicit=$explicit&&($member['combination']['method']??null)==='bi-set';$legacy=$legacy&&empty($member['combination']);$together=$together&&($member['groupCompletionMode']??null)!=='individual';
        }
        ensure($command['action']==='undo'&&($explicit||($legacy&&$together)),'Desfazer conjunto disponível somente para bi-set.',409);
        foreach($progress as $id=>$value)ensure(empty($value['pending'])||in_array($id,array_column($members,'id'),true),'Encerre o descanso antes de desfazer.',409);
        $versions=array_column($command['undoGroup']??[],'version','id');ensure(count($versions)===count($members),'Progresso atualizado. Atualize o treino.',409);
        foreach($members as $member)ensure(isset($versions[$member['id']])&&$versions[$member['id']]===($progress[$member['id']]['version']??0),'Progresso atualizado. Atualize o treino.',409);
        $counts=array_map(fn($member)=>array_sum($progress[$member['id']]['pending']['next']??$progress[$member['id']]['completedSets']??[]),$members);$maximum=max($counts);ensure($maximum>0,'Nenhuma série confirmada para desfazer.',409);$changed=[];
        foreach(array_reverse($members) as $member){$id=$member['id'];if(array_sum($progress[$id]['pending']['next']??$progress[$id]['completedSets']??[])!==$maximum)continue;
            $value=$progress[$id];
            if(!empty($value['pending']))$value['pending']=null;
            else {$row=null;foreach($value['completedSets'] as $r=>$count)if($count>0)$row=$r;
                $value['completedSets'][$row]--;if(isset($value['loadSamples'][$row]))array_pop($value['loadSamples'][$row]);if(isset($value['repetitionSamples'][$row]))array_pop($value['repetitionSamples'][$row]);if(isset($value['executionSamples'][$row]))array_pop($value['executionSamples'][$row]);}
            $value['version']++;$value['lastOperation']=$command['operationId'];$progress[$id]=$value;$changed[]=$id;
        }
        ensure(in_array($anchor,$changed,true),'Selecione a última série do bi-set.',409);return $progress;
    }
    public static function sets(array $item): int { return $item['series'] ? (int)array_sum(array_column($item['series'],'sets')) : ($item['sets']??1); }
    public static function validate(array $items): void {
        $groups=[];
        foreach($items as $item){
            $config=$item['combination']??null;$drop=$item['dropSet']??null;
            if(!empty($item['groupId']))$groups[$item['groupId']][]=$item;
            ensure(!$config||!empty($item['groupId']),'A configuração exige um grupo.');
            ensure(empty($item['groupCompletionMode'])||!empty($item['groupId']),'A marcação exige um grupo.');
            if($config)ensure(!empty($item['series'])||!empty($item['repetitions'])||isset($item['durationSeconds']),'Preencha a prescrição de todos os exercícios.');
            ensure(!$drop||empty($item['groupId']),'Drop-set exige exercício individual.');
            if($drop){
                ensure(self::sets($item)>=1,'Drop-set exige pelo menos uma série.');
                $previous=null;
                foreach($drop['stages'] as $stage){
                    ensure($previous===null||$stage['load']<$previous,'Cada etapa deve reduzir a carga.');
                    if($previous!==null&&isset($stage['reductionPercent']))ensure(abs($stage['load']-$previous*(1-$stage['reductionPercent']/100))<=0.011,'Percentual incompatível com a carga.');
                    $previous=$stage['load'];
                }
            }
        }
        foreach($groups as $members){
            foreach($members as $item)ensure(($item['groupCompletionMode']??null)===($members[0]['groupCompletionMode']??null),'A marcação deve ser a mesma em todos os exercícios do grupo.');
            foreach($members as $item)ensure(($item['stage']??'main')===($members[0]['stage']??'main'),'Todos os exercícios da combinação devem pertencer à mesma etapa.');
            $config=null;foreach($members as $item)if(!empty($item['combination'])){$config=$item['combination'];break;}
            if(!$config)continue;
            $method=$config['method'];$count=count($members);
            ensure($method==='bi-set'?$count===2:($method==='tri-set'?$count===3:$count>=($method==='free'?2:3)),'Quantidade incompatível com o método.');
            ensure(in_array($method,['circuit','free'],true)||$config['internalRestSeconds']===0,'Bi-set e tri-set não têm intervalo interno.');
            foreach($members as $item){ensure(($item['combination']??null)===$config,'Configuração inconsistente no grupo.');ensure($method==='free'||self::sets($item)===$config['sets'],'Revise a quantidade de séries dos membros.');}
        }
    }
    public static function policy(array $items,array $item,array $progress): ?array {
        $config=$item['combination']??null;if(empty($item['groupId']))return null;
        $members=array_values(array_filter($items,fn($other)=>($other['groupId']??null)===$item['groupId']));
        if(count($members)<2)return null;
        $counts=array_map(fn($other)=>array_sum($progress[$other['id']]['completedSets']??[]),$members);
        if(!$config||$config['method']==='free'){
            $pending=array_keys(array_filter($members,fn($other)=>array_sum($progress[$other['id']]['completedSets']??[])<self::sets($other)));
            $minimum=$pending?min(array_map(fn($index)=>$counts[$index],$pending)):0;
            $round=array_values(array_filter($pending,fn($index)=>$counts[$index]===$minimum));
            $index=array_search($item['id'],array_column($members,'id'),true);$hasNext=false;
            foreach($members as $i=>$other)if($counts[$i]+($i===$index?1:0)<self::sets($other))$hasNext=true;
            $last=$members[count($members)-1];$rows=$last['series']?:[['sets'=>$last['sets']??1,'restSeconds'=>$last['restSeconds']??0]];$offset=0;$rest=0;
            foreach($rows as $row){$offset+=$row['sets'];$rest=$config['restSeconds']??$row['restSeconds']??$last['restSeconds']??0;if($counts[$index]<$offset)break;}
            return ['allowed'=>$round&&$index===$round[0],'restSeconds'=>$round&&$index===$round[count($round)-1]?($hasNext?$rest:0):($config['internalRestSeconds']??0)];
        }
        $minimum=min($counts);$active=array_search($minimum,$counts,true);$index=array_search($item['id'],array_column($members,'id'),true);$count=$counts[$index];
        return ['allowed'=>$index===$active&&$count<$config['sets'],'restSeconds'=>$index<count($members)-1?$config['internalRestSeconds']:($count+1<$config['sets']?$config['restSeconds']:0)];
    }
}
