package br.com.coletivopindorama.tapago;

import java.io.*;
import java.net.HttpURLConnection;

/** Arquivo temporário privado para o player Android; nunca expõe a sessão em uma URL. */
final class ExerciseVideoDownload {
    static final long LIMIT = 25L * 1024 * 1024;
    static String path(String value) {
        if (value == null || !value.matches("/api/exercise-videos/[a-f0-9]{64}/[a-f0-9]{32}\\.mp4")) throw new IllegalArgumentException("Vídeo indisponível.");
        return value;
    }
    static File copy(HttpURLConnection connection, File directory) throws IOException {
        File file = null;
        try {
            int status = connection.getResponseCode();
            if (status == 401) throw new IOException("Entre novamente na sua conta para carregar o vídeo.");
            if (status == 403 || status == 404) throw new IOException("Este vídeo não está disponível para sua conta. Peça ao professor para conferir o vídeo da prescrição.");
            if (status != 200) throw new IOException("Não foi possível baixar o vídeo. Tente novamente.");
            String type = connection.getContentType();
            if (type == null || !type.split(";")[0].trim().equalsIgnoreCase("video/mp4")) throw new IOException("O servidor não retornou um vídeo MP4 válido.");
            long expected = connection.getContentLengthLong();
            if (expected > LIMIT) throw new IOException("O vídeo ultrapassa o limite de 25 MB.");
            file = File.createTempFile("exercise-video-", ".mp4", directory);
            long size = 0;
            try (InputStream input = connection.getInputStream(); OutputStream output = new FileOutputStream(file)) {
                byte[] buffer = new byte[65536]; int count;
                while ((count = input.read(buffer)) != -1) {
                    size += count;
                    if (size > LIMIT || Thread.currentThread().isInterrupted()) throw new IOException("O carregamento do vídeo foi interrompido.");
                    output.write(buffer, 0, count);
                }
            }
            if (size == 0 || (expected >= 0 && size != expected)) throw new IOException("O download do vídeo ficou incompleto. Tente novamente.");
            return file;
        } catch (IOException | RuntimeException failure) {
            if (file != null) file.delete();
            throw failure;
        } finally { connection.disconnect(); }
    }
}
