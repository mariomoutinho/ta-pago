package br.com.coletivopindorama.tapago;

import android.content.Context;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.*;
import org.json.JSONObject;

final class NativeApi {
    private final SessionVault vault;
    private final Context context;
    private static final ScheduledExecutorService DEADLINES = Executors.newSingleThreadScheduledExecutor();
    NativeApi(Context context) { this.context = context.getApplicationContext(); vault = new SessionVault(context); }
    String authenticate(HttpURLConnection connection) throws Exception {
        String token = vault.read();
        if (!token.isEmpty()) {
            connection.setRequestProperty("Authorization", "Bearer " + token);
            // Compatibilidade com CGI que não encaminha Authorization; não cria cookie no JavaScript.
            connection.setRequestProperty("Cookie", "tapago_session_php=" + token);
        }
        return token;
    }
    android.webkit.WebResourceResponse stream(String path, String range) throws Exception {
        ApiPolicy.path(path);
        HttpURLConnection connection = (HttpURLConnection) new URL(NavigationPolicy.ORIGIN + path).openConnection();
        try {
            connection.setInstanceFollowRedirects(false); connection.setConnectTimeout(10000); connection.setReadTimeout(20000);
            connection.setRequestProperty("X-Requested-With", "TaPago");
            authenticate(connection);
            if (range != null && range.matches("bytes=\\d*-\\d*")) connection.setRequestProperty("Range", range);
            int status = connection.getResponseCode();
            if (status >= 300 && status < 400) throw new IOException("Redirecionamento bloqueado");
            InputStream source = status >= 400 ? connection.getErrorStream() : connection.getInputStream();
            InputStream input = source == null ? new ByteArrayInputStream(new byte[0]) : source;
            var headers = new java.util.HashMap<String, String>(); headers.put("Cache-Control", "no-store"); headers.put("X-Content-Type-Options", "nosniff");
            for (String name : new String[]{"Content-Length", "Content-Range", "Accept-Ranges"}) if (connection.getHeaderField(name) != null) headers.put(name, connection.getHeaderField(name));
            String mime = connection.getContentType();
            return new android.webkit.WebResourceResponse(mime == null ? "application/octet-stream" : mime.split(";")[0], null, status, status < 400 ? "OK" : "Error", headers, new FilterInputStream(input) {
                @Override public void close() throws IOException { try { super.close(); } finally { connection.disconnect(); } }
            });
        } catch (Exception failure) { connection.disconnect(); throw failure; }
    }
    File exerciseVideo(String path) throws Exception {
        ExerciseVideoDownload.path(path);
        HttpURLConnection connection = (HttpURLConnection) new URL(NavigationPolicy.ORIGIN + path).openConnection();
        ScheduledFuture<?> deadline = DEADLINES.schedule(connection::disconnect, 90, TimeUnit.SECONDS);
        try {
            connection.setInstanceFollowRedirects(false); connection.setConnectTimeout(10000); connection.setReadTimeout(20000);
            connection.setRequestProperty("X-Requested-With", "TaPago"); connection.setRequestProperty("Accept-Encoding", "identity");
            if (authenticate(connection).isEmpty()) throw new IOException("Entre novamente na sua conta para carregar o vídeo.");
            return ExerciseVideoDownload.copy(connection, context.getCacheDir());
        } finally { deadline.cancel(false); connection.disconnect(); }
    }
    ExerciseVideoRanges exerciseVideoRanges(String path) {
        ExerciseVideoDownload.path(path);
        return new ExerciseVideoRanges(()->{
            HttpURLConnection connection=(HttpURLConnection)new URL(NavigationPolicy.ORIGIN+path).openConnection();
            try{
                connection.setConnectTimeout(5000);connection.setReadTimeout(8000);connection.setRequestProperty("Accept-Encoding","identity");
                if(authenticate(connection).isEmpty())throw new IOException("Entre na sua conta");
                return connection;
            }catch(Exception failure){connection.disconnect();throw new IOException("Miniatura indisponível",failure);}
        });
    }
    JSONObject uploadVideo(android.net.Uri uri) throws Exception {
        HttpURLConnection connection = (HttpURLConnection) new URL(NavigationPolicy.ORIGIN + "/api/exercise-videos").openConnection();
        ScheduledFuture<?> deadline = DEADLINES.schedule(connection::disconnect, 180, TimeUnit.SECONDS);
        try (var descriptor = context.getContentResolver().openAssetFileDescriptor(uri, "r")) {
            if (descriptor == null || descriptor.getLength() > 25L * 1024 * 1024) throw new IOException("O vídeo deve ter até 25 MB.");
            connection.setInstanceFollowRedirects(false); connection.setRequestMethod("PUT"); connection.setConnectTimeout(10000); connection.setReadTimeout(20000); connection.setDoOutput(true);
            connection.setRequestProperty("Content-Type", "video/mp4"); connection.setRequestProperty("X-Requested-With", "TaPago"); connection.setRequestProperty("X-Client-Platform", "native");
            if (authenticate(connection).isEmpty()) throw new IOException("Entre na sua conta.");
            if (descriptor.getLength() >= 0) connection.setFixedLengthStreamingMode(descriptor.getLength()); else connection.setChunkedStreamingMode(8192);
            try (var input = descriptor.createInputStream(); var output = connection.getOutputStream()) {
                byte[] buffer = new byte[8192]; int count; long size = 0;
                while ((count = input.read(buffer)) != -1) { size += count; if (size > 25L * 1024 * 1024) throw new IOException("O vídeo deve ter até 25 MB."); output.write(buffer, 0, count); }
            }
            int status = connection.getResponseCode();
            try (var input = status >= 400 ? connection.getErrorStream() : connection.getInputStream(); var output = new ByteArrayOutputStream()) {
                if (input == null) throw new IOException("Envio indisponível.");
                byte[] buffer = new byte[1024]; int count;
                while ((count = input.read(buffer)) != -1) { if (output.size() + count > 65536) throw new IOException("Resposta inválida."); output.write(buffer, 0, count); }
                JSONObject result = new JSONObject(output.toString(StandardCharsets.UTF_8.name()));
                if (status != 201) throw new IOException(result.optString("error", "Não foi possível enviar o vídeo."));
                return result;
            }
        } finally { deadline.cancel(false); connection.disconnect(); }
    }
    static final class Result {
        final int status; final String mime; final byte[] bytes;
        Result(int status, String mime, byte[] bytes) { this.status=status; this.mime=mime; this.bytes=bytes; }
    }
    Result request(String path, String method, String body) throws Exception {
        ApiPolicy.path(path);
        if (!method.matches("GET|POST|PUT|PATCH|DELETE")) throw new IllegalArgumentException("Método inválido");
        if (body != null && body.length() > 4 * 1024 * 1024) throw new IllegalArgumentException("Requisição muito grande");
        HttpURLConnection connection = (HttpURLConnection) new URL(NavigationPolicy.ORIGIN + path).openConnection();
        ScheduledFuture<?> deadline = DEADLINES.schedule(connection::disconnect, method.equals("GET") ? 20 : 45, TimeUnit.SECONDS);
        try {
            connection.setInstanceFollowRedirects(false); connection.setConnectTimeout(10000); connection.setReadTimeout(20000);
            connection.setRequestMethod(method);
            connection.setRequestProperty("X-Requested-With", "TaPago"); connection.setRequestProperty("X-Client-Platform", "native");
            // Transporte nativo não usa CORS. O backend mantém sua política estrita para navegadores.
            connection.setRequestProperty("Accept", "application/json");
            authenticate(connection);
            if (body != null) {
                connection.setRequestProperty("Content-Type", "application/json"); connection.setDoOutput(true);
                try (OutputStream output = connection.getOutputStream()) { output.write(body.getBytes(StandardCharsets.UTF_8)); }
            }
            int status = connection.getResponseCode();
            if (status >= 300 && status < 400) throw new IOException("Redirecionamento de API bloqueado");
            byte[] bytes;
            try (InputStream input = status >= 400 ? connection.getErrorStream() : connection.getInputStream(); ByteArrayOutputStream output = new ByteArrayOutputStream()) {
                if (input != null) { byte[] buffer = new byte[8192]; int count; while ((count = input.read(buffer)) != -1) { if (output.size() + count > 8 * 1024 * 1024) throw new IOException("Resposta muito grande"); output.write(buffer, 0, count); } }
                bytes = output.toByteArray();
            }
            if (status >= 200 && status < 300 && (path.equals("/api/auth/login") || path.equals("/api/auth/register"))) {
                JSONObject value = new JSONObject(new String(bytes, StandardCharsets.UTF_8));
                vault.write(value.getString("token")); value.remove("token"); bytes = value.toString().getBytes(StandardCharsets.UTF_8);
            }
            if (status >= 200 && status < 300 && path.equals("/api/auth/logout")) vault.clear();
            String mime = connection.getContentType();
            return new Result(status, mime == null ? "application/octet-stream" : mime.split(";")[0], bytes);
        } finally { deadline.cancel(false); connection.disconnect(); }
    }
}
