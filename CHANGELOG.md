# 📝 Changelog — API Bibliothèque

Toutes les modifications notables de ce projet sont consignées dans ce fichier.

Le format s'inspire de [Keep a Changelog](https://keepachangelog.com/fr/1.1.0/) et le
versionnage suit [Semantic Versioning](https://semver.org/lang/fr/). Chaque version
publiée est identifiée par un tag Git `vX.Y.Z` et une GitHub Release. Le détail technique
de chaque tâche (fichiers, décisions, vérifications) est décrit dans la Pull Request
correspondante ; ce document présente l'impact par version.

## [Non publié]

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

- **[Sécurité]** Inscription : le mot de passe doit désormais contenir au moins 8
  caractères, dont une majuscule, une minuscule, un chiffre et un caractère spécial.
- **[Sécurité]** Paramètres Argon2 explicites et configurables via `ARGON2_MEMORY_COST`
  (défaut `65536`), `ARGON2_TIME_COST` (`3`), `ARGON2_PARALLELISM` (`4`) et
  `ARGON2_HASH_LENGTH` (`32`), utilisés pour hacher les mots de passe et les codes OTP.
- **[DB]** Table `UserSession` (`id`, `sessionIdHash @unique`, `userId`, `expiresAt`,
  `revokedAt`, `createdAt`) liée à `User` avec suppression en cascade, et migration Prisma
  dédiée.
- **[API]** Connexion : `POST /api/v1/auth/login` crée une session persistée (`sessionId`
  inclus dans les JWT), renvoie un access token et l'utilisateur public, et pose le
  refresh token dans un cookie `httpOnly` (`REFRESH_COOKIE_NAME`,
  `Path=/api/v1/auth`, `SameSite=Lax`, `Secure` en production) ; erreurs
  `INVALID_CREDENTIALS` (`401`) et `EMAIL_NOT_VERIFIED` (`403`).
- **[API]** Profil courant : `GET /api/v1/auth/me`, protégé par la chaîne
  `authenticate` → `verifyUserExists` → `verifySession`, vérifie l'utilisateur, sa
  `tokenVersion` et sa session active avant de renvoyer la projection publique.
- **[API]** Rafraîchissement : `POST /api/v1/auth/refresh` lit le cookie refresh, vérifie
  signature, type, utilisateur, `tokenVersion` et session persistée, puis émet uniquement
  un nouvel access token avec le même `sessionId` sans rotation ni nouveau cookie.
- **[API]** Déconnexion : `POST /api/v1/auth/logout` accepte un access token ou un cookie
  refresh valide, révoque la session courante (`revokedAt`) sans incrémenter
  `User.tokenVersion`, laisse les autres sessions actives et efface le cookie (`204`).
- **[Sécurité]** Session stockée sous forme de hash SHA-256, durée de vie
  `SESSION_EXPIRES_IN` (défaut `12h`), codes d'erreur `SESSION_NOT_FOUND`,
  `SESSION_EXPIRED` et `SESSION_REVOKED` (`401`).
- **[Sécurité]** Middlewares `authenticate` (Bearer access token, vérification
  `tokenVersion`) et `authorize(...roles)` (`403 FORBIDDEN`), primitives cookie/JWT et
  règle `ensureEmailVerified`.
- **[Seed]** Script `npm run db:seed` (`prisma/seed.js`) idempotent créant le premier
  compte `ADMIN` vérifié à partir de `ADMIN_EMAIL`, `ADMIN_PASSWORD` et `ADMIN_NAME`
  (défaut `Administrateur`).
- **[API]** Vérification de l'adresse email : `POST /api/v1/auth/verify-email` valide le
  code OTP `EMAIL_VERIFICATION`, consomme le code et marque l'utilisateur vérifié
  (`emailVerified: true`) ; erreurs `INVALID_OTP` (`400`), `OTP_EXPIRED` (`400`) et
  `OTP_MAX_ATTEMPTS_REACHED` (`429`).
- **[API]** Renvoi du code de vérification : `POST /api/v1/auth/resend-otp` invalide les
  anciens codes non consommés, émet et envoie un nouveau code pour un compte non vérifié,
  avec une réponse générique `200` anti-énumération.
- **[Sécurité]** Rate limiting par IP (`express-rate-limit`) sur les routes publiques
  d'authentification (`register`, `verify-email`, `resend-otp`) : configuration
  `RATE_LIMIT_WINDOW_MINUTES` (défaut `15`) et `RATE_LIMIT_AUTH_MAX` (défaut `10`),
  en-têtes `RateLimit`/`RateLimit-Policy`, réponse `429 TOO_MANY_REQUESTS`.
- **[DB]** Champ `User.emailVerified` (`Boolean`, défaut `false`) et migration Prisma dédiée.

### Modifié

- **[Interne]** Code des utils aligné sur le style d'ebulletin-backend : regroupement des
  fonctions crypto/password/argon2 dans `crypto.util.js`, utilisation de la lib `ms` pour
  le parsing de durées, ajout de `formatDateFR`, `getExpirationDate`, `getDurationInMs`,
  `getDateBeforeDuration`, renommages `hashSha256` → `hashInSha`, `hash` → `hashPassword`,
  `verify` → `verifyPassword`, suppression de `password.util.js` et `argon2.util.js`.
- **[Interne]** Refactors auth : middleware `authenticate` autonome, règles renommées
  `ensure*`, helpers redondants supprimés et erreurs JWT spécifiques
  (`TOKEN_INVALID_OR_EXPIRED`, `INVALID_TOKEN_TYPE`, `TOKEN_VERSION_MISMATCH`).
- **[API]** Déconnexion : `POST /api/v1/auth/logout` accepte de nouveau un access token
  valide ou un cookie refresh valide (`204`), conformément à la documentation.
- **[API]** Vérification de l'adresse email : un email inconnu renvoie désormais
  `401 UNAUTHORIZED` avec le message explicite `Utilisateur introuvable.` au lieu de
  `400 INVALID_OTP`.
- **[API]** La projection publique `User` inclut désormais le champ `emailVerified`.
- **[Docs]** Documentation auth complétée (connexion, profil courant, rafraîchissement,
  déconnexion, cookies/JWT, erreurs, seed), conventions API, validation, implémentation
  des erreurs, tests, index et README actualisés.
- **[Docs]** Documentation des sessions persistées : modèle `UserSession`, `sessionId`
  dans les JWT, refresh sans rotation, révocation ciblée au logout, nouvelles erreurs et
  évolutions futures laissées de côté (activité, appareils, purge, rotation, révocation
  globale).
- **[Sécurité]** Mise à jour des dépendances transitives (`glob`, `minimatch`, `effect`)
  via les overrides npm pour corriger les vulnérabilités signalées par Dependabot et
  `npm audit`.
- **[Docs]** Documentation auth complétée (vérification d'email, renvoi de code, rate
  limiting), référence des erreurs, validation, tests et README actualisés.

## [0.2.0] - 2026-12-21

### Ajouté

- **[Email]** Intégration email indépendante du fournisseur : configuration `EMAIL_*` validée,
  providers SMTP (Nodemailer) et Brevo (API HTTP), mailer avec fake provider de test, layout et
  template HTML du code de vérification.
- **[Email]** Notifier `notifyEmailVerificationCode` : choix du destinataire, du sujet et du
  template, branché dans l'inscription.
- **[API]** Inscription : génération et persistance d'un code `EMAIL_VERIFICATION` haché avec
  argon2 (TTL `OTP_TTL_MINUTES`), puis envoi du code par email ; réponse `201` inchangée.

### Modifié

- **[Docs]** Ajout des spécifications fonctionnelles du MVP par fonctionnalité
  (`docs/specifications/` : authentification, catalogue des livres, membres, prêts et
  socle transverse), avec endpoints cibles, règles métier, codes d'erreur et découpage
  en couches.
- **[Interne]** Calcul d'expiration des codes OTP délégué à un utilitaire de dates générique
  (`utils.addMinutes`), réutilisable par les autres domaines.
- **[Docs]** Protocole IA ([docs/internal/ai-update-protocol.md](docs/internal/ai-update-protocol.md))
  aligné sur celui de `ma_caisse_backend` : workflow Git et intégration locale `develop → staging → main`
  soumise à confirmation, convention de commits, règles du changelog, SemVer et tags, checklist de
  release et règle d'organisation de `docs/`.
- **[Docs]** `CHANGELOG.md` migré au format Keep a Changelog (`[Non publié]`, versions datées,
  liens de comparaison).
- **[Docs]** Index `docs/README.md` : ajout du dossier transverse `internal` dans la table des
  matières et les statistiques ; lien vers le protocole ajouté dans le `README.md` racine.
- **[Docs]** Note d'implémentation email
  ([docs/email/implementation-email-layered-backend.md](docs/email/implementation-email-layered-backend.md))
  et liens depuis les index ; variables `EMAIL_*` documentées dans `.env.example` et
  `.env.test.example` ; documentation auth mise à jour (envoi du code à l'inscription).
- **[Tests]** Suite scindée en projets Jest `unit` (environnement factice sans base ni
  `.env.test`) et `integration` (HTTP + base réelle), scripts `test:unit`,
  `test:unit:watch` et `test:integration`, smoke tests déplacés dans
  `tests/integration/app.routes.test.js` et `tests/README.md` actualisé.
- **[Docs]** Documentation auth et README corrigés (variables `JWT_ACCESS_SECRET` et
  `JWT_REFRESH_SECRET`, dates et état réel du dépôt) ; ajout du guide générique
  d'intégration Jest et de sa note d'implémentation dans `docs/testing/`, avec mise à jour
  des index, de l'architecture et du protocole.

## [0.1.0] - 2026-12-14

### Ajouté

- **[API]** Inscription du personnel : `POST /api/v1/auth/register` — création d'un compte `User`.
- **[Validation]** Validation Joi : `name` (2–100), `email` (normalisé), `password` (min 8).
- **[API]** Réponse `201` avec projection publique (sans `passwordHash`).
- **[Sécurité]** Hash **argon2** (`password.util.js`), unicité de l'email (contrainte `@unique` +
  règle applicative), rôle `LIBRARIAN` par défaut.
- **[Architecture]** Socle en couches : routes, middlewares, controllers, services, repositories,
  rules, helpers, builders, validators, views ; barrels par couche (imports via les barrels) ;
  configuration validée avec Joi ; gestion centralisée des erreurs ; Prettier pour le formatage.
- **[Docs]** Guides transverses : gestion centralisée des erreurs, intégration Prettier, validation
  des données ; notes d'implémentation du projet (erreurs et Prettier) ; guide générique
  d'intégration email.
- **[Docs]** Documentation API par domaine (`docs/api/auth/` : index, `GUIDE.md`, section
  `01-authentication.md` et annexes `99-annexes.md`).
- **[Tooling]** Prettier aligné sur le standard des projets (`printWidth` 120, overrides
  JSON/MD/YAML/CFF), `.editorconfig`, **husky** + **lint-staged** (formatage des fichiers stagés
  avant chaque commit), scripts `format` et `format:check` étendus à tout le dépôt.

### Modifié

- **[Docs]** Réorganisation de la documentation : dossiers thématiques `docs/email/`,
  `docs/errors/`, `docs/tooling/` et `docs/validation/` ; renommage de
  `docs/architecture/ARCHITECTURE.md` en `docs/architecture/architecture-projet.md` ; dossier
  `docs/api/` dédié à la documentation par domaine ; déplacement du changelog à la racine du dépôt
  (`CHANGELOG.md`).

### Supprimé

- **[Docs]** Dossiers `docs/guides/`, `docs/implementation/`, `docs/domains/` et `docs/reference/`
  remplacés par la nouvelle organisation (`docs/api/conventions.md`,
  `docs/errors/reference-erreurs.md`).

[non publié]: https://github.com/ebounoluwa/layered-backend-architecture/compare/v0.5.0...HEAD
[0.5.0]: https://github.com/ebounoluwa/layered-backend-architecture/compare/v0.4.0...v0.5.0
[0.4.0]: https://github.com/ebounoluwa/layered-backend-architecture/compare/v0.3.0...v0.4.0
[0.3.0]: https://github.com/ebounoluwa/layered-backend-architecture/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/ebounoluwa/layered-backend-architecture/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/ebounoluwa/layered-backend-architecture/releases/tag/v0.1.0
