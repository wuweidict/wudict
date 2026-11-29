---
title: Troubleshooting
description: Symptoms, causes and fixes - missing dictionaries, port in use, no sound, broken articles, slow first searches, disk use, Android.
---

# Troubleshooting

## No dictionaries appear { #no-dictionaries }

| Cause | Fix |
| --- | --- |
| The files are not in a dictionary folder | Compare the folders printed at startup, or shown in <kbd>☰</kbd> → <kbd>Settings</kbd>, with where the files are |
| A file is missing | A StarDict `.dict.dz` needs its `.ifo` and `.idx`; see [Formats](../dictionaries/formats.md) |
| The files were added while wudict was running | Open <kbd>☰</kbd>, or click ↻ (Rescan folders) beside its find field |
| Wrong separator in `DICT_DIR` (environment) | `:` on macOS and Linux, `;` on Windows |

``` sh title="the dictionaries wudict finds in a folder"
wudict list ~/Dictionaries
```

## wudict does not start: DICT_DIR and DB_DIR are the same folder

The library ([`DB_DIR`](../reference/configuration.md#db_dir)) must be a
different folder from every dictionary folder. Usually, set only `DICT_DIR`:
the library is then `~/.wudict/db`, or `~/.local/share/wudict/db` on Linux.

## Port 6888 is in use { #port-taken }

Another program uses the port; startup reports it. Choose another port:

``` sh title="for one run"
wudict --port 9090
```

``` toml title="wudict.toml, for every run"
SERVER_PORT = "9090"
```

Then open `localhost:9090`.

## No browser tab opens { #no-browser }

Open [localhost:6888](http://localhost:6888). A tab is not opened when
[`NO_BROWSER`](../reference/configuration.md#no_browser) is set.

Started without a console, wudict shows an icon instead of output: on Windows
in the notification area (log: `%LOCALAPPDATA%\wudict\wudict.log`), on macOS in
the menu bar (log: `~/Library/Logs/wudict.log`).

## No sound { #audio }

`.mp3`, `.ogg` and `.wav` play in the browser. Speex (`.spx`) is converted to
WAV first: by the built-in decoder in `-cgo` builds, by the external
`speexdec` program in `-purego` builds.

``` sh title="install speexdec"
brew install speex     # macOS
apt install speex      # Debian, Ubuntu
```

[`SPEEXDEC`](../reference/configuration.md#speexdec) (`--speexdec`) sets its
path. Startup prints the decoder in use, or how to install one.

A `.spx` file in a `res/` folder is not converted: use `.mp3` or `.wav` there.

## An article is broken, or its buttons do nothing

A stylesheet or a script of the dictionary is damaged or missing.

- A ⚠ in the result header of the dictionary marks a script error.
- A text resource with NUL bytes is damaged. wudict logs a warning with the
  `res/` path that overrides it.

[Resource overrides](../dictionaries/override.md){ .md-button }

## An image or sound is missing

In the browser's network panel, find the failing request to
`/res/<dictionary id>/<path>`. A `404` means the dictionary lacks the file;
`<path>` is where a [resource override](../dictionaries/override.md) goes.

## The first searches are slow, and the CPU is busy

wudict is indexing the dictionaries, once each, one at a time, in the
background. Indexing one dictionary uses one CPU core.
[`INDEX_WORKERS`](../reference/configuration.md#index_workers) indexes several
at once; [`AUTO_INDEX = "off"`](../reference/configuration.md#auto_index)
turns indexing off.

## Some dictionaries are reported as not searched

The search reached [`SEARCH_MEMORY`](../reference/configuration.md#search_memory)
and did not open the remaining dictionaries that are not indexed. Choose one of
them in the picker to search it alone. The limit is off by default on the
desktop and on by default on Android.

## Wildcard search misses a headword

- A pattern matches the whole headword: `rain` finds only *rain*, `*rain*`
  finds every headword that contains *rain*.
- A capital letter or an accent in the pattern does not exclude a headword;
  it puts the headwords that have it first. With up to 5 results per
  dictionary, the other spellings can be past the last one: click
  <kbd>more…</kbd> in the section header.
- Wildcard matches the headword an entry is filed under, not the other
  spellings the dictionary lists for it. Exact and prefix find those.
- A dictionary that is not indexed yet is not searched; its result section
  offers to add the headword index.

## The library uses too much disk space

The dictionary panel shows each index's size; click a switch to remove that
index. <kbd>Rescan folders</kbd> lists [orphans](../dictionaries/library.md#orphans),
library folders whose dictionary files are gone, and deletes the ones you
tick.

``` sh title="from a terminal"
wudict clean              # list broken library folders and orphans
wudict clean -f           # delete the broken ones
wudict clean -f -orphans  # and the orphans
```

## The Android app shows no dictionaries { #android-no-dictionaries }

FOSS build:

1. **No storage access.** *Settings → Apps → wuDict → Permissions*, or
   Android's *All files access* list: allow it, then reopen the app.
2. **Wrong folder.** The folder is *Internal storage → Dictionaries*, at the
   top level, not inside *Documents* or *Download*.
3. **Files added while the app was open.** <kbd>☰</kbd> → <kbd>Settings</kbd> →
   <kbd>Rescan folders</kbd>.

Google Play build: dictionaries must be imported; see
[Add dictionaries](../apps/android.md#add-dictionaries).

## Indexing does not start while the Android app is in the background

While the app is not on screen, the server starts no new indexing. Indexing
already running continues, with a notification. See
[Battery and memory](../apps/android.md#battery-and-memory).

## A change to wudict.toml has no effect

A command-line flag or an environment variable sets the same key and takes
precedence. The setup page and `/api/config` show where each value comes from.

[Priority](../reference/configuration.md#priority){ .md-button }

## Anything else

Start wudict with `--verbose`: it logs every request, dictionary open, indexing
step and audio conversion. To keep the log in a file as well:

``` sh title="macOS and Linux"
wudict --verbose 2>&1 | tee wudict.log
```

[Open an issue](https://github.com/wuweidict/wudict/issues) with that log and
the output of `wudict --version`.
