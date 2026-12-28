#!/usr/bin/env bash
# Ouvre l'APK dans l'émulateur, parcourt l'application et photographie chaque écran.
# Seul un plantage bloque la publication ; un bouton introuvable est seulement signalé.
PKG=com.antony.december; mkdir -p shots
shot() { adb exec-out screencap -p > "shots/$1.png"; }
alive() { adb shell pidof $PKG >/dev/null || { echo "APPLI ARRÊTÉE après : $1"; dump; exit 1; }; }
dump() { adb logcat -d > logcat.txt; echo "===== ERREURS ====="; grep -E "FATAL EXCEPTION|AndroidRuntime|ReactNativeJS|ExceptionsManager|Error:|TypeError|Invariant" logcat.txt | head -150 || true; }
tap() { # touche l'élément dont le texte ou la description commence par $1
  local xy=""
  for _ in 1 2 3; do
    adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1; adb pull /sdcard/ui.xml ui.xml >/dev/null 2>&1
    xy=$(python3 - "$1" <<'PY'
import re,sys
try: x=open('ui.xml',encoding='utf8').read()
except Exception: sys.exit()
import html
for n in re.findall(r'<node [^>]*>',x):
    t=html.unescape(' '.join(re.findall(r'(?:text|content-desc)="([^"]*)"',n))).strip()
    b=re.search(r'bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"',n)
    if b and t.startswith(sys.argv[1]):
        a=list(map(int,b.groups())); print((a[0]+a[2])//2,(a[1]+a[3])//2); break
PY
)
    [ -n "$xy" ] && break; sleep 2
  done
  if [ -n "$xy" ]; then adb shell input tap $xy; else echo "INTROUVABLE : $1"; fi; sleep "${2:-4}"; alive "$1"
}
go() { adb shell am start -a android.intent.action.VIEW -d "nival://$1" $PKG >/dev/null; sleep 6; alive "$1"; shot "$2"; }
adb install -r NIVAL.apk || exit 1
adb shell pm grant $PKG android.permission.POST_NOTIFICATIONS || true
adb logcat -c
adb shell monkey -p $PKG -c android.intent.category.LAUNCHER 1
sleep 40; alive "ouverture"; shot 01-ouverture
tap "Passer le reste" 8; shot 02-accueil
go sport 03-sport; go sante 04-sante; go evolution 05-evolution; go echo 06-conseiller; go minuteur 07-minuteur
tap "Démarrer" 5; shot 08-minuteur-lance
adb shell input keyevent KEYCODE_HOME; sleep 6; adb shell dumpsys alarm | grep -A3 $PKG | head -12
adb shell am force-stop $PKG; sleep 2; adb shell monkey -p $PKG -c android.intent.category.LAUNCHER 1; sleep 20; alive "relance"; shot 09-relance
dump
if grep -q "FATAL EXCEPTION" logcat.txt; then exit 1; fi
echo "APPLI VIVANTE"
