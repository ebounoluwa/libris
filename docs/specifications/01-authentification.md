# 🔐 Spécification — Authentification et sessions

[← Index des spécifications](./README.md) | [Étape suivante : livres →](./02-catalogue-livres.md)

---

## Objectif

Compléter le domaine `auth` pour permettre au personnel (`User`) de se connecter, de
vérifier son adresse email, de maintenir une session via JWT et de la révoquer.

### Déjà implémenté

- `POST /api/v1/auth/register` : création du compte (`LIBRARIAN` par défaut), hash argon2,
  unicité email, génération et envoi d'un code OTP `EMAIL_VERIFICATION`.
- `POST /api/v1/auth/verify-email` et `POST /api/v1/auth/resend-otp` : vérification et
  renvoi du code OTP.
- `POST /api/v1/auth/login`, `GET /api/v1/auth/me`, `POST /api/v1/auth/refresh` et
  `POST /api/v1/auth/logout` : sessions persistées `UserSession`, jetons JWT portant
  `sessionId`, profil protégé par la chaîne `authenticate` → `verifyUserExists` →
  `verifySession`, rafraîchissement de l'access token sans rotation du cookie et
  révocation de la session courante.
- `POST /api/v1/auth/change-password` : vérification du mot de passe actuel (argon2),
  refus d'un nouveau mot de passe identique, hachage argon2 du nouveau mot de passe,
  incrément de `User.tokenVersion` et révocation de toutes les sessions actives dans une
  transaction, effacement du cookie refresh.
- Mot de passe oublié : `POST /api/v1/auth/forgot-password` (réponse générique
  anti-énumération, invalidation des anciens OTP `PASSWORD_RESET` et reset tokens, envoi
  d'un code OTP par email), `POST /api/v1/auth/verify-reset-code` (vérification OTP puis
  émission d'un reset token opaque haché SHA-256, à usage unique et TTL court) et
  `POST /api/v1/auth/reset-password` (consommation du reset token, nouveau hash argon2,
  incrément de `User.tokenVersion`, révocation de toutes les sessions et effacement du
  cookie refresh dans une transaction).
- Valeur `error.data` exposée dans l'enveloppe d'erreur HTTP (`requiresNewCode` sur les
  blocages OTP/reset token).
- Middlewares `authenticate`, `authorize(...roles)`, `verifyUserExists` et
  `verifySession`.

### À implémenter

- Script de seed du premier compte `ADMIN`.
- Évolutions futures de session listées en fin de document (activité, appareils, purge,
  rotation du refresh token…).

---

## Évolution du modèle de données

| Élément                  | Changement                                                                                                                                                |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `User.emailVerified`     | Ajouter `emailVerified Boolean @default(false)` (migration Prisma dédiée).                                                                                |
| `User.tokenVersion`      | Déjà présent ; conservé pour une révocation globale future, plus incrémenté au `logout` simple.                                                           |
| `UserSession`            | Session persistée : `id`, `sessionIdHash @unique`, `userId` (cascade), `expiresAt`, `revokedAt`, `createdAt`.                                             |
| `OtpCode`                | Déjà présent (`purpose`, `attempts`, `expiresAt`, `consumedAt`) ; utilisé pour vérification et reset.                                                     |
| `PasswordResetToken`     | Jeton opaque post-vérification : `id`, `tokenHash @unique` (SHA-256), `userId` (cascade), `expiresAt`, `usedAt`, `createdAt`, index `userId`/`expiresAt`. |
| Contrainte d'unicité OTP | Aucune contrainte base ; règle applicative : un seul code actif non consommé par utilisateur et par `purpose`.                                            |

---

## Configuration

| Variable                                      | Défaut         | Rôle                                                                 |
| --------------------------------------------- | -------------- | -------------------------------------------------------------------- |
| `JWT_ACCESS_SECRET`                           | — (existant)   | Signature des access tokens (>= 32 caractères).                      |
| `JWT_REFRESH_SECRET`                          | — (existant)   | Signature des refresh tokens (>= 32 caractères).                     |
| `JWT_ACCESS_EXPIRES_IN`                       | `15m`          | Durée de vie de l'access token.                                      |
| `JWT_REFRESH_EXPIRES_IN`                      | `7d`           | Durée de vie du refresh token et du cookie.                          |
| `REFRESH_COOKIE_NAME`                         | `refreshToken` | Nom du cookie httpOnly contenant le refresh token.                   |
| `SESSION_EXPIRES_IN`                          | `12h`          | Durée de validité de la session persistée (`UserSession.expiresAt`). |
| `OTP_*`                                       | — (existant)   | Longueur, tentatives max et TTL des codes OTP.                       |
| `PASSWORD_RESET_TOKEN_TTL_MINUTES`            | `10`           | Durée de validité du reset token opaque (`PasswordResetToken`).      |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME` | —              | Variables lues uniquement par le script de seed (`npm run db:seed`). |

Le cookie refresh est posé avec : `httpOnly: true`, `secure` en production,
`sameSite: 'lax'` (passer à `'none'` + `secure` si le frontend est sur un autre site),
`path: '/api/v1/auth'`, `maxAge` aligné sur `JWT_REFRESH_EXPIRES_IN`.

---

## Contrat d'API

Toutes les réponses suivent l'enveloppe commune. Les routes publiques sont limitées par
un rate limiter (voir [transverse](./05-transverse-et-qualite.md)).

### 1. Vérifier l'adresse email

**POST** `/api/v1/auth/verify-email` — public

```json
{ "email": "ada@example.com", "code": "123456" }
```

| Champ | Validation                                   |
| ----- | -------------------------------------------- |
| email | email valide, normalisé trim/minuscule       |
| code  | chaîne numérique, longueur `OTP_CODE_LENGTH` |

**200 OK** : `data` = utilisateur public (`USER_PUBLIC_VIEW`, inclut `emailVerified: true`).

Règles :

1. Retrouver l'utilisateur par email ; s'il n'existe pas → `INVALID_OTP` (`400`).
2. Prendre le dernier code `EMAIL_VERIFICATION` non consommé (`consumedAt = null`).
3. Code absent, déjà consommé ou mauvais → incrémenter `attempts`, retourner `INVALID_OTP` (`400`).
4. `attempts >= OTP_MAX_ATTEMPTS` → `OTP_MAX_ATTEMPTS_REACHED` (`429`).
5. `expiresAt < now` → `OTP_EXPIRED` (`400`).
6. Succès (transaction) : `OtpCode.consumedAt = now`, `User.emailVerified = true`.

### 2. Renvoyer un code de vérification

**POST** `/api/v1/auth/resend-otp` — public

```json
{ "email": "ada@example.com" }
```

**200 OK** : message générique (« Si un compte non vérifié existe, un nouveau code a été
envoyé. »), sans révéler l'existence du compte.

Comportement : si l'utilisateur existe et n'est pas vérifié, marquer comme consommés les
anciens codes `EMAIL_VERIFICATION` non consommés, créer un nouveau code (haché, TTL
`OTP_TTL_MINUTES`) et l'envoyer par email. Le rate limit s'applique.

### 3. Connexion

**POST** `/api/v1/auth/login` — public

```json
{ "email": "ada@example.com", "password": "Motdepasse-solide1!" }
```

**200 OK** :

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Connexion réussie.",
  "data": {
    "accessToken": "<jwt>",
    "user": {
      "id": "…",
      "name": "Ada Lovelace",
      "email": "ada@example.com",
      "role": "LIBRARIAN",
      "emailVerified": true
    }
  }
}
```

- header `Set-Cookie: refreshToken=<jwt>; HttpOnly; Path=/api/v1/auth; …`.

Règles :

1. Email inconnu ou mot de passe incorrect → même erreur `INVALID_CREDENTIALS` (`401`),
   message identique (anti-énumération). Vérification du hash argon2 via `utils.verifyPassword`.
2. Email non vérifié → `EMAIL_NOT_VERIFIED` (`403`).
3. Création d'une session `UserSession` : `sessionId` UUID, `sessionIdHash` SHA-256,
   `expiresAt = now + SESSION_EXPIRES_IN` (défaut `12h`).
4. Génération access + refresh tokens via `utils.generateAuthTokens(user, sessionId)`
   (payload `{ userId, sessionId, tokenVersion, type }`).
5. Seul l'access token est renvoyé dans le corps ; le refresh token reste dans le cookie httpOnly.

### 4. Profil courant

**GET** `/api/v1/auth/me` — authentifié (`authenticate` → `verifyUserExists` → `verifySession`)

**200 OK** : `data` = utilisateur public (`USER_PUBLIC_VIEW`), chargé par
`verifyUserExists` avec `USER_SESSION_VIEW` puis exposé sans `tokenVersion`.

Règles : la session portée par le `sessionId` du jeton doit exister
(`SESSION_NOT_FOUND`), ne pas être expirée (`SESSION_EXPIRED`) ni révoquée
(`SESSION_REVOKED`).

### 5. Rafraîchir la session

**POST** `/api/v1/auth/refresh` — public (lit le cookie refresh)

Règles :

1. Cookie absent, signature ou type invalides → `UNAUTHORIZED` (`401`).
2. Charger l'utilisateur par `userId` ; absent → `UNAUTHORIZED` (`401`),
   `tokenVersion` différent → `TOKEN_VERSION_MISMATCH` (`401`).
3. Vérifier la session par le hash SHA-256 du `sessionId` : absente →
   `SESSION_NOT_FOUND` (`401`), expirée → `SESSION_EXPIRED` (`401`), révoquée →
   `SESSION_REVOKED` (`401`).
4. **Sans rotation** : émettre uniquement un nouvel access token avec le même `sessionId`
   et la même `tokenVersion` ; ne pas reposer le cookie ni prolonger `expiresAt`.
   `data` = `{ accessToken, user }`.

**200 OK** (même forme que `/login` sans `Set-Cookie`).

### 6. Déconnexion

**POST** `/api/v1/auth/logout` — access token valide ou cookie refresh valide

Règles : résoudre la session active depuis l'access token ou, à défaut, le cookie refresh
valide (utilisateur, `tokenVersion` et session contrôlés) ; renseigner `revokedAt` sur la
session courante uniquement ; ne pas incrémenter `User.tokenVersion` ; effacer le cookie
refresh (`Max-Age=0`). Les autres sessions de l'utilisateur restent actives.

**204 No Content**.

### 7. Changer le mot de passe _(implémenté)_

**POST** `/api/v1/auth/change-password` — authentifié (`authenticate` → `verifyUserExists`
→ `verifySession`)

```json
{
  "currentPassword": "Motdepasse-solide1!",
  "newPassword": "Nouveau-mot-de-passe1!"
}
```

Règles : vérifier `currentPassword` contre le hash argon2 (`INVALID_CURRENT_PASSWORD`
`400` sinon), refuser un `newPassword` identique (`PASSWORD_UNCHANGED` `400`), hacher le
nouveau mot de passe avec argon2 (mêmes règles de complexité qu'à l'inscription), puis
dans une transaction remplacer `User.passwordHash`, incrémenter `User.tokenVersion` et
révoquer toutes les sessions actives (`UserSession.revokedAt`). Effacer le cookie refresh.

**200 OK** : message de confirmation, `data: null` ; tous les jetons antérieurs sont
refusés (`TOKEN_VERSION_MISMATCH` `401`).

### 8. Mot de passe oublié _(implémenté)_

**POST** `/api/v1/auth/forgot-password` — public

```json
{ "email": "ada@example.com" }
```

**200 OK** : message générique (`data: null`) que l'email existe ou non (anti-énumération).
Si l'utilisateur existe : invalider les anciens OTP `PASSWORD_RESET` et les anciens reset
tokens actifs, générer un code OTP `PASSWORD_RESET` (argon2, TTL `OTP_TTL_MINUTES`) et
l'envoyer par email avec le template `passwordResetCode`. Aucun compte non vérifié n'est
modifié.

### 9. Vérifier le code de réinitialisation _(implémenté)_

**POST** `/api/v1/auth/verify-reset-code` — public

```json
{ "email": "ada@example.com", "code": "123456" }
```

Règles : mêmes contrôles OTP que `verify-email` sur le purpose `PASSWORD_RESET` (code
absent/consommé/incorrect → `INVALID_OTP` `400`, expiré → `OTP_EXPIRED` `400`,
tentatives maximales → `OTP_MAX_ATTEMPTS_REACHED` `429`). En cas de succès, consommer
l'OTP et créer dans une transaction un `PasswordResetToken` (aléatoire, stocké haché
SHA-256, TTL `PASSWORD_RESET_TOKEN_TTL_MINUTES`) en invalidant les anciens jetons.

**200 OK** : `data = { resetToken }` uniquement, sans exposer `expiresAt` ni
`expiresInMinutes`.

### 10. Réinitialiser le mot de passe _(implémenté)_

**POST** `/api/v1/auth/reset-password` — public

```json
{
  "resetToken": "<jeton opaque reçu de verify-reset-code>",
  "newPassword": "Nouveau-mot-de-passe1!"
}
```

Règles : retrouver le reset token par le hash SHA-256 de `resetToken`, vérifier son
existence, son expiration et son absence de `usedAt` (sinon
`INVALID_PASSWORD_RESET_TOKEN` `400`), hacher le nouveau mot de passe avec argon2 (mêmes
règles de complexité qu'à l'inscription), puis dans une transaction marquer le jeton
utilisé, remplacer `User.passwordHash`, incrémenter `User.tokenVersion` et révoquer toutes
les sessions actives. La transaction revérifie `expiresAt > revokedAt` pour empêcher
l'usage d'un jeton expirant pendant l'opération.

**200 OK** : message de confirmation, `data: null` ; le cookie refresh est effacé et tous
les jetons antérieurs sont refusés (`TOKEN_VERSION_MISMATCH` `401`).

---

## Middlewares d'authentification et d'autorisation

Fichiers : `src/middlewares/auth.middleware.js`, `src/middlewares/user.middleware.js` et
`src/middlewares/session.middleware.js` (exportés par `src/middlewares/index.js`).

| Middleware            | Comportement                                                                                                                                                                                                                                                                                 |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `authenticate`        | Lit `Authorization: Bearer <token>`, vérifie signature `JWT_ACCESS_SECRET`, champs requis (`userId`, `sessionId`, `tokenVersion`, `type`) et `type === 'access'` ; attache `req.user`. Vérification locale sans accès base. Sinon `TOKEN_INVALID_OR_EXPIRED` / `INVALID_TOKEN_TYPE` (`401`). |
| `verifyUserExists`    | Charge l'utilisateur (`USER_SESSION_VIEW`), vérifie son existence et `tokenVersion`, puis attache sa projection publique sans `tokenVersion` dans `req.currentUser`. Sinon `UNAUTHORIZED` / `TOKEN_VERSION_MISMATCH` (`401`).                                                                |
| `verifySession`       | Retrouve la session via `sessionIdHash` (SHA-256), vérifie existence, expiration et absence de `revokedAt`, puis attache `req.currentSession`. Sinon `SESSION_NOT_FOUND` / `SESSION_EXPIRED` / `SESSION_REVOKED` (`401`).                                                                    |
| `authorize(...roles)` | Après `verifyUserExists`, vérifie que `req.currentUser.role` appartient aux rôles autorisés ; sinon `FORBIDDEN` (`403`). Factory de middleware.                                                                                                                                              |

---

## Codes d'erreur du domaine `auth`

| Code                           | HTTP  | Cas                                                               |
| ------------------------------ | ----- | ----------------------------------------------------------------- |
| `EMAIL_ALREADY_EXISTS`         | `409` | Email déjà utilisé à l'inscription.                               |
| `INVALID_CREDENTIALS`          | `401` | Email inconnu ou mot de passe incorrect à la connexion.           |
| `INVALID_CURRENT_PASSWORD`     | `400` | Mot de passe actuel incorrect lors du changement de mot de passe. |
| `PASSWORD_UNCHANGED`           | `400` | Nouveau mot de passe identique à l'actuel.                        |
| `EMAIL_NOT_VERIFIED`           | `403` | Connexion refusée avant vérification de l'email.                  |
| `INVALID_OTP`                  | `400` | Code OTP absent, déjà consommé ou incorrect.                      |
| `OTP_EXPIRED`                  | `400` | Code OTP expiré.                                                  |
| `OTP_MAX_ATTEMPTS_REACHED`     | `429` | Nombre maximal de tentatives atteint.                             |
| `INVALID_PASSWORD_RESET_TOKEN` | `400` | Reset token absent, expiré, déjà utilisé ou invalide.             |
| `TOKEN_INVALID_OR_EXPIRED`     | `401` | Jeton absent, invalide, expiré ou incomplet.                      |
| `INVALID_TOKEN_TYPE`           | `401` | Type de jeton incorrect.                                          |
| `TOKEN_VERSION_MISMATCH`       | `401` | `tokenVersion` du jeton obsolète.                                 |
| `SESSION_NOT_FOUND`            | `401` | Session absente de la base.                                       |
| `SESSION_EXPIRED`              | `401` | Session expirée.                                                  |
| `SESSION_REVOKED`              | `401` | Session révoquée.                                                 |

Codes partagés utilisés : `VALIDATION_ERROR` (`400`), `UNAUTHORIZED` (`401`),
`FORBIDDEN` (`403`).

---

## Découpage en couches (fichiers à créer ou modifier)

| Couche       | Fichiers                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Prisma       | `prisma/schema.prisma` (+ migrations `UserSession`, `PasswordResetToken`), `prisma/seed.js` (à venir)                                                                                                                                                                                                                                                                                                                                                                                                         |
| Config       | `src/config/env.js` (`REFRESH_COOKIE_NAME`, `SESSION_EXPIRES_IN`), `.env.example`, `.env.test.example`                                                                                                                                                                                                                                                                                                                                                                                                        |
| Middlewares  | `src/middlewares/auth.middleware.js`, `src/middlewares/user.middleware.js`, `src/middlewares/session.middleware.js`, `src/middlewares/rateLimit.middleware.js`                                                                                                                                                                                                                                                                                                                                                |
| Validators   | `src/validators/auth.validator.js` (login, verifyEmail, resendOtp, changePassword, forgotPassword, verifyResetCode, resetPassword)                                                                                                                                                                                                                                                                                                                                                                            |
| Routes       | `src/routes/auth.routes.js`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Controllers  | `src/controllers/auth.controller.js`                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Services     | `src/services/auth.service.js`, `src/services/notifications/auth.notifier.js`                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Rules        | `src/rules/auth.rules.js` (`ensureEmailVerified`, `ensureOtpUsable`, `ensureOtpNotExpired`, `ensureSessionExists`, `ensureSessionIsValid`, `ensureCurrentPasswordMatches`, `ensurePasswordChanged`)                                                                                                                                                                                                                                                                                                           |
| Helpers      | `src/helpers/auth.helper.js` (connexion, vérification OTP, `createSession`, `issueSession`, `issueAccessToken`, `findActiveSession`, résolution logout, `preparePasswordChange`)                                                                                                                                                                                                                                                                                                                              |
| Builders     | `src/builders/user.builder.js` (`buildPasswordChangePayload`), `src/builders/session.builder.js` (`buildSessionData`, `buildSessionRevokedData`)                                                                                                                                                                                                                                                                                                                                                              |
| Repositories | `src/repositories/user.repository.js` (`findUserById`, `incrementTokenVersion`, `updateUserPasswordAndRevokeSessions`, `resetUserPasswordWithToken`), `src/repositories/userSession.repository.js` (`createUserSession`, `findSessionBySessionId`, `updateUserSession`), `src/repositories/otpCode.repository.js`, `src/repositories/passwordResetToken.repository.js` (`createPasswordResetToken`, `findPasswordResetTokenByHash`, `invalidatePasswordResetTokens`, `consumeOtpAndCreatePasswordResetToken`) |
| Views        | `src/views/user.view.js` (`USER_AUTH_VIEW`, `USER_SESSION_VIEW`, `USER_PUBLIC_VIEW` enrichie de `emailVerified`)                                                                                                                                                                                                                                                                                                                                                                                              |
| Utils        | `src/utils/password.util.js`, `src/utils/otp.util.js`, `src/utils/crypto.util.js` (`generateUuid`, `hashSha256`), `src/utils/jwt.util.js` (`sessionId`), `src/utils/cookie.util.js`, `src/utils/date.util.js` (`addDuration`)                                                                                                                                                                                                                                                                                 |
| Intégrations | `src/integrations/email/templates/auth/passwordResetCode.template.js`                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Erreurs      | `src/errors/codes/auth.error.codes.js`, `src/errors/domains/auth.errors.js`                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Dépendances  | `express-rate-limit`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Scripts      | `package.json` : `"db:seed": "node prisma/seed.js"`                                                                                                                                                                                                                                                                                                                                                                                                                                                           |

---

## Critères d'acceptation

- [x] Un compte non vérifié ne peut pas se connecter (`403 EMAIL_NOT_VERIFIED`).
- [x] `POST /verify-email` valide le code, marque l'utilisateur vérifié et consomme le code.
- [x] Un code expiré, faux ou trop tenté est refusé avec le bon code d'erreur.
- [x] `POST /login` crée une `UserSession`, renvoie un access token portant `sessionId` et
      pose un cookie refresh httpOnly.
- [x] `POST /refresh` vérifie l'utilisateur et la session puis émet uniquement un nouvel
      access token avec le même `sessionId`, sans rotation du cookie.
- [x] `POST /logout` révoque la session courante (jetons refusés en `401 SESSION_REVOKED`)
      et efface le cookie, sans révoquer les autres sessions.
- [x] `authenticate` protège les routes privées ; `verifyUserExists` et `verifySession`
      contrôlent utilisateur, `tokenVersion` et session ; `authorize` refuse les rôles non
      autorisés en `403`.
- [x] `GET /me` renvoie l'utilisateur sans champs sensibles.
- [x] `POST /change-password` vérifie le mot de passe actuel, refuse un mot de passe
      identique, remplace le hash (argon2), révoque toutes les sessions via `tokenVersion`
      et `revokedAt`, et efface le cookie refresh.
- [x] `POST /forgot-password` répond toujours `200 data: null` de façon générique,
      invalide les anciens OTP `PASSWORD_RESET` et reset tokens, et envoie un code OTP si
      le compte existe.
- [x] `POST /verify-reset-code` applique les contrôles OTP, consomme le code et émet un
      reset token opaque haché à usage unique sans exposer sa durée de vie.
- [x] `POST /reset-password` exige le reset token, remplace le hash argon2, incrémente
      `tokenVersion`, révoque toutes les sessions, consomme le jeton et efface le cookie.
- [x] Les blocages OTP/reset token exposent `data.requiresNewCode` adapté.
- [ ] Le seed crée un compte `ADMIN` vérifié, de façon idempotente.
- [x] Les routes publiques sensibles sont rate-limitées.

## Tests prévus

- **Unitaires** : schémas Joi, règles (`emailVerified`, `otpUsable`, `otpNotExpired`,
  `sessionExists`, `sessionValid`, `currentPasswordMatches`, `passwordChanged`,
  `passwordResetUserExists`, `passwordResetTokenUsable`, `passwordResetCompleted`), helpers
  OTP, session, changement de mot de passe et flux mot de passe oublié, builders
  user/session/reset token, middlewares `authenticate`/`authorize`/`verifyUserExists`/`verifySession`,
  utilitaires crypto/date/JWT, fabriques d'erreurs et propagation de `data`.
- **Intégration** : parcours inscription → vérification → connexion → `/me` → refresh →
  logout → changement de mot de passe ; flux complet `forgot-password` →
  `verify-reset-code` → `reset-password`, anti-énumération, invalidation des anciens
  OTP/reset tokens, expiration/usage unique/réutilisation, révocation des sessions et
  cookie ; vérification de la session en base, expiration et révocation, logout par access
  token ou cookie et isolation entre sessions ; révocation globale et invalidation des
  jetons après changement de mot de passe ; erreurs credentials/OTP ; repositories
  `UserSession`, `PasswordResetToken` et `User`.

## Évolutions futures laissées de côté

Le modèle de session actuel est volontairement allégé. Sont laissés pour des modifications
ultérieures :

- suivi d'activité (`lastActivityAt`), délai d'inactivité (`SESSION_INACTIVE_IN`) et
  révocation pour inactivité ;
- métadonnées appareil (`ipAddress`, `userAgent`), `revokedReason`, révocation par appareil
  ou au re-login ;
- purge des sessions expirées, rétention (`SESSION_RETENTION_DAYS`), jobs planifiés et
  arrêt gracieux ;
- rotation du refresh token et détection de réutilisation ;
- endpoints de gestion/liste des sessions (la révocation globale via `tokenVersion` est
  déjà utilisée par `change-password` et `reset-password`).

---

**Dernière mise à jour** : 24 décembre 2026
