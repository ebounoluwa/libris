# 🚀 Guide — Auth

[← Index du domaine](./README.md) | [Référence API →](./01-authentication.md)

---

## Prérequis

- Node.js >= 22
- Une base PostgreSQL accessible (`DATABASE_URL`)
- `JWT_ACCESS_SECRET` et `JWT_REFRESH_SECRET` (>= 32 caractères chacun), validés au démarrage
- La configuration email validée (`EMAIL_*`) pour l'envoi du code de vérification
- Les variables `ARGON2_*` (valeurs par défaut de la librairie argon2)
- Les variables `OTP_*` et `RATE_LIMIT_*` (défauts : code à 6 chiffres, 5 tentatives, TTL
  10 minutes, 10 requêtes / 15 minutes par IP)
- `REFRESH_COOKIE_NAME` (défaut `refreshToken`) pour le cookie `httpOnly` du refresh token
- `SESSION_EXPIRES_IN` (défaut `12h`) pour la durée de validité de la session persistée
- `PASSWORD_RESET_TOKEN_TTL_MINUTES` (défaut `10`) pour la durée de vie du reset token
  opaque émis par `verify-reset-code`

---

## Démarrage

```bash
cp .env.example .env
npm install
npm run db:migrate
npm run dev               # http://localhost:3000
```

---

## Inscrire un utilisateur

```bash
curl -X POST http://localhost:3000/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Ada Lovelace",
    "email": "ada@example.com",
    "password": "Motdepasse-solide1!"
  }'
```

Le mot de passe doit contenir au moins 8 caractères, avec une majuscule, une minuscule,
un chiffre et un caractère spécial.

**Réponse attendue (`201`)** :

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

Un code de vérification est envoyé par email à l'adresse inscrite (longueur et durée de
validité configurées par `OTP_CODE_LENGTH` et `OTP_TTL_MINUTES`). La réponse HTTP reste
inchangée.

---

## Vérifier l'adresse email

Utiliser le code à 6 chiffres reçu par email :

```bash
curl -X POST http://localhost:3000/api/v1/auth/verify-email \
  -H "Content-Type: application/json" \
  -d '{
    "email": "ada@example.com",
    "code": "123456"
  }'
```

**Réponse attendue (`200`)** : l'utilisateur avec `emailVerified: true` et le code est
consommé. En cas de code incorrect, la tentative est comptée ; au-delà de
`OTP_MAX_ATTEMPTS`, la réponse devient `429 OTP_MAX_ATTEMPTS_REACHED`. Un email inconnu
renvoie `401 UNAUTHORIZED` avec le message `Utilisateur introuvable.`.

---

## Renvoyer un code de vérification

Si le code a expiré ou a été perdu :

```bash
curl -X POST http://localhost:3000/api/v1/auth/resend-otp \
  -H "Content-Type: application/json" \
  -d '{ "email": "ada@example.com" }'
```

**Réponse attendue (`200`)** :

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Si un compte non vérifié existe pour cette adresse, un nouveau code de vérification a été envoyé.",
  "data": null
}
```

Pour un compte non vérifié, les anciens codes non consommés sont invalidés et un nouveau
code est envoyé. Pour un email inconnu ou déjà vérifié, la réponse est identique et aucun
email n'est envoyé.

---

## Se connecter

Une fois l'adresse vérifiée :

```bash
curl -i -X POST http://localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "ada@example.com",
    "password": "Motdepasse-solide1!"
  }'
```

**Réponse attendue (`200`)** : l'access token dans `data.accessToken` et l'utilisateur
public dans `data.user`. Le refresh token n'apparaît pas dans le corps : il est posé dans
le cookie `httpOnly` `REFRESH_COOKIE_NAME` (par défaut `refreshToken`), avec
`Path=/api/v1/auth`, `SameSite=Lax`, et `Secure` en production. Une session `UserSession`
est créée et son `sessionId` est inclus dans les deux jetons. Un compte non vérifié est
refusé avec `403 EMAIL_NOT_VERIFIED` ; un email inconnu et un mot de passe incorrect
renvoient la même erreur `401 INVALID_CREDENTIALS`.

---

## Consulter le profil courant

```bash
curl http://localhost:3000/api/v1/auth/me \
  -H "Authorization: Bearer $ACCESS_TOKEN"
```

**Réponse attendue (`200`)** : la projection publique de l'utilisateur, sans
`passwordHash` ni `tokenVersion`. L'utilisateur et la session persistée doivent être
actifs ; sinon la route renvoie `401` (`TOKEN_INVALID_OR_EXPIRED`, `UNAUTHORIZED`,
`TOKEN_VERSION_MISMATCH`, `SESSION_NOT_FOUND`, `SESSION_EXPIRED` ou `SESSION_REVOKED`).

---

## Rafraîchir la session

Le refresh token est lu dans le cookie posé par `login` ; `refresh` ne le remplace pas.

```bash
curl -i -c cookies.txt -b cookies.txt \
  -X POST http://localhost:3000/api/v1/auth/refresh
```

**Réponse attendue (`200`)** : un nouvel access token portant le même `sessionId` et
l'utilisateur public, sans nouveau cookie (`Set-Cookie` absent). La session et son
expiration ne sont pas prolongées. Un cookie absent ou invalide produit `401 UNAUTHORIZED` ;
une session absente, expirée ou révoquée produit `401 SESSION_NOT_FOUND`,
`SESSION_EXPIRED` ou `SESSION_REVOKED`.

---

## Se déconnecter

Un access token valide ou un cookie refresh valide suffit :

```bash
curl -i -X POST http://localhost:3000/api/v1/auth/logout \
  -H "Authorization: Bearer $ACCESS_TOKEN"

# ou avec le cookie refresh uniquement
curl -i -b cookies.txt -X POST http://localhost:3000/api/v1/auth/logout
```

**Réponse attendue (`204`)** sans corps, avec effacement du cookie refresh. La session
courante est révoquée (`revokedAt`) : ses access et refresh tokens sont refusés (`401
SESSION_REVOKED`), sans incrémenter `User.tokenVersion`. Les autres sessions actives de
l'utilisateur restent valides. Sans jeton valide ou session active : `401 UNAUTHORIZED`.

---

## Changer le mot de passe

L'access token de la session courante est requis :

```bash
curl -i -X POST http://localhost:3000/api/v1/auth/change-password \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "currentPassword": "Motdepasse-solide1!",
    "newPassword": "Nouveau-mot-de-passe1!"
  }'
```

**Réponse attendue (`200`)** : `data: null` et le cookie refresh est effacé. Le mot de
passe actuel est vérifié avec argon2, le nouveau doit respecter la même complexité que
l'inscription et être différent de l'actuel. Toutes les sessions actives de l'utilisateur
sont révoquées (`User.tokenVersion` incrémentée et `UserSession.revokedAt` renseignée) :
les anciens access et refresh tokens sont refusés (`401 TOKEN_VERSION_MISMATCH`) et
l'utilisateur doit se reconnecter avec son nouveau mot de passe.

Erreurs : `400 INVALID_CURRENT_PASSWORD` si le mot de passe actuel est incorrect,
`400 PASSWORD_UNCHANGED` si le nouveau est identique, `400 VALIDATION_ERROR` pour un corps
invalide, et les erreurs d'authentification de la chaîne `authenticate` →
`verifyUserExists` → `verifySession`.

---

## Mot de passe oublié et réinitialisation

Demander un code de réinitialisation (réponse générique, même pour un email inconnu) :

```bash
curl -X POST http://localhost:3000/api/v1/auth/forgot-password \
  -H "Content-Type: application/json" \
  -d '{ "email": "ada@example.com" }'
```

Vérifier le code reçu par email pour obtenir un reset token à usage unique :

```bash
curl -X POST http://localhost:3000/api/v1/auth/verify-reset-code \
  -H "Content-Type: application/json" \
  -d '{
    "email": "ada@example.com",
    "code": "123456"
  }'
```

**Réponse attendue (`200`)** : `data: { resetToken: "<jeton opaque>" }` uniquement, sans
durée de vie exposée. Puis réinitialiser le mot de passe avec ce jeton :

```bash
curl -i -X POST http://localhost:3000/api/v1/auth/reset-password \
  -H "Content-Type: application/json" \
  -d '{
    "resetToken": "<jeton opaque>",
    "newPassword": "Nouveau-mot-de-passe1!"
  }'
```

**Réponse attendue (`200`)** : `data: null` et cookie refresh effacé. Le jeton est consommé
(usage unique), le hash argon2 est remplacé, `User.tokenVersion` est incrémentée et toutes
les sessions actives sont révoquées. Un code incorrect renvoie `400 INVALID_OTP` avec
`data.requiresNewCode: false` ; un code expiré, consommé, inconnu ou des tentatives
épuisées renvoient `data.requiresNewCode: true`. Un reset token expiré, déjà utilisé ou
invalide renvoie `400 INVALID_PASSWORD_RESET_TOKEN` avec `data.requiresNewCode: true` et
impose de reprendre depuis `forgot-password`.

---

## Seed du premier administrateur

---

## Configuration Argon2

Le hachage des mots de passe et des codes OTP utilise argon2 avec des paramètres
explicites, validés au démarrage :

| Variable             | Défaut  | Rôle                       |
| -------------------- | ------- | -------------------------- |
| `ARGON2_MEMORY_COST` | `65536` | Coût mémoire en KiB        |
| `ARGON2_TIME_COST`   | `3`     | Nombre d'itérations        |
| `ARGON2_PARALLELISM` | `4`     | Degré de parallélisme      |
| `ARGON2_HASH_LENGTH` | `32`    | Longueur du hash en octets |

Les valeurs par défaut correspondent à celles de la librairie `argon2`.

---

## Rate limiting

Les routes d'authentification (`register`, `verify-email`, `resend-otp`, `login`,
`refresh`, `change-password`, `forgot-password`, `verify-reset-code`, `reset-password`)
partagent un limiteur par IP :

- `RATE_LIMIT_WINDOW_MINUTES` (défaut `15`) : fenêtre de comptage ;
- `RATE_LIMIT_AUTH_MAX` (défaut `10`) : nombre maximal de requêtes par fenêtre et par IP.

Les en-têtes `RateLimit` et `RateLimit-Policy` sont renvoyés sur ces routes ; un
dépassement produit `429 TOO_MANY_REQUESTS`. En test, `.env.test.example` positionne
`RATE_LIMIT_AUTH_MAX=1000` pour ne pas bloquer les scénarios d'intégration.

---

## Cas d'erreur

| Situation                               | Réponse                            |
| --------------------------------------- | ---------------------------------- |
| Email déjà utilisé                      | `409 EMAIL_ALREADY_EXISTS`         |
| Corps invalide                          | `400 VALIDATION_ERROR`             |
| Code OTP absent, consommé ou incorrect  | `400 INVALID_OTP`                  |
| Code OTP expiré                         | `400 OTP_EXPIRED`                  |
| Tentatives maximales atteintes          | `429 OTP_MAX_ATTEMPTS_REACHED`     |
| Reset token expiré, utilisé ou invalide | `400 INVALID_PASSWORD_RESET_TOKEN` |
| Email inconnu ou mot de passe incorrect | `401 INVALID_CREDENTIALS`          |
| Mot de passe actuel incorrect           | `400 INVALID_CURRENT_PASSWORD`     |
| Nouveau mot de passe identique          | `400 PASSWORD_UNCHANGED`           |
| Email non vérifié à la connexion        | `403 EMAIL_NOT_VERIFIED`           |
| Jeton absent, invalide ou incomplet     | `401 TOKEN_INVALID_OR_EXPIRED`     |
| Jeton expiré                            | `401 TOKEN_INVALID_OR_EXPIRED`     |
| Type de jeton incorrect                 | `401 INVALID_TOKEN_TYPE`           |
| Version de jetons obsolète              | `401 TOKEN_VERSION_MISMATCH`       |
| Session introuvable                     | `401 SESSION_NOT_FOUND`            |
| Session expirée                         | `401 SESSION_EXPIRED`              |
| Session révoquée                        | `401 SESSION_REVOKED`              |
| Utilisateur introuvable                 | `401 UNAUTHORIZED`                 |
| Rôle non autorisé                       | `403 FORBIDDEN`                    |
| Trop de requêtes (rate limiting)        | `429 TOO_MANY_REQUESTS`            |

Détail : [annexes du domaine](./99-annexes.md) et
[référence des erreurs](../../errors/reference-erreurs.md).

---

## Vérifier sans base

Le chargement de l'application se teste sans PostgreSQL :

```bash
node -e "require('./src/app')"
```

Pour un test de validation complet (`400`), utiliser Supertest :

```js
const request = require("supertest");
const app = require("./src/app");

request(app)
  .post("/api/v1/auth/register")
  .send({ email: "bad" })
  .then((res) => console.log(res.status)); // 400
```

---

## 🔗 Liens Utiles

- [Index du domaine](./README.md)
- [Référence API](./01-authentication.md)
- [Index global](../../README.md)

---

**Dernière mise à jour** : 24 décembre 2026
