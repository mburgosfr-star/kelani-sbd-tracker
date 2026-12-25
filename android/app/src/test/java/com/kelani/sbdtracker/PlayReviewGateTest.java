package com.kelani.sbdtracker;

import java.io.File;
import org.junit.Rule;
import org.junit.Test;
import org.junit.rules.TemporaryFolder;
import static org.junit.Assert.*;

public class PlayReviewGateTest {
    @Rule public TemporaryFolder folder = new TemporaryFolder();

    @Test public void retriesFailureButNeverRepeatsSuccessAcrossRestarts() throws Exception {
        File marker = new File(folder.getRoot(), "play-review-requested");
        PlayReviewGate gate = new PlayReviewGate();
        assertTrue(gate.begin(marker));
        assertFalse(gate.begin(marker));
        gate.failed();
        assertFalse(marker.exists());
        assertTrue(gate.begin(marker));
        gate.succeeded(marker);
        assertFalse(gate.begin(marker));
        assertFalse(new PlayReviewGate().begin(marker));
    }
}
