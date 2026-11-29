---
title: Add dictionaries
description: Add dictionaries by copying files into a dictionary folder, or import a file, an archive, a web folder, a list or a share link.
---

# Add dictionaries

Copy the dictionary files into a dictionary folder, or import a file or a link
on the setup page.

## Copy into a dictionary folder

1. Copy every file of the dictionary into one of the dictionary folders
   ([`DICT_DIR`](../reference/configuration.md#dict_dir)), e.g. `Oxford.mdx`
   and `Oxford.mdd`. Subfolders are read. [Formats](formats.md) lists the
   files of each format.
2. Click <kbd>☰</kbd>: wudict adds new dictionaries when the list opens. If one
   is still missing, click ↻ (Rescan folders) beside the find field.

## Import a file or a link

1. Open the setup page: <kbd>☰</kbd> → <kbd>Settings</kbd> → <kbd>Edit folders…</kbd>.
2. Under **Add dictionaries**, do one of these:
    - Click <kbd>Choose a file…</kbd>, or drop a file: a dictionary file, or a
      `.zip` or `.7z` archive.
    - Paste or drop one or more links, then click <kbd>Download</kbd>.
3. wudict lists the dictionaries it found. The files of one dictionary (`.mdx`
   and `.mdd`, `.ifo` and its companions) form one entry. An entry shows if the
   dictionary is already installed, or if a file is missing.
4. Tick the dictionaries, then click <kbd>Install</kbd>. wudict installs them
   into the first dictionary folder.

A link can point to:

- a dictionary file or an archive
- a web folder page that lists dictionary files
- a text file of links or file names, one per line
- a Nextcloud public share folder (Nextcloud 29 or later)
- a [share link](#share-links)

A folder page or a list can name up to 500 files. Links must be `https://` and
point to public hosts, unless
[`IMPORT_INSECURE`](../reference/configuration.md#import_insecure) is set.
[`IMPORT_URL_HOSTS`](../reference/configuration.md#import_url_hosts) limits the
hosts.

After an import from an archive,
[`IMPORT_KEEP`](../reference/configuration.md#import_keep) keeps or deletes the
archive. With the default, `ask`, the **Keep afterwards** checkbox decides. A
failed import keeps the archive.

## Share links

A share link carries the link to a dictionary, an archive or a collection after
`#`:

``` text
https://legbehindneck.com/wudict#https://example.org/dicts/oxford.zip
```

On Android with wuDict installed, a share link starts the import in the app.
Elsewhere, paste it on the setup page.

## Android

See [Android app → Add dictionaries](../apps/android.md#add-dictionaries).

## The wudict howto as a file

On the setup page, **Put the wudict howto in this folder** writes the howto as
a [wudict markdown](formats.md#wudict-markdown) file into the dictionary
folder. Edit it in a text editor, then click <kbd>Rescan folders</kbd>.
