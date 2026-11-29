// Copyright (C) 2026 glowinthedark
//
// SPDX-License-Identifier: GPL-3.0-or-later

package server

import (
	"bytes"
	"io"
	"os"
	"regexp"
	"sort"
	"strings"
	"testing"

	"golang.org/x/net/html"
)

// index.js carries its own map: a one-line banner opens each region,
// `/* §<id> <tier> — <scope> */`, and docs/FRONTEND.md lists every region with
// its tier (D210). The banners are how code is found without reading the
// file, so a banner that does not parse is a region that silently vanishes
// from the map, and a region the document does not list is one nobody reads
// about. This holds the two in step.
func TestFrontendMap(t *testing.T) {
	banner := regexp.MustCompile(`^/\* §([a-z][a-z0-9-]*) (base|service|state|surface|leaf|control) — (\S.*\S) \*/$`)
	lines := strings.Split(string(indexJSSrc), "\n")
	if !banner.MatchString(lines[0]) {
		t.Errorf("index.js does not open with a region banner: %q", lines[0])
	}
	tiers := map[string]string{}
	for i, l := range lines {
		if !strings.HasPrefix(l, "/* §") {
			continue
		}
		m := banner.FindStringSubmatch(l)
		if m == nil {
			t.Errorf("index.js:%d: a region banner the map cannot read: %q", i+1, l)
			continue
		}
		if prev, ok := tiers[m[1]]; ok && prev != m[2] {
			t.Errorf("index.js:%d: §%s is %s here and %s in an earlier part", i+1, m[1], m[2], prev)
		}
		tiers[m[1]] = m[2]
	}

	doc, err := os.ReadFile("../../docs/FRONTEND.md")
	if err != nil {
		t.Fatal(err)
	}
	listed := map[string]string{}
	for _, m := range regexp.MustCompile("(?m)^\\| `§([a-z][a-z0-9-]*)` \\| ([a-z]+) \\|").FindAllStringSubmatch(string(doc), -1) {
		listed[m[1]] = m[2]
	}
	for id, tier := range tiers {
		switch got, ok := listed[id]; {
		case !ok:
			t.Errorf("§%s (%s) is in index.js but not in the region table of docs/FRONTEND.md", id, tier)
		case got != tier:
			t.Errorf("§%s is %s in index.js and %s in docs/FRONTEND.md", id, tier, got)
		}
	}
	for id := range listed {
		if _, ok := tiers[id]; !ok {
			t.Errorf("docs/FRONTEND.md lists §%s, which index.js has no banner for", id)
		}
	}
}

// A class name means one thing (D210 Am. 1). The page has one class namespace,
// so a rule written for one region's elements lands on every element that wears
// the name: the Settings page's button rule boxed the find button in the result
// header, because both were "sbtn". A class index.css styles is owned by the
// regions that put it on an element: an index.js line belongs to the region its
// banner opens, index.html markup to the innermost element whose id names a
// region (#setPage → §setpage), the rest to index.html. A name with two owners
// is a collision unless docs/FRONTEND.md lists it under "Shared classes" - a
// name that means the same thing on every element that wears it - with exactly
// those owners, so a region that starts wearing a shared name is a decision
// written down, not an accident.
//
// What it reads: class="…" in markup and in index.js strings, className=,
// classList.add/toggle/replace. A class built from a variable or ${…} is
// invisible to it; so is a rule's reach through a descendant selector.
func TestClassOwners(t *testing.T) {
	owners := classOwners(t)
	styled := styledClasses(string(indexCSSSrc))

	doc, err := os.ReadFile("../../docs/FRONTEND.md")
	if err != nil {
		t.Fatal(err)
	}
	sec := string(doc)
	if i := strings.Index(sec, "\n## Shared classes\n"); i >= 0 {
		sec = sec[i+1:]
		if j := strings.Index(sec[3:], "\n## "); j >= 0 {
			sec = sec[:j+3]
		}
	} else {
		t.Fatal(`docs/FRONTEND.md has no "## Shared classes" section`)
	}
	shared := map[string]string{} // class → its owners as the row lists them, sorted
	for _, m := range regexp.MustCompile("(?m)^\\| `\\.([A-Za-z_][\\w-]*)` \\| ([^|]*)\\|").FindAllStringSubmatch(sec, -1) {
		o := strings.Fields(strings.ReplaceAll(m[2], "`", ""))
		sort.Strings(o)
		shared[m[1]] = strings.Join(o, " ")
	}

	for c := range styled {
		o := sortedKeys(owners[c])
		listed, ok := shared[c]
		switch got := strings.Join(o, " "); {
		case len(o) > 1 && !ok:
			t.Errorf(".%s is put on elements by %s: each gets the other's rules. Rename it in one of them, or list it under Shared classes in docs/FRONTEND.md if it means the same thing in both",
				c, strings.Join(o, ", "))
		case ok && got != listed:
			t.Errorf(".%s is put on elements by %s; docs/FRONTEND.md lists %s. A new wearer of a shared name gets all its rules: give the element another name, or add the region to the row if the name means the same thing there",
				c, got, listed)
		}
	}
	for c := range shared {
		switch o := owners[c]; {
		case !styled[c]:
			t.Errorf("docs/FRONTEND.md lists .%s as shared, but index.css has no rule for it", c)
		case len(o) < 2:
			t.Errorf("docs/FRONTEND.md lists .%s as shared, but only %s puts it on an element: drop the row", c, strings.Join(sortedKeys(o), ""))
		}
	}
}

// classOwners maps each class index.html and index.js put on an element to
// the regions (or "index.html") that do it.
func classOwners(t *testing.T) map[string]map[string]bool {
	t.Helper()
	owners := map[string]map[string]bool{}
	name := regexp.MustCompile(`^[A-Za-z_][\w-]*$`)
	add := func(list, owner string) {
		for c := range strings.FieldsSeq(list) {
			if !name.MatchString(c) {
				continue // a piece of ${…} or of a concatenation
			}
			if owners[c] == nil {
				owners[c] = map[string]bool{}
			}
			owners[c][owner] = true
		}
	}

	regions := map[string]bool{}
	banner := regexp.MustCompile(`^/\* §([a-z][a-z0-9-]*) `)
	assign := regexp.MustCompile("className\\s*=\\s*([\"'`])([^\"'`]*)[\"'`]")
	inString := regexp.MustCompile(`class=\\?["']([^"'\\]*)`)
	listCall := regexp.MustCompile(`classList\.(?:add|toggle|replace)\(([^)]*)\)`)
	literal := regexp.MustCompile("[\"'`]([^\"'`]*)[\"'`]")
	region := ""
	for l := range strings.SplitSeq(string(indexJSSrc), "\n") {
		if m := banner.FindStringSubmatch(l); m != nil {
			region = m[1]
			regions[region] = true
			continue
		}
		owner := "§" + region
		for _, m := range assign.FindAllStringSubmatch(l, -1) {
			add(m[2], owner)
		}
		for _, m := range inString.FindAllStringSubmatch(l, -1) {
			add(m[1], owner)
		}
		for _, m := range listCall.FindAllStringSubmatch(l, -1) {
			for _, s := range literal.FindAllStringSubmatch(m[1], -1) {
				add(s[1], owner)
			}
		}
	}
	if len(regions) == 0 {
		t.Fatal("index.js has no region banners")
	}

	type open struct{ tag, owner string }
	stack := []open{{"", "index.html"}}
	z := html.NewTokenizer(bytes.NewReader(indexHTMLSrc))
	for {
		tt := z.Next()
		if tt == html.ErrorToken {
			if z.Err() != io.EOF {
				t.Fatal(z.Err())
			}
			break
		}
		tok := z.Token()
		switch tt {
		case html.StartTagToken, html.SelfClosingTagToken:
			owner := stack[len(stack)-1].owner
			for _, a := range tok.Attr {
				if a.Key == "id" && regions[strings.ToLower(a.Val)] {
					owner = "§" + strings.ToLower(a.Val)
				}
			}
			for _, a := range tok.Attr {
				if a.Key == "class" {
					add(a.Val, owner)
				}
			}
			if tt == html.StartTagToken && !voidElement[tok.Data] {
				stack = append(stack, open{tok.Data, owner})
			}
		case html.EndTagToken:
			for i := len(stack) - 1; i > 0; i-- {
				if stack[i].tag == tok.Data {
					stack = stack[:i]
					break
				}
			}
		}
	}
	return owners
}

var voidElement = map[string]bool{"area": true, "base": true, "br": true, "col": true, "embed": true,
	"hr": true, "img": true, "input": true, "link": true, "meta": true, "source": true, "track": true, "wbr": true}

// styledClasses is every class a selector in css names.
func styledClasses(css string) map[string]bool {
	css = regexp.MustCompile(`(?s)/\*.*?\*/`).ReplaceAllString(css, "")
	attr := regexp.MustCompile(`\[[^\]]*\]`) // [data-x="a.b"] names no class
	class := regexp.MustCompile(`\.([A-Za-z_][\w-]*)`)
	out := map[string]bool{}
	for _, m := range regexp.MustCompile(`([^{}]+)\{`).FindAllStringSubmatch(css, -1) {
		sel := strings.TrimSpace(m[1])
		if strings.HasPrefix(sel, "@") {
			continue
		}
		for _, c := range class.FindAllStringSubmatch(attr.ReplaceAllString(sel, ""), -1) {
			out[c[1]] = true
		}
	}
	return out
}

func sortedKeys(m map[string]bool) []string {
	out := make([]string, 0, len(m))
	for k := range m {
		out = append(out, k)
	}
	sort.Strings(out)
	return out
}
