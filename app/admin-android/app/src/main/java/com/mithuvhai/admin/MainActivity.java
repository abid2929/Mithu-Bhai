package com.mithuvhai.admin;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.DownloadManager;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.net.ConnectivityManager;
import android.net.NetworkInfo;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.print.PrintManager;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.URLUtil;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.Toast;

/**
 * Mithu Vhai Admin: opens the shop's admin panel (same password, same orders) full screen.
 * Photo/video upload, Excel/backup download and invoice print all work inside the app.
 * Phone, WhatsApp and courier links open in their own apps.
 */
public class MainActivity extends Activity {
    private static final int INK = Color.parseColor("#0E0F13");
    private static final int BRAND = Color.parseColor("#1C6B45");
    private static final int PAPER = Color.parseColor("#F5F3EF");
    private static final int PICK = 77;
    private WebView web;
    private ProgressBar bar;
    private View statusPad, navPad;
    private String home, host;
    private boolean shown = false, offlineShown = false;
    private ValueCallback<Uri[]> fileCb;

    @SuppressLint({"SetJavaScriptEnabled", "JavascriptInterface"})
    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        home = getString(R.string.home_url);
        host = stripWww(Uri.parse(home).getHost());

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(PAPER);
        statusPad = new View(this);
        statusPad.setBackgroundColor(INK);
        root.addView(statusPad, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0));

        FrameLayout box = new FrameLayout(this);
        web = new WebView(this);
        web.setBackgroundColor(PAPER);
        web.setVisibility(View.INVISIBLE);
        box.addView(web, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        bar = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        bar.setIndeterminate(false);
        bar.setMax(100);
        bar.setProgressTintList(android.content.res.ColorStateList.valueOf(BRAND));
        box.addView(bar, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(3)));
        root.addView(box, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f));

        navPad = new View(this);
        navPad.setBackgroundColor(PAPER);
        root.addView(navPad, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0));
        setContentView(root);

        root.setOnApplyWindowInsetsListener((v, in) -> {
            int top, bottom;
            if (Build.VERSION.SDK_INT >= 30) {
                android.graphics.Insets s = in.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                android.graphics.Insets ime = in.getInsets(WindowInsets.Type.ime());
                top = s.top; bottom = Math.max(s.bottom, ime.bottom);
            } else {
                top = in.getSystemWindowInsetTop(); bottom = in.getSystemWindowInsetBottom();
            }
            statusPad.getLayoutParams().height = top; statusPad.requestLayout();
            navPad.getLayoutParams().height = bottom; navPad.requestLayout();
            return in;
        });
        if (Build.VERSION.SDK_INT >= 27) getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setAllowFileAccess(true);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setUserAgentString(s.getUserAgentString() + " MithuVhaiAdmin/1.1");
        CookieManager cm = CookieManager.getInstance();
        cm.setAcceptCookie(true);                 // stays logged in like the browser
        cm.setAcceptThirdPartyCookies(web, false);

        // invoice print: the page's Print button opens Android's print / Save as PDF
        web.addJavascriptInterface(new Object() {
            @JavascriptInterface public void setFeed(String url) {
                if (url != null && url.startsWith("https://")) FeedWorker.setFeed(getApplicationContext(), url);
            }
            @JavascriptInterface public void print() {
                runOnUiThread(() -> {
                    PrintManager pm = (PrintManager) getSystemService(PRINT_SERVICE);
                    if (pm != null) pm.print("Mithu Vhai invoice", web.createPrintDocumentAdapter("Mithu Vhai invoice"), null);
                });
            }
        }, "MVApp");

        web.setWebChromeClient(new WebChromeClient() {
            @Override public void onProgressChanged(WebView v, int p) {
                bar.setProgress(p);
                bar.setVisibility(p < 100 ? View.VISIBLE : View.GONE);
                if (p >= 70) reveal();
            }
            // product photos, hero slides, logo and video uploads
            @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (fileCb != null) fileCb.onReceiveValue(null);
                fileCb = cb;
                Intent i = p.createIntent();
                i.addCategory(Intent.CATEGORY_OPENABLE);
                if (p.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE) i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                try { startActivityForResult(Intent.createChooser(i, "Choose file"), PICK); }
                catch (ActivityNotFoundException e) { fileCb = null; return false; }
                return true;
            }
        });
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return handle(r.getUrl()); }
            @SuppressWarnings("deprecation")
            @Override public boolean shouldOverrideUrlLoading(WebView v, String url) { return handle(Uri.parse(url)); }
            @Override public void onPageStarted(WebView v, String url, Bitmap f) { if (!url.startsWith("file:")) offlineShown = false; }
            @Override public void onPageFinished(WebView v, String url) {
                reveal();
                if (!url.startsWith("file:")) v.evaluateJavascript("window.print=function(){MVApp.print()};", null);
                CookieManager.getInstance().flush();
            }
            @Override public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) {
                if (r.isForMainFrame()) showOffline(r.getUrl().toString());
            }
        });
        // Excel (CSV) and backup downloads go to the phone's Downloads folder
        web.setDownloadListener((url, ua, cd, mime, len) -> {
            try {
                if (Build.VERSION.SDK_INT < 29 && checkSelfPermission(Manifest.permission.WRITE_EXTERNAL_STORAGE) != PackageManager.PERMISSION_GRANTED) {
                    requestPermissions(new String[]{Manifest.permission.WRITE_EXTERNAL_STORAGE}, 5);
                    Toast.makeText(this, "Allow storage, then tap download again", Toast.LENGTH_LONG).show();
                    return;
                }
                String name = URLUtil.guessFileName(url, cd, mime);
                DownloadManager.Request rq = new DownloadManager.Request(Uri.parse(url));
                rq.addRequestHeader("Cookie", CookieManager.getInstance().getCookie(url));
                rq.addRequestHeader("User-Agent", ua);
                rq.setMimeType(mime);
                rq.setTitle(name);
                rq.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
                rq.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, name);
                DownloadManager dm = (DownloadManager) getSystemService(DOWNLOAD_SERVICE);
                if (dm != null) { dm.enqueue(rq); Toast.makeText(this, "Downloading " + name, Toast.LENGTH_SHORT).show(); }
            } catch (Exception e) {
                Toast.makeText(this, "Download failed", Toast.LENGTH_SHORT).show();
            }
        });

        String open = getIntent().getStringExtra("open");
        if (open != null && open.startsWith("https://")) web.loadUrl(open);
        else if (saved != null) web.restoreState(saved);
        else web.loadUrl(home);
        // new-order notifications (Android 13+ asks once)
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED)
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 9);
        FeedWorker.channel(this);
        if (!getSharedPreferences(FeedWorker.PREFS, MODE_PRIVATE).getString(FeedWorker.K_FEED, "").isEmpty()) FeedWorker.schedule(this);
    }

    @Override
    protected void onActivityResult(int req, int res, Intent data) {
        super.onActivityResult(req, res, data);
        if (req != PICK || fileCb == null) return;
        Uri[] out = null;
        if (res == RESULT_OK && data != null) {
            ClipData c = data.getClipData();
            if (c != null) { out = new Uri[c.getItemCount()]; for (int i = 0; i < c.getItemCount(); i++) out[i] = c.getItemAt(i).getUri(); }
            else if (data.getData() != null) out = new Uri[]{data.getData()};
        }
        fileCb.onReceiveValue(out);
        fileCb = null;
    }

    private void reveal() {
        if (shown) return;
        shown = true;
        web.setVisibility(View.VISIBLE);
        web.setAlpha(0f);
        web.animate().alpha(1f).setDuration(220).start();
    }

    private String stripWww(String h) { return h == null ? "" : h.replaceFirst("^www\\.", ""); }

    /** true = opened in another app, false = stay inside the admin */
    private boolean handle(Uri u) {
        String sc = u.getScheme() == null ? "" : u.getScheme();
        if ((sc.equals("https") || sc.equals("http")) && host.equalsIgnoreCase(stripWww(u.getHost()))) return false;
        if (sc.equals("file")) return false;
        try {
            Intent i = sc.equals("intent") ? Intent.parseUri(u.toString(), Intent.URI_INTENT_SCHEME) : new Intent(Intent.ACTION_VIEW, u);
            i.addCategory(Intent.CATEGORY_BROWSABLE);
            startActivity(i);
        } catch (ActivityNotFoundException | java.net.URISyntaxException e) {
            Toast.makeText(this, "No app found to open this link", Toast.LENGTH_SHORT).show();
        }
        return true;
    }

    private boolean online() {
        ConnectivityManager c = (ConnectivityManager) getSystemService(CONNECTIVITY_SERVICE);
        NetworkInfo n = c == null ? null : c.getActiveNetworkInfo();
        return n != null && n.isConnected();
    }

    private void showOffline(String failed) {
        if (offlineShown) return;
        offlineShown = true;
        reveal();
        web.loadUrl("file:///android_asset/offline.html#" + (online() ? "site:" : "") + Uri.encode(failed));
    }

    @Override protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        String open = i.getStringExtra("open");
        if (open != null && open.startsWith("https://")) web.loadUrl(open);
    }

    @Override protected void onSaveInstanceState(Bundle out) { super.onSaveInstanceState(out); web.saveState(out); }
    @Override protected void onPause() { super.onPause(); CookieManager.getInstance().flush(); web.onPause(); }
    @Override protected void onResume() { super.onResume(); web.onResume(); }

    @SuppressWarnings("deprecation")
    @Override
    public void onBackPressed() {
        if (web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }

    private int dp(int v) { return Math.round(v * getResources().getDisplayMetrics().density); }
}
