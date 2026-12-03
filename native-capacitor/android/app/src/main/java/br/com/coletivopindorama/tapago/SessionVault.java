package br.com.coletivopindorama.tapago;

import android.content.Context;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import android.webkit.CookieManager;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/** Apenas ciphertext em arquivo privado; chave AES não exportável do Android Keystore. */
final class SessionVault {
    private final Context context;
    private static final String ALIAS = "tapago.capacitor.session.v1";
    SessionVault(Context context) { this.context = context.getApplicationContext(); }
    private SecretKey key() throws Exception {
        KeyStore store = KeyStore.getInstance("AndroidKeyStore"); store.load(null);
        if (store.containsAlias(ALIAS)) return (SecretKey) store.getKey(ALIAS, null);
        KeyGenerator generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        generator.init(new KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT).setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build());
        return generator.generateKey();
    }
    synchronized String read() throws Exception {
        String value = context.getSharedPreferences("capacitor-vault", Context.MODE_PRIVATE).getString("session", "");
        if (value.isEmpty()) return "";
        String[] fields = value.split(":", 2);
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.DECRYPT_MODE, key(), new GCMParameterSpec(128, Base64.decode(fields[0], Base64.NO_WRAP)));
        return new String(cipher.doFinal(Base64.decode(fields[1], Base64.NO_WRAP)), StandardCharsets.UTF_8);
    }
    synchronized void write(String value) throws Exception {
        if (!value.matches("[a-f0-9]{64}")) throw new IllegalArgumentException("Sessão inválida");
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding"); cipher.init(Cipher.ENCRYPT_MODE, key());
        String encrypted = Base64.encodeToString(cipher.getIV(), Base64.NO_WRAP) + ":" + Base64.encodeToString(cipher.doFinal(value.getBytes(StandardCharsets.UTF_8)), Base64.NO_WRAP);
        if (!context.getSharedPreferences("capacitor-vault", Context.MODE_PRIVATE).edit().putString("session", encrypted).commit()) throw new IllegalStateException("Sessão não persistida");
    }
    void importCookie() throws Exception {
        if (!read().isEmpty()) return;
        String cookies = CookieManager.getInstance().getCookie(NavigationPolicy.ORIGIN + "/api");
        if (cookies != null) for (String cookie : cookies.split(";")) {
            String[] pair = cookie.trim().split("=", 2);
            if (pair.length == 2 && pair[0].equals("tapago_session_php") && pair[1].matches("[a-f0-9]{64}")) { write(pair[1]); return; }
        }
    }
    void clear() {
        context.getSharedPreferences("capacitor-vault", Context.MODE_PRIVATE).edit().remove("session").commit();
        CookieManager.getInstance().setCookie(NavigationPolicy.ORIGIN, "tapago_session_php=; Path=/; Max-Age=0; Secure; HttpOnly; SameSite=Strict");
        CookieManager.getInstance().flush();
    }
}
