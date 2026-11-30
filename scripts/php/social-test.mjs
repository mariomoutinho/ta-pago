import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
const php=process.env.PHP_BIN||'php';
const run=(args,env=process.env)=>{const r=spawnSync(php,args,{env,encoding:'utf8',windowsHide:true});if(r.status!==0)throw new Error(r.stdout+'\n'+r.stderr);return r.stdout.trim();};
const config=run(['backend-php/tests/setup.php','tapago_test_social_'+randomBytes(6).toString('hex')]),env={...process.env,TAPAGO_CONFIG:config};
run(['backend-php/bin/console.php','schema','--apply'],env);
console.log(run(['backend-php/tests/social-migration.php'],env));
console.log(run(['backend-php/tests/social.php'],env));
