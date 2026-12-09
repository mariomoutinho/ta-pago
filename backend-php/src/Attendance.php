<?php
declare(strict_types=1);
namespace TaPago;

/** Agregação em lote das fichas previamente autorizadas, compartilhada pelos dois dashboards. */
function studentAttendanceCalendars(Db $db,array $students,string $month,string $today): array {
 ensure(preg_match('/^[1-9]\d{3}-(0[1-9]|1[0-2])$/D',$month)===1,'Mês inválido');
 $start=$month.'-01';$end=min((new \DateTimeImmutable($start))->format('Y-m-t'),$today);$since=(new \DateTimeImmutable($today))->modify('-27 days')->format('Y-m-d');
 $accounts=[];$manual=[];foreach($students as $s){if($s['linkStatus']==='active'&&$s['accountId'])$accounts[]=$s['accountId'];else $manual[]=$s['id'];}$accounts=array_values(array_unique($accounts));
 $marks=fn($values)=>implode(',',array_fill(0,count($values),'?'));
 $window=fn($column)=>"(($column>=? AND $column<=?) OR ($column>=? AND $column<=?))";$periods=[$start,$end,$since,$today];
 $query=fn($sql,$values)=>$db->query($sql,$values)->fetchAll(\PDO::FETCH_ASSOC);
 $owners=[];if($accounts)$owners[]='s.accountId IN ('.$marks($accounts).')';if($manual)$owners[]='s.id IN ('.$marks($manual).')';
 $legacyBase=' FROM WorkoutCompletion c JOIN Workout w ON w.id=c.workoutId JOIN WorkoutPlan p ON p.id=w.planId JOIN Student s ON s.id=p.studentId WHERE ('.($owners?implode(' OR ',$owners):'0=1').') AND c.sessionId IS NULL';
 $manualBase=" FROM TrackingRecord WHERE studentId IN (".$marks($manual).") AND kind='training' AND CAST(JSON_UNQUOTE(JSON_EXTRACT(data,'$.status')) AS BINARY)='realizado'";
 $sessionDays=$accounts?$query("SELECT accountId,localDate AS date,COUNT(*) AS count FROM TrainingSession WHERE accountId IN (".$marks($accounts).") AND status='COMPLETED' AND ".$window('localDate').' GROUP BY accountId,localDate',[...$accounts,...$periods]):[];
 $sessionLast=$accounts?$query("SELECT accountId,MAX(localDate) AS lastDate FROM TrainingSession WHERE accountId IN (".$marks($accounts).") AND status='COMPLETED' AND localDate<=? GROUP BY accountId",[...$accounts,$today]):[];
 $legacyDays=$students?$query('SELECT s.id AS studentId,s.accountId,c.completedOn AS date,COUNT(*) AS count'.$legacyBase.' AND '.$window('c.completedOn').' GROUP BY s.id,s.accountId,c.completedOn',[...$accounts,...$manual,...$periods]):[];
 $legacyLast=$students?$query('SELECT s.id AS studentId,s.accountId,MAX(c.completedOn) AS lastDate'.$legacyBase.' AND c.completedOn<=? GROUP BY s.id,s.accountId',[...$accounts,...$manual,$today]):[];
 $manualDays=$manual?$query('SELECT studentId,date,COUNT(*) AS count'.$manualBase.' AND '.$window('date').' GROUP BY studentId,date',[...$manual,...$periods]):[];
 $manualLast=$manual?$query('SELECT studentId,MAX(date) AS lastDate'.$manualBase.' AND date<=? GROUP BY studentId',[...$manual,$today]):[];
 $dates=[];$last=[];
 $add=function($key,$row)use(&$dates,&$last){if(isset($row['date']))$dates[$key][$row['date']]=($dates[$key][$row['date']]??0)+(int)$row['count'];if(!empty($row['lastDate'])&&$row['lastDate']>($last[$key]??''))$last[$key]=$row['lastDate'];};
 foreach([...$sessionDays,...$sessionLast] as $row)$add('account:'.$row['accountId'],$row);
 foreach([...$legacyDays,...$legacyLast] as $row){$add('student:'.$row['studentId'],$row);if($row['accountId'])$add('account:'.$row['accountId'],$row);}
 foreach([...$manualDays,...$manualLast] as $row)$add('student:'.$row['studentId'],$row);
 $result=[];foreach($students as $s){$account=$s['linkStatus']==='active'?$s['accountId']:null;$key=$account?'account:'.$account:'student:'.$s['id'];$days=[];$recent=0;$total=0;$all=$dates[$key]??[];ksort($all);
  foreach($all as $date=>$count){if($date>=$since&&$date<=$today)$recent+=$count;if($date>=$start&&$date<=$end){$days[]=['date'=>$date,'count'=>$count];$total+=$count;}}
  $result[$s['id']]=['month'=>$month,'days'=>$days,'total'=>$total,'overview'=>['asOf'=>$today,'since'=>$since,'completedLast28Days'=>$recent,'weeklyAverage'=>$recent/4,'lastDate'=>$last[$key]??null,'source'=>$account?'sessions':'manual']];
 }return $result;
}
