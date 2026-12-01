package br.com.coletivopindorama.tapago;

import android.app.Activity;
import android.app.Instrumentation;
import android.content.Intent;
import android.graphics.Bitmap;
import android.net.Uri;
import android.provider.MediaStore;
import android.webkit.WebChromeClient;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import java.io.ByteArrayInputStream;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;
import java.util.concurrent.atomic.AtomicInteger;

/** Contrato Android de captura/galeria em emulador isolado, sem login ou envio de fotos. */
final class CameraCaptureTest {
    static void verify(Instrumentation runner) throws Exception {
        MainActivity activity=(MainActivity)runner.startActivitySync(new Intent(runner.getTargetContext(),MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        var field=MainActivity.class.getDeclaredField("web");field.setAccessible(true);
        WebView web=(WebView)field.get(activity);
        CountDownLatch ready=new CountDownLatch(1);
        runner.runOnMainSync(()->{
            web.stopLoading();
            web.setWebViewClient(new WebViewClient(){
                @Override public WebResourceResponse shouldInterceptRequest(WebView view,WebResourceRequest request){return new WebResourceResponse("text/html","UTF-8",new ByteArrayInputStream("<html>Teste isolado</html>".getBytes(StandardCharsets.UTF_8)));}
                @Override public void onPageFinished(WebView view,String url){if(NavigationPolicy.internal(url))ready.countDown();}
            });
            web.loadUrl(NavigationPolicy.ORIGIN+"/__camera_android_test__");
        });
        check(ready.await(20,TimeUnit.SECONDS));
        verifyChooser(runner,activity,web,true,true);
        verifyChooser(runner,activity,web,true,false);
        verifyChooser(runner,activity,web,false,false);
        runner.runOnMainSync(activity::finish);
    }
    private static void verifyChooser(Instrumentation runner,Activity activity,WebView web,boolean capture,boolean accept) throws Exception {
        AtomicReference<Throwable> failure=new AtomicReference<>();
        AtomicReference<Uri[]> result=new AtomicReference<>();
        CountDownLatch callback=new CountDownLatch(1);
        AtomicInteger destinations=new AtomicInteger();
        Instrumentation.ActivityMonitor monitor=new Instrumentation.ActivityMonitor(){
            @Override public Instrumentation.ActivityResult onStartActivity(Intent intent){
                destinations.incrementAndGet();
                try{
                    check((capture?MediaStore.ACTION_IMAGE_CAPTURE:Intent.ACTION_OPEN_DOCUMENT).equals(intent.getAction()));
                    if(capture){
                        Uri output=intent.getParcelableExtra(MediaStore.EXTRA_OUTPUT);
                        check(output!=null&&"content".equals(output.getScheme()));
                        check(intent.getClipData()!=null&&(intent.getFlags()&Intent.FLAG_GRANT_WRITE_URI_PERMISSION)!=0);
                        if(accept)try(var stream=activity.getContentResolver().openOutputStream(output)){
                            Bitmap bitmap=Bitmap.createBitmap(8,8,Bitmap.Config.ARGB_8888);
                            bitmap.compress(Bitmap.CompressFormat.JPEG,90,stream);bitmap.recycle();
                        }
                    }
                }catch(Throwable error){failure.set(error);}
                return new Instrumentation.ActivityResult(accept?Activity.RESULT_OK:Activity.RESULT_CANCELED,null);
            }
        };
        runner.addMonitor(monitor);
        try{
            runner.runOnMainSync(()->{web.getWebChromeClient().onShowFileChooser(web,values->{result.set(values);callback.countDown();},new WebChromeClient.FileChooserParams(){
                public int getMode(){return MODE_OPEN;}
                public String[] getAcceptTypes(){return new String[]{"image/*"};}
                public boolean isCaptureEnabled(){return capture;}
                public CharSequence getTitle(){return null;}
                public String getFilenameHint(){return null;}
                public Intent createIntent(){return new Intent(Intent.ACTION_GET_CONTENT).setType("image/*");}
            });});
            if(!callback.await(15,TimeUnit.SECONDS))throw new IllegalStateException("Sem retorno: capture="+capture+", accept="+accept);
            if(failure.get()!=null)throw new IllegalStateException("Destino ou arquivo da captura inválido",failure.get());
            if(destinations.get()!=1)throw new IllegalStateException("Destino não acionado: capture="+capture+", chamadas="+destinations.get());
            if(accept){
                check(result.get()!=null&&result.get().length==1);
                try(var stream=activity.getContentResolver().openInputStream(result.get()[0])){check(stream.read()==255&&stream.read()==216);}
            }else check(result.get()==null);
        }finally{runner.removeMonitor(monitor);}
    }
    private static void check(boolean condition){if(!condition)throw new IllegalStateException("Contrato de câmera/galeria não atendido");}
}
