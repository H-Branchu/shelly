package com.shelly.phoneactivity;

import java.util.ArrayList;
import java.util.List;

/** Pure interval reconstruction. Unknown boundaries are never counted as screen-off. */
final class Intervals {
    enum Kind { INTERACTIVE, NON_INTERACTIVE, RESET }

    static final class Event {
        final long time;
        final Kind kind;
        Event(long time, Kind kind) { this.time = time; this.kind = kind; }
    }

    static final class Interval {
        final long startMs;
        final long endMs;
        final String state;
        Interval(long startMs, long endMs, String state) {
            this.startMs = startMs;
            this.endMs = endMs;
            this.state = state;
        }
    }

    static List<Interval> reconstruct(long start, long end, List<Event> events) {
        List<Interval> known = new ArrayList<>();
        Event previous = null;
        for (Event event : events) {
            if (event.kind == Kind.RESET) {
                previous = null;
                continue;
            }
            if (previous != null && previous.kind != event.kind && event.time > previous.time) {
                long from = Math.max(start, previous.time);
                long to = Math.min(end, event.time);
                if (from < to) {
                    known.add(new Interval(from, to,
                        previous.kind == Kind.INTERACTIVE ? "interactive" : "non_interactive"));
                }
            }
            // Repeated identical events are ambiguous; only the latest can open a pair.
            previous = event;
        }

        List<Interval> result = new ArrayList<>();
        long cursor = start;
        for (Interval interval : known) {
            if (interval.startMs > cursor) result.add(new Interval(cursor, interval.startMs, "unknown"));
            if (interval.endMs > cursor) {
                result.add(new Interval(Math.max(cursor, interval.startMs), interval.endMs, interval.state));
                cursor = interval.endMs;
            }
        }
        if (cursor < end) result.add(new Interval(cursor, end, "unknown"));
        return result;
    }
}
