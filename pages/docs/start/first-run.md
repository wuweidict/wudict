---
title: First run
description: Start wudict, set the dictionary folders, and check that the dictionaries are found.
---

# First run

Requires `wudict` installed ([Install](install.md)) and a folder of
dictionary files.

## 1. Start the server

``` sh
wudict
```

wudict prints the address it listens on, the dictionary folders it reads and
the config file in effect, then opens the browser at
[localhost:6888](http://localhost:6888). To start a binary in the current
folder, type `./wudict`.

The **wudict howto** is a guide built in as a dictionary. Search for `wudict`
to list its topics.

## 2. Set the dictionary folders

The default dictionary folder is `~/Dictionaries`, subfolders included. If it
is missing or empty, the main page shows the howto with a link to the setup
page, [localhost:6888/setup](http://localhost:6888/setup).

1. On the setup page, enter the path of a folder with dictionary files. `~`
   is allowed. The page counts the dictionaries in the folder as you type.
2. Click <kbd>Use this folder</kbd>. wudict saves the folder in the config file
   and uses it at once, without a restart.

The config file is `~/.wudict/wudict.toml`, or `~/.config/wudict/wudict.toml`
on Linux. To open the setup page later: <kbd>☰</kbd> → <kbd>Settings</kbd> →
<kbd>Edit folders…</kbd>.

To set the folders without the setup page, use one of three forms:

=== "Config file"

    ``` toml title="wudict.toml"
    DICT_DIR = ["~/Dictionaries", "/Volumes/Data/Dicts"]
    ```

=== "Command line"

    ``` sh title="one flag per folder"
    wudict --dict-dir ~/Dictionaries --dict-dir /Volumes/Data/Dicts
    ```

    ``` sh title="a path with spaces: quote it"
    wudict --dict-dir "/Volumes/My Disk/Dictionaries"
    ```

=== "Environment variable"

    ``` sh title="macOS and Linux: separate folders with :"
    DICT_DIR="~/Dictionaries:/Volumes/Data/Dicts" wudict
    ```

    ``` cmd title="Windows cmd: separate folders with ;"
    set DICT_DIR=C:\Dictionaries;D:\Dicts
    wudict.exe
    ```

A command-line flag overrides the environment variable, and the environment
variable overrides `wudict.toml`. The setup page shows when a folder list is
overridden.

[All settings](../reference/configuration.md){ .md-button }

## 3. Check

The main page lists one section per dictionary that has a result. Search for a
word you know is in one of them.

From a terminal:

``` sh title="the dictionaries wudict finds in a folder"
wudict list ~/Dictionaries
```

Each line is one dictionary wudict can read.

## Indexing

Exact and prefix search work at once, through each dictionary's own format.
On the first search, wudict indexes the headwords of each dictionary into the
library, in the background and one dictionary at a time. Search works during
indexing. An indexed dictionary is searched faster and uses less memory.

[The library](../dictionaries/library.md){ .md-button }

## Problems

| Symptom | See |
| --- | --- |
| No dictionaries listed | [No dictionaries appear](../help/troubleshooting.md#no-dictionaries) |
| `address already in use` | [Port 6888 is in use](../help/troubleshooting.md#port-taken) |
| No browser tab opens | [No browser tab opens](../help/troubleshooting.md#no-browser) |
| No sound | [No sound](../help/troubleshooting.md#audio) |

## Next

[Search](search.md){ .md-button .md-button--primary }
