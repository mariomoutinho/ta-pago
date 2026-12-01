package br.com.coletivopindorama.tapago;
import org.junit.Test;
import static org.junit.Assert.*;

public class FileChooserPolicyTest {
    @Test public void captureOpensCameraOnlyForImages(){
        assertTrue(FileChooserPolicy.captureImage(true,new String[]{"image/*"}));
        assertTrue(FileChooserPolicy.captureImage(true,new String[]{"image/jpeg,image/png"}));
        assertTrue(FileChooserPolicy.captureImage(true,new String[]{" IMAGE/JPEG "}));
        assertFalse(FileChooserPolicy.captureImage(true,new String[]{"video/*"}));
        assertFalse(FileChooserPolicy.captureImage(true,new String[]{"application/pdf"}));
    }
    @Test public void galleryNeverBecomesCapture(){
        assertFalse(FileChooserPolicy.captureImage(false,new String[]{"image/jpeg"}));
        assertFalse(FileChooserPolicy.captureImage(false,new String[]{"image/*"}));
        assertFalse(FileChooserPolicy.captureImage(true,new String[]{}));
        assertFalse(FileChooserPolicy.captureImage(true,null));
    }
}
