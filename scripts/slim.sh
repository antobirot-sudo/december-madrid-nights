#!/usr/bin/env bash
# Version allégée pour le Galaxy A36 : le même APK, sans le code des autres processeurs, signé avec la même clé.
# Usage : slim.sh NIVAL.apk NIVAL-A36.apk [arm64-v8a]   (x86_64 sert à tester le même procédé dans l'émulateur)
set -euo pipefail
BT=$(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tail -1); cp "$1" slim-tmp.apk
KEEP=${3:-arm64-v8a}; DROP=(); for a in arm64-v8a armeabi-v7a x86_64 x86; do [ "$a" = "$KEEP" ] || DROP+=("lib/$a/*"); done
zip -qd slim-tmp.apk "${DROP[@]}" 'META-INF/*.SF' 'META-INF/*.RSA' 'META-INF/MANIFEST.MF' || true
"$BT/zipalign" -f -P 16 4 slim-tmp.apk slim-aligned.apk
"$BT/apksigner" sign --ks "$(dirname "$0")/../keystore/december.keystore" --ks-pass pass:android --key-pass pass:android --ks-key-alias androiddebugkey --v1-signing-enabled false --v2-signing-enabled true --v3-signing-enabled false --out "$2" slim-aligned.apk
# même certificat que la version complète, sinon la mise à jour serait refusée
A=$("$BT/apksigner" verify --print-certs "$1" | grep -m1 'SHA-256'); B=$("$BT/apksigner" verify --print-certs "$2" | grep -m1 'SHA-256')
echo "$A"; echo "$B"; [ "${A##* }" = "${B##* }" ]; "$BT/aapt2" dump badging "$2" | grep -E "^package|native-code"; ls -l "$2"; rm -f slim-tmp.apk slim-aligned.apk
