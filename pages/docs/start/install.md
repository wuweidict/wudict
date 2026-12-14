---
title: Install
description: Install wudict with Homebrew, or download and run it on macOS, Linux, Windows or Android - one executable, no dependencies.
---

# Install

`wudict` is one executable per platform, with no runtime or database server to
install. macOS and Linux also have a Homebrew formula, macOS an app bundle,
Windows an installer and Android an APK.

[Releases](https://github.com/wuweidict/wudict/releases/latest){ .md-button .md-button--primary }

## Homebrew

For macOS and Linux with [Homebrew](https://brew.sh):

``` sh
brew install wuweidict/tap/wudict
wudict
```

To start wudict at login:

``` sh
brew services start wudict
```

On macOS, the menu bar then shows the wuDict icon. See
[Run at startup](../running.md#homebrew-services).

## Download and run

=== "macOS"

    Apple silicon Macs (M-series) use `arm64`, Intel Macs `amd64`.
    `/usr/local/bin` belongs to the system, so `sudo` asks for your password.

    ``` sh title="Apple silicon (arm64), downloaded to ~/Downloads"
    sudo mkdir -p /usr/local/bin
    sudo install -m 755 ~/Downloads/wudict-darwin-arm64-cgo /usr/local/bin/wudict
    wudict
    ```

    ``` sh title="Intel (amd64), downloaded to ~/Downloads"
    sudo mkdir -p /usr/local/bin
    sudo install -m 755 ~/Downloads/wudict-darwin-amd64-cgo /usr/local/bin/wudict
    wudict
    ```

    If macOS blocks the first run ("Apple could not verify…"), open *System
    Settings → Privacy & Security* and click **Open Anyway**. Or remove the
    quarantine attribute before the first run:

    ``` sh
    sudo xattr -d com.apple.quarantine /usr/local/bin/wudict
    ```

    The app bundle `wudict-macos-universal-app-<version>.zip` contains
    **wuDict.app**: the same program, for both chips, with a menu-bar icon in
    place of a terminal. See [macOS app](../apps/macos.md).

=== "Linux"

    ``` sh title="amd64, downloaded to ~/Downloads"
    sudo install -m 755 ~/Downloads/wudict-linux-amd64-cgo /usr/local/bin/wudict
    wudict
    ```

    On a Raspberry Pi, pick the file for the model and the OS:

    | Raspberry Pi | File |
    | --- | --- |
    | 3, 4, 5, Zero 2 W with a 64-bit OS | `wudict-linux-arm64-cgo` |
    | 2; 3, 4, 5 with a 32-bit OS | `wudict-linux-arm-v7-purego` |
    | 1, Zero, Zero W | `wudict-linux-arm-v6-purego` |

    ``` sh title="Raspberry Pi 4, 64-bit OS"
    sudo install -m 755 ~/Downloads/wudict-linux-arm64-cgo /usr/local/bin/wudict
    wudict
    ```

=== "Windows"

    ``` cmd title="cmd, downloaded to Downloads"
    cd %USERPROFILE%\Downloads
    ren wudict-windows-amd64-cgo.exe wudict.exe
    wudict.exe
    ```

    ``` pwsh title="PowerShell, downloaded to Downloads"
    cd ~\Downloads
    Rename-Item wudict-windows-amd64-cgo.exe wudict.exe
    .\wudict.exe
    ```

    On Arm64 Windows, use `wudict-windows-arm64-purego.exe`.

    The file is not code-signed, so Windows Defender SmartScreen stops the
    first run: choose **More info**, then **Run anyway**.

    Started from `cmd` or PowerShell, `wudict.exe` is a console program.
    Started by double-click, from a shortcut or by opening a dictionary file,
    it runs without a console, shows a tray icon and logs to
    `%LOCALAPPDATA%\wudict\wudict.log`.

    The installer `wudict-windows-x64-setup-<version>.exe` adds a Start menu
    entry, an uninstaller, `PATH` and *Open with*. See
    [Windows installer](../apps/windows.md).

=== "Android"

    Install wuDict from [F-Droid](https://f-droid.org/packages/com.legbehindneck.wudict/),
    or download **`wudict-android-arm64-foss-<version>.apk`** and open it from
    the file manager; Android asks once to allow *Install unknown apps*. The
    Google Play build is on Google Play. See [Android app](../apps/android.md).

## Check

``` sh
wudict --version
wudict
```

`wudict` prints the address it listens on and opens the browser at
[localhost:6888](http://localhost:6888). `wudict --help` lists every command
and setting.

## -cgo or -purego

Most platforms have a **`-cgo`** and a **`-purego`** build. They differ in two
components:

| | `-cgo` | `-purego` |
| --- | --- | --- |
| SQLite driver | mattn/go-sqlite3 (C) | modernc.org/sqlite (Go); slightly slower |
| Speex `.spx` audio | built-in decoder | needs `speexdec` (`brew install speex`, `apt install speex`) |

Use `-cgo` where it exists: macOS, Linux on amd64 and arm64, Windows on x64.
Use `-purego` for 32-bit Raspberry Pi and Arm64 Windows. To build `-cgo`
yourself, you need a C compiler: see [Building](../reference/building.md).

## Update

| Installed with | Update |
| --- | --- |
| Homebrew | `brew upgrade wudict`; if wudict starts at login, also `brew services restart wudict` |
| a download | stop the server (Windows), then replace the executable with the new one |
| the installer, `wuDict.app`, the APK | install the new version over the old one |

The new version keeps and reads the settings, the library and the dictionary
files. It reports indexes built by an older version as
[outdated](../dictionaries/library.md#outdated-indexes).

## Uninstall

1. Remove the program:
    - Homebrew: `brew services stop wudict`, then `brew uninstall wudict`.
    - A download: delete the executable.
    - The apps: see [Windows installer](../apps/windows.md),
      [macOS app](../apps/macos.md#uninstall) or
      [Android app](../apps/android.md).
2. To remove the settings and the library as well, delete the wudict folders:
   `~/.wudict` on macOS and Windows; `~/.config/wudict`,
   `~/.local/share/wudict` and `~/.local/state/wudict` on Linux. See
   [Configuration → Files](../reference/configuration.md#files).

## Next

[Set the dictionary folders](first-run.md){ .md-button .md-button--primary }
