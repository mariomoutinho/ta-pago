package br.com.coletivopindorama.tapago;

import android.os.Bundle;
import android.content.Intent;
import android.webkit.*;
import com.getcapacitor.*;
import java.io.ByteArrayInputStream;
import java.util.Map;
import java.util.concurrent.CompletableFuture;

public class MainActivity extends BridgeActivity {
    private static MainActivity current;
    NativePush push;
    final CompletableFuture<Void> migration = new CompletableFuture<>();
    boolean resumed;
    @Override public void onCreate(Bundle state) {
        registerPlugin(TaPagoPlatformPlugin.class);
        super.onCreate(state); current = this;
        try { new SessionVault(this).importCookie(); } catch (Exception ignored) { /* Não remove a sessão antiga se o Keystore estiver indisponível. */ }
        push = new NativePush(this);
        LegacyStorage.read(this).whenComplete((unused, failure) -> migration.complete(null));
        getBridge().setWebViewClient(new BridgeWebViewClient(getBridge()) {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                String url = request.getUrl().toString();
                if (request.isForMainFrame() && NavigationPolicy.internal(url)) {
                    view.loadUrl("https://localhost" + url.substring(NavigationPolicy.ORIGIN.length())); return true;
                }
                return super.shouldOverrideUrlLoading(view, request);
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                var uri = request.getUrl();
                if ("https".equals(uri.getScheme()) && "localhost".equals(uri.getHost()) && uri.getPath() != null && uri.getPath().startsWith("/api/")) {
                    try {
                        if (!request.getMethod().equals("GET")) throw new IllegalArgumentException();
                        return new NativeApi(MainActivity.this).stream(uri.getEncodedPath() + (uri.getEncodedQuery() == null ? "" : "?" + uri.getEncodedQuery()), request.getRequestHeaders().getOrDefault("Range", request.getRequestHeaders().get("range")));
                    } catch (Exception failure) {
                        return new WebResourceResponse("text/plain", "UTF-8", 503, "Unavailable", java.util.Collections.singletonMap("Cache-Control", "no-store"), new ByteArrayInputStream(new byte[0]));
                    }
                }
                return super.shouldInterceptRequest(view, request);
            }
        });
        navigate(getIntent());
    }
    private void navigate(Intent intent) {
        if (intent.getBooleanExtra("acknowledgeRestAlarm", false)) RestAlarmInteraction.acknowledge();
        String deepLink = intent.getData() != null && BuildConfig.DEEP_LINK_SCHEME.equals(intent.getData().getScheme()) ? "tapago:" + intent.getDataString().substring(BuildConfig.DEEP_LINK_SCHEME.length() + 1) : null;
        String url = intent.hasExtra("notificationId") ? PushPolicy.target(intent.getStringExtra("notificationId")) : deepLink == null ? null : NavigationPolicy.appLink(deepLink);
        if (url != null && NavigationPolicy.internal(url)) getBridge().getWebView().post(() -> getBridge().getWebView().loadUrl("https://localhost" + url.substring(NavigationPolicy.ORIGIN.length())));
    }
    @Override protected void onNewIntent(Intent intent) { super.onNewIntent(intent); setIntent(intent); navigate(intent); }
    @Override public void onResume() { super.onResume(); resumed = true; pushChanged(); }
    @Override public void onUserInteraction() { super.onUserInteraction(); RestAlarmInteraction.acknowledge(); }
    @Override public void onPause() { resumed = false; super.onPause(); }
    @Override public void onDestroy() { if (current == this) current = null; super.onDestroy(); }
    @Override public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(requestCode, permissions, results);
        if (requestCode == NativePush.PERMISSION && push != null) push.permissionResult();
    }
    static void pushChanged() {
        MainActivity activity = current;
        if (activity != null && activity.getBridge() != null) activity.runOnUiThread(() -> activity.getBridge().getWebView().evaluateJavascript("window.dispatchEvent(new Event('tapago-native-push'))", null));
    }
}
