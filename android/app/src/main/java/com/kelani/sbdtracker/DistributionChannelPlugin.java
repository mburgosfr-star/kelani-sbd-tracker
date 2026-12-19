package com.kelani.sbdtracker;

import android.app.Activity;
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
    public void requestReview(PluginCall call) {
        Activity activity = getActivity();
        if (activity == null) {
            call.resolve();
            return;
        }
        // Atomic, installation-local and excluded from Android backup and sync.
        try {
            if (!new File(getContext().getNoBackupFilesDir(), "play-review-requested").createNewFile()) {
                call.resolve();
                return;
            }
            ReviewManager manager = ReviewManagerFactory.create(getContext());
            manager.requestReviewFlow().addOnCompleteListener(request -> {
                if (!request.isSuccessful()) {
                    call.reject("Play review request unavailable", request.getException());
                    return;
                }
                if (activity.isFinishing() || activity.isDestroyed() || !activity.hasWindowFocus()) {
                    call.resolve();
                    return;
                }
                try {
                    manager.launchReviewFlow(activity, request.getResult()).addOnCompleteListener(flow -> {
                        if (flow.isSuccessful()) call.resolve();
                        else call.reject("Play review flow unavailable", flow.getException());
                    });
                } catch (RuntimeException error) {
                    call.reject("Could not launch Play review", error);
                }
            });
        } catch (IOException | RuntimeException error) {
            call.reject("Could not request Play review", error);
        }
    }
}
