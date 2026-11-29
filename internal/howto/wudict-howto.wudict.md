# wudict howto
wudict: 1
from: en
to: en

Type `wudict help` in the search box for quick access, and [browse](/browse?dict=wudict-howto).

## wudict welcome
## wudict intro
## wudict 1st run
## wudict howto
## wudict help

<em>💡Tip</em>: to come back to this article, search for `wudict welcome` or `wudict intro`.

> *Quick actions*

- [Download free dictionaries](https://legbehindneck.com/wudict)
- [Browse this guide](/browse?dict=wudict-howto): all its entries, A to Z
- [Add the dictionaries you have](/setup)
- Add or remove [lemma data](/lemmas)
- The [dictionary panel <kbd>☰</kbd>](<entry://wudict panel>)
- [wudict markdown](<entry://wudict markdown>): the format of this guide ([↗ source](https://github.com/wuweidict/wudict/blob/master/internal/howto/wudict-howto.wudict.md))

> *wudict features*

- Formats: MDict (`.mdx/.mdd`), StarDict (`.ifo/.idx/.dict/.dz`), Aard 2 (`.slob`), Lingvo DSL (`.dsl/.dsl.dz`), Babylon (`.bgl`), ZIM (`.zim`, or split: `.zimaa`, `.zimab`, …), and wudict markdown (`.wudict.md`)
- One search across all dictionaries, in four [search modes](<entry://wudict search>): prefix, exact, [wildcard](<entry://wudict wildcard>) and full-text
- Groups by language, language pair, content and publisher; add your own in <kbd>☰</kbd> → <kbd>Settings</kbd> → [Edit groups](/groups)
- Double-click a word in an article (📱 double-tap) to look it up
- [The headword list](<entry://wudict headword list>): the headwords that match what you type
- [Find a word](<entry://wudict find>) in the open articles: ![](find.svg) in the header of the dictionary
- A [random word](<entry://wudict random word>) under the empty search box: tap it to read it, ![](die.svg) for another
- Text size: <kbd>☰</kbd> → <kbd>Settings</kbd> → <kbd>−</kbd> <kbd>+</kbd>; 💻 also at the top of <kbd>☰</kbd>
- [Lemmatization](<entry://wudict lemmatization>) for 24 languages: <kbd>☰</kbd> → <kbd>Settings</kbd> → <kbd>Lemmatization…</kbd>; English is built in
- Every headword of a dictionary: <kbd>☰</kbd> → <kbd>Settings</kbd> → <kbd>Browse A–Z…</kbd>
- Your own CSS and fonts: <kbd>☰</kbd> → <kbd>Settings</kbd> → <kbd>Custom styles…</kbd>
- 📱 Full screen, edge to edge and into the camera cutout: long-tap the wuDict icon → **Settings** → **Screen**
- 📱 Select text in any app, then choose <kbd>**wuDict**</kbd> in the text selection menu
- 📱 Import from the file manager: tap a `.mdx/.dsl/.bgl/.zim/.slob/.zip/.7z/.wudict.md` file → <kbd>Share</kbd> → <kbd>**wuDict**</kbd>
- 📱 Import from a web page: long-tap a link to a dictionary file (`.mdx/.slob/.dsl/.zip/.7z`) → <kbd>Share</kbd> → <kbd>**wuDict**</kbd>
- One dictionary or a whole collection from one [share link](https://legbehindneck.com/wudict)

📱 Android only · 💻 desktop only · everything else works on both.

| Control | What it does |
| --- | --- |
| <kbd>prefix</kbd> | the [search mode](<entry://wudict search>): prefix, exact, wildcard, full-text |
| <kbd>All dictionaries</kbd> | search everything, a specific dictionary, a language or language pair, a publisher |
| <kbd>◐</kbd> | theme: light, dark, automatic |
| <kbd>⇔</kbd> | wide layout |
| <kbd>⊞</kbd> | open all results |
| <kbd>☰</kbd> | the [panel](<entry://wudict panel>): your dictionaries and settings |

### Quick Start

1. [Add dictionaries](<entry://wudict add dictionaries>): MDict, StarDict, Slob, DSL, Babylon, ZIM, and [more](<entry://wudict formats>).
2. Search. Double-click a word in an article (📱 double-tap) to look it up.
3. In <kbd>☰</kbd>, pin ![](pin.svg) the dictionaries you use most. Pinned dictionaries come first in the results and in the picker.
4. Install the lemma data for your languages: ![](lemmas.svg) [Lemmatization](/lemmas). English is built in.

### Options

At the top of the dictionary panel <kbd>☰</kbd>:

- ![](cog.svg) <kbd>Settings</kbd>: [every setting](<entry://wudict settings>). <kbd>‹ Dictionaries</kbd>, <kbd>Esc</kbd> or 📱 Back returns to the list.
- **Find a dictionary or a setting**: type part of its title or group, or a word such as *dark*, *history* or *font*. Matching settings show above the list; pick one to open it in <kbd>Settings</kbd>. Only the matching dictionaries stay in the list, and the switch above the list changes only them. Closing the panel clears the field.
- <kbd>A–Z</kbd>, beside the field: unpin all dictionaries, so that the whole list is A–Z. It asks first. It shows while a dictionary is pinned and the field is empty.

In <kbd>☰</kbd> → <kbd>Settings</kbd>:

- **Text size**: <kbd>−</kbd> <kbd>15px</kbd> <kbd>+</kbd>. Click the number to reset. The line under it shows the size.
- **Open automatically** sets how many dictionaries open by themselves: in the order of your list, and only those with a result. <kbd>1, first to show a result</kbd> opens the first dictionary to show a result. <kbd>All</kbd> opens every dictionary with a result; many open dictionaries can make the page slow.
- ![](rescan.svg) <kbd>Rescan folders</kbd>: read the dictionary folders again, after you add or remove dictionary files.

More: [search](<entry://wudict search>) · [full-text](<entry://wudict full-text>) · [wildcard](<entry://wudict wildcard>) · [panel](<entry://wudict panel>) · [index](<entry://wudict index>) · [styles](<entry://wudict styles>) · [links](<entry://wudict links>) · [📱 Android](<entry://wudict android>) · [💻 desktop](<entry://wudict desktop>) · [FAQ](<entry://wudict FAQ>)

## wudict search
## wudict search modes
## wudict modes

**Pick a mode in the bar; accents and case do not matter**: `corazon` finds *corazón*, `OXFORD` finds *Oxford*. In exact, prefix and [wildcard](<entry://wudict wildcard>) search, they set the order: the word as typed comes first, and a capital letter or an accent puts the headwords that have it first. Exact and prefix work at once, wildcard once the dictionary is indexed. Full-text needs an optional [index](<entry://wudict index>).

| Mode | Finds | Use it when |
| --- | --- | --- |
| **prefix** | headwords that start with your text | you know how the word begins (the default) |
| **exact** | the headword itself | you know the word |
| **wildcard** | headwords that fit a pattern: `c?t`, `*ology`, `*rain*` | you know some of the letters, or the middle |
| **full-text** | words inside article text, best first | you remember the meaning, not the word |

wudict keeps the mode you select. A word from a link or from another app is looked up in prefix mode.

With [lemmatization](<entry://wudict lemmatization>), *knew* finds **know**.

***

- [index](/browse?dict=wudict-howto)

## wudict full-text
## wudict fts
## wudict full-text syntax

**Several words are a phrase; quotes make it exact**. `no pun intended` finds the phrase. Only if nothing matches, it finds the words near each other, then the words anywhere; the section header names the stage. Full-text searches only the dictionaries whose full-text [index](<entry://wudict index>) is on, and offers to add it to the others. A ZIM archive with its own full-text index needs none: wudict searches it at once, and there a word also finds its inflected forms (`walks` finds *walked*).

| You type | You get |
| --- | --- |
| `pun` | words starting with *pun* |
| `"pun"` | the word *pun* only |
| `"no pun intended"` | exactly that phrase, never widened |
| `pun OR joke` | either |
| `pun NOT punctuation` | *pun*, without *punctuation* |
| `NEAR("bank" "river", 4)` | both words, with at most 4 words between them |
| `(pun OR joke) AND intended` | grouping |

Operators count only in capitals: `wage not minimum` is three words. A query never fails: what cannot be parsed is read as plain words. ![](highlight.svg) <kbd>Highlight matches</kbd> in <kbd>☰</kbd> → <kbd>Settings</kbd> marks the words found. Step through them with the chevrons (💻 <kbd>←</kbd> <kbd>→</kbd>, <kbd>F3</kbd>).

- [index](/browse?dict=wudict-howto)

## wudict wildcard
## wudict wildcards
## wudict wildcard syntax

**A wildcard pattern is the whole headword**: `?` is one character, `*` is any number of characters. Choose <kbd>wildcard</kbd> in the bar. Wildcard searches every indexed dictionary; wudict indexes each dictionary on its first search.

| You type | You get |
| --- | --- |
| `c?t` | *cat*, *cot*, *cut* |
| `b???d` | five letters: *beard*, *blood*, *bread* |
| `*ology` | *biology*, *zoology*, *ology* |
| `*rain*` | *brain*, *rainbow*, *terrain*: *rain* anywhere |
| `un*able` | *unable*, *unbelievable*, *unthinkable* |
| `by the *` | phrases that start with *by the* |
| `apple` | *apple* and *Apple*, not *apples* |

Case and accents do not exclude a headword: `cafe` and `Cafe` both find *Café*. They set the order: `March` lists *March* before *march*, `café*` lists *café* before *cafe*, and `nacion*` lists *nación* first. There are no other special characters. To find a `*` or a `?` in a headword, use exact or prefix. A pattern has at most 64 characters.

- [index](/browse?dict=wudict-howto)

## wudict lemmatization
## wudict word forms
## wudict inflected words
## wudict lemmas

**Lemmatization is applied when a single word finds nothing in a dictionary**: *knew* finds **know**, *estuviera* finds **estar**. 24 languages: English is built in, and the others install in one tap from ![](lemmas.svg) [Lemmatization](/lemmas) (also in <kbd>☰</kbd> → ![](cog.svg)).

Each language is a small download (33 kB to 2.5 MB), used only for dictionaries in that language: Spanish *sale* → **salir** is never searched in an English dictionary. Untick a language to delete it.

When a single word finds nothing in any dictionary, its lemma included, the results list the headwords spelled like it, under "No results": one letter added, left out, replaced, or swapped with its neighbour.

> ❗️ Lemmatization needs the language of the dictionary. Babylon (`.bgl`), Lingvo (`.dsl`), ZIM and wudict markdown declare it. Formats such as `.mdx` do not: wudict takes the first language it finds of these:

1. a language code or English language name at the start of the file name: `spa-eng-oxford.mdx`, `es-es-collins.mdx` (the first language is used)
2. a folder inside a dictionary folder named by a language code or English language name, such as `es`, `spa` or `Spanish`: it applies to the dictionaries in it
3. a language named in the dictionary **title**, e.g. *Dahl's Russian Dictionary*
4. otherwise English, so English dictionaries need no renaming

***

- [index](/browse?dict=wudict-howto)

## wudict panel
## wudict ☰
## wudict settings
## wudict dictionary list

<kbd>☰</kbd> **holds your dictionaries and every setting**. The top rows open ![](cog.svg) <kbd>Settings</kbd> and find a dictionary or a setting; the list below is your dictionaries, in the order results appear.

***

- [index](/browse?dict=wudict-howto)

### Settings ![](cog.svg)

<kbd>☰</kbd> → <kbd>Settings</kbd>. <kbd>‹ Dictionaries</kbd>, <kbd>Esc</kbd> or 📱 Back returns to the list.

**Reading**

- **Text size**: see [wudict text size](<entry://wudict text size>).
- **Theme**: <kbd>Auto</kbd> follows the system, or always <kbd>Light</kbd> or <kbd>Dark</kbd>. <kbd>◐</kbd> switches between the same three.
- ![](highlight.svg) <kbd>Highlight matches</kbd>: mark the words a [full-text](<entry://wudict full-text>) search found.
- ![](speak.svg) <kbd>Read aloud</kbd>: click a sentence or a headword twice (📱 tap twice) to hear it in a system voice. See [wudict read aloud](<entry://wudict read aloud>).
- ![](styles.svg) <kbd>Custom styles…</kbd>: [your own look](<entry://wudict styles>).
- ![](browse.svg) <kbd>Browse A–Z…</kbd>: [read a dictionary page by page](<entry://wudict browse>).

**Search**

- **While you type**: see [wudict headword list](<entry://wudict headword list>).
- **Open automatically**: see [wudict welcome](<entry://wudict welcome>).
- **Group by**: which groups the dictionary picker offers (language, language pair, content, publisher). [Edit groups](/groups) changes them or adds your own, one line per group: `MyGroup = text, other text`. A dictionary joins the group when one of the texts is anywhere in its title or file name. Between backticks, a text is a regular expression: `` MyGroup = `^the\b` ``.

**Empty search box**

- ![](die.svg) <kbd>Show random word</kbd>, <kbd>Random word from</kbd>: see [wudict random word](<entry://wudict random word>).
- <kbd>Keep history</kbd>, <kbd>Clear history</kbd>: see [wudict history](<entry://wudict history>).

**Setup**

- ![](folder.svg) <kbd>Edit folders…</kbd>: [add dictionaries](<entry://wudict add dictionaries>).
- ![](lemmas.svg) <kbd>Lemmatization…</kbd>: [lemma data](<entry://wudict lemmatization>).
- <kbd>Edit groups…</kbd>: the groups of the dictionary picker, as under **Group by**.
- ![](rescan.svg) <kbd>Rescan folders</kbd>: find dictionaries added or removed since. If a dictionary's files are gone, it offers to delete its library folder. The same ![](rescan.svg) is at the end of the find field above the dictionary list, and opening the list does it by itself when the folders have changed.
- <kbd>Full-text for every dictionary…</kbd>: build every full-text [index](<entry://wudict index>) at once.
- <kbd>Reset settings</kbd>: every setting above back to its default; <kbd>Undo</kbd> in its place for a few seconds. Folders, dictionaries, styles and your words stay as they are.
- Under it: the dictionary folders, the library and the config file in use.

***

- [index](/browse?dict=wudict-howto)

### Per dictionary

- ![](pin.svg) pin: add the dictionary to the pinned ones, as the last. Pinned dictionaries come first, in your order; all the others follow A–Z. The results and the picker use this order.
- ![](top.svg) to the top: make the dictionary the first in the list. An unpinned dictionary is pinned.
- <kbd>▲</kbd> <kbd>▼</kbd>, or 💻 drag <kbd>⠿</kbd>: move a pinned dictionary among the pinned ones.
- the checkbox: include the dictionary in *All dictionaries* searches. With the box cleared, the dictionary can still be chosen in the dictionary picker.
- the dictionary name: search only this dictionary.
- <kbd>full-text</kbd> <kbd>media</kbd>: optional [indexes](<entry://wudict index>), with their size.
- ![](browse.svg) <kbd>Browse</kbd>: [A–Z](<entry://wudict browse>).
- **About this dictionary**: its details, and <kbd>Rename…</kbd>: the title the app shows. Leave it empty for the dictionary's own title.
- the file row: its files, and 🗑 <kbd>Remove…</kbd> ([remove](<entry://wudict remove>)).

## wudict text size
## wudict font size
## wudict zoom

In <kbd>☰</kbd> → <kbd>Settings</kbd>, the first row: <kbd>−</kbd> <kbd>15px</kbd> <kbd>+</kbd>; click the number to reset. It sets the size of article text, and the line under it shows that size; the app keeps it. 💻 The same buttons are at the top of <kbd>☰</kbd>, beside <kbd>Settings</kbd>.

## wudict add dictionaries
## wudict add
## wudict folders
## wudict setup
## wudict import

**Put dictionary files in a folder wudict reads, or import them**. They are searchable at once, and indexed in the background. [Setup](/setup) lists the folders and imports files.

- **Import**: on [Setup](/setup), drop or choose a file, or paste a download link, then <kbd>Install</kbd>. An archive (`.zip`, `.7z`) is unpacked; the parts of a dictionary (an `.mdd` beside its `.mdx`) are found for you.
- 📱 Open a dictionary file with wuDict from your file manager, or share it to wuDict. Long-tap a download link on a web page → Share → wuDict.
- 📱 The wuDict build from GitHub also reads *Internal storage → Dictionaries*, once you allow *All files access*.
- 💻 **Folders**: on [Setup](/setup), paste the path of any folder; subfolders are read too. The default is `~/Dictionaries`.

After copying files into a folder, open <kbd>☰</kbd>: new dictionaries are added when the list opens. If one is still missing, press ![](rescan.svg) beside the find field above the list. Copy every part of a dictionary: see [wudict formats](<entry://wudict formats>).

***

- [index](/browse?dict=wudict-howto)

## wudict formats
## wudict dictionary formats
## wudict files

**wudict reads these formats**.

| Format | Files |
| --- | --- |
| MDict | `.mdx`, and its `.mdd` resources; a stylesheet, script or other resource file beside the `.mdx` replaces its `.mdd` copy |
| StarDict | `.ifo` with `.idx` and `.dict` (or `.dict.dz`), `.syn` |
| Aard 2 | `.slob` |
| Lingvo DSL | `.dsl` or `.dsl.dz`, and its `.files.zip` |
| Babylon | `.bgl` |
| ZIM | `.zim` (Kiwix, Wikipedia, Wiktionary), or a split archive: `.zimaa`, `.zimab`, … |
| wudict markdown | `.wudict.md`, a [text file you can write](<entry://wudict markdown>) |

wudict converts Speex `.spx` audio, so that the browser plays it. To give a dictionary its language, start the file name with a two- or three-letter language code: `fr-es-oxford.mdx`, `fra-spa-oxford.mdx`. A folder named after a language (`es/`) does the same for the dictionaries in it.

***

- [index](/browse?dict=wudict-howto)

## wudict index
## wudict indexing
## wudict prepare

**wudict indexes each dictionary in the background**. A dictionary without the headword index is searchable too. The index makes the search faster, and uses less memory, CPU and battery. In the dictionary panel <kbd>☰</kbd>, the optional <kbd>full-text</kbd> switch adds the full-text index: for a large dictionary, it can take gigabytes.

- <kbd>media</kbd> copies the pictures and sounds of a dictionary into its index. The dictionary then works without its dictionary files, and images and audio load faster.
- <kbd>Full-text for every dictionary…</kbd> in <kbd>☰</kbd> → <kbd>Settings</kbd> adds the full-text index to every dictionary. For a large collection, this takes gigabytes of disk and can take hours.
- ⟳ on a switch, or a **Rebuild** line: an outdated index, made by an older wudict, before the dictionary files changed, or with another compression. One click rebuilds it.
- DSL, Babylon and wudict markdown are indexed when first opened. ZIM is indexed only when you ask, because a ZIM file has an index of its own that wudict uses.

An index usually takes less space than the dictionary file.

Article text is stored with zstd. To store it with DEFLATE instead, for a program that reads only DEFLATE, set `COMPRESSION = "deflate"` in `wudict.toml` ([settings](<entry://wudict command line>)); `"none"` stores it uncompressed. Dictionaries indexed before the change are then shown as outdated, and **Rebuild** converts them.

***

- [index](/browse?dict=wudict-howto)

## wudict browse
## wudict all headwords

**Read a dictionary word by word, A to Z**: ![](browse.svg) <kbd>Browse</kbd> on a dictionary in <kbd>☰</kbd>, or ![](browse.svg) <kbd>Browse A–Z…</kbd> in <kbd>☰</kbd> → <kbd>Settings</kbd>. [Try it on this guide](/browse?dict=wudict-howto).

Tap a letter to jump; type a word, or its start, in <kbd>Jump to…</kbd> to go there; tap a headword to read it. After a jump, the headword you typed is filled in colour. A headword that starts with what you typed has a frame, with the typed part in bold. When no headword matches, a line shows where your word would be. Accents and capitals do not matter. 💻 The <kbd>←</kbd> <kbd>→</kbd> keys turn pages, <kbd>Home</kbd> <kbd>End</kbd> jump to the first and last page.

***

- [index](/browse?dict=wudict-howto)

## wudict links
## wudict cross-references
## wudict double-click
## wudict double-tap

**Click a link in an article to follow it; double-click any word (📱 double-tap) to look it up**. A link is looked up in the dictionary you are reading first, then in all of them. Back returns to where you were.

Every search has its own address, so you can bookmark it: `/?q=word&mode=exact`. 📱 `wudict://lookup?q=word` opens a lookup from other apps and scripts.

***

- [index](/browse?dict=wudict-howto)

## wudict headword list
## wudict suggestions
## wudict autocomplete
## wudict while you type

**As you type, wudict lists the matching headwords under the search box**: the headwords of all the dictionaries in your search show in one list, and the results change only when you select one.

- 💻 <kbd>↓</kbd> and <kbd>↑</kbd> move through the list; <kbd>Enter</kbd> looks up the highlighted headword. 📱 Tap a headword.
- <kbd>Enter</kbd> with no headword highlighted searches for your text as you typed it.
- <kbd>Esc</kbd> closes the list.

A headword you select shows only its own articles; the headwords that start with it are in the list. To see their articles too, click the search box and press <kbd>Enter</kbd> (📱 tap the search box, then the keyboard's search key).

To search as you type instead, set <kbd>While you type</kbd> to <kbd>Live search</kbd> in <kbd>☰</kbd> → <kbd>Settings</kbd>. 💻 <kbd>↓</kbd> then opens the same list for the text in the search box.

The list starts at 2 characters and shows at most 100 headwords: scroll it, or type more letters to narrow it. The word you typed comes first, then the headwords and phrases that start with it, shortest first.

When no headword matches your text exactly, the list also shows, after a line:

- its lemma, when an earlier search loaded the lemma data of the language
- the headwords spelled like it, when no headword starts with your text: *recieve* → **receive**. More letters cannot bring a headword back, so the list shows them at once.

In wildcard mode it lists the headwords that fit your pattern. Full-text mode has no list: press <kbd>Enter</kbd> to search.

***

- [index](/browse?dict=wudict-howto)

## wudict history
## wudict favourites
## wudict star

**Click the empty search box (💻 or press <kbd>↓</kbd>) to see your favourites and the words you looked up**, latest first. Pick one to look it up again.

**Press ☆ after a headword to add it to your favourites**; press ★ to remove it.

- A favourite opens in the dictionaries you starred it in, named after the word in the list, also when they are switched off. If they were removed, the favourite is looked up like a word you type.
- 💻 <kbd>Ctrl</kbd>+<kbd>D</kbd> (<kbd>⌘</kbd>+<kbd>D</kbd> on a Mac) stars the article you are reading. <kbd>Shift</kbd>+<kbd>Delete</kbd> removes the selected word from the list.
- 📱 Touch and hold a word in the list to remove it.
- To put a removed favourite back, press <kbd>Undo</kbd> in its place within a few seconds (💻 or <kbd>Ctrl</kbd>+<kbd>Z</kbd>).

A word goes into your history when you press Enter, follow a link to it, pick it from a list, or keep it in the box with its article open. History keeps the latest 500 words.

- With <kbd>Keep history</kbd> off, no words are added and your history is hidden. It is not deleted: it shows again when you turn the switch back on.
- <kbd>Clear history</kbd> deletes it: at the foot of the list under the empty search box, or in <kbd>☰</kbd> → <kbd>Settings</kbd>. <kbd>Undo</kbd> in its place brings it back within a few seconds (💻 or <kbd>Ctrl</kbd>+<kbd>Z</kbd> in the empty search box).
- <kbd>Keep history</kbd> is in <kbd>☰</kbd> → <kbd>Settings</kbd>.

Both lists are text files next to `wudict.toml`, one word per line: `history.txt` and `favourites.txt`. In `favourites.txt` a tab after the word is followed by the dictionary; a word without one is looked up like a word you type. Every device that uses this wudict sees the same lists.

***

- [index](/browse?dict=wudict-howto)

## wudict random word
## wudict random

**A random word shows under the empty search box**: tap the word to read it in the dictionary named after it. The search mode changes to exact. Tap ![](die.svg) (💻 or press <kbd>Space</kbd> outside the search box) to show another word. The dictionary name after the word opens that dictionary in Browse, at the word. Back returns to the same word.

- 💻 With favourites or history, press <kbd>↑</kbd> in the empty search box, then <kbd>Enter</kbd>, to read a random word at once. The last row of the list does the same.
- 📱 Touch and hold the wudict icon and tap <kbd>Random word</kbd>.

The word comes from the dictionaries in the dictionary picker. While the picker shows <kbd>All dictionaries</kbd>, <kbd>Random word from</kbd> in <kbd>☰</kbd> → <kbd>Settings</kbd> sets the dictionaries:

- <kbd>Enabled dictionaries</kbd>: the default.
- <kbd>Pinned dictionaries</kbd>: the pinned dictionaries that are enabled. With no pinned dictionary, the enabled dictionaries.
- <kbd>All dictionaries, enabled or not</kbd>.

Only indexed dictionaries give words. A random word is one word of 4 to 18 letters (1 to 8 in Chinese, Japanese and Korean). wudict skips words that look like names, abbreviations, phrases or inflected forms.

A random word goes into your history only when its article stays open for 2 seconds. To turn the word off, tap <kbd>✕</kbd> at the end of its line, or <kbd>Show random word</kbd> in <kbd>☰</kbd> → <kbd>Settings</kbd>. <kbd>Undo</kbd> in its place (💻 or <kbd>Ctrl</kbd>+<kbd>Z</kbd> / <kbd>⌘</kbd>+<kbd>Z</kbd> in the empty search box) brings back the same word; <kbd>Show random word</kbd> turns it on again later.

***

- [index](/browse?dict=wudict-howto)

## wudict examples
## wudict brief view
## wudict full view
## wudict secondary text

**Press ![](full.svg) at the right of a dictionary's header to show its examples**; press again to hide them. Lingvo DSL dictionaries mark examples, sub-entry links and other secondary text, and an article opens with it hidden: the dotted line in the icon is the hidden text. Shown, it is grey. The next result opens the way you left the last one. A [full-text](<entry://wudict full-text>) match inside secondary text shows it for that result. 💻 <kbd>Ctrl</kbd>+<kbd>\*</kbd> switches the section you are reading.

In other dictionaries the same button opens every collapsed block of the articles, such as <kbd>More examples</kbd>, and closes them all when none is closed. A block still opens and closes by its own title. With the button on, the next result opens with all its blocks open; with it off, as the dictionary has them.

***

- [index](/browse?dict=wudict-howto)

## wudict find
## wudict find in page
## wudict find in article

**Press ![](find.svg) in the header of an open dictionary to find a word in its articles**. Type a word or a phrase and press <kbd>Enter</kbd>: every match is marked and the first one comes into view. Step through the matches with the chevrons or with <kbd>Enter</kbd> again (💻 <kbd>Shift</kbd>+<kbd>Enter</kbd> steps back; <kbd>←</kbd> <kbd>→</kbd> and <kbd>F3</kbd> work too). <kbd>✕</kbd> or 💻 <kbd>Esc</kbd> closes the field and removes the marks; the marks of a full-text search come back.

A word matches from its start: `gate` finds *gate* and *gateway*, not *navigate*. Several words are a phrase, found only side by side and in that sequence. Capitals and accents make no difference. The field turns red when nothing matches.

***

- [index](/browse?dict=wudict-howto)

## wudict read aloud
## wudict speak
## wudict pronunciation
## wudict TTS
## wudict Text-to-speech

**Click a sentence in an article, or a headword, then click it again to hear it** (📱 tap, tap again) in a system voice for its language.

- The first click marks what will be read: the example or the sentence you clicked, or the headword. The speaker icon appears. Click somewhere else to mark something else, or click the mark while it is read to stop.
- The ⏭ next to the speaker icon reads on: the next sentence or example, or, after a headword, its article. <kbd>Keep reading</kbd> in the chevron menu goes on to the end of the article.
- To put the mark away, click an empty spot (📱 or tap the ✕).
- 💻 <kbd>Esc</kbd> stops the reading and puts the speaker icon away. <kbd>Space</kbd> pauses and resumes the reading; when nothing is read, it scrolls as usual.
- The media keys of a keyboard or a headset work too: play/pause, next (⏭), and previous to hear the unit again from its start.
- To hear any other text, select it and press the speaker icon.

Abbreviations are read in full; phonetic transcriptions are skipped. If the language of the dictionary is unknown, wudict uses the language of the default system voice, when that language uses the script of the selection.

The chevron next to the speaker icon offers the other language of the dictionary, the voices for the language, and <kbd>Other languages…</kbd>. A language picked there is kept for that dictionary. To turn reading aloud off, use ![](speak.svg) <kbd>Read aloud</kbd> in <kbd>☰</kbd> → ![](cog.svg). The recordings of a dictionary play with a click on their own speaker icon.

To see it in action, click the text below, then click it again:

> For a moment, nothing happened. Then, after a second or so, nothing continued to happen.

***

- [index](/browse?dict=wudict-howto)

## wudict styles
## wudict custom styles
## wudict css
## wudict theme

**Use your own CSS**: ![](styles.svg) <kbd>Custom styles…</kbd> in <kbd>☰</kbd> → <kbd>Settings</kbd>. <kbd>App</kbd> styles the page, <kbd>Article</kbd> every dictionary article. <kbd>Files</kbd> adds fonts and images, and <kbd>Insert</kbd> puts them into the CSS. Pick a preset, edit it, then <kbd>Save</kbd>. The page previews the changes as you type.

<kbd>◐</kbd> switches between light, dark and automatic theme. <kbd>Clear</kbd> then <kbd>Save</kbd> removes a style. If a custom style hides the page, add `?style=off` to the address (💻 desktop only). A font for one dictionary: [wudict fonts](<entry://wudict fonts>).

***

- [index](/browse?dict=wudict-howto)

## wudict fonts
## wudict dictionary font

**Give a dictionary its own font**: put a font file beside the dictionary file, with the same name.

- `oxford.ttf` beside `oxford.mdx`, `oxford.dsl.dz` or `oxford.ifo`. For `notes.wudict.md`, the name is `notes.wudict.ttf`.
- `font.ttf` is for every dictionary in its folder that has no font of its own.
- `.ttf`, `.otf`, `.woff` and `.woff2` files can be used.

All text in the dictionary's articles is shown in that font, also where the dictionary's own style sets a different font. ❗️ A symbol or phonetic font that the dictionary supplies is replaced too: if phonetic signs show as boxes, remove the file. Custom styles still change the font.

Reload the page after you add, replace or delete the file. If wudict cannot use the file, **About this dictionary** says so. To set one font for all articles, use [custom styles](<entry://wudict styles>). A stylesheet for one dictionary: [wudict dictionary css](<entry://wudict dictionary css>).

***

- [index](/browse?dict=wudict-howto)

## wudict dictionary css
## wudict custom.css
## wudict dictionary stylesheet

**Give a dictionary its own stylesheet**: put a `.css` file beside the dictionary file, with the same name.

- `oxford.css` beside `oxford.dsl`, `oxford.ifo`, `oxford.slob`, `oxford.bgl` or `oxford.zim`. For `notes.wudict.md`, the name is `notes.wudict.css`.
- `custom.css` is for every dictionary in its folder, MDict dictionaries too.
- When both are there, `custom.css` is applied first, then the dictionary's own file, which wins between equally specific rules.

The stylesheets apply after the dictionary's own style: where a rule of yours and a rule of the dictionary are equally specific, yours wins. A `url()` in the file, for example `url(paper.png)`, finds the file in the same folder.

For MDict, `oxford.css` beside `oxford.mdx` keeps its MDict meaning: it replaces a stylesheet of the same name that the dictionary uses. Only `custom.css` is added.

When you [import](<entry://wudict import>) a bundle that has a `custom.css` or `font.ttf` beside several dictionaries, each dictionary gets its own copy. When you [remove](<entry://wudict remove>) a dictionary that is the only one in its folder, its copies go with it.

Reload the page after you add, change or delete a file. These files are not the same as [custom styles](<entry://wudict styles>): custom styles are for all dictionaries, you edit them in the app, and they win over all of these files.

***

- [index](/browse?dict=wudict-howto)

## wudict remove
## wudict delete

In <kbd>☰</kbd> → the file row of the dictionary → 🗑 <kbd>Remove…</kbd>, then choose what to delete: everything, only the index, or (once its media is packed) only the dictionary files. ❗️ The deletion is permanent.

To leave a dictionary out of *All dictionaries* searches, clear its checkbox in the dictionary panel <kbd>☰</kbd>.

***

- [index](/browse?dict=wudict-howto)

## wudict android
## wudict mobile

📱 **Look up a word from any app**: select it and pick <kbd>wuDict</kbd> in the selection menu, or share it to <kbd>wuDict</kbd>. The article opens in a popup over the other app. To close it, press **Back** or tap outside the popup.

> To open the full app in place of the popup: long-press the wuDict icon → <kbd>wuDict Settings</kbd> → **Look up in the full app**, and tick the source.

- **Add dictionaries** by opening or sharing a file to wuDict: see [wudict add dictionaries](<entry://wudict add dictionaries>).
- **Full screen**: long-tap the wuDict icon on the home screen → <kbd>Settings</kbd> → **Screen**: *Hide while you read* hides the system bars, *Edges of the screen* draws edge to edge, into the camera cutout.
- The keyboard hides when you scroll an article. Off screen, wuDict uses one CPU core.
- **Reading apps**: in the reader's dictionary settings, choose wuDict, or a dictionary wuDict answers for: *ColorDict*/*GoldenDict*, *Aard 2*, *Lingvo*, *Fora* or *Dictan*. In Moon+ Reader, a *Customized* dictionary with the URL `wudict://lookup?q=%s` also works.
- `wudict://lookup?q=word` opens a lookup from automation apps and scripts.

***

- [index](/browse?dict=wudict-howto)

## wudict desktop
## wudict computer

💻 **wudict runs in your browser**, at `localhost:6888`, as a small program on your computer: a menu-bar icon on macOS, a tray icon on Windows. Nothing leaves the machine.

| Key | Action |
| --- | --- |
| <kbd>/</kbd> | go to the search box; typing anywhere does too |
| <kbd>Esc</kbd> | closes what is open, one press each: read aloud, find in articles; with nothing open, goes to the search box. In <kbd>☰</kbd>: the first press makes the find field empty, the next press closes the panel; in <kbd>Settings</kbd>, a press returns to the list |
| <kbd>←</kbd> <kbd>→</kbd> · <kbd>F3</kbd> · <kbd>Ctrl</kbd> <kbd>G</kbd> | step through [full-text](<entry://wudict full-text>) matches |
| <kbd>Space</kbd> | another [random word](<entry://wudict random word>), while one shows and you are not typing in the search box |

- **wuDict Hover** (Chrome, Firefox): hover a word on any web page (optionally holding <kbd>Alt</kbd>) to see its definition in a popup.
- **Command line**: `wudict searchall word` searches from a terminal; `wudict dump -format md` writes any dictionary as [wudict markdown](<entry://wudict markdown>); `wudict help` lists the rest ([command line](<entry://wudict command line>)).

***

- [index](/browse?dict=wudict-howto)

## wudict command line
## wudict CLI
## wudict advanced

💻 **wudict is also a command line program** on a computer: `wudict help` lists every command and setting. The ones used most:

| Command | Action |
| --- | --- |
| `wudict lookup <file> <word>` | look up a word in one dictionary |
| `wudict searchall <word>` | search every dictionary in your folders |
| `wudict info <file>` | show a dictionary's details and files |
| `wudict keys <file>` | list a dictionary's headwords |
| `wudict ingest -fulltext <file>` | index a dictionary, with its full-text index |
| `wudict dump -format md -o <folder> <file>` | export a dictionary as [wudict markdown](<entry://wudict markdown>) |
| `wudict token` | print the link that carries the access key |

A setting is a flag, an environment variable or a line in `wudict.toml` (`~/.wudict`, or `~/.config/wudict` on Linux); a flag wins over the environment, the environment over the file.

<details>
<summary>Safety limits (advanced)</summary>

These limits stop a damaged or hostile file from making wudict use unlimited memory or disk. Change one only when a dictionary you trust does not open and the message names the limit. A higher limit lets a bad file use that much; a lower one can stop your dictionaries from opening. A value outside the range is moved to its nearest end. Each is also a flag of `serve` and `ingest`: `MAX_ZIM_CLUSTER` is `--max-zim-cluster`.

| Key | Default | Range | Bounds |
| --- | --- | --- | --- |
| `MAX_ZIM_CLUSTER` | `256MB` | 16MB to 4GB | one ZIM cluster, unpacked |
| `MAX_SLOB_BIN` | `256MB` | 16MB to 4GB | one Aard 2 (`.slob`) bin, unpacked |
| `MAX_MDICT_BLOCK` | `256MB` | 16MB to 4GB | one MDict (`.mdx`, `.mdd`) block, unpacked |
| `MAX_STARDICT_INDEX` | `256MB` | 16MB to 4GB | a compressed StarDict index (`.idx.gz`), unpacked; 16 times the size of the file is always allowed |
| `MAX_BGL_BLOCK` | `64MB` | 8MB to 4GB | one Babylon (`.bgl`) block |
| `MAX_LEMMA_SIZE` | `64MB` | 16MB to 1GB | one lemma data file, unpacked |
| `MAX_IMPORT_SIZE` | `256GB` | 1GB to 64TB | one dictionary taken out of an archive, or downloaded |
| `MAX_IMPORT_RATIO` | `2000` | 100 to 100000 | how many times its packed size one file in an archive may unpack to |
| `MAX_UPLOAD_SIZE` | `16GB` | 1GB to 64TB | one archive sent to the server from a browser or the app |

</details>

***

- [↗ configuration reference](https://wudict.legbehindneck.com/reference/configuration/#safety-limits)
- [index](/browse?dict=wudict-howto)

## wudict markdown
## wudict md
## wudict md format

**A wudict markdown file is a dictionary you write in a text editor**. This guide is one. Line 1 is `#` and the title, line 2 is `wudict: 1`; each entry is a `## headword` followed by its text. Save it as `name.wudict.md` in a dictionary folder.

<details>
<summary>An example</summary>

***

- [↗ wudict markdown specification](https://github.com/wuweidict/wudict/blob/master/docs/WUDICT-MARKDOWN.md)
- [index](/browse?dict=wudict-howto)

```markdown
# My Glossary
wudict: 1

## colour
## color

The property of an object that depends on the light it reflects. See [hue](entry://hue).
```

</details>

More `##` lines right under the first are other spellings. A link such as `[hue](entry://hue)` looks up its target. Tables, lists, images and the rest of standard markdown work. 💻 `wudict dump -format md` exports any dictionary to wudict markdown. To edit this guide, put a copy in your folder: [Setup](/setup) → **Put the wudict howto in this folder**.

***

- [index](/browse?dict=wudict-howto)

## wudict install dictionaries
## wudict shareable URLs

**A share link installs a dictionary or a whole collection**. It opens in wudict, which lists the dictionaries and installs the ones you pick. Examples:

- [🔗 wudict share links](https://legbehindneck.com/wudict)

Other ways to install dictionaries:

- 📱 tap a `.mdx/.dsl/.bgl/.zim/.slob/.zip/.7z/.wudict.md` file in a file manager → <kbd>**Share**</kbd> → <kbd>**wuDict**</kbd>
- 📱 long-tap a link to a dictionary file on a web page → <kbd>**Share**</kbd> → <kbd>**wuDict**</kbd>
- 💻 <kbd>☰</kbd> → <kbd>Settings</kbd> → <strong>Edit folders…</strong>, then drop a dictionary file on <em>"drop one here"</em>

***

- [index](/browse?dict=wudict-howto)

## wudict FAQ

<details>
<summary>How do I free the disk space that wudict uses?</summary>

The dictionary panel <kbd>☰</kbd> shows the size of each index of each dictionary: headword, full-text and media.

- To delete a full-text index or a media pack, tap its switch.
- To delete a dictionary, its indexes or its dictionary files, tap its file row, under <kbd>Browse</kbd>, then 🗑 <kbd>Remove…</kbd>. ❗️ The deletion is permanent.

</details>

<details>
<summary>Why does searching estuviera find nothing?</summary>

Spanish lemma data is not installed, or wudict cannot tell that the dictionary is Spanish. Only English is built in; every other language is a small file you install.

1. Click <kbd>☰</kbd> → <kbd>Settings</kbd> → <kbd>Lemmatization…</kbd> (or <kbd>🔤 Lemmatization</kbd> on the setup page), tick Spanish, and search again. No restart is needed. 💻 [`wudict lemmas download es`](/lemmas) does the same.
2. If the dictionary is a `.mdx` or a `.slob`, give it its language: start its file name with the code (`es-en-collins.mdx`), or put it in a folder named by the code (`es/`). See [wudict lemmatization](<entry://wudict lemmatization>).

</details>

<details>
<summary>What is the format used for this dictionary and where can I see its source code?</summary>

The wudict howto dictionary uses **wudict markdown** format, and you can build your own markdown dictionary using the example source at [↗ wudict-howto.wudict.md](https://github.com/wuweidict/wudict/blob/master/internal/howto/wudict-howto.wudict.md)

also see [<strong>`wudict markdown`</strong>](<entry://wudict markdown>)

</details>

<details>
<summary>Can I convert any dictionary in my collection to wudict markdown?</summary>

Yes. 💻 `wudict dump` exports any dictionary to **wudict markdown** (Windows, Linux, macOS):

```sh
# -mode html (default): every article's HTML kept, as HTML blocks
wudict dump -format md -mode html -o my-output-folder ldoce6.mdx

# -mode clean: only what markdown expresses; stops at an article it cannot convert
wudict dump -format md -mode clean -o my-output-folder ldoce6.mdx
```

The export includes every resource (media, `.js`, `.css`). `-resources text` keeps the text files only, `-resources none` none; `-include` and `-exclude` select by pattern. Flags come before the dictionary file. `wudict dump --help` lists every flag.

also see [<strong>`wudict markdown`</strong>](<entry://wudict markdown>)

</details>

***

- [index](/browse?dict=wudict-howto)
