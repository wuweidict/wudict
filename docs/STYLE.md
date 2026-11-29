# Writing for wudict

These rules apply to every text a user reads: the manual (`pages/docs`), `README.md`, the
web UI, `wudict --help` and the CLI messages, and the wudict howto. The readers range from
the general public to lexicographers, translators and developers. All of them look for one
fact: the exact term, the exact condition, the exact default.

## How readers read

The rules follow from five findings. The rule numbers are in the right column.

| Finding | Rules |
|---|---|
| Readers scan. On a web page they read at most 28% of the words, mostly the start of headings, lines and paragraphs (Nielsen 2008; the F-pattern). | key word first: 1, 5, 8 |
| Working memory holds about 4 chunks at a time (Cowan 2001). | chunk: 6, 9 |
| A second copy of a fact, or text that repeats a table, adds effort and no understanding (redundancy effect, Sweller). | one place, no filler: 3, 11 |
| Readers follow the words that match their goal (information scent, Pirolli and Card 1999). | headings and links name the thing: 5, 15 |
| A concrete example is understood faster than the rule it shows. A negation takes longer to process than the positive statement (Clark and Chase 1972). | examples, positive form: 7, 10 |

The base is [ASD-STE100 Simplified Technical English](https://www.asd-ste100.org): active
voice, simple tenses, the articles kept, noun clusters of 3 words or fewer, one meaning per
word. Where STE100 and this guide differ, this guide applies.

## Page

1. **Answer first.** The first sentence of a page or a section says what it lets the reader
   do, or what the thing is. Then the common case, then the conditions and exceptions, then
   the detail.
2. **One page, one purpose.** A task page gives steps, in the imperative: "Open the
   dictionary panel." A reference page states facts in the present tense, with the program,
   the setting or the file as the subject: "`AUTH` sets whether a request must carry the
   access key." How wudict works is explained on one concepts page.
3. **One fact, one place.** A fact is stated on one page. Other pages link to it. Delete a
   sentence that only repeats a heading, a table or the section before it. An FAQ answer
   gives the answer in 1 or 2 sentences, then links to the page that holds the detail.
4. **Need to know (D102).** Explain a mechanism only when the reader must decide or act
   with it. "On purpose", "by design", "deliberately" and "the safe reading" do not appear.
5. **Headings name the task or the thing, key word first:** "Remove a dictionary", "AUTH",
   "Unquoted queries". Not sentences or slogans. An FAQ entry is a question in the reader's
   words.
6. **Chunk.** A list has 7 items or fewer. A longer procedure is split under headings.
   Facts with two or more attributes go in a table. A paragraph has 3 sentences or fewer.
7. **An example beside the rule.** Every syntax, setting and command has an example next
   to its description. Where a reader could get the usage wrong, an example shows the right
   form: quoting, argument order, a path with spaces, the choice between two forms, flag vs
   environment variable vs `wudict.toml`. Examples are real and copy-pasteable as shown:
   `~/Dictionaries`, `~/.wudict/db/Oxford`, `Oxford.mdx`.

## Sentence

8. **Key word first.** The first 3 words carry the subject: the control, the setting, the
   condition. A condition comes before the instruction: "If the folder is empty, open the
   setup page."
9. **One fact per sentence.** Aim at 15 words or fewer. The limits are 20 words for a step
   and 25 for a description. A vertical list replaces a sentence with many items. Use a
   colon or a full stop in place of an em dash.
10. **Positive form.** State what is true or what to do. A sentence has 1 negation at most.
    "Never", "always" and "every" state a guarantee: use them only for one the code makes.
11. **No filler.** Delete *simply, just, easily, very, really, basically, actually, of
    course, please, note that, in order to*. Write "Open…" or "wudict opens…", not "You can
    open…" or "It is possible to open…".
12. **Exact and scoped.** Conditions and numbers are exact and have a unit: "within 10
    words", "1 MB to 90 MB". Every default is stated. A statement limited to a platform or a
    build names it: "Windows", "FOSS build". Use the term, not a metaphor (proximity search,
    quarantine attribute). No figures of speech: no antithesis as a closing line ("a
    setting, not a fault"), no personification (wudict does not refuse, know or argue), no
    drama ("Gone."), nothing addressed to the reader's identity.

## Form

13. **Admonitions have fixed meanings.** *warning*: data loss or exposure. *note*: a limit
    of scope or platform. *tip*: an optional shortcut. A collapsed box (`???`) holds what
    most readers skip: internals, measurements, rationale. Values, defaults and required
    actions are never in a box.
14. **UI text is quoted verbatim** in `<kbd>`, ellipsis included: <kbd>Edit folders…</kbd>.
    A path through a UI uses →: <kbd>☰</kbd> → <kbd>Settings</kbd> → <kbd>Lemmatization…</kbd>;
    *Settings → Apps → wuDict → Storage*.
15. **Link text names the target:** "see [Library](…)", never "here" or "this page". A term
    is defined once, in bold, where it is introduced. Other mentions link there.
16. **Spelling is Oxford English** (en-GB-oxendict), also where an STE100 word list differs:
    colour, behaviour, catalogue, centre, licence (noun) and license (verb); organize,
    recognize, normalize; analyse. Computing terms: program, disk, dialog. **Sizes are
    decimal SI**, as wudict prints them: kB, MB, GB (1 MB = 1,000,000 bytes). A limit
    that the code sets in binary units is written in them: 256 KiB, 8 MiB.

## Terms

One name per concept, in every text. A different word tells the reader it is a different
thing. The names below are this project's STE100 technical names and verbs, used only with
the meaning given.

| Use | Meaning | Do not use |
|---|---|---|
| **wudict** | the program, in prose (D27) | wuDict (except the Android app and the browser extension), WuWeiDict (except where the official name is required: title, licence, About) |
| **dictionary** | one dictionary, as wudict lists it | entry (for a dictionary), book |
| **dictionary files** | the files a dictionary consists of on disk: `.mdx` + `.mdd`, `.ifo` + `.idx` + `.dict.dz`, … | original(s), source, source files |
| **index** (verb), **indexed**, **indexing** | building the dictionary's copy in the library | prepare, ingest (except the `ingest` command), cache, import, build |
| **not indexed** | searched through the dictionary's own format | preview, cached, raw |
| **library** | the folder of all indexed dictionaries (`DB_DIR`, `~/.wudict/db`); also the Settings group for the folders, rescan and full-text, of which that folder is part (D212) | DB folder, DB dir, database, cache folder, internal databases |
| **library folder** | one dictionary's folder in the library (`text.db`, `media.db`, `info.txt`, `res/`) | index folder, prepared folder, cache folder |
| **headword index** | the index every indexed dictionary has: exact and prefix search | regular index, base index |
| **full-text index** | the index behind full-text search (FTS5) | FTS index (except in API and CLI reference), text index |
| **media pack** | `media.db`: the dictionary's images and audio, copied into the library | packed media, media index |
| **exact**, **prefix**, **full-text**, **wildcard** | the four search modes, as the API, the URL and the CLI spell them | starts with, contains (retired, D170), substring search, FTS mode, fuzzy, pattern search, glob |
| **wildcard** (character) | `?` (one character) or `*` (any number of characters) in a wildcard query | joker, placeholder, glob character |
| **phrase**, **proximity**, **anywhere** | the three stages of an unquoted full-text query | ladder, rung, widening, step |
| **headword** | the word an entry is filed under | keyword, key (except `wudict keys`), lemma (for a headword) |
| **article** | the text of one entry, as the dictionary formats it | definition (for the whole article), body, card |
| **lemmatization** | finding the lemma of an inflected form and searching for the lemma | morphology, stemming, word forms |
| **lemma**, **inflected form** | *know*, *knew* | dictionary form, base form, word form |
| **lemma data** | the per-language files lemmatization reads | lemma packs, word-form data, lemmatizers, morphology data |
| **resource** | a file a dictionary ships: stylesheet, script, image, audio, font | asset, media file (for all of them) |
| **resource override** | a file in a library folder's `res/` that wudict serves instead of the dictionary's own | patch, repair, fix, replacement |
| **dictionary panel** | the panel the <kbd>☰</kbd> button opens | ☰ panel, the panel (on first mention) |
| **Settings** | the page of the dictionary panel that <kbd>⚙ Settings</kbd> opens; its groups are Reading, Search (which also holds Edit groups… and Lemmatization…), Empty search box and Library | cog menu, folder summary, drawer, preferences, options |
| **setup page** | `/setup` | settings page, configuration page |
| **dictionary picker** | the dictionary drop-down next to the search box | dropdown, selector |
| **group** | a set of dictionaries the picker offers, defined in `groups.ini` | facet, category, tag |
| **enabled** | included in *All dictionaries* searches | active, on, selected |
| **pinned** | placed at the top of the dictionary list, in the user's order; the others are listed A–Z | favourite, starred, my order |
| **favourite** | a word the user starred with ☆ next to the search box; never a dictionary | bookmark, saved word, starred |
| **history** | the words the user looked up, latest first | recent, recents, log |
| **random word** | a headword wudict draws at random from the indexed dictionaries of the search, shown under the empty search box (D202) | word of the day, surprise, lucky, discover, explore, shuffle, serendipity |
| **import** | installing dictionary files from a file or a link | download (for the whole act), add |
| **outdated** | indexed by an older version of wudict, or from dictionary files that have changed since | stale, old |
| **reindex** | rebuild an outdated index; in the app's offer the verb is **Rebuild** (button) and *need rebuilding* (D211), since the offer names what is done, not the command | refresh |
| **access key** | the token a request from the network must carry | password, token (except `wudict token`), secret |
| **orphan** | a library folder whose dictionary files are gone | leftover, deleted externally |

## UI strings and CLI text

17. **Labels and messages use sentence case.** A label that opens a page or a dialog ends
    with "…".
18. **A UI message starts with a capital letter.** A status line of one sentence has no full
    stop. An error reads "Could not *verb*: *reason*". A CLI message is lower case, without
    a full stop, as Go writes errors: "could not create ~/.wudict/db: permission denied".
19. **A destructive confirmation** names what is deleted, its size, and that the deletion is
    permanent. No emoji conveys emotion.
20. **A tooltip states the effect of the control** in one sentence (rule 4 for the
    mechanism).
21. **`wudict --help`:** one entry per command and setting. The entry starts with what it
    does, verb or noun first, and states the default. Every command whose arguments can be
    misread has an example in the *EXAMPLES* section.

## Check before publishing

1. Does the first sentence answer the reader's question?
2. Can a sentence go without losing a fact? Delete it.
3. Is each fact stated once, and linked elsewhere?
4. Does each command, setting and syntax have a correct example?
