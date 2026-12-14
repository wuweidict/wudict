---
title: FAQ
description: Privacy, working offline, licence, getting dictionaries, http:// links, files on disk, updating, disk space, the terminal, Android builds and requirements, export, Termux, searching several dictionaries, custom styles, network access, lemmatization, read aloud.
---

# FAQ

For problems, see [Troubleshooting](troubleshooting.md).

??? question "Is any of my data sent anywhere?"

    No. wudict listens on the loopback address `127.0.0.1` and has no account,
    no telemetry, no analytics and no crash reporting. It connects to the
    internet only to download what you ask for: lemma data, or a dictionary from
    a link you give. See the [Privacy Policy](../privacy_policy.md).

??? question "Does wudict work offline?"

    Yes, on the desktop and on Android. Search, lookup and indexing need no
    network. Only these need it:

    -   A download of lemma data. English lemma data is built in.
    -   An import from a link.
    -   An article that loads an image, a font or a script from an `http://` or
        `https://` address. Most dictionaries include their resources.
    -   <kbd>Read aloud</kbd> with a voice that the browser gets from the
        network. The voices of the operating system need no network.

??? question "Why two names, WuWeiDict and wudict?"

    *Wú wéi* (無為) is the classical Chinese term for effortless action, or
    non-action. `wudict` is the short form, used for the program.

??? question "Is wudict free?"

    Yes. wudict is free software under the GNU General Public License, version
    3 or later: use, change and redistribute it under that licence. The source
    code is on [GitHub](https://github.com/wuweidict/wudict). See
    [Licence](license.md).

    The licence applies to wudict only. Each dictionary has its own licence.

??? question "Where can I get dictionaries?"

    Use your own dictionary files, or get free dictionaries:

    -   [legbehindneck.com/wudict](https://legbehindneck.com/wudict/): free
        dictionaries as [share links](../dictionaries/add.md#share-links). On
        Android, a share link starts the import in wuDict. On a desktop, paste
        the link on the setup page.
    -   [Kiwix](https://library.kiwix.org): Wikipedia, Wiktionary and other
        reference works as `.zim` files.
    -   Your own dictionary: write it as a
        [wudict markdown](../dictionaries/formats.md#wudict-markdown) file in a
        text editor.

    [Formats](../dictionaries/formats.md) lists the formats wudict reads.
    [Add dictionaries](../dictionaries/add.md) installs the files.

??? question "Why does an import from a link fail with “only https downloads are allowed”?"

    The full message is:

    ```
    only https downloads are allowed: set IMPORT_INSECURE=1 to allow http:// links
    ```

    wudict downloads only from `https://` links to public hosts. To allow an
    `http://` link, set
    [`IMPORT_INSECURE`](../reference/configuration.md#import_insecure) to `1`,
    then restart wudict:

    ``` toml title="wudict.toml"
    IMPORT_INSECURE = 1
    ```

    ``` sh title="or for one run, in the environment"
    IMPORT_INSECURE=1 wudict
    ```

    - The same setting allows hosts on the local network. Without it, they are
      refused with “that address is on the local network”.
    - If [`SERVER_IP`](../reference/configuration.md#server_ip-and-server_port)
      is not `127.0.0.1`, a client on the network can then make this machine
      download from any address it reaches. Limit the hosts with
      [`IMPORT_URL_HOSTS`](../reference/configuration.md#import_url_hosts).
    - Without the `set IMPORT_INSECURE` hint, the message means that the link
      is neither `http://` nor `https://`. No setting allows such a link.

??? question "Where are wudict's files?"

    | | macOS, Windows | Linux |
    | --- | --- | --- |
    | settings (`wudict.toml`) | `~/.wudict/` | `~/.config/wudict/` |
    | library | `~/.wudict/db/` | `~/.local/share/wudict/db/` |
    | dictionaries (default) | `~/Dictionaries` | `~/Dictionaries` |

    The full list, Android and the `$XDG_*` variables:
    [Configuration → Files](../reference/configuration.md#files).

??? question "How do I update wudict?"

    Install the new version over the old one; Homebrew: `brew upgrade wudict`.
    The settings and the library stay. See [Update](../start/install.md#update).
    For the Android FOSS build, [F-Droid](https://f-droid.org/packages/com.legbehindneck.wudict/)
    or [Obtainium](https://obtainium.imranr.dev/) installs updates.

??? question "How do I free the disk space an index uses?"

    Click the switch of the index in the dictionary panel; the switch shows its
    size. When the dictionary files are gone, the switches are locked, because
    the library folder is the only copy: <kbd>🗑 Remove…</kbd> deletes it.
    <kbd>Rescan folders</kbd> lists the [orphans](../dictionaries/library.md#orphans)
    and deletes the ones you tick.

??? question "Can I use wudict without a browser?"

    Yes, in a terminal:

    ``` sh
    wudict lookup -format text ~/Dictionaries/Oxford.mdx flight   # the articles as plain text
    wudict keys ~/Dictionaries/Oxford.mdx                         # all headwords
    wudict ingest                                                 # index the dictionary folders
    wudict clean                                                  # list removable library folders
    ```

    `wudict --help` lists every command. See [Command line](../reference/cli.md).

??? question "Is there a phone app?"

    On Android: the app runs the same server, works offline, and looks up a
    word from the text selection menu of other apps. There is no iOS app. See
    [Android app](../apps/android.md).

??? question "What's the difference between the Android FOSS build and the Google Play build?"

    Both builds come from the same source code and search the same way. They
    differ in how they get the dictionary files:

    | | FOSS build | Google Play build |
    | --- | --- | --- |
    | Source | GitHub, F-Droid, Obtainium | Google Play |
    | Dictionary files | *Internal storage → Dictionaries*, a folder you manage with any file manager or a computer | imported into `Android/data/com.legbehindneck.wudict/files/Dictionaries`, which file managers cannot reach on Android 11 and later |
    | Storage permission | *All files access* | none |
    | Disk space | one copy of each dictionary | two copies during the import; the import starts only if the free space is at least the size of the files. If you keep the dictionary files in the chosen folder, the dictionaries use twice the space |
    | microSD card | any folder | `Android/data/com.legbehindneck.wudict/files/Dictionaries` on the card is read in place, without an import |
    | On uninstall | the dictionary files stay | the imported dictionary files are deleted |
    | Updates | F-Droid, Obtainium, or a download from GitHub | Google Play |
    | Signing certificate | the wudict developers, for all three sources | Google |
    | Reachable from other devices (testing) | optional, off by default ([Access](../access.md#android)) | no |
    | Install and crash data to Google | no | yes ([Privacy Policy](../privacy_policy.md#data-collected-by-google-play)) |

    In both builds, the library is in
    `Android/data/com.legbehindneck.wudict/files/db`. An uninstall deletes
    `Android/data/com.legbehindneck.wudict`: the library, the settings and the
    lemma data.

    **Changing builds.** The two builds have the same package name and
    different signing certificates. So they cannot be installed side by side,
    one cannot be installed over the other, and neither store updates the other
    build. To change:

    1.  From Google Play to FOSS only: copy
        `Android/data/com.legbehindneck.wudict/files/Dictionaries` to a
        computer, over USB or with `adb pull`.
    2.  Uninstall the current build.
    3.  Install the other build.
    4.  FOSS build: put the dictionary files in *Internal storage →
        Dictionaries*. Google Play build: <kbd>Import dictionaries</kbd> →
        <kbd>Choose folder</kbd>.
    5.  Download the lemma data again, and make your settings again.

??? question "Why can't I install the Android app?"

    The app needs Android 8.0 or later and a 64-bit ARM (`arm64`) processor.
    There is no build for 32-bit ARM or x86 devices.

    For the FOSS build, two other causes:

    -   Android blocks the APK. Allow *Install unknown apps* for the app that
        opens the APK: the browser or the file manager.
    -   The Google Play build is installed. See the question on the two builds
        above.

??? question "Can other computers on my network use it?"

    Yes: set [`SERVER_IP`](../reference/configuration.md#server_ip-and-server_port)
    to `0.0.0.0`, then open the link that `wudict token` prints once on each
    device. See [Access from other devices](../access.md).

??? question "Does wudict change my dictionary files?"

    No. Indexes go into the library. A replacement for a broken resource goes
    into the library folder of the dictionary, as a
    [resource override](../dictionaries/override.md). Only
    <kbd>🗑 Remove…</kbd> and `wudict rm` delete dictionary files.

??? question "Can I convert or export a dictionary?"

    Yes, with `wudict dump`, as CSV or as
    [wudict markdown](../dictionaries/formats.md#wudict-markdown):

    ``` sh
    wudict dump -o ~/exports ~/Dictionaries/Oxford.mdx              # CSV
    wudict dump -format md -o ~/exports ~/Dictionaries/Oxford.mdx   # wudict markdown
    ```

    The images, audio and other resources go into a folder next to the output.
    [pyglossary](https://github.com/ilius/pyglossary) reads the CSV and converts
    it to other formats, such as StarDict. See
    [wudict dump](../reference/cli.md#dump).

    The Android app has no command line. In Termux, wudict builds and runs as on
    a desktop: see the next question.

??? question "Can I use wudict in Termux?"

    Yes. Build wudict from the source code in [Termux](https://termux.dev). The
    server and all commands work as on a desktop.

    1.  Install Termux from F-Droid or from
        [GitHub](https://github.com/termux/termux-app/releases).
    2.  Install the build tools. `go version` must then show 1.26.5 or later.

        ``` sh
        pkg upgrade
        pkg install golang clang git make
        ```

    3.  Get the source code and build wudict. The first build compiles SQLite,
        which takes some minutes.

        ``` sh
        git clone https://github.com/wuweidict/wudict
        cd wudict
        make build                            # cgo: fast SQLite, built-in Speex decoder
        install -m 755 wudict $PREFIX/bin/
        ```

        Without `clang`, use `make build-purego` in place of `make build`.
        SQLite is then slower, and `.spx` audio needs the `speexdec` program.

    4.  Give Termux access to the shared storage. *Internal storage* is then
        `~/storage/shared`.

        ``` sh
        termux-setup-storage
        ```

    5.  Write the settings. `>` replaces an existing `wudict.toml`.

        ``` sh
        mkdir -p ~/.wudict
        cat > ~/.wudict/wudict.toml <<'EOF'
        DICT_DIR    = "~/storage/shared/Dictionaries"
        SERVER_PORT = "6889"
        NO_BROWSER  = "1"
        EOF
        ```

        `~/storage/shared/Dictionaries` is also the folder of the wuDict FOSS
        build: the two share the dictionary files, and each has its own library.
        The wuDict app uses port 6888, so wudict in Termux uses 6889.

    6.  Start the server with `wudict`, then open `http://127.0.0.1:6889` in a
        browser on the phone.
    7.  To keep the server running when the screen is off:

        ``` sh
        termux-wake-lock
        ```

    To update, run in the `wudict` folder:

    ``` sh
    git pull && make build && install -m 755 wudict $PREFIX/bin/
    ```

??? question "Can I search several dictionaries at once?"

    Yes. *All dictionaries* in the dictionary picker searches every enabled
    dictionary.

    -   To leave a dictionary out of *All dictionaries*, clear its checkbox in
        the dictionary panel.
    -   To search one dictionary, choose it in the picker.
    -   To search a set of dictionaries, choose a group in the picker: a
        language, a language pair, or your own group.
    -   To change the order of the results, drag <kbd>⠿</kbd> in the
        dictionary panel.

    See [Picker groups](../dictionaries/groups.md) and
    [Dictionary panel](../start/search.md#dictionary-panel).

??? question "Can I change the look of wudict and of the articles?"

    Yes.

    -   Theme: <kbd>◐</kbd> chooses auto, light or dark.
    -   Text size: <kbd>☰</kbd> → <kbd>−</kbd> <kbd>15px</kbd> <kbd>+</kbd> on a computer; on a phone, <kbd>☰</kbd> → <kbd>Settings</kbd> → <kbd>−</kbd> <kbd>15px</kbd> <kbd>+</kbd>.
    -   Your own CSS: <kbd>☰</kbd> → <kbd>Settings</kbd> → <kbd>Custom styles…</kbd>.
        **App** changes the wudict page, **Article** every dictionary article.
        <kbd>Examples…</kbd> inserts ready styles, such as sepia, true black, a
        serif font and a compact layout for phones. **Files** adds fonts and
        images.
    -   One dictionary only: a [resource override](../dictionaries/override.md).

    If a rule hides the page, open `http://127.0.0.1:6888/?style=off`. See
    [Custom styles](../dictionaries/styles.md).

??? question "Why does *estuviera* find nothing?"

    Spanish lemma data is not installed, or wudict cannot tell that the
    dictionary is Spanish.

    1.  Install the lemma data: <kbd>☰</kbd> → <kbd>Settings</kbd> →
        <kbd>Lemmatization…</kbd> → tick Spanish. It applies from the next
        search. In a terminal: `wudict lemmas download es`.
    2.  If the dictionary does not declare its language, as most `.mdx` and
        `.slob` dictionaries do not, put the language code first in the file
        name (`es-en-collins.mdx`), or put the file in a folder named by the
        code (`es/`). Without a language, wudict takes English.

    See [language detection](../reference/configuration.md#lemmatization).

??? question "Why is selected text read aloud in the wrong language?"

    wudict reads a selection in one of the two languages of the dictionary: the
    language of its headwords or of its articles. The script of the selection
    chooses between them. If both languages use the same script, as German and
    English do, wudict reads the article language.

    If no language of the dictionary uses the script of the selection, wudict
    uses the language of the default voice, set in the text-to-speech settings
    of the system. That voice must use the script of the selection; in a
    browser, its language must also be one that the browser prefers. If not,
    wudict reads Latin-script text in the language of the browser or of the
    phone, or in English.

    The <kbd>▾</kbd> button next to the speaker opens a menu. It is shown only
    when the menu has a choice:

    -   <kbd>Read as German</kbd>: the other language of the dictionary, or the
        language that the default voice replaced.
    -   The voices installed for the language that wudict reads. wudict keeps
        your choice for that language.
    -   <kbd>Other languages…</kbd>: the other languages that have a voice on
        the device and use the script of the selection. A language missing from
        the menu has no voice on the device: install one in the speech settings
        of the system.
    -   <kbd>Speech settings…</kbd> (Android app only): the text-to-speech
        settings of the system, where you install voices.

    wudict keeps the language you select for that dictionary and that script.
    To go back, select the original language with <kbd>Read as</kbd>.

    To give a dictionary its languages, as most `.mdx` and `.slob` dictionaries
    declare none:

    1.  Rename the file, language pair first, headword language first:
        `de-en-collins.mdx`. For a dictionary in one language, use one code:
        `de-duden.mdx`. Or put the file in a folder named by the code: `de/`.
    2.  Open <kbd>☰</kbd>: the list takes in the renamed file when it opens.

??? question "Which build, -cgo or -purego?"

    `-cgo` where it exists: it has the faster SQLite and the built-in Speex
    decoder. `-purego` is for systems without a `-cgo` build; it needs the
    `speexdec` program for Speex audio. See
    [-cgo or -purego](../start/install.md#-cgo-or-purego).

??? question "How do I stop the browser tab opening at startup?"

    `wudict --no-browser`, or `NO_BROWSER = "1"` in `wudict.toml`.

??? question "How do I build this documentation site?"

    With [Zensical](https://zensical.org/), which needs Python 3:

    ``` sh
    cd pages
    pip install -r requirements.txt   # the pinned Zensical version
    zensical serve                    # localhost:8000, rebuilt on change
    zensical build                    # static HTML in pages/site
    ```
