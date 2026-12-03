package br.com.coletivopindorama.tapago;

import android.app.*;
import android.content.*;
import androidx.core.content.ContextCompat;
import java.util.HashSet;

/** Confirma somente sinais em reprodução; nunca cancela a contagem do descanso. */
public final class RestAlarmInteraction implements AutoCloseable {
    private static final HashSet<RestAlarmInteraction> active = new HashSet<>();
    private final Context context;
    private final Runnable stop;
    private boolean closed;
    private final BroadcastReceiver receiver = new BroadcastReceiver() {
        @Override public void onReceive(Context context, Intent intent) { acknowledge(); }
    };

    RestAlarmInteraction(Context context, Runnable stop) {
        this.context = context;
        this.stop = stop;
        IntentFilter filter = new IntentFilter(Intent.ACTION_SCREEN_ON);
        filter.addAction(Intent.ACTION_USER_PRESENT);
        ContextCompat.registerReceiver(context, receiver, filter, ContextCompat.RECEIVER_NOT_EXPORTED);
        active.add(this);
    }

    static void acknowledge() {
        // Callbacks, Activity e receivers executam na thread principal.
        for (RestAlarmInteraction interaction : new HashSet<>(active)) {
            interaction.close();
            interaction.stop.run();
        }
    }

    @Override public void close() {
        if (closed) return;
        closed = true;
        active.remove(this);
        context.unregisterReceiver(receiver);
    }

    static Notification notification(Context context) {
        PendingIntent dismiss = PendingIntent.getBroadcast(context, 6203,
            new Intent(context, DismissReceiver.class), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        PendingIntent open = PendingIntent.getActivity(context, 6203,
            new Intent(context, MainActivity.class).putExtra("acknowledgeRestAlarm", true),
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        return new Notification.Builder(context, RestAlarm.CHANNEL + "-playback")
            .setSmallIcon(R.drawable.ic_notification).setContentTitle("Descanso concluído")
            .setContentText("Hora da próxima série. Toque para parar o alarme.")
            .setCategory(Notification.CATEGORY_ALARM).setOngoing(true).setOnlyAlertOnce(true)
            .setContentIntent(open).setDeleteIntent(dismiss)
            .addAction(new Notification.Action.Builder(null, "Parar alarme", dismiss).build()).build();
    }

    public static final class DismissReceiver extends BroadcastReceiver {
        @Override public void onReceive(Context context, Intent intent) { acknowledge(); }
    }
}
