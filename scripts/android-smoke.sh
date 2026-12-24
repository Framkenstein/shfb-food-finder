#!/usr/bin/env bash
# Installs the app on a fresh emulator and checks that it really works:
# opens, shows real sites, draws the map, opens a site, and restarts with no signal.
#   scripts/android-smoke.sh <apk> <screenshot-dir>
set -euo pipefail
apk=$1; shots=$2; pkg=org.thefoodbank.foodfinder.test
sdk=$ANDROID_HOME; export PATH="$sdk/cmdline-tools/latest/bin:$sdk/platform-tools:$sdk/emulator:$PATH"
# Say where the virtual phone lives: avdmanager and the emulator pick different defaults on GitHub.
export ANDROID_AVD_HOME="$HOME/.android/avd"; mkdir -p "$ANDROID_AVD_HOME"
image="system-images;android-35;google_apis;x86_64"

yes | sdkmanager --licenses >/dev/null 2>&1 || true
sdkmanager --install emulator platform-tools "$image" >/dev/null
echo no | avdmanager create avd -n smoke -k "$image" -d pixel_6 --force >/dev/null
emulator -avd smoke -no-window -no-audio -no-boot-anim -no-snapshot -gpu swiftshader_indirect -memory 3072 >/tmp/emulator.log 2>&1 &
trap 'adb emu kill >/dev/null 2>&1 || true' EXIT
noboot() { echo "The emulator did not start:"; tail -40 /tmp/emulator.log; exit 1; }
timeout 120 adb wait-for-device || noboot
timeout 300 bash -c 'until [ "$(adb shell getprop sys.boot_completed | tr -d "\r")" = 1 ]; do sleep 3; done' || noboot
# A slow emulator's own home screen can put an "isn't responding" box over the app. Trouble in the app itself is
# still caught: every step needs its text on screen, and the end of this script looks for crashes and freezes.
adb shell settings put global hide_error_dialogs 1
adb shell settings put global window_animation_scale 0
adb shell settings put global transition_animation_scale 0
adb shell input keyevent 82

screen() { adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1 && adb shell cat /sdcard/ui.xml || true; }
shot() { adb exec-out screencap -p > "$shots/$1.png"; }
fail() { echo "FAILED: $1"; shot failed; screen | grep -oE '(text|content-desc)="[^"]+"' | head -60; adb logcat -d -t 400 | grep -E "ReactNative|AndroidRuntime|FATAL" | tail -40; exit 1; }
# Wait until some text or label is on screen.
see() { for _ in $(seq 30); do if screen | grep -qE "$1"; then echo "ok: $1"; return; fi; sleep 1; done; fail "never saw: $1"; }
# Tap the last element whose text or label matches (dialogs come last).
tap() {
  local b; b=$(screen | tr '>' '\n' | grep -E "(text|content-desc)=\"$1\"" | tail -1 | sed -nE 's/.*bounds="\[([0-9]+),([0-9]+)\]\[([0-9]+),([0-9]+)\]".*/\1 \2 \3 \4/p')
  [ -n "$b" ] || fail "nothing to tap: $1"
  read -r x1 y1 x2 y2 <<<"$b"; adb shell input tap $(((x1 + x2) / 2)) $(((y1 + y2) / 2)); echo "tapped: $1"
}

adb install "$apk"
adb logcat -c
adb shell monkey -p $pkg -c android.intent.category.LAUNCHER 1 >/dev/null
see 'Choose a town instead'; shot 1-first-open
tap 'Choose a town instead'; see 'Choose a town"'; tap 'Watsonville'
see 'Near Watsonville'; sleep 3; shot 2-list
tap '(Map|Map, tab.*|.*Map)'; see 'Zoom in'; sleep 1; shot 3-map
adb shell input swipe 700 1200 400 1000 400; tap 'Zoom in'; sleep 1; shot 4-map-moved
tap '(Find food|.*Find food)'; see 'Near Watsonville'
tap '[^"]+ mi away\.'; see 'Directions'; shot 5-site

# The same in Spanish, for the Spanish store page.
adb shell input keyevent KEYCODE_BACK; see 'Near Watsonville'
tap 'ES'; see 'Cerca de Watsonville'; shot es-1-list
tap '(Mapa|.*Mapa)'; see 'Acercar'; sleep 1; shot es-2-map
tap '(Buscar comida|.*Buscar comida)'; see 'Cerca de Watsonville'
tap '[^"]+ A [0-9.]+ mi\.'; see 'Cómo llegar'; shot es-3-site
adb shell input keyevent KEYCODE_BACK; tap 'EN'; see 'Near Watsonville'

# No signal: close it fully, cut the network, open it again.
adb shell cmd connectivity airplane-mode enable
adb shell am force-stop $pkg
adb shell monkey -p $pkg -c android.intent.category.LAUNCHER 1 >/dev/null
see 'Near Watsonville'; see 'mi away'; shot 6-no-signal
if adb logcat -d | grep -E "FATAL EXCEPTION"; then fail "the app crashed"; fi
if adb logcat -d | grep -F "ANR in $pkg"; then fail "the app froze"; fi
echo "All checks passed"
