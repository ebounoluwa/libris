# 🛠️ Spécification — Socle transverse et qualité

[← Prêts](./04-prets.md) | [Index des spécifications](./README.md)

---

## Objectif

Regrouper les éléments transverses nécessaires au MVP, appliqués progressivement au fil
des étapes 1 à 4 : configuration, schéma Prisma, conventions de pagination, sécurité,
erreurs partagées, seed, tests et documentation.

---

## 1. Variables d'environnement à ajouter

À ajouter dans `src/config/env.js` (validation Joi) et documenter dans `.env.example` et
`.env.test.example`.

| Variable                     | Validation Joi                              | Défaut           | Introduit à l'étape |
| ---------------------------- | ------------------------------------------- | ---------------- | ------------------- |
| `REFRESH_COOKIE_NAME`        | string non vide                             | `refreshToken`   | 1 — Auth            |
| `SESSION_EXPIRES_IN`         | durée (`12h`, `1d`…)                        | `12h`            | 1 — Auth            |
| `LOAN_DURATION_DAYS`         | entier 1–90                                 | `14`             | 4 — Prêts           |
| `LOAN_MAX_ACTIVE_PER_MEMBER` | entier 1–20                                 | `3`              | 4 — Prêts           |
| `FINE_PER_DAY`               | nombre ≥ 0 (2 décimales)                    | `0.50`           | 4 — Prêts           |
| `ADMIN_EMAIL`                | string email (seed uniquement)              | —                | 1 — Auth            |
| `ADMIN_PASSWORD`             | string min 8 + complexité (seed uniquement) | —                | 1 — Auth            |
| `ADMIN_NAME`                 | string 2–100 (seed uniquement)              | `Administrateur` | 1 — Auth            |

> Les variables `ADMIN_*` sont lues par `prisma/seed.js` (pas par `src/config/env.js`)
> afin de ne pas bloquer le démarrage de l'application si elles sont absentes.

---

## 2. Évolutions du schéma Prisma

| Étape | Changement                                                                                                                                         |
| ----- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1     | `User.emailVerified Boolean @default(false)` + migration dédiée ; table `UserSession` (session hashée, expiration, révocation) + migration dédiée. |
| 4     | _(Optionnel, performance)_ index composite `Loan(memberId, status)` et `OtpCode(userId, purpose)` ; à créer par migration si retenu.               |

Rappels : les identifiants restent des UUID générés par la base (`gen_random_uuid()`), les
montants restent des `Decimal(10, 2)`, et les suppressions sont encadrées par les règles
applicatives (`BOOK_HAS_LOANS`, `MEMBER_HAS_LOANS`) plutôt que par des cascades.

---

## 3. Conventions de pagination, recherche et tri

Applicables à toutes les listes (`books`, `members`, `loans`) :

| Aspect       | Convention                                                               |
| ------------ | ------------------------------------------------------------------------ |
| Paramètres   | `page` (entier ≥ 1, défaut `1`), `limit` (entier 1–100, défaut `20`)     |
| Recherche    | `search` (string, trim, insensible à la casse via `mode: 'insensitive'`) |
| Réponse      | `data = { items, meta: { page, limit, total, totalPages } }`             |
| `totalPages` | `Math.ceil(total / limit)` (0 si `total = 0`)                            |
| Tri          | Défini par domaine, stable ; paramètre `sort` hors périmètre MVP         |
| Requêtes     | `findMany` + `count` partagent le même `where` (dans le repository)      |

Un helper transverse `src/helpers/pagination.helper.js` normalise `page`/`limit` et
construit `meta` ; les repositories reçoivent `skip`/`take`/filtres déjà calculés.

---

## 4. Sécurité

- **Rate limiting** : ajouter la dépendance `express-rate-limit` et un middleware
  `src/middlewares/rateLimit.middleware.js`, appliqué aux routes publiques sensibles
  (`/auth/login`, `/auth/register`, `/auth/verify-email`, `/auth/resend-otp`,
  `/auth/change-password`, `/auth/forgot-password`, `/auth/verify-reset-code`,
  `/auth/reset-password`, `/auth/refresh`). Limite indicative :
  10 requêtes / 15 min / IP sur `login` et les OTP ; réponse `429` au format d'erreur commun
  (code `TOO_MANY_REQUESTS` à ajouter aux codes partagés).
- **Autorisation** : toutes les routes `books`, `members`, `loans` sont protégées par
  `authenticate` puis `authorize('ADMIN', 'LIBRARIAN')`.
- **Cookies** : refresh token uniquement en cookie `httpOnly` (+ `secure` en production),
  jamais exposé dans le corps des réponses ni journalisé.
- **Anti-énumération** : `login` renvoie toujours `INVALID_CREDENTIALS` ; `resend-otp` et
  `forgot-password` renvoient toujours une réponse générique `200`.

---

## 5. Codes d'erreur — synthèse prévisionnelle

| Domaine  | Codes                                                                                                                                                                                                                                                                                                                                                                        |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Partagés | `TOO_MANY_REQUESTS` (`429`) _(à ajouter à `common.error.codes.js` et à la référence)_                                                                                                                                                                                                                                                                                        |
| Auth     | `INVALID_CREDENTIALS` (`401`), `EMAIL_NOT_VERIFIED` (`403`), `INVALID_OTP` (`400`), `OTP_EXPIRED` (`400`), `OTP_MAX_ATTEMPTS_REACHED` (`429`), `INVALID_PASSWORD_RESET_TOKEN` (`400`), `TOKEN_INVALID_OR_EXPIRED` (`401`), `INVALID_TOKEN_TYPE` (`401`), `TOKEN_VERSION_MISMATCH` (`401`), `SESSION_NOT_FOUND` (`401`), `SESSION_EXPIRED` (`401`), `SESSION_REVOKED` (`401`) |
| Books    | `BOOK_NOT_FOUND` (`404`), `BOOK_ISBN_ALREADY_EXISTS` (`409`), `BOOK_COPIES_BELOW_LOANED` (`409`), `BOOK_HAS_LOANS` (`409`), `BOOK_UNAVAILABLE` (`409`)                                                                                                                                                                                                                       |
| Members  | `MEMBER_NOT_FOUND` (`404`), `MEMBER_EMAIL_ALREADY_EXISTS` (`409`), `MEMBER_SUSPENDED` (`409`), `MEMBER_HAS_LOANS` (`409`)                                                                                                                                                                                                                                                    |
| Loans    | `LOAN_NOT_FOUND` (`404`), `LOAN_ALREADY_RETURNED` (`409`), `LOAN_ALREADY_ACTIVE` (`409`), `LOAN_QUOTA_EXCEEDED` (`409`)                                                                                                                                                                                                                                                      |

Chaque ajout de code implique la mise à jour de :
`src/errors/codes/<domaine>.error.codes.js`, `src/errors/codes/index.js`,
`src/errors/domains/<domaine>.errors.js`, `src/errors/domains/index.js`, et de la
documentation des erreurs (`docs/errors/reference-erreurs.md`,
`docs/errors/implementation-erreurs-layered-backend.md`,
`docs/api/<domaine>/99-annexes.md`).

---

## 6. Seed du premier administrateur

- Fichier : `prisma/seed.js`.
- Script npm : `"db:seed": "node prisma/seed.js"`.
- Comportement idempotent :
  1. Valider `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME` (valeurs par défaut sinon).
  2. Si un utilisateur avec cet email existe déjà, ne rien modifier et terminer.
  3. Sinon créer un `User` avec `role = ADMIN`, `emailVerified = true`, mot de passe haché
     avec argon2 (même utilitaire que l'inscription).
- Le seed utilise `lib/prisma` et les utilitaires existants ; il ne passe pas par les routes.

---

## 7. Stratégie de tests

| Type            | Contenu attendu par domaine                                                                                                                                  |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Unitaires**   | Validators Joi (cas valides/invalides), rules pures, helpers (calculs, préparations), builders, middlewares, fabriques d'erreurs. Aucune base, aucun réseau. |
| **Intégration** | Routes HTTP via Supertest + base PostgreSQL de test : parcours nominaux, cas d'erreur, codes HTTP et codes métier, effets en base (stock, statuts, tokens).  |

- Respecter la séparation Jest existante (`npm run test:unit`, `npm run test:integration`,
  `npm test`, seuil de couverture global 70 %).
- Chaque domaine livré ajoute ses tests unitaires et d'intégration dans le même commit que
  l'implémentation (ou une tâche dédiée sur la même branche).
- Les tests d'intégration nettoient les tables concernées avant/après chaque scénario.

---

## 8. Documentation par étape (protocole IA)

Pour chaque domaine implémenté, appliquer la checklist de
[`docs/internal/ai-update-protocol.md`](../internal/ai-update-protocol.md) :

- `docs/api/<domaine>/README.md`, `GUIDE.md`, `NN-<section>.md`, `99-annexes.md`.
- `docs/api/README.md` (index des domaines + statistiques).
- `docs/errors/reference-erreurs.md` et `docs/errors/implementation-erreurs-layered-backend.md`.
- `docs/api/conventions.md` si de nouvelles conventions (cookie, pagination) sont exposées.
- `docs/validation/validation-donnees.md` si un validator est ajouté.
- `docs/README.md` (table des matières, statistiques, date).
- `CHANGELOG.md` sous `## [Non publié]`.
- `README.md` racine (statut du projet) à la fin d'une étape.

---

## 9. Definition of Done d'une étape

- [ ] Code implémenté dans les bonnes couches, sans violation du sens des dépendances.
- [ ] Variables d'environnement ajoutées et documentées (`.env.example`, `.env.test.example`).
- [ ] Migration Prisma créée si le schéma change.
- [ ] Tests unitaires et d'intégration ajoutés et verts (`npm test`).
- [ ] Formatage vérifié (`npm run format:check`).
- [ ] Documentation API du domaine mise à jour, seules les fonctionnalités implémentées étant décrites.
- [ ] `CHANGELOG.md` mis à jour sous `## [Non publié]`.
- [ ] Travail réalisé sur une branche dédiée depuis `develop`, commits conventionnels, branche poussée.
- [ ] Intégration (`develop → staging → main`) non déclenchée sans confirmation explicite.

---

**Dernière mise à jour** : 22 décembre 2026
