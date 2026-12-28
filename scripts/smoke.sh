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
type_in() { tap "$1" 2; adb shell input text "$2"; sleep 2; adb shell input keyevent KEYCODE_BACK; sleep 2; }
open_app() { adb shell monkey -p $PKG -c android.intent.category.LAUNCHER 1 >/dev/null 2>&1; sleep "${1:-25}"; alive "ouverture"; }
# Taille du Galaxy A36 (384 dp de large), en demi-définition car l'émulateur calcule l'image sans carte graphique
adb shell wm size 540x1170; adb shell wm density 225; adb shell settings put secure immersive_mode_confirmations confirmed
adb logcat -c

# 1. Ancienne version avec des données, si elle est fournie : la mise à jour doit tout retrouver
if [ -f ancienne.apk ]; then
  adb install -r ancienne.apk; adb shell pm grant $PKG android.permission.POST_NOTIFICATIONS || true
  open_app 25; type_in "Prénom" Anto; tap "Entrer" 8; tap "Enregistrer" 5; tap "Santé" 6; tap "+ 250 ml" 2; tap "+ 250 ml" 4; shot 00-ancienne-version
  adb shell input keyevent KEYCODE_HOME; sleep 5
fi
# 2. Mise à jour par-dessus
adb install -r NIVAL.apk || exit 1
adb shell pm grant $PKG android.permission.POST_NOTIFICATIONS || true
open_app 35; shot 01-ouverture
[ -f ancienne.apk ] || type_in "Ton prénom" Anto
tap "Passer le reste" 9; shot 02-accueil
go sport 03-sport; go sante 04-sante; go evolution 05-evolution; go echo 06-conseiller; go minuteur 07-minuteur
tap "Démarrer" 5; shot 08-minuteur-lance
adb shell input keyevent KEYCODE_HOME; sleep 6
echo "===== ALARMES ====="; adb shell dumpsys alarm | grep -B2 -A6 "$PKG" | grep -iE "$PKG|when=|window=" | head -8
# 3. Fermeture forcée puis relance : le minuteur et les données doivent revenir
adb shell am force-stop $PKG; sleep 2; open_app 25; shot 09-relance
adb shell input keyevent KEYCODE_HOME; sleep 65; adb shell cmd statusbar expand-notifications; sleep 3; shot 10-notification; adb shell cmd statusbar collapse
dump
if grep -q "FATAL EXCEPTION" logcat.txt; then exit 1; fi
echo "APPLI VIVANTE"
