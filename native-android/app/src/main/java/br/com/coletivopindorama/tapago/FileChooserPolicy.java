package br.com.coletivopindorama.tapago;

import java.util.Locale;

final class FileChooserPolicy {
    static boolean captureImage(boolean capture, String[] types) {
        if (!capture || types == null) return false;
        for (String value : types) if (value != null) {
            for (String type : value.split(",")) if (type.trim().toLowerCase(Locale.ROOT).startsWith("image/")) return true;
        }
        return false;
    }
}
