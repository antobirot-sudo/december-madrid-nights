#!/usr/bin/env bash
# Déploie le serveur ECHO sur Supabase. À lancer par le titulaire majeur du compte, depuis le dossier du projet.
# La clé du fournisseur est saisie ici sans s'afficher, envoyée directement à Supabase, et n'est écrite dans aucun fichier du projet.
set -euo pipefail
cd "$(dirname "$0")/.."
command -v npx >/dev/null || { echo "Installe d'abord Node.js : https://nodejs.org"; exit 1; }
SB="npx --yes supabase@latest"
echo "1/5 · Connexion à Supabase (une page s'ouvre dans le navigateur)"; $SB login
read -rp "2/5 · Référence du projet (Project Settings → General → Project ID) : " REF
$SB link --project-ref "$REF"
echo "3/5 · Création de la table des compteurs"; $SB db push
echo "4/5 · Réglages"
read -rsp "Clé du fournisseur d'IA (elle ne s'affiche pas) : " KEY; echo
read -rp "Plafond par mois en dollars [1] : " BUDGET; BUDGET=${BUDGET:-1}
[[ "$BUDGET" =~ ^[0-9]+([.][0-9]+)?$ ]] || { echo "Montant invalide"; exit 1; }
TMP=$(mktemp); chmod 600 "$TMP"; trap 'rm -f "$TMP"' EXIT
printf 'ECHO_API_KEY=%s\nECHO_MONTHLY_BUDGET_USD=%s\n' "$KEY" "$BUDGET" > "$TMP"
$SB secrets set --env-file "$TMP"
echo "5/5 · Mise en ligne"; $SB functions deploy echo
echo; echo "Terminé. Dans NIVAL → Profil → ECHO : adresse https://$REF.supabase.co, clé publique, puis le compte créé dans Authentication."
