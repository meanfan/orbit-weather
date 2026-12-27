package com.meanfan.orbitweather;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.fail;

import android.content.pm.ActivityInfo;
import android.os.SystemClock;
import android.util.Log;
import android.view.View;
import android.view.Window;
import android.webkit.WebView;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;
import org.junit.Test;
import org.junit.runner.RunWith;

@RunWith(AndroidJUnit4.class)
public class SystemBarsTest {
    private static String evaluate(ActivityScenario<MainActivity> scenario, String script) throws Exception {
        CompletableFuture<String> value = new CompletableFuture<>();
        scenario.onActivity(activity -> activity.getBridge().getWebView().evaluateJavascript(script, value::complete));
        return value.get(10, TimeUnit.SECONDS);
    }

    private static void waitForLayout(ActivityScenario<MainActivity> scenario, boolean hidden, boolean landscape) throws Exception {
        long limit = SystemClock.uptimeMillis() + 30000;
        String result = "";
        while (SystemClock.uptimeMillis() < limit) {
            SystemClock.sleep(250);
            CompletableFuture<String> state = new CompletableFuture<>();
            scenario.onActivity(activity -> {
                Window window = activity.getWindow();
                View root = window.getDecorView();
                WebView page = activity.getBridge().getWebView();
                WindowInsetsCompat insets = ViewCompat.getRootWindowInsets(root);
                WindowInsetsControllerCompat bars = WindowCompat.getInsetsController(window, root);
                if (insets == null || insets.isVisible(WindowInsetsCompat.Type.statusBars()) == hidden
                    || insets.isVisible(WindowInsetsCompat.Type.navigationBars()) == hidden) {
                    state.complete("bar visibility");
                    return;
                }
                if (bars.isAppearanceLightStatusBars() || bars.isAppearanceLightNavigationBars()) {
                    state.complete("icon contrast");
                    return;
                }
                if ((root.getWidth() > root.getHeight()) != landscape || root.getWidth() != page.getWidth()
                    || root.getHeight() != page.getHeight()) {
                    state.complete("WebView does not fill the requested orientation");
                    return;
                }
                Insets safe = insets.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout());
                page.evaluateJavascript("""
                    (() => {
                      const app = document.querySelector('.app')
                      const sky = document.querySelector('.weather-world canvas')
                      if (!app || !sky) return 'not loaded'
                      const style = getComputedStyle(app)
                      const actual = ['Top','Right','Bottom','Left'].map(side => parseFloat(style['padding'+side]) * devicePixelRatio)
                      const expected = [%d,%d,%d,%d]
                      if (actual.some((v,i) => Math.abs(expected[i]-v) > devicePixelRatio)) return [actual,expected]
                      const bounds = sky.getBoundingClientRect()
                      return bounds.top===0 && bounds.left===0 && Math.abs(bounds.bottom-innerHeight)<1
                        && Math.abs(bounds.right-innerWidth)<1
                    })()
                    """.formatted(safe.top, safe.right, safe.bottom, safe.left), state::complete);
            });
            String next = state.get(15, TimeUnit.SECONDS);
            if (!next.equals(result)) Log.i("SystemBarsCheck", "hidden=" + hidden + ", landscape=" + landscape + ", " + next);
            result = next;
            if ("true".equals(result)) return;
        }
        fail("hidden=" + hidden + ", landscape=" + landscape + ", last layout check=" + result);
    }

    private static void tap(ActivityScenario<MainActivity> scenario, String label) throws Exception {
        String script = """
            (() => {
              const buttons = [...document.querySelectorAll('button')]
              const b = buttons.find(b => b.getAttribute('aria-label') === '%s' || b.innerText === '%s')
              if (!b) return false
              b.click()
              return true
            })()
            """.formatted(label, label);
        for (int i = 0; i < 30; i++) {
            if ("true".equals(evaluate(scenario, script))) return;
            SystemClock.sleep(150);
        }
        assertEquals("Button " + label, "true", evaluate(scenario, script));
    }

    @Test
    public void weatherCoversSystemBarsAndFullscreenRestores() throws Exception {
        try (ActivityScenario<MainActivity> scene = ActivityScenario.launch(MainActivity.class)) {
            scene.onActivity(a -> a.setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_PORTRAIT));
            waitForLayout(scene, false, false);
            tap(scene, "设置");
            tap(scene, "全屏隐藏");
            waitForLayout(scene, true, false);
            scene.onActivity(a -> a.setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_LANDSCAPE));
            waitForLayout(scene, true, true);
            tap(scene, "透明显示");
            waitForLayout(scene, false, true);
        }
    }
}
