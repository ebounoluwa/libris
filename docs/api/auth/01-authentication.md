# 🔐 Authentification

[← Retour à l'index du domaine](./README.md) | [Annexes →](./99-annexes.md)

---

## Vue d'ensemble

L'inscription crée un compte pour le personnel de la bibliothèque et renvoie
l'utilisateur créé, sans mot de passe. Un code OTP `EMAIL_VERIFICATION` est envoyé par
email ; l'adresse est ensuite vérifiée avec `POST /verify-email`. Tant que le compte
n'est pas vérifié, `POST /resend-otp` permet de demander un nouveau code.

Une fois l'email vérifié, `POST /login` ouvre une session persistée (`UserSession`) :
l'access token est renvoyé dans le corps de la réponse et le refresh token est stocké
dans un cookie `httpOnly`. Les deux jetons portent le `sessionId` de la session, dont
seul le hash SHA-256 est conservé en base. `GET /me` expose le profil courant après
vérification de l'utilisateur et de sa session, `POST /refresh` émet un nouvel access
token pour la même session sans reposer le cookie, `POST /logout` révoque la session
courante et `POST /change-password` remplace le mot de passe puis révoque toutes les
sessions de l'utilisateur. Le flux mot de passe oublié enchaîne `POST /forgot-password`
(réponse générique anti-énumération et envoi d'un code OTP `PASSWORD_RESET`),
`POST /verify-reset-code` (vérification du code puis émission d'un reset token opaque à
usage unique) et `POST /reset-password` (nouveau mot de passe et révocation globale).

| Endpoint                              | Accès                  | Rôle                                                                     |
| ------------------------------------- | ---------------------- | ------------------------------------------------------------------------ |
| `POST /api/v1/auth/register`          | Public                 | Créer un compte et envoyer le code de vérification                       |
| `POST /api/v1/auth/verify-email`      | Public                 | Vérifier l'adresse email avec le code OTP                                |
| `POST /api/v1/auth/resend-otp`        | Public                 | Renvoyer un code de vérification                                         |
| `POST /api/v1/auth/login`             | Public                 | Ouvrir une session persistée (access token + cookie refresh)             |
| `GET /api/v1/auth/me`                 | Authentifié            | Renvoyer le profil courant si l'utilisateur et la session sont actifs    |
| `POST /api/v1/auth/refresh`           | Cookie refresh         | Émettre un nouvel access token pour la session active                    |
| `POST /api/v1/auth/logout`            | Access token ou cookie | Révoquer la session courante et effacer le cookie refresh                |
| `POST /api/v1/auth/change-password`   | Authentifié            | Changer le mot de passe et révoquer toutes les sessions de l'utilisateur |
| `POST /api/v1/auth/forgot-password`   | Public                 | Demander un code de réinitialisation (réponse générique)                 |
| `POST /api/v1/auth/verify-reset-code` | Public                 | Vérifier le code OTP et obtenir un reset token à usage unique            |
| `POST /api/v1/auth/reset-password`    | Public (reset token)   | Réinitialiser le mot de passe et révoquer toutes les sessions            |

Les routes d'authentification (`register`, `verify-email`, `resend-otp`, `login`,
`refresh`, `change-password`, `forgot-password`, `verify-reset-code`, `reset-password`)
partagent le même rate limiter par IP (`RATE_LIMIT_AUTH_MAX` requêtes par
`RATE_LIMIT_WINDOW_MINUTES` minutes ; voir
[conventions](../../api/conventions.md)). Un dépassement renvoie `429 TOO_MANY_REQUESTS`.

---

## 1.1 Inscription

**POST** `/api/v1/auth/register`

Crée un utilisateur (`User`) pour le personnel.

### Requête

```json
{
  "name": "Ada Lovelace",
  "email": "ada@example.com",
  "password": "Motdepasse-solide1!"
}
```

| Champ    | Type   | Requis | Validation                                                               |
| -------- | ------ | ------ | ------------------------------------------------------------------------ |
| name     | string | ✅     | 2 à 100 caractères                                                       |
| email    | string | ✅     | email valide, normalisé (trim + minuscule)                               |
| password | string | ✅     | 8 caractères minimum, majuscule, minuscule, chiffre et caractère spécial |

### Règles de validation

- `email` est nettoyé et passé en minuscules.
- `password` doit contenir au moins 8 caractères, une majuscule, une minuscule, un
  chiffre et un caractère spécial (validation à l'inscription uniquement).
- `password` est haché avec **argon2** (paramètres `ARGON2_*`, voir le
  [guide](./GUIDE.md#configuration-argon2)) ; il n'est jamais stocké en clair.
- `role` n'est pas accepté : la valeur par défaut est `LIBRARIAN`.
- Un seul compte par email (`@unique` + règle applicative).

### Réponse

**✅ 201 Created**

```json
{
  "success": true,
  "statusCode": 201,
  "message": "Utilisateur créé avec succès.",
  "data": {
    "id": "0f8fad5b-d9cb-469f-a165-70867728950e",
    "name": "Ada Lovelace",
    "email": "ada@example.com",
    "role": "LIBRARIAN",
    "emailVerified": false,
    "createdAt": "2026-12-06T12:00:00.000Z",
    "updatedAt": "2026-12-06T12:00:00.000Z"
  }
}
```

| Champ         | Type    | Description                    |
| ------------- | ------- | ------------------------------ |
| id            | string  | UUID de l'utilisateur          |
| name          | string  | nom complet                    |
| email         | string  | email normalisé                |
| role          | string  | `ADMIN` ou `LIBRARIAN`         |
| emailVerified | boolean | `false` à la création          |
| createdAt     | string  | date de création (ISO 8601)    |
| updatedAt     | string  | date de mise à jour (ISO 8601) |

**❌ Erreurs**

| Code HTTP | Code                   | Description                                                                |
| --------- | ---------------------- | -------------------------------------------------------------------------- |
| 400       | `VALIDATION_ERROR`     | Corps invalide (champ manquant, email mal formé, mot de passe trop faible) |
| 409       | `EMAIL_ALREADY_EXISTS` | Email déjà utilisé                                                         |
| 429       | `TOO_MANY_REQUESTS`    | Rate limiting dépassé                                                      |

Détail : [annexes du domaine](./99-annexes.md) · [référence des erreurs](../../errors/reference-erreurs.md).

### Notes

- Le mot de passe (`passwordHash`) n'est jamais renvoyé.
- Un code OTP `EMAIL_VERIFICATION` est généré, haché avec argon2 et stocké dans
  `OtpCode` ; le code en clair est envoyé par email via le notifier de vérification.
- Si l'envoi de l'email échoue, l'échec est journalisé et la création du compte reste
  effective ; le contrat de réponse est inchangé.
- L'inscription ne délivre aucun jeton : la session est ouverte par la connexion.
- La réponse utilise `USER_PUBLIC_VIEW`.

---

## 1.2 Vérifier l'adresse email

**POST** `/api/v1/auth/verify-email`

Valide le code reçu par email, consomme ce code et marque le compte comme vérifié.

### Requête

```json
{
  "email": "ada@example.com",
  "code": "123456"
}
```

| Champ | Type   | Requis | Validation                                              |
| ----- | ------ | ------ | ------------------------------------------------------- |
| email | string | ✅     | email valide, normalisé (trim + minuscule)              |
| code  | string | ✅     | numérique, longueur exacte `OTP_CODE_LENGTH` (6 défaut) |

- `email` et `code` sont nettoyés (`trim`).
- une longueur ou un format de code invalide est refusé en amont par Joi.

### Réponse

**✅ 200 OK**

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Adresse email vérifiée avec succès.",
  "data": {
    "id": "0f8fad5b-d9cb-469f-a165-70867728950e",
    "name": "Ada Lovelace",
    "email": "ada@example.com",
    "role": "LIBRARIAN",
    "emailVerified": true,
    "createdAt": "2026-12-06T12:00:00.000Z",
    "updatedAt": "2026-12-06T12:00:00.000Z"
  }
}
```

`data` est l'utilisateur public (`USER_PUBLIC_VIEW`, sans `passwordHash`) avec
`emailVerified: true`.

### Règles métier

1. Retrouver l'utilisateur par email ; s'il n'existe pas → `UNAUTHORIZED` (`401`),
   message `Utilisateur introuvable.`.
2. Retenir le dernier code `EMAIL_VERIFICATION` non consommé (`consumedAt = null`).
3. Code absent, déjà consommé → `INVALID_OTP` (`400`).
4. `attempts >= OTP_MAX_ATTEMPTS` → `OTP_MAX_ATTEMPTS_REACHED` (`429`).
5. `expiresAt <= now` → `OTP_EXPIRED` (`400`).
6. Comparer le code en clair au hash argon2 stocké :
   - code incorrect : incrémenter `attempts` ; si le maximum est atteint →
     `OTP_MAX_ATTEMPTS_REACHED` (`429`), sinon `INVALID_OTP` (`400`) ;
   - code correct : dans une transaction Prisma, marquer `OtpCode.consumedAt = now` et
     `User.emailVerified = true`, puis renvoyer l'utilisateur public.

**❌ Erreurs**

| Code HTTP | Code                       | Description                                              |
| --------- | -------------------------- | -------------------------------------------------------- |
| 400       | `VALIDATION_ERROR`         | Corps invalide (email manquant/invalide, code mal formé) |
| 401       | `UNAUTHORIZED`             | Email inconnu (`Utilisateur introuvable.`)               |
| 400       | `INVALID_OTP`              | Code absent, déjà consommé ou incorrect                  |
| 400       | `OTP_EXPIRED`              | Code expiré (`expiresAt <= now`)                         |
| 429       | `OTP_MAX_ATTEMPTS_REACHED` | Nombre maximal de tentatives de vérification atteint     |
| 429       | `TOO_MANY_REQUESTS`        | Rate limiting dépassé                                    |

### Notes

- Le code en clair n'est jamais stocké : seule son empreinte argon2 est conservée.
- Un code consommé est refusé même s'il correspond au hash.
- Le code n'est pas supprimé à la consommation ; `consumedAt` le rend inactif.

---

## 1.3 Renvoyer un code de vérification

**POST** `/api/v1/auth/resend-otp`

Demande un nouveau code de vérification pour une adresse non encore vérifiée. La réponse
est générique afin de ne pas révéler l'existence du compte (anti-énumération).

### Requête

```json
{
  "email": "ada@example.com"
}
```

| Champ | Type   | Requis | Validation                                 |
| ----- | ------ | ------ | ------------------------------------------ |
| email | string | ✅     | email valide, normalisé (trim + minuscule) |

### Réponse

**✅ 200 OK**

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Si un compte non vérifié existe pour cette adresse, un nouveau code de vérification a été envoyé.",
  "data": null
}
```

Le message et le statut sont identiques que le compte existe ou non, qu'il soit déjà
vérifié ou non.

### Comportement

1. Rechercher l'utilisateur par email.
2. Email inconnu ou compte déjà vérifié : ne rien créer, ne rien envoyer et renvoyer la
   réponse générique `200`.
3. Compte non vérifié :
   - marquer comme consommés (`consumedAt = now`) tous les anciens codes
     `EMAIL_VERIFICATION` non consommés de l'utilisateur ;
   - générer un nouveau code, le hacher avec argon2, calculer son expiration
     (`OTP_TTL_MINUTES`) et le persister ;
   - envoyer le code en clair par email.
     Si l'envoi échoue, l'échec est journalisé ; la réponse reste la même.

**❌ Erreurs**

| Code HTTP | Code                | Description                |
| --------- | ------------------- | -------------------------- |
| 400       | `VALIDATION_ERROR`  | Email manquant ou invalide |
| 429       | `TOO_MANY_REQUESTS` | Rate limiting dépassé      |

### Notes

- Un seul code actif non consommé par utilisateur et par `purpose` (règle applicative) :
  le renvoi invalide les anciens codes avant d'en créer un nouveau.
- Un compte déjà vérifié ne reçoit aucun nouvel email.

---

## 1.4 Connexion

**POST** `/api/v1/auth/login`

Ouvre une session pour un compte vérifié : renvoie un access token et pose le refresh
token dans un cookie `httpOnly`.

### Requête

```json
{
  "email": "ada@example.com",
  "password": "Motdepasse-solide1!"
}
```

| Champ    | Type   | Requis | Validation                                 |
| -------- | ------ | ------ | ------------------------------------------ |
| email    | string | ✅     | email valide, normalisé (trim + minuscule) |
| password | string | ✅     | chaîne non vide (non nettoyée)             |

### Réponse

**✅ 200 OK**

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Connexion réussie.",
  "data": {
    "accessToken": "<jwt>",
    "user": {
      "id": "0f8fad5b-d9cb-469f-a165-70867728950e",
      "name": "Ada Lovelace",
      "email": "ada@example.com",
      "role": "LIBRARIAN",
      "emailVerified": true,
      "createdAt": "2026-12-06T12:00:00.000Z",
      "updatedAt": "2026-12-06T12:00:00.000Z"
    }
  }
}
```

Le rafraîchissement est transmis uniquement par le cookie `httpOnly`
(`REFRESH_COOKIE_NAME`, défaut `refreshToken`) :

```http
Set-Cookie: refreshToken=<jwt>; HttpOnly; Path=/api/v1/auth; SameSite=Lax; Max-Age=604800
```

Le cookie est `Secure` en production, et `Max-Age` est aligné sur
`JWT_REFRESH_EXPIRES_IN`.

### Règles métier

1. Email inconnu ou mot de passe incorrect → même erreur `INVALID_CREDENTIALS` (`401`)
   et même message (anti-énumération). Le mot de passe est vérifié avec argon2.
2. Compte dont l'email n'est pas vérifié → `EMAIL_NOT_VERIFIED` (`403`).
3. Création d'une session persistée (`UserSession`) : génération d'un `sessionId` UUID,
   stockage de son hash SHA-256 (`sessionIdHash`), de `userId` et de `expiresAt`
   (`now + SESSION_EXPIRES_IN`, défaut `12h`).
4. Émission d'une paire access + refresh (`{ userId, sessionId, tokenVersion, type }`)
   avec les secrets et durées configurés.
5. Seul l'access token est renvoyé dans le corps ; le refresh token reste dans le cookie.
   Les deux jetons référencent la même session via `sessionId`.

**❌ Erreurs**

| Code HTTP | Code                  | Description                                                 |
| --------- | --------------------- | ----------------------------------------------------------- |
| 400       | `VALIDATION_ERROR`    | Corps invalide (email manquant/invalide, mot de passe vide) |
| 401       | `INVALID_CREDENTIALS` | Email inconnu ou mot de passe incorrect                     |
| 403       | `EMAIL_NOT_VERIFIED`  | Connexion refusée avant vérification de l'email             |
| 429       | `TOO_MANY_REQUESTS`   | Rate limiting dépassé                                       |

---

## 1.5 Profil courant

**GET** `/api/v1/auth/me`

Renvoie la projection publique de l'utilisateur authentifié, après vérification de
l'utilisateur et de sa session persistée.

### Requête

```http
Authorization: Bearer <accessToken>
```

### Réponse

**✅ 200 OK**

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Profil récupéré avec succès.",
  "data": {
    "id": "0f8fad5b-d9cb-469f-a165-70867728950e",
    "name": "Ada Lovelace",
    "email": "ada@example.com",
    "role": "LIBRARIAN",
    "emailVerified": true,
    "createdAt": "2026-12-06T12:00:00.000Z",
    "updatedAt": "2026-12-06T12:00:00.000Z"
  }
}
```

`data` est l'utilisateur public (`USER_PUBLIC_VIEW`, sans `passwordHash` ni
`tokenVersion`).

### Règles

La route enchaîne `authenticate` → `verifyUserExists` → `verifySession` avant le
contrôleur :

- `authenticate` exige un access token valide signé avec `JWT_ACCESS_SECRET`, portant
  les champs `userId`, `sessionId`, `tokenVersion` et `type: "access"`.
- `verifyUserExists` charge l'utilisateur (`USER_SESSION_VIEW`, sans `passwordHash`),
  attache sa projection publique dans `req.currentUser`, vérifie son existence puis que
  sa `tokenVersion` correspond à celle du jeton.
- `verifySession` retrouve la session par le hash SHA-256 de `sessionId` et vérifie
  qu'elle existe, n'est pas expirée (`expiresAt`) et n'est pas révoquée (`revokedAt`).

Absence, format ou signature invalide, expiration ou champ manquant →
`TOKEN_INVALID_OR_EXPIRED` (`401`) ; type de jeton autre que `access` →
`INVALID_TOKEN_TYPE` (`401`) ; utilisateur introuvable → `UNAUTHORIZED` (`401`) ;
`tokenVersion` différente → `TOKEN_VERSION_MISMATCH` (`401`).

**❌ Erreurs**

| Code HTTP | Code                       | Description                                        |
| --------- | -------------------------- | -------------------------------------------------- |
| 401       | `TOKEN_INVALID_OR_EXPIRED` | Token absent, invalide, expiré ou incomplet        |
| 401       | `INVALID_TOKEN_TYPE`       | Refresh token utilisé à la place d'un access token |
| 401       | `UNAUTHORIZED`             | Utilisateur introuvable                            |
| 401       | `TOKEN_VERSION_MISMATCH`   | Version de jetons obsolète                         |
| 401       | `SESSION_NOT_FOUND`        | Session absente de la base                         |
| 401       | `SESSION_EXPIRED`          | Session expirée (`expiresAt <= now`)               |
| 401       | `SESSION_REVOKED`          | Session révoquée (`revokedAt` renseignée)          |

---

## 1.6 Rafraîchir la session

**POST** `/api/v1/auth/refresh`

Lit le cookie refresh, vérifie l'utilisateur et la session persistée puis émet un
nouvel access token pour cette même session, sans rotation ni nouveau cookie.

### Requête

```http
Cookie: refreshToken=<jwt>
```

### Réponse

**✅ 200 OK** (même forme que `/login`, sans nouveau cookie `Set-Cookie`)

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Session rafraîchie avec succès.",
  "data": {
    "accessToken": "<jwt>",
    "user": {
      "id": "0f8fad5b-d9cb-469f-a165-70867728950e",
      "name": "Ada Lovelace",
      "email": "ada@example.com",
      "role": "LIBRARIAN",
      "emailVerified": true
    }
  }
}
```

### Règles métier

1. Cookie absent, signature invalide avec `JWT_REFRESH_SECRET`, type différent de
   `refresh` ou champ `sessionId` manquant → `UNAUTHORIZED` (`401`).
2. Utilisateur introuvable → `UNAUTHORIZED` (`401`) ; `tokenVersion` différente →
   `TOKEN_VERSION_MISMATCH` (`401`).
3. Session retrouvée par le hash SHA-256 du `sessionId` : absente →
   `SESSION_NOT_FOUND` (`401`), expirée → `SESSION_EXPIRED` (`401`), révoquée →
   `SESSION_REVOKED` (`401`).
4. Un nouvel access token est émis avec le même `sessionId`, la même `tokenVersion` et
   `type: "access"`. Le refresh token et le cookie ne sont pas modifiés, le cookie n'est
   pas reposé et l'expiration de la session n'est pas prolongée.

**❌ Erreurs**

| Code HTTP | Code                     | Description                                            |
| --------- | ------------------------ | ------------------------------------------------------ |
| 401       | `UNAUTHORIZED`           | Cookie absent, invalide, expiré ou utilisateur inconnu |
| 401       | `INVALID_TOKEN_TYPE`     | Access token utilisé à la place d'un refresh token     |
| 401       | `TOKEN_VERSION_MISMATCH` | Version de jetons obsolète                             |
| 401       | `SESSION_NOT_FOUND`      | Session absente de la base                             |
| 401       | `SESSION_EXPIRED`        | Session expirée (`expiresAt <= now`)                   |
| 401       | `SESSION_REVOKED`        | Session révoquée (`revokedAt` renseignée)              |
| 429       | `TOO_MANY_REQUESTS`      | Rate limiting dépassé                                  |

---

## 1.7 Déconnexion

**POST** `/api/v1/auth/logout`

Révoque la session courante et efface le cookie refresh. Les autres sessions actives de
l'utilisateur ne sont pas affectées.

### Requête

Authentifié par un access token valide (`Authorization: Bearer <accessToken>`) **ou**
par un cookie refresh valide (`Cookie: refreshToken=<jwt>`).

### Réponse

**✅ 204 No Content** (sans corps). Le cookie refresh est effacé (`Max-Age=0`).

### Règles métier

1. La session est résolue depuis l'access token s'il est valide, sinon depuis le cookie
   refresh valide : le jeton est vérifié, l'utilisateur et sa `tokenVersion` sont
   contrôlés, puis la session active correspondante est chargée via le hash SHA-256 du
   `sessionId`. Sans jeton valide ou session active → `UNAUTHORIZED` (`401`).
2. La session courante est révoquée en renseignant `revokedAt` ; `User.tokenVersion`
   n'est pas incrémentée. Les jetons associés à cette session sont refusés par
   `verifySession` ou `refresh` (`SESSION_REVOKED`), tandis que les autres sessions restent
   valides.
3. Le cookie refresh est effacé avec le même chemin (`/api/v1/auth`).

**❌ Erreurs**

| Code HTTP | Code           | Description                                        |
| --------- | -------------- | -------------------------------------------------- |
| 401       | `UNAUTHORIZED` | Aucun access token valide ni cookie refresh valide |

---

## 1.8 Changer le mot de passe

**POST** `/api/v1/auth/change-password`

Remplace le mot de passe de l'utilisateur authentifié après vérification du mot de passe
actuel, puis révoque toutes ses sessions.

### Requête

Authentifié par un access token valide (`Authorization: Bearer <accessToken>`), avec le
même contrôle de l'utilisateur et de la session que `GET /me`.

```json
{
  "currentPassword": "Motdepasse-solide1!",
  "newPassword": "Nouveau-mot-de-passe1!"
}
```

| Champ           | Type   | Requis | Validation                                                               |
| --------------- | ------ | ------ | ------------------------------------------------------------------------ |
| currentPassword | string | ✅     | chaîne non vide (non nettoyée pour préserver les espaces significatifs)  |
| newPassword     | string | ✅     | 8 caractères minimum, majuscule, minuscule, chiffre et caractère spécial |

### Réponse

**✅ 200 OK**

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Mot de passe modifié avec succès. Veuillez vous reconnecter.",
  "data": null
}
```

Le cookie refresh est effacé (`Max-Age=0`).

### Règles métier

1. L'utilisateur est rechargé avec `USER_AUTH_VIEW` (incluant `passwordHash` et
   `tokenVersion`) ; introuvable → `UNAUTHORIZED` (`401`).
2. `currentPassword` est vérifié contre le hash argon2 (`ensureCurrentPasswordMatches`) ;
   incorrect → `INVALID_CURRENT_PASSWORD` (`400`).
3. `newPassword` doit être différent de `currentPassword` ; identique →
   `PASSWORD_UNCHANGED` (`400`).
4. Le nouveau mot de passe est haché avec argon2, puis dans une transaction :
   `User.passwordHash` est remplacé, `User.tokenVersion` est incrémentée et toutes les
   sessions actives (`revokedAt = null`) de l'utilisateur reçoivent `revokedAt`.
5. Les access et refresh tokens émis avant le changement sont refusés en `401
TOKEN_VERSION_MISMATCH` ; l'utilisateur doit se reconnecter avec le nouveau mot de
   passe.

**❌ Erreurs**

| Code HTTP | Code                       | Description                                                       |
| --------- | -------------------------- | ----------------------------------------------------------------- |
| 400       | `VALIDATION_ERROR`         | Corps invalide (champ manquant, nouveau mot de passe trop faible) |
| 400       | `INVALID_CURRENT_PASSWORD` | Mot de passe actuel incorrect                                     |
| 400       | `PASSWORD_UNCHANGED`       | Nouveau mot de passe identique à l'actuel                         |
| 401       | `TOKEN_INVALID_OR_EXPIRED` | Token absent, invalide, expiré ou incomplet                       |
| 401       | `INVALID_TOKEN_TYPE`       | Refresh token utilisé à la place d'un access token                |
| 401       | `UNAUTHORIZED`             | Utilisateur introuvable                                           |
| 401       | `TOKEN_VERSION_MISMATCH`   | Version de jetons obsolète                                        |
| 401       | `SESSION_NOT_FOUND`        | Session absente de la base                                        |
| 401       | `SESSION_EXPIRED`          | Session expirée (`expiresAt <= now`)                              |
| 401       | `SESSION_REVOKED`          | Session révoquée (`revokedAt` renseignée)                         |
| 429       | `TOO_MANY_REQUESTS`        | Rate limiting dépassé                                             |

---

## 1.9 Mot de passe oublié

**POST** `/api/v1/auth/forgot-password`

Demande l'envoi d'un code de réinitialisation (`PASSWORD_RESET`) pour un compte existant.
La réponse est toujours générique afin de ne pas révéler l'existence du compte.

### Requête

```json
{
  "email": "ada@example.com"
}
```

| Champ | Type   | Requis | Validation                                 |
| ----- | ------ | ------ | ------------------------------------------ |
| email | string | ✅     | email valide, normalisé (trim + minuscule) |

### Réponse

**✅ 200 OK**

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Si un compte existe pour cette adresse, un email de réinitialisation a été envoyé.",
  "data": null
}
```

Le statut et le message sont identiques que l'email existe ou non.

### Comportement

1. Rechercher l'utilisateur par email.
2. Email inconnu : ne rien créer, ne rien envoyer et renvoyer la réponse générique `200`.
3. Compte existant :
   - marquer comme consommés les anciens OTP `PASSWORD_RESET` actifs et invalider
     (`usedAt = now`) les anciens reset tokens actifs de l'utilisateur ;
   - générer un nouveau code à `OTP_CODE_LENGTH` chiffres, le hacher avec argon2, calculer
     `expiresAt` (`OTP_TTL_MINUTES`) puis le persister ;
   - envoyer le code en clair par email avec le template `passwordResetCode`.
     Si l'envoi échoue, l'échec est journalisé ; la réponse reste inchangée.
4. Aucun compte non vérifié n'est exclu ni modifié (`emailVerified` inchangé).

**❌ Erreurs**

| Code HTTP | Code                | Description                |
| --------- | ------------------- | -------------------------- |
| 400       | `VALIDATION_ERROR`  | Email manquant ou invalide |
| 429       | `TOO_MANY_REQUESTS` | Rate limiting dépassé      |

---

## 1.10 Vérifier le code de réinitialisation

**POST** `/api/v1/auth/verify-reset-code`

Valide le code OTP reçu par email, le consomme et délivre un reset token opaque à usage
unique pour l'étape de réinitialisation.

### Requête

```json
{
  "email": "ada@example.com",
  "code": "123456"
}
```

| Champ | Type   | Requis | Validation                                                  |
| ----- | ------ | ------ | ----------------------------------------------------------- |
| email | string | ✅     | email valide, normalisé (trim + minuscule)                  |
| code  | string | ✅     | numérique, longueur exacte `OTP_CODE_LENGTH` (6 par défaut) |

### Réponse

**✅ 200 OK**

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Code de réinitialisation vérifié.",
  "data": {
    "resetToken": "<jeton opaque>"
  }
}
```

`data` expose **uniquement** `resetToken` (aucun `expiresAt` ni `expiresInMinutes`). Le
jeton est généré aléatoirement, seul son hash SHA-256 est stocké dans
`PasswordResetToken` et sa durée de vie est `PASSWORD_RESET_TOKEN_TTL_MINUTES` (défaut
`10`).

### Règles métier

1. Email inconnu → `INVALID_OTP` (`400`) avec
   `data: { "requiresNewCode": true }`.
2. Retenir le dernier code `PASSWORD_RESET` non consommé (`consumedAt = null`) ;
   absence, consommation ou code incorrect → `INVALID_OTP` (`400`), expiration →
   `OTP_EXPIRED` (`400`), tentatives maximales → `OTP_MAX_ATTEMPTS_REACHED` (`429`).
   Un code incorrect incrémente `attempts`.
3. En cas de succès, dans une transaction : marquer l'OTP `consumedAt = now`, invalider
   les anciens reset tokens actifs de l'utilisateur puis créer le nouveau reset token.

### Blocages et `data.requiresNewCode`

| Situation                                      | Code                              | `data.requiresNewCode` |
| ---------------------------------------------- | --------------------------------- | ---------------------- |
| Code OTP incorrect (tentatives restantes)      | `400 INVALID_OTP`                 | `false`                |
| Email inconnu, code absent, consommé ou expiré | `400 INVALID_OTP` / `OTP_EXPIRED` | `true`                 |
| Nombre maximal de tentatives atteint           | `429 OTP_MAX_ATTEMPTS_REACHED`    | `true`                 |

**❌ Erreurs**

| Code HTTP | Code                       | Description                             |
| --------- | -------------------------- | --------------------------------------- |
| 400       | `VALIDATION_ERROR`         | Corps invalide                          |
| 400       | `INVALID_OTP`              | Code absent, déjà consommé ou incorrect |
| 400       | `OTP_EXPIRED`              | Code expiré                             |
| 429       | `OTP_MAX_ATTEMPTS_REACHED` | Nombre maximal de tentatives atteint    |
| 429       | `TOO_MANY_REQUESTS`        | Rate limiting dépassé                   |

---

## 1.11 Réinitialiser le mot de passe

**POST** `/api/v1/auth/reset-password`

Remplace le mot de passe à partir du reset token délivré par `verify-reset-code`. Aucun
`email` ni `code` n'est accepté : seul le reset token fait foi.

### Requête

```json
{
  "resetToken": "<jeton opaque reçu de verify-reset-code>",
  "newPassword": "Nouveau-mot-de-passe1!"
}
```

| Champ       | Type   | Requis | Validation                                                               |
| ----------- | ------ | ------ | ------------------------------------------------------------------------ |
| resetToken  | string | ✅     | chaîne non vide (nettoyée)                                               |
| newPassword | string | ✅     | 8 caractères minimum, majuscule, minuscule, chiffre et caractère spécial |

### Réponse

**✅ 200 OK**

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Mot de passe réinitialisé avec succès. Veuillez vous reconnecter.",
  "data": null
}
```

Le cookie refresh est effacé (`Max-Age=0`).

### Règles métier

1. Hacher le `resetToken` reçu en SHA-256 et retrouver le `PasswordResetToken` par
   `tokenHash`.
2. Jeton absent, `usedAt` renseigné, `expiresAt <= now` ou invalide →
   `INVALID_PASSWORD_RESET_TOKEN` (`400`) avec `data: { "requiresNewCode": true }` ;
   l'utilisateur doit refaire le flux depuis `forgot-password`.
3. Hacher `newPassword` avec argon2 puis, dans une transaction, vérifier que
   `expiresAt > revokedAt`, marquer le jeton `usedAt`, remplacer `User.passwordHash`,
   incrémenter `User.tokenVersion` et révoquer toutes les sessions actives
   (`UserSession.revokedAt`).
4. Les access et refresh tokens émis avant la réinitialisation sont refusés en `401
TOKEN_VERSION_MISMATCH` ; l'utilisateur se reconnecte avec le nouveau mot de passe.

**❌ Erreurs**

| Code HTTP | Code                           | Description                                           |
| --------- | ------------------------------ | ----------------------------------------------------- |
| 400       | `VALIDATION_ERROR`             | Corps invalide (jeton vide, mot de passe trop faible) |
| 400       | `INVALID_PASSWORD_RESET_TOKEN` | Reset token absent, expiré, déjà utilisé ou invalide  |
| 429       | `TOO_MANY_REQUESTS`            | Rate limiting dépassé                                 |

---

## 1.12 Traitement interne

### Inscription

```text
route → rate limiter → validator → controller → service → helper → rule → repository → Prisma
                                                        └→ notifier → mailer → provider email
```

1. **route** applique le rate limiter puis le validator.
2. **controller** lit le corps et appelle le service.
3. **service** enchaîne préparation, création de l'utilisateur, création du code de
   vérification puis envoi de l'email.
4. **helper** vérifie l'email, hache le mot de passe et assemble le payload ; puis génère,
   hache (argon2) et persiste le code OTP avec son expiration.
5. **rule** lève `EMAIL_ALREADY_EXISTS` si l'email est pris.
6. **repository** crée l'utilisateur puis le code `OtpCode` via Prisma.
7. **notifier** choisit destinataire, sujet et template ; le mailer envoie via le provider
   configuré (`smtp` ou `brevo`).

### Vérification d'email

```text
route → rate limiter → validator → controller → service → helper → rules → repositories → Prisma (transaction)
                                                             └→ utils (vérification argon2)
```

1. **helper** charge l'utilisateur et le dernier code actif ; les règles vérifient
   l'état du code, le quota de tentatives et l'expiration.
2. En cas de code incorrect, le compteur `attempts` est incrémenté via le repository.
3. En cas de succès, le helper prépare le payload (code + utilisateur + `consumedAt`) et
   le service appelle la transaction Prisma qui consomme le code et marque l'email vérifié.

### Renvoi du code

```text
route → rate limiter → validator → controller → service → helper → rules/repositories/utils/builders
                                                       └→ notifier → mailer → provider email
```

1. **helper** recherche l'utilisateur ; s'il est absent ou déjà vérifié, il renvoie `null`.
2. Sinon il invalide les anciens codes `EMAIL_VERIFICATION` puis génère, hache et persiste
   un nouveau code.
3. Le **notifier** n'envoie rien pour `null` ; l'échec d'envoi est journalisé par le mailer.

### Connexion

```text
route → rate limiter → validator → controller → service → helper → rules/repositories → utils JWT
```

1. Le **validator** normalise l'email et exige un mot de passe non vide.
2. Le **service** charge l'utilisateur par email (projection `USER_AUTH_VIEW`), vérifie le
   mot de passe argon2 puis applique les règles `ensureCredentialsValid` (même erreur que
   l'email soit inconnu ou non) et `ensureEmailVerified` (`403 EMAIL_NOT_VERIFIED`).
3. Le **helper** crée la session via `createSession` : `sessionId` UUID, hash SHA-256,
   `expiresAt` calculée avec `utils.addDuration(now, config.session.expiresIn)` puis
   persistance par `repositories.createUserSession`.
4. Le **helper** émet la paire access + refresh (`utils.generateAuthTokens(user, sessionId)`)
   et retire `passwordHash`/`tokenVersion` de l'utilisateur renvoyé.
5. Le **controller** pose le cookie refresh `httpOnly` et renvoie l'access token.

### Profil courant

```text
route → authenticate → verifyUserExists → verifySession → controller
```

1. `authenticate` extrait le Bearer, vérifie localement signature, expiration, champs
   requis (`userId`, `sessionId`, `tokenVersion`, `type`) et type `access`, puis attache
   `req.user`.
2. `verifyUserExists` charge l'utilisateur (`USER_SESSION_VIEW`), applique
   `ensureUserExists` puis `ensureTokenVersionMatches`, et attache `req.currentUser` sans
   `tokenVersion`.
3. `verifySession` calcule le hash SHA-256 de `sessionId`, recherche la session par
   `sessionIdHash` via `repositories.findSessionBySessionId`, puis applique
   `ensureSessionExists` et `ensureSessionIsValid` (`SESSION_*`). La session est attachée
   à `req.currentSession`.
4. Le **controller** renvoie `req.currentUser`.

### Rafraîchissement

```text
route → rate limiter → controller → service → helper → repositories → utils JWT
```

1. Le **controller** lit le cookie `REFRESH_COOKIE_NAME`.
2. Le **service** vérifie signature et type `refresh` (`utils.verifyRefreshToken`), charge
   l'utilisateur (`USER_SESSION_VIEW`) puis applique `ensureUserExists` et
   `ensureTokenVersionMatches`.
3. Le **service** vérifie la session active via `helpers.findActiveSession(payload.sessionId)`.
4. Le **service** émet uniquement un nouvel access token pour le même `sessionId`
   (`helpers.issueAccessToken`) ; le **controller** ne repose pas le cookie.

### Déconnexion

```text
route → controller → service → helper → repositories → Prisma
```

1. Le **controller** extrait l'access token éventuel et le cookie refresh.
2. Le **helper** retient le premier jeton valide (`access` ou `refresh`) dont
   l'utilisateur, la `tokenVersion` et la session active correspondent, sinon lève
   `UNAUTHORIZED`.
3. Le **service** révoque la session avec `builders.buildSessionRevokedData()` et
   `repositories.updateUserSession(session.sessionIdHash, { revokedAt })` ; le
   **controller** efface le cookie et répond `204`.

### Changement de mot de passe

```text
route → rate limiter → authenticate → verifyUserExists → verifySession → validator → controller → service → helper → rules → repositories → Prisma (transaction)
                                                                                          └→ utils (argon2)
```

1. La chaîne `authenticate` → `verifyUserExists` → `verifySession` valide l'access token,
   l'utilisateur et la session active ; le **validator** contrôle la forme du corps.
2. Le **service** appelle `helpers.preparePasswordChange` : chargement de l'utilisateur
   (`USER_AUTH_VIEW`), vérification du mot de passe actuel (`ensureCurrentPasswordMatches`),
   refus d'un mot de passe identique (`ensurePasswordChanged`) puis hachage argon2 du
   nouveau mot de passe et assemblage du payload par `builders.buildPasswordChangePayload`.
3. Le **repository** `updateUserPasswordAndRevokeSessions` met à jour `passwordHash` et
   incrémente `tokenVersion` puis révoque toutes les sessions actives de l'utilisateur dans
   la même transaction Prisma.
4. Le **controller** efface le cookie refresh et répond `200` avec `data: null`.

### Mot de passe oublié et réinitialisation

```text
route → rate limiter → validator → controller → service → helper → rules/repositories/utils/builders
                                                       ├→ notifier → mailer → provider email
                                                       └→ transaction Prisma (OTP + reset tokens)
```

1. **forgot-password** : le helper cherche l'utilisateur par email ; s'il n'existe pas, il
   renvoie `null` et le notifier n'envoie rien. Sinon il invalide les anciens OTP
   `PASSWORD_RESET` et reset tokens, génère/hache/persiste un OTP puis le notifier envoie
   l'email `passwordResetCode`.
2. **verify-reset-code** : le helper applique les règles OTP (`ensurePasswordResetUserExists`,
   `ensureOtpUsable`, `ensureOtpNotExpired`, `verifyOtpCode`,
   `incrementOtpAttempts`/`ensureOtpAttemptsRemaining`, `ensureOtpCodeMatches`), génère un
   reset token aléatoire, calcule son expiration (`PASSWORD_RESET_TOKEN_TTL_MINUTES`) et
   hache avec SHA-256. Le repository `consumeOtpAndCreatePasswordResetToken` consomme
   l'OTP, invalide les anciens jetons et crée le nouveau dans une transaction.
3. **reset-password** : le helper retrouve le jeton par hash et applique
   `ensurePasswordResetTokenUsable`, hache le nouveau mot de passe avec argon2 puis
   assemble le payload. Le repository `resetUserPasswordWithToken` vérifie
   `expiresAt > revokedAt` et, dans une transaction, consomme le jeton, remplace le hash,
   incrémente `tokenVersion` et révoque toutes les sessions actives. Le service vérifie
   `ensurePasswordResetCompleted` ; le controller efface le cookie refresh et répond `200`
   avec `data: null`.

---

## 1.13 Modèle de session et évolutions futures

Le modèle `UserSession` conserve uniquement `id`, `sessionIdHash` (`@unique`), `userId`
(relation `User.sessions`, suppression en cascade), `expiresAt`, `revokedAt` et
`createdAt`. Le `sessionId` en clair n'est jamais persisté : seuls les JWT le portent.
`User.tokenVersion` est conservé pour permettre une future révocation globale, mais
`logout` ne l'incrémente plus.

Cette version allégée laisse volontairement hors périmètre, pour des évolutions futures :

- le suivi d'activité (`lastActivityAt`), le délai d'inactivité (`SESSION_INACTIVE_IN`) et
  la révocation pour inactivité ;
- les métadonnées d'appareil (`ipAddress`, `userAgent`), la raison de révocation
  (`revokedReason`) et la révocation par appareil ou au re-login ;
- la purge périodique des sessions expirées, la rétention (`SESSION_RETENTION_DAYS`), les
  jobs planifiés et l'arrêt gracieux associé ;
- la rotation du refresh token et la détection de réutilisation ;
- les endpoints de gestion ou de liste des sessions (la révocation globale via
  `tokenVersion` est déjà utilisée par `change-password` et `reset-password`) ;
- les évolutions de renouvellement automatique du reset token (un jeton expiré ou invalide
  impose de reprendre le flux depuis `forgot-password`).

---

## 🔗 Liens Utiles

- [Index du domaine](./README.md)
- [Guide du domaine](./GUIDE.md)
- [Annexes du domaine](./99-annexes.md)
- [Référence des erreurs](../../errors/reference-erreurs.md)
- [Index global](../../README.md)

---

**Dernière mise à jour** : 24 décembre 2026
