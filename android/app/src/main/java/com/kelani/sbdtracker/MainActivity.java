package com.kelani.sbdtracker;

import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.view.WindowInsetsController;
import android.webkit.WebView;

import androidx.core.splashscreen.SplashScreen;

import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;

public class MainActivity extends BridgeActivity {
    private boolean waitingForFirstFrame = true;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        SplashScreen splash = SplashScreen.installSplashScreen(this);
        bridgeBuilder.addWebViewListener(new WebViewListener() {
            @Override
            public void onPageLoaded(WebView view) {
                if (!waitingForFirstFrame) return;
                view.postVisualStateCallback(0, new WebView.VisualStateCallback() {
                    @Override
                    public void onComplete(long requestId) {
                        waitingForFirstFrame = false;
                    }
                });
            }
        });
        registerPlugin(DeviceAlertStatusPlugin.class);
        registerPlugin(RestTimerAlarmPlugin.class);
        registerPlugin(CalendarIntegrationPlugin.class);
        registerPlugin(DistributionChannelPlugin.class);
        registerPlugin(BackupDocumentPlugin.class);
        registerPlugin(ProfileSyncCredentialPlugin.class);
        super.onCreate(savedInstanceState);

        Window window = getWindow();
        // The WebView owns the full-width logo and animation on every platform.
        splash.setKeepOnScreenCondition(() -> waitingForFirstFrame);
        splash.setOnExitAnimationListener(provider -> provider.remove());
        // Never hide a WebView error behind the launch screen indefinitely.
        window.getDecorView().postDelayed(() -> waitingForFirstFrame = false, 3000);
        window.setStatusBarColor(Color.BLACK);
        window.setNavigationBarColor(Color.BLACK);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            WindowInsetsController controller = window.getInsetsController();
            if (controller != null) {
                controller.setSystemBarsAppearance(
                    0,
                    WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
                        | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS
                );
            }
        } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            window.getDecorView().setSystemUiVisibility(0);
        }
    }
}
