package br.com.coletivopindorama.tapago;

import android.content.*;
import com.getcapacitor.*;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.ActivityCallback;
import androidx.activity.result.ActivityResult;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.Executors;
import org.json.JSONObject;

@CapacitorPlugin(name = "TaPagoPlatform")
public class TaPagoPlatformPlugin extends Plugin {
    private final java.util.concurrent.ExecutorService worker = Executors.newFixedThreadPool(3);
    private final java.util.Set<String> selectedVideos = java.util.concurrent.ConcurrentHashMap.newKeySet();
    private final java.util.concurrent.atomic.AtomicBoolean videoBusy = new java.util.concurrent.atomic.AtomicBoolean();
    private volatile boolean destroyed;
    private android.app.Dialog videoDialog;
    private volatile String videoRequest = "";
    private volatile boolean videoCancelled;
    private final java.util.concurrent.ExecutorService thumbnailWorker=Executors.newSingleThreadExecutor();
    private final android.util.LruCache<String,String> thumbnails=new android.util.LruCache<>(32);
    private String thumbnailSession="";
    @PluginMethod public void request(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            try {
                MainActivity activity = (MainActivity) getActivity();
                String action = call.getString("action", "");
                if(action.equals("exerciseVideoThumbnail")){
                    String path=ExerciseVideoDownload.path(call.getString("path",""));
                    thumbnailWorker.execute(()->{
                        try{
                            SessionVault vault=new SessionVault(getContext());String session=vault.read();
                            if(session.isEmpty())throw new IllegalStateException();
                            String scope=android.util.Base64.encodeToString(java.security.MessageDigest.getInstance("SHA-256").digest(session.getBytes(StandardCharsets.UTF_8)),android.util.Base64.NO_WRAP);
                            if(!scope.equals(thumbnailSession)){thumbnails.evictAll();thumbnailSession=scope;}
                            String image=thumbnails.get(path);
                            if(image==null)image=ExerciseVideoThumbnail.create(new NativeApi(getContext()).exerciseVideoRanges(path));
                            if(destroyed||!session.equals(vault.read()))throw new IllegalStateException();
                            thumbnails.put(path,image);call.resolve(new JSObject().put("image",image));
                        }catch(Exception failure){call.reject("Não foi possível gerar a miniatura do vídeo.");}
                    });return;
                }
                if (action.equals("cancelExerciseVideo")) {
                    if (videoRequest.equals(call.getString("requestId", ""))) videoCancelled = true;
                    call.resolve(); return;
                }
                if (action.equals("playExerciseVideo")) {
                    String path = ExerciseVideoDownload.path(call.getString("path", ""));
                    if (!videoBusy.compareAndSet(false, true)) { call.reject("Já existe um vídeo carregando ou aberto."); return; }
                    videoRequest = call.getString("requestId", ""); videoCancelled = false;
                    worker.execute(() -> {
                        try {
                            java.io.File file = new NativeApi(getContext()).exerciseVideo(path);
                            activity.runOnUiThread(() -> {
                                if (destroyed || videoCancelled || activity.isFinishing()) { file.delete(); videoBusy.set(false); call.reject("Carregamento do vídeo cancelado."); return; }
                                try { videoDialog = ExerciseVideoPlayer.show(activity, file, () -> { videoDialog = null; videoBusy.set(false); }); call.resolve(); }
                                catch (Exception failure) { file.delete(); videoBusy.set(false); call.reject("Não foi possível abrir o player Android."); }
                            });
                        } catch (Exception failure) { videoBusy.set(false); call.reject(failure instanceof java.io.IOException ? failure.getMessage() : "Não foi possível carregar o vídeo no Android."); }
                    }); return;
                }
                if (action.equals("pickVideo")) {
                    Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("video/mp4").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    startActivityForResult(call, intent, "videoResult"); return;
                }
                if (action.equals("uploadVideo")) {
                    String uri = call.getString("uri", "");
                    if (!selectedVideos.contains(uri)) throw new IllegalArgumentException();
                    worker.execute(() -> {
                        try { call.resolve(new JSObject(new NativeApi(getContext()).uploadVideo(android.net.Uri.parse(uri)).toString())); selectedVideos.remove(uri); }
                        catch (Exception failure) { call.reject("Não foi possível enviar o vídeo. Confira a conexão e o limite de 25 MB."); }
                    }); return;
                }
                if (action.equals("exportData")) {
                    String content = call.getString("content", "");
                    if (content.length() > 8 * 1024 * 1024) throw new IllegalArgumentException();
                    Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("application/json").putExtra(Intent.EXTRA_TITLE, "tapago-exportacao.json");
                    startActivityForResult(call, intent, "exportResult"); return;
                }
                JSONObject data = new JSONObject(call.getData().toString()).put("id", call.getCallbackId());
                NativeReply reply = value -> {
                    try {
                        JSONObject response = new JSONObject(value);
                        if (response.has("error")) call.reject(response.getString("error"));
                        else call.resolve(new JSObject(response.opt("result") instanceof JSONObject ? response.getJSONObject("result").toString() : "{}"));
                    } catch (Exception failure) { call.reject("Resposta Android inválida."); }
                };
                if (action.matches("alarmSchedule|alarmClear|alarmCancel|alarmEnable")) {
                    RestAlarm.handle(activity, data, reply);
                    if (action.equals("alarmSchedule")) WorkoutTimerService.track(activity);
                    if (action.equals("alarmClear")) WorkoutTimerService.clear(activity);
                    if (action.equals("alarmCancel")) WorkoutTimerService.cancel(activity);
                } else if (action.matches("pushState|pushEnable|pushDisable|pushConfirm|pushTest")) activity.push.handle(data, reply);
                else call.reject("Ação nativa não autorizada.");
            } catch (Exception failure) { call.reject("Não foi possível concluir a ação Android."); }
        });
    }
    @ActivityCallback private void videoResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() != android.app.Activity.RESULT_OK || result.getData() == null || result.getData().getData() == null) {
            call.resolve(new JSObject().put("canceled", true).put("assets", JSONObject.NULL)); return;
        }
        var uri = result.getData().getData();
        if (!"content".equals(uri.getScheme())) { call.reject("Selecione um vídeo pelo navegador de arquivos."); return; }
        String name = "video.mp4"; long size = -1;
        try (var cursor = getContext().getContentResolver().query(uri, new String[]{android.provider.OpenableColumns.DISPLAY_NAME, android.provider.OpenableColumns.SIZE}, null, null, null)) {
            if (cursor != null && cursor.moveToFirst()) { name = cursor.getString(0); size = cursor.isNull(1) ? -1 : cursor.getLong(1); }
            if (size > 25L * 1024 * 1024) { call.reject("O vídeo deve ter até 25 MB."); return; }
            selectedVideos.add(uri.toString());
            var asset = new JSObject().put("uri", uri.toString()).put("name", name).put("mimeType", "video/mp4");
            if (size >= 0) asset.put("size", size);
            call.resolve(new JSObject().put("canceled", false).put("assets", new org.json.JSONArray().put(asset)));
        } catch (Exception failure) { call.reject("Não foi possível abrir o vídeo selecionado."); }
    }
    @ActivityCallback private void exportResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() != android.app.Activity.RESULT_OK || result.getData() == null || result.getData().getData() == null) { call.resolve(); return; }
        var uri = result.getData().getData();
        worker.execute(() -> {
            try (var output = getContext().getContentResolver().openOutputStream(uri)) {
                if (output == null) throw new IllegalStateException();
                output.write(call.getString("content", "").getBytes(StandardCharsets.UTF_8)); call.resolve();
            } catch (Exception failure) { call.reject("Não foi possível salvar a exportação."); }
        });
    }
    @PluginMethod public void http(PluginCall call) {
        worker.execute(() -> {
            try {
                ((MainActivity) getActivity()).migration.get(12, java.util.concurrent.TimeUnit.SECONDS);
                NativeApi.Result result = new NativeApi(getContext()).request(call.getString("path"), call.getString("method", "GET"), call.getString("body"));
                Object body = result.bytes.length == 0 ? JSONObject.NULL : new org.json.JSONTokener(new String(result.bytes, StandardCharsets.UTF_8)).nextValue();
                call.resolve(new JSObject().put("status", result.status).put("body", body));
            } catch (Exception failure) { call.reject("Não foi possível acessar o servidor. Sua sessão local foi preservada."); }
        });
    }
    @PluginMethod public void migrationReady(PluginCall call) {
        ((MainActivity) getActivity()).migration.whenComplete((unused, failure) -> call.resolve());
    }
    @PluginMethod public void readSnapshot(PluginCall call) {
        String key = call.getString("key");
        if (!ApiPolicy.snapshotKey(key)) { call.reject("Chave inválida."); return; }
        ((MainActivity) getActivity()).migration.whenComplete((unused, failure) -> {
            String value = getContext().getSharedPreferences("capacitor-snapshots", Context.MODE_PRIVATE).getString(key, null);
            call.resolve(new JSObject().put("value", value == null ? JSONObject.NULL : value));
        });
    }
    @PluginMethod public void writeSnapshot(PluginCall call) {
        String key = call.getString("key"), value = call.getString("value");
        if (!ApiPolicy.snapshotKey(key) || value != null && value.length() > 2 * 1024 * 1024) { call.reject("Snapshot inválido."); return; }
        synchronized (this) {
            var editor = getContext().getSharedPreferences("capacitor-snapshots", Context.MODE_PRIVATE).edit();
            if (value == null) editor.remove(key); else editor.putString(key, value);
            if (editor.commit()) call.resolve(); else call.reject("Não foi possível preservar o treino neste aparelho.");
        }
    }
    @Override protected void handleOnDestroy() { destroyed = true; if (videoDialog != null) videoDialog.dismiss(); worker.shutdownNow();thumbnailWorker.shutdownNow();thumbnails.evictAll(); }
}
