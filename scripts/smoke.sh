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
# le titre de l'étape porte le même texte que le champ : on vise le champ de saisie lui-même
field() { local xy; adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1; adb pull /sdcard/ui.xml ui.xml >/dev/null 2>&1
  xy=$(python3 -c "
import re
m=re.search(r'class=\"android.widget.EditText\"[^>]*bounds=\"\[(\d+),(\d+)\]\[(\d+),(\d+)\]\"',open('ui.xml',encoding='utf8').read())
if m: a=list(map(int,m.groups())); print((a[0]+a[2])//2,(a[1]+a[3])//2)")
  if [ -n "$xy" ]; then adb shell input tap $xy; else echo "INTROUVABLE : champ"; fi; sleep 2; }
type_in() { field; adb shell input text "$1"; sleep 2; adb shell input keyevent KEYCODE_ENTER; sleep 3; }
open_app() { adb shell monkey -p $PKG -c android.intent.category.LAUNCHER 1 >/dev/null 2>&1; sleep "${1:-25}"; alive "ouverture"; }
# Taille du Galaxy A36 (384 dp de large), en demi-définition car l'émulateur calcule l'image sans carte graphique
adb shell wm size 540x1170; adb shell wm density 225; adb shell settings put secure immersive_mode_confirmations confirmed
adb logcat -c

# 1. Ancienne version avec des données, si elle est fournie : la mise à jour doit tout retrouver
if [ -f ancienne.apk ]; then
  adb install -r ancienne.apk; adb shell pm grant $PKG android.permission.POST_NOTIFICATIONS || true
  open_app 35; tap "Commencer" 4; type_in Antony; for _ in 1 2 3 4 5 6; do tap "Continuer" 3; done; tap "Entrer dans NIVAL" 7
  go ajouter 00a-ancienne-choix; tap "Musculation" 5; tap "Enregistrer" 7; shot 00b-ancienne-activite
  go eau 00c-ancienne-eau; tap "+ 250 ml" 3; tap "+ 250 ml" 4; shot 00d-ancienne-eau
  adb shell input keyevent KEYCODE_HOME; sleep 5
fi
# 2. Mise à jour par-dessus
adb install -r NIVAL.apk || exit 1
adb shell pm grant $PKG android.permission.POST_NOTIFICATIONS || true
open_app 35; shot 01-accueil
if [ ! -f ancienne.apk ]; then tap "Commencer" 5; type_in Antony; tap "Continuer" 4; tap "Entrer dans NIVAL" 6; fi
go sport 02-journal; go sante 03-sante; go evolution 04-evolution; tap "Sommeil" 4; shot 04b-evolution-sommeil
go eau 05-eau; tap "+ 250 ml" 1; shot 06-eau-ajoutee; sleep 4; tap "Autre quantité" 5; shot 06b-verre; adb shell input keyevent KEYCODE_BACK; sleep 3
go sommeil 07-sommeil; go visage 08-visage; go semaine 09-journee; tap "Bilan" 5; shot 09b-bilan; go records 09c-records
# 3. Saisie complète : choix du sport, règle réellement glissée, effort, enregistrement
go accueil 10a-accueil; tap "Ajouter une activité" 0; shot 10b-goutte; sleep 4; shot 10c-choix; adb shell input keyevent KEYCODE_BACK; sleep 3; shot 10d-refermee
go ajouter 10-choix; tap "Musculation" 5; shot 11-saisie
adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1; adb pull /sdcard/ui.xml ui.xml >/dev/null 2>&1
python3 - > turn.sh <<'PY'
import re,html
x=html.unescape(open('ui.xml',encoding='utf8').read())
def box(label):
    m=re.search(r'content-desc="'+label+r'[^"]*"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"',x); return list(map(int,m.groups())) if m else None
def drag(name,x0,x1,y,mid,end):
    print('adb shell "input motionevent DOWN %d %d'%(x0,y),end='')
    for i in range(1,21): print('; input motionevent MOVE %d %d'%(x0+(x1-x0)*i//20,y),end='')
    print('"'); print('shot',mid); print('adb shell input motionevent UP %d %d'%(x1,y)); print('sleep 2; shot',end)
r=box('Durée')
if r: drag('regle',r[0]+(r[2]-r[0])*2//5,r[0]+(r[2]-r[0])*3//5,(r[1]+r[3])//2,'12-duree-en-cours','12b-duree-lachee')
else: print('echo "INTROUVABLE : durée"')
e=box('Effort ressenti')
if e: drag('effort',e[0]+30,e[0]+(e[2]-e[0])*7//10,e[1]+(e[3]-e[1])*47//100,'13-effort-en-cours','13b-effort-lache')
else: print('echo "INTROUVABLE : effort"')
PY
source turn.sh; alive "gestes"
tap "Enregistrer" 1; shot 14-enregistrement; sleep 4; shot 15-confirmation
go sport 16-journal-apres; go reglages 17-reglages; go archives 18-archives
# enchaînement rapide des onglets
go accueil 18b-accueil; for l in Sport Santé Évolution Accueil Santé Accueil; do tap "$l" 0; done; sleep 3; alive "onglets"; shot 18c-onglets
# 4. Fermeture forcée puis relance : tout doit revenir depuis la base
adb shell input keyevent KEYCODE_HOME; sleep 3; adb shell am force-stop $PKG; sleep 2; open_app 25; shot 19-relance
adb shell dumpsys gfxinfo $PKG | grep -E "Total frames|Janky frames|50th|90th" | head -6
dump
if grep -q "FATAL EXCEPTION\|Fatal signal" logcat.txt; then grep -n "Fatal signal" -A25 logcat.txt | head -60; exit 1; fi
echo "APPLI VIVANTE"
