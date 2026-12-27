package com.meanfan.orbitweather;

import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;

public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        Window window = getWindow();
        View decor = window.getDecorView();
        // Transparent bars, including three-button navigation, on both sides of Android 15.
        WindowCompat.enableEdgeToEdge(window);
        WindowCompat.getInsetsController(window, decor).setSystemBarsBehavior(
            WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        );
        if (bridge == null) return;

        // Capacitor normally pads the entire WebView on Chromium < 140. Keep the
        // sky edge to edge on every version and inset only the HTML controls.
        WebView page = bridge.getWebView();
        handleDialogBack(page);
        ViewCompat.setOnApplyWindowInsetsListener(decor, (view, insets) -> {
            applyInsets(view, page, insets);
            // The WebView already ends at the keyboard. Don't shrink its visual viewport twice.
            return new WindowInsetsCompat.Builder(insets)
                .setInsets(WindowInsetsCompat.Type.ime(), Insets.NONE)
                .setVisible(WindowInsetsCompat.Type.ime(), false)
                .build();
        });
        bridge.addWebViewListener(new WebViewListener() {
            // Early dispatch can precede the new document. Reapply the actual
            // root insets even if the window dimensions have not changed.
            private void refresh(WebView view) {
                WindowInsetsCompat insets = ViewCompat.getRootWindowInsets(decor);
                if (insets != null) applyInsets(decor, view, insets);
            }

            @Override
            public void onPageCommitVisible(WebView view, String url) {
                refresh(view);
            }

            @Override
            public void onPageLoaded(WebView view) {
                refresh(view);
            }
        });
        ViewCompat.requestApplyInsets(decor);
    }

    private void handleDialogBack(WebView page) {
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            private boolean pending;

            @Override
            public void handleOnBackPressed() {
                if (pending) return;
                pending = true;
                // Let the open HTML dialog handle Back just like Escape. Only
                // fall through to the platform when no dialog is showing.
                page.evaluateJavascript(
                    "(() => { const dialog = document.querySelector('dialog[open]');" +
                    "if (!dialog) return false;" +
                    "dialog.dispatchEvent(new Event('cancel', {cancelable:true})); return true; })()",
                    handled -> {
                        pending = false;
                        if ("true".equals(handled) || isFinishing() || isDestroyed()) return;
                        setEnabled(false);
                        try {
                            getOnBackPressedDispatcher().onBackPressed();
                        } finally {
                            setEnabled(true);
                        }
                    }
                );
            }
        });
    }

    private static void applyInsets(View decor, WebView page, WindowInsetsCompat insets) {
        Insets safe = insets.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout());
        int ime = WindowInsetsCompat.Type.ime();
        int keyboard = insets.isVisible(ime) ? insets.getInsets(ime).bottom : 0;
        decor.setPadding(0, 0, 0, keyboard);
        float scale = decor.getResources().getDisplayMetrics().density;
        page.evaluateJavascript(
            "((s)=>{" +
            inset("top", safe.top, scale) +
            inset("right", safe.right, scale) +
            inset("bottom", Math.max(0, safe.bottom - keyboard), scale) +
            inset("left", safe.left, scale) +
            "})(document.documentElement.style)", null
        );
    }

    private static String inset(String edge, int pixels, float density) {
        return "s.setProperty('--safe-area-inset-" + edge + "','" + (int) Math.ceil(pixels / density) + "px');";
    }
}
