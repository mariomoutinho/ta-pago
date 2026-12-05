<?php
declare(strict_types=1);
require dirname(__DIR__).'/src/Core.php';
require dirname(__DIR__).'/src/Workouts.php';
final class SeriesDurationContract {
    use \TaPago\Workouts;
    public function validate(array $rows): array {
        $parsed=(new \TaPago\Validation())->parse('seriesSchema',$rows);
        $this->series($parsed);
        return $parsed;
    }
}
$validator=new SeriesDurationContract();
$row=['type'=>'repetitions-time','sets'=>3,'repetitions'=>'1','durationSeconds'=>30,'durationSecondsMax'=>45];
$saved=$validator->validate([$row]);
if($saved[0]['durationSeconds']!==30||$saved[0]['durationSecondsMax']!==45)throw new RuntimeException('Faixa não preservada');
foreach([
    array_merge($row,['durationSeconds'=>45,'durationSecondsMax'=>30]),
    array_merge($row,['durationSeconds'=>null]),
    array_merge($row,['durationSecondsMax'=>45.5]),
    array_merge($row,['durationSecondsMax'=>1000001]),
] as $invalid){
    try{$validator->validate([$invalid]);throw new RuntimeException('Faixa inválida aceita');}
    catch(\TaPago\HttpError){}
}
unset($row['durationSecondsMax']);
if($validator->validate([$row])[0]['durationSeconds']!==30)throw new RuntimeException('Tempo fixo incompatível');
echo "Faixas de tempo PHP: limites preservados, valores inválidos recusados e tempo fixo compatível.\n";
