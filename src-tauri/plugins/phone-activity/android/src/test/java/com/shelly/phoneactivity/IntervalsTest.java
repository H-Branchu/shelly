package com.shelly.phoneactivity;

import org.junit.Test;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import static org.junit.Assert.*;

public class IntervalsTest {
    private static Intervals.Event on(long t) { return new Intervals.Event(t, Intervals.Kind.INTERACTIVE); }
    private static Intervals.Event off(long t) { return new Intervals.Event(t, Intervals.Kind.NON_INTERACTIVE); }
    private static Intervals.Event reset(long t) { return new Intervals.Event(t, Intervals.Kind.RESET); }
    private static void row(Intervals.Interval actual, long start, long end, String state) {
        assertEquals(start, actual.startMs);
        assertEquals(end, actual.endMs);
        assertEquals(state, actual.state);
    }

    @Test public void noEventsAreUnknownNotSleep() {
        List<Intervals.Interval> result = Intervals.reconstruct(10, 50, Collections.emptyList());
        assertEquals(1, result.size());
        row(result.get(0), 10, 50, "unknown");
    }

    @Test public void boundedTransitionsClipToWindow() {
        List<Intervals.Interval> result = Intervals.reconstruct(10, 50, Arrays.asList(on(5), off(20), on(40), off(60)));
        assertEquals(3, result.size());
        row(result.get(0), 10, 20, "interactive");
        row(result.get(1), 20, 40, "non_interactive");
        row(result.get(2), 40, 50, "interactive");
    }

    @Test public void unboundedEdgesRemainUnknown() {
        List<Intervals.Interval> result = Intervals.reconstruct(0, 100, Arrays.asList(on(20), off(40)));
        assertEquals(3, result.size());
        row(result.get(0), 0, 20, "unknown");
        row(result.get(1), 20, 40, "interactive");
        row(result.get(2), 40, 100, "unknown");
    }

    @Test public void shutdownDoesNotBecomeInactivity() {
        List<Intervals.Interval> result = Intervals.reconstruct(0, 100, Arrays.asList(off(10), reset(20), reset(30), on(40), off(60)));
        assertEquals(3, result.size());
        row(result.get(0), 0, 40, "unknown");
        row(result.get(1), 40, 60, "interactive");
        row(result.get(2), 60, 100, "unknown");
    }

    @Test public void repeatedTransitionsAreNotTrusted() {
        List<Intervals.Interval> result = Intervals.reconstruct(0, 40, Arrays.asList(on(5), on(10), off(20)));
        assertEquals(3, result.size());
        row(result.get(0), 0, 10, "unknown");
        row(result.get(1), 10, 20, "interactive");
        row(result.get(2), 20, 40, "unknown");
    }

    @Test public void singleTransitionNeverAssumesAnOpenInterval() {
        List<Intervals.Interval> result = Intervals.reconstruct(10, 20, Arrays.asList(off(5)));
        assertEquals(1, result.size());
        row(result.get(0), 10, 20, "unknown");
    }
}
