package com.talabat.maryam;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;

/** Shows the app's own pages, kept in assets/www, in a WebView. Data stays on the phone, or in the person's own account. */
public class MainActivity extends Activity {
  // A fixed https origin, reserved by Android for in-app files: the saved data belongs to it, so never change it.
  private static final String HOST = "appassets.androidplatform.net";
  /** The only servers the page may reach: Firebase sign-in and its database. */
  private static final Set<String> CLOUD = new HashSet<>(Arrays.asList(
      "identitytoolkit.googleapis.com", "securetoken.googleapis.com", "firestore.googleapis.com"));
  private static final int SAVE = 1, OPEN = 2;
  private WebView web;
  private byte[] pending;
  private ValueCallback<Uri[]> chooser;

  @Override protected void onCreate(Bundle state) {
    super.onCreate(state);
    web = new WebView(this);
    web.setBackgroundColor(0xFFFFA9CB);
    setContentView(web);
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setAllowFileAccess(false);
    s.setAllowContentAccess(false);
    web.addJavascriptInterface(new Bridge(), "MaryamApp");
    web.setWebViewClient(new Pages());
    web.setWebChromeClient(new Chooser());
    web.loadUrl("https://" + HOST + "/index.html");
  }

  private static String mime(String p) {
    if (p.endsWith(".html")) return "text/html";
    if (p.endsWith(".css")) return "text/css";
    if (p.endsWith(".js")) return "text/javascript";
    if (p.endsWith(".webp")) return "image/webp";
    if (p.endsWith(".woff2")) return "font/woff2";
    return "application/octet-stream";
  }

  private class Pages extends WebViewClient {
    @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
      if (CLOUD.contains(r.getUrl().getHost()) && "https".equals(r.getUrl().getScheme())) return null;
      String path = r.getUrl().getPath();
      if (HOST.equals(r.getUrl().getHost()) && path != null && !path.contains("..")) {
        try {
          String type = mime(path);
          return new WebResourceResponse(type, type.startsWith("text/") ? "utf-8" : null, getAssets().open("www" + path));
        } catch (IOException e) { /* falls through to an empty answer */ }
      }
      WebResourceResponse none = new WebResourceResponse("text/plain", "utf-8", new ByteArrayInputStream(new byte[0]));
      none.setStatusCodeAndReasonPhrase(404, "Not Found");
      return none;
    }
    @Override public boolean shouldOverrideUrlLoading(WebView v, String url) {
      return !HOST.equals(Uri.parse(url).getHost());
    }
  }

  private class Chooser extends WebChromeClient {
    @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
      if (chooser != null) chooser.onReceiveValue(null);
      chooser = cb;
      Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
      try {
        startActivityForResult(i, OPEN);
      } catch (ActivityNotFoundException e) {
        chooser = null;
        return false;
      }
      return true;
    }
  }

  /** What the page may ask of the phone: save a file where the person chooses, and copy text. */
  private class Bridge {
    @JavascriptInterface public void save(final String name, final String type, final String base64) {
      runOnUiThread(new Runnable() { @Override public void run() {
        try {
          pending = Base64.decode(base64, Base64.DEFAULT);
          startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
              .setType(type).putExtra(Intent.EXTRA_TITLE, name), SAVE);
        } catch (ActivityNotFoundException | IllegalArgumentException e) {
          pending = null;
          saved("error");
        }
      }});
    }
    @JavascriptInterface public void copy(final String text) {
      runOnUiThread(new Runnable() { @Override public void run() {
        ((ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE)).setPrimaryClip(ClipData.newPlainText("", text));
      }});
    }
  }

  private void saved(String how) {
    web.evaluateJavascript("window.onNativeSave&&onNativeSave('" + how + "')", null);
  }

  @Override protected void onActivityResult(int code, int result, Intent data) {
    super.onActivityResult(code, result, data);
    Uri uri = result == RESULT_OK && data != null ? data.getData() : null;
    if (code == OPEN) {
      if (chooser != null) chooser.onReceiveValue(uri == null ? null : new Uri[] {uri});
      chooser = null;
    } else if (code == SAVE) {
      String how = "declined";
      if (uri != null) {
        how = "error";
        try (OutputStream out = getContentResolver().openOutputStream(uri, "w")) {
          if (out != null && pending != null) { out.write(pending); how = "saved"; }
        } catch (IOException | RuntimeException e) { how = "error"; }
      }
      pending = null;
      saved(how);
    }
  }

  @Override public void onBackPressed() {
    web.evaluateJavascript("!!(window.onNativeBack&&onNativeBack())", new ValueCallback<String>() {
      @Override public void onReceiveValue(String handled) { if (!"true".equals(handled)) moveTaskToBack(true); }
    });
  }
}
