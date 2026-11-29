---
title: The library
description: Indexing, library folders, moving a dictionary, outdated indexes, and removing dictionaries, indexes and orphans.
---

# The library

The **library** holds wudict's indexed copy of each dictionary, one library
folder per dictionary. It is `~/.wudict/db`, or `~/.local/share/wudict/db` on
Linux; [`DB_DIR`](../reference/configuration.md#db_dir) sets another folder.

## Indexing

| State | Searched via               | Modes |
| --- |----------------------------| --- |
| not indexed | the dictionary files       | exact, prefix |
| indexed | `text.db` (headword index) | exact, prefix, wildcard; faster, less memory |
| + full-text index | the same `text.db`         | + full-text |

A dictionary is searchable as soon as wudict finds it. On the first search,
wudict indexes its headwords in the background
([`AUTO_INDEX`](../reference/configuration.md#auto_index)), one dictionary at a
time ([`INDEX_WORKERS`](../reference/configuration.md#index_workers)). With
`AUTO_INDEX = off`, dictionaries stay not indexed and use more memory and CPU.

Two formats differ:

- **Lingvo DSL, Babylon and wudict markdown** are indexed when first opened,
  because they have no index of their own.
- **ZIM** is indexed only on request. Its own index answers exact and prefix
  search with little memory, and an indexed copy is several times the size of
  the file. Index a ZIM from the dictionary panel for wildcard or full-text
  search, or for a media pack.

To add the full-text index or the media pack to a dictionary, click its switch
in the dictionary panel, or use [`wudict ingest`](#index-from-the-terminal).

## Library folder

``` text title="~/.wudict/db/Oxford/"
text.db     articles and indexes
media.db    media pack, if added
info.txt    source and build details
res/        resource overrides (optional)
```

`text.db` alone is a complete dictionary. Without `media.db`, images and audio
are read from the dictionary files, if present. Both are SQLite databases:
[The text.db format](../reference/text-db.md) documents the schema.

Article text is stored compressed with zstd, so an indexed dictionary is
usually smaller than its dictionary files.
[`COMPRESSION`](../reference/configuration.md#compression) sets another
compression:

| `COMPRESSION` | Size of the article text | Use |
| --- | --- | --- |
| `zstd` (default) | smallest | |
| `deflate` | 1.3 to 3 times as large | programs and earlier wudict versions that read only DEFLATE |
| `none` | 2 to 7 times as large | |

## Move a dictionary to another machine

1. Copy the library folder, e.g. `~/.wudict/db/Oxford`.
2. Put it in the library of the other machine, or in one of its dictionary
   folders.
3. Search. The dictionary files are not needed. Without `media.db`, there are
   no images or audio.

## Index from the terminal

``` sh
wudict ingest                                       # the dictionary folders (DICT_DIR)
wudict ingest ~/Dictionaries/es                     # one folder
wudict ingest -fulltext ~/Dictionaries/Oxford.mdx   # add the full-text index
```

`ingest` skips the dictionaries already indexed. A new dictionary gets the
headword index only, as in the app.

| Flag | Effect |
| --- | --- |
| `-fulltext` | add the full-text index |
| `-full` | add the full-text index and the media pack |
| `-fulltext=false` | remove the full-text index |

A flag left out keeps what each dictionary has. Flags come before the paths.
See [`ingest`](../reference/cli.md#ingest).

## Outdated indexes

An index is **outdated** when:

- an older version of wudict built it, or
- the dictionary files changed since, or
- its article text has another compression than
  [`COMPRESSION`](../reference/configuration.md#compression). After the upgrade
  to zstd, this is true of every dictionary indexed before.

The dictionary panel then shows *N dictionaries need rebuilding* and
<kbd>Rebuild</kbd>; after an update the main screen offers it once too, with
<kbd>Later</kbd>. [`wudict reindex`](../reference/cli.md#reindex) does the
same from a terminal. A rebuild keeps the indexes and the media pack of each
dictionary. <kbd>Stop</kbd> ends it after the current dictionary.

## Remove a dictionary

<kbd>☰</kbd> → the file row of the dictionary (e.g. `oald10.mdx`) →
<kbd>🗑 Remove…</kbd>. The confirmation offers:

| Choice | Deletes |
| --- | --- |
| <kbd>💥 delete everything</kbd> | the library folder and the dictionary files |
| <kbd>index only</kbd> | the library folder; the dictionary files stay |
| <kbd>dictionary files only</kbd> | the dictionary files; offered when the library folder is complete (media pack added, or no media) |

After *index only*, a dictionary still in a dictionary folder is indexed again
on its next search ([`AUTO_INDEX`](../reference/configuration.md#auto_index)).

!!! warning "Deletion is permanent"

    Files are unlinked, not moved to the Trash or the Recycle Bin.

A removal from another device on the network needs
[`ALLOW_REMOTE_DELETE`](../reference/configuration.md#allow_remote_delete).

## Remove an index

Click the switch of the index in the dictionary panel. When the dictionary
files are gone, the switches are locked: the library folder is the only copy.

## Orphans

An **orphan** is a library folder whose dictionary files are gone.

- A rescan lists the orphans with their sizes: <kbd>Rescan folders</kbd>, or
  opening <kbd>☰</kbd> after dictionary files were deleted. It deletes the
  ticked ones. It keeps the unticked ones and does not list them again.
- A dictionary file moved within the dictionary folders is not an orphan: its
  library folder follows it.
- A library folder kept with *dictionary files only* is never listed.
- [`USE_CACHED`](../reference/configuration.md#use_cached) lists the orphans as
  ordinary dictionaries.

## From the terminal

``` sh
wudict clean                    # list broken or incomplete library folders, and orphans
wudict clean -f                 # delete the broken ones
wudict clean -f -orphans        # delete the broken ones and the orphans
wudict rm Oxford                # list what removing Oxford would delete
wudict rm -f Oxford             # delete the library folder and the dictionary files
wudict rm "Oxford Learner's"    # a name with spaces: quote it
```

`rm -keep-source` deletes only the library folder, `rm -keep-index` only the
dictionary files. Neither command deletes anything without `-f`.

[Command line reference](../reference/cli.md){ .md-button }
