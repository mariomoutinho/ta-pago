package br.com.coletivopindorama.tapago;

import android.app.*;
import android.graphics.Color;
import android.view.*;
import android.widget.*;
import java.io.File;

/** Reprodução local pelo MediaPlayer do Android, sem entregar credenciais à WebView. */
final class ExerciseVideoPlayer {
    static Dialog show(Activity activity, File file, Runnable released) {
        Dialog dialog = new Dialog(activity, android.R.style.Theme_Material_NoActionBar);
        LinearLayout root = new LinearLayout(activity); root.setOrientation(LinearLayout.VERTICAL); root.setBackgroundColor(Color.BLACK);
        LinearLayout toolbar = new LinearLayout(activity); toolbar.setGravity(Gravity.END);
        Button sound = new Button(activity); sound.setText("Ativar som"); toolbar.addView(sound);
        Button close = new Button(activity); close.setText("Fechar vídeo"); toolbar.addView(close); root.addView(toolbar);
        FrameLayout stage = new FrameLayout(activity); root.addView(stage, new LinearLayout.LayoutParams(-1, 0, 1));
        VideoView video = new VideoView(activity); video.setTag("exercise-native-player"); video.setAudioFocusRequest(android.media.AudioManager.AUDIOFOCUS_NONE);
        stage.addView(video, new FrameLayout.LayoutParams(-1, -1, Gravity.CENTER));
        MediaController controls = new MediaController(activity); controls.setAnchorView(stage); video.setMediaController(controls);
        boolean[] audible = {false}; android.media.MediaPlayer[] player = {null};
        sound.setOnClickListener(view -> { audible[0] = !audible[0]; if (player[0] != null) player[0].setVolume(audible[0] ? 1 : 0, audible[0] ? 1 : 0); sound.setText(audible[0] ? "Silenciar" : "Ativar som"); });
        close.setOnClickListener(view -> dialog.dismiss());
        video.setOnPreparedListener(value -> { player[0] = value; value.setVolume(0, 0); video.start(); controls.show(3000); });
        video.setOnErrorListener((value, what, extra) -> { dialog.dismiss(); new AlertDialog.Builder(activity).setMessage("O Android não conseguiu reproduzir este arquivo. Peça ao professor uma versão MP4 com vídeo H.264 e áudio AAC.").setPositiveButton("Fechar", null).show(); return true; });
        dialog.setContentView(root);
        dialog.setOnDismissListener(value -> { player[0] = null; video.stopPlayback(); controls.hide(); file.delete(); released.run(); });
        dialog.show(); dialog.getWindow().setLayout(-1, -1); video.setVideoPath(file.getAbsolutePath());
        return dialog;
    }
}
