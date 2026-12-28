# Activer ECHO

ECHO est le conseiller IA de NIVAL. Il est **facultatif** : sans lui, tout le reste de l’application fonctionne, y compris les analyses calculées sur le téléphone.

## À faire par un adulte

Le fournisseur d’IA et l’hébergeur demandent un titulaire majeur. Antony est mineur : c’est à un parent d’ouvrir les comptes, d’accepter les conditions et de fixer le plafond.

- **Fournisseur par défaut : Anthropic (Claude Haiku 5.5).** L’API peut servir à une application utilisée par un mineur, à condition d’appliquer des protections et d’indiquer clairement qu’il s’agit d’une IA ([règles officielles](https://support.claude.com/en/articles/9307344-responsible-use-of-anthropic-s-models-guidelines-for-organizations-serving-minors)). NIVAL l’indique et intègre des consignes adaptées à l’âge. L’adulte reste responsable du respect de ces règles.
- **Coût.** Tarif public relevé le 28/12/2026 : 0,10 $ par million de jetons lus et 0,50 $ par million de jetons écrits ([tarifs](https://platform.claude.com/docs/en/about-claude/pricing)). Une question avec consultation des données coûte environ un dixième de centime de dollar. Le serveur s’arrête tout seul au plafond choisi. Tant que rien n’est réglé, le plafond est 0 et aucun appel payant ne part.
- **Hébergeur : Supabase, offre gratuite.** Un projet gratuit est mis en pause après environ 7 jours sans activité ; il se relance depuis leur site. Ses conditions peuvent changer.

## Installation (environ 10 minutes, sur un ordinateur)

1. Créer un projet sur [supabase.com](https://supabase.com), région Europe.
2. Dans **Authentication → Sign In / Providers**, désactiver les nouvelles inscriptions. Dans **Authentication → Users → Add user**, créer le compte d’Antony (e-mail, mot de passe, « Auto Confirm »).
3. Créer une clé d’API sur [platform.claude.com](https://platform.claude.com), y mettre un petit crédit **sans recharge automatique**, et régler aussi une limite de dépense sur leur site.
4. Télécharger le projet, ouvrir un terminal dans son dossier et lancer `./scripts/deploy-echo.sh`. Le script demande la référence du projet, la clé et le plafond, puis met tout en ligne.
5. Dans NIVAL : **Profil → ECHO → Connexion**. Saisir l’adresse du projet, la clé **publique** (Project Settings → API Keys) et le compte créé à l’étape 2.

La clé secrète ne doit jamais être saisie dans l’application, envoyée dans une conversation ou enregistrée dans GitHub.

## Ce que le serveur fait

- vérifie l’identité, puis réserve le coût maximal **avant** chaque appel ; deux demandes simultanées ne peuvent pas dépasser le plafond ;
- ne garde que des compteurs (date, jetons, coût). Ni question, ni réponse, ni donnée de santé ;
- propose au modèle une liste fermée d’outils. Ils s’exécutent sur le téléphone, avec des paramètres vérifiés. Le modèle n’a aucun accès à une base de données ;
- exige une confirmation dans l’application pour tout ce qui dépasse un simple ajout.

## Changer de modèle ou de fournisseur

Dans **Edge Functions → Secrets** : `ECHO_MODEL`, `ECHO_PROVIDER` (`anthropic` ou `openai-compatible`), `ECHO_BASE_URL`, et les tarifs `ECHO_PRICE_*`, à tenir à jour car le plafond en dépend. Voir `.env.example`.

## Vérifier

`npm test` lance le vrai code du serveur sur une vraie base PostgreSQL locale, avec un faux modèle : aucun coût. La connexion au fournisseur réel ne peut être vérifiée qu’une fois la clé installée : pose une première question à ECHO et regarde « Dépensé ce mois ».
