<?php
declare(strict_types=1);
require dirname(__DIR__).'/bootstrap.php';
if(PHP_SAPI!=='cli')exit(1);
$config=tapagoConfig();
if(!preg_match('/dbname=tapago_test_[a-f0-9]+(?:;|$)/',$config['dsn']))throw new RuntimeException('Somente banco sintético');
$db=tapagoDb($config);
$before=$db->query('SELECT id,ownerId,folderId,name,exercises,revision FROM WorkoutTemplate ORDER BY id')->fetchAll(PDO::FETCH_ASSOC);
$plans=$db->query('SELECT id,workoutId,exerciseId,series FROM WorkoutExercise ORDER BY id')->fetchAll(PDO::FETCH_ASSOC);
if(!$before||!$plans)throw new RuntimeException('Ensaio exige modelos e prescrições');
$db->query('ALTER TABLE WorkoutTemplate DROP COLUMN position');
$db->pdo->exec(file_get_contents(dirname(__DIR__).'/migrations/20261207_catalog_order.sql'));
if($before!==$db->query('SELECT id,ownerId,folderId,name,exercises,revision FROM WorkoutTemplate ORDER BY id')->fetchAll(PDO::FETCH_ASSOC))throw new RuntimeException('Modelos alterados pela migração');
if($plans!==$db->query('SELECT id,workoutId,exerciseId,series FROM WorkoutExercise ORDER BY id')->fetchAll(PDO::FETCH_ASSOC))throw new RuntimeException('Prescrições alteradas pela migração');
echo "Migração de ordem manual preservou modelos e prescrições existentes.\n";
