package br.com.coletivopindorama.tapago;

import android.content.Context;
import android.webkit.*;
import java.util.concurrent.CompletableFuture;
import org.json.*;

/** Leitura local da origem antiga, sem abrir o site nem apagar seus dados. */
final class LegacyStorage {
    static CompletableFuture<Void> read(MainActivity activity) {
        CompletableFuture<Void> ready = new CompletableFuture<>();
        var preferences = activity.getSharedPreferences("capacitor-snapshots", Context.MODE_PRIVATE);
        if (preferences.getBoolean("legacyImported", false)) { ready.complete(null); return ready; }
        WebView old = new WebView(activity); old.getSettings().setJavaScriptEnabled(true); old.getSettings().setDomStorageEnabled(true);
        old.setAlpha(0); old.setImportantForAccessibility(android.view.View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS);
        activity.addContentView(old, new android.view.ViewGroup.LayoutParams(1, 1));
        Runnable finish = () -> {
            if (ready.complete(null)) {
                if (old.getParent() instanceof android.view.ViewGroup parent) parent.removeView(old);
                old.destroy();
            }
        };
        activity.getWindow().getDecorView().postDelayed(finish, 10000);
        old.setWebViewClient(new WebViewClient() {
            @Override public void onPageFinished(WebView view, String url) {
                old.evaluateJavascript("JSON.stringify(Object.fromEntries(Object.keys(localStorage).filter(k=>k.startsWith('tapago.execution.')||k==='tapago.theme').map(k=>[k,localStorage.getItem(k)])))", raw -> {
                    if (ready.isDone()) return;
                    try {
                        String decoded = (String) new JSONTokener(raw).nextValue(); JSONObject values = new JSONObject(decoded);
                        var editor = preferences.edit();
                        for (var keys = values.keys(); keys.hasNext();) {
                            String key = keys.next();
                            if (ApiPolicy.snapshotKey(key) && !preferences.contains(key)) editor.putString(key, values.getString(key));
                            if (key.equals("tapago.theme")) {
                                var settings = activity.getSharedPreferences("CapacitorStorage", Context.MODE_PRIVATE);
                                if (!settings.contains(key)) settings.edit().putString(key, values.getString(key)).commit();
                            }
                        }
                        if (!editor.putBoolean("legacyImported", true).commit()) throw new IllegalStateException();
                    } catch (Exception ignored) { /* Não marca importação concluída; tentar novamente na próxima abertura. */ }
                    finish.run();
                });
            }
        });
        old.loadDataWithBaseURL(NavigationPolicy.ORIGIN + "/", "<!doctype html><title>Migração local</title>", "text/html", "UTF-8", null);
        return ready;
    }
}
