import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
const php=process.env.PHP_BIN||'php';
const run=(args,env=process.env)=>{const result=spawnSync(php,args,{env,encoding:'utf8',windowsHide:true});if(result.status!==0)throw Error(result.stdout+'\n'+result.stderr);return result.stdout.trim();};
const config=run(['backend-php/tests/setup.php','tapago_test_google_'+randomBytes(6).toString('hex')]);
const env={...process.env,TAPAGO_CONFIG:config};
console.log(run(['backend-php/tests/google-migration.php'],env));
console.log(run(['backend-php/tests/google-auth.php'],env));
