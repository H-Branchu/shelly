package com.shelly.instagramshare;

import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

public class StoriesTest {
    @Test
    public void acceptsPlainBase64() {
        assertTrue(Stories.isValidPayload("iVBORw0KGgo="));
    }

    @Test
    public void rejectsEmptyNullAndDataUrls() {
        assertFalse(Stories.isValidPayload(null));
        assertFalse(Stories.isValidPayload(""));
        assertFalse(Stories.isValidPayload("data:image/png;base64,AAAA"));
    }
}
