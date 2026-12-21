# 🚀 Guide — Auth

[← Index du domaine](./README.md) | [Référence API →](./01-authentication.md)

---

## Prérequis

- Node.js >= 22
- Une base PostgreSQL accessible (`DATABASE_URL`)
- `JWT_ACCESS_SECRET` et `JWT_REFRESH_SECRET` (>= 32 caractères chacun), validés au démarrage
- La configuration email validée (`EMAIL_*`) pour l'envoi du code de vérification
- Les variables `OTP_*` et `RATE_LIMIT_*` (défauts : code à 6 chiffres, 5 tentatives, TTL
  10 minutes, 10 requêtes / 15 minutes par IP)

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
    "password": "motdepasse-solide"
  }'
```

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
`OTP_MAX_ATTEMPTS`, la réponse devient `429 OTP_MAX_ATTEMPTS_REACHED`.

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

## Rate limiting

Les routes publiques d'authentification (`register`, `verify-email`, `resend-otp`)
partagent un limiteur par IP :

- `RATE_LIMIT_WINDOW_MINUTES` (défaut `15`) : fenêtre de comptage ;
- `RATE_LIMIT_AUTH_MAX` (défaut `10`) : nombre maximal de requêtes par fenêtre et par IP.

Les en-têtes `RateLimit` et `RateLimit-Policy` sont renvoyés sur ces routes ; un
dépassement produit `429 TOO_MANY_REQUESTS`. En test, `.env.test.example` positionne
`RATE_LIMIT_AUTH_MAX=1000` pour ne pas bloquer les scénarios d'intégration.

---

## Cas d'erreur

| Situation                              | Réponse                        |
| -------------------------------------- | ------------------------------ |
| Email déjà utilisé                     | `409 EMAIL_ALREADY_EXISTS`     |
| Corps invalide                         | `400 VALIDATION_ERROR`         |
| Code OTP absent, consommé ou incorrect | `400 INVALID_OTP`              |
| Code OTP expiré                        | `400 OTP_EXPIRED`              |
| Tentatives maximales atteintes         | `429 OTP_MAX_ATTEMPTS_REACHED` |
| Trop de requêtes (rate limiting)       | `429 TOO_MANY_REQUESTS`        |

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
const request = require('supertest');
const app = require('./src/app');

request(app)
  .post('/api/v1/auth/register')
  .send({ email: 'bad' })
  .then((res) => console.log(res.status)); // 400
```

---

## Étapes suivantes

- Connexion et session JWT (`POST /api/v1/auth/login`, `refresh`, `logout`, `GET /me`) à
  venir.

---

## 🔗 Liens Utiles

- [Index du domaine](./README.md)
- [Référence API](./01-authentication.md)
- [Index global](../../README.md)

---

**Dernière mise à jour** : 21 décembre 2026
