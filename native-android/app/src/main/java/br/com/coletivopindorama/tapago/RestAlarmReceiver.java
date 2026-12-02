package br.com.coletivopindorama.tapago;

import android.content.*;
import android.app.NotificationManager;

public final class RestAlarmReceiver extends BroadcastReceiver {
    @Override public void onReceive(Context context, Intent intent) {
        SharedPreferences p = RestAlarm.prefs(context);
        String key = p.getString("active", "");
        if (!RestAlarmPolicy.deliver(key, p.getString("delivered", ""), p.getLong("elapsedDeadline", 0), android.os.SystemClock.elapsedRealtime())) return;
        // O claim durável impede novo áudio na retomada da WebView ou após broadcast repetido.
        p.edit().putString("delivered", key).commit();
        try { context.startForegroundService(new Intent(context, RestAlarmService.class).putExtra("key", key)); }
        catch (RuntimeException failure) { context.getSystemService(NotificationManager.class).notify(RestAlarm.NOTIFICATION, RestAlarm.notification(context, true)); }
    }
}
