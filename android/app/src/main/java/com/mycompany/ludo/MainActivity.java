package com.mycompany.ludo;

import android.os.Handler;
import android.os.Looper;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;

/**
 * Freezes the game while it is in the background (Home / Recents), so bots do not play on and the battery is
 * not used, and continues it exactly where it was when the player returns.
 */
public class MainActivity extends BridgeActivity {

    /** Leaves the page a moment to handle its own "app went to background" event first. */
    private static final long FREEZE_DELAY_MS = 300;

    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Runnable freeze = () -> {
        WebView webView = webView();
        if (webView != null) webView.pauseTimers();
    };

    private WebView webView() {
        return getBridge() == null ? null : getBridge().getWebView();
    }

    @Override
    public void onStop() {
        super.onStop();
        handler.postDelayed(freeze, FREEZE_DELAY_MS);
    }

    @Override
    public void onResume() {
        super.onResume();
        handler.removeCallbacks(freeze);
        WebView webView = webView();
        if (webView != null) webView.resumeTimers();
    }

    @Override
    public void onDestroy() {
        handler.removeCallbacks(freeze);
        super.onDestroy();
    }
}
