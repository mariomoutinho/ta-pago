import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const root = process.cwd();
const sdk = process.env.ANDROID_HOME || path.join(process.env.LOCALAPPDATA || '', 'Android/Sdk');
const adb = path.join(sdk, 'platform-tools', process.platform === 'win32' ? 'adb.exe' : 'adb');
const serial = process.env.TAPAGO_TEST_EMULATOR || 'emulator-5554';
if (!/^emulator-\d+$/.test(serial)) throw new Error('Este roteiro automático aceita apenas emuladores de testes.');
const run = (args, timeout = 30000) => execFileSync(adb, ['-s', serial, ...args], { encoding: 'utf8', timeout, maxBuffer: 4 * 1024 * 1024 });
const shell = (...args) => run(['shell', ...args]);
const wake = () => { shell('dumpsys','deviceidle','unforce'); shell('input','keyevent','224'); shell('wm','dismiss-keyguard'); };
const instrument = (pkg, action, extras = []) => {
  const output = run(['shell','am','instrument','-w','-e','action',action,...extras,`${pkg}.test/br.com.coletivopindorama.tapago.CapacitorDeliveryTest`], 15 * 60 * 1000);
  process.stdout.write(output);
  if (!output.includes('passed=true')) throw new Error('A instrumentação não confirmou o requisito.');
};
try {
  wake();
  if (process.argv.includes('--migration')) {
    const pkg = 'br.com.coletivopindorama.tapago';
    const old = shell('dumpsys','package',pkg);
    if (!old.includes('versionCode=10104 ')) throw new Error('Instale primeiro o APK legado 1.1.4 em um emulador de testes sem conta conectada.');
    run(['install','-r',path.join(root,'native-capacitor/android/app/build/outputs/apk/androidTest/upgrade/debug/app-upgrade-debug-androidTest.apk')],120000);
    wake(); instrument(pkg,'seed');
    run(['install','-r',path.join(root,'data/capacitor-release/ta-pago-capacitor-upgrade-1.2.1.apk')],120000);
    wake(); instrument(pkg,'migration');
  } else {
    const pkg = 'br.com.coletivopindorama.tapago.capacitor';
    run(['install','-r',path.join(root,'native-capacitor/android/app/build/outputs/apk/preview/debug/app-preview-debug.apk')],120000);
    run(['install','-r',path.join(root,'native-capacitor/android/app/build/outputs/apk/androidTest/preview/debug/app-preview-debug-androidTest.apk')],120000);
    wake();
    if (process.argv.includes('--exercise-video')) {
      instrument(pkg, 'exerciseVideo');
    } else {
      shell('pm','grant',pkg,'android.permission.POST_NOTIFICATIONS');
      shell('appops','set',pkg,'SCHEDULE_EXACT_ALARM',process.argv.includes('--deny-exact')?'deny':'allow');
      instrument(pkg, process.argv.includes('--alarm-persistence') ? 'alarmPersistence' : process.argv.includes('--api') ? 'api' : process.argv.includes('--smoke') ? 'smoke' : 'intervals', ['-e','count','10','-e','seconds','30','-e','doze',String(process.argv.includes('--doze'))]);
    }
  }
} finally {
  try { wake(); } catch { console.error('Não foi possível restaurar o estado do emulador; execute deviceidle unforce manualmente.'); }
}
