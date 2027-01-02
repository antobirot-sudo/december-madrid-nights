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
  open_app 35; type_in "Ton prénom" Antony; tap "Passer le reste" 9
  go sport 00a-ancienne-sport; tap "Enregistrer" 6
  go sante 00b-ancienne-sante; tap "+ 250 ml" 3; tap "+ 250 ml" 4; shot 00c-ancienne-eau
  adb shell input keyevent KEYCODE_HOME; sleep 5
fi
# 2. Mise à jour par-dessus
adb install -r NIVAL.apk || exit 1
adb shell pm grant $PKG android.permission.POST_NOTIFICATIONS || true
open_app 35; shot 01-accueil
if [ ! -f ancienne.apk ]; then tap "Commencer" 4; type_in "Ton prénom" Antony; for _ in 1 2 3 4 5 6; do tap "Continuer" 4; done; tap "Entrer dans NIVAL" 6; fi
go sport 02-journal; go sante 03-sante; go evolution 04-evolution
go eau 05-eau; tap "+ 250 ml" 1; shot 06-eau-ajoutee
go sommeil 07-sommeil; go visage 08-visage; go semaine 09-semaine
# 3. Saisie complète : choix du sport, rotation réelle de la couronne, enregistrement
go ajouter 10-choix; tap "Musculation" 5; shot 11-saisie
adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1; adb pull /sdcard/ui.xml ui.xml >/dev/null 2>&1
python3 - > turn.sh <<'PY'
import re,math,html
x=html.unescape(open('ui.xml',encoding='utf8').read()); m=re.search(r'content-desc="Durée\. Touche[^"]*"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"',x)
if not m: print('echo "INTROUVABLE : couronne"')
else:
    a=list(map(int,m.groups())); cx,cy=(a[0]+a[2])/2,(a[1]+a[3])/2; r=180
    p=lambda q:(int(cx+math.sin(math.radians(q))*r),int(cy-math.cos(math.radians(q))*r))
    print('adb shell "input motionevent DOWN %d %d'%p(90),end='')
    for q in range(96,300,6): print('; input motionevent MOVE %d %d'%p(q),end='')
    print('"'); print('shot 12-couronne-en-cours'); print('adb shell input motionevent UP %d %d'%p(294)); print('sleep 2; shot 13-couronne-lachee')
PY
source turn.sh; alive "couronne"
tap "Enregistrer" 1; shot 14-enregistrement; sleep 4; shot 15-confirmation
go sport 16-journal-apres; go reglages 17-reglages; go archives 18-archives
# 4. Fermeture forcée puis relance : tout doit revenir depuis la base
adb shell input keyevent KEYCODE_HOME; sleep 3; adb shell am force-stop $PKG; sleep 2; open_app 25; shot 19-relance
adb shell dumpsys gfxinfo $PKG | grep -E "Total frames|Janky frames|50th|90th" | head -6
dump
if grep -q "FATAL EXCEPTION\|Fatal signal" logcat.txt; then grep -n "Fatal signal" -A25 logcat.txt | head -60; exit 1; fi
echo "APPLI VIVANTE"
