# 📚 Annexes — Auth

[← Retour à l'authentification](./01-authentication.md) | [Index du domaine](./README.md)

---

## Codes d'erreur du domaine

| Code                           | HTTP  | Cas                                                     |
| ------------------------------ | ----- | ------------------------------------------------------- |
| `EMAIL_ALREADY_EXISTS`         | `409` | Email déjà utilisé à l'inscription.                     |
| `INVALID_OTP`                  | `400` | Code OTP absent, déjà consommé ou incorrect.            |
| `OTP_EXPIRED`                  | `400` | Code OTP expiré.                                        |
| `OTP_MAX_ATTEMPTS_REACHED`     | `429` | Nombre maximal de tentatives de vérification atteint.   |
| `INVALID_PASSWORD_RESET_TOKEN` | `400` | Reset token absent, expiré, déjà utilisé ou invalide.   |
| `INVALID_CREDENTIALS`          | `401` | Email inconnu ou mot de passe incorrect à la connexion. |
| `INVALID_CURRENT_PASSWORD`     | `400` | Mot de passe actuel incorrect lors du changement.       |
| `PASSWORD_UNCHANGED`           | `400` | Nouveau mot de passe identique à l'actuel.              |
| `EMAIL_NOT_VERIFIED`           | `403` | Connexion refusée avant vérification de l'email.        |
| `TOKEN_INVALID_OR_EXPIRED`     | `401` | Access token absent, invalide, expiré ou incomplet.     |
| `INVALID_TOKEN_TYPE`           | `401` | Type de jeton incorrect (refresh au lieu d'access).     |
| `TOKEN_VERSION_MISMATCH`       | `401` | Version de jeton obsolète.                              |
| `SESSION_NOT_FOUND`            | `401` | Session utilisateur absente de la base.                 |
| `SESSION_EXPIRED`              | `401` | Session utilisateur expirée.                            |
| `SESSION_REVOKED`              | `401` | Session utilisateur révoquée (`revokedAt` renseignée).  |

---

## Codes partagés rencontrés

| Code                | HTTP  | Cas                                                                                                                            |
| ------------------- | ----- | ------------------------------------------------------------------------------------------------------------------------------ |
| `VALIDATION_ERROR`  | `400` | Corps invalide sur les routes auth (dont `login`).                                                                             |
| `UNAUTHORIZED`      | `401` | Access token absent/invalide/expiré, session révoquée, refresh invalide ou email inconnu à la vérification.                    |
| `FORBIDDEN`         | `403` | Rôle insuffisant sur une route protégée par `authorize`.                                                                       |
| `TOO_MANY_REQUESTS` | `429` | Rate limiting dépassé sur les routes auth (inscription, OTP, login, refresh, changement de mot de passe, mot de passe oublié). |

L'enveloppe d'erreur expose aussi `data` (`null` par défaut, ou `{ "requiresNewCode": true | false }`
pour les blocages OTP et reset token). L'enveloppe, les codes partagés et les traductions
Prisma/JWT sont décrits dans la [référence des erreurs](../../errors/reference-erreurs.md).

---

## Headers et conventions

Voir les [conventions de l'API](../../api/conventions.md).

---

## 🔗 Liens Utiles

- [Authentification](./01-authentication.md)
- [Index du domaine](./README.md)
- [Référence des erreurs](../../errors/reference-erreurs.md)
- [Conventions](../../api/conventions.md)

---

**Dernière mise à jour** : 24 décembre 2026
