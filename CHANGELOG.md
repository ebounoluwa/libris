# 📝 Changelog — API Bibliothèque

Toutes les modifications notables de ce projet sont consignées dans ce fichier.

Le format s'inspire de [Keep a Changelog](https://keepachangelog.com/fr/1.1.0/) et le
versionnage suit [Semantic Versioning](https://semver.org/lang/fr/). Chaque version
publiée est identifiée par un tag Git `vX.Y.Z` et une GitHub Release. Le détail technique
de chaque tâche (fichiers, décisions, vérifications) est décrit dans la Pull Request
correspondante ; ce document présente l'impact par version.

L'historique des versions publiées commence à `0.2.0`, première version taguée et publiée ;
les évolutions antérieures correspondent à l'initialisation du projet.

## [Non publié]

## [0.7.3] - 2026-12-30

### Modifié

- **[Docs]** Protocole IA complété pour vérifier et lire d'éventuels fichiers locaux ignorés préfixés `AI_` dans `docs/internal/`, avec priorité de leurs règles en cas de divergence.

## [0.7.2] - 2026-12-30

### Corrigé

- **[Sécurité]** Mise à jour de `minimatch` (11.0.31) et de `@isaacs/nonrecursive-glob-match` (1.1.14) pour corriger une vulnérabilité de déni de service CPU (GHSA-p9q2-3w37-w9wr).

## [0.7.1] - 2026-12-30

### Corrigé

- **[Outil]** Version de `package-lock.json` synchronisée avec `package.json` afin d'éviter une modification locale après `npm install`.

## [0.7.0] - 2026-12-24

### Ajouté

- **[API]** Mot de passe oublié et réinitialisation en trois étapes :
  `POST /api/v1/auth/forgot-password` (réponse générique anti-énumération, invalidation des
  anciens OTP `PASSWORD_RESET` et reset tokens, envoi d'un code OTP par email),
  `POST /api/v1/auth/verify-reset-code` (vérification OTP puis émission d'un reset token
  opaque haché SHA-256 à usage unique, sans exposer sa durée de vie) et
  `POST /api/v1/auth/reset-password` (nouveau mot de passe argon2, incrément de
  `tokenVersion`, révocation de toutes les sessions et effacement du cookie refresh dans
  une transaction).
- **[API]** Les erreurs OTP et reset token exposent `data.requiresNewCode` (`true` pour
  expiration/consommation/tentatives épuisées/jeton invalide, `false` pour un code
  incorrect avec tentatives restantes) ; l'enveloppe d'erreur HTTP relaie désormais
  `error.data` sans ajouter de champ `errorCode` global.
- **[API]** Changement de mot de passe authentifié : `POST /api/v1/auth/change-password`
  vérifie le mot de passe actuel, remplace le hash argon2 du nouveau mot de passe et
  révoque toutes les sessions actives de l'utilisateur (`tokenVersion` incrémentée et
  cookie refresh effacé).

## [0.6.0] - 2026-12-24

### Ajouté

- **[API]** Gestion des prêts : `POST /api/v1/loans`, `POST /api/v1/loans/:id/return`,
  `GET /api/v1/loans` (filtres `status`, `memberId`, `bookId`, pagination),
  `GET /api/v1/loans/:id` et `GET /api/v1/members/:id/loans`, protégés par
  authentification et rôle `ADMIN` ou `LIBRARIAN` ; décrément atomique du stock à
  l'emprunt, retour avec réincrément du stock et calcul d'amende au jour de retard
  entamé, refus des doublons, quotas, membres suspendus et livres indisponibles.
- **[Outil]** Script `npm run loans:mark-overdue` pour basculer les prêts `ACTIVE` échus
  en `OVERDUE`.

## [0.5.0] - 2026-12-23

### Ajouté

- **[API]** Gestion des membres : `GET /api/v1/members` (liste paginée, recherche
  insensible à la casse sur nom et email, filtre `status`), `GET /api/v1/members/:id`,
  `POST /api/v1/members`, `PATCH /api/v1/members/:id`,
  `PATCH /api/v1/members/:id/status` et `DELETE /api/v1/members/:id`, protégés par
  authentification et rôle `ADMIN` ou `LIBRARIAN` ; email normalisé et unique, statut
  `ACTIVE` ou `SUSPENDED`, suppression refusée si un prêt référence le membre.

## [0.4.0] - 2026-12-23

### Ajouté

- **[API]** Catalogue des livres : `GET /api/v1/books` (liste paginée, recherche
  insensible à la casse sur titre, auteur et ISBN, filtre `available`),
  `GET /api/v1/books/:id`, `POST /api/v1/books`, `PATCH /api/v1/books/:id` et
  `DELETE /api/v1/books/:id`, protégés par authentification et rôle `ADMIN` ou
  `LIBRARIAN` ; ISBN normalisé et unique, cohérence des exemplaires avec les prêts en
  cours, suppression refusée si un prêt référence le livre.

## [0.3.0] - 2026-12-22

### Ajouté

- **[API]** Authentification complète : connexion et sessions persistées (refresh token en
  cookie `httpOnly`), profil courant, rafraîchissement, déconnexion, vérification d'email
  par code OTP et renvoi du code.
- **[Sécurité]** Sessions actives contrôlées et révocables, mot de passe renforcé,
  paramètres Argon2 configurables, rate limiting des routes publiques et mise à jour des
  dépendances vulnérables.
- **[DB]** Table `UserSession`, champ `User.emailVerified`, migrations Prisma et script de
  seed du compte administrateur.

## [0.2.0] - 2026-12-21

### Ajouté

- **[Email]** Intégration email interchangeable (SMTP, Brevo, fake en test) et envoi du
  code de vérification à l'inscription.
- **[Tests]** Séparation des suites Jest unitaires et d'intégration (`npm run test:unit`,
  `npm run test:integration`).
- **[Docs]** Spécifications fonctionnelles du MVP et protocole de contribution.

[non publié]: https://github.com/ebounoluwa/layered-backend-architecture/compare/v0.7.3...HEAD
[0.7.3]: https://github.com/ebounoluwa/layered-backend-architecture/compare/v0.7.2...v0.7.3
[0.7.2]: https://github.com/ebounoluwa/layered-backend-architecture/compare/v0.7.1...v0.7.2
[0.7.1]: https://github.com/ebounoluwa/layered-backend-architecture/compare/v0.7.0...v0.7.1
[0.7.0]: https://github.com/ebounoluwa/layered-backend-architecture/compare/v0.6.0...v0.7.0
[0.6.0]: https://github.com/ebounoluwa/layered-backend-architecture/compare/v0.5.0...v0.6.0
[0.5.0]: https://github.com/ebounoluwa/layered-backend-architecture/compare/v0.4.0...v0.5.0
[0.4.0]: https://github.com/ebounoluwa/layered-backend-architecture/compare/v0.3.0...v0.4.0
[0.3.0]: https://github.com/ebounoluwa/layered-backend-architecture/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/ebounoluwa/layered-backend-architecture/releases/tag/v0.2.0
