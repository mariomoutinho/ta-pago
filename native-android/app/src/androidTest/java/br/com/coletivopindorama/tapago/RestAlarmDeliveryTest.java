package br.com.coletivopindorama.tapago;
import android.app.Instrumentation;
import android.media.MediaPlayer;
import android.os.SystemClock;

/** Emulador isolado: não autentica nem envia solicitações ao backend. */
final class RestAlarmDeliveryTest {
    static void verify(Instrumentation runner) throws Exception {
        var context = runner.getTargetContext();
        RestAlarm.channel(context); RestAlarm.cancel(context);
        var player = MediaPlayer.create(context, R.raw.rest_alert);
        check(player != null && player.getDuration() >= 2000 && player.getDuration() <= 4000);
        player.release();
        check(RestAlarm.exact(context));
        var prefs = RestAlarm.prefs(context);
        long started = System.currentTimeMillis();
        RestAlarm.schedule(context, "isolated-rest-" + started, started + 1500);
        for (int i=0;i<80 && prefs.getLong("lastAudioStarted",0) < started;i++) SystemClock.sleep(100);
        check(prefs.getLong("lastAudioStarted",0) >= started);
        String delivered = prefs.getString("delivered", ""); check(!delivered.isEmpty());
        for (int i=0;i<60 && prefs.getLong("lastAudioReleased",0) < prefs.getLong("lastAudioStarted",0);i++) SystemClock.sleep(100);
        check(prefs.getLong("lastAudioReleased",0) >= prefs.getLong("lastAudioStarted",0));
        long played = prefs.getLong("lastAudioStarted",0);
        new RestAlarmReceiver().onReceive(context, new android.content.Intent());
        SystemClock.sleep(300); check(prefs.getLong("lastAudioStarted",0) == played);
        RestAlarm.schedule(context, "isolated-cancel-" + started, System.currentTimeMillis() + 1000);
        RestAlarm.cancel(context); SystemClock.sleep(1700);
        check(prefs.getString("delivered", "").equals(delivered));
    }
    private static void check(boolean value) { if (!value) throw new IllegalStateException("Falha no contrato do alarme nativo"); }
}
