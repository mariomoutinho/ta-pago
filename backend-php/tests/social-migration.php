<?php
declare(strict_types=1);
require dirname(__DIR__).'/bootstrap.php';
$config=tapagoConfig();if(!preg_match('/dbname=tapago_test_social_[a-f0-9]+(?:;|$)/',$config['dsn']))throw new RuntimeException('Somente banco novo e sintético social');$db=tapagoDb($config);
foreach(['User','SocialPost'] as $table)if((int)$db->query("SELECT COUNT(*) FROM `$table`")->fetchColumn())throw new RuntimeException('Ensaio exige banco sintético vazio');
$db->create('User',['id'=>'migration-teacher','name'=>'Professor sintético','email'=>'migration@example.test','passwordHash'=>'disabled-test']);$db->create('FitnessGroup',['id'=>'migration-group','ownerId'=>'migration-teacher','name'=>'Grupo preservado','inviteCode'=>'migration-test']);$db->create('FitnessChallenge',['id'=>'migration-challenge','groupId'=>'migration-group','title'=>'Desafio preservado','startsAt'=>'2026-01-01','endsAt'=>'2026-12-31','goal'=>12]);
$before=$db->query('SELECT id,name,email,passwordHash FROM User ORDER BY id')->fetchAll(PDO::FETCH_ASSOC);$groups=$db->rows('FitnessGroup');
foreach(['SocialNotification','SocialReport','SocialHiddenPost','SocialCommentReaction','SocialComment','SocialPostReaction','SocialPostMedia','SocialPost','Friendship','SocialBlock','SocialProfile','SocialAsset'] as $table)$db->query("DROP TABLE `$table`");
$db->query('ALTER TABLE FitnessChallenge DROP COLUMN metric');$db->pdo->exec(file_get_contents(dirname(__DIR__).'/migrations/20261130-social-community.sql'));
if($before!==$db->query('SELECT id,name,email,passwordHash FROM User ORDER BY id')->fetchAll(PDO::FETCH_ASSOC)||$groups!==$db->rows('FitnessGroup')||$db->required('FitnessChallenge','id=?',['migration-challenge'])['metric']!=='WORKOUTS')throw new RuntimeException('Migração alterou dados preexistentes');
$db->delete('FitnessGroup','migration-group');$db->delete('User','migration-teacher');echo "Migração social MySQL preservou contas, grupos e desafios.\n";
