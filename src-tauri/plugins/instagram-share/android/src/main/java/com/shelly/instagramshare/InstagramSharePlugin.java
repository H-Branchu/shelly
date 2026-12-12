package com.shelly.instagramshare;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.util.Base64;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;

import app.tauri.annotation.Command;
import app.tauri.annotation.TauriPlugin;
import app.tauri.plugin.Invoke;
import app.tauri.plugin.JSObject;
import app.tauri.plugin.Plugin;

@TauriPlugin
public class InstagramSharePlugin extends Plugin {
    private final Activity activity;

    public InstagramSharePlugin(Activity activity) {
        super(activity);
        this.activity = activity;
    }

    private JSObject status(String status) {
        JSObject result = new JSObject();
        result.put("status", status);
        return result;
    }

    @Command
    public void shareStory(Invoke invoke) {
        String base64 = invoke.getArgs().optString("imageBase64", "");
        if (!Stories.isValidPayload(base64)) {
            invoke.reject("Missing image");
            return;
        }
        // Decode + write off the main thread: a 1080x1920 PNG is a few hundred KB.
        new Thread(() -> {
            try {
                File dir = new File(activity.getCacheDir(), "stories");
                if (!dir.exists() && !dir.mkdirs()) throw new IOException("cache dir");
                File file = new File(dir, Stories.FILE_NAME);
                try (FileOutputStream out = new FileOutputStream(file)) {
                    out.write(Base64.decode(base64, Base64.DEFAULT));
                }
                Uri uri = StoryFileProvider.getUriForFile(
                    activity, activity.getPackageName() + ".shelly.storyshare", file);
                activity.runOnUiThread(() -> launch(invoke, uri));
            } catch (IOException | IllegalArgumentException e) {
                // Invoke replies belong on the UI thread; we are on a worker here.
                activity.runOnUiThread(() -> invoke.reject("Could not prepare the story image"));
            }
        }, "shelly-story-share").start();
    }

    // Instagram's documented Stories intent. It can't add a real @mention
    // sticker, so the handle is drawn on the image and the caption is on the clipboard.
    private void launch(Invoke invoke, Uri uri) {
        Intent intent = new Intent("com.instagram.share.ADD_TO_STORY");
        intent.setPackage(Stories.INSTAGRAM_PACKAGE);
        // "image/*" is the type Instagram documents for ADD_TO_STORY; a precise
        // image/png still resolves, but some builds filter on the wildcard.
        intent.setDataAndType(uri, "image/*");
        intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        try {
            activity.startActivity(intent);
            invoke.resolve(status("opened"));
        } catch (ActivityNotFoundException e) {
            // Instagram missing: the web layer falls back to the system share sheet.
            invoke.resolve(status("no_instagram"));
        }
    }
}
