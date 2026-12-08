<?php
declare(strict_types=1);
require dirname(__DIR__).'/src/Core.php';
require dirname(__DIR__).'/src/TrainingMethods.php';
use TaPago\TrainingMethods;
$config=['method'=>'bi-set','name'=>'A','sets'=>3,'restSeconds'=>60,'internalRestSeconds'=>0];
$items=array_map(fn($id)=>['id'=>$id,'groupId'=>'pair','series'=>[['sets'=>3,'repetitions'=>'10']],'combination'=>$config],['a','b']);
TrainingMethods::validate($items);
$individual=array_map(fn($item)=>array_merge($item,['combination'=>null,'groupCompletionMode'=>'individual']),$items);
TrainingMethods::validate($individual);
try{TrainingMethods::validate([$individual[0],array_merge($individual[1],['groupCompletionMode'=>'together'])]);throw new RuntimeException('Marcação inconsistente aceita');}catch(TaPago\HttpError){}
$progress=[];$rests=0;
for($series=0;$series<3;$series++)foreach($items as $index=>$item){
    $policy=TrainingMethods::policy($items,$item,$progress);
    if(!$policy['allowed'])throw new RuntimeException('Ordem inválida');
    if($policy['restSeconds'])$rests++;
    if($policy['restSeconds']!==($index===1&&$series<2?60:0))throw new RuntimeException('Descanso inválido');
    $progress[$item['id']]['completedSets']=[$series+1];
}
if($rests!==2)throw new RuntimeException('Descanso redundante');
$legacy=array_map(function($item){unset($item['combination']);$item['series'][0]['restSeconds']=75;return $item;},$items);
$progress=[];$rests=0;
for($round=0;$round<3;$round++)foreach($legacy as $index=>$item){
    $policy=TrainingMethods::policy($legacy,$item,$progress);
    if(!$policy['allowed']||$policy['restSeconds']!==($index===1&&$round<2?75:0))throw new RuntimeException('Descanso do grupo existente inválido');
    if($policy['restSeconds'])$rests++;
    $progress[$item['id']]['completedSets']=[$round+1];
}
if($rests!==2)throw new RuntimeException('Descanso duplicado no grupo existente');
foreach([
    [$items[0]],
    [$items[0],array_merge($items[1],['combination'=>null])],
    [array_merge($items[0],['groupId'=>null])],
    [['id'=>'drop','series'=>[],'dropSet'=>['stages'=>[['load'=>20],['load'=>25]]]]],
] as $invalid){try{TrainingMethods::validate($invalid);throw new RuntimeException('Método inválido aceito');}catch(TaPago\HttpError){}}
echo "Métodos PHP: ordem, intervalos, legado e validações aprovados.\n";
