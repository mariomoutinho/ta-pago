import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';

const root = process.cwd();
const legacy = path.join(root, 'native-android/app/src/main');
const target = path.join(root, 'data/capacitor-reuse');
const java = path.join(target, 'java/br/com/coletivopindorama/tapago');
fs.mkdirSync(java, { recursive: true });
const sources = ['RestAlarm.java','RestAlarmService.java','RestAlarmReceiver.java','RestAlarmPolicy.java','NativePush.java','PushService.java','PushPolicy.java','NavigationPolicy.java','FileChooserPolicy.java'];
const manifest = [];
for (const name of sources) {
  const source = fs.readFileSync(path.join(legacy, 'java/br/com/coletivopindorama/tapago', name), 'utf8');
  let adapted = source.replace('import androidx.webkit.JavaScriptReplyProxy;', '').replaceAll('JavaScriptReplyProxy', 'NativeReply');
  // O mesmo listener agora devolve a resposta ao PluginCall Capacitor.
  if (name === 'NativePush.java') adapted = adapted.replace('import androidx.webkit.WebViewFeature;', '').replace('if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) return;', '');
  if (name === 'PushService.java') adapted = adapted.replace('if (cookie == null || expected.isEmpty()) return;', 'if (expected.isEmpty()) return;')
    .replace('connection.setRequestProperty("Cookie", cookie);', 'if (cookie != null) connection.setRequestProperty("Cookie", cookie); new NativeApi(this).authenticate(connection);')
    .replace('Color.rgb(255, 54, 88)', 'Color.rgb(255, 89, 26)');
  if (name === 'RestAlarmReceiver.java') adapted = adapted.replace('String key = p.getString("active", "");', 'String key = p.getString("active", "");\n        if (WorkoutTimerService.deliverActive(key)) return;');
  if (name === 'RestAlarmService.java') adapted = adapted
    .replace('private MediaPlayer player;', 'private MediaPlayer player;\n    private RestAlarmInteraction interaction;')
    .replace('player.prepare(); player.start();', 'player.setLooping(true); player.prepare(); player.start();\n            interaction = new RestAlarmInteraction(this, this::stopSelf);')
    .replace('            handler.postDelayed(this::stopSelf, 4000);', '')
    .replace('handler.removeCallbacksAndMessages(null);', 'handler.removeCallbacksAndMessages(null);\n        if (interaction != null) { interaction.close(); interaction = null; }');
  if (name === 'RestAlarm.java') adapted = adapted.replace('return new Notification.Builder(c, sound ? CHANNEL : CHANNEL + "-playback")', 'if (!sound) return RestAlarmInteraction.notification(c);\n        return new Notification.Builder(c, sound ? CHANNEL : CHANNEL + "-playback")');
  fs.writeFileSync(path.join(java, name), adapted);
  manifest.push({ source: `native-android/app/src/main/java/br/com/coletivopindorama/tapago/${name}`, sha256: createHash('sha256').update(source).digest('hex'), adapter: source === adapted ? 'unchanged' : name === 'RestAlarmService.java' ? 'persistent-alarm-with-user-acknowledgement' : name === 'RestAlarm.java' ? 'reply-interface-and-dismiss-notification' : name === 'PushService.java' ? 'native-vault-and-warm-accent' : name === 'RestAlarmReceiver.java' ? 'active-service-audio-dispatch' : 'reply-interface-only' });
}
// Extração mecânica do player já funcional; não mantém um segundo player independente.
const signalSource = fs.readFileSync(path.join(legacy, 'java/br/com/coletivopindorama/tapago/RestAlarmService.java'), 'utf8');
const fieldsStart = signalSource.indexOf('    private MediaPlayer player;');
const fieldsEnd = signalSource.indexOf('    @Override public IBinder');
const playStart = signalSource.indexOf('        AudioAttributes attributes');
const playEnd = signalSource.lastIndexOf('        return START_NOT_STICKY;');
const closeStart = signalSource.indexOf('        handler.removeCallbacksAndMessages(null);');
const closeEnd = signalSource.indexOf('        stopForeground(');
if ([fieldsStart,fieldsEnd,playStart,playEnd,closeStart,closeEnd].some(index => index < 0)) throw new Error('Revisar extração do player: o módulo de origem mudou.');
const adaptSignal = value => value
  .replace('player.prepare(); player.start();', 'player.setLooping(true); player.prepare(); player.start();\n            interaction = new RestAlarmInteraction(context, finished);')
  .replace('            handler.postDelayed(this::stopSelf, 4000);', '')
  .replace('handler.removeCallbacksAndMessages(null);', 'handler.removeCallbacksAndMessages(null);\n        if (interaction != null) { interaction.close(); interaction = null; }')
  .replaceAll('this::stopSelf', 'finished').replaceAll('stopSelf()', 'finished.run()').replaceAll('return START_NOT_STICKY;', 'return;').replaceAll('getSystemService(', 'context.getSystemService(').replaceAll('getResources()', 'context.getResources()').replaceAll('RestAlarm.prefs(this)', 'RestAlarm.prefs(context)').replaceAll('setWakeMode(this,', 'setWakeMode(context,');
fs.writeFileSync(path.join(java, 'RestAudioSignal.java'), `package br.com.coletivopindorama.tapago;\nimport android.content.Context;\nimport android.media.*;\nimport android.os.*;\n/** Gerado a partir de RestAlarmService.java; editar a origem ou o adaptador. */\nfinal class RestAudioSignal {\n    private final Context context;\n    private final Runnable finished;\n    private RestAlarmInteraction interaction;\n${signalSource.slice(fieldsStart, fieldsEnd)}    RestAudioSignal(Context context, Runnable finished) { this.context = context; this.finished = finished; }\n    void play() {\n${adaptSignal(signalSource.slice(playStart, playEnd))}    }\n    void close() {\n${adaptSignal(signalSource.slice(closeStart, closeEnd))}    }\n}\n`);
const resources = path.join(root, 'native-capacitor/android/app/src/main/res');
for (const name of ['raw', 'mipmap-xxxhdpi', 'mipmap-anydpi-v26']) fs.cpSync(path.join(legacy, 'res', name), path.join(resources, name), { recursive: true });
for (const name of ['drawable/ic_notification.xml', 'values/brand_colors.xml']) {
  const output = path.join(resources, name); fs.mkdirSync(path.dirname(output), { recursive: true }); fs.copyFileSync(path.join(legacy, 'res', name), output);
}
fs.writeFileSync(path.join(target, 'sources.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log('Módulos Java e recursos reutilizados sem modificar native-android.');
await import('./branding.mjs');
