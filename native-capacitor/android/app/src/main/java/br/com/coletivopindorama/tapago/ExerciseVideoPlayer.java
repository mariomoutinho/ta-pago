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
                if (dragging) { if (!closing) { setTranslationY(Math.min(0, dy)); setAlpha(Math.max(.35f, 1 + dy / Math.max(1, getHeight()))); } return true; }
            } else if (dragging && (event.getActionMasked() == MotionEvent.ACTION_UP || event.getActionMasked() == MotionEvent.ACTION_CANCEL)) {
                if (event.getActionMasked() == MotionEvent.ACTION_UP && shouldDismiss(dx, dy, density)) close();
                else animate().translationY(0).alpha(1).setDuration(120).start();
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
        int controlSize = Math.round(64 * activity.getResources().getDisplayMetrics().density);
        ImageButton toggle = new ImageButton(activity); toggle.setContentDescription("Pausar vídeo");
        toggle.setVisibility(View.INVISIBLE);
        toggle.setImageResource(android.R.drawable.ic_media_pause); toggle.setColorFilter(Color.WHITE);
        android.graphics.drawable.GradientDrawable background = new android.graphics.drawable.GradientDrawable();
        background.setShape(android.graphics.drawable.GradientDrawable.OVAL); background.setColor(0xBB000000); background.setStroke(1, 0x66FFFFFF); toggle.setBackground(background);
        stage.addView(toggle, new FrameLayout.LayoutParams(controlSize, controlSize, Gravity.CENTER));
        Runnable hide = () -> { if (video.isPlaying()) toggle.setVisibility(View.INVISIBLE); };
        Runnable reveal = () -> { toggle.setVisibility(View.VISIBLE); toggle.removeCallbacks(hide); if (video.isPlaying()) toggle.postDelayed(hide, 2000); };
        stage.setOnClickListener(view -> reveal.run());
        video.setOnTouchListener((view, event) -> { if (event.getActionMasked() == MotionEvent.ACTION_UP) { view.performClick(); reveal.run(); } return true; });
        toggle.setOnClickListener(view -> {
            boolean wasPlaying = video.isPlaying();
            if (wasPlaying) video.pause(); else video.start();
            toggle.setContentDescription(wasPlaying ? "Reproduzir vídeo" : "Pausar vídeo");
            toggle.setImageResource(wasPlaying ? android.R.drawable.ic_media_play : android.R.drawable.ic_media_pause);
            if (wasPlaying) reveal.run();
            else { toggle.removeCallbacks(hide); toggle.setVisibility(View.INVISIBLE); }
        });
        close.setOnClickListener(view -> root.close());
        video.setOnPreparedListener(value -> { value.setVolume(0, 0); video.start(); });
        video.setOnCompletionListener(value -> { toggle.setImageResource(android.R.drawable.ic_media_play); toggle.setContentDescription("Reproduzir vídeo"); reveal.run(); });
        video.setOnErrorListener((value, what, extra) -> { dialog.dismiss(); new AlertDialog.Builder(activity).setMessage("O Android não conseguiu reproduzir este arquivo. Peça ao professor uma versão MP4 com vídeo H.264 e áudio AAC.").setPositiveButton("Fechar", null).show(); return true; });
        dialog.setContentView(root);
        dialog.setOnDismissListener(value -> { toggle.removeCallbacks(hide); video.stopPlayback(); file.delete(); released.run(); });
        dialog.show(); dialog.getWindow().setLayout(-1, -1); video.setVideoPath(file.getAbsolutePath());
        return dialog;
    }
}
