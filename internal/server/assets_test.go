// Copyright (C) 2026 glowinthedark
//
// SPDX-License-Identifier: GPL-3.0-or-later

package server

import (
	"net/http/httptest"
	"regexp"
	"strings"
	"testing"
)

// scriptURL is the /assets/<name>?v=<hash> URL page names; the test fails
// when it names none.
func scriptURL(t *testing.T, page, name string) string {
	t.Helper()
	u := regexp.MustCompile(`/assets/` + regexp.QuoteMeta(name) + `\?v=[0-9a-f]+`).FindString(page)
	if u == "" {
		t.Fatalf("the page names no /assets/%s", name)
	}
	return u
}

// The page's own stylesheet and script are fetched at the URLs it names, by
// the same route table and gate as every other asset: a page that names a
// file the server does not hand back is a blank app, so this asks for each
// one as the browser would and holds it to the bytes the hash was taken of.
func TestPageAssetsServe(t *testing.T) {
	s := newTestServer(t)
	get := func(path string) *httptest.ResponseRecorder {
		rec := httptest.NewRecorder()
		s.ServeHTTP(rec, newRequest("GET", path, nil))
		return rec
	}
	page := get("/").Body.String()
	for _, a := range []struct {
		name, mime string
		body       []byte
	}{
		{"index.css", "text/css", indexCSS},
		{"index.js", "application/javascript", indexJSServed},
		{"pick.js", "application/javascript", pickJS},
	} {
		rec := get(scriptURL(t, page, a.name))
		if rec.Code != 200 {
			t.Errorf("%s: status %d", a.name, rec.Code)
			continue
		}
		if ct := rec.Header().Get("Content-Type"); !strings.HasPrefix(ct, a.mime) {
			t.Errorf("%s: Content-Type %q, want %s", a.name, ct, a.mime)
		}
		if rec.Body.String() != string(a.body) {
			t.Errorf("%s: served bytes differ from the ones its hash names", a.name)
		}
	}
	// The page holds no stylesheet of its own, and one inline script only: the
	// first-paint one (theme, width, bar height), kept short so the page's
	// code cannot drift back inline (D210).
	if strings.Contains(page, "<style>") {
		t.Error("the page holds an inline <style>")
	}
	inline := regexp.MustCompile(`(?s)<script>(.*?)</script>`).FindAllStringSubmatch(page, -1)
	if len(inline) != 1 || len(inline[0][1]) > 512 {
		t.Errorf("the page holds %d inline scripts; want the one first-paint script, under 512 bytes", len(inline))
	}
}

// The page, its stylesheet and script, and the scripts those load are halves
// of one protocol, shipped in one binary, and the browser caches them
// independently - index.html fresh from "/", the rest for a week. A change to
// the messages between them would break silently, so every one is named by a
// hash of the bytes served, and no two can be a version apart (D210).
func TestScriptsAreContentAddressed(t *testing.T) {
	s := newTestServer(t)
	s.Version = "1.2.3"
	page, _ := s.pageFor("")
	pageStr := string(page)

	for _, c := range []struct {
		from, fromName, name string
		body                 []byte
	}{
		{pageStr, "index.html", "index.css", indexCSS},
		{pageStr, "index.html", "index.js", indexJSServed},
		{pageStr, "index.html", "pick.js", pickJS},
		{string(indexJSServed), "index.js", "frame.js", frameJS},
		{string(indexJSServed), "index.js", "pick.js", pickJS},
		{string(indexJSServed), "index.js", "speak.js", speakJS},
	} {
		if want := "/assets/" + c.name + "?v=" + assetTag(c.body); !strings.Contains(c.from, want) {
			t.Errorf("%s does not request %s by content hash (%s)", c.fromName, c.name, want)
		}
	}
	for name, served := range map[string]string{"page": pageStr, "index.js": string(indexJSServed)} {
		if i := strings.Index(served, "{{"); i >= 0 {
			t.Errorf("unsubstituted placeholder in the served %s: %q", name, served[i:min(i+24, len(served))])
		}
	}
	// the hash must actually depend on the content
	if assetTag(frameJS) == assetTag(append(append([]byte{}, frameJS...), '\n')) {
		t.Error("assetTag ignores a change in content")
	}
}

// The page is the only thing that names those hashes, so it must revalidate;
// the scripts it names may be cached hard, because their URL now changes with
// their bytes.
func TestAssetCacheHeaders(t *testing.T) {
	s := newTestServer(t)
	get := func(path string) *httptest.ResponseRecorder {
		rec := httptest.NewRecorder()
		s.ServeHTTP(rec, newRequest("GET", path, nil))
		return rec
	}
	if got := get("/").Header().Get("Cache-Control"); got != "no-cache" {
		t.Errorf(`GET / Cache-Control = %q, want "no-cache" - a stale page would ask for stale scripts`, got)
	}
	for _, p := range []string{"/assets/index.css?v=abc123", "/assets/index.js?v=abc123",
		"/assets/frame.js?v=abc123", "/assets/pick.js?v=abc123", "/assets/speak.js?v=abc123"} {
		rec := get(p)
		if rec.Code != 200 || rec.Body.Len() == 0 {
			t.Errorf("GET %s: status %d, %d bytes", p, rec.Code, rec.Body.Len())
		}
		if got := rec.Header().Get("Cache-Control"); !strings.Contains(got, "immutable") {
			t.Errorf("GET %s Cache-Control = %q, want immutable", p, got)
		}
	}
}

// "no-cache" means revalidate, not "do not store" - but revalidation needs a
// validator, and without one the browser could only re-download the whole
// 100 KB page on every load. This pins the validator AND the freshness
// guarantee D45 depends on: the page still revalidates every time, it just
// stops re-sending itself when nothing changed.
func TestIndexRevalidatesWithoutResending(t *testing.T) {
	s := newTestServer(t)
	s.Version = "1.2.3"

	get := func(inm string) *httptest.ResponseRecorder {
		req := newRequest("GET", "/", nil)
		if inm != "" {
			req.Header.Set("If-None-Match", inm)
		}
		rec := httptest.NewRecorder()
		s.ServeHTTP(rec, req)
		return rec
	}

	first := get("")
	etag := first.Header().Get("ETag")
	if first.Code != 200 || first.Body.Len() == 0 {
		t.Fatalf("GET / = %d, %d bytes", first.Code, first.Body.Len())
	}
	if !strings.HasPrefix(etag, `"`) || !strings.HasSuffix(etag, `"`) || len(etag) < 3 {
		t.Fatalf("ETag = %q, want a quoted entity-tag", etag)
	}

	// The whole point: the same page again costs no body.
	again := get(etag)
	if again.Code != 304 {
		t.Errorf("If-None-Match with the current ETag = %d, want 304", again.Code)
	}
	if again.Body.Len() != 0 {
		t.Errorf("304 carried %d bytes of body", again.Body.Len())
	}
	if got := again.Header().Get("Cache-Control"); got != "no-cache" {
		t.Errorf("304 Cache-Control = %q - the next load must still revalidate", got)
	}

	// A GET compares entity-tags WEAKLY, so a cache may echo ours back as
	// W/"…". A hand-rolled equality check would fail to match a validator we
	// issued ourselves; net/http's comparison must not.
	if rec := get(`W/` + etag); rec.Code != 304 {
		t.Errorf("weak If-None-Match = %d, want 304", rec.Code)
	}
	// …and a list, which is what a browser holding several versions sends.
	if rec := get(`"deadbeef", ` + etag); rec.Code != 304 {
		t.Errorf("If-None-Match list containing the current ETag = %d, want 304", rec.Code)
	}
	// A validator we did not issue must send the page.
	stale := get(`"deadbeef"`)
	if stale.Code != 200 || stale.Body.Len() == 0 {
		t.Errorf("stale If-None-Match = %d, %d bytes - want the page", stale.Code, stale.Body.Len())
	}

	// The stamp is substituted into the page, so it is part of what the browser
	// holds: a rebuild that changes only the version must invalidate.
	other := newTestServer(t)
	other.Version = "9.9.9"
	if _, otherETag := other.pageFor(""); otherETag == etag {
		t.Error("ETag ignores the version stamped into the page")
	}
	// No Last-Modified: these bytes are embedded and have no meaningful date,
	// and a second validator we cannot stand behind is worse than none.
	if got := first.Header().Get("Last-Modified"); got != "" {
		t.Errorf("Last-Modified = %q, want none", got)
	}
}
