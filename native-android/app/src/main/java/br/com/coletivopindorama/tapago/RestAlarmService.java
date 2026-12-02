package br.com.coletivopindorama.tapago;

import android.app.*;
import android.content.Intent;
import android.media.*;
import android.os.*;

/** Serviço somente durante o sinal curto; não ocupa foco de áudio durante a contagem. */
public final class RestAlarmService extends Service {
    private MediaPlayer player;
    private AudioManager audio;
    private AudioFocusRequest focus;
    private final Handler handler = new Handler(Looper.getMainLooper());
    @Override public IBinder onBind(Intent intent) { return null; }
    @Override public int onStartCommand(Intent intent, int flags, int startId) {
        RestAlarm.channel(this);
        startForeground(RestAlarm.NOTIFICATION, RestAlarm.notification(this, false));
        if (intent == null || !intent.getStringExtra("key").equals(RestAlarm.prefs(this).getString("active", ""))) { stopSelf(); return START_NOT_STICKY; }
        AudioAttributes attributes = new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build();
        audio = getSystemService(AudioManager.class);
        focus = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT).setAudioAttributes(attributes)
            .setOnAudioFocusChangeListener(change -> { if (change < 0) stopSelf(); }).build();
        if (audio.requestAudioFocus(focus) != AudioManager.AUDIOFOCUS_REQUEST_GRANTED) { stopSelf(); return START_NOT_STICKY; }
        try {
            player = new MediaPlayer(); player.setAudioAttributes(attributes); player.setWakeMode(this, PowerManager.PARTIAL_WAKE_LOCK);
            android.content.res.AssetFileDescriptor file = getResources().openRawResourceFd(R.raw.rest_alert);
            player.setDataSource(file.getFileDescriptor(), file.getStartOffset(), file.getLength()); file.close();
            player.setOnCompletionListener(value -> stopSelf()); player.setOnErrorListener((value, what, extra) -> { stopSelf(); return true; });
            player.prepare(); player.start();
            RestAlarm.prefs(this).edit().putLong("lastAudioStarted", System.currentTimeMillis()).apply();
            Vibrator vibrator = getSystemService(Vibrator.class);
            if (vibrator != null) vibrator.vibrate(VibrationEffect.createWaveform(new long[]{0,250,150,250}, -1));
            handler.postDelayed(this::stopSelf, 4000);
        } catch (Exception failure) { stopSelf(); }
        return START_NOT_STICKY;
    }
    @Override public void onDestroy() {
        handler.removeCallbacksAndMessages(null);
        if (player != null) { player.release(); player = null; }
        if (audio != null && focus != null) audio.abandonAudioFocusRequest(focus);
        RestAlarm.prefs(this).edit().putLong("lastAudioReleased", System.currentTimeMillis()).apply();
        stopForeground(STOP_FOREGROUND_REMOVE); super.onDestroy();
    }
}
