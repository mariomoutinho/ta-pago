package br.com.coletivopindorama.tapago;

import java.net.URI;

final class ApiPolicy {
    static String path(String value) {
        if (value == null || value.length() > 4096 || !value.startsWith("/api/") || value.contains("\\") || value.contains("\r") || value.contains("\n")) throw new IllegalArgumentException("Caminho inválido");
        URI uri = URI.create(value);
        String decoded = uri.getPath();
        if (uri.isAbsolute() || uri.getRawAuthority() != null || uri.getFragment() != null || !decoded.startsWith("/api/") || decoded.contains("..") || decoded.contains("//") || decoded.contains("\\") || decoded.indexOf('\0') >= 0 || decoded.contains("%")) throw new IllegalArgumentException("Caminho inválido");
        return value;
    }
    static boolean snapshotKey(String key) { return key != null && key.startsWith("tapago.execution.") && key.length() <= 400; }
}
