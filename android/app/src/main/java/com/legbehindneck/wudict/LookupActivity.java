// Copyright (C) 2026 glowinthedark
//
// SPDX-License-Identifier: GPL-3.0-or-later

// Look up a word that was selected in some OTHER app (D67).
//
// One activity behind four filters - the selection toolbar
// (ACTION_PROCESS_TEXT), the share sheet (ACTION_SEND text/plain),
// wudict://lookup?q= (ACTION_VIEW, for other apps and automation) and a reading
// app's dictionary button (READER_ACTIONS, Dictan's category). They differ
// only in where the string comes from; everything after that is the same, and
// the whole feature reduces to loading `…/?q=<word>` in a WebView, because
// applyURL() in web/index.js already fills the box and searches. No server
// change, no page change, no new permission: D54 holds, the pages never learn
// that Android exists.
//
// The window floats over the app the user was reading (dialog theme), so a
// definition costs them no place in the text: Back or a tap outside returns
// them to their selection.
//
// That is the default, not the only outcome. Per entry point, the user can ask
// for the lookup to land in the app proper instead (D100, SettingsActivity), and
// a wudict:// caller can say so per call with `&full=1`. Both are answered here
// by forwarding to MainActivity and finishing before this window is built - the
// same handoff the popup offers as a tap, taken automatically. The feature adds
// no third kind of window: every screen it can produce is one the app already
// produced.
package com.legbehindneck.wudict;

import android.app.Activity;
import android.app.SearchManager;
import android.content.Intent;
import android.content.res.Configuration;
import android.graphics.Color;
import android.graphics.Rect;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.util.DisplayMetrics;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.ViewGroup;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;

import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;

public class LookupActivity extends Activity {

    // A selection can be a whole paragraph - PROCESS_TEXT hands over whatever
    // was highlighted, and a "select all" in a reader is megabytes. Two caps,
    // because they answer different questions: the first bounds the work of
    // normalising a hostile CharSequence at all, the second is what a search
    // box can meaningfully be given.
    private static final int SCAN_LIMIT = 4096;
    private static final int QUERY_LIMIT = 256;

    private static final int DIALOG_MAX_WIDTH_DP = 640;

    // The reading apps' dictionary APIs - the actions of the manifest's
    // reader filters, which name the reader behind each. Kept in step with
    // the manifest by hand: an action missing here still looks the word up,
    // but is governed by the toolbar's settings row instead of the reader's.
    private static final Set<String> READER_ACTIONS = new HashSet<>(Arrays.asList(
            "colordict.intent.action.SEARCH",
            "aard2.lookup",
            "aard2.search",
            "com.abbyy.mobile.lingvo.intent.action.TRANSLATE",
            "com.ngc.fora.action.LOOKUP",
            "org.openintents.action.TRANSLATE",
            "com.hughes.action.ACTION_SEARCH_DICT",
            "com.yunci.search",
            Intent.ACTION_SEARCH));
    // Absent on purpose: Intent.ACTION_TRANSLATE. Its main sender is the
    // system's own selection toolbar, so it keeps the toolbar's row.

    /** Dictan's dispatcher: ACTION_VIEW plus this category, sent for a result. */
    private static final String CATEGORY_DICTAN = "info.softex.dictan.EXTERNAL_DISPATCHER";

    // Where the word travels, beyond the platform's own extras. Read by NAME
    // whatever the action, because callers mix them - KOReader sends
    // EXTRA_QUERY under aard2.lookup.
    private static final String[] WORD_EXTRAS = {
            "EXTRA_QUERY",                                  // ColorDict, YunCi
            SearchManager.QUERY,                            // Aard2, QuickDic, SEARCH
            "com.abbyy.mobile.lingvo.intent.extra.TEXT",    // Lingvo
            "HEADWORD",                                     // Fora
            "article.word",                                 // Dictan
    };
    private static final String EXTRA_FULLSCREEN = "EXTRA_FULLSCREEN";

    /** Whether this launch came through a reading app's dictionary API. */
    static boolean fromReader(Intent i) {
        String action = i == null ? null : i.getAction();
        if (action == null) return false;
        if (READER_ACTIONS.contains(action)) return true;
        return Intent.ACTION_VIEW.equals(action) && i.hasCategory(CATEGORY_DICTAN);
    }

    private FrameLayout root;
    private TextView status;
    private WebView web;
    private Speech speech;  // read-aloud (D148); null until the WebView exists

    private int winW, winH; // the popup's size in pixels; see sizeWindow

    private String query;
    private String mode;
    private String dict;
    private boolean retained;
    private volatile boolean gone;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        Intent i = getIntent();
        // Read once: text() walks every extra a caller might use, and both the
        // word and the link test below want the same raw string.
        CharSequence raw = text(i);
        query = clean(raw);
        if (query == null) {
            // Nothing survived - a selection of whitespace, or a wudict:// URI
            // with no q. A blank floating window over someone else's app would
            // be worse than saying so and getting out of the way.
            Toast.makeText(this, R.string.lookup_empty, Toast.LENGTH_SHORT).show();
            finish();
            return;
        }
        // Only a caller that asked for a result sees this - Dictan's protocol,
        // as CoolReader and FBReader speak it. CoolReader reports the default
        // RESULT_CANCELED as an error; FBReader, given OK with no data, just
        // clears its selection. An empty lookup above keeps CANCELED, which
        // is the truth.
        setResult(RESULT_OK);
        // A link, not a word. A browser's "share download link" and a forum
        // post pasted from a clipboard both arrive here as text/plain, because
        // that is the filter this activity owns - and looking up
        // "https://…/dict.zip" as a headword would be a guaranteed no result
        // for the one share a user most obviously meant as an import. The
        // decision of which SITES may be fetched is the server's (D130); this
        // only distinguishes a link from a word.
        String link = link(raw);
        if (link != null) {
            startActivity(new Intent(this, MainActivity.class)
                    .putExtra(Intake.EXTRA_URL, link)
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP));
            finish();
            return;
        }

        Uri data = i == null ? null : i.getData();
        mode = mode(param(data, "mode"));
        dict = clean(param(data, "dict"));

        // Before any window work, and before ServerProcess.retain(): the
        // forward leaves `retained` false, so the refcount is untouched and
        // MainActivity does its own. Nothing below this line has run, so there
        // is no WebView to tear down and no server call to cancel.
        if (opensApp(i, data)) {
            forward();
            return;
        }

        sizeWindow();
        setFinishOnTouchOutside(true);

        root = new FrameLayout(this);
        root.setBackgroundColor(getColor(R.color.window_bg));
        status = new TextView(this);
        status.setText(getString(R.string.lookup_starting, query));
        status.setGravity(Gravity.CENTER);
        root.addView(status, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.WRAP_CONTENT,
                Gravity.CENTER));
        // Explicit pixels, not MATCH_PARENT: see sizeWindow.
        setContentView(root, new ViewGroup.LayoutParams(winW, winH));

        web = new WebView(this);
        web.setBackgroundColor(getColor(R.color.window_bg));
        Shell.configure(web);
        Ime.hideOnScroll(web);
        speech = new Speech(this, web);
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                return Shell.openExternal(LookupActivity.this, req.getUrl());
            }

            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
                return speech.intercept(req.getUrl()); // null: the WebView's own business
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                speech.inject(view, url);
            }
        });
        web.setWebChromeClient(Shell.windows(this));
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG);

        // Deliberately NOT Storage.ensureAccess: this window opened over
        // another app because the user selected a word there, and answering
        // that with a permission dialog would be an ambush. Whether the app
        // can reach any dictionaries is settled in the app itself.
        retained = true;
        ServerProcess.retain();
        ServerProcess.ensure(this, new ServerProcess.Listener() {
            @Override public void onReady() { showPage(); }
            @Override public void onFailed(String message) { showFailure(message); }
        });
    }

    // ── the string ───────────────────────────────────────────────────────

    /** The selection, wherever this launch put it. */
    private static CharSequence text(Intent i) {
        if (i == null) return null;
        try {
            CharSequence cs = i.getCharSequenceExtra(Intent.EXTRA_PROCESS_TEXT);
            // By the platform's contract this one is a boolean flag, and a
            // conforming caller makes the read below null. KOReader and Librera
            // put the text in it as well, so it stays as a fallback.
            if (cs == null) cs = i.getCharSequenceExtra(Intent.EXTRA_PROCESS_TEXT_READONLY);
            // SEND, TRANSLATE and OpenIntents' TRANSLATE
            if (cs == null) cs = i.getCharSequenceExtra(Intent.EXTRA_TEXT);
            for (int k = 0; cs == null && k < WORD_EXTRAS.length; k++) {
                cs = i.getCharSequenceExtra(WORD_EXTRAS[k]);
            }
            if (cs == null) cs = param(i.getData(), "q");
            return cs;
        } catch (RuntimeException badParcel) {
            // Extras another app built are unparcelled here, in our process: a
            // class we cannot load throws BadParcelableException. Nothing
            // usable arrived, which is what null already says.
            return null;
        }
    }

    /**
     * A query parameter from a URI that another app controls entirely.
     * getQueryParameter throws on an opaque URI (`wudict:lookup?q=x`, no `//`),
     * which is a shape a hand-written intent can easily have.
     */
    private static String param(Uri uri, String key) {
        if (uri == null) return null;
        try {
            return uri.getQueryParameter(key);
        } catch (UnsupportedOperationException opaque) {
            String rest = uri.getEncodedSchemeSpecificPart();
            int q = rest == null ? -1 : rest.indexOf('?');
            if (q < 0) return null;
            try {
                return Uri.parse("wudict://x?" + rest.substring(q + 1)).getQueryParameter(key);
            } catch (RuntimeException e) {
                return null;
            }
        }
    }

    /**
     * The shared text as LINKS - one, or a list of them - or null if it is
     * not. Read from the raw selection rather than from `query`, because
     * clean() bounds a headword at 256 characters and a download URL with a
     * signature in its query string is routinely longer than that - truncating
     * one would turn a valid link into a broken one instead of into a word.
     * For the same reason a text longer than LINKS_LIMIT is not cut to fit: a
     * list cut short ends in half a link, so it is not taken as links at all.
     */
    private static String link(CharSequence cs) {
        if (cs == null || cs.length() > LINKS_LIMIT) return null;
        String s = cs.toString().trim();
        return Intake.isLinks(s) ? s : null;
    }

    /** The longest shared text read as a list of links: several hundred of them. */
    private static final int LINKS_LIMIT = 64 << 10;

    /** Whitespace collapsed, bounded, or null if nothing usable is left. */
    private static String clean(CharSequence cs) {
        if (cs == null) return null;
        String s = cs.length() > SCAN_LIMIT
                ? cs.subSequence(0, SCAN_LIMIT).toString()
                : cs.toString();
        // A selection spanning a line break arrives with the break in it; the
        // search box wants one line, and the page trims for itself anyway.
        s = s.replaceAll("\\s+", " ").trim();
        if (s.length() > QUERY_LIMIT) {
            int end = QUERY_LIMIT;
            // Never cut between a surrogate pair - half a code point is not text.
            if (Character.isHighSurrogate(s.charAt(end - 1))) end--;
            s = s.substring(0, end).trim();
        }
        return s.isEmpty() ? null : s;
    }

    /** The page's four modes (index.html #mode); anything else is the caller's typo. */
    private static String mode(String m) {
        if (m == null) return null;
        switch (m) {
            case "exact":
            case "prefix":
            case "fts":
            case "wildcard":
                return m;
            default:
                return null; // leave the page on its own default
        }
    }

    // ── where the lookup lands ───────────────────────────────────────────

    /**
     * Whether this lookup skips the popup and opens the app. The stored answer
     * is per entry point (D100); a wudict:// caller may override it for this one
     * call with `&full=`, and a reading app with ColorDict's EXTRA_FULLSCREEN.
     * PROCESS_TEXT and SEND carry neither.
     */
    private boolean opensApp(Intent i, Uri data) {
        Boolean once = full(param(data, "full"));
        if (once == null && fullscreen(i)) once = Boolean.TRUE;
        return once != null ? once : ShellPrefs.opensApp(this, ShellPrefs.sourceKey(i));
    }

    /**
     * EXTRA_FULLSCREEN, honoured only when TRUE. Reading apps hard-code false
     * on every call (Librera), so false carries no choice and must not
     * override the user's stored answer; true is sent where the reader offers
     * a full-window entry beside a popup one (KnownReader's "GoldenDict" vs
     * its "minicard"), and there it IS the user's choice.
     */
    private static boolean fullscreen(Intent i) {
        try {
            return i != null && i.getBooleanExtra(EXTRA_FULLSCREEN, false);
        } catch (RuntimeException badParcel) {
            return false;
        }
    }

    /** `&full=0|1`, whitelisted like mode(): anything else is the caller's typo. */
    private static Boolean full(String v) {
        if ("1".equals(v)) return Boolean.TRUE;
        if ("0".equals(v)) return Boolean.FALSE;
        return null; // fall back to the stored answer
    }

    /**
     * Hand the query to the app proper and get out of the way - the same route
     * the handoff row takes when tapped. MainActivity is singleTask, so this
     * reaches the existing instance if there is one. The transition is
     * suppressed: this window is never shown, and animating it in and out would
     * advertise a screen the user did not ask for.
     */
    @SuppressWarnings("deprecation") // overridePendingTransition, pre-API-34 only
    private void forward() {
        startActivity(new Intent(this, MainActivity.class)
                .putExtra(MainActivity.EXTRA_QUERY, query)
                .putExtra(MainActivity.EXTRA_MODE, mode)
                .putExtra(MainActivity.EXTRA_DICT, dict)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP));
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            overrideActivityTransition(OVERRIDE_TRANSITION_OPEN, 0, 0);
            overrideActivityTransition(OVERRIDE_TRANSITION_CLOSE, 0, 0);
        } else {
            overridePendingTransition(0, 0);
        }
        finish();
    }

    // ── the window ───────────────────────────────────────────────────────

    // A floating window is sized to its CONTENT - the decor measures the
    // content view with AT_MOST - so the size has to be stated in pixels on
    // the content view itself, not asked for with MATCH_PARENT and a
    // Window.setLayout. Doing only the latter yields a window the height of the
    // handoff row: the content wraps, and the WebView, being `height=0,
    // weight=1`, is handed the excess of a parent that has none.
    // setLayout stays as well, so the window agrees with what it contains.
    //
    // Floating windows are exempt from the forced edge-to-edge that
    // MainActivity.applyWindowInsets exists for, so none of that machinery is
    // needed here; the IME is handled by windowSoftInputMode in the manifest,
    // as it is for MainActivity.
    //
    // Wide enough to read an article, never wider than a tablet's comfortable
    // column, and short enough that the app underneath is still visibly there
    // - the whole point being that the user keeps their place in it.
    private void sizeWindow() {
        Rect bounds = windowBounds();
        int max = (int) TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP,
                DIALOG_MAX_WIDTH_DP, getResources().getDisplayMetrics());
        winW = Math.min((int) (bounds.width() * 0.95f), max);
        winH = (int) (bounds.height() * 0.70f);
        getWindow().setLayout(winW, winH);
    }

    // The window we are actually in, which on a foldable or in split-screen is
    // not the display: getCurrentWindowMetrics answers that, and below API 30
    // the activity's own resources are the closest available.
    @SuppressWarnings("deprecation")
    private Rect windowBounds() {
        if (Build.VERSION.SDK_INT >= 30) {
            return getWindowManager().getCurrentWindowMetrics().getBounds();
        }
        DisplayMetrics dm = getResources().getDisplayMetrics();
        return new Rect(0, 0, dm.widthPixels, dm.heightPixels);
    }

    // Rotation and split-screen resizes are in configChanges, so the activity
    // is NOT recreated and nothing else would recompute a size taken once in
    // onCreate: a popup opened in portrait would stay portrait-shaped on its
    // side.
    @Override
    public void onConfigurationChanged(Configuration newConfig) {
        super.onConfigurationChanged(newConfig);
        sizeWindow();
        if (root == null) return;
        ViewGroup.LayoutParams lp = root.getLayoutParams();
        if (lp == null) return;
        lp.width = winW;
        lp.height = winH;
        root.setLayoutParams(lp);
    }

    private void showPage() {
        runOnUiThread(() -> {
            if (gone) return; // dismissed while the server was starting
            if (web.getParent() == null) {
                root.removeAllViews();
                LinearLayout col = new LinearLayout(this);
                col.setOrientation(LinearLayout.VERTICAL);
                col.addView(web, new LinearLayout.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f));
                col.addView(handoff(), new LinearLayout.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT,
                        ViewGroup.LayoutParams.WRAP_CONTENT));
                root.addView(col, new FrameLayout.LayoutParams(
                        FrameLayout.LayoutParams.MATCH_PARENT,
                        FrameLayout.LayoutParams.MATCH_PARENT));
            }
            web.loadUrl(Shell.searchUrl(this, query, mode, dict));
        });
    }

    /**
     * For when a quick answer turns into real reading: hand the same query to
     * the app proper and get out of the way. MainActivity is singleTask, so
     * this reaches the existing instance if there is one.
     */
    private TextView handoff() {
        TextView t = new TextView(this);
        t.setText(R.string.lookup_open_app);
        t.setGravity(Gravity.CENTER_VERTICAL | Gravity.END);
        t.setTextColor(getColor(R.color.accent));
        t.setBackgroundColor(Color.TRANSPARENT);
        int pad = (int) TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, 12,
                getResources().getDisplayMetrics());
        t.setPadding(pad, pad, pad, pad);
        t.setOnClickListener(v -> forward());
        return t;
    }

    private void showFailure(String message) {
        runOnUiThread(() -> {
            if (gone) return;
            status.setText(getString(R.string.server_failed, message));
        });
    }

    // The activity is singleTop: a second selection while the popup is up
    // arrives here rather than stacking another window.
    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        String q = clean(text(intent));
        if (q == null) return;
        query = q;
        Uri data = intent.getData();
        mode = mode(param(data, "mode"));
        dict = clean(param(data, "dict"));
        // The setting is about this lookup, not about the window that happens
        // to be open: a second selection from an entry point that says "in app"
        // forwards, even though the first one floated.
        if (opensApp(intent, data)) {
            forward();
            return;
        }
        if (!gone && web != null && web.getParent() != null) {
            web.loadUrl(Shell.searchUrl(this, query, mode, dict));
        }
    }

    // ── lifecycle ────────────────────────────────────────────────────────
    // Back is left to the platform: it dismisses the popup rather than walking
    // the SPA's history. A lookup window is one answer to one selection, and
    // the user's way back to what they were reading has to be the obvious one.

    @Override
    protected void onStart() {
        super.onStart();
        Power.enter(this);
        Notif.top(this); // a window the one permission ask can be made from
    }

    @Override
    protected void onStop() {
        super.onStop();
        Power.exit(this);
        Notif.gone(this);
        if (speech != null) speech.stop();
    }

    @Override
    @SuppressWarnings("deprecation") // startActivityForResult: no androidx here, by design
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        // Only the WebView's file picker (D123) can land here: this window runs
        // no import flow of its own, deliberately (see the Storage note above).
        Shell.onActivityResult(this, requestCode, resultCode, data);
    }

    @Override
    protected void onDestroy() {
        gone = true;
        // false, always: a popup closing never stops the server (D67). It goes
        // to BACKGROUND via Power, the Go side sheds caches and threads, and
        // the next lookup from any app is instant rather than a cold start.
        if (retained) ServerProcess.release(false);
        if (web != null) {
            if (web.getParent() != null) ((ViewGroup) web.getParent()).removeView(web);
            if (speech != null) speech.shutdown(); // before the WebView its callbacks post into
            web.destroy(); // the popup's WebView is transient, not a second resident one
        }
        super.onDestroy();
    }
}
