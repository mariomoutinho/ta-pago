package br.com.coletivopindorama.tapago;

import org.junit.Test;
import static org.junit.Assert.*;

public class ExerciseVideoPlayerTest {
    @Test public void swipeUpUsesDensityAndKeepsOtherGestures() {
        assertTrue(ExerciseVideoPlayer.shouldDismiss(5, -100, 1));
        assertTrue(ExerciseVideoPlayer.shouldDismiss(10, -200, 2));
        assertFalse(ExerciseVideoPlayer.shouldDismiss(0, -100, 2));
        assertFalse(ExerciseVideoPlayer.shouldDismiss(0, -24, 1));
        assertFalse(ExerciseVideoPlayer.shouldDismiss(0, 100, 1));
        assertFalse(ExerciseVideoPlayer.shouldDismiss(100, -80, 1));
    }
}
