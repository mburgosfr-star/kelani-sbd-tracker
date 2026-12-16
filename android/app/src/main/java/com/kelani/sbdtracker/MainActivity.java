package com.kelani.sbdtracker;

import android.animation.Animator;
import android.animation.AnimatorListenerAdapter;
import android.animation.AnimatorSet;
import android.animation.ObjectAnimator;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.view.View;
import android.view.Window;
import android.view.WindowInsetsController;
import android.webkit.WebView;

import androidx.core.splashscreen.SplashScreen;

import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;

public class MainActivity extends BridgeActivity {
    private static final long MIN_LAUNCH_MS = 1400L;
    private boolean waitingForFirstFrame = true;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // Count initialization time toward the minimum. Do not delay activity recreation.
        long visibleUntil = SystemClock.uptimeMillis() + (savedInstanceState == null ? MIN_LAUNCH_MS : 0L);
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
        splash.setKeepOnScreenCondition(() -> waitingForFirstFrame || SystemClock.uptimeMillis() < visibleUntil);
        if (savedInstanceState == null) {
            // Animate the system logo in place, without adding a second splash view.
            splash.setOnExitAnimationListener(provider -> {
                View icon = provider.getIconView();
                if (icon == null) {
                    provider.remove();
                    return;
                }
                AnimatorSet exit = new AnimatorSet();
                ObjectAnimator fade = ObjectAnimator.ofFloat(provider.getView(), View.ALPHA, 1f, 0f);
                fade.setStartDelay(440L);
                fade.setDuration(260L);
                exit.playTogether(
                    ObjectAnimator.ofFloat(icon, View.SCALE_X, 1f, 1.075f).setDuration(700L),
                    ObjectAnimator.ofFloat(icon, View.SCALE_Y, 1f, 1.075f).setDuration(700L),
                    fade
                );
                exit.addListener(new AnimatorListenerAdapter() {
                    @Override
                    public void onAnimationEnd(Animator animation) {
                        provider.remove();
                    }
                });
                exit.start();
            });
        }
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
