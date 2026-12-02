package br.com.coletivopindorama.tapago;

import android.Manifest;
import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.webkit.JavaScriptReplyProxy;
import org.json.JSONObject;

/** Um único descanso ativo. O APK não confirma séries: o servidor continua sendo a autoridade. */
final class RestAlarm {
    static final String CHANNEL = "workout-rest-v1", PREFS = "workout-rest";
    static final int PERMISSION = 22, NOTIFICATION = 6201;
    static SharedPreferences prefs(Context c) { return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE); }
    static void channel(Context c) {
        NotificationChannel channel = new NotificationChannel(CHANNEL, "Intervalos de treino", NotificationManager.IMPORTANCE_HIGH);
        channel.setDescription("Conclusão dos descansos iniciados por você");
        channel.enableVibration(true);
        channel.setSound(Uri.parse("android.resource://" + c.getPackageName() + "/" + R.raw.rest_alert), new android.media.AudioAttributes.Builder().setUsage(android.media.AudioAttributes.USAGE_ALARM).build());
        c.getSystemService(NotificationManager.class).createNotificationChannel(channel);
        NotificationChannel playback = new NotificationChannel(CHANNEL + "-playback", "Sinal de descanso em reprodução", NotificationManager.IMPORTANCE_LOW);
        playback.setSound(null, null); playback.enableVibration(false);
        c.getSystemService(NotificationManager.class).createNotificationChannel(playback);
    }
    static PendingIntent pending(Context c) { return PendingIntent.getBroadcast(c, 6201, new Intent(c, RestAlarmReceiver.class), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE); }
    static boolean exact(Context c) { return Build.VERSION.SDK_INT < 31 || c.getSystemService(AlarmManager.class).canScheduleExactAlarms(); }
    static void cancel(Context c) {
        cancel(c, false);
    }
    static void cancel(Context c, boolean preserveDelivered) {
        boolean delivered = !prefs(c).getString("active", "").isEmpty() && prefs(c).getString("active", "").equals(prefs(c).getString("delivered", ""));
        c.getSystemService(AlarmManager.class).cancel(pending(c));
        if (preserveDelivered && delivered) return;
        prefs(c).edit().remove("active").remove("deadline").apply();
        // A confirmação automática da série não corta o sinal que já começou.
        c.stopService(new Intent(c, RestAlarmService.class));
        c.getSystemService(NotificationManager.class).cancel(NOTIFICATION);
    }
    static void schedule(Context c, String key, long deadline) {
        if (key.length() > 400 || deadline <= 0 || deadline > System.currentTimeMillis() + 86400000L) throw new IllegalArgumentException("Intervalo inválido");
        SharedPreferences p = prefs(c);
        if (key.equals(p.getString("delivered", "")) || key.equals(p.getString("active", "")) && deadline == p.getLong("deadline", 0)) return;
        cancel(c);
        // Não toca um alarme antigo durante a recuperação de uma sessão.
        if (deadline < System.currentTimeMillis() - 10000) return;
        long trigger = android.os.SystemClock.elapsedRealtime() + Math.max(100, deadline - System.currentTimeMillis());
        p.edit().putString("active", key).putLong("deadline", deadline).putLong("elapsedDeadline", trigger).commit();
        AlarmManager manager = c.getSystemService(AlarmManager.class);
        if (exact(c)) manager.setExactAndAllowWhileIdle(AlarmManager.ELAPSED_REALTIME_WAKEUP, trigger, pending(c));
        else manager.setAndAllowWhileIdle(AlarmManager.ELAPSED_REALTIME_WAKEUP, trigger, pending(c));
    }
    static Notification notification(Context c, boolean sound) {
        return new Notification.Builder(c, sound ? CHANNEL : CHANNEL + "-playback").setSmallIcon(R.drawable.ic_notification)
            .setContentTitle("Descanso concluído").setContentText("Hora da próxima série. Tá pago!")
            .setCategory(Notification.CATEGORY_ALARM).setAutoCancel(true).setOnlyAlertOnce(true)
            .setContentIntent(PendingIntent.getActivity(c, 6201, new Intent(c, MainActivity.class), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE)).build();
    }
    static void handle(MainActivity activity, JSONObject data, JavaScriptReplyProxy reply) throws Exception {
        channel(activity);
        String action = data.getString("action");
        if ("alarmEnable".equals(action)) {
            if (Build.VERSION.SDK_INT >= 33 && activity.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED)
                activity.requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, PERMISSION);
            else if (!exact(activity)) activity.startActivity(new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:" + activity.getPackageName())));
        } else if ("alarmCancel".equals(action)) cancel(activity);
        else if ("alarmClear".equals(action)) cancel(activity, true);
        else if ("alarmSchedule".equals(action)) schedule(activity, data.getString("key"), data.getLong("deadline"));
        JSONObject result = new JSONObject().put("supported", true).put("exact", exact(activity)).put("notifications", activity.getSystemService(NotificationManager.class).areNotificationsEnabled());
        reply.postMessage(new JSONObject().put("id", data.getString("id")).put("result", result).toString());
    }
}
