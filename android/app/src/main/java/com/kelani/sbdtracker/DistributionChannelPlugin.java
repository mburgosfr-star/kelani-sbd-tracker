package com.kelani.sbdtracker;

import android.app.Activity;
import com.google.android.play.core.appupdate.AppUpdateManagerFactory;
import com.google.android.play.core.install.model.UpdateAvailability;
import android.content.pm.PackageManager;
import com.google.android.play.core.review.ReviewManager;
import com.google.android.play.core.review.ReviewManagerFactory;
import java.io.File;
import java.io.IOException;
import android.os.Build;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "DistributionChannel")
public class DistributionChannelPlugin extends Plugin {
    @PluginMethod
    @SuppressWarnings("deprecation")
    public void getChannel(PluginCall call) {
        try {
            PackageManager manager = getContext().getPackageManager();
            String ownPackage = getContext().getPackageName();
            String installer = Build.VERSION.SDK_INT >= Build.VERSION_CODES.R
                ? manager.getInstallSourceInfo(ownPackage).getInstallingPackageName()
                : manager.getInstallerPackageName(ownPackage);
            JSObject result = new JSObject();
            // A null installer is a successful lookup of a direct/sideloaded app.
            // Lookup failures are rejected, never interpreted as sideloads.
            result.put("channel", "com.android.vending".equals(installer) ? "play" : "direct");
            call.resolve(result);
        } catch (Exception error) {
            call.reject("Could not determine this app's installation source", error);
        }
    }

    @PluginMethod
    public void checkPlayUpdate(PluginCall call) {
        try {
            AppUpdateManagerFactory.create(getContext()).getAppUpdateInfo().addOnCompleteListener(task -> {
                if (!task.isSuccessful()) {
                    call.reject("Google Play update check failed", task.getException());
                    return;
                }
                int availability = task.getResult().updateAvailability();
                if (availability != UpdateAvailability.UPDATE_AVAILABLE
                        && availability != UpdateAvailability.UPDATE_NOT_AVAILABLE) {
                    call.reject("Google Play update status unavailable");
                    return;
                }
                JSObject result = new JSObject();
                result.put("available", availability == UpdateAvailability.UPDATE_AVAILABLE);
                call.resolve(result);
            });
        } catch (RuntimeException error) {
            call.reject("Google Play update check failed", error);
        }
    }

    private static final PlayReviewGate reviews = new PlayReviewGate();

    private void reviewFailed(PluginCall call, Exception error) {
        reviews.failed();
        call.reject("Play review unavailable", error);
    }

    @PluginMethod
    public void requestReview(PluginCall call) {
        Activity activity = getActivity();
        if (activity == null) {
            call.reject("Play review needs an active window");
            return;
        }
        File marker = new File(getContext().getNoBackupFilesDir(), "play-review-requested");
        if (!reviews.begin(marker)) {
            call.resolve();
            return;
        }
        try {
            ReviewManager manager = ReviewManagerFactory.create(getContext());
            manager.requestReviewFlow().addOnCompleteListener(request -> {
                if (!request.isSuccessful()) {
                    reviewFailed(call, request.getException());
                    return;
                }
                if (activity.isFinishing() || activity.isDestroyed() || !activity.hasWindowFocus()) {
                    reviews.failed();
                    call.reject("Play review window no longer active");
                    return;
                }
                try {
                    manager.launchReviewFlow(activity, request.getResult()).addOnCompleteListener(flow -> {
                        if (!flow.isSuccessful()) {
                            reviewFailed(call, flow.getException());
                            return;
                        }
                        // Play deliberately does not report whether a dialog was displayed.
                        try {
                            reviews.succeeded(marker);
                            call.resolve();
                        } catch (IOException | RuntimeException error) {
                            call.reject("Could not save Play review status", error);
                        }
                    });
                } catch (RuntimeException error) {
                    reviewFailed(call, error);
                }
            });
        } catch (RuntimeException error) {
            reviewFailed(call, error);
        }
    }
}
