package md.abby.streetfighter6;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.res.AssetManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.Collections;
import java.util.Locale;
import java.util.Map;

/** 以 WebView 顯示 App 內置的網站檔案，不使用網絡 */
public class MainActivity extends Activity {
    /** 沿用網站的網域，App 內複製的分享連結便可以直接在瀏覽器開啟 */
    private static final String HOST = "streetfighter6.abby.md";
    private static final String HOME = "https://" + HOST + "/";

    /** 頁首的底色（src/app/globals.css 的 --card），狀態列與它相連 */
    private static final String LIGHT = "#ffffff";
    private static final String DARK = "#161c26";

    private static final Map<String, String> MIME = Map.ofEntries(
            Map.entry("html", "text/html"),
            Map.entry("js", "text/javascript"),
            Map.entry("css", "text/css"),
            Map.entry("json", "application/json"),
            Map.entry("txt", "text/plain"),
            Map.entry("webp", "image/webp"),
            Map.entry("png", "image/png"),
            Map.entry("svg", "image/svg+xml"),
            Map.entry("ico", "image/x-icon"),
            Map.entry("woff2", "font/woff2"));

    /** 把網站目前的深淺色告訴 App，用來設定狀態列 */
    private static final String WATCH_THEME =
            "(()=>{const c=document.documentElement.classList,f=()=>App.theme(c.contains('dark'));"
                    + "f();new MutationObserver(f).observe(document.documentElement,{attributeFilter:['class']})})()";

    /** 有視窗或側欄開啟時，返回鍵先關閉它 */
    private static final String CLOSE_DIALOG =
            "(()=>{if(!document.querySelector('[role=dialog]'))return false;"
                    + "(document.activeElement||document.body).dispatchEvent("
                    + "new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));return true})()";

    private FrameLayout root;
    private WebView web;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        root = new FrameLayout(this);
        web = new WebView(this);
        web.setBackgroundColor(Color.TRANSPARENT);
        root.addView(web);
        fitSystemBars();
        setContentView(root);
        boolean night = (getResources().getConfiguration().uiMode & 0x30) == 0x20; // UI_MODE_NIGHT_YES
        applyTheme(night);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true); // 語言、模式和收藏的連段
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        web.addJavascriptInterface(new Bridge(), "App");
        web.setWebViewClient(new Client());

        if (state == null || web.restoreState(state) == null) web.loadUrl(HOME);
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        web.saveState(out);
    }

    @Override
    protected void onDestroy() {
        root.removeView(web);
        web.destroy();
        super.onDestroy();
    }

    @SuppressWarnings("deprecation") // manifest 已停用新的返回手勢回呼
    @Override
    public void onBackPressed() {
        web.evaluateJavascript(CLOSE_DIALOG, closed -> {
            if ("true".equals(closed)) return;
            if (web.canGoBack()) web.goBack();
            else finish();
        });
    }

    @SuppressWarnings("deprecation")
    private void fitSystemBars() {
        if (Build.VERSION.SDK_INT < 30) return; // 舊版本的內容本來就不會伸到狀態列後面
        getWindow().setDecorFitsSystemWindows(false);
        getWindow().setStatusBarColor(Color.TRANSPARENT);
        getWindow().setNavigationBarColor(Color.TRANSPARENT);
        root.setOnApplyWindowInsetsListener((v, insets) -> {
            android.graphics.Insets i = insets.getInsets(
                    WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
            v.setPadding(i.left, i.top, i.right, i.bottom);
            return WindowInsets.CONSUMED;
        });
    }

    @SuppressWarnings("deprecation")
    private void applyTheme(boolean dark) {
        int color = Color.parseColor(dark ? DARK : LIGHT);
        root.setBackgroundColor(color);
        if (Build.VERSION.SDK_INT >= 30) {
            int light = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
                    | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
            WindowInsetsController c = getWindow().getInsetsController();
            if (c != null) c.setSystemBarsAppearance(dark ? 0 : light, light);
        } else {
            getWindow().setStatusBarColor(color);
            getWindow().setNavigationBarColor(color);
            getWindow().getDecorView().setSystemUiVisibility(
                    dark ? 0 : View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
        }
    }

    private class Bridge {
        @JavascriptInterface
        public void theme(boolean dark) {
            runOnUiThread(() -> applyTheme(dark));
        }
    }

    private class Client extends WebViewClient {
        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            Uri url = request.getUrl();
            if (HOST.equals(url.getHost())) return false;
            try {
                startActivity(new Intent(Intent.ACTION_VIEW, url).addCategory(Intent.CATEGORY_BROWSABLE));
            } catch (ActivityNotFoundException e) {
                // 裝置沒有可以開啟連結的 App
            }
            return true;
        }

        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            Uri url = request.getUrl();
            if (!HOST.equals(url.getHost())) return null;
            String path = url.getPath() == null ? "" : url.getPath().replaceFirst("^/+", "");
            boolean page = path.isEmpty() || path.endsWith("/") || path.lastIndexOf('.') <= path.lastIndexOf('/');
            String file = page ? (path + "/index.html").replaceAll("/+", "/").replaceFirst("^/", "") : path;
            try {
                return respond(file, 200, "OK");
            } catch (IOException missing) {
                try {
                    return respond("404.html", 404, "Not Found");
                } catch (IOException e) {
                    return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found",
                            Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
                }
            }
        }

        @Override
        public void onPageFinished(WebView view, String url) {
            view.evaluateJavascript(WATCH_THEME, null);
        }

        private WebResourceResponse respond(String file, int status, String reason) throws IOException {
            InputStream in = getAssets().open(file, AssetManager.ACCESS_STREAMING);
            String mime = MIME.getOrDefault(file.substring(file.lastIndexOf('.') + 1).toLowerCase(Locale.ROOT),
                    "application/octet-stream");
            boolean text = mime.startsWith("text/") || mime.endsWith("json") || mime.endsWith("xml");
            return new WebResourceResponse(mime, text ? "utf-8" : null, status, reason,
                    Map.of("Cache-Control", "no-cache"), in);
        }
    }
}
