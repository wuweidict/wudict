# The page: index.html, index.css, index.js

The app's main page is three files and no build step (D210): `index.html` (the
markup), `index.css` (its stylesheet) and `index.js` (its script, one classic
script in the global scope). The server embeds them, strips their comments,
substitutes their placeholders once at start and names each one by a hash of
the bytes it serves (`server.go`, `routes.go`).

## Finding code

```sh
grep -n '^/\* §' internal/server/web/index.js   # the region map, with live line numbers
```

Read the range of the region a change touches, and nothing else. Each region
opens with a one-line banner, `/* §<id> <tier> — <scope> */`; a region can have
several parts, and the grep lists each. Line numbers are never written down
anywhere: the banners are the map, so it cannot go stale.

## Files

| File | Size | What it is |
| --- | --- | --- |
| `index.html` | ~330 lines | the markup, and one first-paint script: the theme and width the reader chose and the bar's height, set before anything can paint |
| `index.css` | ~1,300 lines | the stylesheet; the colour tokens come first (`TestTokenContrast` reads them) |
| `index.js` | ~6,500 lines | the page's script, in the regions below |
| `frame.js` | ~740 lines | runs inside each script-bearing article's iframe |
| `pick.js` | ~850 lines | the word at a point, taps, double clicks; loaded by the page and by every frame |
| `speak.js` | ~1,170 lines | read aloud; fetched on the first selection (`§speak`) |
| `setup.html`, `groups.html`, `lemmas.html`, `browse.html` | 120–510 script lines each | pages of their own, with inline scripts |

Load order: `index.css` (in `<head>`, render-blocking), the user's `app.css`
when there is one, the markup, the first-paint script, `pick.js`, `index.js`
(end of `<body>`, classic, parser-blocking). Placeholders: `index.html` has
`{{VERSION}}`, `{{PICKJS}}`, `{{INDEXCSS}}`, `{{INDEXJS}}` and `{{USERCSS}}`;
`index.js` has build constants only (`{{FRAMEJS}}`, `{{PICKJS}}`,
`{{SPEAKJS}}`, `{{PREFSV}}`, `{{ARTCSS}}`), substituted once (`indexJSServed`).

## Tiers

A region belongs to one tier, and uses its own tier and the ones before it in
this order:

1. **base**: pure helpers, no page state.
2. **service**: mechanisms other code calls, with no product state of their own: the status line, the theme, scrolling under the bar, the layer registry for Back and Escape.
3. **state**: the page's data, how it persists, and the apply function of each setting.
4. **surface**: one part of the screen, the only code that writes it, and its events. A **leaf** is a surface nothing but a control or a reader's action opens.
5. **control**: wiring from outside the page to the surfaces: keys, the address, Back and Forward, the start.

## Regions

| Region | Tier | What it holds |
| --- | --- | --- |
| `§core` | base | `$`, `esc`, `escAttr` |
| `§refs` | base | `parseRef` for dictionary references; `frame.js` holds a copy, and `parseref_test.go` runs both |
| `§theme` | service | theme and wide layout; the theme controls |
| `§userstyles` | service | the user's `article.css` in shadow roots and frames |
| `§status` | service | the status line, the busy spinner, `fetchStream` |
| `§scroll` | service | bringing a target into view under the bar |
| `§layers` | service | the layers Back and Escape close (`LAYERS`, `layersChanged`, `histWrite`) |
| `§prefs` | state | the dictionary list and the reader's choices about it; `state.json` load and save |
| `§settings` | state | each reading setting: its variable, its apply function, its control's handler |
| `§dicts` | state | `/api/dicts`, load phases, the boot screen, the cached list |
| `§lookup` | state | `searchFor` and the other ways a search starts from outside the box |
| `§search` | state | the search request: how it records itself and the one-shot options it consumes |
| `§words` | state | favourites and history, `/api/words`, the stars, Clear history with Undo |
| `§bar` | surface | the top bar: open all, its measured height, hiding on scroll |
| `§picker` | surface | the dictionary picker, its groups, the mode and dictionary chips |
| `§results` | surface | the result sections, notes, arrival order, `doSearch` |
| `§article` | surface | an article on screen: shadow root or frame, fonts, companion styles, frame messages |
| `§fullview` | surface | brief and full view of secondary text |
| `§marks` | surface | the marks of a full-text answer: walking them, the first one brought into view |
| `§find` | surface | find in the open articles |
| `§articleui` | surface | what a reader does inside an article: links, sub-entries, double click, taps, audio |
| `§speak` | surface | the page's side of read aloud: the gate that loads `speak.js`, `speakCtx` |
| `§panel` | surface | the dictionary panel: the list, the cards, order, pins, A–Z, opening and closing |
| `§panelfind` | surface | the panel's find field: dictionaries and settings |
| `§cards` | surface | a card's actions: About, Remove, Rename, the index jobs they start |
| `§setpage` | surface | the Settings page: folders, full-text for every dictionary, orphans, Reset |
| `§recall` | surface | the list under the search box: history, favourites, headwords, its keys and gestures |
| `§random` | surface | the random word |
| `§styler` | leaf | the Custom styles editor |
| `§keys` | control | the keyboard: `/` and printable keys start a search; Escape |
| `§nav` | control | the address: `applyURL`, the `doSearch` wrapper that writes history |
| `§route` | control | Back and Forward (`popstate`), the form's submit, Enter in the box |
| `§boot` | control | the start: the welcome, the boot from cache, the first loads |

## Seams

**One event, several listeners.** These targets get listeners in more than one
region, so the order they are registered in is behaviour. A listener that ends
an event's handling (`preventDefault`, `stopPropagation`, an early return)
says which of the others it runs before.

| Target and event | Regions, in file order |
| --- | --- |
| `#q` input | `§bar` `§results` `§recall` `§random` |
| `#out` click | `§dicts` `§results` `§words` |
| `document` click | `§results` `§cards` `§articleui` |
| `document` keydown | `§keys` `§recall` `§random` |
| `#q` keydown | `§route` `§recall` |
| `#frm` submit | `§results` `§route` |
| `#dict` change | `§picker` `§random` |
| `document` visibilitychange | `§words` `§recall` |

**Messages between the page and an article frame** (`postMessage`, `{t: …}`):
the frame sends `anchor` `h` `hush` `jserr` `key` `nonext` `open` `pick` `ref`
`say` `sel` (handled in `§article`); the page sends `css` `fs` `next` `speak`
`theme` `unsel`.

**Globals between scripts.** `pick.js` defines `wuWordAt`, `wuSelectWordAt`,
`wuTapUnit`, `wuTapUnits`, `wuTapNext`, `wuTapClear` and `wuSpoken`.
`speak.js` defines `wuSpeak`, is handed `speakCtx`, and dispatches `wu:layer`
on `document` when its speaker comes or goes.

**Storage.** `localStorage` holds what belongs to one browser: `wudict_theme`,
`wudict_wide`, `wudict_dict`, `wudict_dismissed`, the last `/api/dicts` answer
with its validator (`wudict_dicts`), and the two pre-`state.json` keys
`adoptLocalPrefs` reads once and removes (`wudict_order`, `wudict_disabled`).
Everything else is `state.json` (`/api/prefs`) or the words files
(`/api/words`).

## Measured structure (2026-11-29)

Parsed with acorn: top-level names, and which regions use them.

- 33 regions in 43 parts; 1,155 references cross a region line.
- 37 of them point against the tier order, in three kinds. Each is a move to
  make before any split into modules, because a module boundary would
  otherwise cut through it:
  - **A. State that calls a surface instead of announcing a change (16).**
    `§words` → `§recall` (`openRecall`, `closeRecall`); `§dicts` →
    `§picker`, `§panel` and `§results` (`refreshDictUI`, `syncPanelHeader`,
    `doSearch`); `§settings` → `§results`, `§random` and `§picker`; `§prefs` →
    `§speak`; `§lookup` → `§results`.
  - **B. The layer registry naming the surfaces it closes (8).** `LAYERS`
    lists `§find`, `§panel`, `§setpage` and `§styler`. Each surface would
    register its own layer instead.
  - **C. Helpers in the wrong region (10).** `lsSet` (`§prefs`, used by
    `§theme`); `cssStr` (`§styler`, used by `§article`); `escPage`,
    `editable` and `typeTarget` (`§keys`, used by surfaces); `lessMotion`
    (`§results`, used by `§scroll`); `prevScroll` (`§bar`, used by
    `§scroll`); `namePending` (`§nav`, used by `§results`).
- The search request is spread over three regions: `lastQuery`, `searchSeq`
  and `searchAC` in `§prefs`; `staleSearch`, `staleWidened` and `lastFromList`
  in `§dicts`; the one-shot options in `§search`. `§results` writes 19
  variables that other regions declare.
- Names that 6 or more other regions use: `$`, `dicts`, `setStatus`,
  `doSearch`, `esc`, `savePrefs`, `dictLabel`, `searchFor`, `lastQuery`,
  `dictsSettled`.

## Shared classes

The page has one class namespace: a rule reaches every element that wears its
class, whichever region put the class there. A class is owned by the regions
that put it on an element (markup belongs to the region its nearest
region-named id names: `#setPage` → `§setpage`). Every class `index.css`
styles has one owner, or is one of these: a name that means the same thing
on every element that wears it, so a change to its rules is a change to all
of them, in every region the row names. `TestClassOwners` holds the rows to
the code both ways; a region that starts wearing a shared name is added to
its row, which is the moment to check the name means the same thing there.

| Class | Worn by | Means |
|---|---|---|
| `.btn` | index.html `§bar` `§dicts` `§panel` `§setpage` `§styler` | the page's button |
| `.spin` | `§bar` `§cards` `§dicts` `§panel` `§results` | the busy spinner |
| `.show` | `§panel` `§status` `§styler` | a transient that is on screen now |
| `.busy` | `§cards` `§status` | a control whose job is running |
| `.empty` | `§dicts` `§results` `§styler` | the message where a list or the results have nothing |
| `.en` | `§panel` `§setpage` | an on/off switch |
| `.err` | `§cards` `§panel` | error text on a card |
| `.col` | index.html `§bar` | the page column; public: the styler's presets name it for `app.css` |
| `.brand` | `§bar` `§setpage` | the wuDict wordmark |
| `.themeBtn` | `§bar` `§panel` | the theme switch |
| `.autodark` | `§article` `§theme` | an article the automatic dark theme darkens |
| `.mbtn` | `§find` `§marks` | a step button in a result header |
| `.rdict` | `§random` `§recall` | the dictionary named after a word |
| `.rmno` | `§cards` `§panel` | the cancel of a removal |
| `.path` | `§panel` `§setpage` | a folder path the reader clicks to copy |
| `.p` | `§setpage` `§styler` | the text of such a path |
| `.meta` | `§panel` `§setpage` | the faint facts after a name |
| `.panel-head` | `§panel` `§setpage` | the panel's head row; the Settings page has the same |
| `.panel-scroll` | `§panel` `§setpage` | the panel's scrolling body; the Settings page has the same |
| `.ttl` | `§panel` `§setpage` | the title in that head row |
| `.headacts` | `§panel` `§setpage` | the buttons in that head row |
| `.fs` | `§panel` `§setpage` | the text-size control |
| `.fsbtn` | `§panel` `§setpage` | its − and + |
| `.fsval` | `§panel` `§setpage` | its size, which resets it |
| `.bulkbox` | index.html `§panel` `§setpage` | a box that asks about many dictionaries at once |
| `.go` | `§panel` `§setpage` | the filled button in such a box, the one that does what it asks |
| `.srow` | `§panelfind` `§setpage` | a Settings row: the page, and the panel's find answers |
| `.sgrp` | `§panelfind` `§setpage` | a group of Settings rows |
| `.shd` | `§panelfind` `§setpage` | a Settings group's heading |
| `.sl` | `§panelfind` `§setpage` | a Settings row's label |
| `.smeta` | `§panelfind` `§setpage` | a Settings row's value or note |
| `.chev` | `§panelfind` `§setpage` | the › of a Settings row that leads to another page |

## Rules

1. New code goes into the region whose tier and concern it has. A new concern
   gets a banner of its own and a row in the region table: `frontend_test.go`
   holds the banners and the table in step, and rejects a banner it cannot
   read.
2. Dependencies point down the tier order. A new edge against it is one more
   item of kind A, B or C above, and is said so in its comment.
3. `index.html` holds markup and the one first-paint script, nothing else
   (`assets_test.go`).
4. A placeholder lives in the file the server substitutes it in; `index.js`
   takes build constants only.
5. A class name means one thing. Before giving an element a class, check the
   name is free: `git grep -n '<name>' -- internal/server/web`.
   `TestClassOwners` rejects a styled class that two regions put on elements
   unless it is listed under Shared classes. A visual check of a CSS change
   covers every screen, not only the one the change is for: a class rule
   reaches every element that wears the class.
