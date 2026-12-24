# 📐 Conventions — API

[← Index global](../README.md)

---

## Base

- **Base URL** : `http://localhost:3000`
- **Préfixe API** : `/api/v1`
- **Health check** : `GET /` → `API is running`
- **Contenu** : `application/json` (UTF-8)

---

## Nommage et formats

| Élément      | Convention                               |
| ------------ | ---------------------------------------- |
| Champs JSON  | `camelCase`                              |
| Dates        | ISO 8601 (`2026-12-06T12:00:00.000Z`)    |
| Identifiants | UUID                                     |
| Montants     | décimaux (Prisma `Decimal`, 2 décimales) |

---

## Headers

| Header           | Requis | Description                                                                                |
| ---------------- | ------ | ------------------------------------------------------------------------------------------ |
| Content-Type     | non    | `application/json` pour les corps JSON                                                     |
| Authorization    | non    | `Bearer <accessToken>` pour les routes protégées                                           |
| Cookie           | non    | Cookie `httpOnly` `REFRESH_COOKIE_NAME` (défaut `refreshToken`) pour `refresh` et `logout` |
| RateLimit        | non    | Quota restant (réponse des routes publiques limitées, draft-8)                             |
| RateLimit-Policy | non    | Politique de rate limiting appliquée (draft-8)                                             |

---

## Sessions et cookies

- **Session persistée** : chaque `login` crée une ligne `UserSession` (`id`,
  `sessionIdHash`, `userId`, `expiresAt`, `revokedAt`, `createdAt`). Le `sessionId` est un
  UUID généré au login et porté par les JWT ; seul son hash SHA-256 est stocké en base.
  La session expire après `SESSION_EXPIRES_IN` (défaut `12h`), indépendamment de la durée
  de vie des jetons.
- **Access token** : JWT signé avec `JWT_ACCESS_SECRET`, durée
  `JWT_ACCESS_EXPIRES_IN` (défaut `15m`), porté par l'en-tête
  `Authorization: Bearer <accessToken>`. Chaque jeton contient `userId`, `sessionId`,
  `tokenVersion` et `type: "access"`.
- **Refresh token** : JWT signé avec `JWT_REFRESH_SECRET`, durée
  `JWT_REFRESH_EXPIRES_IN` (défaut `7d`), contenant `userId`, `sessionId`, `tokenVersion`
  et `type: "refresh"`, transmis uniquement via le cookie `httpOnly` dont le nom est
  `REFRESH_COOKIE_NAME` (défaut `refreshToken`).
- **Cookie refresh** : `HttpOnly`, `Path=/api/v1/auth`, `SameSite=Lax`, `Secure` en
  production, `Max-Age` aligné sur `JWT_REFRESH_EXPIRES_IN`. Il est posé par `login`
  uniquement, puis effacé par `logout` avec les mêmes attributs de portée. `refresh`
  n'émet qu'un nouvel access token et ne repose pas le cookie.
- **Vérification et révocation** : les routes protégées et `refresh` vérifient
  l'utilisateur (`tokenVersion`) puis la session (`expiresAt`, `revokedAt`). `POST
/api/v1/auth/logout` révoque la session courante en renseignant `revokedAt`, sans
  incrémenter `User.tokenVersion` ; les autres sessions restent actives. `POST
/api/v1/auth/change-password` incrémente `User.tokenVersion`, révoque toutes les sessions
  actives de l'utilisateur et efface le cookie refresh : tous ses jetons deviennent
  invalides (`TOKEN_VERSION_MISMATCH`). `POST /api/v1/auth/reset-password` applique la même
  révocation globale via un reset token opaque à usage unique émis par
  `verify-reset-code` après vérification du code OTP `PASSWORD_RESET` ; le reset token est
  haché SHA-256 en base et effacé cookie refresh compris.

---

## Rate limiting

Les routes d'authentification (`register`, `verify-email`, `resend-otp`, `login`,
`refresh`, `change-password`, `forgot-password`, `verify-reset-code`, `reset-password`)
partagent un limiteur par IP (`express-rate-limit`) :

| Variable                    | Défaut | Rôle                                         |
| --------------------------- | ------ | -------------------------------------------- |
| `RATE_LIMIT_WINDOW_MINUTES` | `15`   | Fenêtre de comptage (minutes)                |
| `RATE_LIMIT_AUTH_MAX`       | `10`   | Nombre maximal de requêtes par fenêtre et IP |

- En-têtes normalisés `RateLimit` et `RateLimit-Policy` (draft-8), sans `X-RateLimit-*`.
- Dépassement → `429 Too Many Requests` au format d'erreur commun, code
  `TOO_MANY_REQUESTS`.
- En intégration, `.env.test.example` positionne `RATE_LIMIT_AUTH_MAX=1000` pour ne pas
  bloquer les scénarios répétés.

---

## Réponse de succès

Enveloppe commune à toutes les réponses réussies :

```json
{
  "success": true,
  "statusCode": 201,
  "message": "Utilisateur créé avec succès.",
  "data": {}
}
```

Les erreurs sont décrites dans [errors.md](../errors/reference-erreurs.md).

---

## Codes HTTP

| Code | Signification         |
| ---- | --------------------- |
| 200  | OK                    |
| 201  | Created               |
| 204  | No Content            |
| 400  | Bad Request           |
| 401  | Unauthorized          |
| 403  | Forbidden             |
| 404  | Not Found             |
| 409  | Conflict              |
| 422  | Unprocessable Entity  |
| 429  | Too Many Requests     |
| 500  | Internal Server Error |

---

## 🔗 Liens Utiles

- [Erreurs](../errors/reference-erreurs.md)
- [Index global](../README.md)
- [Changelog](../../CHANGELOG.md)

---

**Dernière mise à jour** : 24 décembre 2026
