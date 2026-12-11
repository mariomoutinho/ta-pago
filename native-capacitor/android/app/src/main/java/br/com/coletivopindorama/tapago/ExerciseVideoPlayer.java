package br.com.coletivopindorama.tapago;

import android.app.*;
import android.graphics.Color;
import android.view.*;
import android.widget.*;
import java.io.File;

/** Reprodução local pelo MediaPlayer do Android, sem entregar credenciais à WebView. */
final class ExerciseVideoPlayer {
    static boolean shouldDismiss(float dx, float dy, float density) {
        return dy < -64 * density && Math.abs(dy) > Math.abs(dx) * 1.5f;
    }

    private static final class SwipeLayout extends LinearLayout {
        private final Dialog dialog;
        private float startX, startY;
        private boolean dragging, closing;
        SwipeLayout(Activity activity, Dialog dialog) { super(activity); this.dialog = dialog; }
        void close() {
            if (closing) return;
            closing = true;
            if (!android.animation.ValueAnimator.areAnimatorsEnabled()) { dialog.dismiss(); return; }
            animate().translationY(-getHeight() / 2f).alpha(0).setDuration(180).withEndAction(dialog::dismiss).start();
        }
        @Override public boolean dispatchTouchEvent(MotionEvent event) {
            float dx = event.getRawX() - startX, dy = event.getRawY() - startY;
            float density = getResources().getDisplayMetrics().density;
            if (event.getActionMasked() == MotionEvent.ACTION_DOWN) {
                startX = event.getRawX(); startY = event.getRawY(); dragging = false;
            } else if (event.getActionMasked() == MotionEvent.ACTION_MOVE) {
                if (!dragging && dy < -12 * density && Math.abs(dy) > Math.abs(dx) * 1.5f) {
                    dragging = true;
                    MotionEvent cancel = MotionEvent.obtain(event); cancel.setAction(MotionEvent.ACTION_CANCEL);
                    super.dispatchTouchEvent(cancel); cancel.recycle();
                }
                if (dragging) { if (!closing) setTranslationY(Math.min(0, dy)); return true; }
            } else if (dragging && (event.getActionMasked() == MotionEvent.ACTION_UP || event.getActionMasked() == MotionEvent.ACTION_CANCEL)) {
                if (event.getActionMasked() == MotionEvent.ACTION_UP && shouldDismiss(dx, dy, density)) close();
                else animate().translationY(0).setDuration(120).start();
                dragging = false; return true;
            }
            return super.dispatchTouchEvent(event);
        }
    }

    static Dialog show(Activity activity, File file, Runnable released) {
        Dialog dialog = new Dialog(activity, android.R.style.Theme_Material_NoActionBar);
        SwipeLayout root = new SwipeLayout(activity, dialog); root.setOrientation(LinearLayout.VERTICAL); root.setBackgroundColor(Color.BLACK);
        LinearLayout toolbar = new LinearLayout(activity); toolbar.setGravity(Gravity.END);
        Button close = new Button(activity); close.setText("Fechar vídeo"); toolbar.addView(close); root.addView(toolbar);
        FrameLayout stage = new FrameLayout(activity); root.addView(stage, new LinearLayout.LayoutParams(-1, 0, 1));
        VideoView video = new VideoView(activity); video.setTag("exercise-native-player"); video.setAudioFocusRequest(android.media.AudioManager.AUDIOFOCUS_NONE);
        stage.addView(video, new FrameLayout.LayoutParams(-1, -1, Gravity.CENTER));
        MediaController controls = new MediaController(activity); controls.setAnchorView(stage); video.setMediaController(controls);
        close.setOnClickListener(view -> root.close());
        video.setOnPreparedListener(value -> { value.setVolume(0, 0); video.start(); controls.show(3000); });
        video.setOnErrorListener((value, what, extra) -> { dialog.dismiss(); new AlertDialog.Builder(activity).setMessage("O Android não conseguiu reproduzir este arquivo. Peça ao professor uma versão MP4 com vídeo H.264 e áudio AAC.").setPositiveButton("Fechar", null).show(); return true; });
        dialog.setContentView(root);
        dialog.setOnDismissListener(value -> { video.stopPlayback(); controls.hide(); file.delete(); released.run(); });
        dialog.show(); dialog.getWindow().setLayout(-1, -1); video.setVideoPath(file.getAbsolutePath());
        return dialog;
    }
}
