package com.shelly.instagramshare;

import androidx.core.content.FileProvider;

/**
 * A FileProvider class of our own.
 *
 * <p>Tauri's app manifest already declares {@code androidx.core.content.FileProvider}
 * for its asset protocol, and the manifest merger keys providers by class name, so
 * declaring the base class again here fails the merge. Subclassing gives the merger
 * a distinct name while keeping all of FileProvider's behaviour.
 */
public final class StoryFileProvider extends FileProvider {}
