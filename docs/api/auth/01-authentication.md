# 🔐 Authentification

[← Retour à l'index du domaine](./README.md) | [Annexes →](./99-annexes.md)

---

## Vue d'ensemble

L'inscription crée un compte pour le personnel de la bibliothèque et renvoie
l'utilisateur créé, sans mot de passe. Un code OTP `EMAIL_VERIFICATION` est envoyé par
email ; l'adresse est ensuite vérifiée avec `POST /verify-email`. Tant que le compte
n'est pas vérifié, `POST /resend-otp` permet de demander un nouveau code.

Une fois l'email vérifié, `POST /login` ouvre une session : l'access token est renvoyé
dans le corps de la réponse et le refresh token est stocké dans un cookie `httpOnly`.
`GET /me` expose le profil courant, `POST /refresh` fait tourner la session et
`POST /logout` révoque toutes les sessions de l'utilisateur.

| Endpoint                         | Accès                  | Rôle                                               |
| -------------------------------- | ---------------------- | -------------------------------------------------- |
| `POST /api/v1/auth/register`     | Public                 | Créer un compte et envoyer le code de vérification |
| `POST /api/v1/auth/verify-email` | Public                 | Vérifier l'adresse email avec le code OTP          |
| `POST /api/v1/auth/resend-otp`   | Public                 | Renvoyer un code de vérification                   |
| `POST /api/v1/auth/login`        | Public                 | Ouvrir une session (access token + cookie refresh) |
| `GET /api/v1/auth/me`            | Authentifié            | Renvoyer le profil courant                         |
| `POST /api/v1/auth/refresh`      | Cookie refresh         | Rafraîchir la session et faire tourner les jetons  |
| `POST /api/v1/auth/logout`       | Access token ou cookie | Révoquer les sessions et effacer le cookie refresh |

Les routes publiques d'authentification (`register`, `verify-email`, `resend-otp`,
`login`, `refresh`) partagent le même rate limiter par IP
(`RATE_LIMIT_AUTH_MAX` requêtes par `RATE_LIMIT_WINDOW_MINUTES` minutes ; voir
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
- L'inscription ne délivre aucun token : la connexion sera ajoutée ultérieurement.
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
3. Émission d'une paire access + refresh (`{ userId, tokenVersion, type }`) avec les
   secrets et durées configurés.
4. Seul l'access token est renvoyé dans le corps ; le refresh token reste dans le cookie.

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

Renvoie la projection publique de l'utilisateur authentifié.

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

- Le token doit être un access token valide signé avec `JWT_ACCESS_SECRET`.
- L'utilisateur doit exister et `tokenVersion` doit correspondre à celle du token.
- Absence, format ou signature invalide, expiration ou champ manquant →
  `TOKEN_INVALID_OR_EXPIRED` (`401`).
- Type de jeton autre que `access` → `INVALID_TOKEN_TYPE` (`401`).
- Utilisateur introuvable → `UNAUTHORIZED` (`401`).
- `tokenVersion` différente de celle du jeton → `TOKEN_VERSION_MISMATCH` (`401`).

**❌ Erreurs**

| Code HTTP | Code                       | Description                                        |
| --------- | -------------------------- | -------------------------------------------------- |
| 401       | `TOKEN_INVALID_OR_EXPIRED` | Token absent, invalide, expiré ou incomplet        |
| 401       | `INVALID_TOKEN_TYPE`       | Refresh token utilisé à la place d'un access token |
| 401       | `UNAUTHORIZED`             | Utilisateur introuvable                            |
| 401       | `TOKEN_VERSION_MISMATCH`   | Session révoquée (`tokenVersion` obsolète)         |

---

## 1.6 Rafraîchir la session

**POST** `/api/v1/auth/refresh`

Lit le cookie refresh, vérifie la session puis émet une nouvelle paire de jetons.

### Requête

```http
Cookie: refreshToken=<jwt>
```

### Réponse

**✅ 200 OK** (même forme que `/login`, avec un nouveau cookie `Set-Cookie`)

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

1. Cookie absent → `UNAUTHORIZED` (`401`).
2. Signature vérifiée avec `JWT_REFRESH_SECRET` et `type === 'refresh'` → sinon
   `UNAUTHORIZED` (`401`).
3. Utilisateur introuvable → `UNAUTHORIZED` (`401`) ; `tokenVersion` différente →
   `TOKEN_VERSION_MISMATCH` (`401`).
4. Rotation : une nouvelle paire access + refresh est émise et le cookie est reposé.

**❌ Erreurs**

| Code HTTP | Code                     | Description                                            |
| --------- | ------------------------ | ------------------------------------------------------ |
| 401       | `UNAUTHORIZED`           | Cookie absent, invalide, expiré ou utilisateur inconnu |
| 401       | `TOKEN_VERSION_MISMATCH` | Session révoquée (`tokenVersion` obsolète)             |
| 429       | `TOO_MANY_REQUESTS`      | Rate limiting dépassé                                  |

---

## 1.7 Déconnexion

**POST** `/api/v1/auth/logout`

Révoque toutes les sessions de l'utilisateur et efface le cookie refresh.

### Requête

Authentifié par un access token valide (`Authorization: Bearer <accessToken>`) **ou**
par un cookie refresh valide (`Cookie: refreshToken=<jwt>`).

### Réponse

**✅ 204 No Content** (sans corps). Le cookie refresh est effacé (`Max-Age=0`).

### Règles métier

1. L'utilisateur est résolu depuis l'access token s'il est valide, sinon depuis le
   cookie refresh valide ; sans jeton valide → `UNAUTHORIZED` (`401`).
2. `User.tokenVersion` est incrémenté : tous les access et refresh tokens déjà émis
   deviennent invalides.
3. Le cookie refresh est effacé avec le même chemin (`/api/v1/auth`).

**❌ Erreurs**

| Code HTTP | Code           | Description                                        |
| --------- | -------------- | -------------------------------------------------- |
| 401       | `UNAUTHORIZED` | Aucun access token valide ni cookie refresh valide |

---

## 1.8 Traitement interne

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
route → rate limiter → validator → controller → service → helper → rule/utilisateur → utils JWT
```

1. Le **validator** normalise l'email et exige un mot de passe non vide.
2. Le **service** charge l'utilisateur par email (projection `USER_AUTH_VIEW`), vérifie le
   mot de passe argon2 puis applique les règles `ensureCredentialsValid` (même erreur que
   l'email soit inconnu ou non) et `ensureEmailVerified` (`403 EMAIL_NOT_VERIFIED`).
3. Le **helper** émet la paire access + refresh (`utils.generateAuthTokens`) et retire
   `passwordHash`/`tokenVersion` de l'utilisateur renvoyé.
4. Le **controller** pose le cookie refresh `httpOnly` et renvoie l'access token.

### Profil courant

```text
route → middleware authenticate → controller → service → repository → Prisma
```

1. `authenticate` extrait le Bearer, vérifie localement signature, expiration, champs
   requis et type `access`, puis attache `req.user` (`userId`, `tokenVersion`, `type`).
2. Le **service** charge l'utilisateur (projection publique enrichie de `tokenVersion`),
   applique `ensureUserExists` (`UNAUTHORIZED` si l'utilisateur a disparu) puis
   `ensureTokenVersionMatches` (`TOKEN_VERSION_MISMATCH` si la session est révoquée), et
   renvoie la projection publique sans `tokenVersion`.

### Rafraîchissement

```text
route → rate limiter → controller → service → helper → repository → utils JWT
```

1. Le **controller** lit le cookie `REFRESH_COOKIE_NAME`.
2. Le **service** vérifie signature et type `refresh` (`utils.verifyRefreshToken`), charge
   l'utilisateur puis applique `ensureUserExists` et `ensureTokenVersionMatches`.
3. Le **service** réémet une session fraîche et le **controller** repose le cookie.

### Déconnexion

```text
route → controller → service → helper → repository → Prisma
```

1. Le **controller** extrait l'access token éventuel et le cookie refresh.
2. Le **helper** retient le premier jeton valide (`access` ou `refresh`) dont
   l'utilisateur et la `tokenVersion` correspondent, sinon lève `UNAUTHORIZED`.
3. Le **service** incrémente `tokenVersion` via le repository ; le **controller** efface
   le cookie et répond `204`.

---

## 🔗 Liens Utiles

- [Index du domaine](./README.md)
- [Guide du domaine](./GUIDE.md)
- [Annexes du domaine](./99-annexes.md)
- [Référence des erreurs](../../errors/reference-erreurs.md)
- [Index global](../../README.md)

---

**Dernière mise à jour** : 21 décembre 2026
