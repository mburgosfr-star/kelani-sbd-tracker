package com.kelani.sbdtracker;

import java.io.File;
import java.io.IOException;

// One instance per process. Keep the existing installation marker across upgrades.
final class PlayReviewGate {
    private boolean busy;
    private boolean completed;

    synchronized boolean begin(File marker) {
        if (busy || completed || marker.exists()) return false;
        busy = true;
        return true;
    }

    synchronized void failed() {
        busy = false;
    }

    synchronized void succeeded(File marker) throws IOException {
        completed = true;
        busy = false;
        marker.createNewFile();
    }
}
