package br.com.coletivopindorama.tapago;

import android.app.*;
import android.content.*;
import android.os.*;
import android.webkit.*;
import java.util.concurrent.*;
import org.json.JSONObject;

/** Instrumentação somente com dados sintéticos, em emulador/aparelho de testes. */
public class CapacitorDeliveryTest extends Instrumentation {
    private Bundle args;
    private static final String SNAPSHOT = "tapago.execution.migration-test.workout-test";
    private static final String SYNTHETIC_TOKEN = "a".repeat(64);
    @Override public void onCreate(Bundle arguments) { super.onCreate(arguments); args = arguments; start(); }
    @Override public void onStart() {
        Bundle result = new Bundle();
        try {
            switch (args.getString("action", "smoke")) {
                case "seed": seed(); break;
                case "migration": migration(); break;
                case "intervals": intervals(); break;
                case "smoke": smoke(); break;
                case "api": api(); break;
                case "alarmPersistence": alarmPersistence(); break;
                case "exerciseVideo": exerciseVideo(); break;
                case "exerciseThumbnail": exerciseThumbnail(); break;
                default: throw new IllegalArgumentException("Teste desconhecido");
            }
            result.putString("passed", "true"); finish(Activity.RESULT_OK, result);
        } catch (Exception | AssertionError failure) { result.putString("passed", "false"); result.putString("error", failure.getClass().getSimpleName() + ": " + failure.getMessage()); finish(Activity.RESULT_CANCELED, result); }
    }
    private void check(boolean condition, String message) { if (!condition) throw new AssertionError(message); }
    private void shell(String command) throws Exception {
        try (var input = new android.os.ParcelFileDescriptor.AutoCloseInputStream(getUiAutomation().executeShellCommand(command))) {
            byte[] buffer = new byte[1024]; while (input.read(buffer) != -1) { /* aguarda a conclusão do comando */ }
        }
    }
    private Activity launch() throws Exception {
        shell("dumpsys deviceidle unforce"); shell("input keyevent 224"); shell("wm dismiss-keyguard");
        return startActivitySync(new Intent().setClassName(getTargetContext().getPackageName(), "br.com.coletivopindorama.tapago.MainActivity").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
    }
    private String evaluate(WebView view, String javascript) throws Exception {
        CompletableFuture<String> result = new CompletableFuture<>(); runOnMainSync(() -> view.evaluateJavascript(javascript, result::complete)); return result.get(15, TimeUnit.SECONDS);
    }
    private void seed() throws Exception {
        Activity activity = launch();
        CompletableFuture<WebView> ready = new CompletableFuture<>();
        runOnMainSync(() -> {
            String existing = CookieManager.getInstance().getCookie(NavigationPolicy.ORIGIN);
            if (existing != null && existing.contains("tapago_session_php=") && !existing.contains("tapago_session_php=" + SYNTHETIC_TOKEN)) {
                ready.completeExceptionally(new IllegalStateException("Use um emulador de testes sem conta conectada; a sessão existente foi preservada.")); return;
            }
            // Reinicia somente o marcador técnico do ensaio; não apaga snapshots nem credenciais.
            activity.getSharedPreferences("capacitor-snapshots", Context.MODE_PRIVATE).edit().remove("legacyImported").commit();
            CookieManager.getInstance().setCookie(NavigationPolicy.ORIGIN, "tapago_session_php=" + SYNTHETIC_TOKEN + "; Path=/; Max-Age=34560000; Secure; HttpOnly; SameSite=Strict"); CookieManager.getInstance().flush();
            WebView old = new WebView(activity); old.getSettings().setJavaScriptEnabled(true); old.getSettings().setDomStorageEnabled(true);
            old.setAlpha(0); activity.addContentView(old, new android.view.ViewGroup.LayoutParams(1, 1));
            old.setWebViewClient(new WebViewClient() { @Override public void onPageFinished(WebView view, String url) { ready.complete(view); } });
            old.loadDataWithBaseURL(NavigationPolicy.ORIGIN + "/", "<!doctype html><title>Dados sintéticos</title>", "text/html", "UTF-8", null);
        });
        WebView view = ready.get(30, TimeUnit.SECONDS);
        evaluate(view, "localStorage.setItem('" + SNAPSHOT + "',JSON.stringify({operationId:'migration-test',pending:true}));localStorage.setItem('tapago.theme','dark');true");
        // O DOMStorage confirma a escrita antes do checkpoint do renderer em disco.
        // A instalação do APK mata o processo; aguardar evita um falso negativo da fixture.
        Thread.sleep(6000);
        check(evaluate(view, "localStorage.getItem('" + SNAPSHOT + "')").contains("migration-test"), "Fixture de armazenamento não gravada");
        runOnMainSync(() -> { if (view.getParent() instanceof android.view.ViewGroup parent) parent.removeView(view); view.destroy(); });
    }
    private void migration() throws Exception {
        MainActivity activity = (MainActivity) launch(); activity.migration.get(20, TimeUnit.SECONDS);
        check(new SessionVault(activity).read().equals(SYNTHETIC_TOKEN), "Sessão sintética não transferida");
        String ciphertext = activity.getSharedPreferences("capacitor-vault", Context.MODE_PRIVATE).getString("session", "");
        check(!ciphertext.contains(SYNTHETIC_TOKEN) && ciphertext.contains(":"), "Credencial não cifrada");
        check(activity.getSharedPreferences("capacitor-snapshots", Context.MODE_PRIVATE).getString(SNAPSHOT, "").contains("migration-test"), "Snapshot pendente não transferido");
        check(activity.getSharedPreferences("CapacitorStorage", Context.MODE_PRIVATE).getString("tapago.theme", "").equals("dark"), "Preferência de tema não transferida");
        smoke(activity);
        // A migração não remove os dados da WebView antiga.
        check(CookieManager.getInstance().getCookie(NavigationPolicy.ORIGIN).contains(SYNTHETIC_TOKEN), "Cookie antigo foi apagado");
    }
    private void smoke() throws Exception { smoke((MainActivity) launch()); }
    private void exerciseThumbnail() throws Exception {
        byte[] fixture;
        try(var input=getContext().getAssets().open("exercise.mp4")){fixture=input.readAllBytes();}
        // Exercita o decodificador Android sem iniciar a WebView nem acessar contas reais.
        ExerciseVideoRanges ranges=new ExerciseVideoRanges(()->new java.net.HttpURLConnection(new java.net.URL("https://fixture.invalid/video")){
            private int start,end;
            @Override public int getResponseCode(){String[] range=getRequestProperty("Range").substring(6).split("-");start=Integer.parseInt(range[0]);end=Math.min(Integer.parseInt(range[1]),fixture.length-1);return 206;}
            @Override public String getHeaderField(String name){return name.equalsIgnoreCase("Content-Range")?"bytes "+start+"-"+end+"/"+fixture.length:null;}
            @Override public java.io.InputStream getInputStream(){return new java.io.ByteArrayInputStream(fixture,start,end-start+1);}
            @Override public void connect(){} @Override public void disconnect(){} @Override public boolean usingProxy(){return false;}
        });
        String image=ExerciseVideoThumbnail.create(ranges);
        check(image.startsWith("data:image/jpeg;base64,"),"Miniatura JPEG não gerada");
        byte[] jpeg=android.util.Base64.decode(image.substring(image.indexOf(',')+1),android.util.Base64.DEFAULT);
        android.graphics.Bitmap bitmap=android.graphics.BitmapFactory.decodeByteArray(jpeg,0,jpeg.length);
        check(bitmap!=null&&bitmap.getWidth()>0&&bitmap.getWidth()<=240&&bitmap.getHeight()>0&&bitmap.getHeight()<=180,"Dimensões inválidas da miniatura");
        bitmap.recycle();
    }
    private void exerciseVideo() throws Exception {
        MainActivity activity=(MainActivity)launch();
        java.io.File file=java.io.File.createTempFile("exercise-video-test-", ".mp4",activity.getCacheDir());
        try(var input=getContext().getAssets().open("exercise.mp4");var output=new java.io.FileOutputStream(file)){input.transferTo(output);}
        android.app.Dialog[] dialog={null}; android.widget.VideoView[] video={null}; boolean[] released={false};
        try{
            runOnMainSync(()->{dialog[0]=ExerciseVideoPlayer.show(activity,file,()->released[0]=true);video[0]=dialog[0].getWindow().getDecorView().findViewWithTag("exercise-native-player");});
            long deadline=SystemClock.elapsedRealtime()+15000;boolean[] played={false};
            while(!played[0]&&SystemClock.elapsedRealtime()<deadline){runOnMainSync(()->played[0]=video[0].isPlaying()&&video[0].getCurrentPosition()>100&&video[0].getDuration()>0);Thread.sleep(50);}
            check(played[0],"O player nativo não reproduziu o MP4 sintético");
            runOnMainSync(()->{video[0].pause();video[0].seekTo(500);});Thread.sleep(300);
            int[] position={0};runOnMainSync(()->position[0]=video[0].getCurrentPosition());check(position[0]>=400,"Não foi possível avançar o vídeo");
            runOnMainSync(()->dialog[0].dismiss());check(released[0]&&!file.exists(),"Arquivo temporário não foi removido ao fechar");
        }finally{if(dialog[0]!=null)runOnMainSync(()->dialog[0].dismiss());file.delete();}
    }
    private void api() throws Exception {
        MainActivity activity = (MainActivity) launch(); activity.migration.get(20, TimeUnit.SECONDS);
        NativeApi.Result result = new NativeApi(activity).request("/api/auth/status", "GET", null);
        check(result.status == 200, "API existente indisponível para transporte nativo");
        JSONObject body = new JSONObject(new String(result.bytes, java.nio.charset.StandardCharsets.UTF_8));
        check(body.has("user") && !body.has("token"), "Contrato de sessão inválido");
        smoke(activity);
    }
    private void smoke(MainActivity activity) throws Exception {
        Thread.sleep(4000);
        String state = evaluate(activity.getBridge().getWebView(), "JSON.stringify({origin:location.origin,native:window.Capacitor?.getPlatform(),custom:!!window.Capacitor?.isPluginAvailable?.('TaPagoPlatform'),textSize:document.querySelector('#root')?.textContent?.length||0})");
        JSONObject observed = new JSONObject((String) new org.json.JSONTokener(state).nextValue());
        check(observed.getString("origin").equals("https://localhost") && observed.getString("native").equals("android") && observed.getBoolean("custom") && observed.getInt("textSize") > 0, "Interface local ou plugin próprio ausente");
        check(activity.getRequestedOrientation() == android.content.pm.ActivityInfo.SCREEN_ORIENTATION_PORTRAIT, "Orientação incorreta");
    }
    private void intervals() throws Exception {
        MainActivity activity = (MainActivity) launch(); Thread.sleep(3000);
        check(activity.resumed, "A atividade deve estar visível antes de iniciar o descanso");
        Context context = getTargetContext(); int count = Integer.parseInt(args.getString("count", "10"));
        long duration = Long.parseLong(args.getString("seconds", "30")) * 1000;
        check(count >= 10 && duration >= 30000, "Teste exige dez intervalos reais de pelo menos 30s");
        RestAlarm.channel(context);
        for (int n = 0; n < count; n++) {
            String key = "instrumentation-rest-" + n + "-" + System.currentTimeMillis();
            long started = SystemClock.elapsedRealtime();
            runOnMainSync(() -> {
                RestAlarm.schedule(context, key, System.currentTimeMillis() + duration);
                // O primeiro início ocorre com a atividade visível; os seguintes atualizam o serviço já ativo.
                WorkoutTimerService.track(activity);
            });
            long engineLimit = SystemClock.elapsedRealtime() + 5000;
            while (!WorkoutTimerService.isTracking() && SystemClock.elapsedRealtime() < engineLimit) Thread.sleep(100);
            check(WorkoutTimerService.isTracking(), "Serviço de descanso não iniciado antes de bloquear a tela");
            if (n == 0) {
                shell("input keyevent 223");
                if (args.getString("doze", "false").equals("true")) shell("dumpsys deviceidle force-idle");
            }
            long limit = started + duration + 12000;
            while (!key.equals(RestAlarm.prefs(context).getString("delivered", "")) && SystemClock.elapsedRealtime() < limit) Thread.sleep(100);
            check(key.equals(RestAlarm.prefs(context).getString("delivered", "")), "Alarme atrasado no intervalo " + (n + 1));
            long audioLimit = SystemClock.elapsedRealtime() + 2000;
            while (RestAlarm.prefs(context).getLong("lastAudioStarted", 0) < System.currentTimeMillis() - 5000 && SystemClock.elapsedRealtime() < audioLimit) Thread.sleep(100);
            long audio = RestAlarm.prefs(context).getLong("lastAudioStarted", 0);
            check(audio > 0 && Math.abs(System.currentTimeMillis() - audio) < 5000, "Sinal de áudio ausente no intervalo " + (n + 1));
            new RestAlarmReceiver().onReceive(context, new Intent());
            Thread.sleep(2800);
            check(RestAlarm.prefs(context).getLong("lastAudioStarted", 0) == audio, "Áudio duplicado");
            runOnMainSync(RestAlarmInteraction::acknowledge);
            long releaseLimit = SystemClock.elapsedRealtime() + 3500;
            while (RestAlarm.prefs(context).getLong("lastAudioReleased", 0) < audio && SystemClock.elapsedRealtime() < releaseLimit) Thread.sleep(100);
            check(RestAlarm.prefs(context).getLong("lastAudioReleased", 0) >= audio, "Foco não liberado");
            android.util.Log.i("TaPagoCapTest", "interval=" + (n + 1) + ";elapsedMs=" + (SystemClock.elapsedRealtime() - started) + ";audioReleased=true");
        }
        runOnMainSync(() -> { RestAlarm.cancel(context); WorkoutTimerService.cancel(context); });
        shell("dumpsys deviceidle unforce"); shell("input keyevent 224");
    }

    private void alarmPersistence() throws Exception {
        MainActivity activity = (MainActivity) launch();
        Context context = getTargetContext();
        RestAlarm.channel(context);
        try {
            for (String mode : new String[]{"touch", "notification", "screen", "fallback"}) {
                String key = "persistent-alarm-" + mode + "-" + System.currentTimeMillis();
                runOnMainSync(() -> {
                    RestAlarm.schedule(context, key, System.currentTimeMillis() + 1500);
                    if (!mode.equals("fallback")) WorkoutTimerService.track(activity);
                });
                long limit = SystemClock.elapsedRealtime() + 12000;
                while (RestAlarm.prefs(context).getLong("lastAudioStarted", 0) < System.currentTimeMillis() - 1000 && SystemClock.elapsedRealtime() < limit) Thread.sleep(100);
                long started = RestAlarm.prefs(context).getLong("lastAudioStarted", 0);
                check(started > System.currentTimeMillis() - 2000, "Áudio não iniciou: " + mode);
                // Antes a gravação terminava em 2,7s e o timeout encerrava em 4s.
                Thread.sleep(6500);
                check(RestAlarm.prefs(context).getLong("lastAudioReleased", 0) < started, "Alarme encerrou sozinho: " + mode);
                // A conclusão automática do descanso não representa interação do aluno.
                runOnMainSync(() -> {
                    RestAlarm.cancel(context, true); WorkoutTimerService.clear(context);
                    if (!mode.equals("fallback")) WorkoutTimerService.track(activity);
                });
                Thread.sleep(500);
                check(RestAlarm.prefs(context).getLong("lastAudioReleased", 0) < started, "Atualização automática cortou o alarme");
                if (mode.equals("screen")) {
                    shell("input keyevent 223"); Thread.sleep(500); shell("input keyevent 224");
                } else if (mode.equals("touch")) runOnMainSync(activity::onUserInteraction);
                else runOnMainSync(() -> new RestAlarmInteraction.DismissReceiver().onReceive(context, new Intent()));
                long releaseLimit = SystemClock.elapsedRealtime() + 3000;
                while (RestAlarm.prefs(context).getLong("lastAudioReleased", 0) < started && SystemClock.elapsedRealtime() < releaseLimit) Thread.sleep(100);
                check(RestAlarm.prefs(context).getLong("lastAudioReleased", 0) >= started, "Interação não liberou áudio: " + mode);
                android.util.Log.i("TaPagoCapTest", "persistentAlarm=" + mode + ";passed=true");
            }
        } finally {
            runOnMainSync(() -> { RestAlarmInteraction.acknowledge(); RestAlarm.cancel(context); WorkoutTimerService.cancel(context); });
        }
    }
}
