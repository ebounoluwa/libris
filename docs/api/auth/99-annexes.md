# 📚 Annexes — Auth

[← Retour à l'authentification](./01-authentication.md) | [Index du domaine](./README.md)

---

## Codes d'erreur du domaine

| Code                       | HTTP  | Cas                                                             |
| -------------------------- | ----- | --------------------------------------------------------------- |
| `EMAIL_ALREADY_EXISTS`     | `409` | Email déjà utilisé à l'inscription.                             |
| `INVALID_OTP`              | `400` | Code OTP absent, déjà consommé ou incorrect (ou email inconnu). |
| `OTP_EXPIRED`              | `400` | Code OTP expiré.                                                |
| `OTP_MAX_ATTEMPTS_REACHED` | `429` | Nombre maximal de tentatives de vérification atteint.           |

---

## Codes partagés rencontrés

| Code                | HTTP  | Cas                                                                     |
| ------------------- | ----- | ----------------------------------------------------------------------- |
| `VALIDATION_ERROR`  | `400` | Corps invalide sur les routes auth publiques.                           |
| `TOO_MANY_REQUESTS` | `429` | Rate limiting dépassé sur les routes auth publiques (inscription, OTP). |

L'enveloppe, les codes partagés et les traductions Prisma/JWT sont décrits dans
la [référence des erreurs](../../errors/reference-erreurs.md).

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

**Dernière mise à jour** : 21 décembre 2026
