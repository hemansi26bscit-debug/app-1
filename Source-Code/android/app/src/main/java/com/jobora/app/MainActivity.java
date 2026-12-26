package com.jobora.app;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.text.InputType;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.Toast;

public class MainActivity extends Activity {
    private static final String PREFS_NAME = "jobora_prefs";
    private static final String KEY_SERVER_URL = "server_url";
    private static final String SETUP_PAGE_URL = "file:///android_asset/setup.html";
    private static final String DEFAULT_EMULATOR_URL = "http://10.0.2.2:3000";

    private WebView webView;
    private SharedPreferences prefs;
    private String activeOrigin = "";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.parseColor("#0F172A"));

        webView = new WebView(this);
        webView.setBackgroundColor(Color.parseColor("#0F172A"));
        configureSecureWebView(webView);

        root.addView(webView, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
        ));
        setContentView(root);

        String savedUrl = prefs.getString(KEY_SERVER_URL, "");
        if (isAllowedServerUrl(savedUrl)) {
            loadServer(savedUrl);
        } else {
            loadSetupPage(false);
        }
    }

    @SuppressWarnings("deprecation")
    private void configureSecureWebView(WebView view) {
        WebSettings settings = view.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(false);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setAllowFileAccessFromFileURLs(false);
        settings.setAllowUniversalAccessFromFileURLs(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setGeolocationEnabled(false);
        settings.setSaveFormData(false);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setMediaPlaybackRequiresUserGesture(true);
        settings.setUserAgentString(settings.getUserAgentString() + " JoboraAndroid/1.0.0");

        WebView.setWebContentsDebuggingEnabled(false);

        view.addJavascriptInterface(new JoboraBridge(), "JoboraNative");
        view.setWebChromeClient(new WebChromeClient());
        view.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (uri == null) return true;
                String scheme = safeLower(uri.getScheme());

                if ("file".equals(scheme) && uri.toString().startsWith("file:///android_asset/")) {
                    return false;
                }

                String requestOrigin = buildOrigin(uri);
                if (!activeOrigin.isEmpty() && activeOrigin.equalsIgnoreCase(requestOrigin)) {
                    return false;
                }

                if ("https".equals(scheme) || "http".equals(scheme) || "mailto".equals(scheme) || "tel".equals(scheme)) {
                    try {
                        Intent intent = new Intent(Intent.ACTION_VIEW, uri);
                        startActivity(intent);
                    } catch (Exception ignored) {
                        Toast.makeText(MainActivity.this, "Unable to open external link.", Toast.LENGTH_SHORT).show();
                    }
                }
                return true;
            }

            @Override
            public void onReceivedError(WebView v, WebResourceRequest request, WebResourceError error) {
                if (request.isForMainFrame()) {
                    loadSetupPage(true);
                }
            }
        });
    }

    private void loadServer(String rawUrl) {
        String normalized = normalizeServerUrl(rawUrl);
        if (!isAllowedServerUrl(normalized)) {
            Toast.makeText(
                    this,
                    "Use an HTTPS URL (or http://10.0.2.2:3000 for local emulator testing).",
                    Toast.LENGTH_LONG
            ).show();
            return;
        }

        Uri parsed = Uri.parse(normalized);
        activeOrigin = buildOrigin(parsed);
        prefs.edit().putString(KEY_SERVER_URL, normalized).apply();
        webView.loadUrl(normalized);
    }

    private void loadSetupPage(boolean connectionFailed) {
        activeOrigin = "";
        String url = connectionFailed ? SETUP_PAGE_URL + "?error=1" : SETUP_PAGE_URL;
        webView.loadUrl(url);
    }

    private void showServerSettingsDialog() {
        runOnUiThread(() -> {
            final EditText input = new EditText(this);
            input.setInputType(InputType.TYPE_TEXT_VARIATION_URI);
            input.setHint(getString(R.string.settings_hint));
            String current = prefs.getString(KEY_SERVER_URL, DEFAULT_EMULATOR_URL);
            input.setText(current);

            int pad = (int) (16 * getResources().getDisplayMetrics().density);
            FrameLayout container = new FrameLayout(this);
            container.setPadding(pad, pad / 2, pad, 0);
            container.addView(input);

            new AlertDialog.Builder(this)
                    .setTitle(getString(R.string.settings_title))
                    .setMessage("Enter your HTTPS production Jobora URL, or http://10.0.2.2:3000 for the Android Emulator.")
                    .setView(container)
                    .setPositiveButton("Connect", (dialog, which) -> loadServer(input.getText().toString()))
                    .setNeutralButton("Setup Screen", (dialog, which) -> loadSetupPage(false))
                    .setNegativeButton("Cancel", null)
                    .show();
        });
    }

    private static String safeLower(String value) {
        return value == null ? "" : value.toLowerCase();
    }

    private static String normalizeServerUrl(String rawUrl) {
        if (rawUrl == null) return "";
        String trimmed = rawUrl.trim();
        while (trimmed.endsWith("/")) {
            trimmed = trimmed.substring(0, trimmed.length() - 1);
        }
        return trimmed;
    }

    private static String buildOrigin(Uri uri) {
        if (uri == null || uri.getScheme() == null || uri.getHost() == null) return "";
        int port = uri.getPort();
        if (port > 0) {
            return safeLower(uri.getScheme()) + "://" + safeLower(uri.getHost()) + ":" + port;
        }
        return safeLower(uri.getScheme()) + "://" + safeLower(uri.getHost());
    }

    private static boolean isAllowedServerUrl(String url) {
        String normalized = normalizeServerUrl(url);
        if (normalized.isEmpty()) return false;
        Uri uri;
        try {
            uri = Uri.parse(normalized);
        } catch (Exception e) {
            return false;
        }
        String scheme = safeLower(uri.getScheme());
        String host = safeLower(uri.getHost());
        if (host.isEmpty()) return false;

        if ("https".equals(scheme)) {
            return true;
        }
        if ("http".equals(scheme)) {
            return "10.0.2.2".equals(host) || "127.0.0.1".equals(host) || "localhost".equals(host);
        }
        return false;
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
            return;
        }
        super.onBackPressed();
    }

    @Override
    protected void onDestroy() {
        if (webView != null) {
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }

    private final class JoboraBridge {
        @JavascriptInterface
        public String getServerUrl() {
            return prefs.getString(KEY_SERVER_URL, "");
        }

        @JavascriptInterface
        public String connect(final String url) {
            String normalized = normalizeServerUrl(url);
            if (!isAllowedServerUrl(normalized)) {
                return "Enter a valid https:// URL (or http://10.0.2.2:3000 for emulator testing).";
            }
            runOnUiThread(() -> loadServer(normalized));
            return "";
        }

        @JavascriptInterface
        public void retry() {
            String saved = prefs.getString(KEY_SERVER_URL, "");
            runOnUiThread(() -> {
                if (isAllowedServerUrl(saved)) {
                    loadServer(saved);
                } else {
                    loadSetupPage(false);
                }
            });
        }

        @JavascriptInterface
        public void openSettings() {
            showServerSettingsDialog();
        }
    }
}
