package br.com.coletivopindorama.tapago;

import android.app.*;
import android.content.*;
import android.content.pm.ServiceInfo;
import android.os.*;

/** Experimento specialUse: existe somente enquanto há um descanso iniciado pelo aluno. */
public final class WorkoutTimerService extends Service {
    private static volatile boolean running;
    private static WorkoutTimerService current;
    private RestAudioSignal signal;
    private Notification notification;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private PowerManager.WakeLock wake;
    static final int NOTICE = 6202;
    static boolean isTracking() { return running; }
    static void track(MainActivity activity) {
        if (!BuildConfig.WORKOUT_TIMER_ENABLED || (!activity.resumed && !running) || !activity.getSystemService(NotificationManager.class).areNotificationsEnabled()) return;
        try { activity.startForegroundService(new Intent(activity, WorkoutTimerService.class)); }
        catch (RuntimeException ignored) { /* AlarmManager permanece como alternativa explícita. */ }
    }
    static void cancel(Context context) { context.stopService(new Intent(context, WorkoutTimerService.class)); }
    static void clear(Context context) {
        var preferences = RestAlarm.prefs(context);
        String active = preferences.getString("active", "");
        if (!active.isEmpty() && active.equals(preferences.getString("delivered", "")) && current != null && current.signal != null) return;
        cancel(context);
    }
    static boolean deliverActive(String key) {
        WorkoutTimerService service = current;
        if (service == null || !key.equals(RestAlarm.prefs(service).getString("active", ""))) return false;
        service.deliver(key); return true;
    }
    @Override public IBinder onBind(Intent intent) { return null; }
    @Override public int onStartCommand(Intent intent, int flags, int startId) {
        var activePreferences = RestAlarm.prefs(this);
        if (signal != null && activePreferences.getString("active", "").equals(activePreferences.getString("delivered", ""))) return START_NOT_STICKY;
        RestAlarm.channel(this);
        Notification notice = new Notification.Builder(this, RestAlarm.CHANNEL + "-playback")
            .setSmallIcon(R.drawable.ic_notification).setContentTitle("Descanso em andamento")
            .setContentText("O Tá Pago avisará ao terminar. Toque para voltar ao treino.").setOngoing(true)
            .setContentIntent(PendingIntent.getActivity(this, 6202, new Intent(this, MainActivity.class), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE)).build();
        notification = notice;
        if (Build.VERSION.SDK_INT >= 34) startForeground(NOTICE, notice, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE); else startForeground(NOTICE, notice);
        running = true; current = this; handler.removeCallbacksAndMessages(null); release();
        if (signal != null) { signal.close(); signal = null; }
        var preferences = RestAlarm.prefs(this);
        String key = preferences.getString("active", "");
        long remaining = preferences.getLong("elapsedDeadline", 0) - SystemClock.elapsedRealtime();
        if (key.isEmpty() || key.equals(preferences.getString("delivered", "")) || remaining < 0 || remaining > 600000) { stopSelf(); return START_NOT_STICKY; }
        wake = getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, getPackageName() + ":workout-rest");
        wake.acquire(remaining + 6000);
        handler.postDelayed(() -> {
            deliver(key);
        }, remaining);
        return START_NOT_STICKY;
    }
    private void deliver(String key) {
        var preferences = RestAlarm.prefs(this);
        if (!RestAlarmPolicy.deliver(key, preferences.getString("delivered", ""), preferences.getLong("elapsedDeadline", 0), SystemClock.elapsedRealtime())) return;
        if (!preferences.edit().putString("delivered", key).commit()) { stopSelf(); return; }
        // O player atua no serviço já ativo: não tenta criar outro FGS a partir do Doze.
        notification = RestAlarmInteraction.notification(this);
        if (Build.VERSION.SDK_INT >= 34) startForeground(NOTICE, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE | ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
        else startForeground(NOTICE, notification);
        signal = new RestAudioSignal(this, () -> { if (signal != null) signal.close(); stopSelf(); });
        signal.play();
    }
    private void release() { if (wake != null && wake.isHeld()) wake.release(); wake = null; }
    @Override public void onDestroy() { handler.removeCallbacksAndMessages(null); if (signal != null) signal.close(); release(); running = false; if (current == this) current = null; stopForeground(STOP_FOREGROUND_REMOVE); super.onDestroy(); }
}
