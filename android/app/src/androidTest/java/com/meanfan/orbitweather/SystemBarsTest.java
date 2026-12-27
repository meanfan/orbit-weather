package com.meanfan.orbitweather;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.fail;

import android.content.pm.ActivityInfo;
import android.os.SystemClock;
import android.util.Log;
import android.view.KeyEvent;
import android.view.View;
import android.view.Window;
import android.webkit.WebView;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import androidx.lifecycle.Lifecycle;
import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;
import org.junit.Test;
import org.junit.runner.RunWith;

@RunWith(AndroidJUnit4.class)
public class SystemBarsTest {
    // A WebView drawing weather continuously may never leave the emulator's
    // main queue idle. Poll the actual layout and dialog states instead.
    private static void onMain(ActivityScenario<MainActivity> scene, ActivityScenario.ActivityAction<MainActivity> action) {
        InstrumentationRegistry.getInstrumentation().runOnMainSync(() -> scene.onActivity(action));
    }

    private static String evaluate(ActivityScenario<MainActivity> scenario, String script) throws Exception {
        CompletableFuture<String> value = new CompletableFuture<>();
        onMain(scenario, activity -> activity.getBridge().getWebView().evaluateJavascript(script, value::complete));
        return value.get(10, TimeUnit.SECONDS);
    }

    private static void waitForLayout(ActivityScenario<MainActivity> scenario, boolean hidden, boolean landscape) throws Exception {
        long limit = SystemClock.uptimeMillis() + 30000;
        String result = "";
        while (SystemClock.uptimeMillis() < limit) {
            SystemClock.sleep(250);
            CompletableFuture<String> state = new CompletableFuture<>();
            onMain(scenario, activity -> {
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
                      if (!app || !sky || getComputedStyle(sky.parentElement).opacity !== '1') return 'not loaded'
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

    private static void tap(ActivityScenario<MainActivity> scenario, String zh, String en) throws Exception {
        String script = """
            (() => {
              const label = document.documentElement.lang === 'en' ? '%s' : '%s'
              const buttons = [...document.querySelectorAll('button')]
              const b = buttons.find(b => b.getAttribute('aria-label') === label || b.innerText.trim() === label)
              if (!b) return false
              b.click()
              return true
            })()
            """.formatted(en, zh);
        for (int i = 0; i < 30; i++) {
            if ("true".equals(evaluate(scenario, script))) return;
            SystemClock.sleep(150);
        }
        assertEquals("Button " + en, "true", evaluate(scenario, script));
    }

    private static void waitForPanel(ActivityScenario<MainActivity> scene, String panel) throws Exception {
        String script = panel == null
            ? "!!document.querySelector('.app') && !document.querySelector('dialog') && !document.body.style.overflow"
            : "!!document.querySelector('dialog." + panel + "-popup[open]')";
        for (int i = 0; i < 60; i++) {
            if ("true".equals(evaluate(scene, script))) {
                onMain(scene, a -> assertEquals(Lifecycle.State.RESUMED, a.getLifecycle().getCurrentState()));
                return;
            }
            SystemClock.sleep(150);
        }
        fail("Expected " + (panel == null ? "weather page" : panel) + ", got " +
            evaluate(scene, "document.querySelector('dialog[open]')?.className"));
    }

    private static void back(ActivityScenario<MainActivity> scene, String from, String to) throws Exception {
        Log.i("SystemBarsCheck", "Back from " + from);
        waitForPanel(scene, from);
        InstrumentationRegistry.getInstrumentation().sendKeyDownUpSync(KeyEvent.KEYCODE_BACK);
        waitForPanel(scene, to);
    }

    private static void resumeAtForecast(ActivityScenario<MainActivity> scene) throws Exception {
        // Sample the first visible frame without running a second animation loop.
        Log.i("SystemBarsCheck", "Scrolling to forecast");
        evaluate(scene, """
            (() => {
              scrollTo(0, document.body.scrollHeight)
              const world = document.querySelector('.weather-world')
              const canvas = world.querySelector('canvas')
              const intact = () => canvas.isConnected && canvas.width > 0 && canvas.height > 0 &&
                getComputedStyle(world).opacity === '1' && scrollY > 0
              let firstFrame
              function visible() {
                if (!document.hidden) requestAnimationFrame(() => { firstFrame = intact() })
              }
              document.addEventListener('visibilitychange', visible)
              window.finishResumeCheck = () => {
                if (firstFrame === undefined) return null
                document.removeEventListener('visibilitychange', visible)
                return firstFrame && intact()
              }
            })()
            """);
        Log.i("SystemBarsCheck", "Stopping activity");
        scene.moveToState(Lifecycle.State.CREATED);
        Log.i("SystemBarsCheck", "Resuming activity");
        scene.moveToState(Lifecycle.State.RESUMED);
        waitForLayout(scene, false, false);
        String result = evaluate(scene, "finishResumeCheck()");
        for (int i = 0; "null".equals(result) && i < 30; i++) {
            SystemClock.sleep(150);
            result = evaluate(scene, "finishResumeCheck()");
        }
        assertEquals("Weather background stayed visible after resume", "true", result);
        Log.i("SystemBarsCheck", "First frame at forecast intact");
        evaluate(scene, "scrollTo(0, 0)");
    }

    @Test(timeout = 360000)
    public void fullscreenRotationAndSystemBackKeepWeatherInForeground() throws Exception {
        try (ActivityScenario<MainActivity> scene = ActivityScenario.launch(MainActivity.class)) {
            onMain(scene, a -> a.setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_PORTRAIT));
            waitForLayout(scene, false, false);
            resumeAtForecast(scene);
            tap(scene, "设置", "Settings");
            tap(scene, "全屏隐藏", "Fullscreen");
            waitForLayout(scene, true, false);
            onMain(scene, a -> a.setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_LANDSCAPE));
            waitForLayout(scene, true, true);
            tap(scene, "透明显示", "Transparent");
            waitForLayout(scene, false, true);
            tap(scene, "数据来源与说明", "Data and sources");
            back(scene, "about", "settings");
            back(scene, "settings", null);

            onMain(scene, a -> a.setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_PORTRAIT));
            waitForLayout(scene, false, false);
            tap(scene, "收藏地点", "Favorites");
            back(scene, "favorites", null);
            tap(scene, "切换星球", "Switch planet");
            tap(scene, "火星", "Mars");
            back(scene, "map", "planets");
            back(scene, "planets", null);
        }
    }
}
