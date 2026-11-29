---
title: Search
description: Search modes, full-text search, wildcard search, lemmatization, result order, links to a search, and search from the terminal.
---

# Search

The main page has a search box, the dictionary picker, and the results: one
collapsible section per dictionary.

## Search modes

Choose the mode in the drop-down next to the search box.

| Mode | Matches | Needs |
| --- | --- | --- |
| **exact** | the headword, ignoring case and accents | |
| **prefix** (default) | the headword, then headwords that start with the query; case and accents ignored | |
| **wildcard** | headwords that fit a pattern: `?` is one character, `*` any number of characters; `*rain*` finds headwords that contain *rain* | headword index |
| **full-text** | words in the article text, ranked by relevance | full-text index |

Exact and prefix work on every dictionary, indexed or not. Wildcard searches
only indexed dictionaries: each dictionary gets its headword index in the
background on its first search. Full-text searches only dictionaries that
have the full-text index. A dictionary that does not have the index a search
needs shows a link that adds it.

To add the full-text index to one dictionary, click its <kbd>full-text</kbd>
switch in the dictionary panel. To add it to all dictionaries: <kbd>☰</kbd> →
<kbd>Settings</kbd> → <kbd>Full-text for every dictionary…</kbd>.

## Case, accents and spelling

Every mode ignores case and accents: `corazon` finds *corazón*, `OXFORD`
finds *Oxford*.

In exact, prefix and wildcard search, a capital letter or an accent in the
query sets the order of the results. It does not exclude a result:

-   The headword spelled exactly as typed comes first: `march` lists *march*
    before *March*, `March` lists *March* before *march*.
-   A capital letter puts the headwords with that case first, an accent the
    headwords with that accent: `über` lists *über* and the *Über-* words
    before *uber*.
-   The query spelled in full comes before the headwords it starts: `nacion`
    lists *nación* before *nacional*.
-   The rest is in alphabetical order, as in a printed dictionary: accents
    and case count only between headwords that are otherwise the same.
    `über` lists *über*, *über-*, *Über-*, *Über-Ich*, *überaktiv*,
    *Überaktivität*…

The rules in full:
[Case and accents](../reference/wildcard-syntax.md#case-and-accents) and
[Result order](../reference/wildcard-syntax.md#result-order). A dictionary
that is not indexed yet ignores case and accents only when nothing matches
as typed.

Full-text search ignores accents on Latin letters only: `елка` finds *ёлка*
in exact, prefix and wildcard search, not in full-text search.

No mode corrects spelling: `*orre*` finds *correr*, `*corer*` finds nothing.
When a one-word search finds nothing, wudict shows the headwords spelled like
it under <kbd>No results</kbd>. See [Similar headwords](#similar-headwords).

## Index sizes

For a dictionary of 40,000 entries:

| Index | Size | Built |
| --- | --- | --- |
| headword | about 2 MB | automatically |
| full-text | about 12 MB | on request |

The dictionary panel shows the index sizes for your own dictionaries. An
indexed dictionary is usually smaller than its dictionary files, because
article text is stored compressed.

## Full-text search

Full-text search matches words in the article text of dictionaries that have a
full-text index. Its query has its own syntax
([Full-text query syntax](../reference/fts-syntax.md)); in the other modes the
query is literal text.

### Unquoted queries

A query of several words, without quotes or operators, is matched in up to
three stages. Each dictionary stops at the first stage that returns results.

| Stage | Matches | `no pun intended` finds |
| --- | --- | --- |
| **phrase** | the words adjacent, in the given order | *…and, **no pun intended**, he resigned* |
| **proximity** | all words, at most 10 words between them, in any order | *…clearly **intended** as a **pun**…* |
| **anywhere** | all words anywhere in the article | *…**pun** … **intended**…* |

The result header of a dictionary answered at the second or third stage shows
*phrase not found · words proximity* or *phrase not found · words anywhere*.

## Wildcard search

Wildcard search matches the whole headword against a pattern. `?` stands for
one character, `*` for any number of characters, none included.

| Pattern | Finds |
| --- | --- |
| `c?t` | *cat*, *cot*, *cut* |
| `b???d` | *beard*, *blood*, *bread* |
| `*ology` | *biology*, *ology*, *zoology* |
| `*rain*` | *brain*, *rain*, *rainbow*, *terrain* |
| `un*able` | *unable*, *unbelievable*, *unthinkable* |
| `apple` | *apple*, *Apple*; not *apples* |

[Wildcard syntax](../reference/wildcard-syntax.md){ .md-button }

## Inflected words

When a single-word query returns nothing in a dictionary, wudict looks up the
word's lemma and searches that dictionary again: *knew* → **know**,
*estuviera* → **estar**. A banner names the lemma. A wildcard query that
contains `*` or `?` is not lemmatized.

The retry goes only to dictionaries that returned nothing, and only with lemma
data for the dictionary's language: *sale* → **salir** is never searched in an
English dictionary. How the language is detected:
[Configuration → Lemmatization](../reference/configuration.md#lemmatization).

## Similar headwords

When a one-word search finds nothing, its lemma included, wudict lists the
headwords spelled like the word: *recieve* → **receive**, *Haushlat* →
**Haushalt**. Select one to look it up.

- A similar headword differs from the word by one change: a letter added,
  left out or replaced, or two neighbouring letters swapped. Capitals and
  accents are ignored.
- When no headword is one change away and the word has 5 letters or more,
  wudict lists the headwords two changes away.
- A similar headword starts with the same letter as the word, or with its
  first two letters swapped.
- The headwords that the most dictionaries hold come first, at most 5.

Only indexed dictionaries supply similar headwords. Full-text mode and
wildcard patterns that contain `*` or `?` get none.

English lemma data is built in. To install another language:

-   <kbd>☰</kbd> → <kbd>Settings</kbd> → <kbd>Lemmatization…</kbd>, or
    <kbd>🔤 Lemmatization</kbd> on the setup page, and tick the language. It
    applies from the next search. This is the only way on Android.
-   In a terminal: [`wudict lemmas download ru`](../reference/cli.md#lemmas).
    A running server uses it after a restart.

Untick a language to delete its lemma data.

A language's lemma data is loaded on the first search that needs it and uses
1 MB (Persian) to 90 MB (Slovak) of memory; the Lemmatization page lists each
figure. At most [`MORPH_CACHE`](../reference/configuration.md#morph_cache)
languages stay loaded: 2 on a desktop, 1 on Android. `MORPH_CACHE = "0"` turns
lemmatization off.

## Result order

Results appear in the order of the dictionary panel. The section that opens
first is placed above dictionaries that have not answered yet. **Open first**
in the dictionary panel decides which section that is: the first dictionary in
your order that has a result (*My order*, the default), or the first to answer
(*Fastest*).

A search of several dictionaries shows up to 5 results per dictionary; a search
of one dictionary, up to 25. <kbd>more…</kbd> in a section header shows up to
100 results from that dictionary.

## Headword list

As you type, a list under the search box shows the matching headwords of all
dictionaries in the search. The results change only when you select one.

- <kbd>↓</kbd> and <kbd>↑</kbd> move through the list. <kbd>Enter</kbd> looks
  up the highlighted headword. A click or a tap on a headword does the same.
- <kbd>Enter</kbd> with no headword highlighted searches for the text as typed.
- <kbd>Esc</kbd> closes the list.

A headword you select shows only its own articles; the headwords that start
with it are in the list. To see their articles too, click the search box and
press <kbd>Enter</kbd> (on a phone, tap the search box, then the keyboard's
search key).

To search as you type instead, set <kbd>While you type</kbd> to
<kbd>Live search</kbd> in the dictionary panel. <kbd>↓</kbd> then opens the
same list for the text in the search box.

The list starts at 2 characters and holds at most 100 headwords. Scroll it to
see more. A headword shows once, whatever its capitals. The word you typed
comes first, then the headwords and phrases that start with it, shortest
first.

When no headword matches your text exactly, the list also shows, after a line:

- its lemma, when wudict already has the lemma data in memory from an
  earlier search (marked *lemma*);
- the similar headwords, when no headword starts with your text (marked
  *similar spelling*). Typing more letters cannot bring a headword back, so
  the list shows them at once.

In wildcard mode the list holds the
headwords that fit the pattern. Full-text mode has no list: <kbd>Enter</kbd>
starts the search.

## Cross-references

A link in an article is looked up in the same dictionary first. If that
dictionary has no such headword, all dictionaries are searched, and a banner
says so.

## Brief and full view

Lingvo DSL dictionaries mark part of an article as **secondary text**: usually
the examples, often the links to sub-entries. An article opens with it hidden.
The button at the right end of the dictionary's header shows it. Its icon draws
the hidden line dotted. Shown, secondary text is grey.

Other dictionaries fold the same kind of text into collapsed blocks, such as
**More examples**. There, the button opens every block of the section. If all
blocks are open, it closes them. Each block also opens and closes by its own
title. With the button off, a result opens as the dictionary has it.

- The next result opens the way you left the last one. The choice is stored
  with your other settings, so every browser and the Android app that use the
  same wudict share it.
- A full-text match inside secondary text, or a link to a place inside it,
  shows it for that result only.
- <kbd>Ctrl</kbd>+<kbd>\*</kbd> shows or hides it in the section you are
  reading (desktop).

## Keys and buttons

| Key or button | Action |
| --- | --- |
| <kbd>/</kbd> | focus the search box |
| <kbd>Esc</kbd> | close the dictionary panel, or the list under the search box |
| <kbd>↓</kbd> in the search box | open the list under it: favourites and history when the box is empty, the matching headwords when it has text |
| <kbd>↓</kbd> <kbd>↑</kbd>, then <kbd>Enter</kbd> | select a word in that list and look it up |
| double-click a word in an article | search for it |
| <kbd>⊞</kbd> / <kbd>⊟</kbd> | expand / collapse all results |
| <kbd>⇔</kbd> | wide layout on or off |
| <kbd>◐</kbd> | theme: auto, light, dark |
| <kbd>Ctrl</kbd>+<kbd>\*</kbd> | show or hide secondary text in the section you are reading |

## Dictionary panel

<kbd>☰</kbd> opens it.

| Control                                                               | Effect |
|-----------------------------------------------------------------------| --- |
| <kbd>−</kbd> <kbd>15px</kbd> <kbd>+</kbd> (wider than 600 px)        | article text size; click the size to reset. Also in Settings |
| <kbd>⚙ Settings</kbd>                                                 | the settings below; <kbd>‹ Dictionaries</kbd>, <kbd>Esc</kbd> or Back returns to the list |
| the find field                                                        | narrows the list to the matching dictionaries, and lists the matching settings above it |
| <kbd>A–Z</kbd> (beside the find field)                                | unpin all dictionaries; it asks first. Shown while a dictionary is pinned |

In <kbd>☰</kbd> → <kbd>Settings</kbd>:

| Setting                                                               | Effect |
|-----------------------------------------------------------------------| --- |
| <kbd>−</kbd> <kbd>15px</kbd> <kbd>+</kbd>                             | article text size, shown on the line under it; click the size to reset |
| **Theme**: <kbd>Auto</kbd>, <kbd>Light</kbd>, <kbd>Dark</kbd>         | the same three states as <kbd>◐</kbd> |
| <kbd>Highlight matches</kbd>                                          | mark the query's words in articles (full-text only); on by default |
| <kbd>Read aloud</kbd>                                                 | offer to read selected article text aloud; on by default |
| <kbd>Custom styles…</kbd>                                             | your own CSS |
| **While you type**: <kbd>Show headwords</kbd>, <kbd>Live search</kbd> | list the matching headwords under the search box and search on <kbd>Enter</kbd> (default), or search as you type |
| **Open automatically**                                                | how many result sections open by themselves, in the order of your list |
| **Group by**                                                          | the groups the picker offers |
| <kbd>Edit groups…</kbd>, <kbd>Lemmatization…</kbd>                    | the picker's groups; lemma data, so a word form finds its dictionary form |
| <kbd>Show random word</kbd>, **Random word from**                     | the random word under the empty search box |
| <kbd>Keep history</kbd>, <kbd>Clear history</kbd>                     | the history under the empty search box; Clear history offers <kbd>Undo</kbd> |
| **Library**                                                           | <kbd>Edit folders…</kbd>, <kbd>Rescan folders</kbd>, <kbd>Full-text for every dictionary…</kbd>; under them the folders, library and config file in effect |
| <kbd>Reset settings</kbd>                                             | every setting above back to its default, with <kbd>Undo</kbd>; folders, dictionaries and their indexes, groups, lemma data, styles and words stay |

Each dictionary row:

-   pin: add the dictionary to the pinned ones, as the last. Pinned
    dictionaries come first, in your order; all the others follow A–Z.
    Results and the picker follow this order.
-   to the top (arrow under a bar): make the dictionary the first in the
    list. An unpinned dictionary is pinned.
-   ▲ ▼, or <kbd>⠿</kbd> (drag, desktop): move a pinned dictionary among the
    pinned ones.
-   checkbox: enabled for *All dictionaries* searches. A disabled dictionary
    can still be chosen in the picker.
-   name: search this dictionary only.
-   switches: <kbd>🚀 index</kbd> (then the index size), <kbd>full-text</kbd>,
    <kbd>media</kbd>. Click to add or remove.
-   file row (e.g. `Oxford.mdx`): the dictionary files, the library folder, and
    <kbd>🗑 Remove…</kbd>.
-   **About this dictionary**: its groups and its own description.

<kbd>Rescan folders</kbd> re-reads the dictionary folders; use it after adding
or deleting dictionary files. It is also the ↻ beside the find field above the
dictionary list, and the list does it by itself when it opens on folders that have changed.

## Link to a search

The address holds the query, the mode and the dictionary selection, so a search
can be bookmarked or opened from a script. Back and Forward step through
searches.

```
http://localhost:6888/?q=juniper&mode=prefix&dict=all
```

| Parameter | Value |
| --- | --- |
| `q` | the query |
| `mode` | `exact`, `prefix`, `fts` or `wildcard`; in a wildcard query, write `?` as `%3F` |
| `dict` | `all`, a dictionary id ([`/api/dicts`](../reference/api.md) lists them), or a group, e.g. `g:lang:en` |
| `theme` | `auto`, `light` or `dark`; kept for later visits |

On Android, `wudict://lookup?q=juniper` opens the same search; see
[the Android app](../apps/android.md).

## Search from the terminal

``` sh title="all dictionaries"
wudict searchall phubbing                              # all dictionaries in DICT_DIR
wudict searchall -dict-dir ~/Dictionaries/es phubbing  # one folder
wudict searchall -format raw phubbing                  # the dictionaries' own HTML
wudict searchall -format clean phubbing                # HTML without scripts and styles
```

``` sh title="one dictionary"
wudict lookup   ~/Dictionaries/Oxford.mdx phubbing
wudict prefix   ~/Dictionaries/Oxford.mdx phubb
wudict fts      ~/.wudict/db/Oxford "sudden fear"
wudict wildcard ~/.wudict/db/Oxford 'b???d'
wudict wildcard ~/.wudict/db/Oxford '*phub*'
```

- `lookup` and `prefix` take any dictionary file. `fts` and `wildcard` take
  the library folder of an indexed dictionary. The file row of the dictionary
  in the dictionary panel shows that folder: `~/.wudict/db/Oxford`, or
  `~/.local/share/wudict/db/Oxford` on Linux.
- Flags come before the dictionary and the word:
  `wudict prefix -n 5 ~/Dictionaries/Oxford.mdx phubb`. A flag after the word
  gives a usage error ([Command line](../reference/cli.md)).
- Put a wildcard pattern in single quotes, so that the shell does not expand
  `*` and `?`.
- `searchall` uses exact mode unless `-mode` sets another.

A full-text query has the same syntax as in the web UI. The shell removes
quotes before wudict reads the query, so put a query with double quotes inside
single quotes:

``` sh
wudict searchall -mode fts '"faux ami" NOT linguistics'
```

[Command line reference](../reference/cli.md){ .md-button }
