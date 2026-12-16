# 👑 Miss Pronos

Web app de pronostics Miss France entre amis. Chacun sélectionne son top 12 pendant les défilés, puis les 5 finalistes en direct, puis le podium — et le classement des amis se met à jour à chaque étape.

## Les règles

| Étape | Fenêtre | Pronostic | Points |
|---|---|---|---|
| 1. Top 12 | Début du direct → verrouillage admin | 12 miss (sélection seule) | 3 pts / miss trouvée (max 36) |
| 2. Top 5 | Fenêtre live ouverte par l'admin (~15-20 min) | 5 finalistes | 6 pts / finaliste trouvé (max 30) |
| 3. Classement | Fenêtre live ouverte par l'admin (~10-15 min) | Top 5 ordonné | Gagnante 15 · 1re dauphine 10 · 2e dauphine 5 · 3e/4e dauphine 3 (max 36) |

**Total max : 102 points.** Les places 4 et 5 n'étant pas ordonnées officiellement, l'ordre entre elles n'affecte pas le score.

**Départage des ex æquo** (dans l'ordre) : gagnante trouvée → podium complet → score du top 12 → soumission la plus précoce.

**Anti-triche** :
- Les picks des autres sont masqués jusqu'au verrouillage de chaque étape (vérifié côté serveur).
- Toute soumission est refusée après verrouillage.
- Les fenêtres live ne se ferment que par le verrouillage manuel de l'admin.

Le barème complet est centralisé dans [`lib/rules.ts`](lib/rules.ts).

> **Astuce** : la taille de la 1ʳᵉ étape est paramétrable — pour changer la taille du top (ex. repasser à un top 15), il suffit de changer `size: 12` dans `RULES.top15` ([`lib/rules.ts`](lib/rules.ts)). Le maximum de points, les écrans joueur/admin et les vérifications serveur suivent automatiquement.

## Page « Les Miss » et votes par étoiles

Depuis l'écran joueur (bouton « 👑 Les Miss » juste sous le barème), chacun retrouve les 31 candidates avec leur **région, prénom, nom, âge et taille** (source : Wikipédia « Miss France 2027 ») et peut les noter de **1 à 5 étoiles** dans trois catégories : **beauté, démarche et oral**, avec un **petit commentaire** libre par miss, une **recherche par région** en haut de page et jusqu'à **3 miss favorites** (coche « Favorite ») qui ressortent avec une ⭐ devant leur région sur l'écran de pronostics. La page se met à jour en continu (rafraîchissement toutes les 4 s) : dès que le top 12 est validé côté admin, seules les cartes du top 12 restent affichées, puis dès que le top 5 est validé, seules les cartes du top 5 le sont. Chaque clic est enregistré immédiatement (modifiable à volonté). Les moyennes des amis ne sont **révélées qu'à la fin de la soirée** (`stage === 'done'`) pour ne pas influencer les pronostics pendant le direct.

## Photos des candidates

Les portraits officiels des 31 candidates sont affichés au-dessus de leur nom de région (grille de sélection et podium), et celui de la miss élue dans l'encart final — avec son **prénom et nom** (source : tableau des candidatures de la page Wikipédia « Miss France 2027 »). Ces images sont **sous droits** (crédit : B. Decoin / Sipa / TF1) : [`lib/photos.ts`](lib/photos.ts) ne stocke que des **liens** vers les photos telles que publiées par 20 Minutes — aucun fichier image n'est embarqué dans ce dépôt. L'usage est réservé au cercle privé des joueurs du salon. En cas d'indisponibilité d'une photo, un repli discret (initiale de la région) s'affiche.

## Lancer en local

```bash
npm install
npm run dev
# http://localhost:3000
```

La base SQLite est créée automatiquement dans `data/` (chemin configurable via `DB_DIR`).

## Tests

```bash
npm test          # tests unitaires du moteur de scoring
npm run build     # vérification TypeScript + build
node tests/e2e.mjs  # simulation complète d'une soirée (serveur requis sur :3112)
```

## Déroulé d'une soirée

1. L'admin crée le salon — les 31 candidates Miss France 2027 sont préchargées (ajustables dans la console admin)
2. L'admin copie le lien d'invitation (bouton sur l'écran salon) et l'envoie à ses amis ; chacun rejoint avec un pseudo
3. Début du direct : chacun coche ses 15 régions pendant les défilés/portraits
4. L'admin verrouille juste avant l'annonce → les picks se révèlent, les scores tombent en direct
5. L'admin saisit le top 12 réel au fil des annonces (ajout incrémental, par région dans une liste déroulante), ouvre la fenêtre top 5 (~15-20 min)
6. L'admin saisit le top 5 réel (l'ordre n'importe pas à cette étape), ouvre la fenêtre classement
7. Pendant le couronnement, l'admin attribue une place à chaque finaliste dans la console : **chaque position choisie est enregistrée automatiquement** et le **classement des amis se met à jour en direct** au fur et à mesure (la console affiche aussi qui n'a pas encore validé ses pronostics à chaque étape). Puis verrouillage et fin de soirée → classement final (gagnante, 1re dauphine, 2e dauphine, puis 3ᵉ et 4ᵉ dauphine — l'ordre officiel des deux dernières n'étant pas annoncé, il est à l'appréciation de l'admin et le score des places 4-5 reste indulgent), puis verrouille et termine la soirée → classement final + stats

## Mentions légales (pied de page)

L'app étant un usage strictement privé, une simple ligne de pied de page suffit : caractère privé, crédit photos (B. Decoin / Sipa / TF1, tous droits réservés), absence de lien avec la société Miss France / TF1, nature des données conservées (pseudos, pronostics, votes entre amis, jamais partagés) et absence d'enjeu financier.

## Déployer

L'app nécessite un système de fichiers persistant pour la base SQLite (un petit VPS, Railway, Render ou Fly.io conviennent ; le stockage serverless type Vercel ne conserve pas `data/`). Sur Render par exemple :

- Build : `npm install && npm run build`
- Start : `npm run start`
- Ajouter un disk persistant monté sur le dossier de l'app et définir `DB_DIR`
