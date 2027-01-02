#!/usr/bin/env bash
PKG=com.antony.december
echo "Android $(adb shell getprop ro.build.version.release) · $(adb shell getprop ro.product.cpu.abilist)"
ver() { adb shell dumpsys package $PKG | grep -m1 versionCode; }
try() { echo "--- $1"; adb install -r "$2" 2>&1 | tail -3; ver; }
R=0
for new in A36.apk full.apk; do for old in a25.apk a29.apk; do
  adb uninstall $PKG >/dev/null 2>&1; try "ancienne $old" $old; try "par-dessus : $new" $new
  adb shell dumpsys package $PKG | grep -q "versionCode=4" || R=1
  adb shell monkey -p $PKG -c android.intent.category.LAUNCHER 1 >/dev/null 2>&1; sleep 25
  if adb shell pidof $PKG >/dev/null; then echo "OUVERTE"; else echo "NE S'OUVRE PAS"; adb logcat -d | grep -E "FATAL|AndroidRuntime" | head -20; fi
done; done
exit $R
