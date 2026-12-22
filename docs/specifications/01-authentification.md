# 🔐 Spécification — Authentification et sessions

[← Index des spécifications](./README.md) | [Étape suivante : livres →](./02-catalogue-livres.md)

---

## Objectif

Compléter le domaine `auth` pour permettre au personnel (`User`) de se connecter, de
vérifier son adresse email, de maintenir une session via JWT et de la révoquer.

### Déjà implémenté

- `POST /api/v1/auth/register` : création du compte (`LIBRARIAN` par défaut), hash argon2,
  unicité email, génération et envoi d'un code OTP `EMAIL_VERIFICATION`.

### À implémenter

- Middleware d'authentification et d'autorisation par rôle.
- Vérification d'email, renvoi de code, connexion, rafraîchissement, déconnexion,
  profil courant.
- Réinitialisation du mot de passe (phase complémentaire, non bloquante pour la suite).
- Script de seed du premier compte `ADMIN`.

---

## Évolution du modèle de données

| Élément                  | Changement                                                                                                     |
| ------------------------ | -------------------------------------------------------------------------------------------------------------- |
| `User.emailVerified`     | Ajouter `emailVerified Boolean @default(false)` (migration Prisma dédiée).                                     |
| `User.tokenVersion`      | Déjà présent ; incrémenté pour révoquer toutes les sessions.                                                   |
| `OtpCode`                | Déjà présent (`purpose`, `attempts`, `expiresAt`, `consumedAt`) ; utilisé pour vérification et reset.          |
| Contrainte d'unicité OTP | Aucune contrainte base ; règle applicative : un seul code actif non consommé par utilisateur et par `purpose`. |

---

## Configuration

| Variable                                      | Défaut         | Rôle                                                                 |
| --------------------------------------------- | -------------- | -------------------------------------------------------------------- |
| `JWT_ACCESS_SECRET`                           | — (existant)   | Signature des access tokens (>= 32 caractères).                      |
| `JWT_REFRESH_SECRET`                          | — (existant)   | Signature des refresh tokens (>= 32 caractères).                     |
| `JWT_ACCESS_EXPIRES_IN`                       | `15m`          | Durée de vie de l'access token.                                      |
| `JWT_REFRESH_EXPIRES_IN`                      | `7d`           | Durée de vie du refresh token et du cookie.                          |
| `REFRESH_COOKIE_NAME`                         | `refreshToken` | Nom du cookie httpOnly contenant le refresh token.                   |
| `OTP_*`                                       | — (existant)   | Longueur, tentatives max et TTL des codes OTP.                       |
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
3. Génération access + refresh tokens via `utils.generateAuthTokens(user)` (payload
   `{ userId, tokenVersion, type }`).
4. Seul l'access token est renvoyé dans le corps ; le refresh token reste dans le cookie httpOnly.

### 4. Profil courant

**GET** `/api/v1/auth/me` — authentifié (`authenticate`)

**200 OK** : `data` = utilisateur public (`USER_PUBLIC_VIEW`).

### 5. Rafraîchir la session

**POST** `/api/v1/auth/refresh` — public (lit le cookie refresh)

Règles :

1. Cookie absent → `UNAUTHORIZED` (`401`).
2. Vérifier la signature avec `JWT_REFRESH_SECRET` et `type === 'refresh'` → sinon `UNAUTHORIZED`.
3. Charger l'utilisateur par `userId` ; absent ou `tokenVersion` différent → `UNAUTHORIZED`
   (session révoquée).
4. **Rotation** : émettre une nouvelle paire access + refresh et reposer le cookie.
   `data` = `{ accessToken, user }`.

**200 OK** (même forme que `/login` sans message identique exigé).

### 6. Déconnexion

**POST** `/api/v1/auth/logout` — authentifié (`authenticate`) ou cookie refresh valide

Règles : incrémenter `User.tokenVersion` (invalide tous les tokens émis), effacer le cookie
refresh (`Max-Age=0`).

**204 No Content**.

### 7. Mot de passe oublié _(phase complémentaire)_

**POST** `/api/v1/auth/forgot-password` — public

```json
{ "email": "ada@example.com" }
```

**200 OK** : message générique (anti-énumération). Si l'utilisateur existe : créer un code
OTP `PASSWORD_RESET` et l'envoyer par email (nouveau template `passwordResetCode` et
notifier dédié).

### 8. Réinitialiser le mot de passe _(phase complémentaire)_

**POST** `/api/v1/auth/reset-password` — public

```json
{
  "email": "ada@example.com",
  "code": "123456",
  "newPassword": "Nouveau-mot-de-passe1!"
}
```

Règles : mêmes contrôles OTP que `verify-email` (sur le purpose `PASSWORD_RESET`),
consommation du code, hash argon2 du nouveau mot de passe (mêmes règles de complexité
qu'à l'inscription), incrément de
`tokenVersion` (déconnexion de toutes les sessions).

**200 OK** : message de confirmation, `data: null`.

---

## Middlewares d'authentification et d'autorisation

Fichier : `src/middlewares/auth.middleware.js` (exporté par `src/middlewares/index.js`).

| Middleware            | Comportement                                                                                                                                                                                                                      |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `authenticate`        | Lit `Authorization: Bearer <token>`, vérifie signature `JWT_ACCESS_SECRET`, `type === 'access'`, charge l'utilisateur, compare `tokenVersion` ; attache `req.user` (id, email, role, tokenVersion). Sinon `UNAUTHORIZED` (`401`). |
| `authorize(...roles)` | Après `authenticate`, vérifie que `req.user.role` appartient aux rôles autorisés ; sinon `FORBIDDEN` (`403`). Factory de middleware.                                                                                              |

---

## Codes d'erreur à ajouter (domaine `auth`)

| Code                       | HTTP  | Cas                                                     |
| -------------------------- | ----- | ------------------------------------------------------- |
| `INVALID_CREDENTIALS`      | `401` | Email inconnu ou mot de passe incorrect à la connexion. |
| `EMAIL_NOT_VERIFIED`       | `403` | Connexion refusée avant vérification de l'email.        |
| `INVALID_OTP`              | `400` | Code OTP absent, déjà consommé ou incorrect.            |
| `OTP_EXPIRED`              | `400` | Code OTP expiré.                                        |
| `OTP_MAX_ATTEMPTS_REACHED` | `429` | Nombre maximal de tentatives atteint.                   |

Codes partagés utilisés : `VALIDATION_ERROR` (`400`), `UNAUTHORIZED` (`401`),
`FORBIDDEN` (`403`).

---

## Découpage en couches (fichiers à créer ou modifier)

| Couche       | Fichiers                                                                                                                                                                                                           |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Prisma       | `prisma/schema.prisma` (+ migration `emailVerified`), `prisma/seed.js`                                                                                                                                             |
| Config       | `src/config/env.js` (`REFRESH_COOKIE_NAME`), `.env.example`, `.env.test.example`                                                                                                                                   |
| Middlewares  | `src/middlewares/auth.middleware.js`, `src/middlewares/rateLimit.middleware.js`                                                                                                                                    |
| Validators   | `src/validators/auth.validator.js` (login, verifyEmail, resendOtp, forgotPassword, resetPassword)                                                                                                                  |
| Routes       | `src/routes/auth.routes.js`                                                                                                                                                                                        |
| Controllers  | `src/controllers/auth.controller.js`                                                                                                                                                                               |
| Services     | `src/services/auth.service.js`, `src/services/notifications/auth.notifier.js`                                                                                                                                      |
| Rules        | `src/rules/auth.emailVerified.rule.js`, `auth.otpUsable.rule.js`, `auth.otpNotExpired.rule.js`                                                                                                                     |
| Helpers      | `src/helpers/auth.helper.js` (connexion, vérification OTP, émission de session, création OTP reset)                                                                                                                |
| Builders     | `src/builders/user.builder.js` (payload mise à jour `emailVerified`, `tokenVersion`, mot de passe)                                                                                                                 |
| Repositories | `src/repositories/user.repository.js` (`findUserById`, `updateUser`, `incrementTokenVersion`), `otpCode.repository.js` (`findLatestActiveOtpCode`, `incrementOtpAttempts`, `consumeOtpCode`, `invalidateOtpCodes`) |
| Views        | `src/views/user.view.js` (`USER_AUTH_VIEW` avec `passwordHash`/`tokenVersion`/`emailVerified`, `USER_PUBLIC_VIEW` enrichie)                                                                                        |
| Utils        | `src/utils/password.util.js` (`verifyPassword`), `src/utils/otp.util.js` (`verifyOtpCode`), `src/utils/cookie.util.js`, `src/utils/date.util.js` (conversion durée → ms)                                           |
| Intégrations | `src/integrations/email/templates/auth/passwordResetCode.template.js` (phase complémentaire)                                                                                                                       |
| Erreurs      | `src/errors/codes/auth.error.codes.js`, `src/errors/domains/auth.errors.js`                                                                                                                                        |
| Dépendances  | `express-rate-limit`                                                                                                                                                                                               |
| Scripts      | `package.json` : `"db:seed": "node prisma/seed.js"`                                                                                                                                                                |

---

## Critères d'acceptation

- [ ] Un compte non vérifié ne peut pas se connecter (`403 EMAIL_NOT_VERIFIED`).
- [ ] `POST /verify-email` valide le code, marque l'utilisateur vérifié et consomme le code.
- [ ] Un code expiré, faux ou trop tenté est refusé avec le bon code d'erreur.
- [ ] `POST /login` renvoie un access token et pose un cookie refresh httpOnly.
- [ ] `POST /refresh` émet une nouvelle paire tant que `tokenVersion` correspond.
- [ ] `POST /logout` révoque les sessions (tokens précédents refusés en `401`) et efface le cookie.
- [ ] `authenticate` protège les routes privées ; `authorize` refuse les rôles non autorisés en `403`.
- [ ] `GET /me` renvoie l'utilisateur sans champs sensibles.
- [ ] Le seed crée un compte `ADMIN` vérifié, de façon idempotente.
- [ ] Les routes publiques sensibles sont rate-limitées.

## Tests prévus

- **Unitaires** : schémas Joi, règles (`emailVerified`, `otpUsable`, `otpNotExpired`),
  helper de vérification OTP (code valide/expiré/tentatives max), builder payload,
  middlewares `authenticate`/`authorize`, fabriques d'erreurs.
- **Intégration** : parcours inscription → vérification → connexion → `/me` → refresh →
  logout ; erreurs credentials/OTP ; seed admin.

---

**Dernière mise à jour** : 21 décembre 2026
