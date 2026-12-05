# wudict - developer UI & manifest (Decision D10)
# Every meaningful action lives here; `make` alone shows this menu.
# New capabilities MUST land with a target.

# One binary, one entry point (D28). Go names an installed binary after the
# last element of its package path, and the module is .../wudict, so the
# module-root main package is all that's needed to get "wudict".
BINARY     := wudict
CMD        := .
BUILD_DIR  := dist

# ---- build flavours -----------------------------------------------------
# wudict builds in two flavours; `build`/`install`/`check` use cgo:
#
#   cgo  (what `make build` does): CGO_ENABLED=1 -tags sqlite_fts5
#     * mattn/go-sqlite3 - fast FTS5 (D4)
#     * built-in libspeex .spx decoder (internal/speex + internal/speex/clib)
#     Requires a C compiler.
#
#   purego (`make build-purego`, `make cross` releases): CGO_ENABLED=0 -tags purego
#     * modernc.org/sqlite - pure Go, no C toolchain
#     * NO built-in speex; .spx audio falls back to the external `speexdec`
#       binary (SPEEX_BACKEND=external has the same effect on a cgo build)
#
# The sqlite_fts5 tag IS the cgo selector (D29): store/driver_cgo.go is
# `sqlite_fts5 && cgo`, so dropping the tag no longer yields a mattn build
# without FTS5 - it yields the pure-Go driver, which always has FTS5. The
# purego flavour's tag is now redundant but kept: it lands in the same place.
# A tag-less `go build`/`go install` therefore always works.
# Not named GOFLAGS: make re-exports a variable it imported from the
# environment, so a caller's GOFLAGS would reach `go` as "-tags sqlite_fts5"
# and fail to parse ("non-flag sqlite_fts5").
GO_TAGS        := sqlite_fts5
GO_BUILD_FLAGS := -tags $(GO_TAGS) -trimpath
PUREGO_FLAGS   := -tags purego -trimpath
# The one Go release of every shipped artefact and of CI (D213): go.mod's
# toolchain line. setup-go installs it, F-Droid builds it from the go srclib.
GO_TOOLCHAIN   := $(shell sed -n 's/^toolchain //p' go.mod)
# VERSION must be defined BEFORE LDFLAGS: `:=` expands immediately, so the
# other order stamped the version with an empty string (the binary then printed
# a blank version, overriding cli.Version's "dev" default).
# The stamp targets internal/cli, not main: main is a one-line shim (D28).
VERSION    := $(shell git -C . describe --tags --always --dirty 2>/dev/null || echo dev)
VERSION_PKG := github.com/wuweidict/wudict/internal/cli
LDFLAGS    := -s -w -X $(VERSION_PKG).Version=$(VERSION)

# Integration tests need real dictionaries; point these at files you have
# (tests skip silently when a path is unset/missing).
WUDICT_TEST_MDX      ?= $(HOME)/Downloads/Language/mdict/es-es-Espasa-Calpe-2016.mdx
WUDICT_TEST_STARDICT ?= $(HOME)/Downloads/Language/stardict/eng-eng-stanford-ep.ifo
WUDICT_TEST_SLOB     ?= $(HOME)/Downloads/Language/aard/es-es-Espasa-Calpe-2016.slob
WUDICT_TEST_DSL      ?= $(HOME)/Downloads/Language/DSL/es-es-Espasa-Calpe-2016/es-es-Espasa-Calpe-2016.dsl
WUDICT_TEST_ZIM      ?= $(HOME)/Downloads/Language/ZIM/wiktionary_ro_all_nopic_2026-07.zim
TEST_ENV = WUDICT_TEST_MDX="$(WUDICT_TEST_MDX)" WUDICT_TEST_STARDICT="$(WUDICT_TEST_STARDICT)" WUDICT_TEST_SLOB="$(WUDICT_TEST_SLOB)" WUDICT_TEST_DSL="$(WUDICT_TEST_DSL)" WUDICT_TEST_ZIM="$(WUDICT_TEST_ZIM)"

# Args for `make run-*` targets, e.g.: make run ARGS="list ~/Dictionaries"
ARGS ?=

.DEFAULT_GOAL := help

# ---- meta ---------------------------------------------------------------

.PHONY: help
help: ## Show this help
	@echo "wudict make targets:"; echo
	@awk 'BEGIN{FS=":.*##"} /^[a-zA-Z0-9_.-]+:.*##/{printf "  \033[36m%-24s\033[0m %s\n", $$1, $$2}' $(MAKEFILE_LIST)
	@echo
	@echo "Vars: ARGS=<cli args>  WUDICT_TEST_MDX|_STARDICT|_SLOB|_DSL|_ZIM=<integration fixtures>"

# ---- build & run --------------------------------------------------------

.PHONY: build
build: ## Build the host binary - cgo flavour (built-in sqlite FTS5 + built-in speex .spx decoder)
	CGO_ENABLED=1 go build $(GO_BUILD_FLAGS) -ldflags "$(LDFLAGS)" -o $(BINARY) $(CMD)

.PHONY: build-purego
build-purego: ## Build the host binary - purego flavour (*slower* pure-Go sqlite, external speexdec)
	CGO_ENABLED=0 go build $(PUREGO_FLAGS) -ldflags "$(LDFLAGS)" -o $(BINARY) $(CMD)

.PHONY: install
install: ## go install the wudict binary into GOBIN
	go install $(GO_BUILD_FLAGS) -ldflags "$(LDFLAGS)" $(CMD)

# No browser step: `serve` (the default command) opens one itself once it is
# listening, and a CLI command such as `lookup` needs none.
.PHONY: run
run: build ## Build then run with ARGS, e.g. make run ARGS="lookup dict.mdx word"
	./$(BINARY) --verbose $(ARGS)

.PHONY: ingest
ingest: build ## Ingest DICT=<path> into a text.db (OUT=<path> optional), e.g. make ingest DICT=~/Dicts/x.mdx
	@test -n "$(DICT)" || { echo "usage: make ingest DICT=<dictfile> [OUT=<out.db>]"; exit 2; }
	./$(BINARY) ingest $(if $(OUT),-o "$(OUT)") "$(DICT)"

.PHONY: serve
serve: build ## Run the HTTP server (DICT_DIR/PORT/ARGS overridable), e.g. make serve DICT_DIR=~/Dicts
	./$(BINARY) serve $(if $(DICT_DIR),-dict-dir "$(DICT_DIR)") $(if $(PORT),-port $(PORT)) $(ARGS)

.PHONY: cross
cross: ## Cross-compile all release targets into dist/ (purego flavour: pure-Go sqlite, no C toolchain; .spx via external speexdec)
	@mkdir -p $(BUILD_DIR)
	@for target in darwin/arm64 darwin/amd64 linux/amd64 linux/arm64 linux/arm/7 linux/arm/6 windows/amd64 windows/arm64; do \
	  os=$$(echo $$target | cut -d/ -f1); arch=$$(echo $$target | cut -d/ -f2); arm=$$(echo $$target | cut -d/ -f3); \
	  ext=""; [ "$$os" = windows ] && ext=".exe"; \
	  suffix="$$os-$$arch"; [ -n "$$arm" ] && suffix="$$suffix-v$$arm"; \
	  echo "building $$suffix"; \
	  CGO_ENABLED=0 GOOS=$$os GOARCH=$$arch GOARM=$$arm go build -trimpath -tags purego -ldflags "$(LDFLAGS)" \
	    -o $(BUILD_DIR)/$(BINARY)-$$suffix$$ext $(CMD) || exit 1; \
	done

# ---- tray (D74, D76) ----------------------------------------------------
# There is nothing to build here. The tray icon is off unless the app was
# launched from a desktop, and every platform - Windows included, since D76 -
# reads that from the running process rather than from a second artifact.

.PHONY: icons
icons: ## Regenerate the committed tray PNGs + macOS .icns from internal/server/web/favicon.svg (needs rsvg-convert)
	@sh tools/make-icons.sh

# ---- macOS .app bundle (D75) --------------------------------------------
# The bundle is the only macOS launch path that tells the binary a person
# started it: internal/tray looks for ".app/Contents/MacOS/" in its own
# os.Executable(). Nothing else about the product changes - a bare `wudict`
# already serves, and a second launch already finds the port taken, opens the
# browser and exits.
#
# The bundle NAME is derived by tools/make-app.sh from `wudict --version`, so
# it cannot drift from cli.ProductName the way a copy of the name here would.
# The script reports the path it built in $(BUILD_DIR)/.app-path, which is how
# the install target addresses a name Make does not know.
APP_BIN     ?= $(abspath $(BINARY))
APP_ID      ?= com.legbehindneck.wudict
APP_DEST    ?= $(HOME)/Applications
# The one macOS floor (D213): build-cgo.yml and tools/make-app.sh read it with
# `make -s print-MACOS_MIN`. Go 1.27 requires macOS 13 (go-toolchain-check).
MACOS_MIN   ?= 13.0
CODESIGN_ID ?= -

# The cgo flavour links through clang, which stamps the HOST's macOS as the
# binary's minimum unless told otherwise, and Finder enforces that stamp over
# LSMinimumSystemVersion. The flags carry the target as well as the variable:
# the go build cache keys on CGO_CFLAGS, not on MACOSX_DEPLOYMENT_TARGET, and
# would otherwise reuse C objects compiled for the host.
ifeq ($(shell uname),Darwin)
build: export MACOSX_DEPLOYMENT_TARGET = $(MACOS_MIN)
build: export CGO_CFLAGS ?= -O2 -g -mmacosx-version-min=$(MACOS_MIN)
build: export CGO_LDFLAGS ?= -O2 -g -mmacosx-version-min=$(MACOS_MIN)
endif

.PHONY: mac-app
mac-app: build ## Build the double-clickable macOS .app into dist/ (menu-bar icon, no Dock icon)
	@APP_BIN="$(APP_BIN)" APP_ID="$(APP_ID)" MACOS_MIN="$(MACOS_MIN)" BUILD_DIR="$(BUILD_DIR)" \
	  CODESIGN_ID="$(CODESIGN_ID)" sh tools/make-app.sh

.PHONY: mac-app-install
mac-app-install: mac-app ## Install that .app into ~/Applications (per-user, no sudo; override APP_DEST=)
	@app=$$(cat $(BUILD_DIR)/.app-path); name=$$(basename "$$app"); \
	  mkdir -p "$(APP_DEST)"; \
	  rm -rf "$(APP_DEST)/$$name"; \
	  cp -R "$$app" "$(APP_DEST)/$$name"; \
	  echo "installed $(APP_DEST)/$$name"; \
	  echo "next: open '$(APP_DEST)/$$name'"

# ---- Windows installer (D76, P86) -------------------------------------------
# One .exe, installed per-user with no admin prompt. ISCC.exe is Windows-only,
# so the script that drives it is PowerShell - the shell native to the only OS
# that can run the tool, the same rule that keeps tools/make-app.sh in sh for
# codesign and plutil. Everywhere else the target exists to say so, which is
# D10's point.
#
# This target passes NO paths. It is the one recipe in this file that may run
# under a make whose shell is cmd.exe, and $(abspath) there yields whatever
# path flavour that make believes in - C:/... from GnuWin32 make, /c/... from
# an MSYS one, and PowerShell can resolve only the first. The script derives
# every path from its own location instead, which is native by construction.
# Pass overrides through ARGS: make win-installer ARGS="-Exe C:\src\wudict.exe"
#
# powershell.exe (Windows PowerShell 5.1) is on every Windows; pwsh is an
# optional install, so it is not the default. PWSH=pwsh works if you have it.
PWSH ?= powershell

.PHONY: win-installer
win-installer: ## Compile the Windows per-user installer into dist/ (needs Inno Setup 6)
	@$(PWSH) -NoProfile -ExecutionPolicy Bypass -File tools/make-installer.ps1 $(ARGS)

# ---- Android (D52, D53) -----------------------------------------------------
# The app is android/: a WebView shell around the same binary, shipped inside
# the APK as libwudict.so, which the shell execs as a child process.
#
# `android-go` is the CGO flavour (D53): mattn FTS5 + built-in speex .spx
# decoder, cross-compiled with the NDK - desktop parity on-device. The
# external linker is given -Wl,-z,max-page-size=16384 (verified: PT_LOAD
# alignment 0x4000), so the 16 KiB page-size mandate is met.
# `android-go-purego` is the NDK-less fallback (slower sqlite, no .spx audio).
#
# NDK resolution: $ANDROID_NDK_HOME, else $ANDROID_NDK, else the newest
# version under the SDK's ndk/ dir ($ANDROID_HOME, then the macOS default).
# ANDROID_API matches the app's minSdk.
# The NDK of the published APK: build-android.yml and android-repro.yml install
# it by this name; F-Droid's recipe names it in `ndk:`. Change all three together.
ANDROID_NDK_VERSION := 30.0.16248370
ANDROID_SDK  ?= $(or $(ANDROID_HOME),$(HOME)/Library/Android/sdk)
ANDROID_NDK  ?= $(or $(ANDROID_NDK_HOME),$(lastword $(sort $(wildcard $(ANDROID_SDK)/ndk/*))))
NDK_HOST     := $(if $(filter Darwin,$(shell uname)),darwin-x86_64,linux-x86_64)
NDK_BIN      := $(ANDROID_NDK)/toolchains/llvm/prebuilt/$(NDK_HOST)/bin
ANDROID_API  ?= 26
ANDROID_LIB  := android/app/src/main/jniLibs/arm64-v8a/libwudict.so
# Empty values are Go's defaults; GOENV=off still reads GOROOT's own go.env.
ANDROID_GO_ENV := GOENV=off GOFLAGS= GOEXPERIMENT= CGO_CFLAGS= CGO_CPPFLAGS= CGO_CXXFLAGS= CGO_LDFLAGS=

# APK names come from android/app/build.gradle (androidComponents.onVariants),
# which is also what build-android.yml publishes - the workflow no longer
# renames anything, so there is one name per artifact and it is written once.
# The name ends in the version, so these paths are only right if Gradle and
# this file agree on it: every gradlew call below passes GRADLE_VERSION, and
# Gradle names the file from exactly that. (Letting Gradle re-run git describe
# was not enough: android-go runs after this file is parsed, and a tree that
# turns -dirty in between would give the APK a name nothing here expects.)
# versionCode is a literal in build.gradle, written by `make release`.
# CI overrides VERSION with the release tag: make -s print-APK_FOSS VERSION=v3.7.5
# APK_VERSION is build.gradle's apkVersion: leading "v" dropped, "/" -> "_".
GRADLE_VERSION := -PversionName="$(VERSION)"
APK_VERSION  := $(subst /,_,$(patsubst v%,%,$(VERSION)))
ANDROID_ABI  := arm64
APK_OUT      := android/app/build/outputs/apk
# Mirrors build.gradle's apkSigned = System.getenv("KEYSTORE") != null: set,
# even empty, counts as signed; only an absent KEYSTORE yields -unsigned.
APK_SIGNED   := $(if $(filter undefined,$(origin KEYSTORE)),-unsigned)
APK_FOSS           := $(APK_OUT)/foss/release/$(BINARY)-android-$(ANDROID_ABI)-foss$(APK_SIGNED)-$(APK_VERSION).apk
APK_FOSS_DEBUG     := $(APK_OUT)/foss/debug/$(BINARY)-android-$(ANDROID_ABI)-foss-debug-$(APK_VERSION).apk
APK_PLAY           := $(APK_OUT)/play/release/$(BINARY)-android-$(ANDROID_ABI)-play$(APK_SIGNED)-$(APK_VERSION).apk
APK_PLAY_DEBUG     := $(APK_OUT)/play/debug/$(BINARY)-android-$(ANDROID_ABI)-play-debug-$(APK_VERSION).apk
AAB_PLAY           := android/app/build/outputs/bundle/playRelease/$(BINARY)-play-release.aab

# Lets CI read a path out of here instead of restating it: make -s print-APK_FOSS
# (a pattern rule, so no .PHONY - GNU make does not match patterns there.)
print-%: ## print the value of a make variable, e.g. make -s print-APK_FOSS
	@echo '$($*)'

# Gradle needs JDK 17+; we build on 21, as CI does. Respect an inherited
# JAVA_HOME; on macOS fall back to an installed JDK 21 rather than whatever
# ancient default `java` resolves to. There is no gradle-daemon-jvm.properties:
# its toolchain URLs had Gradle download a JDK mid-build, which F-Droid's
# offline build server neither allows nor needs.
#
# "Respect" stops at a JDK Gradle cannot run on: an inherited JAVA_HOME older
# than 17 (a JDK 11 left in a shell profile is common) is replaced too, read
# from the JDK's own `release` file ("1.8.0_x" counts as 8).
JAVA_MAJOR := $(shell sed -n 's/^JAVA_VERSION="\(1\.\)\{0,1\}\([0-9]*\).*/\2/p' "$(JAVA_HOME)/release" 2>/dev/null)
ifeq ($(shell uname),Darwin)
ifneq ($(shell test "0$(JAVA_MAJOR)" -ge 17 2>/dev/null && echo ok),ok)
export JAVA_HOME := $(shell /usr/libexec/java_home -v 21 2>/dev/null)
endif
endif

.PHONY: android-go
android-go: ## Cross-compile the server into the APK's jniLibs (android/arm64, cgo: fast FTS5 + built-in speex; needs the NDK)
	@test -n "$(ANDROID_NDK)" || { echo "error: no Android NDK found."; \
	  echo "  install one: $(ANDROID_SDK)/cmdline-tools/latest/bin/sdkmanager 'ndk;$(ANDROID_NDK_VERSION)'"; \
	  echo "  or set ANDROID_NDK_HOME / ANDROID_NDK"; exit 2; }
	@mkdir -p $(dir $(ANDROID_LIB))
	@# -buildvcs=false: the version is stamped by -X; git state (revision,
	@# "modified") would differ between CI and F-Droid's reproducible build.
	@# -buildid=: the Go build ID (and the GNU build-id derived from it) hashes
	@# build inputs beyond the code - v3.7.10 differed between CI and F-Droid
	@# in exactly those 39 bytes, the rest byte-identical. Nothing reads it.
	@# ANDROID_GO_ENV: the caller's go env file and GOFLAGS/GOEXPERIMENT/CGO_*
	@# cannot reach the reproducible artefact; both builders run with defaults.
	@# GO_PIN=1 (CI, F-Droid): refuse any Go but go.mod's toolchain line (D213).
	@$(ANDROID_GO_ENV) go version
	@if [ "$(GO_PIN)" = 1 ]; then \
	  [ -n "$(GO_TOOLCHAIN)" ] || { echo "error: GO_PIN=1 but go.mod has no toolchain line"; exit 1; }; \
	  v=$$($(ANDROID_GO_ENV) go env GOVERSION); \
	  [ "$$v" = "$(GO_TOOLCHAIN)" ] || { echo "error: the Go on PATH is $$v, go.mod pins $(GO_TOOLCHAIN) (GO_PIN=1)"; exit 1; }; \
	fi
	CC="$(NDK_BIN)/aarch64-linux-android$(ANDROID_API)-clang" \
	CXX="$(NDK_BIN)/aarch64-linux-android$(ANDROID_API)-clang++" \
	$(ANDROID_GO_ENV) CGO_ENABLED=1 GOOS=android GOARCH=arm64 go build $(GO_BUILD_FLAGS) -buildvcs=false \
	  -ldflags "$(LDFLAGS) -buildid= -extldflags '-Wl,-z,max-page-size=16384'" -o $(ANDROID_LIB) $(CMD)

.PHONY: android-go-purego
android-go-purego: ## NDK-less fallback lib (pure-Go sqlite; .spx audio unavailable on-device)
	@mkdir -p $(dir $(ANDROID_LIB))
	CGO_ENABLED=0 GOOS=android GOARCH=arm64 go build $(PUREGO_FLAGS) -ldflags "$(LDFLAGS)" -o $(ANDROID_LIB) $(CMD)

.PHONY: android-require-keystore
android-require-keystore:
	@# Fail in one second instead of after a five-minute Gradle run, and fail
	@# LOUDLY: without KEYSTORE, AGP happily emits an unsigned release APK,
	@# which adb refuses with an error that names neither the cause nor this.
	@# `keytool` is the JDK's own - Gradle already requires the JDK, so this
	@# check adds no tool to the build.
	@for v in KEYSTORE STORE_PASSWORD KEY_ALIAS; do \
	  eval "test -n \"\$$$$v\"" || { \
	    echo "error: $$v is not set - the release APK would be unsigned."; \
	    echo "  export KEYSTORE=/path/to/keystore STORE_PASSWORD=... KEY_ALIAS=..."; \
	    echo "  or build unsigned on purpose: ALLOW_UNSIGNED=1 make apk-foss-release"; \
	    exit 2; }; \
	done
	@test -f "$$KEYSTORE" || { echo "error: KEYSTORE=$$KEYSTORE: no such file"; exit 2; }
	@keytool -list -keystore "$$KEYSTORE" -storepass "$$STORE_PASSWORD" \
	  -alias "$$KEY_ALIAS" > /dev/null 2>&1 \
	  || { echo "error: the keystore, the alias or the password was rejected."; exit 2; }

# `ALLOW_UNSIGNED=1` drops the preflight; the APK is then named
# ...-foss-unsigned-<version>.apk by build.gradle (APK_SIGNED above follows it),
# so it can never be mistaken for one.
ifeq ($(ALLOW_UNSIGNED),1)
KEYSTORE_GUARD :=
else
KEYSTORE_GUARD := android-require-keystore
endif

# Two flavours (D62), one binary: `foss` is the GitHub/F-Droid build and keeps
# All-files access; `play` declares no storage permission and imports through
# SAF. Both package the same libwudict.so, so android-go is a shared prereq.
.PHONY: apk-foss-debug
apk-foss-debug: android-go ## Build the FOSS debug APK (needs Android SDK: ANDROID_HOME or local.properties)
	cd android && ./gradlew assembleFossDebug $(GRADLE_VERSION)
	@echo "$(APK_FOSS_DEBUG)"

.PHONY: apk-foss-debug-install
apk-foss-debug-install: apk-foss-debug ## Build+install debug APK
	adb install "$(APK_FOSS_DEBUG)"

.PHONY: apk-foss-release
apk-foss-release: $(KEYSTORE_GUARD) android-go ## Build + sign the FOSS release APK, copy to dist/ (needs KEYSTORE; ALLOW_UNSIGNED=1 to skip)
	@# Removed BEFORE Gradle runs, not after: a dist/ copy that survives a
	@# FAILED build is one `adb install dist/...` away from silently
	@# reinstalling yesterday's APK, exactly while you are debugging and
	@# least likely to notice. Deleting first makes a failed build leave
	@# nothing behind rather than something stale. Every version, not just
	@# this one: the names now differ per commit, so yesterday's copy would
	@# otherwise sit next to today's with a name just as plausible.
	@rm -f dist/$(BINARY)-android-$(ANDROID_ABI)-foss-*.apk
	cd android && ./gradlew assembleFossRelease $(GRADLE_VERSION)
	@mkdir -p dist && cp "$(APK_FOSS)" dist/
	@echo "dist/$(notdir $(APK_FOSS))"

.PHONY: apk-foss-release-install
apk-foss-release-install: apk-foss-release ## build FOSS release and install via adb
	adb install "$(APK_FOSS)"

.PHONY: apk-play-debug
apk-play-debug: android-go ## Build the Play-flavour debug APK (SAF import)
	cd android && ./gradlew assemblePlayDebug $(GRADLE_VERSION)
	@echo "$(APK_PLAY_DEBUG)"

.PHONY: apk-play-release
apk-play-release: $(KEYSTORE_GUARD) android-go ## Build + sign the Play-flavour release APK (SAF import), copy to dist/
	@# Cleared before Gradle runs, for the reason apk-foss-release gives.
	@rm -f dist/$(BINARY)-android-$(ANDROID_ABI)-play-*.apk
	cd android && ./gradlew assemblePlayRelease $(GRADLE_VERSION)
	@mkdir -p dist && cp "$(APK_PLAY)" dist/
	@echo "dist/$(notdir $(APK_PLAY))"

.PHONY: apk-play-release-install
apk-play-release-install: apk-play-release ## build Play release and install via adb
	adb install "$(APK_PLAY)"

.PHONY: android-deps android-trackers
android-deps: ## Print the Android app's whole Gradle dependency graph (what F-Droid's scanner reads)
	cd android && ./gradlew -q :app:dependencies

# Every coordinate of every configuration - test-platform ones included, which
# never reach the APK but are scanned all the same (io.opencensus arrived
# exactly that way; see app/build.gradle) - against the lists fdroidserver's
# scanner loads: SUSS, Exodus and ETIP, fetched and cached for a day.
android-trackers: ## Fail if any Gradle coordinate of the Android app matches an F-Droid scanner signature (SUSS, Exodus, ETIP)
	@cd android && ./gradlew -q :app:dependencies > build/dependencies.txt
	@python3 tools/fdroid-trackers.py android/build/dependencies.txt

# F-Droid's bot labels the RFP insecure-gradlew unless the wrapper downloads
# Gradle over https from services.gradle.org, pins the download with
# distributionSha256Sum, and commits the official wrapper jar of that very
# version (issuebot modules/gradle-wrapper.py). Upgrading by hand loses the
# checksum, so upgrade with android-wrapper and let android-wrapper-check say
# whether the three still hold.
.PHONY: android-wrapper android-wrapper-check android-fdroid
android-wrapper: ## Upgrade the Gradle wrapper with its checksum pinned: make android-wrapper GRADLE=9.6.1
	@test -n "$(GRADLE)" || { echo "usage: make android-wrapper GRADLE=<version>"; exit 2; }
	@sum=$$(curl -fsSL "https://services.gradle.org/distributions/gradle-$(GRADLE)-bin.zip.sha256") || exit 1; \
	cd android && ./gradlew -q wrapper --gradle-version $(GRADLE) --distribution-type bin \
	  --gradle-distribution-sha256-sum $$sum && \
	./gradlew -q wrapper  # again, so the jar and scripts are the NEW version's own
	@$(MAKE) -s android-wrapper-check

android-wrapper-check: ## Check the Gradle wrapper as F-Droid's bot does (https, pinned checksum, official jar)
	@p=android/gradle/wrapper/gradle-wrapper.properties; \
	url=$$(sed -n 's/^distributionUrl=//p' $$p | sed 's/\\:/:/'); \
	case "$$url" in https://services.gradle.org/distributions/gradle-*) ;; \
	  *) echo "error: distributionUrl must be https://services.gradle.org/distributions/...: $$url"; exit 1;; esac; \
	have=$$(sed -n 's/^distributionSha256Sum=//p' $$p); \
	want=$$(curl -fsSL "$$url.sha256") || { echo "error: cannot fetch $$url.sha256"; exit 1; }; \
	[ -n "$$have" ] || { echo "error: $$p has no distributionSha256Sum (want $$want)"; exit 1; }; \
	[ "$$have" = "$$want" ] || { echo "error: distributionSha256Sum=$$have, but $$url.sha256 is $$want"; exit 1; }; \
	jar=$$(echo "$$url" | sed -E 's/-(bin|all)\.zip$$/-wrapper.jar/'); \
	jwant=$$(curl -fsSL "$$jar.sha256") || { echo "error: cannot fetch $$jar.sha256"; exit 1; }; \
	jhave=$$(shasum -a 256 android/gradle/wrapper/gradle-wrapper.jar | cut -d' ' -f1); \
	[ "$$jhave" = "$$jwant" ] || { echo "error: gradle-wrapper.jar ($$jhave) is not the official $$(basename $$jar)"; exit 1; }; \
	echo "gradle wrapper: https, distributionSha256Sum pinned, jar is the official $$(basename $$jar)"

android-fdroid: android-wrapper-check android-trackers ## Everything F-Droid's bot flagged on the RFP, checked locally

.PHONY: aab-play
aab-play: android-go ## Build the Play release bundle (unsigned: Play App Signing owns the key)
	cd android && ./gradlew bundlePlayRelease $(GRADLE_VERSION)
	@echo "$(AAB_PLAY)"

.PHONY: apk-verify
apk-verify: ## Assert the Play APK declares no storage permission and still extracts the binary
	@sh tools/verify-apk.sh

.PHONY: test-purego
test-purego: ## Run store + server tests against the pure-Go sqlite driver (release parity)
	CGO_ENABLED=0 go test -tags purego ./internal/store/ ./internal/server/

# ---- quality ------------------------------------------------------------

.PHONY: test
test: ## Unit tests (integration tests skip unless WUDICT_TEST_MDX exists)
	$(TEST_ENV) go test $(GO_BUILD_FLAGS) ./...

.PHONY: test-v
test-v: ## Tests, verbose
	$(TEST_ENV) go test $(GO_BUILD_FLAGS) -v ./...

# openZIM's zim-testing-suite, the files libzim tests against. Not vendored: the
# repository carries no licence. Fetched once, at a pinned commit, into
# ZIM_SUITE; ZIM_SUITE=<dir> uses an existing checkout.
ZIM_SUITE     ?= $(HOME)/.cache/wudict/zim-testing-suite
ZIM_SUITE_REV := 2edf72096208e60c82b6ebbe313baa552cc6af52

.PHONY: test-zim-suite
test-zim-suite: ## Run the ZIM reader against openZIM's zim-testing-suite (fetched once into ZIM_SUITE)
	@test -d "$(ZIM_SUITE)/data" || { mkdir -p "$(ZIM_SUITE)" && cd "$(ZIM_SUITE)" && git init -q && \
	  git fetch -q --depth 1 https://github.com/openzim/zim-testing-suite $(ZIM_SUITE_REV) && \
	  git checkout -q FETCH_HEAD; }
	$(TEST_ENV) WUDICT_TEST_ZIM_SUITE="$(ZIM_SUITE)" go test $(GO_BUILD_FLAGS) -count=1 \
	  -run 'TestZIMTestingSuite|TestSuite' ./internal/format/zim/

.PHONY: cover
cover: ## Tests with coverage report
	$(TEST_ENV) go test $(GO_BUILD_FLAGS) -coverprofile=coverage.out ./...
	go tool cover -func=coverage.out | tail -1

.PHONY: bench
bench: ## Run benchmarks
	$(TEST_ENV) go test $(GO_BUILD_FLAGS) -bench=. -benchmem -run=^$$ ./...

.PHONY: vet
vet: ## go vet
	go vet $(GO_BUILD_FLAGS) ./...

.PHONY: fmt
fmt: ## gofmt all sources in place
	gofmt -w $$(find . -name '*.go' -not -path './dist/*')

.PHONY: notices
notices: ## Regenerate THIRD-PARTY-NOTICES.md from the module licences (run after changing deps)
	sh tools/notices.sh

.PHONY: lint
lint: vet ## golangci-lint if installed, else vet only
	@if command -v golangci-lint >/dev/null; then \
		golangci-lint run --build-tags $(GO_TAGS) ./...; \
	else \
		echo "golangci-lint not installed; ran vet only"; \
	fi

.PHONY: tidy
tidy: ## go mod tidy
	go mod tidy

# D213: go.mod's toolchain line is the Go of every shipped artefact. The macOS
# rule is Go's own floor (go.dev/doc/go1.27#darwin); a later Go minor that
# raises it adds its line here.
.PHONY: go-toolchain-check
go-toolchain-check: ## go.mod's toolchain line is present, not below the go line, and MACOS_MIN fits that Go
	@t=$$(sed -n 's/^toolchain go//p' go.mod); g=$$(sed -n 's/^go //p' go.mod); \
	echo "$$t" | grep -Eq '^1\.[0-9]+\.[0-9]+$$' || { echo "go-toolchain-check: go.mod needs a 'toolchain go1.N.P' line (found '$$t')"; exit 1; }; \
	n() { echo "$$1" | awk -F. '{ printf "%d%03d%03d", $$1, $$2, $$3 }'; }; \
	[ "$$(n "$$t")" -ge "$$(n "$$g")" ] || { echo "go-toolchain-check: toolchain go$$t is below the go line $$g"; exit 1; }; \
	minor=$$(echo "$$t" | cut -d. -f2); mac=$$(echo "$(MACOS_MIN)" | cut -d. -f1); \
	[ "$$minor" -lt 27 ] || [ "$$mac" -ge 13 ] || { echo "go-toolchain-check: Go 1.$$minor needs macOS 13 or later, MACOS_MIN is $(MACOS_MIN)"; exit 1; }; \
	echo "go toolchain go$$t (go line $$g), macOS floor $(MACOS_MIN)"

# go.dev/dl lists the newest patch of the two supported minors, newest first.
.PHONY: go-toolchain-latest
go-toolchain-latest: ## Release gate (network): is go.mod's toolchain the newest patch of a supported Go? Bump before the last RC
	@t="$(GO_TOOLCHAIN)"; m=$$(echo "$$t" | sed -E 's/^(go[0-9]+\.[0-9]+)\..*/\1/'); \
	j=$$(curl -fsSL 'https://go.dev/dl/?mode=json') || { echo "go-toolchain-latest: cannot read go.dev/dl"; exit 2; }; \
	l=$$(echo "$$j" | grep -oE "\"version\": *\"$$m\.[0-9]+\"" | grep -oE 'go[0-9.]+' | head -1); \
	[ -n "$$l" ] || { echo "go-toolchain-latest: $$m is out of security support: move the toolchain line to a supported minor"; exit 1; }; \
	if [ "$$l" = "$$t" ]; then echo "go-toolchain-latest: $$t is the newest $$m patch"; \
	else echo "go-toolchain-latest: $$l is out, go.mod pins $$t - bump the toolchain line before the last RC"; fi

.PHONY: check
check: go-toolchain-check tidy vet test ## Pre-commit gate: toolchain line + tidy + vet + test

# ---- lemma data ---------------------------------------------------------
# Only English is built into the binary (D87); every other language is a file
# a user installs with `wudict lemmas download` (D88). This builds what that
# command downloads: <code>.tsv.gz per language, plus the manifest.json that
# LEMMA_URL points at and the ODbL ATTRIBUTION.txt redistribution requires.
#
# The source is github.com/michmech/lemmatization-lists, not golem's Go
# modules - 24 languages instead of 8, and no dependency on a populated module
# cache. LEMMA_SRC=<dir> uses lists already on disk (deterministic, and what a
# rebuild should use); without it the lists are downloaded.
#
# LEMMA_OUT=<dir> to write elsewhere, LEMMA_LANGS="ru pl" for a subset.
#
# Publishing is manual and deliberately not a target: upload $(LEMMA_OUT)
# wherever LEMMA_URL points (`gh release upload`, or a commit under the data
# repository's lemmas/ path). The client verifies sha256 and pins no host, so
# the two halves stay independent.
LEMMA_OUT ?= dist/lemmas
LEMMA_MODE = $(if $(LEMMA_SRC),-src $(LEMMA_SRC),-fetch)

.PHONY: lemma-files
lemma-files: ## Build the lemma catalogue into $(LEMMA_OUT) (LEMMA_SRC=<dir> for offline)
	go run ./tools/lemmafiles $(LEMMA_MODE) -o $(LEMMA_OUT) $(LEMMA_LANGS)

# The copy of the catalogue built into wudict, which the Lemmatization page
# draws before the network answers (internal/lemmas/listed.go). Refresh it after
# publishing a new catalogue; TestSnapshot holds it to the parser.
.PHONY: lemma-snapshot
lemma-snapshot: ## Refresh the lemma catalogue built into wudict from the published one
	curl -fsSL https://raw.githubusercontent.com/wuweidict/lemmas/main/manifest.json -o internal/lemmas/snapshot.json.tmp
	mv internal/lemmas/snapshot.json.tmp internal/lemmas/snapshot.json
	go test -count=1 -run 'TestSnapshot' ./internal/lemmas/

# ---- API contract -------------------------------------------------------
# The OpenAPI document is hand-written and embedded, so a running server serves
# its own contract at /api/openapi.yaml. It is hand-written because the
# streaming endpoints emit a union of line types that no Go-struct reflector
# can express - and `api-test` is what keeps it honest: internal/server walks
# the document against the route table in both directions, so an endpoint
# cannot be added, renamed or dropped without the document following it.
#
# Rendering needs Node only, through npx, and only when you ask for it: nothing
# here is a build or module dependency, and `make check` never touches the
# network.
OPENAPI  := internal/server/web/openapi.yaml
# Pinned: `npx @redocly/cli` floats across majors, and a docs deploy must not
# change because someone else published a release.
REDOCLY  ?= npx -y @redocly/cli@2.48.0
API_HTML := $(BUILD_DIR)/api-explorer.html

.PHONY: api-test
api-test: ## Assert the OpenAPI document matches the routes (also runs in `make test`)
	go test $(GO_BUILD_FLAGS) -run 'TestOpenAPI|TestCORSBoundary|TestRoutesAreUnique' ./internal/server/

.PHONY: api-lint
api-lint: ## Validate $(OPENAPI) with Redocly (needs Node; network on first run)
	@command -v npx >/dev/null || { echo "npx not found: install Node, or lint at https://editor.swagger.io"; exit 1; }
	$(REDOCLY) lint $(OPENAPI)

.PHONY: api-ui
api-ui: ## Render the API explorer into dist/ - one self-contained offline HTML file
	@command -v npx >/dev/null || { echo "npx not found: install Node"; exit 1; }
	@mkdir -p $(BUILD_DIR)
	$(REDOCLY) build-docs $(OPENAPI) -o $(API_HTML) --disableGoogleFont
	@python3 tools/inline-api-docs.py $(API_HTML)
	@echo "wrote $(API_HTML)"

.PHONY: api-open
api-open: api-ui ## Render the API explorer, then open it in a browser
	@python3 -m webbrowser "file://$(CURDIR)/$(API_HTML)" 2>/dev/null || open "$(API_HTML)"

# ---- documentation site -------------------------------------------------
# pages/ is a Zensical site. Two rules make it reproducible:
#
#   * the generator is pinned in pages/requirements.txt - Zensical is pre-1.0,
#     and an unpinned install builds the public site with an untested version;
#   * `--strict` is not optional. Without it `zensical build` prints "1 issue
#     found" for a broken link and still exits 0, which makes a CI check that
#     trusts the exit code a decoration.
#
# The API explorer is copied into docs/api/ BEFORE the build, not into site/
# after it: site/ is derived and must have exactly one producer, and a file
# that only exists in CI cannot be previewed with `make docs-serve`. Zensical
# copies an .html under docs/ through byte-for-byte, no templating.
#
# Note that Zensical validates .md links only - a link to docs/api/index.html
# is NOT checked. `make docs` asserts the file landed instead.
PAGES     := pages
ZENSICAL  ?= zensical
DOCS_API  := $(PAGES)/docs/api/index.html

.PHONY: docs-api
docs-api: api-ui ## Render the API explorer into the docs tree (pages/docs/api/)
	@mkdir -p $(dir $(DOCS_API))
	@cp $(API_HTML) $(DOCS_API)
	@echo "wrote $(DOCS_API)"

.PHONY: docs
docs: docs-api ## Build the documentation site into pages/site (strict: warnings fail)
	@command -v $(ZENSICAL) >/dev/null || { echo "zensical not found: pip install -r $(PAGES)/requirements.txt"; exit 1; }
	cd $(PAGES) && $(ZENSICAL) build --strict
	@test -s $(PAGES)/site/api/index.html || { echo "the API explorer did not reach the site"; exit 1; }
	@echo "site in $(PAGES)/site - API explorer at /api/"

.PHONY: docs-serve
docs-serve: docs-api ## Preview the documentation site at localhost:8000
	@command -v $(ZENSICAL) >/dev/null || { echo "zensical not found: pip install -r $(PAGES)/requirements.txt"; exit 1; }
	cd $(PAGES) && $(ZENSICAL) serve

.PHONY: docs-clean
docs-clean: ## Remove the built site, the Zensical cache and the copied explorer
	rm -rf $(PAGES)/site $(PAGES)/.cache $(dir $(DOCS_API))

# ---- launchd agent (macOS) ----------------------------------------------
# Modern launchctl syntax (bootstrap/bootout/kickstart), GUI domain.
#
# The plist is GENERATED, never committed: launchd expands nothing in
# ProgramArguments (no ~, no $HOME, no PATH lookup), so argv[0] must be a
# literal absolute path - a checked-in plist is only correct on the machine
# that wrote it. launchctl/*.plist.in is the template.

LABEL    := com.legbehindneck.wudict
PLIST_IN := launchctl/$(LABEL).plist.in
PLIST    := $(HOME)/Library/LaunchAgents/$(LABEL).plist
GUI      := gui/$(shell id -u)
LOGDIR   := $(HOME)/Library/Logs
# Which binary the agent runs. Defaults to THIS checkout's build, so that
# `make mac-agent-restart` (rebuild + kickstart) is coherent. Point it at the
# installed copy to survive moving/renaming the checkout:
#   make mac-agent-install AGENT_BIN="$$(go env GOPATH)/bin/wudict"
AGENT_BIN ?= $(abspath $(BINARY))

.PHONY: mac-agent-install
mac-agent-install: build ## Generate + install the LaunchAgent plist (override AGENT_BIN=<path>)
	@mkdir -p $(dir $(PLIST)) $(LOGDIR)
	@sed -e '/<!-- TEMPLATE/,/^-->$$/d' \
	     -e 's|@LABEL@|$(LABEL)|g' -e 's|@BIN@|$(AGENT_BIN)|g' -e 's|@LOGDIR@|$(LOGDIR)|g' \
	   $(PLIST_IN) > $(PLIST)
	@plutil -lint $(PLIST) >/dev/null || { rm -f $(PLIST); echo "generated plist is invalid"; exit 1; }
	@echo "installed $(PLIST)"
	@echo "       -> $(AGENT_BIN) serve --no-browser"
	@echo "       -> log: $(LOGDIR)/wudict.log"
	@echo "next: make mac-agent-start"

.PHONY: mac-agent-uninstall
mac-agent-uninstall: ## Stop the agent and remove its plist
	-launchctl bootout $(GUI)/$(LABEL) 2>/dev/null
	rm -f $(PLIST)

.PHONY: mac-agent-start
mac-agent-start: ## Load and start the launchd agent
	@test -f $(PLIST) || { echo "no plist at $(PLIST) - run: make mac-agent-install"; exit 2; }
	launchctl bootstrap $(GUI) $(PLIST)

.PHONY: mac-agent-stop
mac-agent-stop: ## Stop and unload the launchd agent
	launchctl bootout $(GUI)/$(LABEL)

.PHONY: mac-agent-restart
mac-agent-restart: build ## Rebuild the binary, then restart the running agent
	launchctl kickstart -k $(GUI)/$(LABEL)

.PHONY: mac-agent-status
mac-agent-status: ## Show the agent's launchd state (pid, exit status, ...)
	launchctl print $(GUI)/$(LABEL)

# ---- systemd service (Linux) --------------------------------------------
# A USER unit (systemctl --user): WuWeiDict reads ~/Dictionaries, writes its
# XDG folders under $HOME and binds 127.0.0.1, so it belongs to the user's
# session, not to root. Only copying the binary into $(PREFIX)/bin needs sudo.
#
# The unit file *must* be generated - ExecStart must be an absolute
# path and systemd doesn't do ~ expansion.

PREFIX      ?= /usr/local
SERVICE_BIN := $(PREFIX)/bin/$(BINARY)
UNIT_NAME   := wudict.service
UNIT_IN     := systemd/$(UNIT_NAME).in
UNIT_DIR    := $(if $(XDG_CONFIG_HOME),$(XDG_CONFIG_HOME),$(HOME)/.config)/systemd/user
UNIT        := $(UNIT_DIR)/$(UNIT_NAME)

.PHONY: linux-install
linux-install: build ## Install the binary into $(PREFIX)/bin (asks for sudo)
	sudo install -D -m 0755 $(BINARY) $(SERVICE_BIN)
	@echo "installed $(SERVICE_BIN)"

.PHONY: linux-uninstall
linux-uninstall: ## Remove the binary from $(PREFIX)/bin (asks for sudo)
	sudo rm -f $(SERVICE_BIN)

.PHONY: linux-service-install
linux-service-install: linux-install ## Install binary + generate the systemd user unit
	@mkdir -p $(UNIT_DIR)
	@sed -e '/^#!/d' -e 's|@BIN@|$(SERVICE_BIN)|g' $(UNIT_IN) > $(UNIT)
	systemctl --user daemon-reload
	@echo "installed $(UNIT)"
	@echo "       -> $(SERVICE_BIN) serve --no-browser"
	@echo "next: make linux-service-start   (and 'sudo loginctl enable-linger $$(id -un)' to run without a login session)"

.PHONY: linux-service-uninstall
linux-service-uninstall: ## Stop/disable the service and remove its unit (keeps the binary)
	-systemctl --user disable --now $(UNIT_NAME)
	rm -f $(UNIT)
	systemctl --user daemon-reload

.PHONY: linux-service-start
linux-service-start: ## Enable and start the service now
	@test -f $(UNIT) || { echo "no unit at $(UNIT) - run: make linux-service-install"; exit 2; }
	systemctl --user enable --now $(UNIT_NAME)

.PHONY: linux-service-stop
linux-service-stop: ## Stop the service
	systemctl --user stop $(UNIT_NAME)

.PHONY: linux-service-restart
linux-service-restart: linux-install ## Rebuild, reinstall the binary, then restart the service
	systemctl --user restart $(UNIT_NAME)

.PHONY: linux-service-status
linux-service-status: ## Show service state (add 'journalctl --user -u wudict -f' for logs)
	systemctl --user status $(UNIT_NAME) --no-pager

# ---- housekeeping -------------------------------------------------------

.PHONY: clean
clean: ## Remove binaries, dist/, coverage artifacts
	rm -rf $(BINARY) $(BUILD_DIR) coverage.out

# The folder comes from tools/dbdir - the app's own resolution - and never
# from a copy of the default here, which would delete a default db/ while the
# library the app uses sat in DB_DIR untouched.
.PHONY: purge
purge: ## Delete the whole prepared library: DB_DIR as wudict resolves it (env, wudict.toml, else db/ in the data folder)
	@dir=$$(CGO_ENABLED=0 go run -tags purego ./tools/dbdir) || exit 1; \
	case "$$dir" in ""|/|"$$HOME"|"$$HOME"/) echo "refusing to delete '$$dir'"; exit 2;; esac; \
	if [ -d "$$dir" ]; then rm -rfv "$$dir"; else echo "no library at $$dir"; fi

.PHONY: version
version: ## Print the version stamp used for builds
	@echo $(VERSION)


.PHONY: release-notes
release-notes: ## Preview the release notes CI will publish (TAG=v3.8.0; default: latest tag)
	@sh tools/release-notes.sh $(TAG)

.PHONY: release
release: ## cut a release: version into android/app/build.gradle + fastlane changelog, commit, tag (VERSION=v3.7.9; DRY_RUN=1 to preview)
	@case "$(origin VERSION)" in command\ line|environment) ;; *) echo "usage: make release VERSION=v3.7.9" >&2; exit 2 ;; esac
	@sh tools/release.sh $(VERSION)


.PHONY: remotes
remotes: ## git remotes
	git remote -v
	@echo '---'
	git --no-pager branch -vv

.PHONY: open
open: ## Open the running server in a browser (PORT=<n>, default 6888)
	@python3 -m webbrowser "http://localhost:$(or $(PORT),6888)" 2>/dev/null || open "http://localhost:$(or $(PORT),6888)"

.PHONY: android-clean
android-clean: ## Remove Gradle's Android build outputs (stale APKs under an older name)
	rm -rf android/app/build
